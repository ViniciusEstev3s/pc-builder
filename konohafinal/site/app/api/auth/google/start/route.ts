import { NextRequest, NextResponse } from 'next/server';
import { generateOpaqueToken } from '@/lib/server/crypto';
import { getAppOrigin, getGoogleOAuthConfig, isProductionCookie } from '@/lib/server/env';
import { OAUTH_STATE_COOKIE_NAME } from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request);
  const cfg = getGoogleOAuthConfig();

  if (!cfg.clientId || !cfg.clientSecret) {
    return NextResponse.redirect(`${origin}/?auth_error=oauth_config`);
  }

  const state = generateOpaqueToken(24);
  const redirectUri = `${origin}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'select_account',
    state,
  });

  const response = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 10,
  });

  return response;
}
