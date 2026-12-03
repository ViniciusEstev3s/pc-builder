'use client';
import { useState, type FormEvent } from 'react';
import type { UsuarioGoogle } from '@/lib/auth';
import { formatarTelefone, type DadosPerfil } from '@/lib/perfil';
import styles from './perfil.module.css';

export default function FormularioPerfil({ usuario, perfil, salvar }: {
  usuario: UsuarioGoogle;
  perfil: DadosPerfil;
  salvar: (alteracoes: Partial<DadosPerfil>) => Promise<void> | void;
}) {
  const [campos, setCampos] = useState({ nome: perfil.nome, sobrenome: perfil.sobrenome, telefone: perfil.telefone });
  const [editarTelefone, setEditarTelefone] = useState(false);
  const [erroTelefone, setErroTelefone] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState<'salvo' | 'erro' | null>(null);
  const mascarado = perfil.ocultarTelefone && Boolean(perfil.telefone) && !editarTelefone;

  function editar(campo: keyof typeof campos, valor: string) {
    setCampos((atual) => ({ ...atual, [campo]: valor }));
    setFeedback(null);
    if (campo === 'telefone') setErroTelefone(false);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setFeedback(null);
    const telefone = formatarTelefone(campos.telefone);
    if (telefone === null) {
      setErroTelefone(true);
      evento.currentTarget.querySelector<HTMLInputElement>('#perfil-telefone')?.focus();
      return;
    }

    const dados = {
      nome: campos.nome.trim(),
      sobrenome: campos.sobrenome.trim(),
      telefone,
    };

    setSalvando(true);
    try {
      await salvar(dados);
      setCampos({ nome: dados.nome, sobrenome: dados.sobrenome, telefone });
      setEditarTelefone(false);
      setFeedback('salvo');
    } catch {
      setFeedback('erro');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="grid gap-4 text-sm" onSubmit={enviar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="font-semibold">
          Nome
          <input className={styles.campo} name="given-name" autoComplete="given-name" maxLength={100} value={campos.nome} onChange={(e) => editar('nome', e.target.value)} />
        </label>
        <label className="font-semibold">
          Sobrenome
          <input className={styles.campo} name="family-name" autoComplete="family-name" maxLength={100} value={campos.sobrenome} onChange={(e) => editar('sobrenome', e.target.value)} />
        </label>
      </div>
      <div>
        <label htmlFor="perfil-email" className="font-semibold">E-mail</label>
        <input id="perfil-email" className={styles.campo} type="email" value={usuario.email} readOnly aria-describedby="perfil-origem-email" />
        <p id="perfil-origem-email" className="mt-1 text-[var(--muted)]">
          {usuario.demo ? 'E-mail da sessão de demonstração.' : 'E-mail vinculado à sua conta Google.'}
        </p>
      </div>
      <div>
        <label htmlFor="perfil-telefone" className="font-semibold">Número de telefone <span className="font-normal text-[var(--muted)]">(opcional)</span></label>
        <div className="flex flex-wrap items-end gap-2">
          <input
            id="perfil-telefone"
            className={`${styles.campo} min-w-0 flex-1`}
            type="tel"
            autoComplete={mascarado ? 'off' : 'tel'}
            maxLength={32}
            placeholder="(11) 91234-5678"
            value={mascarado ? '•••• ••••' : campos.telefone}
            readOnly={mascarado}
            aria-invalid={erroTelefone || undefined}
            aria-describedby={erroTelefone ? 'perfil-telefone-erro' : undefined}
            onChange={(e) => editar('telefone', e.target.value)}
          />
          {mascarado && (
            <button type="button" className="btn btn-secundario btn-pequeno" onClick={() => {
              setEditarTelefone(true);
              document.getElementById('perfil-telefone')?.focus();
            }}>Editar telefone</button>
          )}
        </div>
        {erroTelefone && <p id="perfil-telefone-erro" role="alert" className="mt-2 text-red-700">Informe um telefone com DDD ou use + e o código do país.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={salvando} className="btn btn-primario btn-pequeno">
          {salvando ? 'Salvando…' : 'Salvar alterações'}
        </button>
        {feedback === 'salvo' && <p role="status" className="font-semibold text-emerald-800">Alterações salvas.</p>}
        {feedback === 'erro' && <p role="alert" className="font-semibold text-red-700">Não foi possível salvar no servidor.</p>}
      </div>
      <p className="text-xs text-[var(--muted)]">
        {usuario.demo
          ? 'Modo demonstração: alterações ficam apenas na memória desta sessão.'
          : 'Seus dados são salvos no PostgreSQL e o telefone é criptografado com AES-256-GCM.'}
      </p>
    </form>
  );
}
