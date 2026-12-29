import { notFound } from 'next/navigation';
import { one, all } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { setStatus } from '@/lib/actions';
import { tk, STATUSES } from '@/lib/format';

export default async function Page({ params }) {
  await requireAdmin();
  const { id } = await params;
  const o = one('SELECT * FROM orders WHERE id=?', Number(id));
  if (!o) notFound();
  return (
    <>
      <h1>{o.code}</h1>
      <div className="panel">
        <p><strong>{o.name}</strong>, {o.phone}</p>
        <p>{o.address} ({o.area === 'dhaka' ? 'inside Dhaka' : 'outside Dhaka'})</p>
        <p>{o.payment}{o.trx && `, transaction ID ${o.trx}.`}</p>
        {o.payment !== 'Cash on delivery' && <p className="error"><strong>Payment verification:</strong> Confirm the money reached your wallet and the received amount matches the order total before confirming.</p>}
        {o.note && <p>Note: {o.note}</p>}
        <hr />
        {all('SELECT * FROM order_items WHERE order_id=?', o.id).map((i, n) => <p key={n} className="row between"><span>{i.qty} × {i.name}</span><span>{tk(i.qty * i.price)}</span></p>)}
        <p className="row between"><span>Delivery</span><span>{tk(o.delivery)}</span></p>
        <p className="row between total"><span>Total</span><strong>{tk(o.total)}</strong></p>
      </div>
      {o.status === 'Cancelled' ? <p>This order was cancelled and its stock returned.</p> : (
        <form action={setStatus} className="row">
          <input type="hidden" name="id" value={o.id} />
          <select name="status" defaultValue={o.status} key={o.status} aria-label="Order status">{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
          <button className="btn">Update status</button>
        </form>
      )}
    </>
  );
}
