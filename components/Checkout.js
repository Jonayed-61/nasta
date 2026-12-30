'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCart } from './Cart';
import { placeOrder } from '@/lib/actions';
import { tk } from '@/lib/format';
import AnimatedPrice from './AnimatedPrice';

const DELIVERY_ESTIMATES = Object.freeze({
  dhaka: '1–2 working days',
  outside: '2–4 working days'
});

export function CartView({ cfg }) {
  const { items, setQty, subtotal, clear, count, area, setArea, ready } = useCart();
  const reduceMotion = useReducedMotion();
  if (!ready) return null;
  const delivery = Number(area === 'dhaka' ? cfg.delivery_dhaka : cfg.delivery_outside);
  const transition = { duration: reduceMotion ? 0 : .25, ease: 'easeInOut' };
  return (
    <AnimatePresence initial={false} mode="wait">
      {items.length ? (
        <motion.div
          key="cart-layout"
          className="cart-layout"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
        >
          <section className="panel cart-items">
            <div className="cart-panel-heading">
              <div>
                <p className="cart-kicker">Ready for your adda</p>
                <h2>Your items <span>({count})</span></h2>
              </div>
              <button type="button" className="cart-clear" onClick={clear} aria-label="Clear all items from cart">
                Clear cart
              </button>
            </div>
            <ul className="lines cart-lines">
              <AnimatePresence initial={false} mode="popLayout">
                {items.map(i => (
                  <motion.li
                    key={i.id}
                    className="cart-line"
                    layout
                    initial={false}
                    exit={{ opacity: 0, x: reduceMotion ? 0 : -36 }}
                    transition={transition}
                  >
                    <span className="cart-product">
                      <img src={i.image || '/packs/generic.webp'} alt={`${i.name} packet`} width="64" height="72" loading="lazy" />
                      <span><strong>{i.name}</strong><small>{tk(i.price)} each</small></span>
                    </span>
                    <div className="cart-line-controls">
                      <div className="stepper">
                        <button type="button" aria-label={`Remove one ${i.name}`} onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                        <span>{i.qty}</span>
                        <button type="button" aria-label={`Add one ${i.name}`} onClick={() => setQty(i.id, i.qty + 1)} disabled={i.qty >= i.stock}>+</button>
                      </div>
                      <strong className="cart-line-total"><AnimatedPrice value={i.price * i.qty} /></strong>
                      <button type="button" className="cart-remove" onClick={() => setQty(i.id, 0)} aria-label={`Remove ${i.name} from cart`}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
                        </svg>
                        <span>Remove</span>
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <Link href="/shop" className="cart-continue">← Continue shopping</Link>
          </section>
          <aside className="panel cart-summary">
            <p className="cart-kicker">The details</p>
            <h2>Order summary</h2>
            <label className="cart-area">
              Delivery area
              <select value={area} onChange={event => setArea(event.target.value)}>
                <option value="dhaka">Inside Dhaka</option>
                <option value="outside">Outside Dhaka</option>
              </select>
            </label>
            <div className="cart-summary-lines">
              <p><span>Subtotal</span><strong><AnimatedPrice value={subtotal} /></strong></p>
              <p><span>Delivery</span><strong><AnimatedPrice value={delivery} /></strong></p>
              <p><span>Estimated delivery</span><strong>{DELIVERY_ESTIMATES[area]}</strong></p>
            </div>
            <p className="cart-grand-total"><span>Estimated total</span><strong><AnimatedPrice value={subtotal + delivery} /></strong></p>
            <p className="cart-summary-note">Delivery is calculated for your selected area. You can change it at checkout.</p>
            <Link href="/checkout" className="btn big">Continue to checkout</Link>
          </aside>
        </motion.div>
      ) : (
        <motion.div
          key="empty-cart"
          className="cart-empty panel"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
        >
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <path d="M8 17h32l-3 24H11L8 17Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M17 18v-4a7 7 0 0 1 14 0v4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <p className="cart-kicker">A little room for something delicious</p>
          <h2>Your cart is empty</h2>
          <p>Browse the shop and add your favourite snacks to get started.</p>
          <Link href="/shop" className="btn big">Browse snacks</Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Checkout({ cfg, customer, addresses = [] }) {
  const { items, subtotal, clear, area, setArea, ready } = useCart();
  const defaultAddress = addresses.find(address => address.is_default) || addresses[0];
  const [savedAddressId, setSavedAddressId] = useState(defaultAddress ? String(defaultAddress.id) : '');
  const [payment, setPayment] = useState('Cash on delivery');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const [placed, setPlaced] = useState(false);
  const router = useRouter();
  if (!ready || placed) return null;
  if (!items.length) return <p className="empty">Your cart is empty. <Link href="/shop">Pick some snacks</Link></p>;
  const selectedAddress = addresses.find(address => String(address.id) === savedAddressId);
  const checkoutArea = selectedAddress?.delivery_area || area;
  const delivery = Number(checkoutArea === 'dhaka' ? cfg.delivery_dhaka : cfg.delivery_outside);
  const methods = ['Cash on delivery', ...(cfg.bkash ? ['bKash'] : []), ...(cfg.nagad ? ['Nagad'] : [])];
  const submit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    start(async () => {
      const r = await placeOrder({ ...data, area, payment, subtotal, items: items.map(({ id, qty }) => ({ id, qty })) });
      if (r.error) return setError(r.error);
      setPlaced(true); clear(); router.push(`/order/${r.code}`);
    });
  };
  return (
    <div className="split">
      <form onSubmit={submit} className="form checkout-form">
        <label>Full name<input name="name" required autoComplete="name" defaultValue={customer?.name || ''} readOnly={!!customer} /></label>
        <label>Mobile number<input name="phone" type="tel" inputMode="tel" pattern="01[3-9][0-9]{8}" minLength="11" maxLength="11" required placeholder="01712345678" defaultValue={customer?.phone || ''} readOnly={!!customer} /><small>Use a valid 11-digit Bangladesh mobile number.</small></label>
        {addresses.length > 0 && (
          <label>Saved address
            <select value={savedAddressId} onChange={e => {
              const id = e.target.value;
              setSavedAddressId(id);
              const selected = addresses.find(address => String(address.id) === id);
              if (selected) setArea(selected.delivery_area);
            }}>
              <option value="">Enter a new address</option>
              {addresses.map(address => <option key={address.id} value={address.id}>{address.label}{address.is_default ? ' (default)' : ''}</option>)}
            </select>
          </label>
        )}
        <input type="hidden" name="savedAddressId" value={savedAddressId} />
        {selectedAddress ? (
          <div className="checkout-address">
            <strong>{selectedAddress.label}</strong>
            <p>{[
              selectedAddress.house_no && `Home No: ${selectedAddress.house_no}`,
              selectedAddress.road_no && `Road No: ${selectedAddress.road_no}`,
              `Delivery address: ${selectedAddress.area_name}`
            ].filter(Boolean).join(', ')}</p>
            <p>Delivery area: {selectedAddress.delivery_area === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
          </div>
        ) : (
          <>
            <label>Home No. (optional)<input name="houseNo" maxLength="80" autoComplete="address-line1" /></label>
            <label>Road No. (optional)<input name="roadNo" maxLength="80" autoComplete="address-line2" /></label>
            <label>Delivery address<textarea name="deliveryAddress" minLength="2" maxLength="240" autoComplete="street-address" rows="3" required /></label>
            <label>Delivery area
              <select value={area} onChange={e => setArea(e.target.value)}>
                <option value="dhaka">Inside Dhaka</option><option value="outside">Outside Dhaka</option>
              </select>
            </label>
          </>
        )}
        <label>Payment
          <select value={payment} onChange={e => setPayment(e.target.value)}>{methods.map(m => <option key={m}>{m}</option>)}</select>
        </label>
        <div className="payment-instructions" role="note">
          <strong>Payment instructions</strong>
          {payment === 'Cash on delivery'
            ? <p>Pay {tk(subtotal + delivery)} when your order arrives.</p>
            : <p>Send exactly {tk(subtotal + delivery)} to <strong>{cfg[payment.toLowerCase()]}</strong> using {payment}, then enter the 6–30 character transaction ID below.</p>}
        </div>
        {payment !== 'Cash on delivery' && (
          <label>Transaction ID<input name="trx" minLength="6" maxLength="30" pattern="[A-Za-z0-9]{6,30}" required autoComplete="off" /></label>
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
        <p className="row between"><span>Estimated delivery</span><strong>{DELIVERY_ESTIMATES[checkoutArea]}</strong></p>
        <p className="row between total"><span>Total</span><strong>{tk(subtotal + delivery)}</strong></p>
      </aside>
    </div>
  );
}
