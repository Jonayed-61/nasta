'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const CONFETTI_IMAGES = [
  '/bits/chip.webp',
  '/bits/peanut.webp',
  '/bits/chili.webp',
  '/bits/sev.webp'
];

export default function OrderConfirmation({ code }) {
  const [message, setMessage] = useState('');
  const [confetti, setConfetti] = useState([]);
  const burstCode = useRef(null);

  useEffect(() => {
    if (burstCode.current === code) return;
    burstCode.current = code;
    setConfetti([]);
    if (!code || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
      const key = `nasta-order-confetti:${code}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {}

    const pieces = Array.from({ length: 30 }, (_, id) => {
      const rotation = Math.random() * 360;
      const direction = Math.random() < .5 ? -1 : 1;
      const size = 18 + Math.random() * 30;
      return {
        id,
        src: CONFETTI_IMAGES[Math.floor(Math.random() * CONFETTI_IMAGES.length)],
        style: {
          left: `${Math.random() * 94}%`,
          top: `${-size}px`,
          width: `${size}px`,
          '--confetti-start': `${rotation}deg`,
          '--confetti-end': `${rotation + direction * (360 + Math.random() * 360)}deg`,
          '--confetti-drift': `${Math.random() * 160 - 80}px`,
          '--confetti-delay': `${Math.random() * 300}ms`
        }
      };
    });
    setConfetti(pieces);
  }, [code]);

  useEffect(() => {
    if (!confetti.length) return;
    const timeout = window.setTimeout(() => setConfetti([]), 2600);
    return () => window.clearTimeout(timeout);
  }, [confetti]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Order code copied.');
    } catch {
      setMessage('Could not copy the order code. Please copy it manually.');
    }
  };
  return (
    <>
      {confetti.length > 0 && (
        <div className="order-confetti-layer" aria-hidden="true">
          {confetti.map(piece => <img key={piece.id} src={piece.src} alt="" style={piece.style} />)}
        </div>
      )}
      <p>Your order code is <strong className="code">{code}</strong>. View your order status any time in My orders.</p>
      <div className="row">
        <button type="button" className="btn" onClick={copyCode}>Copy order code</button>
        <Link href="/my-orders" className="btn ghost">My orders</Link>
        <Link href="/shop" className="btn ghost">Keep shopping</Link>
      </div>
      {message && <p role="status">{message}</p>}
    </>
  );
}
