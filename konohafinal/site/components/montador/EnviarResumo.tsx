'use client';
import { useRef, useState } from 'react';
import { abrirModalLogin, useUsuario } from '@/lib/auth';
import { avisar } from '@/lib/avisos';
import type { Selecao } from '@/lib/konoha/tipos';
import { enviarMontagem } from '@/lib/enviarMontagem';
import Modal from '@/components/ui/Modal';

export default function EnviarResumo({ selecao, precoTotal }: { selecao: Selecao; precoTotal: number }) {
  const usuario = useUsuario();
  const [conta, setConta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const envioEmCurso = useRef(false);

  function abrir() {
    if (!usuario) {
      abrirModalLogin();
      return;
    }
    if (usuario.demo) {
      avisar('Entre com uma conta Google para enviar o resumo pelo Gmail.', { tipo: 'info' });
      return;
    }
    setErro('');
    setConta(usuario.email);
  }

  async function enviar() {
    if (!usuario || usuario.email !== conta || envioEmCurso.current) return;
    envioEmCurso.current = true;
    setEnviando(true);
    setErro('');
    try {
      const { registrado } = await enviarMontagem(usuario, selecao, precoTotal);
      setConta(null);
      avisar(
        registrado ? 'Resumo enviado pelo Gmail.' : 'Resumo enviado. O histórico não pôde ser salvo neste navegador.',
        { tipo: registrado ? 'sucesso' : 'aviso' },
      );
    } catch (falha) {
      setErro(falha instanceof TypeError
        ? 'Falha de conexão. Confira os e-mails enviados no Gmail antes de tentar novamente.'
        : falha instanceof Error ? falha.message : 'Não foi possível enviar o resumo.');
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secundario" onClick={abrir} disabled={enviando}>Enviar resumo por e-mail</button>
      <Modal aberto={Boolean(conta && usuario?.email === conta)} aoFechar={() => setConta(null)} titulo="Enviar resumo da montagem">
        <p className="text-sm leading-relaxed text-[var(--fg2)]">
          O Gmail enviará a lista das peças e o valor total para <strong className="[overflow-wrap:anywhere]">{conta}</strong>.
        </p>
        {erro && <p role="alert" className="mt-3 text-sm text-red-700">{erro}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={() => setConta(null)}>Cancelar</button>
          <button type="button" className="btn btn-primario btn-pequeno" onClick={enviar} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Autorizar e enviar'}
          </button>
        </div>
      </Modal>
    </>
  );
}
