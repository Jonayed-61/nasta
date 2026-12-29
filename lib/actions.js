'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { db, run, one, all, settings, DATA_DIR } from './db';
import { today, withOffers } from './offers';
import { passwordOk, token, requireAdmin, configured } from './auth';
import { appOrigin, checkCustomerPassword, clearPendingGoogleSignup, customerAuthConfigured, currentCustomer, endCustomerSession, hashCustomerPassword, normalizeEmail, pendingGoogleSignup, startCustomerSession, validEmail } from './customer-auth';
import { STATUSES } from './format';
import { sendOrderNotifications, sendPasswordResetEmail, sendTestNotifications } from './notifications';

const text = (f, k, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const int = v => Math.max(0, Math.min(1_000_000, Math.floor(Number(v) || 0)));
const normalizePhone = value => String(value ?? '').trim().replace(/[\s-]/g, '').replace(/^\+?88/, '');
const ORDER_LIMITS = Object.freeze({
  ordersPerPhonePerHour: 3,
  ordersPerIpPerHour: 10,
  newOrdersPerPhone: 3,
  unitsPerProduct: 20,
  windowHours: 1
});
const PRODUCT_GALLERY_LIMIT = 5;
const AUTH_LIMITS = Object.freeze({
  adminLoginFailures: 5,
  adminLoginWindowMs: 15 * 60_000,
  adminLoginLockoutMs: 15 * 60_000,
  customerLoginFailures: 5,
  customerLoginWindowMs: 60_000,
  customerLoginLockoutMs: 60_000,
  customerSignupsPerIpPerHour: 5,
  signupWindowMs: 60 * 60_000,
  maxTrackedEntries: 10_000
});
const PASSWORD_RESET_LIMITS = Object.freeze({
  requestsPerEmailPerHour: 3,
  requestsPerIpPerHour: 10,
  windowHours: 1
});
const PASSWORD_RESET_MESSAGE = 'If an account uses this email, a reset link has been sent';

function attemptMap(name) {
  const attempts = globalThis[name] ??= new Map();
  while (attempts.size > AUTH_LIMITS.maxTrackedEntries)
    attempts.delete(attempts.keys().next().value);
  return attempts;
}

function attemptLimited(name, key, limit, windowMs) {
  const attempts = attemptMap(name);
  const state = attempts.get(key);
  if (!state) return false;
  const now = Date.now();
  if (state.until > now) return true;
  if (state.until) {
    attempts.delete(key);
    return false;
  }
  if (now - state.startedAt >= windowMs) {
    attempts.delete(key);
    return false;
  }
  return state.count >= limit;
}

function recordAttempt(name, key, limit, windowMs, lockoutMs = 0) {
  const attempts = attemptMap(name);
  const now = Date.now();
  let state = attempts.get(key);
  if (!state || now - state.startedAt >= windowMs || (state.until && state.until <= now))
    state = { count: 0, startedAt: now, windowMs };
  state.count += 1;
  if (lockoutMs && state.count >= limit) state.until = now + lockoutMs;
  attempts.delete(key);
  attempts.set(key, state);
  while (attempts.size > AUTH_LIMITS.maxTrackedEntries)
    attempts.delete(attempts.keys().next().value);
}

function clearAttempts(name, key) {
  globalThis[name]?.delete(key);
}

function takeSignupAttempt(ip) {
  const key = '__customerSignupByIp';
  if (attemptLimited(key, ip, AUTH_LIMITS.customerSignupsPerIpPerHour, AUTH_LIMITS.signupWindowMs))
    return false;
  recordAttempt(key, ip, AUTH_LIMITS.customerSignupsPerIpPerHour, AUTH_LIMITS.signupWindowMs);
  return true;
}

function notifyCustomers(title, message, href) {
  try {
    run(`INSERT INTO customer_notifications(customer_id,kind,title,message,href)
      SELECT id,'offer',?,?,? FROM customers`, title, message, href);
  } catch {
    console.error('[notifications] Could not broadcast an offer notification.');
  }
}

function storeCustomerNotification(customerId, kind, title, message, href) {
  try {
    run('INSERT INTO customer_notifications(customer_id,kind,title,message,href) VALUES(?,?,?,?,?)',
      customerId, kind, title, message, href);
  } catch {
    console.error('[notifications] Could not store a customer notification.');
  }
}

const offerIsLive = offer => !!offer.active
  && (!offer.starts || offer.starts <= today())
  && (!offer.ends || offer.ends >= today());
const offerHasNotExpired = offer => !offer.ends || offer.ends >= today();
const offerMessage = (title, percent) => `${title}${percent ? ` (${percent}% off)` : ''}`;
function notifyOffer(title, percent, starts, heading) {
  const upcoming = starts && starts > today();
  notifyCustomers(upcoming ? 'Upcoming offer' : heading, `${offerMessage(title, percent)}${upcoming ? ` Starts on ${starts}.` : ''}`, '/shop');
}

async function trackingClientIp() {
  const h = await headers();
  // Production traffic reaches Next.js through one Caddy proxy, which sets this header.
  return h.get('x-forwarded-for')?.split(',').pop().trim() || 'unknown';
}

const formatOrderAddress = (houseNo, roadNo, deliveryAddress) => [
  houseNo && `Home No: ${houseNo}`,
  roadNo && `Road No: ${roadNo}`,
  `Delivery address: ${deliveryAddress}`
].filter(Boolean).join(', ');

export async function placeOrder(input) {
  const d = input || {};
  const s = k => String(d[k] ?? '').trim().slice(0, 300);
  const customer = await currentCustomer();
  if (!customer) return { error: 'Please log in or create an account before placing an order.' };
  const name = customer.name;
  const phone = normalizePhone(customer.phone);
  const savedAddressRaw = String(d.savedAddressId ?? '').trim();
  const savedAddressId = savedAddressRaw ? Number(savedAddressRaw) : 0;
  let houseNo = String(d.houseNo ?? '').trim().slice(0, 80);
  let roadNo = String(d.roadNo ?? '').trim().slice(0, 80);
  let deliveryAddress = String(d.deliveryAddress ?? '').trim().slice(0, 240);
  let area = d.area;
  let address = '';
  if (name.length < 2) return { error: 'Enter your name.' };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Enter an 11-digit mobile number, like 01712345678.' };
  if (savedAddressRaw && (!Number.isSafeInteger(savedAddressId) || savedAddressId < 1))
    return { error: 'Choose a saved address or enter a new one.' };
  if (!savedAddressId) {
    if (deliveryAddress.length < 2) return { error: 'Enter your delivery address.' };
    if (!['dhaka', 'outside'].includes(area)) return { error: 'Choose a delivery area.' };
    address = formatOrderAddress(houseNo, roadNo, deliveryAddress);
  }
  const cfg = settings();
  const payment = ['bKash', 'Nagad'].includes(d.payment) && cfg[d.payment.toLowerCase()] ? d.payment : 'Cash on delivery';
  const trx = payment === 'Cash on delivery' ? '' : s('trx');
  if (payment !== 'Cash on delivery' && trx.length < 6) return { error: `Enter the ${payment} transaction ID.` };
  if (payment !== 'Cash on delivery' && !/^[A-Za-z0-9]{6,30}$/.test(trx))
    return { error: 'Transaction ID must be 6 to 30 letters or numbers.' };
  const items = Array.isArray(d.items) ? d.items.slice(0, 50) : [];
  if (!items.length) return { error: 'Your cart is empty.' };
  if (d.items.length > 50) return { error: 'Your cart has too many items. Remove some and try again.' };

  const ip = await trackingClientIp();
  const code = 'NS-' + randomBytes(4).toString('hex').toUpperCase();
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    if (savedAddressId) {
      const saved = one(`SELECT house_no,road_no,area_name,delivery_area FROM customer_addresses
        WHERE id=? AND customer_id=?`, savedAddressId, customer.id);
      if (!saved) {
        conn.exec('ROLLBACK');
        return { error: 'Choose a saved address or enter a new one.' };
      }
      ({ house_no: houseNo, road_no: roadNo, area_name: deliveryAddress, delivery_area: area } = saved);
      if (deliveryAddress.length < 2) {
        conn.exec('ROLLBACK');
        return { error: 'Enter your delivery address.' };
      }
      address = formatOrderAddress(houseNo, roadNo, deliveryAddress);
    }

    const quantities = new Map();
    for (const it of items) {
      const id = Number(it?.id);
      const qty = it?.qty;
      if (!Number.isSafeInteger(id) || id < 1) {
        conn.exec('ROLLBACK');
        return { error: 'A product in your cart is no longer available. Remove it and try again.' };
      }
      if (!Number.isSafeInteger(qty) || qty < 1) {
        conn.exec('ROLLBACK');
        return { error: 'Product quantities must be positive whole numbers.' };
      }
      const total = (quantities.get(id) || 0) + qty;
      if (total > ORDER_LIMITS.unitsPerProduct) {
        conn.exec('ROLLBACK');
        return { error: `You can order at most ${ORDER_LIMITS.unitsPerProduct} units of each product.` };
      }
      quantities.set(id, total);
    }

    if (payment !== 'Cash on delivery' &&
        one('SELECT id FROM orders WHERE payment=? COLLATE NOCASE AND trx=? COLLATE NOCASE LIMIT 1', payment, trx)) {
      conn.exec('ROLLBACK');
      return { error: 'This transaction ID has already been used for this payment method.' };
    }

    const since = `-${ORDER_LIMITS.windowHours} hours`;
    const phoneOrders = one("SELECT COUNT(*) AS count FROM orders WHERE phone=? AND created>=datetime('now', ?)",
      phone, since).count;
    if (phoneOrders >= ORDER_LIMITS.ordersPerPhonePerHour) {
      conn.exec('ROLLBACK');
      return { error: 'Too many orders for this phone number in the past hour. Please try again later.' };
    }
    if (ip !== 'unknown') {
      const ipOrders = one("SELECT COUNT(*) AS count FROM orders WHERE client_ip=? AND created>=datetime('now', ?)",
        ip, since).count;
      if (ipOrders >= ORDER_LIMITS.ordersPerIpPerHour) {
        conn.exec('ROLLBACK');
        return { error: 'Too many orders from this network in the past hour. Please try again later.' };
      }
    }
    const newOrders = one("SELECT COUNT(*) AS count FROM orders WHERE phone=? AND status='New'",
      phone).count;
    if (newOrders >= ORDER_LIMITS.newOrdersPerPhone) {
      conn.exec('ROLLBACK');
      return { error: `You already have ${ORDER_LIMITS.newOrdersPerPhone} new orders. Wait until one is updated before placing another.` };
    }

    const lines = [];
    let subtotal = 0;
    for (const [id, qty] of quantities) {
      const row = one('SELECT * FROM products WHERE id=? AND active=1', id);
      const p = row && withOffers([row])[0];
      if (!p || qty < 1) throw new Error('A product in your cart is no longer available. Remove it and try again.');
      // Atomic check so two buyers cannot take the same last packet
      if (!run('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', qty, p.id, qty).changes)
        throw new Error(`Not enough stock for ${p.name}. Lower the quantity.`);
      subtotal += p.price * qty;
      lines.push([p.id, p.name, p.price, qty]);
    }
    if (subtotal !== int(d.subtotal)) throw new Error('A price or offer has just changed. Reload this page to see the new total.');
    const delivery = int(area === 'dhaka' ? cfg.delivery_dhaka : cfg.delivery_outside);
    const { lastInsertRowid } = run('INSERT INTO orders(code,name,phone,address,area,payment,trx,note,subtotal,delivery,total,customer_id,client_ip) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      code, name, phone, address, area, payment, trx, s('note'), subtotal, delivery, subtotal + delivery, customer.id, ip);
    for (const l of lines) run('INSERT INTO order_items VALUES(?,?,?,?,?)', lastInsertRowid, ...l);
    run("INSERT INTO order_status_log(order_id,status) VALUES(?,'New')", lastInsertRowid);
    conn.exec('COMMIT');
    storeCustomerNotification(customer.id, 'order', 'Order placed', `Your order ${code} has been placed.`, '/my-orders');
    try {
      const notification = {
        id: Number(lastInsertRowid), code, name, phone, address, items: lines.map(([, itemName, price, qty]) => ({
          name: itemName, price, qty
        })), subtotal, delivery, total: subtotal + delivery, payment, trx
      };
      after(async () => {
        try {
          await sendOrderNotifications(notification);
        } catch {
          console.error('[notifications] Unexpected error sending order notifications.');
        }
      });
    } catch (error) {
      console.error('[notifications] Could not schedule order notifications:', error instanceof Error ? error.name : 'Unknown error');
    }
  } catch (e) {
    conn.exec('ROLLBACK');
    return { error: e.message };
  }
  revalidatePath('/', 'layout');
  revalidatePath('/my-orders');
  return { code };
}

export async function login(_, f) {
  if (!configured()) return { error: 'Set ADMIN_PASSWORD and SESSION_SECRET in .env.local, then restart.' };
  const ip = await trackingClientIp();
  const key = '__adminLoginByIp';
  if (attemptLimited(key, ip, AUTH_LIMITS.adminLoginFailures, AUTH_LIMITS.adminLoginWindowMs))
    return { error: 'Too many attempts. Wait 15 minutes.' };
  if (!passwordOk(text(f, 'password', 200))) {
    recordAttempt(key, ip, AUTH_LIMITS.adminLoginFailures, AUTH_LIMITS.adminLoginWindowMs,
      AUTH_LIMITS.adminLoginLockoutMs);
    return { error: 'Wrong password.' };
  }
  clearAttempts(key, ip);
  (await cookies()).set('nasta_admin', token(), { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 8 * 3600,
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== '1' });
  redirect('/admin');
}
export async function logout() { (await cookies()).delete('nasta_admin'); redirect('/admin/login'); }

export async function customerSignup(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is set to at least 32 characters.' };
  const ip = await trackingClientIp();
  if (!takeSignupAttempt(ip)) return { error: 'Too many account creation attempts from this network. Please try again in an hour.' };
  const name = text(f, 'name', 80);
  const phone = normalizePhone(f.get('phone'));
  const email = normalizeEmail(f.get('email'));
  const password = String(f.get('password') ?? '');
  const confirmPassword = String(f.get('confirmPassword') ?? '');
  if (name.length < 2) return { error: 'Enter your name.' };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Enter an 11-digit mobile number, like 01712345678.' };
  if (!validEmail(email)) return { error: 'Enter a valid email address.' };
  if (password.length < 8 || password.length > 200) return { error: 'Password must be 8 to 200 characters.' };
  if (password !== confirmPassword) return { error: 'Passwords do not match.' };

  const passwordHash = await hashCustomerPassword(password);
  const result = run('INSERT OR IGNORE INTO customers(name,phone,email,address,password_hash) VALUES(?,?,?,?,?)',
    name, phone, email, '', passwordHash);
  if (!result.changes) return { error: 'An account already uses this mobile number or email. Log in instead.' };
  await startCustomerSession(Number(result.lastInsertRowid));
  redirect(f.get('next') === '/checkout' ? '/checkout' : '/account');
}

export async function customerLogin(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is set to at least 32 characters.' };
  const identifier = String(f.get('identifier') ?? '').trim().slice(0, 254);
  const emailLogin = identifier.includes('@');
  const loginId = emailLogin ? normalizeEmail(identifier) : normalizePhone(identifier);
  const password = String(f.get('password') ?? '');
  const ip = await trackingClientIp();
  const identifierKey = '__customerLoginByIdentifier';
  const ipKey = '__customerLoginByIp';
  if (attemptLimited(identifierKey, loginId, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs) ||
      attemptLimited(ipKey, ip, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs))
    return { error: 'Too many attempts. Wait one minute and try again.' };
  if ((emailLogin ? !validEmail(loginId) : !/^01[3-9]\d{8}$/.test(loginId)) || password.length > 200) {
    recordAttempt(identifierKey, loginId, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs,
      AUTH_LIMITS.customerLoginLockoutMs);
    recordAttempt(ipKey, ip, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs,
      AUTH_LIMITS.customerLoginLockoutMs);
    return { error: 'Invalid mobile number, email or password.' };
  }

  const customer = one(`SELECT id,password_hash FROM customers WHERE ${emailLogin ? 'email' : 'phone'}=?`, loginId);
  const valid = await checkCustomerPassword(password, customer?.password_hash);
  if (!customer || !valid) {
    recordAttempt(identifierKey, loginId, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs,
      AUTH_LIMITS.customerLoginLockoutMs);
    recordAttempt(ipKey, ip, AUTH_LIMITS.customerLoginFailures, AUTH_LIMITS.customerLoginWindowMs,
      AUTH_LIMITS.customerLoginLockoutMs);
    return { error: 'Invalid mobile number, email or password.' };
  }
  clearAttempts(identifierKey, loginId);
  await startCustomerSession(customer.id);
  redirect(f.get('next') === '/checkout' ? '/checkout' : '/account');
}

export async function requestCustomerPasswordReset(_, f) {
  const email = normalizeEmail(String(f.get('email') ?? '').trim().slice(0, 254));
  const emailHash = createHash('sha256').update(email).digest('hex');
  const ip = await trackingClientIp();
  const ipHash = createHash('sha256').update(ip).digest('hex');
  const origin = appOrigin();
  const since = `-${PASSWORD_RESET_LIMITS.windowHours} hours`;
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  let recipient = null;
  let resetUrl = null;
  try {
    run("DELETE FROM password_reset_requests WHERE created_at < datetime('now', ?)", since);
    run("DELETE FROM password_resets WHERE expires_at <= datetime('now')");
    const emailRequests = one(`SELECT COUNT(*) AS count FROM password_reset_requests
      WHERE email_hash=? AND created_at>=datetime('now', ?)`, emailHash, since).count;
    const ipRequests = one(`SELECT COUNT(*) AS count FROM password_reset_requests
      WHERE ip_hash=? AND created_at>=datetime('now', ?)`, ipHash, since).count;
    if (emailRequests >= PASSWORD_RESET_LIMITS.requestsPerEmailPerHour ||
        ipRequests >= PASSWORD_RESET_LIMITS.requestsPerIpPerHour) {
      conn.exec('ROLLBACK');
      return { ok: PASSWORD_RESET_MESSAGE };
    }
    run('INSERT INTO password_reset_requests(email_hash,ip_hash) VALUES(?,?)', emailHash, ipHash);
    const customer = validEmail(email) ? one('SELECT id FROM customers WHERE email=?', email) : null;
    if (customer) {
      const token = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      run('DELETE FROM password_resets WHERE customer_id=?', customer.id);
      run("INSERT INTO password_resets(customer_id,token_hash,expires_at) VALUES(?,?,datetime('now','+30 minutes'))",
        customer.id, tokenHash);
      recipient = email;
      resetUrl = `${origin}/account/reset?token=${encodeURIComponent(token)}`;
    }
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }

  after(async () => {
    if (!recipient || !resetUrl) return;
    try {
      await sendPasswordResetEmail(recipient, resetUrl);
    } catch {
      console.error('[notifications] Password reset email could not be sent.');
    }
  });
  return { ok: PASSWORD_RESET_MESSAGE };
}

export async function resetCustomerPassword(_, f) {
  const token = String(f.get('token') ?? '').trim();
  const password = String(f.get('password') ?? '');
  const confirmPassword = String(f.get('confirmPassword') ?? '');
  if (!/^[a-f0-9]{64}$/.test(token))
    return { error: 'This reset link is invalid or has expired. Request a new one.' };
  if (password.length < 8 || password.length > 200)
    return { error: 'Password must be 8 to 200 characters.' };
  if (password !== confirmPassword) return { error: 'Passwords do not match.' };

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const passwordHash = await hashCustomerPassword(password);
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const reset = one("SELECT customer_id FROM password_resets WHERE token_hash=? AND expires_at>datetime('now')",
      tokenHash);
    if (!reset) {
      conn.exec('ROLLBACK');
      return { error: 'This reset link is invalid or has expired. Request a new one.' };
    }
    const updated = run('UPDATE customers SET password_hash=?,session_version=session_version+1 WHERE id=?',
      passwordHash, reset.customer_id);
    if (!updated.changes) {
      conn.exec('ROLLBACK');
      return { error: 'This reset link is invalid or has expired. Request a new one.' };
    }
    run('DELETE FROM password_resets WHERE customer_id=?', reset.customer_id);
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  redirect('/account?passwordReset=success');
}

export async function customerGoogleSignup(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is configured.' };
  const ip = await trackingClientIp();
  if (!takeSignupAttempt(ip)) return { error: 'Too many account creation attempts from this network. Please try again in an hour.' };
  const profile = await pendingGoogleSignup();
  if (!profile) return { error: 'Google signup expired. Start again from the create-account page.' };
  const phone = normalizePhone(f.get('phone'));
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Enter an 11-digit mobile number, like 01712345678.' };

  const passwordHash = await hashCustomerPassword(randomBytes(32).toString('hex'));
  const result = run('INSERT OR IGNORE INTO customers(name,phone,email,google_sub,address,password_hash) VALUES(?,?,?,?,?,?)',
    profile.name, phone, profile.email, profile.sub, '', passwordHash);
  if (!result.changes) return { error: 'An account already uses this mobile number or email. Log in instead.' };
  await clearPendingGoogleSignup();
  await startCustomerSession(Number(result.lastInsertRowid));
  redirect(f.get('next') === '/checkout' ? '/checkout' : '/account');
}

export async function customerLogout() {
  await endCustomerSession();
  redirect('/account');
}

export async function markNotificationsRead() {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  run("UPDATE customer_notifications SET read_at=datetime('now') WHERE customer_id=? AND read_at IS NULL", customer.id);
  revalidatePath('/', 'layout');
  revalidatePath('/account/notifications');
}

export async function updateCustomerProfile(_, f) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const name = text(f, 'name', 80);
  const email = normalizeEmail(f.get('email'));
  const address = text(f, 'address');
  if (name.length < 2) return { error: 'Enter your name.' };
  if (!validEmail(email)) return { error: 'Enter a valid email address.' };
  if (address && address.length < 8) return { error: 'Enter a full delivery address or leave it empty.' };
  if (one('SELECT id FROM customers WHERE email=? AND id<>?', email, customer.id))
    return { error: 'Another account already uses this email.' };
  run('UPDATE customers SET name=?,email=?,address=? WHERE id=?', name, email, address, customer.id);
  revalidatePath('/account');
  revalidatePath('/checkout');
  return { ok: 'Profile saved.' };
}

