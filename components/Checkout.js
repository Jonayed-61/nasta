'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from './Cart';
import { placeOrder } from '@/lib/actions';
import { tk } from '@/lib/format';

export function CartView() {
  const { items, setQty, subtotal, ready } = useCart();
  if (!ready) return null;
  if (!items.length) return <p className="empty">Your cart is empty. <Link href="/shop">Pick some snacks</Link></p>;
  return (
    <>
      <ul className="lines">
        {items.map(i => (
          <li key={i.id}>
            <span>{i.name}<small>{tk(i.price)} each</small></span>
            <div className="stepper">
              <button aria-label={`Remove one ${i.name}`} onClick={() => setQty(i.id, i.qty - 1)}>−</button>
              <span>{i.qty}</span>
              <button aria-label={`Add one ${i.name}`} onClick={() => setQty(i.id, i.qty + 1)}>+</button>
            </div>
            <strong>{tk(i.price * i.qty)}</strong>
          </li>
        ))}
      </ul>
      <div className="row between total"><span>Subtotal {tk(subtotal)}</span><Link href="/checkout" className="btn big">Checkout</Link></div>
    </>
  );
}

export default function Checkout({ cfg, customer }) {
  const { items, subtotal, clear, ready } = useCart();
  const [area, setArea] = useState('dhaka');
  const [payment, setPayment] = useState('Cash on delivery');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const [placed, setPlaced] = useState(false);
  const router = useRouter();
  if (!ready || placed) return null;
  if (!items.length) return <p className="empty">Your cart is empty. <Link href="/shop">Pick some snacks</Link></p>;
  const delivery = Number(area === 'dhaka' ? cfg.delivery_dhaka : cfg.delivery_outside);
  const methods = ['Cash on delivery', ...(cfg.bkash ? ['bKash'] : []), ...(cfg.nagad ? ['Nagad'] : [])];
  const submit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const r = await placeOrder({ ...data, area, payment, subtotal, items: items.map(({ id, qty }) => ({ id, qty })) });
      if (r.error) return setError(r.error);
      setPlaced(true); clear(); router.push(`/order/${r.code}`);
    });
  };
  return (
    <div className="split">
      <form onSubmit={submit} className="form">
        <label>Full name<input name="name" required autoComplete="name" defaultValue={customer?.name || ''} readOnly={!!customer} /></label>
        <label>Mobile number<input name="phone" inputMode="tel" required placeholder="01712345678" defaultValue={customer?.phone || ''} readOnly={!!customer} /></label>
        <label>Delivery address<textarea name="address" rows="3" required defaultValue={customer?.address || ''} /></label>
        <label>Delivery area
          <select value={area} onChange={e => setArea(e.target.value)}>
            <option value="dhaka">Inside Dhaka</option><option value="outside">Outside Dhaka</option>
          </select>
        </label>
        <label>Payment
          <select value={payment} onChange={e => setPayment(e.target.value)}>{methods.map(m => <option key={m}>{m}</option>)}</select>
        </label>
        {payment !== 'Cash on delivery' && (
          <label>Send {tk(subtotal + delivery)} to {cfg[payment.toLowerCase()]}, then enter the transaction ID<input name="trx" required /></label>
        )}
        <label>Note (optional)<input name="note" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn big" disabled={busy}>{busy ? 'Placing order…' : 'Place order'}</button>
      </form>
      <aside className="panel">
        <h2>Your order</h2>
        {items.map(i => <p key={i.id} className="row between"><span>{i.qty} × {i.name}</span><span>{tk(i.qty * i.price)}</span></p>)}
        <hr />
        <p className="row between"><span>Delivery</span><span>{tk(delivery)}</span></p>
        <p className="row between total"><span>Total</span><strong>{tk(subtotal + delivery)}</strong></p>
      </aside>
    </div>
  );
}
