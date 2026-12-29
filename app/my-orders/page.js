import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentCustomer } from '@/lib/customer-auth';
import { all } from '@/lib/db';
import OrderItems from '@/components/OrderItems';
import { tk } from '@/lib/format';

export default async function MyOrdersPage({ searchParams }) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');

  const { cancelled, error } = await searchParams;
  const orders = all(`SELECT id,code,status,total,created FROM orders
    WHERE customer_id=? ORDER BY created DESC,id DESC LIMIT 100`, customer.id);
  const itemsByOrder = new Map();
  for (const item of all(`SELECT oi.order_id,oi.product_id,oi.name,oi.price,oi.qty,p.slug,p.image
    FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id
    WHERE oi.order_id IN (SELECT id FROM orders WHERE customer_id=? ORDER BY created DESC,id DESC LIMIT 100)
    ORDER BY oi.order_id,oi.rowid`, customer.id)) {
    const items = itemsByOrder.get(item.order_id) || [];
    items.push(item);
    itemsByOrder.set(item.order_id, items);
  }
  const errorMessage = error === 'not-found' ? 'That order could not be found.'
    : error === 'not-cancellable' ? 'That order can no longer be cancelled.' : null;

  return (
    <section className="wrap narrow">
      <div className="row between">
        <h1>My orders</h1>
        <Link className="btn ghost" href="/account">My account</Link>
      </div>
      {cancelled === '1' && <p className="ok" role="status">Your order was cancelled and the stock returned.</p>}
      {errorMessage && <p className="error" role="alert">{errorMessage}</p>}
      {!orders.length ? <div className="panel"><p>You have not placed any orders yet.</p><Link className="btn" href="/shop">Browse snacks</Link></div> : (
        <div className="my-order-list">
          {orders.map(order => (
            <article className="panel my-order-card" key={order.id}>
              <div className="row between">
                <div><Link href={`/my-orders/${order.id}`}><strong>{order.code}</strong></Link><small>{order.created}</small></div>
                <span className={`tag ${order.status}`}>{order.status}</span>
              </div>
              <OrderItems items={itemsByOrder.get(order.id) || []} />
              <p className="row between"><span>Total</span><strong>{tk(order.total)}</strong></p>
              <Link className="btn ghost" href={`/my-orders/${order.id}`}>View order</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
