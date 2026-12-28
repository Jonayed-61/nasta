import Link from 'next/link';
import OrderTable from '@/components/OrderTable';
import { all, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { tk } from '@/lib/format';

export default async function Dashboard() {
  await requireAdmin();
  const s = one(`SELECT COUNT(*) orders, COALESCE(SUM(status='New'),0) fresh,
    COALESCE(SUM(CASE WHEN status='Delivered' THEN total ELSE 0 END),0) sales FROM orders`);
  const low = all('SELECT id,name,stock FROM products WHERE active=1 AND stock<10 ORDER BY stock');
  return (
    <>
      <h1>Dashboard</h1>
      <dl className="stats">
        <div><dt>Orders waiting</dt><dd>{s.fresh}</dd></div>
        <div><dt>All orders</dt><dd>{s.orders}</dd></div>
        <div><dt>Delivered sales</dt><dd>{tk(s.sales)}</dd></div>
      </dl>
      {low.length > 0 && <div className="panel"><h2>Low stock</h2>{low.map(p => <p key={p.id}><Link href={`/admin/products/${p.id}`}>{p.name}</Link>: {p.stock} left</p>)}</div>}
      <h2>Latest orders</h2>
      <OrderTable orders={all('SELECT * FROM orders ORDER BY id DESC LIMIT 8')} />
    </>
  );
}
