'use client';
import { useActionState } from 'react';
import { login, trackOrder, saveProduct } from '@/lib/actions';
import { tk, STATUSES } from '@/lib/format';
import { FileInput, OfferFields } from './AdminForms';

export function LoginForm() {
  const [s, action, busy] = useActionState(login, {});
  return (
    <form action={action} className="form">
      <label>Password<input type="password" name="password" required autoFocus /></label>
      {s.error && <p className="error" role="alert">{s.error}</p>}
      <button className="btn" disabled={busy}>Log in</button>
    </form>
  );
}

export function TrackForm({ initialCode = '' }) {
  const [s, action, busy] = useActionState(trackOrder, {});
  const step = s.order ? STATUSES.indexOf(s.order.status) : -1;
  const statusTime = status => [...(s.order?.statusLog || [])].reverse().find(entry => entry.status === status)?.changed_at;
  const dhakaTime = value => {
    if (!value) return 'Not yet';
    const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
    return Number.isNaN(date.getTime()) ? 'Time unavailable'
      : new Intl.DateTimeFormat('en-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };
  return (
    <>
      <form action={action} className="form">
        <label>Order code<input name="code" placeholder="NS-1A2B3C4D" defaultValue={initialCode} maxLength="32" required /></label>
        <label>Mobile number<input name="phone" inputMode="tel" placeholder="01712345678" maxLength="20" required /></label>
        <button className="btn" disabled={busy}>Track order</button>
      </form>
      {s.error && <p className="error" role="alert">{s.error}</p>}
      {s.order && (
        <div className="panel">
          <h2>{s.order.code}</h2>
          <p><span className={`tag ${s.order.status}`}>{s.order.status}</span></p>
          {s.order.status === 'Cancelled' && <p className="error" role="status">This order was cancelled.</p>}
          <ol className="steps tracking-timeline">
            {STATUSES.slice(0, 4).map((status, i) => {
              const reached = s.order.status === 'Cancelled'
                ? !!statusTime(status) : i <= step;
              const time = statusTime(status);
              return <li key={status} className={reached ? 'on' : ''}>
                <strong>{status}</strong><time>{time ? `${dhakaTime(time)} Dhaka time` : 'Not yet'}</time>
              </li>;
            })}
          </ol>
          {s.order.status === 'Cancelled' && statusTime('Cancelled') && (
            <p>Cancelled: <time>{dhakaTime(statusTime('Cancelled'))} Dhaka time</time></p>
          )}
          <h3>Ordered items</h3>
          {s.order.items.map((item, i) => <p key={`${item.name}-${i}`} className="row between">
            <span>{item.qty} × {item.name}</span><span>{tk(item.qty * item.price)}</span>
          </p>)}
          <hr />
          <p className="row between"><span>Subtotal</span><span>{tk(s.order.subtotal)}</span></p>
          <p className="row between"><span>Delivery charge</span><span>{tk(s.order.delivery)}</span></p>
          <p className="row between total"><strong>Total</strong><strong>{tk(s.order.total)}</strong></p>
          <p>Payment method: {s.order.payment}</p>
        </div>
      )}
    </>
  );
}

export function ProductForm({ p = {} }) {
  const [s, action, busy] = useActionState(saveProduct, {});
  return (
    <form action={action} className="form wide">
      <input type="hidden" name="id" value={p.id || ''} />
      <label>Name (English)<input name="name" defaultValue={p.name} required /></label>
      <label>Name (Bangla)<input name="bangla" defaultValue={p.bangla} /></label>
      <label>Category<input name="category" defaultValue={p.category} /></label>
      <label>Weight<input name="weight" defaultValue={p.weight} placeholder="200 g" /></label>
      <label>Price (৳)<input name="price" type="number" min="1" defaultValue={p.price} required /></label>
      <label>Stock<input name="stock" type="number" min="0" defaultValue={p.stock ?? 0} /></label>
      <label>Packet colour<input name="color" type="color" defaultValue={p.color || '#E5341F'} /></label>
      <label>Photo (JPG, PNG, WEBP, max 2 MB)<FileInput /></label>
      <OfferFields p={p} />
      <label className="full">Description<textarea name="description" rows="4" defaultValue={p.description} /></label>
      <label className="check"><input type="checkbox" name="active" defaultChecked={p.active !== 0} /> Show in the shop</label>
      {s.error && <p className="error full" role="alert">{s.error}</p>}
      <button className="btn" disabled={busy}>Save product</button>
    </form>
  );
}
