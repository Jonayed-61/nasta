import Link from 'next/link';
import { redirect } from 'next/navigation';
import { markNotificationsRead } from '@/lib/actions';
import { currentCustomer } from '@/lib/customer-auth';
import { all } from '@/lib/db';

function formatDhakaTime(value) {
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat('en-BD', {
    timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short'
  }).format(date);
}

export default async function NotificationsPage() {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const notifications = all(`SELECT id,kind,title,message,href,created_at,read_at
    FROM customer_notifications WHERE customer_id=? ORDER BY id DESC LIMIT 100`, customer.id);
  const hasUnread = notifications.some(notification => !notification.read_at);

  return (
    <section className="wrap narrow">
      <div className="row between">
        <h1>Notifications</h1>
        {hasUnread && <form action={markNotificationsRead}><button className="btn ghost">Mark all as read</button></form>}
      </div>
      {!notifications.length ? <p className="empty">No notifications yet.</p> : (
        <div className="notification-list">
          {notifications.map(notification => (
            <Link key={notification.id} href={notification.kind === 'order' ? '/my-orders' : notification.href} className={`notification-item${notification.read_at ? '' : ' unread'}`}>
              <div className="row between">
                <h2>{notification.title}</h2>
                {!notification.read_at && <span className="tag New">New</span>}
              </div>
              <p>{notification.message}</p>
              <time className="notification-time">{formatDhakaTime(notification.created_at)} Dhaka time</time>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
