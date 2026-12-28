'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminOrdersLink({ initialCount }) {
  const [count, setCount] = useState(initialCount);

  useEffect(() => setCount(initialCount), [initialCount]);
  useEffect(() => {
    let active = true;
    const refreshCount = async () => {
      try {
        const response = await fetch('/api/admin/orders/new-count', { cache: 'no-store' });
        if (!response.ok) return;
        const result = await response.json();
        if (active && Number.isInteger(result.count)) setCount(Math.max(0, result.count));
      } catch {
        if (active) console.error('[admin] Could not refresh the new order count.');
      }
    };
    const interval = setInterval(refreshCount, 15_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <Link href="/admin/orders" className="admin-orders-link">
      Orders{count > 0 && <span className="admin-nav-count">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
