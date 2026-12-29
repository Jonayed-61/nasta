'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { customerGoogleSignup, customerLogin, customerSignup, requestCustomerPasswordReset, resetCustomerPassword, updateCustomerProfile } from '@/lib/actions';

export function GoogleButton() {
  return <a className="btn ghost google-btn" href="/api/auth/google"><span aria-hidden="true">G</span> Continue with Google</a>;
}

export function CustomerLoginForm({ next = '' }) {
  const [state, action, busy] = useActionState(customerLogin, {});
  return (
    <div className="account-form">
      <form action={action} className="form">
        <input type="hidden" name="next" value={next} />
        <label>Mobile number or email<input name="identifier" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <Link href="/account/forgot">Forgot password?</Link>
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <button className="btn" disabled={busy}>Log in</button>
      </form>
      <div className="account-divider">or</div>
      <GoogleButton />
    </div>
  );
}

export function CustomerSignupForm({ next = '' }) {
  const [state, action, busy] = useActionState(customerSignup, {});
  return (
    <div className="account-form">
      <form action={action} className="form">
        <input type="hidden" name="next" value={next} />
        <label>Full name<input name="name" autoComplete="name" maxLength="80" required /></label>
        <label>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01712345678" required /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" maxLength="254" required /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="200" required /></label>
        <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="200" required /></label>
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <button className="btn" disabled={busy}>Create account</button>
      </form>
      <div className="account-divider">or create with</div>
      <GoogleButton />
    </div>
  );
}

export function GoogleSignupPhoneForm({ next = '' }) {
  const [state, action, busy] = useActionState(customerGoogleSignup, {});
  return (
    <form action={action} className="form">
      <input type="hidden" name="next" value={next} />
      <label>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01712345678" required /></label>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn" disabled={busy}>Create account</button>
    </form>
  );
}

export function CustomerProfileForm({ customer }) {
  const [state, action, busy] = useActionState(updateCustomerProfile, {});
  return (
    <form action={action} className="form">
      <label>Full name<input name="name" autoComplete="name" maxLength="80" defaultValue={customer.name} required /></label>
      <label>Mobile number<input value={customer.phone} readOnly /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength="254" defaultValue={customer.email || ''} required /></label>
      <label>Profile address (checkout uses Saved addresses)<textarea name="address" autoComplete="street-address" rows="3" defaultValue={customer.address || ''} /></label>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.ok && <p className="ok" role="status">{state.ok}</p>}
      <button className="btn" disabled={busy}>Save profile</button>
    </form>
  );
}

export function CustomerForgotPasswordForm() {
  const [state, action, busy] = useActionState(requestCustomerPasswordReset, {});
  return (
    <form action={action} className="form">
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength="254" required /></label>
      {state.ok && <p className="ok" role="status">{state.ok}</p>}
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn" disabled={busy}>Send reset link</button>
    </form>
  );
}

export function CustomerResetPasswordForm({ token }) {
  const [state, action, busy] = useActionState(resetCustomerPassword, {});
  return (
    <form action={action} className="form">
      <input type="hidden" name="token" value={token} />
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="200" required /></label>
      <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="200" required /></label>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn" disabled={busy}>Reset password</button>
    </form>
  );
}
