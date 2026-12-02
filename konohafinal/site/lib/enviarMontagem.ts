'use client';
import { carregarScriptGoogle, obterClientId, obterUsuarioAtual, type UsuarioGoogle } from './auth';
import { registrarEnvio } from './historicoEnvios';
import type { Finalidade, Selecao } from './konoha/tipos';
import {
  baixarPdfOrcamento,
  gerarPdfOrcamentoBase64,
  montarResumoTextoOrcamento,
  nomeArquivoPdfOrcamento,
} from './orcamentoPdf';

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

function base64Utf8(texto: string) {
  return btoa(Array.from(new TextEncoder().encode(texto), (byte) => String.fromCharCode(byte)).join(''));
}

function quebrar76(b64: string): string[] {
  return b64.match(/.{1,76}/g) ?? [];
}

export async function enviarMontagem(
  usuario: UsuarioGoogle,
  selecao: Selecao,
  _precoTotal: number,
  finalidade: Finalidade = 'jogos',
) {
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

  const agora = new Date();
  const dataCurta = agora.toLocaleDateString('pt-BR');
  const corpoTexto = montarResumoTextoOrcamento(selecao, finalidade, agora);
  const nomePdf = nomeArquivoPdfOrcamento(agora);
  const pdfBase64 = gerarPdfOrcamentoBase64(selecao, finalidade, agora);
  const boundary = `konoha_hw_${agora.getTime()}`;

  const mensagem = [
    `From: ${email}`,
    `To: ${email}`,
    `Subject: =?UTF-8?B?${base64Utf8(`Orçamento Konoha.hw (${dataCurta}) — Sua montagem de PC`)}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...quebrar76(base64Utf8(corpoTexto)),
    `--${boundary}`,
    `Content-Type: application/pdf; name="${nomePdf}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${nomePdf}"`,
    '',
    ...quebrar76(pdfBase64),
    `--${boundary}--`,
  ].join('\r\n');

  const raw = base64Utf8(mensagem).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const envio = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  if (envio.status === 403) {
    // Fallback automático quando a Gmail API não está ativada no Google Cloud Console:
    // salva o PDF no dispositivo, abre o Gmail Web já preenchido para a conta e registra no histórico!
    baixarPdfEAbrirEmail(email, selecao, finalidade, true);
    registrarEnvio(email, `gmail-web-${agora.getTime()}`);
    return { registrado: true, viaGmailWeb: true };
  }
  if (!envio.ok) throw new Error('O Gmail não confirmou o envio do resumo.');

  try {
    const { id } = await envio.json();
    if (typeof id !== 'string' || !id) return { registrado: false, viaGmailWeb: false };
    registrarEnvio(email, id);
    return { registrado: true, viaGmailWeb: false };
  } catch {
    return { registrado: false, viaGmailWeb: false };
  }
}

/**
 * Baixa o PDF oficial Konoha.hw imediatamente e abre o Gmail Web (ou app de e-mail)
 * preenchido com destinatário, data da cotação, peças, desempenho e valor total.
 */
export function baixarPdfEAbrirEmail(
  emailDestino: string,
  selecao: Selecao,
  finalidade: Finalidade = 'jogos',
  usarGmailWeb = true,
): string {
  const agora = new Date();
  const dataCurta = agora.toLocaleDateString('pt-BR');
  const nomePdf = baixarPdfOrcamento(selecao, finalidade, agora);
  const assunto = `Orçamento Konoha.hw (${dataCurta}) — Minha Montagem de PC`;
  const corpo =
    montarResumoTextoOrcamento(selecao, finalidade, agora) +
    `\r\n\r\n[Dica: O arquivo "${nomePdf}" acabou de ser salvo no seu dispositivo caso queira anexá-lo a este e-mail.]`;

  const dest = emailDestino.trim();
  if (usarGmailWeb) {
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(dest)}&su=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = `mailto:${encodeURIComponent(dest)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  }
  return nomePdf;
}
