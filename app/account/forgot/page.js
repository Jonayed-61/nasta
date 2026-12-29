import Link from 'next/link';
import { CustomerForgotPasswordForm } from '@/components/AccountForms';

export const metadata = { title: 'Forgot password | Nasta' };

export default function ForgotPasswordPage() {
  return (
    <section className="wrap narrow">
      <h1>Forgot password?</h1>
      <div className="panel">
        <p>Enter the email address on your account and we will send a reset link if it matches.</p>
        <CustomerForgotPasswordForm />
      </div>
      <p className="account-create-link">Remembered your password? <Link href="/account">Log in</Link></p>
    </section>
  );
}
