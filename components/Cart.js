'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { packSrc } from './Pack';

const Ctx = createContext(null);
const cartBounces = new WeakMap();
export const useCart = () => useContext(Ctx);

function bounceCart(cart) {
  cartBounces.get(cart)?.cancel();
  const animation = cart.animate([
    { transform: 'translateY(0) scale(1)' },
    { transform: 'translateY(-6px) scale(1.08)', offset: .45 },
    { transform: 'translateY(0) scale(1)' }
  ], { duration: 300, easing: 'ease-out' });
  cartBounces.set(cart, animation);
  const clear = () => {
    if (cartBounces.get(cart) === animation) cartBounces.delete(cart);
  };
  animation.onfinish = clear;
  animation.oncancel = clear;
}

function flyToCart(button, p) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cart = document.querySelector('.floating-cart');
  if (!cart || !cart.getClientRects().length) return;
  const cartStyle = getComputedStyle(cart);
  if (cartStyle.display === 'none' || cartStyle.visibility !== 'visible' || Number(cartStyle.opacity) === 0) return;
  if (typeof button.animate !== 'function' || typeof cart.animate !== 'function') return;

  const from = button.getBoundingClientRect();
  const to = cart.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return;

  const width = 44;
  const height = 60;
  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  const deltaX = to.left + to.width / 2 - startX;
  const deltaY = to.top + to.height / 2 - startY;
  const flyer = document.createElement('img');
  flyer.className = 'cart-fly-image';
  flyer.src = packSrc({ ...p, image: p.hero_image || p.image });
  flyer.alt = '';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.style.left = `${startX - width / 2}px`;
  flyer.style.top = `${startY - height / 2}px`;
  document.body.append(flyer);

  const arc = Math.min(48, Math.max(24, Math.abs(deltaX) * .12));
  const animation = flyer.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${deltaX / 2}px, ${deltaY / 2 - arc}px) scale(.8)`, opacity: 1, offset: .55 },
    { transform: `translate(${deltaX}px, ${deltaY}px) scale(.3)`, opacity: 0 }
  ], { duration: 600, easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'forwards' });
  animation.onfinish = () => {
    flyer.remove();
    if (cart.isConnected) bounceCart(cart);
  };
  animation.oncancel = () => {
    flyer.remove();
  };
}

export function CartProvider({ children, catalog = [] }) {
  const [saved, setItems] = useState([]);
  const [area, setArea] = useState('dhaka');
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const openDrawer = useCallback(expectedPath => {
    const currentPath = window.location.pathname;
    if (expectedPath !== currentPath || currentPath === '/cart' || currentPath === '/checkout') return;
    setDrawerOpen(true);
  }, []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);
  useEffect(() => {
    try {
      const cart = JSON.parse(localStorage.getItem('nasta_cart'));
      if (Array.isArray(cart)) setItems(cart);
    } catch {}
    try {
      const savedArea = localStorage.getItem('nasta_delivery_area');
      if (savedArea === 'dhaka' || savedArea === 'outside') setArea(savedArea);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem('nasta_cart', JSON.stringify(saved));
      localStorage.setItem('nasta_delivery_area', area);
    } catch {}
  }, [saved, area, ready]);
  const items = saved.map(i => ({ ...i, ...catalog.find(c => c.id === i.id) }));
  const add = (p, qty = 1) => setItems(list => {
    const found = list.find(i => i.id === p.id);
    const next = Math.min(p.stock, (found?.qty || 0) + qty);
    const image = catalog.find(c => c.id === p.id)?.image || p.image || '/packs/generic.webp';
    const item = { id: p.id, name: p.name, price: p.price, stock: p.stock, image, qty: next };
    return found ? list.map(i => i.id === p.id ? item : i) : [...list, item];
  });
  const setQty = (id, qty) => setItems(l => qty < 1 ? l.filter(i => i.id !== id) : l.map(i => i.id === id ? { ...i, qty: Math.min(qty, i.stock) } : i));
  const clear = () => setItems([]);
  const count = items.reduce((a, i) => a + i.qty, 0);
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  return <Ctx.Provider value={{ items, add, setQty, clear, count, subtotal, area, setArea, ready, drawerOpen, openDrawer, closeDrawer, pathname }}>{children}</Ctx.Provider>;
}

export function CartLink({ floating = false }) {
  const { count, openDrawer, pathname } = useCart();
  return (
    <Link
      href="/cart"
      className={`cartlink${floating ? ' floating-cart' : ''}`}
      aria-label={floating ? `View cart, ${count} ${count === 1 ? 'item' : 'items'}` : undefined}
      onNavigate={event => {
        if (pathname === '/cart' || pathname === '/checkout') return;
        event.preventDefault();
        openDrawer(pathname);
      }}
    >
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 4h2l2.4 11.5a2 2 0 0 0 2 1.5h8.4a2 2 0 0 0 1.9-1.4L22 9H6" />
        <circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" />
      </svg>
      {!floating && <span>Cart</span>}
      <motion.b key={count} initial={{ scale: 1.6 }} animate={{ scale: 1 }}>{count}</motion.b>
    </Link>
  );
}

export function AddButton({ p, qty = 1 }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  if (p.stock < 1) return <button className="btn" disabled>Sold out</button>;
  return (
    <motion.button className="btn" whileTap={{ scale: .94 }} onClick={e => {
      add(p, qty);
      flyToCart(e.currentTarget, p);
      setDone(true);
      setTimeout(() => setDone(false), 1400);
    }}>
      {done ? 'Added to cart' : 'Add to cart'}
    </motion.button>
  );
}

export function BuyBox({ p }) {
  const [qty, setQty] = useState(1);
  if (p.stock < 1) return <div className="buy"><button className="btn" disabled>Sold out</button></div>;
  return (
    <div className="buy">
      <div className="stepper">
        <button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
        <span>{qty}</span>
        <button aria-label="Increase quantity" onClick={() => setQty(Math.min(p.stock || 1, qty + 1))}>+</button>
      </div>
      <AddButton p={p} qty={qty} />
    </div>
  );
}
