'use client';
import dynamic from 'next/dynamic';
import { MotionConfig } from 'framer-motion';
import { useEffect } from 'react';
import { usePreferencia } from '@/lib/preferencias';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import HelpDock from '@/components/HelpDock';
import Avisos from '@/components/ui/Avisos';
import Confirmacao from '@/components/ui/Confirmacao';
import Inicio from '@/components/telas/Inicio';
import Montar from '@/components/telas/Montar';
import Equipe from '@/components/telas/Equipe';
import { ehTelaAprendizado, useEfeitosDaRota, useRota } from '@/lib/rotas';

function Carregando() {
  return (
    <div className="gutter tela" role="status">
      <p className="mx-auto max-w-[1180px] text-[0.95rem] text-[var(--muted)]">Carregando…</p>
    </div>
  );
}

// telas mais pesadas viram arquivos separados, baixados só quando a pessoa abre cada uma
const Aprendizado = dynamic(() => import('@/components/telas/Aprendizado'), { loading: Carregando });
const PcGamer = dynamic(() => import('@/components/telas/PcGamer'), { loading: Carregando });
const PcTrabalho = dynamic(() => import('@/components/telas/PcTrabalho'), { loading: Carregando });
const Prontos = dynamic(() => import('@/components/telas/Prontos'), { loading: Carregando });
const Duvidas = dynamic(() => import('@/components/telas/Duvidas'), { loading: Carregando });

const TELA = {
  inicio: Inicio,
  aprendizado: Aprendizado,
  aprender: Aprendizado,
  montar: Montar,
  gamer: PcGamer,
  trabalho: PcTrabalho,
  prontos: Prontos,
  quiz: Aprendizado,
  duvidas: Duvidas,
  equipe: Equipe,
  jogo: Aprendizado,
  'estrada-dados': Aprendizado,
  batalha: Aprendizado,
  circuitos: Aprendizado,
};

/**
 * Konoha Hardware: navegação dinâmica por #hash.
 * As telas de Aprendizado (#aprendizado, #aprender, #quiz, #jogo) compartilham a mesma instância
 * para preservar 100% do estado entre a Central e as três atividades.
 */
export default function Page() {
  const { tela } = useRota();
  const reduzirAnimacoes = usePreferencia('reduzirAnimacoes');
  useEffect(() => {
    document.documentElement.toggleAttribute('data-reduzir-animacoes', reduzirAnimacoes);
    return () => document.documentElement.removeAttribute('data-reduzir-animacoes');
  }, [reduzirAnimacoes]);
  useEfeitosDaRota();
  const Atual = TELA[tela];
  const chave = ehTelaAprendizado(tela) ? 'aprendizado' : tela;
  return (
    <MotionConfig reducedMotion={reduzirAnimacoes ? 'always' : 'never'}>
      <Nav />
      <main id="conteudo" className="relative" tabIndex={-1}>
        <Atual key={chave} />
      </main>
      <Footer />
      <HelpDock />
      <Avisos />
      <Confirmacao />
    </MotionConfig>
  );
}

// mini-game-circuit-integrated
