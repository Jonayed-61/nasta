import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export function configured() {
  return (process.env.ADMIN_PASSWORD || '').length >= 8 && (process.env.SESSION_SECRET || '').length >= 32;
}
const sign = v => createHmac('sha256', process.env.SESSION_SECRET + process.env.ADMIN_PASSWORD).update(v).digest('hex');
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
export const passwordOk = p => configured() && same(p, process.env.ADMIN_PASSWORD);
export function token() { const exp = String(Date.now() + 8 * 3600e3); return `${exp}.${sign(exp)}`; }
export async function isAdmin() {
  if (!configured()) return false;
  const [exp, mac] = ((await cookies()).get('nasta_admin')?.value || '').split('.');
  return !!mac && Number(exp) > Date.now() && same(mac, sign(exp));
}
export async function requireAdmin() { if (!(await isAdmin())) redirect('/admin/login'); }
