'use client';
import { conquistasCircuito } from '@/lib/circuitos/challenges';
import { MISSOES_ESTRADA } from '@/lib/konoha/estradaDados';
import { FASES_MAPA_QUIZ } from '@/lib/konoha/quiz';
import { calcularNivelEProgressoXP, DADOS_PATENTES, NIVEIS_NINJA, useProgressoQuiz } from '@/lib/konoha/quizProgresso';
import styles from './perfil.module.css';

type Trofeu = { id: string; nome: string; descricao: string; criterio: string; idFase?: string };

const TROFEUS: { jogo: string; itens: Trofeu[] }[] = [
  {
    jogo: 'Operação Gabinete',
    itens: [
      { id: 'tecnico_iniciante', nome: 'Técnico Iniciante', descricao: 'Restaure a alimentação do gabinete.', criterio: 'Conclua a fase 1.' },
      { id: 'detetive', nome: 'Detetive do Hardware', descricao: 'Resolva um chamado por conta própria.', criterio: 'Conclua uma fase sem usar dicas.' },
      { id: 'mestre_memoria', nome: 'Mestre da Memória', descricao: 'Solucione o problema de memória em Dual Channel.', criterio: 'Conclua a fase 2 escolhendo o slot certo de primeira.' },
      { id: 'refrigeracao', nome: 'Especialista em Refrigeração', descricao: 'Corrija o superaquecimento do processador.', criterio: 'Conclua a fase 3 aplicando a pasta térmica certa de primeira.' },
      { id: 'guardiao_gpu', nome: 'Guardião da GPU', descricao: 'Corrija a alimentação da placa de vídeo.', criterio: 'Conclua a fase 4.' },
      { id: 'armazenamento', nome: 'Especialista em Armazenamento', descricao: 'Resolva a falha de conexão do SSD.', criterio: 'Conclua a fase 5.' },
      { id: 'mestre_oficina', nome: 'Mestre da Oficina', descricao: 'Entregue um serviço com precisão e agilidade.', criterio: 'Conclua uma fase sem erros, sem dicas e dentro do tempo-alvo.' },
      { id: 'mestre_konoha', nome: 'Mestre da Konoha Hardware', descricao: 'Complete a campanha de manutenção.', criterio: 'Conclua as cinco fases de Operação Gabinete.' },
    ],
  },
  {
    jogo: 'Estrada de Dados',
    itens: MISSOES_ESTRADA.map((missao) => ({
      id: missao.conquistaId,
      nome: missao.conquistaNome,
      descricao: missao.titulo,
      criterio: 'Atinja a meta de transporte dentro do tempo da missão.',
    })),
  },
  {
    jogo: 'Batalha de Computadores',
    itens: [{
      id: 'batalha_estrategista',
      nome: 'Estrategista de Arena',
      descricao: 'Demonstre que entendeu o resultado de um duelo de hardware.',
      criterio: 'Acerte a pergunta bônus de um duelo.',
    }],
  },
  {
    jogo: 'Mini-game Circuit',
    itens: conquistasCircuito.map((medalha) => ({
      ...medalha,
      criterio: `Valide todas as combinações da missão ${medalha.titulo}.`,
    })),
  },
];

export default function Conquistas({ email }: { email: string }) {
  const progresso = useProgressoQuiz(email);
  const nivel = calcularNivelEProgressoXP(progresso.totalXp);
  const modulosConcluidos = FASES_MAPA_QUIZ.filter(({ id }) => Boolean(progresso.temas[id])).length;
  const percentual = Math.round(modulosConcluidos / FASES_MAPA_QUIZ.length * 100);
  const patenteSeguinte = NIVEIS_NINJA[nivel.nivel];
  const desbloqueado = ({ id, idFase }: Trofeu) => Boolean(progresso.conquistasJogo[id] || (idFase && progresso.conquistasJogo[idFase]));
  const totalTrofeus = TROFEUS.reduce((soma, { itens }) => soma + itens.filter(desbloqueado).length, 0);

  return (
    <div className="grid gap-6 text-sm">
      <section aria-labelledby="perfil-titulo-aprendizado">
        <h2 id="perfil-titulo-aprendizado" className="text-base font-bold">Progresso de aprendizado</h2>
        <p className="my-2 text-[var(--fg2)]">{modulosConcluidos} de {FASES_MAPA_QUIZ.length} módulos do Quiz Ninja concluídos · {percentual}%</p>
        <progress className={styles.progresso} max={FASES_MAPA_QUIZ.length} value={modulosConcluidos} aria-label="Módulos do Quiz Ninja concluídos" />
        <div className="my-3 rounded-lg border border-[var(--line)] bg-[var(--ink)] p-3">
          <p className="font-bold">Patente {nivel.dadosPatente.nome}</p>
          <p className="mt-1 text-[var(--fg2)]">
            {nivel.xpAtual.toLocaleString('pt-BR')} XP · {progresso.kcoins.toLocaleString('pt-BR')} K-Coins
          </p>
          {patenteSeguinte && <p className="mt-1 text-xs text-[var(--muted)]">Faltam {nivel.xpFaltaProximo.toLocaleString('pt-BR')} XP para {patenteSeguinte.nome}.</p>}
        </div>
        {modulosConcluidos === 0 && <p className="mb-2 text-[var(--muted)]">Conclua seu primeiro módulo no Quiz Ninja para ver sua insígnia aqui.</p>}
        <ul className="divide-y divide-[var(--line)]">
          {FASES_MAPA_QUIZ.map((fase) => {
            const tema = progresso.temas[fase.id];
            return (
              <li key={fase.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
                <span className="font-semibold">{fase.temaHardware}</span>
                <span className={tema ? 'text-emerald-800' : 'text-[var(--muted)]'}>
                  {tema ? `Concluído · ${DADOS_PATENTES[tema.melhorPatente]?.nome ?? 'Insígnia registrada'}` : 'Pendente'}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="perfil-titulo-trofeus">
        <h2 id="perfil-titulo-trofeus" className="text-base font-bold">Troféus dos minigames <span className="ml-1 text-sm font-normal text-[var(--muted)]">({totalTrofeus} desbloqueados)</span></h2>
        {totalTrofeus === 0 && <p className="mt-2 text-[var(--muted)]">Seus troféus aparecerão como desbloqueados quando você cumprir os desafios abaixo.</p>}
        {TROFEUS.map(({ jogo, itens }) => (
          <details key={jogo} className="mt-3 rounded-lg border border-[var(--line)] bg-[var(--ink)]">
            <summary className="cursor-pointer px-3 py-2.5 font-bold">{jogo} <span className="font-normal text-[var(--muted)]">({itens.filter(desbloqueado).length}/{itens.length})</span></summary>
            <ul className="grid gap-2 border-t border-[var(--line)] p-3">
              {itens.map((trofeu) => {
                const ganhou = desbloqueado(trofeu);
                return (
                  <li key={trofeu.id} className="rounded-lg border border-[var(--line)] bg-white p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                      <h3 className="font-bold">{trofeu.nome}</h3>
                      <span className={ganhou ? 'text-emerald-800' : 'text-[var(--muted)]'}>{ganhou ? 'Desbloqueado' : 'Bloqueado'}</span>
                    </div>
                    <p className="mt-1 text-[var(--fg2)]">{trofeu.descricao}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{trofeu.criterio}</p>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </section>
    </div>
  );
}
