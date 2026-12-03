import type { NextRequest } from 'next/server';

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Resolve dinamicamente a origem pública da aplicação para OAuth 2.0,
 * funcionando em desenvolvimento local (localhost), previews e produção na Vercel
 * sem URLs fixas hardcoded.
 */
export function getAppOrigin(request?: NextRequest | Request): string {
  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || request.headers.get('host')?.trim();
    if (host) {
      const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
      const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
      const proto = forwardedProto || (isLocal ? 'http' : 'https');
      return `${proto}://${host}`;
    }
    try {
      const url = new URL(request.url);
      if (url.origin && url.origin !== 'null') {
        return url.origin;
      }
    } catch {
      /* fallback para variáveis de ambiente */
    }
  }

  if (process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  }
  if (process.env.VERCEL_URL?.trim()) {
    return normalizeOrigin(process.env.VERCEL_URL);
  }
  return 'http://localhost:3000';
}

const DEFAULT_GOOGLE_CLIENT_ID =
  '237903773328-68enk6auh5td0qs9f2p4d0e6me3dafa3.apps.googleusercontent.com';

export function getGoogleOAuthConfig() {
  const clientId = (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    DEFAULT_GOOGLE_CLIENT_ID
  ).trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const hasDatabase = Boolean(process.env.DATABASE_URL?.trim());
  const hasEncryptionKey = Boolean(process.env.ENCRYPTION_KEY?.trim());

  const authMode: 'oauth-redirect' | 'gis-server-session' | 'unconfigured' = !clientId
    ? 'unconfigured'
    : clientSecret
      ? 'oauth-redirect'
      : 'gis-server-session';

  return {
    clientId,
    clientSecret,
    hasClientSecret: Boolean(clientSecret),
    hasDatabase,
    hasEncryptionKey,
    authMode,
  };
}

export function isProductionCookie(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}
