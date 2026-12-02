'use client';
import { useEffect, useState } from 'react';
import { EVENTO_ENVIO_REGISTRADO, lerHistoricoEnvios, prefixoEnvios } from '@/lib/historicoEnvios';

const FORMATO_DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function HistoricoEnvios({ email }: { email: string }) {
  const [registros, setRegistros] = useState<ReturnType<typeof lerHistoricoEnvios> | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    function carregar() {
      try {
        setRegistros(lerHistoricoEnvios(email));
        setErro(false);
      } catch {
        setErro(true);
      }
    }

    function aoMudarStorage(evento: StorageEvent) {
      if (evento.key === null || evento.key.startsWith(prefixoEnvios(email))) carregar();
    }

    carregar();
    window.addEventListener('storage', aoMudarStorage);
    window.addEventListener(EVENTO_ENVIO_REGISTRADO, carregar);
    return () => {
      window.removeEventListener('storage', aoMudarStorage);
      window.removeEventListener(EVENTO_ENVIO_REGISTRADO, carregar);
    };
  }, [email]);

  if (erro) return <p role="alert" className="text-sm text-red-700">Não foi possível ler o histórico neste navegador.</p>;
  if (!registros) return <p role="status" className="text-sm text-[var(--muted)]">Carregando histórico…</p>;
  if (!registros.length) return <p className="text-sm text-[var(--muted)]">Ainda não há registros de e-mails enviados.</p>;

  return (
    <ol className="divide-y divide-[var(--line)] text-sm" reversed>
      {registros.map(({ id, data }, indice) => (
        <li key={id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3">
          <span className="font-semibold">Envio {registros.length - indice}</span>
          <time dateTime={data} className="tnum text-[var(--muted)]">{FORMATO_DATA.format(new Date(data))}</time>
        </li>
      ))}
    </ol>
  );
}
