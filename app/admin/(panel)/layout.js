import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '@/lib/actions';
import { one } from '@/lib/db';
import AdminOrdersLink from '@/components/AdminOrdersLink';

export default async function AdminLayout({ children }) {
  await requireAdmin();
  const newOrderCount = Number(one("SELECT COUNT(*) AS count FROM orders WHERE status='New'").count);
  return (
    <div className="admin">
      <nav>
        <img src="/logo.png" alt="Nasta admin" />
        <Link href="/admin">Dashboard</Link><AdminOrdersLink initialCount={newOrderCount} />
        <Link href="/admin/products">Products</Link><Link href="/admin/hero">Hero section</Link><Link href="/admin/offers">Offers</Link>
        <Link href="/admin/settings">Settings</Link>
        <Link href="/" target="_blank">View website</Link>
        <form action={logout}><button>Log out</button></form>
      </nav>
      <div>{children}</div>
    </div>
  );
}
