'use client';
import { useSyncExternalStore } from 'react';

const PREFERENCIAS = {
  som: { chave: 'konoha_quiz_som_ativo', padrao: true },
  reduzirAnimacoes: { chave: 'konoha_reduzir_animacoes', padrao: false },
  avisosProgresso: { chave: 'konoha_avisos_progresso', padrao: true },
} as const;

type Preferencia = keyof typeof PREFERENCIAS;
const ouvintes = new Set<() => void>();

function emitir() {
  ouvintes.forEach((ouvir) => ouvir());
}

function inscrever(ouvir: () => void) {
  ouvintes.add(ouvir);
  return () => { ouvintes.delete(ouvir); };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (evento) => {
    if (evento.key === null || Object.values(PREFERENCIAS).some(({ chave }) => chave === evento.key)) emitir();
  });
}

export function lerPreferencia(preferencia: Preferencia): boolean {
  const { chave, padrao } = PREFERENCIAS[preferencia];
  try {
    const salvo = window.localStorage.getItem(chave);
    return salvo === '1' ? true : salvo === '0' ? false : padrao;
  } catch {
    return padrao;
  }
}

export function definirPreferencia(preferencia: Preferencia, valor: boolean) {
  window.localStorage.setItem(PREFERENCIAS[preferencia].chave, valor ? '1' : '0');
  emitir();
}

export function usePreferencia(preferencia: Preferencia): boolean {
  return useSyncExternalStore(inscrever, () => lerPreferencia(preferencia), () => PREFERENCIAS[preferencia].padrao);
}
