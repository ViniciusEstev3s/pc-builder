import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, revokeSessionFromRequest } from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  await revokeSessionFromRequest(request);
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  clearSessionCookie(response);
  return response;
}
