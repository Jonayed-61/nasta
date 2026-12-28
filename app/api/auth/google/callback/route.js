import {
  appOrigin,
  consumeGoogleOAuthState,
  googleCallbackUrl,
  googleOAuthConfigured,
  normalizeEmail,
  setPendingGoogleSignup,
  startCustomerSession,
  validEmail,
} from '@/lib/customer-auth';
import { one } from '@/lib/db';

function accountRedirect(path) {
  return Response.redirect(new URL(path, appOrigin()), 303);
}

export async function GET(request) {
  if (!process.env.APP_URL && process.env.NODE_ENV === 'production')
    return new Response('Google sign-in requires APP_URL.', { status: 503 });
  try {
    appOrigin();
  } catch {
    return new Response('Google sign-in configuration is invalid. Check APP_URL.', { status: 503 });
  }
  const url = new URL(request.url);
  const verifier = await consumeGoogleOAuthState(url.searchParams.get('state'));
  if (!verifier || !googleOAuthConfigured()) return accountRedirect('/account/create?error=google-unavailable');
  if (url.searchParams.has('error') || !url.searchParams.get('code'))
    return accountRedirect('/account/create?error=google-unavailable');

  let tokenResponse;
  try {
    tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: url.searchParams.get('code'),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: googleCallbackUrl(),
        code_verifier: verifier,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
    });
  } catch {
    return accountRedirect('/account/create?error=google-unavailable');
  }
  if (!tokenResponse.ok) return accountRedirect('/account/create?error=google-unavailable');

  let tokenData;
  try {
    tokenData = await tokenResponse.json();
  } catch {
    return accountRedirect('/account/create?error=google-unavailable');
  }
  if (typeof tokenData.access_token !== 'string') return accountRedirect('/account/create?error=google-unavailable');

  let profileResponse;
  try {
    profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: 'no-store',
    });
  } catch {
    return accountRedirect('/account/create?error=google-unavailable');
  }
  if (!profileResponse.ok) return accountRedirect('/account/create?error=google-unavailable');

  let profile;
  try {
    profile = await profileResponse.json();
  } catch {
    return accountRedirect('/account/create?error=google-unavailable');
  }
  const email = normalizeEmail(profile.email);
  if (typeof profile.sub !== 'string' || profile.sub.length > 255 || profile.email_verified !== true || !validEmail(email))
    return accountRedirect('/account/create?error=google-unavailable');

  const linkedCustomer = one('SELECT id FROM customers WHERE google_sub=?', profile.sub);
  if (linkedCustomer) {
    await startCustomerSession(linkedCustomer.id);
    return accountRedirect('/account');
  }
  if (one('SELECT id FROM customers WHERE email=?', email))
    return accountRedirect('/account?error=google-email-in-use');

  const name = String(profile.name || email.split('@')[0]).trim().slice(0, 80);
  if (name.length < 2) return accountRedirect('/account/create?error=google-unavailable');
  await setPendingGoogleSignup({ sub: profile.sub, email, name });
  return accountRedirect('/account/create?google=continue');
}