export async function saveCustomerAddress(_, f) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const rawId = String(f.get('id') ?? '').trim();
  const id = rawId ? Number(rawId) : 0;
  const label = text(f, 'label', 40);
  const houseNo = text(f, 'houseNo', 80);
  const roadNo = text(f, 'roadNo', 80);
  const deliveryAddress = text(f, 'deliveryAddress', 240);
  const deliveryArea = text(f, 'deliveryArea', 10);
  if (rawId && (!Number.isSafeInteger(id) || id < 1)) return { error: 'Address not found.' };
  if (label.length < 2) return { error: 'Enter an address label.' };
  if (deliveryAddress.length < 2) return { error: 'Enter your delivery address.' };
  if (!['dhaka', 'outside'].includes(deliveryArea)) return { error: 'Choose a delivery area.' };

  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    if (id && !one('SELECT id FROM customer_addresses WHERE id=? AND customer_id=?', id, customer.id)) {
      conn.exec('ROLLBACK');
      return { error: 'Address not found.' };
    }
    const count = one('SELECT COUNT(*) AS count FROM customer_addresses WHERE customer_id=?', customer.id).count;
    const makeDefault = f.get('isDefault') === 'on' || !count;
    if (makeDefault) run('UPDATE customer_addresses SET is_default=0 WHERE customer_id=?', customer.id);
    if (id) {
      run(`UPDATE customer_addresses SET label=?,house_no=?,road_no=?,area_name=?,delivery_area=?,is_default=?
        WHERE id=? AND customer_id=?`,
      label, houseNo, roadNo, deliveryAddress, deliveryArea, makeDefault ? 1 : 0, id, customer.id);
    } else {
      run(`INSERT INTO customer_addresses(customer_id,label,house_no,road_no,area_name,delivery_area,is_default)
        VALUES(?,?,?,?,?,?,?)`,
      customer.id, label, houseNo, roadNo, deliveryAddress, deliveryArea, makeDefault ? 1 : 0);
    }
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/account/addresses');
  revalidatePath('/checkout');
  return { ok: 'Address saved.' };
}

