'use client';
import { useSyncExternalStore } from 'react';
import { avisar } from './avisos';

const LEGACY_SESSION_KEY = 'konoha-usuario-google';
const LEGACY_CLIENT_ID_KEY = 'konoha_google_client_id';

export interface UsuarioGoogle {
  id?: string;
  email: string;
  nome: string;
  nomeDado?: string;
  sobrenome?: string;
  foto?: string;
  telefone?: string;
  ocultarTelefone?: boolean;
  demo?: boolean;
}

export interface AuthConfigPublica {
  googleClientId: string;
  hasClientSecret: boolean;
  authMode: 'oauth-redirect' | 'gis-server-session' | 'unconfigured';
  configured: boolean;
  appOrigin: string;
  callbackUrl: string;
}

export interface ResultadoLoginGoogle {
  ok: boolean;
  usuario?: UsuarioGoogle;
  erro?: string;
}

type GoogleOAuth = {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        include_granted_scopes?: boolean;
        login_hint?: string;
        callback: (r: {
          access_token?: string;
          expires_in?: number;
          scope?: string;
          error?: string;
          error_description?: string;
        }) => void;
        error_callback?: (e: { type?: string }) => void;
      }) => { requestAccessToken: (o?: { prompt?: string }) => void };
      revoke: (token: string, done: () => void) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleOAuth;
  }
}

const MENSAGENS_ERRO_OAUTH: Record<string, string> = {
  cancelled: 'Login cancelado. Você fechou ou recusou a autorização na tela do Google.',
  google_denied: 'O Google recusou a autenticação. Verifique se a conta tem permissão no projeto OAuth.',
  invalid_state: 'A verificação de segurança da sessão expirou. Tente entrar com o Google novamente.',
  oauth_config:
    'Login com Google ainda não está totalmente configurado no servidor (verifique GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).',
  token_exchange: 'Não foi possível validar o código de autorização com o Google. Confira a Redirect URI configurada.',
  userinfo_failed: 'Não foi possível ler os dados básicos do perfil na conta Google.',
  server_error: 'Falha de comunicação com o servidor ou banco de dados ao iniciar sua sessão. Tente novamente.',
};

let usuarioAtual: UsuarioGoogle | null = null;
let configAuth: AuthConfigPublica | null = null;
let erroLoginAtual: string | null = null;
let carregandoSessao = false;
let inicializado = false;
let modalLoginAberto = false;

const ouvintesAuth = new Set<() => void>();
const ouvintesModal = new Set<() => void>();
const ouvintesErro = new Set<() => void>();

function notificarAuth() {
  ouvintesAuth.forEach((cb) => cb());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('konoha:auth-change', { detail: usuarioAtual }));
  }
}

function notificarModal() {
  ouvintesModal.forEach((cb) => cb());
}

function notificarErro() {
  ouvintesErro.forEach((cb) => cb());
}

function definirErroLogin(mensagem: string | null) {
  erroLoginAtual = mensagem;
  notificarErro();
}

function limparStoragesLegados() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_SESSION_KEY);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
    localStorage.removeItem(LEGACY_CLIENT_ID_KEY);
  } catch {
    /* storage indisponível */
  }
}

async function carregarConfiguracaoAuth(): Promise<AuthConfigPublica | null> {
  if (configAuth) return configAuth;
  if (typeof window === 'undefined') return null;

  try {
    const resp = await fetch('/api/auth/config', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    const dados = (await resp.json()) as AuthConfigPublica;
    configAuth = dados;
    return dados;
  } catch {
    return null;
  }
}

export async function sincronizarSessaoServidor(): Promise<UsuarioGoogle | null> {
  if (typeof window === 'undefined') return null;
  carregandoSessao = true;
  try {
    const resp = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!resp.ok) {
      if (!usuarioAtual?.demo) {
        usuarioAtual = null;
        notificarAuth();
      }
      return usuarioAtual;
    }
    const dados = (await resp.json()) as { authenticated?: boolean; user?: UsuarioGoogle | null };
    if (dados.authenticated && dados.user) {
      usuarioAtual = dados.user;
      notificarAuth();
      return usuarioAtual;
    }
    if (!usuarioAtual?.demo) {
      usuarioAtual = null;
      notificarAuth();
    }
    return usuarioAtual;
  } catch {
    return usuarioAtual;
  } finally {
    carregandoSessao = false;
  }
}

