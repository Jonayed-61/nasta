import OrderTable from '@/components/OrderTable';
import { all } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
export default async function Page() {
  await requireAdmin();
  return <>
    <div className="row between">
      <h1>Orders</h1>
      <a className="btn" href="/api/admin/orders/export">Export all orders CSV</a>
    </div>
    <OrderTable orders={all('SELECT * FROM orders ORDER BY id DESC LIMIT 500')} />
  </>;
}
