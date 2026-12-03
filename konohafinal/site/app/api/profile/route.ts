import { NextRequest, NextResponse } from 'next/server';
import { encryptOptional } from '@/lib/server/crypto';
import { prisma } from '@/lib/server/db';
import { getAuthenticatedUserFromRequest, serializeSafeUser } from '@/lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: 'Sessão não autenticada.' }, { status: 401 });
  }
  return NextResponse.json(
    { user: serializeSafeUser(auth.user) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await getAuthenticatedUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: 'Sessão expirada ou não autenticada.' }, { status: 401 });
  }

  let body: {
    nome?: unknown;
    sobrenome?: unknown;
    telefone?: unknown;
    ocultarTelefone?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dados de perfil inválidos.' }, { status: 400 });
  }

  const givenName =
    typeof body.nome === 'string' ? body.nome.trim().slice(0, 100) : auth.user.givenName ?? '';
  const familyName =
    typeof body.sobrenome === 'string' ? body.sobrenome.trim().slice(0, 100) : auth.user.familyName ?? '';
  const fullName = [givenName, familyName].filter(Boolean).join(' ') || auth.user.name;

  const data: {
    name: string;
    givenName: string | null;
    familyName: string | null;
    phoneEncrypted?: string | null;
    hidePhone?: boolean;
  } = {
    name: fullName,
    givenName: givenName || null,
    familyName: familyName || null,
  };

  if (typeof body.telefone === 'string') {
    const cleanPhone = body.telefone.trim().slice(0, 32);
    data.phoneEncrypted = cleanPhone ? encryptOptional(cleanPhone) : null;
  }

  if (typeof body.ocultarTelefone === 'boolean') {
    data.hidePhone = body.ocultarTelefone;
  }

  try {
    const updated = await prisma.user.update({
      where: { id: auth.user.id },
      data,
    });
    return NextResponse.json(
      { user: serializeSafeUser(updated) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[api/profile] Erro ao atualizar perfil:', error);
    return NextResponse.json(
      { error: 'Não foi possível salvar os dados do perfil no banco de dados.' },
      { status: 500 },
    );
  }
}
