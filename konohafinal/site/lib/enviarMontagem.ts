'use client';
import { carregarScriptGoogle, obterClientId, obterUsuarioAtual, type UsuarioGoogle } from './auth';
import { registrarEnvio } from './historicoEnvios';
import { formatarMoeda } from './montagem';
import { CATEGORIAS_MONTADOR } from './konoha/pecas';
import type { Selecao } from './konoha/tipos';

const ESCOPO_ENVIO = 'https://www.googleapis.com/auth/gmail.send';

async function solicitarPermissaoDeEnvio(email: string) {
  const clientId = obterClientId();
  if (!clientId) throw new Error('Configure o Client ID do Google para enviar o resumo.');
  await carregarScriptGoogle();
  const oauth = window.google?.accounts?.oauth2;
  if (!oauth) throw new Error('O serviço de autenticação do Google está indisponível.');

  return new Promise<string>((resolve, reject) => {
    const cliente = oauth.initTokenClient({
      client_id: clientId,
      scope: `openid email ${ESCOPO_ENVIO}`,
      include_granted_scopes: false,
      login_hint: email,
      callback: (resposta) => {
        if (resposta.error || !resposta.access_token) {
          reject(new Error('O Google não autorizou o envio pelo Gmail.'));
        } else {
          resolve(resposta.access_token);
        }
      },
      error_callback: () => reject(new Error('A janela de autorização do Gmail foi fechada ou bloqueada.')),
    });
    cliente.requestAccessToken();
  });
}

function base64(texto: string) {
  return btoa(Array.from(new TextEncoder().encode(texto), (byte) => String.fromCharCode(byte)).join(''));
}

export async function enviarMontagem(usuario: UsuarioGoogle, selecao: Selecao, precoTotal: number) {
  if (usuario.demo) throw new Error('Entre com sua conta Google para enviar o resumo.');
  const email = usuario.email.trim().toLowerCase();
  const token = await solicitarPermissaoDeEnvio(email);
  const headers = { Authorization: `Bearer ${token}` };

  const identidade = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers });
  if (!identidade.ok) throw new Error('Não foi possível confirmar a conta autorizada para o envio.');
  const dadosGoogle = await identidade.json();
  if (
    typeof dadosGoogle.email !== 'string' ||
    dadosGoogle.email.trim().toLowerCase() !== email ||
    obterUsuarioAtual() !== usuario
  ) {
    throw new Error('Autorize o Gmail com a mesma conta Google conectada ao Konoha Hardware.');
  }
  if (!/^[^<>@\s,;]+@[^<>@\s,;]+$/.test(email)) throw new Error('O endereço da conta Google é inválido.');

  const pecas = CATEGORIAS_MONTADOR.map(({ id, tituloCurto }) => {
    const peca = selecao[id];
    return `${tituloCurto}: ${peca?.nome ?? '—'} · ${peca?.preco ? formatarMoeda(peca.preco) : 'Incluso'}`;
  });

  const corpo = ['Sua montagem no Konoha Hardware', '', ...pecas, '', `Total à vista: ${formatarMoeda(precoTotal)}`].join('\r\n');
  const mensagem = [
    `From: ${email}`,
    `To: ${email}`,
    'Subject: Sua montagem no Konoha Hardware',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...(base64(corpo).match(/.{1,76}/g) ?? []),
  ].join('\r\n');
  const raw = base64(mensagem).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const envio = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  if (envio.status === 403) throw new Error('O Gmail recusou o envio. Confira a permissão de envio e se a Gmail API está ativa no projeto Google.');
  if (!envio.ok) throw new Error('O Gmail não confirmou o envio do resumo.');

  try {
    const { id } = await envio.json();
    if (typeof id !== 'string' || !id) return { registrado: false };
    registrarEnvio(email, id);
    return { registrado: true };
  } catch {
    return { registrado: false };
  }
}
