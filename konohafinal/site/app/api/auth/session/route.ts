import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserFromRequest, serializeSafeUser } from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUserFromRequest(request);
    if (!auth) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { authenticated: true, user: serializeSafeUser(auth.user) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[auth/session] Erro ao consultar sessão:', error);
    return NextResponse.json(
      { authenticated: false, user: null, error: 'Erro ao consultar sessão no servidor.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
