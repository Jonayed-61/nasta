'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CartLink } from './Cart';

const links = (customer, notificationCount) => [
  { label: 'Shop', href: '/shop', icon: 'shop' },
  { label: 'My orders', href: '/my-orders', icon: 'track' },
  { label: 'Contact', href: '/contact', icon: 'contact' },
  ...(customer ? [{ label: 'Notifications', href: '/account/notifications', icon: 'notifications', badgeCount: notificationCount }] : []),
  { label: customer ? 'My account' : 'Log in', href: '/account', icon: 'account' },
];

function NavIcon({ name }) {
  const paths = {
    shop: <><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 8a3 3 0 0 1 6 0" /></>,
    track: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" /><path d="m3 7 9 4 9-4M12 11v10M8 5l9 4" /></>,
    contact: <path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.6-.8L4 20l1-3.3A7.1 7.1 0 0 1 4 12c0-4.4 3.6-8 8-8s8 3.1 8 7.5Z" />,
    account: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.5-3.5 3.2-5 7-5s6.5 1.5 7 5" /></>,
    notifications: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
  };
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function NavLink({ item, tabIndex }) {
  const count = item.badgeCount || 0;
  return <Link href={item.href} tabIndex={tabIndex} aria-label={count ? `${item.label}, ${count} unread` : undefined}>
    <NavIcon name={item.icon} /><span>{item.label}</span>
    {count > 0 && <span className="nav-count">{count > 99 ? '99+' : count}</span>}
  </Link>;
}

export default function SiteNavigation({ customer, notificationCount = 0 }) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(notificationCount);
  const items = links(customer, unreadCount);
  const closeMenu = () => setOpen(false);

  useEffect(() => setUnreadCount(notificationCount), [notificationCount]);
  useEffect(() => {
    if (!customer) return;
    let active = true;
    const refreshCount = async () => {
      try {
        const response = await fetch('/api/notifications/unread-count', { cache: 'no-store' });
        if (!response.ok) return;
        const result = await response.json();
        if (active && Number.isInteger(result.count)) setUnreadCount(Math.max(0, result.count));
      } catch {
        if (active) console.error('[notifications] Could not refresh the unread count.');
      }
    };
    const interval = setInterval(refreshCount, 15_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [customer]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  return (
    <div className="site-navigation">
      <nav className="desktop-nav" aria-label="Main navigation">
        {items.map(item => <NavLink key={item.href} item={item} />)}
        <CartLink />
      </nav>
      <button
        className={`mobile-menu-toggle${open ? ' is-open' : ''}`}
        type="button"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen(value => !value)}
      >
        <span /><span /><span />
      </button>
      <nav
        className={`mobile-nav${open ? ' is-open' : ''}`}
        id="mobile-navigation"
        aria-label="Mobile navigation"
        aria-hidden={!open}
        onClick={closeMenu}
      >
        {items.map(item => <NavLink key={item.href} item={item} tabIndex={open ? 0 : -1} />)}
        <CartLink />
      </nav>
    </div>
  );
}
