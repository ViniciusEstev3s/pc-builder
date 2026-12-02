'use client';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import type { UsuarioGoogle } from '@/lib/auth';
import styles from './perfil.module.css';

const AbasConta = dynamic(() => import('./AbasConta'), {
  loading: () => <p className="p-5 text-sm text-[var(--muted)]" role="status">Carregando perfil…</p>,
});

export default function MenuConta({ usuario }: { usuario: UsuarioGoogle }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);

  function abrir() {
    ref.current?.showModal();
    setAberto(true);
  }

  function fechar() {
    ref.current?.close();
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-secundario btn-pequeno grid h-10 w-10 shrink-0 place-items-center !p-0"
        aria-label="Abrir menu do perfil"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls="menu-perfil"
        onClick={abrir}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" />
        </svg>
      </button>

      <dialog
        id="menu-perfil"
        aria-label="Menu do perfil"
        ref={ref}
        className={styles.painel}
        onClick={(evento) => { if (evento.target === evento.currentTarget) fechar(); }}
        onClose={() => setAberto(false)}
        onKeyDown={(evento) => evento.stopPropagation()}
      >
        <div className={styles.conteudo}>
          <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] p-4 sm:p-5">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="display text-sm font-bold sm:text-base">{usuario.nome}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{usuario.email}</p>
            </div>
            <button type="button" className="btn btn-secundario btn-pequeno h-9 w-9 shrink-0 !p-0" aria-label="Fechar menu do perfil" onClick={fechar}>
              <span aria-hidden>×</span>
            </button>
          </div>
          {aberto && <AbasConta key={usuario.email} usuario={usuario} />}
        </div>
      </dialog>
    </>
  );
}
