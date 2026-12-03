'use client';
import { useState } from 'react';
import {
  abrirModalLogin,
  entrarVisitanteDemo,
  fecharModalLogin,
  iniciarLoginGoogle,
  limparErroLogin,
  useErroLogin,
  useModalLoginAberto,
  useUsuario,
} from '@/lib/auth';
import Modal from './ui/Modal';
import MenuConta from './perfil/MenuConta';

function IconeGoogle() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
      />
      <path
        fill="#FBBC05"
        d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15s.7 5.3 1.9 7.7l3.7-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2-6.4-4.8L1.9 16.4C3.7 20.4 7.5 23 12 23z"
      />
    </svg>
  );
}

export default function LoginGoogle() {
  const usuario = useUsuario();
  const modalAberto = useModalLoginAberto();
  const erroLogin = useErroLogin();
  const [carregando, setCarregando] = useState(false);

  const clicarConectarGoogle = async () => {
    setCarregando(true);
    try {
      await iniciarLoginGoogle();
    } finally {
      setCarregando(false);
    }
  };

  if (usuario) return <MenuConta usuario={usuario} />;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          limparErroLogin();
          abrirModalLogin();
        }}
        disabled={carregando}
        aria-label={carregando ? 'Conectando ao Google' : 'Entrar com Google'}
        className="btn btn-secundario btn-pequeno inline-flex h-10 shrink-0 items-center gap-1.5"
      >
        <IconeGoogle />
        <span className="hidden lg:inline">{carregando ? 'Conectando…' : 'Entrar com Google'}</span>
      </button>

      <Modal
        aberto={modalAberto}
        aoFechar={() => {
          limparErroLogin();
          fecharModalLogin();
        }}
        titulo="Entrar com Google (OAuth 2.0)"
      >
        <div className="space-y-4 text-[0.92rem] leading-relaxed text-[var(--fg2)]">
          <p>
            Conecte qualquer conta <strong>Google</strong> ao <strong>Konoha Hardware</strong> para manter sua sessão
            protegida em servidor com cookie seguro (<code className="mono text-[0.8rem]">HttpOnly</code>), dados
            sincronizados no PostgreSQL e criptografia <strong>AES-256-GCM</strong>.
          </p>

          {erroLogin && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-[0.86rem] font-medium text-red-800"
            >
              {erroLogin}
            </div>
          )}

          <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-4 text-[0.84rem] space-y-1.5">
            <p className="font-semibold text-[var(--fg)]">O que é protegido automaticamente:</p>
            <ul className="list-disc space-y-1 pl-4 text-[var(--fg2)]">
              <li>Nenhum token OAuth é salvo no <code className="mono">localStorage</code> do navegador.</li>
              <li>Tokens e telefone do perfil são criptografados com AES-256-GCM antes de ir ao banco.</li>
              <li>Funciona com qualquer conta Google autorizada no projeto.</li>
            </ul>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={clicarConectarGoogle}
              disabled={carregando}
              className="btn btn-primario w-full justify-center gap-2"
            >
              <IconeGoogle />
              <span>{carregando ? 'Conectando com o Google…' : 'Continuar com Google'}</span>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
              <button
                type="button"
                onClick={entrarVisitanteDemo}
                className="text-[0.84rem] font-semibold text-[var(--muted)] underline underline-offset-2 hover:text-[var(--fg)]"
              >
                Entrar como visitante (demonstração)
              </button>
              <button
                type="button"
                onClick={() => {
                  limparErroLogin();
                  fecharModalLogin();
                }}
                className="btn btn-secundario btn-pequeno"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
