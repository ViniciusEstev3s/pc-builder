import type { User } from '@prisma/client';
import type { NextRequest, NextResponse } from 'next/server';
import { prisma } from './db';
import {
  decryptOptional,
  encryptOptional,
  encryptSensitive,
  generateOpaqueToken,
  hashSessionToken,
} from './crypto';
import { isProductionCookie } from './env';

export const SESSION_COOKIE_NAME = 'konoha_session';
export const OAUTH_STATE_COOKIE_NAME = 'konoha_oauth_state';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 dias

export interface SafeSessionUser {
  id: string;
  email: string;
  nome: string;
  nomeDado?: string;
  sobrenome?: string;
  foto?: string;
  telefone: string;
  ocultarTelefone: boolean;
}

export interface GoogleIdentityPayload {
  sub: string;
  email: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

export interface GoogleTokenBundle {
  accessToken: string;
  refreshToken?: string | null;
  idToken?: string | null;
  scope?: string | null;
  tokenType?: string | null;
  expiresIn?: number | null;
}

export function serializeSafeUser(user: User): SafeSessionUser {
  let telefone = '';
  if (user.phoneEncrypted) {
    try {
      telefone = decryptOptional(user.phoneEncrypted) ?? '';
    } catch {
      telefone = '';
    }
  }

  return {
    id: user.id,
    email: user.email,
    nome: user.name,
    nomeDado: user.givenName ?? undefined,
    sobrenome: user.familyName ?? undefined,
    foto: user.picture ?? undefined,
    telefone,
    ocultarTelefone: user.hidePhone,
  };
}

/**
 * Cria ou atualiza o usuário no PostgreSQL a partir do `sub` / `email` do Google
 * e persiste os tokens OAuth estritamente criptografados com AES-256-GCM.
 */
export async function upsertGoogleUserAndTokens(
  identity: GoogleIdentityPayload,
  tokens: GoogleTokenBundle,
): Promise<User> {
  const email = identity.email.trim().toLowerCase();
  const googleSub = identity.sub.trim();
  const fallbackName = identity.name?.trim() || email;

  const existingBySub = await prisma.user.findUnique({ where: { googleSub } });
  const existing = existingBySub ?? (await prisma.user.findUnique({ where: { email } }));

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          email,
          googleSub,
          name: existing.name || fallbackName,
          givenName: existing.givenName ?? identity.given_name?.trim() ?? null,
          familyName: existing.familyName ?? identity.family_name?.trim() ?? null,
          picture: identity.picture ?? existing.picture ?? null,
        },
      })
    : await prisma.user.create({
        data: {
          email,
          googleSub,
          name: fallbackName,
          givenName: identity.given_name?.trim() ?? null,
          familyName: identity.family_name?.trim() ?? null,
          picture: identity.picture ?? null,
        },
      });

  const expiresAt =
    typeof tokens.expiresIn === 'number' && Number.isFinite(tokens.expiresIn) && tokens.expiresIn > 0
      ? new Date(Date.now() + tokens.expiresIn * 1000)
      : null;

  const accessTokenEncrypted = encryptSensitive(tokens.accessToken);
  const refreshTokenEncrypted = encryptOptional(tokens.refreshToken);
  const idTokenEncrypted = encryptOptional(tokens.idToken);

  await prisma.oAuthToken.upsert({
    where: {
      userId_provider: {
        userId: user.id,
        provider: 'google',
      },
    },
    create: {
      userId: user.id,
      provider: 'google',
      accessTokenEncrypted,
      refreshTokenEncrypted,
      idTokenEncrypted,
      scope: tokens.scope ?? null,
      tokenType: tokens.tokenType ?? 'Bearer',
      expiresAt,
    },
    update: {
      accessTokenEncrypted,
      ...(refreshTokenEncrypted ? { refreshTokenEncrypted } : {}),
      ...(idTokenEncrypted ? { idTokenEncrypted } : {}),
      scope: tokens.scope ?? undefined,
      tokenType: tokens.tokenType ?? undefined,
      expiresAt,
    },
  });

  return user;
}

export async function createDbSession(userId: string, userAgent?: string | null) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
    },
  });

  return { rawToken, expiresAt };
}

export function attachSessionCookie(response: NextResponse, rawToken: string, expiresAt: Date) {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getAuthenticatedUserFromRequest(request: NextRequest): Promise<{
  user: User;
  sessionId: string;
} | null> {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  let tokenHash: string;
  try {
    tokenHash = hashSessionToken(rawToken);
  } catch {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return { user: session.user, sessionId: session.id };
}

export async function revokeSessionFromRequest(request: NextRequest): Promise<void> {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return;

  try {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  } catch {
    /* ignora erro de limpeza */
  }
}
