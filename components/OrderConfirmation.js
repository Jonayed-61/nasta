'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function OrderConfirmation({ code }) {
  const [message, setMessage] = useState('');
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
