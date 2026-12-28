import { isAdmin } from '@/lib/auth';
import { one } from '@/lib/db';

export async function GET() {
  if (!(await isAdmin()))
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const { count } = one("SELECT COUNT(*) AS count FROM orders WHERE status='New'");
  return Response.json({ count: Number(count) }, { headers: { 'Cache-Control': 'no-store' } });
}