export async function deleteCustomerAddress(_, f) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const id = Number(f.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) return { error: 'Address not found.' };
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const address = one('SELECT is_default FROM customer_addresses WHERE id=? AND customer_id=?', id, customer.id);
    if (!address) {
      conn.exec('ROLLBACK');
      return { error: 'Address not found.' };
    }
    run('DELETE FROM customer_addresses WHERE id=? AND customer_id=?', id, customer.id);
    if (address.is_default) {
      const next = one('SELECT id FROM customer_addresses WHERE customer_id=? ORDER BY id LIMIT 1', customer.id);
      if (next) run('UPDATE customer_addresses SET is_default=1 WHERE id=? AND customer_id=?', next.id, customer.id);
    }
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/account/addresses');
  revalidatePath('/checkout');
  return { ok: 'Address removed.' };
}

export async function setDefaultCustomerAddress(_, f) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const id = Number(f.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) return { error: 'Address not found.' };
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    if (!one('SELECT id FROM customer_addresses WHERE id=? AND customer_id=?', id, customer.id)) {
      conn.exec('ROLLBACK');
      return { error: 'Address not found.' };
    }
    run('UPDATE customer_addresses SET is_default=0 WHERE customer_id=?', customer.id);
    run('UPDATE customer_addresses SET is_default=1 WHERE id=? AND customer_id=?', id, customer.id);
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/account/addresses');
  revalidatePath('/checkout');
  return { ok: 'Default address updated.' };
}