export function inicializarAuth(): void {
  if (inicializado || typeof window === 'undefined') return;
  inicializado = true;

  // Remove qualquer token/sessão insegura legada do localStorage/sessionStorage
  limparStoragesLegados();

  // Processa retorno do callback OAuth (?auth_success=1 ou ?auth_error=...)
  try {
    const url = new URL(window.location.href);
    const authError = url.searchParams.get('auth_error');
    const authSuccess = url.searchParams.get('auth_success');

    if (authError || authSuccess) {
      url.searchParams.delete('auth_error');
      url.searchParams.delete('auth_success');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }

    if (authError) {
      const msg = MENSAGENS_ERRO_OAUTH[authError] ?? MENSAGENS_ERRO_OAUTH.server_error;
      definirErroLogin(msg);
      modalLoginAberto = true;
      notificarModal();
      avisar(msg, { tipo: 'aviso', duracao: 6000 });
    } else if (authSuccess === '1') {
      definirErroLogin(null);
      avisar('Sessão Google autenticada com sucesso!', { tipo: 'sucesso' });
    }
  } catch {
    /* URL indisponível */
  }

  void carregarConfiguracaoAuth();
  void sincronizarSessaoServidor();
}

export function obterUsuarioAtual(): UsuarioGoogle | null {
  if (!inicializado && typeof window !== 'undefined') {
    inicializarAuth();
  }
  return usuarioAtual;
}

export function atualizarUsuarioEmMemoria(usuario: UsuarioGoogle): void {
  usuarioAtual = usuario;
  notificarAuth();
}

export async function sairUsuario(): Promise<void> {
  const eraDemo = Boolean(usuarioAtual?.demo);
  usuarioAtual = null;
  definirErroLogin(null);
  limparStoragesLegados();

  if (!eraDemo && typeof window !== 'undefined') {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      /* segue com encerramento local */
    }
  }

  notificarAuth();
  avisar(eraDemo ? 'Sessão de demonstração encerrada.' : 'Você saiu da sua conta Google com segurança.', {
    tipo: 'info',
  });
}

export function abrirModalLogin(): void {
  modalLoginAberto = true;
  notificarModal();
}

export function fecharModalLogin(): void {
  modalLoginAberto = false;
  notificarModal();
}

export function limparErroLogin(): void {
  definirErroLogin(null);
}

export function useUsuario(): UsuarioGoogle | null {
  return useSyncExternalStore(
    (cb) => {
      inicializarAuth();
      ouvintesAuth.add(cb);
      return () => {
        ouvintesAuth.delete(cb);
      };
    },
    () => {
      inicializarAuth();
      return usuarioAtual;
    },
    () => null,
  );
}

export function useModalLoginAberto(): boolean {
  return useSyncExternalStore(
    (cb) => {
      ouvintesModal.add(cb);
      return () => {
        ouvintesModal.delete(cb);
      };
    },
    () => modalLoginAberto,
    () => false,
  );
}

export function useErroLogin(): string | null {
  return useSyncExternalStore(
    (cb) => {
      ouvintesErro.add(cb);
      return () => {
        ouvintesErro.delete(cb);
      };
    },
    () => erroLoginAtual,
    () => null,
  );
}

export function obterClientId(): string {
  if (configAuth?.googleClientId) return configAuth.googleClientId;
  return (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
}

let scriptGoogle: Promise<void> | null = null;

export function carregarScriptGoogle(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Ambiente sem navegador.'));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (scriptGoogle) return scriptGoogle;

  scriptGoogle = new Promise<void>((ok, falha) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      s.remove();
      scriptGoogle = null;
      falha(new Error('Falha ao carregar o serviço de autenticação do Google.'));
    };
    document.head.appendChild(s);
  });
  return scriptGoogle;
}

/**
 * Executa o fluxo de login Google OAuth 2.0:
 * - Se `GOOGLE_CLIENT_SECRET` estiver configurado no servidor (`oauth-redirect`), redireciona
 *   para `/api/auth/google/start` (Authorization Code Flow completo no servidor).
 * - Caso contrário (`gis-server-session`), obtém a credencial temporária em memória via GIS
 *   e envia diretamente para `POST /api/auth/google/session`, que valida com o Google,
 *   criptografa com AES-256-GCM no PostgreSQL e emite cookie HttpOnly.
 */
