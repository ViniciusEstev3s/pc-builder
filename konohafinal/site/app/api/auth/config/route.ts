import { NextRequest, NextResponse } from 'next/server';
import { getAppOrigin, getGoogleOAuthConfig } from '@/lib/server/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const cfg = getGoogleOAuthConfig();
  const appOrigin = getAppOrigin(request);

  return NextResponse.json(
    {
      googleClientId: cfg.clientId,
      hasClientSecret: cfg.hasClientSecret,
      authMode: cfg.authMode,
      configured: Boolean(cfg.clientId && cfg.hasDatabase && cfg.hasEncryptionKey),
      appOrigin,
      callbackUrl: `${appOrigin}/api/auth/google/callback`,
    },
    {
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