export async function setCustomerWishlist(_, f) {
  const customer = await currentCustomer();
  if (!customer) return { error: 'Log in to save products to your wishlist.' };
  const productId = Number(f.get('productId'));
  const intent = text(f, 'intent', 10);
  if (!Number.isSafeInteger(productId) || productId < 1 || !['add', 'remove'].includes(intent))
    return { error: 'This wishlist update is invalid.' };
  const product = one('SELECT slug FROM products WHERE id=?', productId);
  if (!product) return { error: 'This product is no longer available.' };
  if (intent === 'add') {
    if (!one('SELECT id FROM products WHERE id=? AND active=1', productId))
      return { error: 'This product is no longer available.' };
    run('INSERT OR IGNORE INTO customer_wishlist(customer_id,product_id) VALUES(?,?)', customer.id, productId);
  } else {
    run('DELETE FROM customer_wishlist WHERE customer_id=? AND product_id=?', customer.id, productId);
  }
  revalidatePath('/account/wishlist');
  revalidatePath(`/product/${product.slug}`);
  return { saved: intent === 'add' };
}

export async function setStatus(f) {
  await requireAdmin();
  const id = int(f.get('id')), status = text(f, 'status');
  if (!STATUSES.includes(status)) return;
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const o = one('SELECT status,code,customer_id FROM orders WHERE id=?', id);
    if (!o || o.status === 'Cancelled' || o.status === status) {
      conn.exec('COMMIT');
      return;
    }
    if (status === 'Cancelled')
      run('UPDATE products SET stock = stock + (SELECT SUM(qty) FROM order_items WHERE order_id=? AND product_id=products.id) WHERE id IN (SELECT product_id FROM order_items WHERE order_id=?)', id, id);
    run('UPDATE orders SET status=? WHERE id=?', status, id);
    run('INSERT INTO order_status_log(order_id,status) VALUES(?,?)', id, status);
    if (o.customer_id)
      storeCustomerNotification(o.customer_id, 'order', 'Order status updated', `Order ${o.code} is now ${status}.`, '/my-orders');
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
  revalidatePath('/account');
  revalidatePath('/my-orders');
  revalidatePath('/account/notifications');
}

