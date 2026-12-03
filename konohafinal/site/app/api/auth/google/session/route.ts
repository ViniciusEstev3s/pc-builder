import { NextRequest, NextResponse } from 'next/server';
import { getGoogleOAuthConfig } from '@/lib/server/env';
import {
  attachSessionCookie,
  createDbSession,
  serializeSafeUser,
  upsertGoogleUserAndTokens,
  type GoogleIdentityPayload,
} from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const cfg = getGoogleOAuthConfig();

  if (!cfg.clientId) {
    return NextResponse.json(
      { error: 'Configuração OAuth ausente no servidor (GOOGLE_CLIENT_ID).' },
      { status: 500 },
    );
  }

  let body: { accessToken?: unknown; idToken?: unknown; expiresIn?: unknown; scope?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Corpo da requisição inválido.' }, { status: 400 });
  }

  const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  const idToken = typeof body.idToken === 'string' && body.idToken.trim() ? body.idToken.trim() : null;
  if (!accessToken) {
    return NextResponse.json({ error: 'Token OAuth do Google não informado.' }, { status: 400 });
  }

  try {
    // 1. Verifica audiência e validade do token diretamente nos servidores do Google
    const tokenInfoResp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
      { cache: 'no-store' },
    );
    if (!tokenInfoResp.ok) {
      return NextResponse.json(
        { error: 'O Google recusou ou expirou a credencial informada. Tente entrar novamente.' },
        { status: 401 },
      );
    }

    const tokenInfo = (await tokenInfoResp.json()) as {
      aud?: string;
      azp?: string;
      scope?: string;
      expires_in?: string;
    };

    const audience = tokenInfo.aud || tokenInfo.azp;
    if (audience && audience !== cfg.clientId) {
      return NextResponse.json(
        { error: 'O token recebido não pertence ao Client ID configurado no servidor.' },
        { status: 403 },
      );
    }

    // 2. Busca identidade oficial (sub, email, nome, foto) diretamente no userinfo do Google
    const userinfoResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!userinfoResp.ok) {
      return NextResponse.json(
        { error: 'Não foi possível validar o perfil da conta Google no servidor.' },
        { status: 401 },
      );
    }

    const identity = (await userinfoResp.json()) as GoogleIdentityPayload;
    if (!identity.sub || !identity.email) {
      return NextResponse.json(
        { error: 'A conta Google não retornou identificador (sub) e e-mail válidos.' },
        { status: 400 },
      );
    }

    const expiresInNum =
      typeof body.expiresIn === 'number'
        ? body.expiresIn
        : tokenInfo.expires_in
          ? Number(tokenInfo.expires_in)
          : null;

    // 3. Upsert do usuário e gravação dos tokens criptografados com AES-256-GCM no PostgreSQL
    const user = await upsertGoogleUserAndTokens(identity, {
      accessToken,
      idToken,
      scope: typeof body.scope === 'string' ? body.scope : tokenInfo.scope ?? null,
      tokenType: 'Bearer',
      expiresIn: Number.isFinite(expiresInNum) ? expiresInNum : null,
    });

    // 4. Cria sessão segura no PostgreSQL e devolve apenas cookie HttpOnly + dados públicos do perfil
    const { rawToken, expiresAt } = await createDbSession(user.id, request.headers.get('user-agent'));
    const response = NextResponse.json(
      { authenticated: true, user: serializeSafeUser(user) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    attachSessionCookie(response, rawToken, expiresAt);
    return response;
  } catch (error) {
    console.error('[auth/google/session] Falha ao criar sessão autenticada:', error);
    return NextResponse.json(
      { error: 'Falha de comunicação com o servidor ou banco de dados ao concluir o login.' },
      { status: 500 },
    );
  }
}
