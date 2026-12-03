'use client';
import { useState } from 'react';
import { sairUsuario } from '@/lib/auth';
import type { DadosPerfil } from '@/lib/perfil';
import { definirPreferencia, usePreferencia } from '@/lib/preferencias';

export default function Configuracoes({ perfil, salvar }: { perfil: DadosPerfil; salvar: (alteracoes: Partial<DadosPerfil>) => Promise<void> | void }) {
  const som = usePreferencia('som');
  const reduzirAnimacoes = usePreferencia('reduzirAnimacoes');
  const avisosProgresso = usePreferencia('avisosProgresso');
  const [erro, setErro] = useState(false);

  async function aplicar(alterar: () => Promise<void> | void) {
    try {
      await alterar();
      setErro(false);
    } catch {
      setErro(true);
    }
  }

  function exportar() {
    const dados = { som, reduzirAnimacoes, avisosProgresso, ocultarTelefone: perfil.ocultarTelefone };
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'konoha-preferencias.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid gap-5 text-sm">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-bold">Interface e experiência</legend>
        <Opcao rotulo="Áudio dos jogos" marcada={som} alterar={(valor) => aplicar(() => definirPreferencia('som', valor))} />
        <Opcao rotulo="Reduzir animações" marcada={reduzirAnimacoes} alterar={(valor) => aplicar(() => definirPreferencia('reduzirAnimacoes', valor))} />
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-bold">Notificações</legend>
        <Opcao rotulo="Avisos de conquistas e progresso" marcada={avisosProgresso} alterar={(valor) => aplicar(() => definirPreferencia('avisosProgresso', valor))} />
      </fieldset>
      <fieldset className="grid gap-3">
        <legend className="mb-2 font-bold">Privacidade e conta</legend>
        <Opcao rotulo="Ocultar telefone na aba Perfil" marcada={perfil.ocultarTelefone} alterar={(valor) => aplicar(() => salvar({ ocultarTelefone: valor }))} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={exportar}>Exportar preferências</button>
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={sairUsuario}>Sair da conta</button>
        </div>
      </fieldset>
      {erro && <p role="alert" className="text-red-700">Não foi possível salvar a preferência neste navegador.</p>}
    </div>
  );
}

function Opcao({ rotulo, marcada, alterar }: { rotulo: string; marcada: boolean; alterar: (valor: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--line)] px-3 py-2.5 font-semibold">
      {rotulo}
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--violet)]" checked={marcada} onChange={(e) => alterar(e.target.checked)} />
    </label>
  );
}
