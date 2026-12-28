'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';

const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);

export function CartProvider({ children, catalog = [] }) {
  const [saved, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem('nasta_cart')) || []); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem('nasta_cart', JSON.stringify(saved)); } catch {} }, [saved, ready]);
  const items = saved.map(i => ({ ...i, ...catalog.find(c => c.id === i.id) }));
  const add = (p, qty = 1) => setItems(list => {
    const found = list.find(i => i.id === p.id);
    const next = Math.min(p.stock, (found?.qty || 0) + qty);
    const item = { id: p.id, name: p.name, price: p.price, stock: p.stock, qty: next };
    return found ? list.map(i => i.id === p.id ? item : i) : [...list, item];
  });
  const setQty = (id, qty) => setItems(l => qty < 1 ? l.filter(i => i.id !== id) : l.map(i => i.id === id ? { ...i, qty: Math.min(qty, i.stock) } : i));
  const clear = () => setItems([]);
  const count = items.reduce((a, i) => a + i.qty, 0);
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  return <Ctx.Provider value={{ items, add, setQty, clear, count, subtotal, ready }}>{children}</Ctx.Provider>;
}

export function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" className="cartlink">
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 4h2l2.4 11.5a2 2 0 0 0 2 1.5h8.4a2 2 0 0 0 1.9-1.4L22 9H6" />
        <circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" />
      </svg>
      <span>Cart</span>
      <motion.b key={count} initial={{ scale: 1.6 }} animate={{ scale: 1 }}>{count}</motion.b>
    </Link>
  );
}

export function AddButton({ p, qty = 1 }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  if (p.stock < 1) return <button className="btn" disabled>Sold out</button>;
  return (
    <motion.button className="btn" whileTap={{ scale: .94 }} onClick={() => { add(p, qty); setDone(true); setTimeout(() => setDone(false), 1400); }}>
      {done ? 'Added to cart' : 'Add to cart'}
    </motion.button>
  );
}

export function BuyBox({ p }) {
  const [qty, setQty] = useState(1);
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
