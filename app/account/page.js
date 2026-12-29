import Link from 'next/link';
import { CustomerLoginForm, CustomerProfileForm } from '@/components/AccountForms';
import { customerLogout } from '@/lib/actions';
import { currentCustomer } from '@/lib/customer-auth';

const accountErrors = {
  'google-email-in-use': 'This Google email already has an account. Log in using that account password.',
  'google-unavailable': 'Google sign-in could not be completed. Please try again.',
};

export default async function AccountPage({ searchParams }) {
  const customer = await currentCustomer();
  if (!customer) {
    const { error, passwordReset, next: requestedNext } = await searchParams;
    const next = requestedNext === '/checkout' ? '/checkout' : '';
    const errorMessage = Object.hasOwn(accountErrors, error) ? accountErrors[error] : null;
    return (
      <section className="wrap narrow">
        <h1>Log in</h1>
        {errorMessage && <p className="error account-message" role="alert">{errorMessage}</p>}
        {passwordReset === 'success' && <p className="ok account-message" role="status">Your password has been reset. Log in with your new password.</p>}
        <section className="panel">
          <CustomerLoginForm next={next} />
          <p className="account-create-link">New here? <Link href={next ? '/account/create?next=%2Fcheckout' : '/account/create'}>Create an account</Link></p>
        </section>
      </section>
    );
  }

  return (
    <section className="wrap">
      <div className="row between">
        <h1>My account</h1>
        <form action={customerLogout}><button className="btn ghost">Log out</button></form>
      </div>
      <section className="panel account-profile">
        <h2>Your profile</h2>
        <CustomerProfileForm customer={customer} />
      </section>
      <nav className="account-shortcuts" aria-label="Account tools">
        <Link href="/account/addresses">Saved addresses</Link>
        <Link href="/account/wishlist">My wishlist</Link>
        <Link href="/my-orders">My orders</Link>
      </nav>
    </section>
  );
}
