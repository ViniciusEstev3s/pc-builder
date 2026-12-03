'use client';
import { atualizarUsuarioEmMemoria, type UsuarioGoogle } from './auth';

export type DadosPerfil = {
  nome: string;
  sobrenome: string;
  telefone: string;
  ocultarTelefone: boolean;
};

const perfisDemoEmMemoria = new Map<string, DadosPerfil>();

export function lerDadosPerfil(usuario: UsuarioGoogle): DadosPerfil {
  const [primeiroNome, ...outrosNomes] =
    usuario.nome === usuario.email ? [''] : usuario.nome.trim().split(/\s+/);
  const padrao: DadosPerfil = {
    nome: usuario.nomeDado ?? primeiroNome,
    sobrenome: usuario.sobrenome ?? outrosNomes.join(' '),
    telefone: usuario.telefone ?? '',
    ocultarTelefone: usuario.ocultarTelefone !== false,
  };

  if (usuario.demo) {
    return perfisDemoEmMemoria.get(usuario.email.toLowerCase()) ?? padrao;
  }

  return padrao;
}

export async function salvarDadosPerfil(
  usuario: UsuarioGoogle,
  alteracoes: Partial<DadosPerfil>,
): Promise<DadosPerfil> {
  const atual = lerDadosPerfil(usuario);
  const proximo: DadosPerfil = { ...atual, ...alteracoes };

  if (usuario.demo) {
    perfisDemoEmMemoria.set(usuario.email.toLowerCase(), proximo);
    atualizarUsuarioEmMemoria({
      ...usuario,
      nomeDado: proximo.nome,
      sobrenome: proximo.sobrenome,
      nome: [proximo.nome, proximo.sobrenome].filter(Boolean).join(' ') || usuario.nome,
      telefone: proximo.telefone,
      ocultarTelefone: proximo.ocultarTelefone,
    });
    return proximo;
  }

  const resp = await fetch('/api/profile', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(proximo),
  });

  if (!resp.ok) {
    const payload = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'Não foi possível salvar o perfil no servidor.');
  }

  const payload = (await resp.json()) as { user: UsuarioGoogle };
  atualizarUsuarioEmMemoria(payload.user);
  return lerDadosPerfil(payload.user);
}

export function formatarTelefone(valor: string): string | null {
  const telefone = valor.trim();
  if (!telefone) return '';
  if (!/^\+?[\d().\s-]+$/.test(telefone)) return null;

  const digitos = telefone.replace(/\D/g, '');
  if (telefone.startsWith('+') && !digitos.startsWith('55')) {
    return /^[1-9]\d{7,14}$/.test(digitos) ? `+${digitos}` : null;
  }

  const nacional = telefone.startsWith('+') ? digitos.slice(2) : digitos;
  const partes = nacional.match(/^([1-9]\d)([2-5]\d{3}|9\d{4})(\d{4})$/);
  if (!partes) return null;
  const [, ddd, prefixo, sufixo] = partes;
  return `${telefone.startsWith('+') ? '+55 ' : ''}(${ddd}) ${prefixo}-${sufixo}`;
}
