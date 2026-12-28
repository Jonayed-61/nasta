'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { db, run, one, all, settings, DATA_DIR } from './db';
import { today, withOffers } from './offers';
import { passwordOk, token, requireAdmin, configured } from './auth';
import { checkCustomerPassword, clearPendingGoogleSignup, customerAuthConfigured, currentCustomer, endCustomerSession, hashCustomerPassword, normalizeEmail, pendingGoogleSignup, startCustomerSession, validEmail } from './customer-auth';
import { STATUSES } from './format';
import { sendOrderNotifications, sendTestNotifications } from './notifications';

const text = (f, k, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const int = v => Math.max(0, Math.min(1_000_000, Math.floor(Number(v) || 0)));
const normalizePhone = value => String(value ?? '').trim().replace(/[\s-]/g, '').replace(/^\+?88/, '');

function customerLoginLimited(phone) {
  const attempts = globalThis.__customerLoginAttempts ??= new Map();
  const state = attempts.get(phone);
  if (!state) return false;
  if (!state.until) return false;
  if (state.until > Date.now()) return true;
  attempts.delete(phone);
  return false;
}

function recordCustomerLoginFailure(phone) {
  const attempts = globalThis.__customerLoginAttempts ??= new Map();
  const state = attempts.get(phone) || { count: 0 };
  state.count += 1;
  if (state.count >= 5) {
    state.count = 0;
    state.until = Date.now() + 60_000;
  }
  attempts.set(phone, state);
}

function trackLookupLimited(ip) {
  const attempts = globalThis.__trackLookupAttempts ??= new Map();
  const state = attempts.get(ip);
  if (!state?.until) return false;
  if (state.until > Date.now()) return true;
  attempts.delete(ip);
  return false;
}

function recordTrackLookupFailure(ip) {
  const attempts = globalThis.__trackLookupAttempts ??= new Map();
  const now = Date.now();
  const previous = attempts.get(ip);
  const state = previous?.startedAt && now - previous.startedAt < 60_000
    ? previous : { count: 0, startedAt: now };
  state.count += 1;
  if (state.count >= 5) {
    state.count = 0;
    state.until = now + 60_000;
  }
  attempts.set(ip, state);
  if (attempts.size > 10_000)
    while (attempts.size > 5_000) attempts.delete(attempts.keys().next().value);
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
  return h.get('x-real-ip') || h.get('cf-connecting-ip')
    || h.get('x-forwarded-for')?.split(',').pop().trim() || 'unknown';
}

export async function placeOrder(input) {
  const d = input || {};
  const s = k => String(d[k] ?? '').trim().slice(0, 300);
  const customer = await currentCustomer();
  const name = customer?.name || s('name');
  const phone = customer?.phone || normalizePhone(s('phone'));
  if (name.length < 2) return { error: 'Enter your name.' };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: 'Enter an 11-digit mobile number, like 01712345678.' };
  if (s('address').length < 8) return { error: 'Enter your full delivery address.' };
  if (!['dhaka', 'outside'].includes(d.area)) return { error: 'Choose a delivery area.' };
  const cfg = settings();
  const payment = ['bKash', 'Nagad'].includes(d.payment) && cfg[d.payment.toLowerCase()] ? d.payment : 'Cash on delivery';
  if (payment !== 'Cash on delivery' && s('trx').length < 6) return { error: `Enter the ${payment} transaction ID.` };
  const items = Array.isArray(d.items) ? d.items.slice(0, 50) : [];
  if (!items.length) return { error: 'Your cart is empty.' };

  const code = 'NS-' + randomBytes(4).toString('hex').toUpperCase();
  const conn = db();
  conn.exec('BEGIN IMMEDIATE');
  try {
    const lines = [];
    let subtotal = 0;
    for (const it of items) {
      const qty = int(it?.qty);
      const row = one('SELECT * FROM products WHERE id=? AND active=1', int(it?.id));
      const p = row && withOffers([row])[0];
      if (!p || qty < 1) throw new Error('A product in your cart is no longer available. Remove it and try again.');
      // Atomic check so two buyers cannot take the same last packet
      if (!run('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', qty, p.id, qty).changes)
        throw new Error(`Not enough stock for ${p.name}. Lower the quantity.`);
      subtotal += p.price * qty;
      lines.push([p.id, p.name, p.price, qty]);
    }
    if (subtotal !== int(d.subtotal)) throw new Error('A price or offer has just changed. Reload this page to see the new total.');
    const delivery = int(d.area === 'dhaka' ? cfg.delivery_dhaka : cfg.delivery_outside);
    const { lastInsertRowid } = run('INSERT INTO orders(code,name,phone,address,area,payment,trx,note,subtotal,delivery,total,customer_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      code, name, phone, s('address'), d.area, payment, s('trx'), s('note'), subtotal, delivery, subtotal + delivery, customer?.id || null);
    for (const l of lines) run('INSERT INTO order_items VALUES(?,?,?,?,?)', lastInsertRowid, ...l);
    run("INSERT INTO order_status_log(order_id,status) VALUES(?,'New')", lastInsertRowid);
    conn.exec('COMMIT');
    if (customer)
      storeCustomerNotification(customer.id, 'order', 'Order placed', `Your order ${code} has been placed.`, '/account#orders');
    try {
      const notification = {
        id: Number(lastInsertRowid), code, name, phone, address: s('address'), items: lines.map(([, itemName, price, qty]) => ({
          name: itemName, price, qty
        })), subtotal, delivery, total: subtotal + delivery, payment, trx: s('trx')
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
  if (customer) revalidatePath('/account');
  return { code };
}

export async function trackOrder(_, f) {
  const ip = await trackingClientIp();
  if (trackLookupLimited(ip)) return { error: 'Too many lookup attempts. Wait one minute and try again.' };
  const code = text(f, 'code', 32).toUpperCase();
  const phone = normalizePhone(f.get('phone'));
  const failed = { error: 'No order matches that code and number. Check both and try again.' };
  if (!code || !/^01[3-9]\d{8}$/.test(phone)) {
    recordTrackLookupFailure(ip);
    return failed;
  }
  const order = one(`SELECT id,code,name,status,created,subtotal,delivery,total,payment
    FROM orders WHERE code=? AND phone=?`, code, phone);
  if (!order) {
    recordTrackLookupFailure(ip);
    return failed;
  }
  globalThis.__trackLookupAttempts?.delete(ip);
  return {
    order: {
      ...order,
      items: all('SELECT name,price,qty FROM order_items WHERE order_id=?', order.id),
      statusLog: all('SELECT status,changed_at FROM order_status_log WHERE order_id=? ORDER BY id', order.id)
    }
  };
}

export async function login(_, f) {
  if (!configured()) return { error: 'Set ADMIN_PASSWORD and SESSION_SECRET in .env.local, then restart.' };
  const g = (globalThis.__login ??= { n: 0, until: 0 });
  if (g.until > Date.now()) return { error: 'Too many attempts. Wait one minute.' };
  if (!passwordOk(text(f, 'password', 200))) {
    if (++g.n >= 5) { g.n = 0; g.until = Date.now() + 60000; }
    return { error: 'Wrong password.' };
  }
  g.n = 0;
  (await cookies()).set('nasta_admin', token(), { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 8 * 3600,
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== '1' });
  redirect('/admin');
}
export async function logout() { (await cookies()).delete('nasta_admin'); redirect('/admin/login'); }

export async function customerSignup(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is set to at least 32 characters.' };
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
  redirect('/account');
}

export async function customerLogin(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is set to at least 32 characters.' };
  const identifier = String(f.get('identifier') ?? '').trim();
  const emailLogin = identifier.includes('@');
  const loginId = emailLogin ? normalizeEmail(identifier) : normalizePhone(identifier);
  const password = String(f.get('password') ?? '');
  if ((emailLogin ? !validEmail(loginId) : !/^01[3-9]\d{8}$/.test(loginId)) || password.length > 200)
    return { error: 'Invalid mobile number, email or password.' };
  if (customerLoginLimited(loginId)) return { error: 'Too many attempts. Wait one minute and try again.' };

  const customer = one(`SELECT id,password_hash FROM customers WHERE ${emailLogin ? 'email' : 'phone'}=?`, loginId);
  const valid = await checkCustomerPassword(password, customer?.password_hash);
  if (!customer || !valid) {
    recordCustomerLoginFailure(loginId);
    return { error: 'Invalid mobile number, email or password.' };
  }
  globalThis.__customerLoginAttempts.delete(loginId);
  await startCustomerSession(customer.id);
  redirect('/account');
}

export async function customerGoogleSignup(_, f) {
  if (!customerAuthConfigured()) return { error: 'Customer login is unavailable until SESSION_SECRET is configured.' };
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
  redirect('/account');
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
  if (email && !validEmail(email)) return { error: 'Enter a valid email address.' };
  if (address && address.length < 8) return { error: 'Enter a full delivery address or leave it empty.' };
  if (email && one('SELECT id FROM customers WHERE email=? AND id<>?', email, customer.id))
    return { error: 'Another account already uses this email.' };
  run('UPDATE customers SET name=?,email=?,address=? WHERE id=?', name, email || null, address, customer.id);
  revalidatePath('/account');
  revalidatePath('/checkout');
  return { ok: 'Profile saved.' };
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
      storeCustomerNotification(o.customer_id, 'order', 'Order status updated', `Order ${o.code} is now ${status}.`, '/account#orders');
    conn.exec('COMMIT');
  } catch (error) {
    conn.exec('ROLLBACK');
    throw error;
  }
  revalidatePath('/', 'layout');
  revalidatePath('/account');
  revalidatePath('/account/notifications');
}

const offerFields = f => [Math.min(90, int(f.get('offer'))), text(f, 'badge', 14), f.get('badge_style') === 'tag' ? 'tag' : 'burst'];

async function saveImage(file) {
  if (!file || typeof file === 'string' || !file.size) return null;
  if (file.size > 2_000_000) throw new Error('Image must be under 2 MB.');
  const b = Buffer.from(await file.arrayBuffer());
  const ext = b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.subarray(1, 4).toString() === 'PNG' ? 'png'
    : b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
  if (!ext) throw new Error('Use a JPG, PNG or WEBP image.');
  const name = `${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(path.join(DATA_DIR, 'uploads', name), b);
  return `/uploads/${name}`;
}

export async function saveProduct(_, f) {
  await requireAdmin();
  const id = int(f.get('id')), name = text(f, 'name', 80), price = int(f.get('price'));
  if (!name || !price) return { error: 'Enter a name and a price.' };
  let image;
  try { image = await saveImage(f.get('image')); } catch (e) { return { error: e.message }; }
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
    } else {
      const slug = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item') + '-' + randomBytes(2).toString('hex');
      run('INSERT INTO products(name,bangla,category,price,weight,stock,color,description,active,offer,badge,badge_style,slug,image) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ...vals, slug, image || '');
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