export async function cancelCustomerOrder(formData) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const id = Number(formData.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) redirect('/my-orders');

  const conn = db();
  let outcome = 'missing';
  let orderCode = '';
  conn.exec('BEGIN IMMEDIATE');
  try {
    const order = one('SELECT id,code,status FROM orders WHERE id=? AND customer_id=?', id, customer.id);
    if (order?.status === 'New') {
      run('UPDATE products SET stock = stock + (SELECT SUM(qty) FROM order_items WHERE order_id=? AND product_id=products.id) WHERE id IN (SELECT product_id FROM order_items WHERE order_id=?)', id, id);
      const result = run("UPDATE orders SET status='Cancelled' WHERE id=? AND customer_id=? AND status='New'", id, customer.id);
      if (result.changes !== 1) throw new Error('The order could not be cancelled.');
      run("INSERT INTO order_status_log(order_id,status) VALUES(?,'Cancelled')", id);
      orderCode = order.code;
      outcome = 'cancelled';
    } else if (order) {
      outcome = 'not-cancellable';
    }
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }

  if (outcome === 'cancelled')
    storeCustomerNotification(customer.id, 'order', 'Order cancelled', `Your order ${orderCode} was cancelled.`, '/my-orders');
  revalidatePath('/', 'layout');
  revalidatePath('/my-orders');
  revalidatePath(`/my-orders/${id}`);
  if (outcome === 'missing') redirect('/my-orders?error=not-found');
  if (outcome === 'not-cancellable') redirect(`/my-orders/${id}?error=not-cancellable`);
  redirect(`/my-orders/${id}?cancelled=1`);
}

