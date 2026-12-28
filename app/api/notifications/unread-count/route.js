import { currentCustomer } from '@/lib/customer-auth';
import { one } from '@/lib/db';

export async function GET() {
  const customer = await currentCustomer();
  if (!customer)
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const { count } = one('SELECT COUNT(*) AS count FROM customer_notifications WHERE customer_id=? AND read_at IS NULL', customer.id);
  return Response.json({ count: Number(count) }, { headers: { 'Cache-Control': 'no-store' } });
}
