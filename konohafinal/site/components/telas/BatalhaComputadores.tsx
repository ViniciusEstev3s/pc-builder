'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUsuario } from '@/lib/auth';
import { avisar, avisarProgresso } from '@/lib/avisos';
import { usePreferencia } from '@/lib/preferencias';
import {
  alternarSomBatalha,
  tocarSomConfrontoCartoon,
  tocarSomEncaixePeca,
  tocarSomFecharGabinete,
  tocarSomResultadoBatalha,
} from '@/lib/konoha/batalhaAudio';
import {
  CATEGORIAS_BATALHA,
  CENARIOS_INFO,
  compararComputadores,
  DUELOS_PRONTOS,
  montarCombatenteDeIds,
  type CategoriaBatalha,
  type CenarioBatalha,
  type ConfigCombatente,
  type DesafioBatalha,
  type ResultadoBatalha,
} from '@/lib/konoha/batalhaComputadores';
import { CATALOGO_PECAS } from '@/lib/konoha/pecas';
import {
  registrarRecompensaJogo,
  tocarSomAcerto,
  tocarSomErro,
  tocarSomSubirNivel,
} from '@/lib/konoha/quizProgresso';

type ModoEscolha = 'prontos' | 'personalizado';
type FaseArena = 'escolha' | 'montando' | 'pronto' | 'batalhando' | 'resultado';

const PASSOS_MONTAGEM = [
  'Encaixando a placa-mãe...',
  'Instalando o processador (CPU)...',
  'Travando os pentes de memória RAM...',
  'Conectando a placa de vídeo (GPU)...',
  'Fixando o armazenamento...',
  'Fechando a tampa de vidro!',
];

const CHAVE_XP_BATALHA = 'konoha_batalha_xp_v1';

function lerDesafiosXpConcluidos(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAVE_XP_BATALHA);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return [];
}

