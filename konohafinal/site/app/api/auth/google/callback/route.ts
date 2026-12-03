import { NextRequest, NextResponse } from 'next/server';
import { getAppOrigin, getGoogleOAuthConfig, isProductionCookie } from '@/lib/server/env';
import {
  attachSessionCookie,
  createDbSession,
  OAUTH_STATE_COOKIE_NAME,
  upsertGoogleUserAndTokens,
  type GoogleIdentityPayload,
} from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function redirectWithError(origin: string, code: string) {
  const response = NextResponse.redirect(`${origin}/?auth_error=${encodeURIComponent(code)}`);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request);
  const cfg = getGoogleOAuthConfig();
  const { searchParams } = new URL(request.url);

  const oauthError = searchParams.get('error');
  if (oauthError) {
    const mapped = oauthError === 'access_denied' ? 'cancelled' : 'google_denied';
    return redirectWithError(origin, mapped);
  }

  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const cookieState = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithError(origin, 'invalid_state');
  }

  if (!cfg.clientId || !cfg.clientSecret) {
    return redirectWithError(origin, 'oauth_config');
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
    });

    if (!tokenResponse.ok) {
      return redirectWithError(origin, 'token_exchange');
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
      scope?: string;
      token_type?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return redirectWithError(origin, 'token_exchange');
    }

    const userinfoResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: 'no-store',
    });

    if (!userinfoResponse.ok) {
      return redirectWithError(origin, 'userinfo_failed');
    }

    const identity = (await userinfoResponse.json()) as GoogleIdentityPayload;
    if (!identity.sub || !identity.email) {
      return redirectWithError(origin, 'userinfo_failed');
    }

    const user = await upsertGoogleUserAndTokens(identity, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      idToken: tokenData.id_token ?? null,
      scope: tokenData.scope ?? null,
      tokenType: tokenData.token_type ?? 'Bearer',
      expiresIn: typeof tokenData.expires_in === 'number' ? tokenData.expires_in : null,
    });

    const { rawToken, expiresAt } = await createDbSession(user.id, request.headers.get('user-agent'));

    const response = NextResponse.redirect(`${origin}/?auth_success=1`);
    attachSessionCookie(response, rawToken, expiresAt);
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', {
      httpOnly: true,
      secure: isProductionCookie(),
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error('[auth/google/callback] Erro ao concluir login Google:', error);
    return redirectWithError(origin, 'server_error');
  }
}
