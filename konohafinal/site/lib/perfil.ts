'use client';
import type { UsuarioGoogle } from './auth';

export type DadosPerfil = {
  nome: string;
  sobrenome: string;
  telefone: string;
  ocultarTelefone: boolean;
};

function chavePerfil(email: string) {
  return `konoha_perfil_v1_${email.trim().toLowerCase()}`;
}

export function lerDadosPerfil(usuario: UsuarioGoogle): DadosPerfil {
  const [primeiroNome, ...outrosNomes] = usuario.nome === usuario.email ? [''] : usuario.nome.trim().split(/\s+/);
  const padrao = {
    nome: usuario.nomeDado ?? primeiroNome,
    sobrenome: usuario.sobrenome ?? outrosNomes.join(' '),
    telefone: '',
    ocultarTelefone: true,
  };

  try {
    const salvo = JSON.parse(localStorage.getItem(chavePerfil(usuario.email)) ?? 'null');
    return {
      nome: typeof salvo?.nome === 'string' ? salvo.nome : padrao.nome,
      sobrenome: typeof salvo?.sobrenome === 'string' ? salvo.sobrenome : padrao.sobrenome,
      telefone: typeof salvo?.telefone === 'string' ? salvo.telefone : padrao.telefone,
      ocultarTelefone: salvo?.ocultarTelefone !== false,
    };
  } catch {
    return padrao;
  }
}

export function salvarDadosPerfil(usuario: UsuarioGoogle, alteracoes: Partial<DadosPerfil>): DadosPerfil {
  const dados = { ...lerDadosPerfil(usuario), ...alteracoes };
  localStorage.setItem(chavePerfil(usuario.email), JSON.stringify(dados));
  return dados;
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
