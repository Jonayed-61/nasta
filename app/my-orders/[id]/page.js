import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cancelCustomerOrder } from '@/lib/actions';
import { currentCustomer } from '@/lib/customer-auth';
import { all, one } from '@/lib/db';
import { tk } from '@/lib/format';
import OrderItems from '@/components/OrderItems';

export default async function MyOrderDetailsPage({ params, searchParams }) {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isSafeInteger(orderId) || orderId < 1) notFound();

  const order = one('SELECT * FROM orders WHERE id=? AND customer_id=?', orderId, customer.id);
  if (!order) notFound();
  const items = all(`SELECT oi.product_id,oi.name,oi.price,oi.qty,p.slug,p.image
    FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id
    WHERE oi.order_id=? ORDER BY oi.rowid`, order.id);
  const { cancelled, error } = await searchParams;

  return (
    <section className="wrap narrow">
      <Link className="cart-continue" href="/my-orders">← Back to my orders</Link>
      <h1>{order.code}</h1>
      {cancelled === '1' && <p className="ok" role="status">Your order was cancelled and the stock returned.</p>}
      {error === 'not-cancellable' && <p className="error" role="alert">This order is already cancelled or has been confirmed and can no longer be cancelled.</p>}
      <div className="panel">
        <div className="row between">
          <span className={`tag ${order.status}`}>{order.status}</span>
          <small>{order.created}</small>
        </div>
        <h2>Order details</h2>
        <OrderItems items={items} />
        <hr />
        <p><strong>Delivery address</strong><br />{order.address}</p>
        <p><strong>Delivery area:</strong> {order.area === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
        <p><strong>Payment:</strong> {order.payment}</p>
        {order.note && <p><strong>Order note:</strong> {order.note}</p>}
        <p className="row between"><span>Subtotal</span><span>{tk(order.subtotal)}</span></p>
        <p className="row between"><span>Delivery</span><span>{tk(order.delivery)}</span></p>
        <p className="row between total"><strong>Total</strong><strong>{tk(order.total)}</strong></p>
        {order.status === 'New' && (
          <form action={cancelCustomerOrder}>
            <input type="hidden" name="id" value={order.id} />
            <button className="btn ghost" type="submit">Cancel this order</button>
          </form>
        )}
        {order.status === 'Cancelled' && cancelled !== '1' && <p className="error" role="status">This order was cancelled.</p>}
        {order.status !== 'New' && order.status !== 'Cancelled' && <p>Confirmed orders can no longer be cancelled.</p>}
      </div>
    </section>
  );
}
