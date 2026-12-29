import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { one } from './db';

const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = 'nasta_customer';
const SESSION_TTL = 8 * 60 * 60;
const GOOGLE_STATE_COOKIE = 'nasta_google_state';
const GOOGLE_SIGNUP_COOKIE = 'nasta_google_signup';
const GOOGLE_TTL = 10 * 60;

export function customerAuthConfigured() {
  return (process.env.SESSION_SECRET || '').length >= 32;
}

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function googleOAuthConfigured() {
  if (!customerAuthConfigured() || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return false;
  if (!process.env.APP_URL && process.env.NODE_ENV === 'production') return false;
  try {
    appOrigin();
    return true;
  } catch {
    return false;
  }
}

export function appOrigin() {
  const origin = process.env.APP_URL || 'http://localhost:3000';
  const url = new URL(origin);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    throw new Error('APP_URL must use HTTPS outside localhost.');
  return url.origin;
}

export function googleCallbackUrl() {
  return `${appOrigin()}/api/auth/google/callback`;
}

export async function hashCustomerPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

export async function checkCustomerPassword(password, storedHash) {
  const [salt, stored] = (storedHash || '').split(':');
  const hash = await scryptAsync(password, salt || '0'.repeat(32), 64);
  const expected = Buffer.from(stored || '0'.repeat(128), 'hex');
  return expected.length === hash.length && timingSafeEqual(hash, expected);
}

function sign(value) {
  return createHmac('sha256', process.env.SESSION_SECRET).update(value).digest('hex');
}

function same(a, b) {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

export function customerSessionToken(customerId, sessionVersion = 0) {
  const payload = `${customerId}.${sessionVersion}.${Date.now() + SESSION_TTL * 1000}`;
  return `${payload}.${sign(payload)}`;
}

export async function currentCustomer() {
  if (!customerAuthConfigured()) return null;
  const value = (await cookies()).get(SESSION_COOKIE)?.value || '';
  const parts = value.split('.');
  let id, sessionVersion, expires, signature, payload;
  if (parts.length === 3) {
    [id, expires, signature] = parts;
    sessionVersion = '0';
    payload = `${id}.${expires}`;
  } else if (parts.length === 4) {
    [id, sessionVersion, expires, signature] = parts;
    payload = `${id}.${sessionVersion}.${expires}`;
  } else return null;
  if (!/^\d+$/.test(id || '') || !/^\d+$/.test(sessionVersion || '') ||
      !/^\d+$/.test(expires || '') ||
      Number(expires) <= Date.now() || !signature) return null;

  if (!same(signature, sign(payload))) return null;
  return one('SELECT id,name,phone,email,address,created FROM customers WHERE id=? AND session_version=?',
    Number(id), Number(sessionVersion));
}

export async function startCustomerSession(customerId) {
  const customer = one('SELECT session_version FROM customers WHERE id=?', customerId);
  if (!customer) throw new Error('Cannot start a session for a missing customer.');
  (await cookies()).set(SESSION_COOKIE, customerSessionToken(customerId, customer.session_version), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL,
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== '1',
  });
}

export async function endCustomerSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function setGoogleOAuthState(state, verifier) {
  const store = await cookies();
  store.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: GOOGLE_TTL,
    secure: process.env.NODE_ENV === 'production',
  });
  store.set(`${GOOGLE_STATE_COOKIE}_verifier`, verifier, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: GOOGLE_TTL,
    secure: process.env.NODE_ENV === 'production',
  });
}

export async function consumeGoogleOAuthState(state) {
  const store = await cookies();
  const savedState = store.get(GOOGLE_STATE_COOKIE)?.value || '';
  const verifier = store.get(`${GOOGLE_STATE_COOKIE}_verifier`)?.value || '';
  store.delete(GOOGLE_STATE_COOKIE);
  store.delete(`${GOOGLE_STATE_COOKIE}_verifier`);
  if (!savedState || !state || !verifier || !same(savedState, state) || !/^[A-Za-z0-9_-]{43}$/.test(verifier))
    return null;
  return verifier;
}

export async function setPendingGoogleSignup(profile) {
  const payload = Buffer.from(JSON.stringify({ ...profile, expires: Date.now() + GOOGLE_TTL * 1000 })).toString('base64url');
  (await cookies()).set(GOOGLE_SIGNUP_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: GOOGLE_TTL,
    secure: process.env.NODE_ENV === 'production',
  });
}

export async function pendingGoogleSignup() {
  if (!customerAuthConfigured()) return null;
  const [payload, signature, extra] = ((await cookies()).get(GOOGLE_SIGNUP_COOKIE)?.value || '').split('.');
  if (!payload || !signature || extra !== undefined || !same(signature, sign(payload))) return null;
  try {
    const profile = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof profile.sub !== 'string' || typeof profile.email !== 'string' ||
        typeof profile.name !== 'string' || profile.expires <= Date.now()) return null;
    return profile;
  } catch {
    return null;
  }
}

export async function clearPendingGoogleSignup() {
  (await cookies()).delete(GOOGLE_SIGNUP_COOKIE);
}
