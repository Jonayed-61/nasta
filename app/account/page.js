import Link from 'next/link';
import { CustomerLoginForm, CustomerProfileForm } from '@/components/AccountForms';
import { customerLogout } from '@/lib/actions';
import { currentCustomer } from '@/lib/customer-auth';
import { all } from '@/lib/db';
import { tk } from '@/lib/format';

const accountErrors = {
  'google-email-in-use': 'This Google email already has an account. Log in using that account password.',
  'google-unavailable': 'Google sign-in could not be completed. Please try again.',
};

export default async function AccountPage({ searchParams }) {
  const customer = await currentCustomer();
  if (!customer) {
    const { error } = await searchParams;
    const errorMessage = Object.hasOwn(accountErrors, error) ? accountErrors[error] : null;
    return (
      <section className="wrap narrow">
        <h1>Log in</h1>
        {errorMessage && <p className="error account-message" role="alert">{errorMessage}</p>}
        <section className="panel">
          <CustomerLoginForm />
          <p className="account-create-link">New here? <Link href="/account/create">Create an account</Link></p>
        </section>
      </section>
    );
  }

  const orders = all(`SELECT o.code,o.status,o.total,o.created,
      group_concat(oi.name || ' × ' || oi.qty, ', ') AS items
    FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
    WHERE o.customer_id=? GROUP BY o.id ORDER BY o.created DESC LIMIT 50`, customer.id);

  return (
    <section className="wrap">
      <div className="row between">
        <h1>My account</h1>
        <form action={customerLogout}><button className="btn ghost">Log out</button></form>
      </div>
      <div className="split account-split">
        <section className="panel">
          <h2>Your profile</h2>
          <CustomerProfileForm customer={customer} />
        </section>
        <section className="panel" id="orders">
          <h2>Order history</h2>
          {!orders.length ? <p>No orders from this account yet. <Link href="/shop">Browse snacks</Link>.</p> : (
            <div className="scroll">
              <table>
                <thead><tr><th>Order</th><th>Items</th><th>Status</th><th>Total</th></tr></thead>
                <tbody>{orders.map(order => (
                  <tr key={order.code}>
                    <td><Link href={`/order/${order.code}`}>{order.code}</Link><small>{order.created}</small></td>
                    <td>{order.items || '—'}</td>
                    <td>{order.status}</td>
                    <td>{tk(order.total)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
