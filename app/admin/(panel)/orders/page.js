import OrderTable from '@/components/OrderTable';
import { all } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
export default async function Page() {
  await requireAdmin();
  return <><h1>Orders</h1><OrderTable orders={all('SELECT * FROM orders ORDER BY id DESC LIMIT 500')} /></>;
}
