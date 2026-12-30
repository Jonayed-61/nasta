'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { tk } from '@/lib/format';
import { useCart } from './Cart';

export default function CartDrawer() {
  const { items, setQty, subtotal, drawerOpen, closeDrawer, pathname } = useCart();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const visible = drawerOpen && pathname !== '/cart' && pathname !== '/checkout';

  useEffect(() => {
    if (!visible) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (event.key !== 'Tab') return;

    const dialog = dialogRef.current;
    const focusable = [...dialog.querySelectorAll('a[href],button:not(:disabled),[tabindex]:not([tabindex="-1"])')]
      .filter(element => element.getClientRects().length);
    if (!focusable.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="cart-drawer-overlay"
          className="cart-drawer-overlay"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : .18 } }}
          transition={{ duration: reduceMotion ? 0 : .18 }}
          onClick={event => {
            if (event.target === event.currentTarget) closeDrawer();
          }}
        >
          <motion.aside
            ref={dialogRef}
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            tabIndex="-1"
            initial={reduceMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%', transition: { duration: reduceMotion ? 0 : .22 } }}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
            onKeyDown={handleKeyDown}
          >
            <header className="cart-drawer-header">
              <h2 id="cart-drawer-title">Your cart</h2>
              <button ref={closeButtonRef} type="button" className="cart-drawer-close" aria-label="Close cart" onClick={closeDrawer}>×</button>
            </header>
            <div className="cart-drawer-items">
              {items.length ? (
                <ul>
                  {items.map(item => (
                    <li key={item.id} className="cart-drawer-item">
                      <div className="cart-drawer-item-top">
                        <span className="cart-product">
                          <img src={item.image || '/packs/generic.webp'} alt={`${item.name} packet`} width="64" height="72" />
                          <span><strong>{item.name}</strong><small>{tk(item.price)} each</small></span>
                        </span>
                        <button type="button" className="cart-remove cart-drawer-remove" onClick={() => setQty(item.id, 0)} aria-label={`Remove ${item.name} from cart`}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
                          </svg>
                        </button>
                      </div>
                      <div className="cart-drawer-controls">
                        <div className="stepper">
                          <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => setQty(item.id, item.qty - 1)}>−</button>
                          <span>{item.qty}</span>
                          <button type="button" aria-label={`Add one ${item.name}`} onClick={() => setQty(item.id, item.qty + 1)} disabled={item.qty >= item.stock}>+</button>
                        </div>
                        <strong className="cart-line-total">{tk(item.price * item.qty)}</strong>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="cart-drawer-empty">Your cart is empty. Add a favourite snack to get started.</p>
              )}
            </div>
            <footer className="cart-drawer-footer">
              <p className="cart-drawer-subtotal"><span>Subtotal</span><strong>{tk(subtotal)}</strong></p>
              <p className="cart-drawer-note">Delivery is added at checkout.</p>
              <Link href="/checkout" className="btn big cart-drawer-checkout" onClick={closeDrawer}>Checkout</Link>
              <div className="cart-drawer-links">
                <Link href="/cart" onClick={closeDrawer}>View cart</Link>
                <button type="button" onClick={closeDrawer}>Continue shopping</button>
              </div>
            </footer>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