const offerFields = f => [Math.min(90, int(f.get('offer'))), text(f, 'badge', 14), f.get('badge_style') === 'tag' ? 'tag' : 'burst'];

async function saveImage(file) {
  if (!file || typeof file === 'string' || !file.size) return null;
  if (file.size >= 2_000_000) throw new Error('Image must be under 2 MB.');
  const b = Buffer.from(await file.arrayBuffer());
  const image = sharp(b, { failOn: 'error' });
  let format;
  try {
    format = (await image.metadata()).format;
  } catch {
    throw new Error('Use a valid JPG, PNG or WEBP image.');
  }
  const ext = format === 'jpeg' ? 'jpg' : format === 'png' || format === 'webp' ? format : null;
  if (!ext) throw new Error('Use a JPG, PNG or WEBP image.');
  let processed;
  try {
    processed = await image.rotate().toFormat(format).toBuffer();
  } catch {
    throw new Error('Use a valid JPG, PNG or WEBP image.');
  }
  const name = `${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(path.join(DATA_DIR, 'uploads', name), processed);
  return `/uploads/${name}`;
}

export async function saveProduct(_, f) {
  await requireAdmin();
  const id = int(f.get('id')), name = text(f, 'name', 80), price = int(f.get('price'));
  if (!name || !price) return { error: 'Enter a name and a price.' };
  const galleryFiles = f.getAll('galleryImages').filter(file => file && typeof file !== 'string' && file.size);
  if (galleryFiles.length > PRODUCT_GALLERY_LIMIT)
    return { error: `Choose no more than ${PRODUCT_GALLERY_LIMIT} additional photos.` };
  let image;
  let gallery = null;
  try {
    image = await saveImage(f.get('image'));
    if (galleryFiles.length) {
      const images = [];
      for (const file of galleryFiles) images.push(await saveImage(file));
      gallery = JSON.stringify(images);
    } else if (f.get('clearGallery') === 'on') {
      gallery = '[]';
    }
  } catch (e) { return { error: e.message }; }
  const color = /^#[0-9a-f]{6}$/i.test(text(f, 'color')) ? text(f, 'color') : '#E5341F';
  const vals = [name, text(f, 'bangla', 80), text(f, 'category', 40) || 'Snacks', price, text(f, 'weight', 30),
    int(f.get('stock')), color, text(f, 'description', 600), f.get('active') ? 1 : 0, ...offerFields(f)];
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const previous = id ? one('SELECT name,offer,active FROM products WHERE id=?', id) : null;
    if (id && !previous) {
      conn.exec('ROLLBACK');
      return { error: 'Product not found.' };
    }
    if (id) {
      run('UPDATE products SET name=?,bangla=?,category=?,price=?,weight=?,stock=?,color=?,description=?,active=?,offer=?,badge=?,badge_style=? WHERE id=?', ...vals, id);
      if (image) run('UPDATE products SET image=? WHERE id=?', image, id);
      if (gallery !== null) run('UPDATE products SET gallery=? WHERE id=?', gallery, id);
    } else {
      const slug = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item') + '-' + randomBytes(2).toString('hex');
      const result = run('INSERT INTO products(name,bangla,category,price,weight,stock,color,description,active,offer,badge,badge_style,slug,image) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ...vals, slug, image || '');
      if (gallery !== null) run('UPDATE products SET gallery=? WHERE id=?', gallery, Number(result.lastInsertRowid));
    }
    const nextOffer = vals[9], active = vals[8];
    if (active && nextOffer > 0 && (!previous?.active || previous.offer !== nextOffer))
      notifyCustomers('Snack offer available', `${name} is now ${nextOffer}% off.`, '/shop');
    else if (previous?.active && previous.offer > 0 && (!active || !nextOffer))
      notifyCustomers('Snack offer ended', `The offer on ${previous.name} has ended.`, '/shop');
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}

export async function addProductReview(_, formData) {
  const customer = await currentCustomer();
  if (!customer) return { error: 'Log in to write a review.' };
  const productId = Number(formData.get('productId'));
  const rating = Number(formData.get('rating'));
  const comment = String(formData.get('comment') ?? '').trim();
  if (!Number.isSafeInteger(productId) || productId < 1) return { error: 'This product is unavailable.' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Choose a rating from 1 to 5.' };
  if (comment.length < 10 || comment.length > 1000)
    return { error: 'Write a review between 10 and 1,000 characters.' };

  const product = one('SELECT id,slug FROM products WHERE id=? AND active=1', productId);
  if (!product) return { error: 'This product is unavailable.' };
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    if (!one(`SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id
      WHERE o.customer_id=? AND oi.product_id=? AND o.status='Delivered' LIMIT 1`, customer.id, productId)) {
      conn.exec('ROLLBACK');
      return { error: 'You can review this product after your order is delivered.' };
    }
    if (one('SELECT 1 FROM product_reviews WHERE product_id=? AND customer_id=?', productId, customer.id)) {
      conn.exec('ROLLBACK');
      return { error: 'You have already reviewed this product.' };
    }
    run('INSERT INTO product_reviews(product_id,customer_id,rating,comment) VALUES(?,?,?,?)',
      productId, customer.id, rating, comment);
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }

  revalidatePath(`/product/${product.slug}`);
  return { ok: 'Thanks for sharing your review.' };
}

export async function saveSettings(f) {
  await requireAdmin();
  for (const k of ['delivery_dhaka', 'delivery_outside', 'bkash', 'nagad', 'phone', 'email']) {
    const v = k.startsWith('delivery') ? String(int(f.get(k))) : text(f, k, 80);
    run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v);
  }
  revalidatePath('/', 'layout');
}

export async function testNotifications(_, f) {
  await requireAdmin();
  return sendTestNotifications();
}

const upsert = (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v);
const BITS = ['chili', 'peanut', 'sev', 'chip', 'stick'];

// One action for every hero picture: a packet, a floating snack or the background
export async function saveHeroImage(_, f) {
  await requireAdmin();
  const slot = text(f, 'slot'), id = int(f.get('id'));
  const isBit = BITS.includes(slot.replace('bit_', '')) && slot.startsWith('bit_');
  if (!isBit && slot !== 'hero_bg' && !(slot === 'pack' && id)) return { error: 'Unknown picture.' };
  let image = '';
  if (f.get('intent') !== 'reset') {
    try { image = await saveImage(f.get('image')); } catch (e) { return { error: e.message }; }
    if (!image) return { error: 'Choose a picture first.' };
  }
  if (slot === 'pack') run('UPDATE products SET hero_image=? WHERE id=?', image, id);
  else upsert(slot, image);
  revalidatePath('/', 'layout');
  return { ok: image ? 'Picture changed.' : 'Default picture restored.' };
}

export async function saveHeroText(_, f) {
  await requireAdmin();
  upsert('hero_title', text(f, 'hero_title', 80));
  upsert('hero_text', text(f, 'hero_text', 200));
  upsert('hero_button', text(f, 'hero_button', 30) || 'Shop all snacks');
  upsert('hero_bits', f.get('hero_bits') ? '1' : '0');
  revalidatePath('/', 'layout');
  return { ok: 'Saved.' };
}

export async function saveHeroProducts(_, f) {
  await requireAdmin();
  const chosen = f.getAll('show').map(int);
  if (!chosen.length) return { error: 'Keep at least one product in the hero.' };
  for (const { id } of all('SELECT id FROM products'))
    run('UPDATE products SET hero=?, hero_order=? WHERE id=?', chosen.includes(id) ? 1 : 0, int(f.get(`order_${id}`)), id);
  revalidatePath('/', 'layout');
  return { ok: 'Saved.' };
}

export async function saveOffer(_, f) {
  await requireAdmin();
  const title = text(f, 'title', 100), percent = int(f.get('percent'));
  const target = text(f, 'target', 60), starts = text(f, 'starts', 10), ends = text(f, 'ends', 10);
  if (!title) return { error: 'Write the offer text customers will see.' };
  if (percent > 90) return { error: 'Discount must be between 0 and 90.' };
  if (!/^(all|cat:.+|prod:\d+)$/.test(target)) return { error: 'Choose what the offer is for.' };
  if (starts && ends && ends < starts) return { error: 'The end date is before the start date.' };
  const offer = { title, percent, target, starts, ends, active: 1 };
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    run('INSERT INTO offers(title,percent,target,starts,ends) VALUES(?,?,?,?,?)', title, percent, target, starts, ends);
    if (offerHasNotExpired(offer))
      notifyOffer(title, percent, starts, 'New offer');
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
  return { ok: 'Offer added.' };
}

export async function changeOffer(f) {
  await requireAdmin();
  const id = int(f.get('id'));
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const offer = one('SELECT title,percent,starts,ends,active FROM offers WHERE id=?', id);
    if (!offer) {
      conn.exec('COMMIT');
      return;
    }
    const wasLive = offerIsLive(offer);
    if (f.get('intent') === 'delete') {
      run('DELETE FROM offers WHERE id=?', id);
      notifyCustomers('Offer removed', offerMessage(offer.title, offer.percent), '/shop');
    } else {
      const next = { ...offer, active: offer.active ? 0 : 1 };
      run('UPDATE offers SET active=? WHERE id=?', next.active, id);
      if (next.active && offerHasNotExpired(next))
        notifyOffer(offer.title, offer.percent, offer.starts, 'Offer is live');
      else if (!next.active)
        notifyCustomers(wasLive ? 'Offer ended' : 'Offer withdrawn', offerMessage(offer.title, offer.percent), '/shop');
    }
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
}

export async function saveHeroItem(_, f) {
  await requireAdmin();
  const id = int(f.get('id')), name = text(f, 'name', 80), price = int(f.get('price'));
  if (!id || !name || !price) return { error: 'Enter a name and a price.' };
  const [offer, badge, badgeStyle] = offerFields(f);
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const previous = one('SELECT name,offer,active FROM products WHERE id=?', id);
    if (!previous) {
      conn.exec('ROLLBACK');
      return { error: 'Product not found.' };
    }
    run('UPDATE products SET name=?,bangla=?,price=?,weight=?,description=?,offer=?,badge=?,badge_style=? WHERE id=?',
      name, text(f, 'bangla', 80), price, text(f, 'weight', 30), text(f, 'description', 600), offer, badge, badgeStyle, id);
    if (previous.active && offer > 0 && previous.offer !== offer)
      notifyCustomers('Snack offer available', `${name} is now ${offer}% off.`, '/shop');
    else if (previous.active && previous.offer > 0 && !offer)
      notifyCustomers('Snack offer ended', `The offer on ${previous.name} has ended.`, '/shop');
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
  return { ok: 'Saved.' };
}
