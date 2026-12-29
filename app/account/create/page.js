import Link from 'next/link';
import { CustomerSignupForm, GoogleSignupPhoneForm } from '@/components/AccountForms';
import { currentCustomer, pendingGoogleSignup } from '@/lib/customer-auth';

const signupErrors = {
  'google-not-configured': 'Google signup is not configured yet. Add the Google OAuth values to .env.local and restart the app.',
  'google-unavailable': 'Google signup could not be completed. Please try again.',
};

export default async function CreateAccountPage({ searchParams }) {
  const params = await searchParams;
  const next = params.next === '/checkout' ? '/checkout' : '';
  const customer = await currentCustomer();
  if (customer) return <section className="wrap narrow"><h1>You are already logged in</h1><Link className="btn" href={next || '/account'}>{next ? 'Continue to checkout' : 'Go to my account'}</Link></section>;

  const googleProfile = await pendingGoogleSignup();
  if (googleProfile) {
    return (
      <section className="wrap narrow">
        <h1>Finish Google signup</h1>
        <div className="panel">
          <p>Google account: <strong>{googleProfile.name}</strong> · {googleProfile.email}</p>
          <p className="account-hint">Add your mobile number to finish creating your account.</p>
          <GoogleSignupPhoneForm next={next} />
        </div>
      </section>
    );
  }

  return (
    <section className="wrap narrow">
      <h1>Create an account</h1>
      {Object.hasOwn(signupErrors, params.error) && <p className="error account-message" role="alert">{signupErrors[params.error]}</p>}
      <div className="panel"><CustomerSignupForm next={next} /></div>
      <p className="account-create-link">Already have an account? <Link href={next ? '/account?next=%2Fcheckout' : '/account'}>Log in</Link></p>
    </section>
  );
}
