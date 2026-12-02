'use client';
import { useEffect, useRef, useState } from 'react';
import { abrirModalLogin, useUsuario } from '@/lib/auth';
import { avisar } from '@/lib/avisos';
import type { Finalidade, Selecao } from '@/lib/konoha/tipos';
import { formatarMoeda } from '@/lib/montagem';
import { baixarPdfEAbrirEmail, enviarMontagem } from '@/lib/enviarMontagem';
import { registrarEnvio } from '@/lib/historicoEnvios';
import { baixarPdfOrcamento } from '@/lib/orcamentoPdf';
import Modal from '@/components/ui/Modal';

export default function EnviarResumo({
  selecao,
  precoTotal,
  finalidade = 'jogos',
  modoMontador = false,
}: {
  selecao: Selecao;
  precoTotal: number;
  finalidade?: Finalidade;
  modoMontador?: boolean;
}) {
  const usuario = useUsuario();
  const [aberto, setAberto] = useState(false);
  const [conta, setConta] = useState<string | null>(null);
  const [emailManual, setEmailManual] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const envioEmCurso = useRef(false);

  const contaGoogleReal = Boolean(usuario && !usuario.demo && usuario.email);

  useEffect(() => {
    if (usuario?.email && !usuario.demo) {
      setEmailManual(usuario.email);
    }
  }, [usuario]);

  function abrirModalEnvio() {
    setErro('');
    if (contaGoogleReal && usuario) {
      setConta(usuario.email);
      setEmailManual(usuario.email);
    } else {
      setConta(null);
    }
    setAberto(true);
  }

  function salvarApenasPdf() {
    const nome = baixarPdfOrcamento(selecao, finalidade, new Date());
    avisar(`PDF "${nome}" baixado com a data de hoje e o resumo da montagem.`, { tipo: 'sucesso' });
  }

  async function enviarPeloGmailApi() {
    if (!usuario || usuario.email !== conta || envioEmCurso.current) return;
    envioEmCurso.current = true;
    setEnviando(true);
    setErro('');
    try {
      const { registrado, viaGmailWeb } = await enviarMontagem(usuario, selecao, precoTotal, finalidade);
      setAberto(false);
      setConta(null);
      if (viaGmailWeb) {
        avisar(
          'PDF salvo! Como a Gmail API não está ativa no Google Cloud, abrimos o Gmail pronto para você clicar em Enviar.',
          { tipo: 'sucesso', duracao: 6500 },
        );
      } else {
        avisar(
          registrado ? 'Resumo enviado pelo Gmail.' : 'Resumo enviado. O histórico não pôde ser salvo neste navegador.',
          { tipo: registrado ? 'sucesso' : 'aviso' },
        );
      }
    } catch (falha) {
      setErro(
        falha instanceof TypeError
          ? 'Falha de conexão. Confira os e-mails enviados no Gmail antes de tentar novamente.'
          : falha instanceof Error
            ? falha.message
            : 'Não foi possível enviar o resumo.',
      );
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  function enviarComPdfManual(usarGmailWeb: boolean) {
    const destino = emailManual.trim();
    if (!/^[^<>@\s,;]+@[^<>@\s,;]+\.[^<>@\s,;]+$/.test(destino)) {
      setErro('Digite um endereço de e-mail válido para enviar o orçamento.');
      return;
    }
    setErro('');
    const nomePdf = baixarPdfEAbrirEmail(destino, selecao, finalidade, usarGmailWeb);
    setAberto(false);
    avisar(`PDF "${nomePdf}" salvo! Complete o envio na janela de e-mail aberta.`, { tipo: 'sucesso' });
  }

  const hojeFmt = new Date().toLocaleDateString('pt-BR');

  return (
    <>
      {modoMontador ? (
        <div className="mt-2 grid gap-2">
          <button
            type="button"
            onClick={salvarApenasPdf}
            className="btn btn-secundario btn-pequeno w-full justify-center"
          >
            📄 Baixar orçamento em PDF
          </button>
          <button
            type="button"
            onClick={abrirModalEnvio}
            disabled={enviando}
            className="btn btn-secundario btn-pequeno w-full justify-center"
          >
            ✉️ Enviar orçamento por e-mail
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className="btn btn-secundario" onClick={salvarApenasPdf}>
            📄 Baixar orçamento em PDF
          </button>
          <button type="button" className="btn btn-secundario" onClick={abrirModalEnvio} disabled={enviando}>
            Enviar resumo por e-mail
          </button>
        </div>
      )}

      <Modal
        aberto={aberto}
        aoFechar={() => {
          setAberto(false);
          setConta(null);
        }}
        titulo="Orçamento em PDF e envio por e-mail"
      >
        <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3.5 text-xs text-[var(--fg2)]">
          <div className="flex items-center justify-between gap-2">
            <span className="display text-sm font-extrabold uppercase tracking-wide text-[var(--fg)]">
              KONOHA<span className="text-[var(--violet)]">.</span>HW
            </span>
            <span className="mono text-[0.72rem] text-[var(--muted)]">Cotação: {hojeFmt}</span>
          </div>
          <p className="mt-1.5">
            Inclui peças selecionadas, desempenho estimado, data do orçamento e valor total à vista de{' '}
            <strong className="text-[var(--fg)]">{formatarMoeda(precoTotal)}</strong>.
          </p>
        </div>

        {contaGoogleReal && conta && usuario?.email === conta ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm leading-relaxed text-[var(--fg2)]">
              O Gmail enviará a lista das peças, desempenho e o <strong>PDF em anexo</strong> para{' '}
              <strong className="[overflow-wrap:anywhere]">{conta}</strong>.
            </p>
            {erro && (
              <p role="alert" className="text-sm text-red-700">
                {erro}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button type="button" className="btn btn-secundario btn-pequeno" onClick={salvarApenasPdf}>
                📄 Só baixar PDF
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-secundario btn-pequeno"
                  onClick={() => {
                    const nomePdf = baixarPdfEAbrirEmail(conta, selecao, finalidade, true);
                    registrarEnvio(conta, `gmail-web-${Date.now()}`);
                    setAberto(false);
                    setConta(null);
                    avisar(`PDF "${nomePdf}" salvo e rascunho aberto no Gmail!`, { tipo: 'sucesso' });
                  }}
                >
                  Abrir no Gmail + PDF
                </button>
                <button
                  type="button"
                  className="btn btn-primario btn-pequeno"
                  onClick={enviarPeloGmailApi}
                  disabled={enviando}
                >
                  {enviando ? 'Enviando…' : 'Autorizar e enviar'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-semibold text-[var(--fg)]">
              Seu e-mail para receber o orçamento
              <input
                type="email"
                value={emailManual}
                onChange={(e) => setEmailManual(e.target.value)}
                placeholder="exemplo@gmail.com"
                className="mt-1.5 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-2 text-sm font-normal text-[var(--fg)] focus:border-[var(--violet)] focus:outline-none"
              />
            </label>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              Baixaremos o arquivo <strong>PDF (Konoha.hw)</strong> com a data de hoje e abriremos seu e-mail já preenchido — ou conecte sua Conta Google para envio direto com 1 clique.
            </p>
            {erro && (
              <p role="alert" className="text-sm text-red-700">
                {erro}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                className="link-texto text-xs"
                onClick={() => {
                  setAberto(false);
                  abrirModalLogin();
                }}
              >
                Entrar com Google p/ envio direto
              </button>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-secundario btn-pequeno" onClick={salvarApenasPdf}>
                  📄 Baixar PDF
                </button>
                <button
                  type="button"
                  className="btn btn-primario btn-pequeno"
                  onClick={() => enviarComPdfManual(true)}
                >
                  Baixar PDF + Enviar no Gmail
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
