import Link from 'next/link';
import { CustomerResetPasswordForm } from '@/components/AccountForms';

export const metadata = { title: 'Reset password | Nasta', referrer: 'no-referrer' };

export default async function ResetPasswordPage({ searchParams }) {
  const { token } = await searchParams;
  return (
    <section className="wrap narrow">
      <h1>Choose a new password</h1>
      <div className="panel">
        <CustomerResetPasswordForm token={typeof token === 'string' ? token : ''} />
      </div>
      <p className="account-create-link"><Link href="/account/forgot">Request a new reset link</Link></p>
    </section>
  );
}