export async function iniciarLoginGoogle(): Promise<ResultadoLoginGoogle> {
  definirErroLogin(null);

  const cfg = await carregarConfiguracaoAuth();
  const clientId = cfg?.googleClientId || obterClientId();

  if (!clientId) {
    const erro =
      'O login com Google não está configurado no servidor. Defina GOOGLE_CLIENT_ID nas variáveis de ambiente.';
    definirErroLogin(erro);
    avisar(erro, { tipo: 'aviso' });
    return { ok: false, erro };
  }

  // Fluxo completo server-side Authorization Code (quando GOOGLE_CLIENT_SECRET está ativo)
  if (cfg?.authMode === 'oauth-redirect') {
    window.location.assign('/api/auth/google/start');
    return { ok: true };
  }

  // Fluxo GIS -> troca segura no servidor (nunca persiste token em localStorage)
  return new Promise<ResultadoLoginGoogle>(async (resolve) => {
    try {
      await carregarScriptGoogle();
      if (!window.google?.accounts?.oauth2) {
        const erro = 'Serviço do Google indisponível no momento. Tente novamente em instantes.';
        definirErroLogin(erro);
        avisar(erro, { tipo: 'aviso' });
        resolve({ ok: false, erro });
        return;
      }

      const cliente = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        include_granted_scopes: false,
        callback: async (r) => {
          if (r.error || !r.access_token) {
            const erro =
              r.error === 'access_denied'
                ? 'Login cancelado pelo usuário na tela do Google.'
                : 'O Google não autorizou o login. Verifique se a origem do site está autorizada no Google Cloud Console.';
            definirErroLogin(erro);
            avisar(erro, { tipo: 'aviso' });
            resolve({ ok: false, erro });
            return;
          }

          try {
            const resp = await fetch('/api/auth/google/session', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accessToken: r.access_token,
                expiresIn: r.expires_in,
                scope: r.scope,
              }),
            });

            const payload = (await resp.json().catch(() => ({}))) as {
              authenticated?: boolean;
              user?: UsuarioGoogle;
              error?: string;
            };

            if (!resp.ok || !payload.authenticated || !payload.user) {
              const erro =
                payload.error || 'Falha de comunicação com o servidor ao criar sua sessão autenticada.';
              definirErroLogin(erro);
              avisar(erro, { tipo: 'aviso' });
              resolve({ ok: false, erro });
              return;
            }

            usuarioAtual = payload.user;
            definirErroLogin(null);
            fecharModalLogin();
            notificarAuth();
            avisar(`Autenticado com sucesso como ${payload.user.email}!`, { tipo: 'sucesso' });
            resolve({ ok: true, usuario: payload.user });
          } catch {
            const erro = 'Falha de comunicação com o servidor. Verifique sua conexão e tente novamente.';
            definirErroLogin(erro);
            avisar(erro, { tipo: 'aviso' });
            resolve({ ok: false, erro });
          }
        },
        error_callback: (err) => {
          const erro =
            err?.type === 'popup_failed_to_open'
              ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.'
              : 'Login cancelado: a janela de autenticação do Google foi fechada.';
          definirErroLogin(erro);
          avisar(erro, { tipo: 'aviso' });
          resolve({ ok: false, erro });
        },
      });

      cliente.requestAccessToken({ prompt: 'select_account' });
    } catch {
      const erro = 'Erro de conexão ao contatar o serviço Google Identity.';
      definirErroLogin(erro);
      avisar(erro, { tipo: 'aviso' });
      resolve({ ok: false, erro });
    }
  });
}

export function entrarVisitanteDemo(): UsuarioGoogle {
  const demo: UsuarioGoogle = {
    email: 'estudante.demo@konohahardware.com.br',
    nome: 'Usuário Acadêmico (Demo)',
    foto: undefined,
    demo: true,
  };
  usuarioAtual = demo;
  definirErroLogin(null);
  fecharModalLogin();
  notificarAuth();
  avisar('Sessão acadêmica de demonstração iniciada (somente nesta aba).', { tipo: 'sucesso' });
  return demo;
}

export function estaCarregandoSessao(): boolean {
  return carregandoSessao;
}