function salvarDesafioXpConcluido(id: string): void {
  if (typeof window === 'undefined') return;
  const lista = lerDesafiosXpConcluidos();
  if (!lista.includes(id)) {
    lista.push(id);
    try {
      localStorage.setItem(CHAVE_XP_BATALHA, JSON.stringify(lista.slice(-40)));
    } catch {
      /* ignore */
    }
  }
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

/**
 * Ilustração SVG do gabinete do combatente com suporte a:
 * - Montagem passo a passo (passos 1..6)
 * - Estado normal / pronto
 * - Estado vencedor (RGB + coroa/troféu)
 * - Estado perdedor (tombado, vidro trincado, fumaça e BSOD)
 */
function IlustracaoGabinete({
  pc,
  lado,
  fase,
  passoMontagem,
  estadoFinal,
  modoLeve,
}: {
  pc: ConfigCombatente;
  lado: 'esquerda' | 'direita';
  fase: FaseArena;
  passoMontagem: number;
  estadoFinal: 'neutro' | 'vencedor' | 'perdedor' | 'empate';
  modoLeve: boolean;
}) {
  const mostraPlacaMae = fase !== 'montando' ? Boolean(pc.placamae) : passoMontagem >= 1 && Boolean(pc.placamae);
  const mostraCpu = fase !== 'montando' ? Boolean(pc.cpu) : passoMontagem >= 2 && Boolean(pc.cpu);
  const mostraRam = fase !== 'montando' ? Boolean(pc.ram) : passoMontagem >= 3 && Boolean(pc.ram);
  const mostraGpu =
    fase !== 'montando'
      ? Boolean(pc.gpu && pc.gpu.id !== 'gpu-integrada')
      : passoMontagem >= 4 && Boolean(pc.gpu && pc.gpu.id !== 'gpu-integrada');
  const mostraArm = fase !== 'montando' ? Boolean(pc.armazenamento) : passoMontagem >= 5 && Boolean(pc.armazenamento);
  const tampaFechada = fase !== 'montando' || passoMontagem >= 6;
  const dualChannel = Number(pc.ram?.modulos ?? 1) >= 2;

  const ehVencedor = fase === 'resultado' && estadoFinal === 'vencedor';
  const ehPerdedor = fase === 'resultado' && estadoFinal === 'perdedor';

  const rotacaoPerdedor =
    ehPerdedor ? (lado === 'esquerda' ? '-rotate-[11deg] translate-y-2' : 'rotate-[11deg] translate-y-2') : '';
  const deslocamentoBatalha =
    fase === 'batalhando'
      ? lado === 'esquerda'
        ? 'translate-x-8 sm:translate-x-16 scale-95 opacity-70'
        : '-translate-x-8 sm:-translate-x-16 scale-95 opacity-70'
      : '';

  return (
    <div
      className={`relative mx-auto flex w-full max-w-[230px] flex-col items-center transition-all duration-500 ${rotacaoPerdedor} ${deslocamentoBatalha}`}
    >
      {/* Coroa / Troféu do vencedor */}
      {ehVencedor && (
        <div
          className={`mb-1 flex items-center gap-1.5 rounded-full border border-[#ff6a13] bg-[#fff3eb] px-3 py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-[#b13a0a] shadow-sm ${
            modoLeve ? '' : 'animate-bounce'
          }`}
        >
          <span aria-hidden>👑</span>
          <span>Vencedor</span>
        </div>
      )}

      {/* Badge do perdedor */}
      {ehPerdedor && (
        <div className="mb-1 flex items-center gap-1.5 rounded-full border border-slate-400 bg-slate-100 px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-slate-700">
          <span aria-hidden>💥</span>
          <span>Nocauteado</span>
        </div>
      )}

      {/* Fumaça estilo anime Naruto saindo do PC perdedor */}
      {ehPerdedor && (
        <div className="pointer-events-none absolute -top-5 right-1 z-20 flex flex-col items-center" aria-hidden>
          <svg
            viewBox="0 0 48 36"
            className={`h-8 w-10 drop-shadow-sm ${modoLeve ? '' : 'batalha-fumaca-1'}`}
          >
            <g fill="#f8f6f2" stroke="#111111" strokeWidth="2.4" strokeLinejoin="round">
              <circle cx="15" cy="21" r="8" />
              <circle cx="25" cy="15" r="10" />
              <circle cx="34" cy="21" r="7.5" />
            </g>
            <path d="M21 17 C23 13, 28 13, 29 17 C30 20, 25 22, 23 19" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 40 32"
            className={`-mt-2 ml-5 h-6 w-8 opacity-85 ${modoLeve ? '' : 'batalha-fumaca-2'}`}
          >
            <g fill="#eef2f6" stroke="#111111" strokeWidth="2.2" strokeLinejoin="round">
              <circle cx="14" cy="18" r="7" />
              <circle cx="23" cy="14" r="8.5" />
              <circle cx="30" cy="19" r="6" />
            </g>
          </svg>
        </div>
      )}

      {/* SVG do Gabinete */}
      <div
        className={`relative w-full rounded-2xl p-2 transition-shadow duration-500 ${
          fase === 'batalhando' && !modoLeve ? 'batalha-pc-shake' : ''
        } ${
          ehVencedor
            ? 'shadow-[0_0_0_2px_#ff6a13,0_16px_36px_-10px_rgba(255,106,19,0.45)]'
            : ehPerdedor
              ? 'opacity-90 grayscale-[35%]'
              : ''
        }`}
      >
        <svg viewBox="0 0 220 240" className="h-auto w-full drop-shadow-sm" role="img" aria-label={`Gabinete do ${pc.nome}`}>
          <defs>
            <linearGradient id={`rgb-${lado}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff6a13" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id={`vidro-${lado}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#ff6a13" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          {/* Pés do gabinete */}
          <rect x="34" y="220" width="26" height="10" rx="3" fill="#1f1d1b" />
          <rect x="160" y="220" width="26" height="10" rx="3" fill="#1f1d1b" />

          {/* Chassi externo */}
          <rect
            x="22"
            y="14"
            width="176"
            height="208"
            rx="14"
            fill="#18181b"
            stroke={ehVencedor ? '#ff6a13' : ehPerdedor ? '#64748b' : '#27272a'}
            strokeWidth="3.5"
          />

          {/* Faixa frontal (RGB acesa quando vencedor ou pronto) */}
          <rect
            x="182"
            y="28"
            width="7"
            height="180"
            rx="3.5"
            fill={ehPerdedor ? '#475569' : ehVencedor ? `url(#rgb-${lado})` : '#ff6a13'}
            opacity={ehPerdedor ? 0.45 : ehVencedor ? 1 : 0.72}
          />

          {/* Interior do gabinete */}
          <rect x="34" y="28" width="140" height="180" rx="8" fill="#0f1014" stroke="#2e2e36" strokeWidth="1.5" />

          {/* Compartimento da Fonte (PSU shroud) */}
          <rect x="36" y="166" width="136" height="40" rx="4" fill="#1f2026" stroke="#32343d" strokeWidth="1" />
          <text x="104" y="190" textAnchor="middle" fill="#9ca3af" fontSize="9" fontFamily="monospace">
            {pc.fonte ? `${pc.fonte.potenciaWatts ?? 550}W PSU` : 'FONTE'}
          </text>

          {/* 1. PLACA-MÃE */}
          <g
            style={{
              opacity: mostraPlacaMae ? 1 : 0.12,
              transform: mostraPlacaMae ? 'scale(1)' : 'scale(0.92)',
              transformOrigin: '100px 95px',
              transition: 'all 260ms ease',
            }}
          >
            <rect x="44" y="38" width="108" height="118" rx="5" fill="#1c222d" stroke="#3f4756" strokeWidth="1.5" />
            {/* Trilhas estilizadas */}
            <path d="M52 50h22l8 8h28M52 142h44l10-10h34" stroke="#ff6a13" strokeOpacity="0.4" strokeWidth="1.2" fill="none" />
          </g>

          {/* 2. PROCESSADOR (CPU) */}
          <g
            style={{
              opacity: mostraCpu ? 1 : 0,
              transform: mostraCpu ? 'translateY(0)' : 'translateY(-10px)',
              transition: 'all 240ms ease',
            }}
          >
            <rect x="74" y="54" width="34" height="34" rx="4" fill="#27272a" stroke="#ff6a13" strokeWidth="1.8" />
            <rect x="81" y="61" width="20" height="20" rx="2" fill="#d4d4d8" />
            <text x="91" y="74" textAnchor="middle" fill="#111" fontSize="7" fontWeight="bold" fontFamily="monospace">
              CPU
            </text>
          </g>

          {/* 3. MEMÓRIA RAM (1 ou 2 pentes) */}
          <g
            style={{
              opacity: mostraRam ? 1 : 0,
              transform: mostraRam ? 'translateX(0)' : 'translateX(8px)',
              transition: 'all 240ms ease',
            }}
          >
            <rect x="118" y="50" width="7" height="44" rx="2" fill="#f97316" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.8" />
            {dualChannel && (
              <rect x="130" y="50" width="7" height="44" rx="2" fill="#ff6a13" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.8" />
            )}
          </g>

          {/* 4. PLACA DE VÍDEO (GPU) */}
          <g
            style={{
              opacity: mostraGpu ? 1 : 0,
              transform: mostraGpu ? 'translateX(0)' : 'translateX(-12px)',
              transition: 'all 260ms ease',
            }}
          >
            <rect x="46" y="106" width="114" height="28" rx="4" fill="#2b2d36" stroke="#ff6a13" strokeWidth="1.6" />
            <circle cx="72" cy="120" r="9" fill="#14151a" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="104" cy="120" r="9" fill="#14151a" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="136" cy="120" r="9" fill="#14151a" stroke="#64748b" strokeWidth="1.2" />
            <text x="104" y="102" textAnchor="middle" fill="#f8fafc" fontSize="7" fontFamily="monospace">
              GPU DEDICADA
            </text>
          </g>

          {/* 5. ARMAZENAMENTO */}
          <g
            style={{
              opacity: mostraArm ? 1 : 0,
              transform: mostraArm ? 'translateY(0)' : 'translateY(8px)',
              transition: 'all 240ms ease',
            }}
          >
            <rect x="52" y="140" width="52" height="11" rx="2" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="0.9" />
            <text x="78" y="148" textAnchor="middle" fill="#fff" fontSize="6.5" fontWeight="bold" fontFamily="monospace">
              {pc.armazenamento && /hdd/i.test(pc.armazenamento.nomeCurto) ? 'HDD' : 'SSD'}
            </text>
          </g>

          {/* 6. TAMPA DE VIDRO */}
          {tampaFechada && (
            <rect
              x="34"
              y="28"
              width="140"
              height="180"
              rx="8"
              fill={`url(#vidro-${lado})`}
              stroke={ehVencedor ? '#ff6a13' : '#ffffff'}
              strokeOpacity={ehVencedor ? 0.65 : 0.18}
              strokeWidth="1.5"
            />
          )}

          {/* Danos visuais + BSOD no perdedor */}
          {ehPerdedor && (
            <g>
              {/* Rachaduras no vidro */}
              <path
                d="M46 42 L78 78 L66 105 L96 136 M78 78 L112 64 M142 152 L114 128"
                stroke="#e2e8f0"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
                opacity="0.85"
              />
              {/* Mini Tela Azul da Morte (BSOD) */}
              <rect x="44" y="64" width="120" height="72" rx="6" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1.8" />
              <text x="54" y="88" fill="#ffffff" fontSize="16" fontWeight="bold" fontFamily="monospace">
                :(
              </text>
              <text x="54" y="106" fill="#dbeafe" fontSize="7.2" fontFamily="monospace">
                SYSTEM_DEFEATED
              </text>
              <text x="54" y="118" fill="#bfdbfe" fontSize="6.2" fontFamily="monospace">
                PRECISA DE UPGRADE
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Identificação do Combatente */}
      <div className="mt-2 text-center">
        <p className="display text-[0.95rem] font-[800] text-[var(--fg)]">{pc.nome}</p>
        <p className="mono mt-0.5 text-[0.72rem] text-[var(--muted)]">{pc.apelido}</p>
      </div>
    </div>
  );
}

/**
 * Animação Cartoon da Batalha (Fumaça estilo Naruto Jutsu + Kunai / Shuriken / peças voando + POW! POOF! CLACK! BZZT!)
 */
function NuvemBatalhaCartoon({ modoLeve }: { modoLeve: boolean }) {
  if (modoLeve) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-[#ff6a13] bg-[#fff5ee] px-8 py-6 text-center shadow-lg">
        <span className="display text-2xl font-black text-[#b13a0a]">⚔️ CONFRONTO EM ANDAMENTO!</span>
        <p className="mono mt-1.5 text-xs uppercase tracking-[0.18em] text-[var(--muted)]">
          Comparando CPU · RAM · GPU · SSD · Equilíbrio
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex h-[230px] w-[270px] items-center justify-center sm:h-[260px] sm:w-[330px]" aria-live="polite">
      {/* Onomatopeias animadas (estilo anime/jogos Naruto + cartoon) */}
      <span className="batalha-pop-1 display absolute -top-2 left-2 z-30 -rotate-12 rounded-xl border-2 border-[#111] bg-[#ff6a13] px-3 py-1 text-sm font-black text-white shadow-[3px_3px_0_#111]">
        POOF!
      </span>
      <span className="batalha-pop-2 display absolute right-0 top-3 z-30 rotate-12 rounded-xl border-2 border-[#111] bg-[#fbbf24] px-3 py-1 text-sm font-black text-[#111] shadow-[3px_3px_0_#111]">
        POW!
      </span>
      <span className="batalha-pop-3 display absolute bottom-2 left-3 z-30 rotate-6 rounded-xl border-2 border-[#111] bg-[#38bdf8] px-3 py-1 text-sm font-black text-[#111] shadow-[3px_3px_0_#111]">
        BZZT!
      </span>
      <span className="batalha-pop-4 display absolute bottom-3 right-3 z-30 -rotate-6 rounded-xl border-2 border-[#111] bg-white px-2.5 py-0.5 text-xs font-black text-[#b13a0a] shadow-[3px_3px_0_#111]">
        CLACK!
      </span>

      {/* Kunai ninja voando da nuvem */}
      <svg
        viewBox="0 0 64 24"
        className="batalha-kunai absolute right-2 top-8 z-30 h-6 w-14 drop-shadow"
        aria-hidden
      >
        {/* Argola da kunai */}
        <circle cx="8" cy="12" r="4.5" fill="none" stroke="#111111" strokeWidth="2.8" />
        {/* Cabo com faixa branca */}
        <rect x="13" y="9.5" width="14" height="5" rx="1.5" fill="#f8fafc" stroke="#111111" strokeWidth="2" />
        <path d="M17 9.5v5M21 9.5v5M25 9.5v5" stroke="#111111" strokeWidth="1.4" />
        {/* Lâmina metálica */}
        <polygon points="27,12 36,4 61,12 36,20" fill="#cbd5e1" stroke="#111111" strokeWidth="2.2" strokeLinejoin="round" />
        <line x1="36" y1="12" x2="58" y2="12" stroke="#475569" strokeWidth="1.4" />
      </svg>

      {/* Shuriken ninja girando */}
      <svg
        viewBox="0 0 40 40"
        className="batalha-shuriken absolute bottom-8 left-4 z-30 h-8 w-8 drop-shadow"
        aria-hidden
      >
        <path
          d="M20 2 L24 15 L38 20 L24 25 L20 38 L16 25 L2 20 L16 15 Z"
          fill="#94a3b8"
          stroke="#111111"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="20" r="3.8" fill="#ffffff" stroke="#111111" strokeWidth="2" />
      </svg>

      {/* Peças cômicas voando junto (parafuso, faísca de chakra, cabo) */}
      <span className="batalha-voar-1 absolute left-6 top-10 z-20 text-xl" aria-hidden>
        🔩
      </span>
      <span className="batalha-voar-2 absolute right-8 bottom-12 z-20 text-xl" aria-hidden>
        ⚡
      </span>
      <span className="batalha-voar-4 absolute left-10 bottom-14 z-20 text-lg" aria-hidden>
        🔌
      </span>

      {/* Nuvem de fumaça estilo Jutsu de Naruto (anime/jogos) */}
      <svg viewBox="0 0 260 220" className="batalha-nuvem-naruto h-52 w-60 drop-shadow-md sm:h-60 sm:w-72" aria-hidden>
        {/* Anel de impacto / dispersão externa */}
        <ellipse
          cx="130"
          cy="112"
          rx="108"
          ry="82"
          fill="none"
          stroke="#ff6a13"
          strokeWidth="3"
          strokeDasharray="14 10"
          opacity="0.55"
        />

        {/* Puffs menores soltando ao redor (clássico de substituição/invocação) */}
        <g fill="#ffffff" stroke="#111111" strokeWidth="3.2">
          <circle cx="38" cy="76" r="14" />
          <circle cx="222" cy="82" r="13" />
          <circle cx="48" cy="158" r="12" />
          <circle cx="212" cy="154" r="15" />
        </g>

        {/* Massa principal volumosa de fumaça branca/creme com contorno de mangá */}
        <g fill="#faf8f5" stroke="#111111" strokeWidth="4.2" strokeLinejoin="round">
          <circle cx="76" cy="112" r="42" />
          <circle cx="110" cy="70" r="44" />
          <circle cx="156" cy="74" r="42" />
          <circle cx="186" cy="114" r="40" />
          <circle cx="152" cy="148" r="42" />
          <circle cx="102" cy="146" r="40" />
          {/* Miolo liso para esconder junções internas */}
          <circle cx="130" cy="110" r="56" stroke="none" fill="#faf8f5" />
        </g>

        {/* Sombreamento suave interno de anime */}
        <path
          d="M66 138 C86 168, 166 172, 194 138 C172 156, 94 156, 66 138 Z"
          fill="#e2e8f0"
          opacity="0.7"
        />

        {/* Espirais características de fumaça do anime Naruto */}
        <path
          d="M84 108 C92 84, 134 80, 144 104 C152 124, 126 142, 108 130 C96 122, 102 104, 118 106"
          fill="none"
          stroke="#111111"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M150 94 C162 84, 180 92, 178 108 C176 120, 162 124, 156 116"
          fill="none"
          stroke="#ff6a13"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d="M72 122 C64 114, 68 100, 80 100"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Pente de RAM cômico saindo da nuvem */}
        <rect x="164" y="34" width="36" height="12" rx="2" transform="rotate(26 164 34)" fill="#ff6a13" stroke="#111" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

export default function BatalhaComputadores() {
  const usuario = useUsuario();

  // Preferências de acessibilidade e áudio
  const somAtivo = usePreferencia('som');
  const [modoLeve, setModoLeve] = useState<boolean>(false);

  // Estado da seleção
  const [modoEscolha, setModoEscolha] = useState<ModoEscolha>('prontos');
  const [desafioAtivoId, setDesafioAtivoId] = useState<string | null>(DUELOS_PRONTOS[0].id);
  const [cenario, setCenario] = useState<CenarioBatalha>('geral');

  const [pc1, setPc1] = useState<ConfigCombatente>(() =>
    montarCombatenteDeIds(DUELOS_PRONTOS[0].pc1.nome, DUELOS_PRONTOS[0].pc1.apelido, DUELOS_PRONTOS[0].pc1.pecasIds),
  );
  const [pc2, setPc2] = useState<ConfigCombatente>(() =>
    montarCombatenteDeIds(DUELOS_PRONTOS[0].pc2.nome, DUELOS_PRONTOS[0].pc2.apelido, DUELOS_PRONTOS[0].pc2.pecasIds),
  );

  // Estado da arena / animações
  const [fase, setFase] = useState<FaseArena>('escolha');
  const [passoMontagem, setPassoMontagem] = useState<number>(0);
  const [resultado, setResultado] = useState<ResultadoBatalha | null>(null);

  // Expansão individual de "Entenda por quê" (SEMPRE FECHADO POR PADRÃO!)
  const [roundsAbertos, setRoundsAbertos] = useState<Record<string, boolean>>({});

  // Mini-desafio de XP (anti-abuso)
  const [respostaBonus, setRespostaBonus] = useState<number | null>(null);
  const [xpJaGanhoNesteDuelo, setXpJaGanhoNesteDuelo] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const limparTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setModoLeve(true);
    }
    return () => limparTimers();
  }, [limparTimers]);

  const desafioAtual: DesafioBatalha | undefined = useMemo(
    () => DUELOS_PRONTOS.find((d) => d.id === desafioAtivoId),
    [desafioAtivoId],
  );

  // Recalcula automaticamente se o usuário trocar o cenário na tela de resultado
  useEffect(() => {
    if (fase === 'resultado') {
      setResultado(compararComputadores(pc1, pc2, cenario, desafioAtual?.perguntaBonus));
    }
  }, [cenario, fase, pc1, pc2, desafioAtual]);

  const iniciarMontagem = useCallback(
    (comb1: ConfigCombatente, comb2: ConfigCombatente, cenarioTarget: CenarioBatalha) => {
      limparTimers();
      setResultado(null);
      setRoundsAbertos({});
      setRespostaBonus(null);
      setCenario(cenarioTarget);
      setFase('montando');
      setPassoMontagem(0);

      window.setTimeout(() => {
        arenaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);

      if (modoLeve) {
        setPassoMontagem(6);
        setFase('pronto');
        return;
      }

      const intervalo = 360;
      for (let p = 1; p <= 6; p++) {
        const id = window.setTimeout(() => {
          setPassoMontagem(p);
          if (p < 6) {
            tocarSomEncaixePeca(p);
          } else {
            tocarSomFecharGabinete();
          }
        }, p * intervalo);
        timersRef.current.push(id);
      }

      const fimId = window.setTimeout(() => {
        setFase('pronto');
      }, 6 * intervalo + 220);
      timersRef.current.push(fimId);
    },
    [limparTimers, modoLeve],
  );

  const selecionarDesafioPronto = (desafio: DesafioBatalha) => {
    const c1 = montarCombatenteDeIds(desafio.pc1.nome, desafio.pc1.apelido, desafio.pc1.pecasIds);
    const c2 = montarCombatenteDeIds(desafio.pc2.nome, desafio.pc2.apelido, desafio.pc2.pecasIds);
    setDesafioAtivoId(desafio.id);
    setPc1(c1);
    setPc2(c2);
    iniciarMontagem(c1, c2, desafio.cenarioSugerido);
  };

  const pularParaPronto = () => {
    limparTimers();
    setPassoMontagem(6);
    setFase('pronto');
  };

  const dispararBatalha = () => {
    limparTimers();
    const res = compararComputadores(pc1, pc2, cenario, desafioAtual?.perguntaBonus);

    // Verifica se o usuário já coletou XP deste duelo específico
    const chaveDuelo = desafioAtivoId
      ? `desafio_${desafioAtivoId}`
      : `custom_${pc1.cpu?.id || '0'}_${pc1.gpu?.id || '0'}_${pc2.cpu?.id || '0'}_${pc2.gpu?.id || '0'}`;
    setXpJaGanhoNesteDuelo(lerDesafiosXpConcluidos().includes(chaveDuelo));

    setFase('batalhando');
    tocarSomConfrontoCartoon();

    const duracaoBatalha = modoLeve ? 750 : 2100;
    const id = window.setTimeout(() => {
      setResultado(res);
      setRoundsAbertos({});
      setRespostaBonus(null);
      setFase('resultado');
      tocarSomResultadoBatalha(res.vencedorGeral === 'pc1' || res.vencedorGeral === 'pc2');
    }, duracaoBatalha);
    timersRef.current.push(id);
  };

  const atualizarPecaCustom = (lado: 'pc1' | 'pc2', cat: CategoriaBatalha, pecaId: string) => {
    setDesafioAtivoId(null);
    const peca = pecaId ? CATALOGO_PECAS[cat].find((p) => p.id === pecaId) ?? null : null;
    if (lado === 'pc1') {
      setPc1((prev) => ({ ...prev, nome: 'PC 1 Personalizado', apelido: 'Sua montagem', [cat]: peca }));
    } else {
      setPc2((prev) => ({ ...prev, nome: 'PC 2 Personalizado', apelido: 'Desafiante', [cat]: peca }));
    }
  };

  const limparCombatentesCustom = () => {
    setDesafioAtivoId(null);
    setPc1({
      nome: 'PC 1 Personalizado',
      apelido: 'Seleção livre',
      cpu: null,
      placamae: null,
      ram: null,
      gpu: null,
      armazenamento: null,
      fonte: null,
    });
    setPc2({
      nome: 'PC 2 Personalizado',
      apelido: 'Seleção livre',
      cpu: null,
      placamae: null,
      ram: null,
      gpu: null,
      armazenamento: null,
      fonte: null,
    });
  };

  const trocarLados = () => {
    const temp = pc1;
    setPc1(pc2);
    setPc2(temp);
    if (fase === 'resultado') {
      iniciarMontagem(pc2, temp, cenario);
    }
  };

  const alternarRound = (id: string) => {
    setRoundsAbertos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const responderPerguntaBonus = (idx: number) => {
    if (!resultado || respostaBonus !== null) return;
    setRespostaBonus(idx);
    const acertou = idx === resultado.perguntaBonus.correta;

    if (!acertou) {
      tocarSomErro();
      return;
    }

    const chaveDuelo = desafioAtivoId
      ? `desafio_${desafioAtivoId}`
      : `custom_${pc1.cpu?.id || '0'}_${pc1.gpu?.id || '0'}_${pc2.cpu?.id || '0'}_${pc2.gpu?.id || '0'}`;

    if (xpJaGanhoNesteDuelo || lerDesafiosXpConcluidos().includes(chaveDuelo)) {
      tocarSomAcerto();
      avisar('Resposta correta! Você já coletou o bônus de XP deste duelo.', { tipo: 'info' });
      return;
    }

    salvarDesafioXpConcluido(chaveDuelo);
    setXpJaGanhoNesteDuelo(true);

    const rec = registrarRecompensaJogo(usuario?.email, {
      runId: `batalha_pc_${chaveDuelo}`,
      fase: 13,
      titulo: `Batalha de PCs: ${desafioAtual?.titulo || `${pc1.nome} vs ${pc2.nome}`}`,
      xp: 45,
      kcoins: 20,
      etapas: 1,
      erros: 0,
      conquistas: [{ id: 'batalha_estrategista', nome: 'Estrategista de Arena' }],
      dadosUsuario: usuario ? { nome: usuario.nome, foto: usuario.foto } : undefined,
    });

    if (rec.subiuDeNivel) {
      tocarSomSubirNivel();
      avisarProgresso(`🎉 +${rec.xpGanho} XP e +${rec.kcoinsGanhos} K-Coins! Você subiu de patente ninja!`);
    } else if (rec.xpGanho > 0) {
      tocarSomAcerto();
      avisarProgresso(`⚔️ Resposta certa! +${rec.xpGanho} XP e +${rec.kcoinsGanhos} K-Coins adicionados ao seu perfil.`);
    } else {
      tocarSomAcerto();
    }
  };

  const temPeloMenosUmaPecaCada =
    (['cpu', 'placamae', 'ram', 'gpu', 'armazenamento', 'fonte'] as CategoriaBatalha[]).some((c) => pc1[c] !== null) &&
    (['cpu', 'placamae', 'ram', 'gpu', 'armazenamento', 'fonte'] as CategoriaBatalha[]).some((c) => pc2[c] !== null);

  const estadoVisualPc1 =
    !resultado
      ? 'neutro'
      : resultado.vencedorGeral === 'pc1'
        ? 'vencedor'
        : resultado.vencedorGeral === 'pc2'
          ? 'perdedor'
          : 'empate';

  const estadoVisualPc2 =
    !resultado
      ? 'neutro'
      : resultado.vencedorGeral === 'pc2'
        ? 'vencedor'
        : resultado.vencedorGeral === 'pc1'
          ? 'perdedor'
          : 'empate';

  return (
    <div className="space-y-8 pb-12">
      {/* Estilos dedicados das animações cartoon + Naruto (leves, puramente CSS) */}
      <style>{`
        @keyframes batalhaNuvemNaruto {
          0% { transform: scale(0.9) rotate(-4deg); }
          25% { transform: scale(1.07) rotate(5deg); }
          50% { transform: scale(0.96) rotate(-5deg); }
          75% { transform: scale(1.08) rotate(4deg); }
          100% { transform: scale(0.9) rotate(-4deg); }
        }
        @keyframes batalhaPcShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg); }
          20% { transform: translate(-5px, -3px) rotate(-3.5deg); }
          40% { transform: translate(6px, 2px) rotate(3.5deg); }
          60% { transform: translate(-5px, 3px) rotate(-2.5deg); }
          80% { transform: translate(5px, -2px) rotate(2.5deg); }
        }
        @keyframes batalhaKunaiVoar {
          0% { transform: translate(-24px, 16px) rotate(-35deg) scale(0.75); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(38px, -34px) rotate(240deg) scale(1.1); opacity: 0; }
        }
        @keyframes batalhaShurikenVoar {
          0% { transform: translate(22px, -14px) rotate(0deg) scale(0.75); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(-34px, 28px) rotate(-360deg) scale(1.05); opacity: 0; }
        }
        @keyframes batalhaPop {
          0%, 100% { transform: scale(0.8) rotate(-8deg); opacity: 0.25; }
          45% { transform: scale(1.12) rotate(4deg); opacity: 1; }
        }
        @keyframes batalhaVoar {
          0% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
          30% { opacity: 1; }
          100% { transform: translate(22px, -32px) rotate(220deg); opacity: 0; }
        }
        @keyframes batalhaFumaca {
          0% { transform: translateY(4px) scale(0.78); opacity: 0.9; }
          100% { transform: translateY(-22px) scale(1.35); opacity: 0; }
        }
        .batalha-nuvem-naruto { animation: batalhaNuvemNaruto 0.72s ease-in-out infinite; }
        .batalha-pc-shake { animation: batalhaPcShake 0.26s ease-in-out infinite; }
        .batalha-kunai { animation: batalhaKunaiVoar 0.95s ease-out infinite; }
        .batalha-shuriken { animation: batalhaShurikenVoar 0.85s ease-out 0.22s infinite; }
        .batalha-pop-1 { animation: batalhaPop 0.65s ease-in-out infinite; }
        .batalha-pop-2 { animation: batalhaPop 0.65s ease-in-out 0.18s infinite; }
        .batalha-pop-3 { animation: batalhaPop 0.65s ease-in-out 0.34s infinite; }
        .batalha-pop-4 { animation: batalhaPop 0.65s ease-in-out 0.48s infinite; }
        .batalha-voar-1 { animation: batalhaVoar 0.9s ease-out infinite; }
        .batalha-voar-2 { animation: batalhaVoar 0.95s ease-out 0.2s infinite; }
        .batalha-voar-4 { animation: batalhaVoar 1.05s ease-out 0.12s infinite; }
        .batalha-fumaca-1 { animation: batalhaFumaca 1.6s ease-out infinite; }
        .batalha-fumaca-2 { animation: batalhaFumaca 1.6s ease-out 0.65s infinite; }
      `}</style>

      {/* CABEÇALHO DA ARENA (Identidade visual Konoha Hardware) */}
      <header className="relative overflow-hidden rounded-[26px] border border-[var(--line)] bg-[var(--ink)] p-6 sm:p-8">
        <div className="bg-pcb pointer-events-none absolute inset-0 opacity-55" aria-hidden />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="eyebrow">Arena Konoha · Mini-game Comparativo</span>
            <h1 className="titulo-tela mt-2">
              Batalha de <span className="text-gradient">Computadores</span>
            </h1>
            <p className="mt-2.5 text-[0.95rem] leading-relaxed text-[var(--fg2)]">
              Coloque dois PCs frente a frente, assista à montagem rápida, aperte <strong>Batalhar</strong> e descubra em segundos quem vence — e o porquê técnico por trás do resultado.
            </p>
          </div>

          {/* Controles rápidos: Áudio + Modo Leve */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={alternarSomBatalha}
              className="btn btn-secundario btn-pequeno"
              aria-pressed={somAtivo}
              title="Ativar ou desativar efeitos sonoros"
            >
              {somAtivo ? '🔊 Som ligado' : '🔇 Som desligado'}
            </button>
            <button
              type="button"
              onClick={() => setModoLeve((v) => !v)}
              className="btn btn-secundario btn-pequeno"
              aria-pressed={modoLeve}
              title="Reduz animações para dispositivos mais simples ou preferência por menos movimento"
            >
              {modoLeve ? '✨ Animação: Leve' : '⚡ Animação: Completa'}
            </button>
          </div>
        </div>
      </header>

      {/* ETAPA 1: ESCOLHA DOS COMBATENTES */}
      <section className="cartao p-5 sm:p-7" aria-labelledby="titulo-escolha-combatentes">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
          <div>
            <span className="eyebrow">Passo 1 · Escolha dos Combatentes</span>
            <h2 id="titulo-escolha-combatentes" className="mt-1 text-[1.2rem] font-extrabold text-[var(--fg)]">
              Selecione um duelo pronto ou monte sua própria disputa
            </h2>
          </div>

          <div className="segmentado !rounded-full" role="tablist" aria-label="Modo de seleção de batalha">
            <button
              type="button"
              role="tab"
              aria-selected={modoEscolha === 'prontos'}
              onClick={() => setModoEscolha('prontos')}
              className={modoEscolha === 'prontos' ? 'bg-[#111] text-white' : 'text-[var(--fg2)]'}
            >
              Duelos prontos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modoEscolha === 'personalizado'}
              onClick={() => setModoEscolha('personalizado')}
              className={modoEscolha === 'personalizado' ? 'bg-[#111] text-white' : 'text-[var(--fg2)]'}
            >
              Batalha personalizada
            </button>
          </div>
        </div>

        {/* MODO 1 — DUELOS PRONTOS */}
        {modoEscolha === 'prontos' ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DUELOS_PRONTOS.map((desafio) => {
              const ativo = desafioAtivoId === desafio.id;
              return (
                <button
                  key={desafio.id}
                  type="button"
                  onClick={() => selecionarDesafioPronto(desafio)}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    ativo
                      ? 'border-[#ff6a13] bg-[#fff7f2] shadow-[4px_4px_0_var(--violet)]'
                      : 'border-[var(--line)] bg-white hover:border-[#111] hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono rounded-full border border-[rgba(255,106,19,0.3)] bg-[rgba(255,106,19,0.1)] px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[var(--lilac)]">
                        {desafio.etiqueta}
                      </span>
                      <span className="mono text-[0.68rem] text-[var(--muted)]">
                        {ativo ? 'Selecionado ✓' : 'Clique p/ duelar →'}
                      </span>
                    </div>
                    <h3 className="display mt-3 text-[0.98rem] font-[800] text-[var(--fg)] group-hover:text-[var(--lilac)]">
                      {desafio.titulo}
                    </h3>
                    <p className="mt-1.5 text-[0.84rem] leading-snug text-[var(--fg2)]">{desafio.curiosidade}</p>
                  </div>

                  <div className="mono mt-3 flex items-center justify-between border-t border-[var(--line)] pt-2.5 text-[0.7rem] text-[var(--muted)]">
                    <span className="truncate">{desafio.pc1.nome}</span>
                    <span className="mx-1.5 font-extrabold text-[var(--lilac)]">VS</span>
                    <span className="truncate text-right">{desafio.pc2.nome}</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* MODO 2 — BATALHA PERSONALIZADA */
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--ink)] px-4 py-3 text-[0.84rem] text-[var(--fg2)]">
              <span>
                Escolha as peças que quiser comparar. Se deixar algum campo em branco, faremos uma <strong>análise parcial</strong> sem inventar dados.
              </span>
              <button type="button" onClick={limparCombatentesCustom} className="btn btn-secundario btn-pequeno">
                Limpar peças
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {(['pc1', 'pc2'] as const).map((ladoKey, idx) => {
                const atual = ladoKey === 'pc1' ? pc1 : pc2;
                return (
                  <div key={ladoKey} className="rounded-2xl border border-[var(--line)] bg-white p-4">
                    <div className="mb-3 flex items-center justify-between border-b border-[var(--line)] pb-2.5">
                      <h3 className="display text-[0.98rem] font-[800] text-[var(--fg)]">
                        {idx === 0 ? 'PC 1 · Combatente Esquerdo' : 'PC 2 · Combatente Direito'}
                      </h3>
                      <span className="mono rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[0.7rem] text-[var(--muted)]">
                        {CATEGORIAS_BATALHA.filter((c) => Boolean(atual[c.id])).length}/6 peças
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {CATEGORIAS_BATALHA.map((cat) => (
                        <label key={cat.id} className="block">
                          <span className="mono mb-1 block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                            {cat.rotulo}
                          </span>
                          <select
                            value={atual[cat.id]?.id ?? ''}
                            onChange={(e) => atualizarPecaCustom(ladoKey, cat.id, e.target.value)}
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--ink)] px-3 py-2 text-[0.82rem] text-[var(--fg)] focus:border-[#ff6a13] focus:outline-none"
                          >
                            <option value="">— Não incluir —</option>
                            {CATALOGO_PECAS[cat.id].map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nomeCurto} ({p.resumoSpecs})
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={!temPeloMenosUmaPecaCada}
                onClick={() => iniciarMontagem(pc1, pc2, cenario)}
                className="btn btn-primario disabled:cursor-not-allowed disabled:opacity-50"
              >
                Preparar PCs na Arena →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ETAPA 2, 3 e 4: ARENA VISUAL (MONTAGEM -> BOTÃO BATALHAR -> CONFRONTO -> RESULTADO VISUAL) */}
      <section
        ref={arenaRef}
        className="relative overflow-hidden rounded-[26px] border-[1.5px] border-[#111] bg-white p-5 shadow-[6px_6px_0_var(--violet)] sm:p-8"
        aria-label="Arena de Batalha de Computadores"
      >
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-45" aria-hidden />

        {/* Barra de Cenário + Status */}
        <div className="relative z-10 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mono mr-1 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              Cenário:
            </span>
            {CENARIOS_INFO.map((cen) => {
              const ativo = cenario === cen.id;
              return (
                <button
                  key={cen.id}
                  type="button"
                  onClick={() => setCenario(cen.id)}
                  className={`mono rounded-full border px-3 py-1 text-[0.72rem] font-bold transition-colors ${
                    ativo
                      ? 'border-[#111] bg-[#111] text-white'
                      : 'border-[var(--line)] bg-white text-[var(--fg2)] hover:border-[#111]'
                  }`}
                >
                  {cen.rotulo}
                </button>
              );
            })}
          </div>

          {fase === 'montando' && (
            <button type="button" onClick={pularParaPronto} className="btn btn-secundario btn-pequeno">
              Pular montagem →
            </button>
          )}
        </div>

        {/* Palco dos Combatentes */}
        <div className="relative z-10 grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          {/* PC 1 */}
          <div className="flex flex-col items-center">
            <IlustracaoGabinete
              pc={pc1}
              lado="esquerda"
              fase={fase}
              passoMontagem={passoMontagem}
              estadoFinal={estadoVisualPc1}
              modoLeve={modoLeve}
            />
            <div className="mt-3 w-full max-w-[270px] rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3 text-[0.76rem]">
              <p className="truncate text-[var(--fg)]">
                <strong>CPU:</strong> {pc1.cpu?.nomeCurto ?? '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>RAM:</strong> {pc1.ram ? `${pc1.ram.capacidadeGb}GB ${pc1.ram.tipoRam}` : '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>GPU:</strong> {pc1.gpu?.nomeCurto ?? '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>Armaz.:</strong> {pc1.armazenamento?.nomeCurto ?? '—'}
              </p>
            </div>
          </div>

          {/* CENTRO DA ARENA: Montagem / Botão BATALHAR / Nuvem Cartoon / Placar */}
          <div className="flex flex-col items-center justify-center py-2">
            {fase === 'batalhando' ? (
              <NuvemBatalhaCartoon modoLeve={modoLeve} />
            ) : fase === 'montando' ? (
              <div className="flex max-w-[230px] flex-col items-center rounded-2xl border border-[rgba(255,106,19,0.4)] bg-[#fff7f2] px-5 py-4 text-center">
                <span className="mono text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[var(--lilac)]">
                  Preparando · {Math.min(passoMontagem, 6)}/6
                </span>
                <p className="mt-1.5 text-[0.86rem] font-bold text-[var(--fg)]">
                  {PASSOS_MONTAGEM[Math.max(0, Math.min(passoMontagem - 1, 5))] || 'Iniciando bancada...'}
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ece8e3]">
                  <div
                    className="h-full rounded-full bg-[#ff6a13] transition-all duration-300"
                    style={{ width: `${(Math.min(passoMontagem, 6) / 6) * 100}%` }}
                  />
                </div>
              </div>
            ) : fase === 'resultado' && resultado ? (
              <div className="flex flex-col items-center text-center">
                <span className="display text-2xl font-black text-[var(--lilac)]">VS</span>
                <div className="mt-2 flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--ink)] px-4 py-2.5">
                  <div className="text-center">
                    <span className="mono block text-[0.64rem] uppercase text-[var(--muted)]">PC 1</span>
                    <strong className="tnum display text-xl font-black text-[var(--fg)]">{resultado.scorePc1}</strong>
                  </div>
                  <span className="mono text-xs text-[var(--muted)]">pts</span>
                  <div className="text-center">
                    <span className="mono block text-[0.64rem] uppercase text-[var(--muted)]">PC 2</span>
                    <strong className="tnum display text-xl font-black text-[var(--lilac)]">{resultado.scorePc2}</strong>
                  </div>
                </div>
                <span className="mono mt-1.5 text-[0.66rem] text-[var(--muted)]">Simulação educativa</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <span className="display text-2xl font-black text-[var(--fg)]">VS</span>
                <button
                  type="button"
                  disabled={!temPeloMenosUmaPecaCada}
                  onClick={dispararBatalha}
                  className="display inline-flex items-center gap-2 rounded-2xl border-2 border-[#111] bg-[#ff6a13] px-7 py-4 text-[1.05rem] font-[900] uppercase tracking-wider text-white shadow-[5px_5px_0_#111] transition-transform hover:-translate-y-0.5 hover:bg-[#ea580c] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span aria-hidden>⚔️</span>
                  <span>BATALHAR!</span>
                </button>
                <span className="mono text-[0.7rem] text-[var(--muted)]">
                  {fase === 'pronto' ? 'Gabinetes prontos!' : 'Clique para iniciar o confronto'}
                </span>
              </div>
            )}
          </div>

          {/* PC 2 */}
          <div className="flex flex-col items-center">
            <IlustracaoGabinete
              pc={pc2}
              lado="direita"
              fase={fase}
              passoMontagem={passoMontagem}
              estadoFinal={estadoVisualPc2}
              modoLeve={modoLeve}
            />
            <div className="mt-3 w-full max-w-[270px] rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3 text-[0.76rem]">
              <p className="truncate text-[var(--fg)]">
                <strong>CPU:</strong> {pc2.cpu?.nomeCurto ?? '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>RAM:</strong> {pc2.ram ? `${pc2.ram.capacidadeGb}GB ${pc2.ram.tipoRam}` : '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>GPU:</strong> {pc2.gpu?.nomeCurto ?? '—'}
              </p>
              <p className="truncate text-[var(--fg2)]">
                <strong>Armaz.:</strong> {pc2.armazenamento?.nomeCurto ?? '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ETAPA 5 & 6: RESULTADO TÉCNICO (LEITURA RÁPIDA) + "ENTENDA POR QUÊ" EXPANSÍVEL */}
      {fase === 'resultado' && resultado && (
        <section className="space-y-6" aria-labelledby="titulo-resultado-batalha">
          {/* Card Principal de Veredito */}
          <div className="cartao overflow-hidden border-[1.5px] border-[#111] bg-white p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <span className="eyebrow">
                  Veredito · Cenário {CENARIOS_INFO.find((c) => c.id === resultado.cenarioAtivo)?.rotulo}
                </span>
                <h2 id="titulo-resultado-batalha" className="display mt-1.5 text-[1.45rem] font-[900] text-[var(--fg)] sm:text-[1.75rem]">
                  {resultado.tituloVeredito}
                </h2>
                <p className="mt-2 text-[0.98rem] font-semibold text-[var(--fg)]">{resultado.motivoPrincipal}</p>
                <p className="mt-1 text-[0.9rem] text-[var(--fg2)]">{resultado.resumoCurto}</p>
              </div>

              {/* Resumo rápido de pontuação e custo estimado */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--line)] bg-[var(--ink)] p-3.5 text-center">
                <div className="px-2">
                  <span className="mono block text-[0.65rem] uppercase text-[var(--muted)]">{pc1.nome}</span>
                  <strong className="tnum display text-xl font-black text-[var(--fg)]">{resultado.scorePc1} pts</strong>
                  {resultado.precoPc1 > 0 && (
                    <span className="mono block text-[0.68rem] text-[var(--muted)]">~{formatarMoeda(resultado.precoPc1)}</span>
                  )}
                </div>
                <div className="border-l border-[var(--line)] px-2">
                  <span className="mono block text-[0.65rem] uppercase text-[var(--muted)]">{pc2.nome}</span>
                  <strong className="tnum display text-xl font-black text-[var(--lilac)]">{resultado.scorePc2} pts</strong>
                  {resultado.precoPc2 > 0 && (
                    <span className="mono block text-[0.68rem] text-[var(--muted)]">~{formatarMoeda(resultado.precoPc2)}</span>
                  )}
                </div>
              </div>
            </div>

            {resultado.analiseParcial && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[0.83rem] text-amber-900">
                <strong>Análise parcial:</strong> alguns componentes não foram selecionados nos dois PCs ({resultado.componentesFaltantes.join(', ')}). A comparação considera apenas os itens preenchidos.
              </div>
            )}

            {/* Desempenho por cenário (Jogos, Multitarefa, Estudos, Edição) */}
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {resultado.cenarios.map((cen) => {
                const vencTxt =
                  cen.vencedor === 'empate' ? 'Empate' : cen.vencedor === 'pc1' ? pc1.nome : pc2.nome;
                return (
                  <div
                    key={cen.cenario}
                    className="rounded-xl border border-[var(--line)] bg-[var(--ink)] px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                        {cen.rotulo}
                      </span>
                      <span className="tnum mono text-[0.72rem] font-bold text-[var(--fg)]">
                        {cen.scorePc1} × {cen.scorePc2}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[0.82rem] font-extrabold text-[var(--lilac)]">{vencTxt}</p>
                  </div>
                );
              })}
            </div>

            <p className="mono mt-3 text-[0.7rem] text-[var(--muted)]">
              * Pontuações de 0 a 100 são estimativas educativas baseadas nos atributos técnicos das peças do catálogo, e não medições laboratoriais de FPS.
            </p>
          </div>

          {/* ROUNDS DE COMPARAÇÃO (Leitura rápida + "Entenda por quê" fechado por padrão) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="eyebrow">Comparação Round a Round</span>
                <h3 className="mt-0.5 text-[1.15rem] font-extrabold text-[var(--fg)]">
                  Onde a batalha foi decidida
                </h3>
              </div>
              <span className="mono text-[0.72rem] text-[var(--muted)]">
                Clique em &ldquo;Entenda por quê&rdquo; para aprofundar
              </span>
            </div>

            <div className="grid gap-3.5">
              {resultado.rounds.map((round) => {
                const aberto = Boolean(roundsAbertos[round.id]);
                const badgeVencedor =
                  round.vencedor === 'incompleto'
                    ? 'Dados incompletos'
                    : round.vencedor === 'empate'
                      ? 'Empate técnico'
                      : round.vencedor === 'pc1'
                        ? `${pc1.nome} venceu`
                        : `${pc2.nome} venceu`;

                const total = Math.max(1, round.scorePc1 + round.scorePc2);
                const pctPc1 = round.vencedor === 'incompleto' ? 50 : Math.round((round.scorePc1 / total) * 100);

                return (
                  <article key={round.id} className="cartao overflow-hidden bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mono text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[var(--lilac)]">
                            Round {round.numero} · {round.titulo}
                          </span>
                          <span
                            className={`mono rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold ${
                              round.vencedor === 'incompleto'
                                ? 'bg-slate-100 text-slate-600'
                                : round.vencedor === 'empate'
                                  ? 'bg-[var(--ink)] text-[var(--fg2)]'
                                  : 'bg-[#fff3eb] text-[#b13a0a]'
                            }`}
                          >
                            {badgeVencedor}
                          </span>
                        </div>

                        {/* Resumo curto (1 frase direta) */}
                        <p className="mt-2 text-[0.92rem] font-medium text-[var(--fg)]">{round.resumoCurto}</p>

                        {/* Indicador visual simples da comparação */}
                        {round.vencedor !== 'incompleto' && (
                          <div className="mt-3 max-w-xl">
                            <div className="mono mb-1 flex justify-between text-[0.7rem] text-[var(--muted)]">
                              <span className="truncate pr-2">
                                PC 1: <strong className="text-[var(--fg)]">{round.specPc1}</strong>
                              </span>
                              <span className="truncate pl-2 text-right">
                                PC 2: <strong className="text-[var(--fg)]">{round.specPc2}</strong>
                              </span>
                            </div>
                            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#ece8e3]">
                              <div
                                className="h-full bg-[#111111] transition-all duration-500"
                                style={{ width: `${pctPc1}%` }}
                              />
                              <div
                                className="h-full bg-[#ff6a13] transition-all duration-500"
                                style={{ width: `${100 - pctPc1}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Botão expansível "Entenda por quê" */}
                      <button
                        type="button"
                        onClick={() => alternarRound(round.id)}
                        aria-expanded={aberto}
                        className="btn btn-secundario btn-pequeno shrink-0"
                      >
                        {aberto ? 'Fechar explicação ▲' : 'Entenda por quê ▾'}
                      </button>
                    </div>

                    {/* Área aprofundada (APENAS quando o usuário clicar) */}
                    {aberto && (
                      <div className="mt-4 grid gap-3 rounded-xl border border-[var(--line)] bg-[var(--ink)] p-4 text-[0.85rem] leading-relaxed text-[var(--fg2)] sm:grid-cols-2">
                        <div>
                          <p className="font-bold text-[var(--fg)]">O que é e para que serve</p>
                          <p className="mt-1">{round.detalhe.oQueE}</p>
                          <p className="mt-1">{round.detalhe.paraQueServe}</p>
                        </div>
                        <div className="space-y-1.5">
                          <p>
                            <strong className="text-[var(--fg)]">Por que influenciou:</strong> {round.detalhe.porQueInfluenciou}
                          </p>
                          <p>
                            <strong className="text-[var(--fg)]">Na prática:</strong> {round.detalhe.diferencaPratica}
                          </p>
                          <p>
                            <strong className="text-[var(--fg)]">Quando importa mais:</strong> {round.detalhe.quandoImporta}
                          </p>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          {/* MINI-DESAFIO DE XP INTEGRADO AO SISTEMA DO HARDWARE QUEST */}
          <div className="cartao border-[1.5px] border-[rgba(255,106,19,0.45)] bg-[#fffaf6] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow">Desafio Relâmpago · Ganhe +45 XP</span>
              {xpJaGanhoNesteDuelo && (
                <span className="mono rounded-full bg-[#ece8e3] px-2.5 py-0.5 text-[0.68rem] font-bold text-[var(--muted)]">
                  XP já coletado neste duelo ✓
                </span>
              )}
            </div>
            <h3 className="mt-1.5 text-[1rem] font-extrabold text-[var(--fg)]">{resultado.perguntaBonus.enunciado}</h3>
            <div className="mt-3 grid gap-2">
              {resultado.perguntaBonus.alternativas.map((alt, i) => {
                const escolhida = respostaBonus === i;
                const correta = i === resultado.perguntaBonus.correta;
                let estilo = 'border-[var(--line)] bg-white hover:border-[#111]';
                if (respostaBonus !== null) {
                  if (correta) estilo = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold';
                  else if (escolhida) estilo = 'border-rose-500 bg-rose-50 text-rose-950';
                  else estilo = 'border-[var(--line)] bg-white opacity-60';
                }
                return (
                  <button
                    key={alt}
                    type="button"
                    disabled={respostaBonus !== null}
                    onClick={() => responderPerguntaBonus(i)}
                    className={`rounded-xl border px-4 py-2.5 text-left text-[0.86rem] transition-colors ${estilo}`}
                  >
                    {alt}
                  </button>
                );
              })}
            </div>
            {respostaBonus !== null && (
              <p className="mt-3 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-[0.84rem] text-[var(--fg2)]">
                <strong>Explicação:</strong> {resultado.perguntaBonus.explicacao}
              </p>
            )}
          </div>

          {/* AÇÕES RÁPIDAS DE REJOGABILIDADE */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button type="button" onClick={dispararBatalha} className="btn btn-primario">
              ⚔️ Batalhar novamente
            </button>
            <button type="button" onClick={trocarLados} className="btn btn-secundario">
              ⇄ Trocar os computadores
            </button>
            <button
              type="button"
              onClick={() => {
                setModoEscolha('prontos');
                setFase('escolha');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="btn btn-secundario"
            >
              🎯 Escolher outro desafio
            </button>
            <button
              type="button"
              onClick={() => {
                setModoEscolha('personalizado');
                setFase('escolha');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="btn btn-escuro"
            >
              🛠️ Montar nova batalha
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
