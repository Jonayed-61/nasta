import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cancelCustomerOrder } from '@/lib/actions';
import { currentCustomer } from '@/lib/customer-auth';
import { all, one } from '@/lib/db';
import { STATUSES, tk } from '@/lib/format';
import OrderItems from '@/components/OrderItems';

const ORDER_STEPS = STATUSES.filter(status => status !== 'Cancelled');
const DHAKA_TIME_FORMATTER = new Intl.DateTimeFormat('en-BD', {
  timeZone: 'Asia/Dhaka',
  dateStyle: 'medium',
  timeStyle: 'short'
});

function formatStatusTime(value) {
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const timestamp = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return { dateTime: date.toISOString(), label: DHAKA_TIME_FORMATTER.format(date) };
}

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
  const statusLog = all('SELECT status,changed_at FROM order_status_log WHERE order_id=? ORDER BY id', order.id);
  const statusTimes = new Map(statusLog.map(({ status, changed_at }) => [status, formatStatusTime(changed_at)]));
  const currentStep = ORDER_STEPS.indexOf(order.status);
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
        {order.status === 'Cancelled' ? (
          cancelled !== '1' && <p className="error" role="status">This order was cancelled.</p>
        ) : (
          <ol className="order-progress" aria-label="Order progress">
            {ORDER_STEPS.map((status, index) => {
              const time = statusTimes.get(status);
              const isCurrent = index === currentStep;
              const isComplete = index < currentStep;
              return (
                <li
                  key={status}
                  className={`order-progress-step${isComplete ? ' is-complete' : ''}${isCurrent ? ' is-current' : ''}`}
                  style={{ '--step-delay': `${index * 220}ms` }}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="order-progress-marker" aria-hidden="true" />
                  <span className="order-progress-copy">
                    <span className="order-progress-label">{status}</span>
                    {statusTimes.has(status) && (time
                      ? <time className="order-progress-time" dateTime={time.dateTime}>{time.label}</time>
                      : <span className="order-progress-time">Time unavailable</span>)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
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
        {order.status !== 'New' && order.status !== 'Cancelled' && <p>Confirmed orders can no longer be cancelled.</p>}
      </div>
    </section>
  );
}
