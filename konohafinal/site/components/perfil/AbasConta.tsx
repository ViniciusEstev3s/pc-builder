'use client';
import { useEffect, useState, type KeyboardEvent } from 'react';
import type { UsuarioGoogle } from '@/lib/auth';
import { lerDadosPerfil, salvarDadosPerfil, type DadosPerfil } from '@/lib/perfil';
import Conquistas from './Conquistas';
import Configuracoes from './Configuracoes';
import FormularioPerfil from './FormularioPerfil';
import HistoricoEnvios from './HistoricoEnvios';
import styles from './perfil.module.css';

const ABAS = [
  { id: 'dados', nome: 'Aba do Perfil' },
  { id: 'conquistas', nome: 'Conquistas' },
  { id: 'configuracoes', nome: 'Configurações' },
  { id: 'historico', nome: 'Histórico de e-mails enviados' },
] as const;

export default function AbasConta({ usuario }: { usuario: UsuarioGoogle }) {
  const [atual, setAtual] = useState(0);
  const [perfil, setPerfil] = useState(() => lerDadosPerfil(usuario));

  useEffect(() => {
    setPerfil(lerDadosPerfil(usuario));
  }, [usuario]);

  async function salvar(alteracoes: Partial<DadosPerfil>) {
    const atualizado = await salvarDadosPerfil(usuario, alteracoes);
    setPerfil(atualizado);
  }

  function navegar(evento: KeyboardEvent<HTMLButtonElement>, indice: number) {
    const destinos: Record<string, number> = {
      ArrowRight: (indice + 1) % ABAS.length,
      ArrowLeft: (indice + ABAS.length - 1) % ABAS.length,
      Home: 0,
      End: ABAS.length - 1,
    };
    const destino = destinos[evento.key];
    if (typeof destino !== 'number') return;
    evento.preventDefault();
    setAtual(destino);
    evento.currentTarget.parentElement?.querySelectorAll('button')[destino]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label="Área da conta" className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[var(--line)] bg-[var(--ink)] p-3 sm:grid-cols-[1fr_1fr_1fr_1.35fr] sm:gap-2">
        {ABAS.map(({ id, nome }, indice) => (
          <button
            key={id}
            id={`perfil-aba-${id}`}
            type="button"
            role="tab"
            aria-controls={`perfil-painel-${id}`}
            aria-selected={atual === indice}
            tabIndex={atual === indice ? 0 : -1}
            className={styles.aba}
            onClick={() => setAtual(indice)}
            onKeyDown={(evento) => navegar(evento, indice)}
          >
            {nome}
          </button>
        ))}
      </div>

      {ABAS.map(({ id }, indice) => (
        <section
          key={id}
          id={`perfil-painel-${id}`}
          role="tabpanel"
          aria-labelledby={`perfil-aba-${id}`}
          hidden={atual !== indice}
          tabIndex={0}
          className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5"
        >
          {id === 'dados' && <FormularioPerfil usuario={usuario} perfil={perfil} salvar={salvar} />}
          {atual === indice && id === 'conquistas' && <Conquistas email={usuario.email} />}
          {atual === indice && id === 'configuracoes' && <Configuracoes perfil={perfil} salvar={salvar} />}
          {atual === indice && id === 'historico' && <HistoricoEnvios email={usuario.email} />}
        </section>
      ))}
    </>
  );
}
