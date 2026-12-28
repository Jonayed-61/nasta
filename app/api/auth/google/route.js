import { createHash, randomBytes } from 'node:crypto';
import { appOrigin, googleCallbackUrl, googleOAuthConfigured, setGoogleOAuthState } from '@/lib/customer-auth';

function unavailableResponse() {
  if (!process.env.APP_URL && process.env.NODE_ENV === 'production')
    return new Response('Google sign-in requires APP_URL, GOOGLE_CLIENT_ID, and GOOGLE_CLIENT_SECRET.', { status: 503 });
  try {
    return Response.redirect(new URL('/account/create?error=google-not-configured', appOrigin()), 303);
  } catch {
    return new Response('Google sign-in configuration is invalid. Check APP_URL.', { status: 503 });
  }
}

export async function GET() {
  if (!googleOAuthConfigured()) return unavailableResponse();

  const state = randomBytes(32).toString('hex');
  const verifier = randomBytes(32).toString('base64url');
  await setGoogleOAuthState(state, verifier);
  const authorization = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorization.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID);
  authorization.searchParams.set('redirect_uri', googleCallbackUrl());
  authorization.searchParams.set('response_type', 'code');
  authorization.searchParams.set('scope', 'openid email profile');
  authorization.searchParams.set('state', state);
  authorization.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
  authorization.searchParams.set('code_challenge_method', 'S256');
  authorization.searchParams.set('prompt', 'select_account');
  return Response.redirect(authorization, 302);
}
