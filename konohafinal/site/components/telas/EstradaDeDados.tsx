'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUsuario } from '@/lib/auth';
import { avisarProgresso } from '@/lib/avisos';
import {
  calcularMetricasBarramento,
  LISTA_TIPOS_PACOTES,
  MISSOES_ESTRADA,
  PASSOS_TUTORIAL_ESTRADA,
  TABELA_LARGURA_BARRAMENTO,
  TABELA_PISTAS_PCIE,
  TIPOS_PACOTES,
  type ConfigBarramentoModo,
  type MissaoEstrada,
  type TipoPacoteId,
} from '@/lib/konoha/estradaDados';
import {
  registrarRecompensaJogo,
  somHabilitado,
  tocarSomAcerto,
  tocarSomErro,
  tocarSomSubirNivel,
} from '@/lib/konoha/quizProgresso';

interface VeiculoPacote {
  id: number;
  tipo: TipoPacoteId;
  faixa: number;
  faixaVisualY: number; // Interpolado suavemente ao trocar de faixa
  x: number; // 0.0 (saída CPU) até 1.0 (entrada RAM)
  velocidadeAtual: number;
  tamanhoKB: number;
  emCongestionamento: boolean;
  destacadoT: number;
}

interface EfeitoParticula {
  id: number;
  x: number; // 0..1
  faixa: number;
  cor: string;
  texto: string;
  vida: number; // 1..0
}

interface RelatorioMissao {
  missao: MissaoEstrada;
  modo: ConfigBarramentoModo;
  vitoria: boolean;
  pacotesEntregues: number;
  metaPacotes: number;
  dadosTransportadosKB: number;
  metaDadosKB: number;
  porcentagemConcluida: number;
  tempoUtilizadoSeg: number;
  tempoLimiteSeg: number;
  taxaMediaMBs: number;
  taxaMediaFormatada: string;
  congestionamentos: number;
  tempoEmGargaloSeg: number;
  colisoes: number;
  eficienciaTransporte: number;
  pontuacao: number;
  xpGanho: number;
  kcoinsGanhos: number;
  explicacaoEducativa: string;
  analiseTecnica: string;
}

const CHAVE_SAVE_ESTRADA = 'konoha_estrada_dados_v1';

interface SaveEstrada {
  tutorialVisto: boolean;
  missoesConcluidas: Record<
    string,
    {
      melhorPontuacao: number;
      melhorEficiencia: number;
      concluida: boolean;
    }
  >;
}

function carregarSaveEstrada(): SaveEstrada {
  if (typeof window === 'undefined') {
    return { tutorialVisto: false, missoesConcluidas: {} };
  }
  try {
    const raw = localStorage.getItem(CHAVE_SAVE_ESTRADA);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        tutorialVisto: Boolean(parsed.tutorialVisto),
        missoesConcluidas: parsed.missoesConcluidas || {},
      };
    }
  } catch {
    /* ignore */
  }
  return { tutorialVisto: false, missoesConcluidas: {} };
}

function salvarSaveEstrada(save: SaveEstrada) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CHAVE_SAVE_ESTRADA, JSON.stringify(save));
  } catch {
    /* ignore */
  }
}

function formatarDadosKB(kb: number): string {
  if (kb >= 1024) {
    return `${(kb / 1024).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MB`;
  }
  return `${Math.round(kb).toLocaleString('pt-BR')} KB`;
}

function formatarTempo(seg: number): string {
  const s = Math.max(0, Math.ceil(seg));
  const min = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(min).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function EstradaDeDados() {
  const usuario = useUsuario();

  const [save, setSave] = useState<SaveEstrada>(() => ({
    tutorialVisto: false,
    missoesConcluidas: {},
  }));

  // Carrega progresso salvo no cliente e abre o tutorial antes da 1ª missão caso ainda não visto
  const [mostrarTutorial, setMostrarTutorial] = useState<boolean>(false);
  const [passoTutorial, setPassoTutorial] = useState<number>(0);

  useEffect(() => {
    const carregado = carregarSaveEstrada();
    setSave(carregado);
    if (!carregado.tutorialVisto) {
      setMostrarTutorial(true);
    }
  }, []);

  // Missão e Modo de Barramento ativos
  const [missaoIdx, setMissaoIdx] = useState<number>(0);
  const missaoAtual = MISSOES_ESTRADA[missaoIdx] || MISSOES_ESTRADA[0];

  const [modoId, setModoId] = useState<string>(missaoAtual.modoPadraoId);
  const modoAtual = useMemo(
    () =>
      missaoAtual.modosDisponiveis.find((m) => m.id === modoId) ||
      missaoAtual.modosDisponiveis[0],
    [missaoAtual, modoId]
  );

  // Estado da partida em tempo real
  const [rodando, setRodando] = useState<boolean>(false);
  const [pausado, setPausado] = useState<boolean>(false);
  const [clockAtual, setClockAtual] = useState<number>(modoAtual.clockPadrao);
  const [nivelFluxoCpu, setNivelFluxoCpu] = useState<1 | 2 | 3>(missaoAtual.fluxoCpuInicial);
  const [tempoRestante, setTempoRestante] = useState<number>(missaoAtual.tempoLimiteSeg);
  const [pacotesEntregues, setPacotesEntregues] = useState<number>(0);
  const [dadosTransferidosKB, setDadosTransferidosKB] = useState<number>(0);
  const [filaCpu, setFilaCpu] = useState<number>(3);
  const [congestionamentosCount, setCongestionamentosCount] = useState<number>(0);
  const [colisoesCount, setColisoesCount] = useState<number>(0);
  const [emGargaloAgora, setEmGargaloAgora] = useState<boolean>(false);
  const [fatorGargaloAtual, setFatorGargaloAtual] = useState<number>(0);
  const [mensagemStatus, setMensagemStatus] = useState<{
    tipo: 'info' | 'gargalo' | 'colisao' | 'sucesso';
    titulo: string;
    texto: string;
  }>({
    tipo: 'info',
    titulo: 'Pronto para Iniciar o Transporte',
    texto:
      'Pressione "Iniciar Transporte" para despachar os pacotes da CPU até a Memória RAM. Ajuste a frequência (Clock), controle o fluxo de entrada e clique nos veículos para mudar de faixa!',
  });

  const [relatorioFinal, setRelatorioFinal] = useState<RelatorioMissao | null>(null);
  const [abaDidatica, setAbaDidatica] = useState<'tabela-largura' | 'comparativo-pcie' | 'pacotes'>('tabela-largura');

  // Referências mutáveis para o motor de física em 60 FPS no Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const veiculosRef = useRef<VeiculoPacote[]>([]);
  const particulasRef = useRef<EfeitoParticula[]>([]);
  const proximoIdVeiculoRef = useRef<number>(1);
  const filaCpuRef = useRef<number>(3);
  const pacotesEntreguesRef = useRef<number>(0);
  const dadosTransferidosKBRef = useRef<number>(0);
  const tempoRestanteRef = useRef<number>(missaoAtual.tempoLimiteSeg);
  const tempoDecorridoRef = useRef<number>(0);
  const tempoEmGargaloRef = useRef<number>(0);
  const congestionamentosRef = useRef<number>(0);
  const colisoesRef = useRef<number>(0);
  const emGargaloAnteriorRef = useRef<boolean>(false);
  const spawnTimerRef = useRef<number>(0);
  const ondaDesafioTimerRef = useRef<number>(0);
  const somaTaxaMBsRef = useRef<number>(0);
  const amostrasTaxaRef = useRef<number>(0);
  const clockFaseRef = useRef<number>(0);

  // Refs sincronizadas com estados React para uso dentro do requestAnimationFrame
  const rodandoRef = useRef<boolean>(rodando);
  rodandoRef.current = rodando;
  const pausadoRef = useRef<boolean>(pausado);
  pausadoRef.current = pausado;
  const clockAtualRef = useRef<number>(clockAtual);
  clockAtualRef.current = clockAtual;
  const nivelFluxoRef = useRef<1 | 2 | 3>(nivelFluxoCpu);
  nivelFluxoRef.current = nivelFluxoCpu;
  const modoAtualRef = useRef<ConfigBarramentoModo>(modoAtual);
  modoAtualRef.current = modoAtual;
  const missaoAtualRef = useRef<MissaoEstrada>(missaoAtual);
  missaoAtualRef.current = missaoAtual;

  // Métricas calculadas em tempo real
  const metricasAtuais = useMemo(
    () => calcularMetricasBarramento(modoAtual, clockAtual, fatorGargaloAtual),
    [modoAtual, clockAtual, fatorGargaloAtual]
  );

  // Eficiência geral em tempo real (0 a 100%)
  const eficienciaAtual = useMemo(() => {
    const penalidadeGargalo = Math.min(45, congestionamentosCount * 6 + Math.round(fatorGargaloAtual * 25));
    const penalidadeColisao = Math.min(35, colisoesCount * 10);
    return Math.max(15, Math.min(100, 100 - penalidadeGargalo - penalidadeColisao));
  }, [congestionamentosCount, fatorGargaloAtual, colisoesCount]);

  // Popula veículos iniciais na rodovia para visualização imediata
  const criarVeiculosIniciais = useCallback((modo: ConfigBarramentoModo) => {
    const numFaixas = modo.faixasVisuais;
    const tipos: TipoPacoteId[] = ['binario', 'instrucao', 'memoria', 'audio', 'imagem', 'arquivo'];
    const iniciais: VeiculoPacote[] = [];
    const qtdInicial = Math.min(numFaixas * 2, 6);
    for (let i = 0; i < qtdInicial; i++) {
      const faixa = i % numFaixas;
      const tipo = tipos[i % tipos.length];
      const info = TIPOS_PACOTES[tipo];
      iniciais.push({
        id: proximoIdVeiculoRef.current++,
        tipo,
        faixa,
        faixaVisualY: faixa,
        x: 0.08 + ((i * 0.14) % 0.55),
        velocidadeAtual: 0.12 * modo.velocidadeBaseVisual * info.fatorVelocidade,
        tamanhoKB: info.tamanhoKB,
        emCongestionamento: false,
        destacadoT: 0,
      });
    }
    veiculosRef.current = iniciais;
    particulasRef.current = [];
  }, []);

  // Reseta a partida para a missão/modo selecionado
  const prepararMissao = useCallback(
    (
      novaMissao: MissaoEstrada,
      novoModo: ConfigBarramentoModo,
      iniciarAutomaticamente = false,
      preservarAjustesJogador = false
    ) => {
      setRodando(iniciarAutomaticamente);
      setPausado(false);
      setRelatorioFinal(null);
      if (!preservarAjustesJogador) {
        setClockAtual(novoModo.clockPadrao);
        setNivelFluxoCpu(novaMissao.fluxoCpuInicial);
      }
      setTempoRestante(novaMissao.tempoLimiteSeg);
      setPacotesEntregues(0);
      setDadosTransferidosKB(0);
      setFilaCpu(3);
      setCongestionamentosCount(0);
      setColisoesCount(0);
      setEmGargaloAgora(false);
      setFatorGargaloAtual(0);

      filaCpuRef.current = 3;
      pacotesEntreguesRef.current = 0;
      dadosTransferidosKBRef.current = 0;
      tempoRestanteRef.current = novaMissao.tempoLimiteSeg;
      tempoDecorridoRef.current = 0;
      tempoEmGargaloRef.current = 0;
      congestionamentosRef.current = 0;
      colisoesRef.current = 0;
      emGargaloAnteriorRef.current = false;
      spawnTimerRef.current = 0;
      ondaDesafioTimerRef.current = 0;
      somaTaxaMBsRef.current = 0;
      amostrasTaxaRef.current = 0;

      criarVeiculosIniciais(novoModo);

      setMensagemStatus({
        tipo: 'info',
        titulo: `${novaMissao.titulo} · ${novoModo.nomeCurto}`,
        texto: iniciarAutomaticamente
          ? 'Transporte iniciado! Monitore as faixas, ajuste a frequência (Clock) e evite que a fila na CPU forme gargalos.'
          : novaMissao.dicaEstrategica,
      });
    },
    [criarVeiculosIniciais]
  );

  // Inicializa veículos na primeira montagem
  useEffect(() => {
    criarVeiculosIniciais(modoAtual);
  }, [criarVeiculosIniciais, modoAtual]);

  // Selecionar outra missão
  const selecionarMissao = (idx: number) => {
    const m = MISSOES_ESTRADA[idx];
    if (!m) return;
    if (somHabilitado()) tocarSomAcerto();
    setMissaoIdx(idx);
    const padrao = m.modosDisponiveis.find((x) => x.id === m.modoPadraoId) || m.modosDisponiveis[0];
    setModoId(padrao.id);
    prepararMissao(m, padrao, false);
  };

  // Alternar largura / configuração de pistas dentro da missão
  const selecionarModoBarramento = (novoModoId: string) => {
    const novoModo = missaoAtual.modosDisponiveis.find((m) => m.id === novoModoId);
    if (!novoModo) return;
    if (somHabilitado()) tocarSomAcerto();
    setModoId(novoModo.id);
    setClockAtual(novoModo.clockPadrao);

    // Reacomoda veículos existentes nas faixas do novo modo sem perder o progresso da missão
    const maxFaixa = novoModo.faixasVisuais - 1;
    veiculosRef.current.forEach((v, idx) => {
      const novaFaixa = Math.min(maxFaixa, idx % novoModo.faixasVisuais);
      v.faixa = novaFaixa;
      v.faixaVisualY = novaFaixa;
    });

    setMensagemStatus({
      tipo: 'info',
      titulo: `Rodovia adaptada para ${novoModo.nomeCurto}`,
      texto: `${novoModo.notaTecnica} Observe como a mudança para ${novoModo.faixasVisuais} ${
        novoModo.arquitetura === 'serial-pcie' ? 'pista(s) serial(is)' : 'faixa(s) paralela(s)'
      } altera a capacidade de escoamento!`,
    });
  };

  // Finalizar missão e gerar relatório educativo + recompensas Konoha
  const finalizarMissao = useCallback(
    (vitoriaPorMeta: boolean) => {
      setRodando(false);
      setPausado(false);

      const missao = missaoAtualRef.current;
      const modo = modoAtualRef.current;
      const entregues = pacotesEntreguesRef.current;
      const dadosKB = dadosTransferidosKBRef.current;
      const pctDados = Math.min(100, Math.round((dadosKB / Math.max(1, missao.metaDadosKB)) * 100));
      const pctPacotes = Math.min(100, Math.round((entregues / Math.max(1, missao.metaPacotes)) * 100));
      const porcentagemConcluida = Math.max(pctDados, pctPacotes);
      const vitoria = vitoriaPorMeta || porcentagemConcluida >= 100;

      const tempoUsado = Math.max(1, Math.round(tempoDecorridoRef.current));
      const cong = congestionamentosRef.current;
      const col = colisoesRef.current;
      const tempoGargalo = Math.round(tempoEmGargaloRef.current);

      const metricasRef = calcularMetricasBarramento(modo, clockAtualRef.current, 0.15);
      const taxaMediaMBs =
        amostrasTaxaRef.current > 0
          ? Math.round(somaTaxaMBsRef.current / amostrasTaxaRef.current)
          : metricasRef.taxaEfetivaMBs;

      const taxaMediaFormatada =
        modo.unidadeTaxaReal === 'GB/s' && taxaMediaMBs >= 1000
          ? `${(taxaMediaMBs / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} GB/s`
          : `${taxaMediaMBs.toLocaleString('pt-BR')} MB/s`;

      const penalidadeEficiencia = Math.min(55, cong * 7 + col * 12 + Math.round((tempoGargalo / tempoUsado) * 35));
      const eficienciaTransporte = Math.max(
        20,
        Math.min(100, Math.round(porcentagemConcluida * 0.45 + (100 - penalidadeEficiencia) * 0.55))
      );

      const bonusTempo = vitoria ? Math.max(0, Math.round(tempoRestanteRef.current * 15)) : 0;
      const pontuacao = Math.max(
        100,
        Math.round(entregues * 45 + (dadosKB / 16) + eficienciaTransporte * 12 + bonusTempo - cong * 40 - col * 75)
      );

      // Explicação educativa personalizada conforme o resultado (exemplos exigidos na especificação)
      let explicacaoEducativa = '';
      if (vitoria && cong === 0 && col === 0) {
        explicacaoEducativa =
          'Excelente! Você utilizou corretamente a capacidade disponível e conseguiu transportar os dados com eficiência, equilibrando a frequência do clock e a ocupação das faixas sem provocar gargalos.';
      } else if (vitoria && (cong > 0 || col > 0)) {
        explicacaoEducativa = `Missão cumprida! Você transportou 100% dos dados dentro do tempo, mas enfrentou ${cong} congestionamento(s) e ${col} colisão(ões). Em barramentos reais, esses gargalos adicionam estados de espera (Wait States) e reduzem a eficiência líquida.`;
      } else {
        explicacaoEducativa = `Você conseguiu transportar ${porcentagemConcluida}% dos dados dentro do tempo disponível. Entretanto, a largura limitada do barramento ou a frequência insuficiente provocou congestionamentos (${cong} gargalo(s)) e reduziu a eficiência do transporte.`;
      }

      const analiseTecnica =
        modo.arquitetura === 'serial-pcie'
          ? `Neste cenário PCI Express (${modo.nomeCurto}), cada pista opera em comunicação serial ponto a ponto com codificação ${
              modo.codificacaoPcie || '128b/130b'
            }. Diferente dos barramentos paralelos antigos, aumentar de x1 para x4, x8 ou x16 multiplica o número de pistas seriais independentes sem sofrer desalinhamento de pulso (clock skew).`
          : `No barramento paralelo ${modo.nomeCurto}, as ${modo.faixasVisuais} faixa(s) transportam ${
              modo.larguraBitsParalelo
            } bits (${(modo.larguraBitsParalelo || 8) / 8} Byte(s)) por pulso de clock a ${clockAtualRef.current} ${
              modo.unidadeClock
            }. Quando pacotes grandes (Imagem/Arquivo) ocupam poucas faixas, a fila na CPU cresce e surge o gargalo de barramento.`;

      const fatorRecompensa = vitoria ? 1 : Math.max(0.35, porcentagemConcluida / 100);
      const xpBase = Math.round(missao.xpRecompensa * fatorRecompensa);
      const kcoinsBase = Math.round(missao.kcoinsRecompensa * fatorRecompensa);

      // Integra diretamente com o sistema de XP e K-Coins existente em quizProgresso.ts
      const runId = `estrada_${missao.id}_${Date.now()}`;
      const conquistasDesbloqueadas = vitoria
        ? [{ id: missao.conquistaId, nome: missao.conquistaNome }]
        : [];

      const resultadoXP = registrarRecompensaJogo(usuario?.email, {
        runId,
        fase: missao.numero,
        titulo: `Estrada de Dados · ${missao.titulo}`,
        xp: xpBase,
        kcoins: kcoinsBase,
        etapas: missao.metaPacotes,
        erros: col + cong,
        conquistas: conquistasDesbloqueadas,
        dadosUsuario: usuario ? { nome: usuario.nome, foto: usuario.foto } : undefined,
      });

      if (somHabilitado()) {
        if (resultadoXP.subiuDeNivel) tocarSomSubirNivel();
        else if (vitoria) tocarSomAcerto();
        else tocarSomErro();
      }

      if (resultadoXP.xpGanho > 0 || resultadoXP.kcoinsGanhos > 0) {
        const msgNivel = resultadoXP.subiuDeNivel ? ` · Subiu para o Nível ${resultadoXP.nivelAtual}!` : '';
        avisarProgresso(`+${resultadoXP.xpGanho} XP e +${resultadoXP.kcoinsGanhos} K-Coins conquistados na Estrada de Dados${msgNivel}`, 5500);
      }

      // Salva recorde local da missão
      setSave((anterior) => {
        const antMissao = anterior.missoesConcluidas[missao.id];
        const atualizado: SaveEstrada = {
          ...anterior,
          tutorialVisto: true,
          missoesConcluidas: {
            ...anterior.missoesConcluidas,
            [missao.id]: {
              melhorPontuacao: Math.max(pontuacao, antMissao?.melhorPontuacao || 0),
              melhorEficiencia: Math.max(eficienciaTransporte, antMissao?.melhorEficiencia || 0),
              concluida: Boolean(vitoria || antMissao?.concluida),
            },
          },
        };
        salvarSaveEstrada(atualizado);
        return atualizado;
      });

      setRelatorioFinal({
        missao,
        modo,
        vitoria,
        pacotesEntregues: entregues,
        metaPacotes: missao.metaPacotes,
        dadosTransportadosKB: dadosKB,
        metaDadosKB: missao.metaDadosKB,
        porcentagemConcluida,
        tempoUtilizadoSeg: tempoUsado,
        tempoLimiteSeg: missao.tempoLimiteSeg,
        taxaMediaMBs,
        taxaMediaFormatada,
        congestionamentos: cong,
        tempoEmGargaloSeg: tempoGargalo,
        colisoes: col,
        eficienciaTransporte,
        pontuacao,
        xpGanho: resultadoXP.xpGanho,
        kcoinsGanhos: resultadoXP.kcoinsGanhos,
        explicacaoEducativa,
        analiseTecnica,
      });
    },
    [usuario]
  );

  // Controles de Frequência (Clock)
  const alterarClock = useCallback((delta: number) => {
    const modo = modoAtualRef.current;
    setClockAtual((atual) => {
      const novo = Number(
        Math.max(modo.clockMin, Math.min(modo.clockMax, atual + delta)).toFixed(2)
      );
      if (somHabilitado()) tocarSomAcerto();

      if (novo > modo.clockIdealMax) {
        setMensagemStatus({
          tipo: 'gargalo',
          titulo: `Alerta de Overclock (${novo} ${modo.unidadeClock})`,
          texto:
            'Frequência acima da faixa nominal! Os veículos estão em velocidade extrema — cuidado para não despachar pacotes em faixas congestionadas e causar colisões de dados!',
        });
      } else {
        setMensagemStatus({
          tipo: 'info',
          titulo: `Frequência ajustada: ${novo} ${modo.unidadeClock}`,
          texto:
            delta > 0
              ? 'Clock elevado! Os pulsos do barramento aceleraram os veículos e aumentaram a taxa de transferência.'
              : 'Clock reduzido! Os veículos trafegam mais devagar, diminuindo a taxa de transferência, porém com maior margem de estabilidade.',
        });
      }
      return novo;
    });
  }, []);

  // Ação do jogador: Redistribuir / Organizar Fluxo nas Faixas
  const redistribuirFluxoFaixas = useCallback(() => {
    const modo = modoAtualRef.current;
    const numFaixas = modo.faixasVisuais;
    if (somHabilitado()) tocarSomAcerto();

    if (numFaixas <= 1) {
      setMensagemStatus({
        tipo: 'gargalo',
        titulo: 'Limitação Física de 1 Única Faixa (8 bits / x1)',
        texto:
          'Este barramento possui apenas 1 faixa! Não há outras faixas paralelas para desviar os veículos. Aumente a frequência (Clock) ou mude para um barramento com maior largura (mais faixas)!',
      });
      return;
    }

    // Ordena veículos por posição X e distribui uniformemente entre todas as faixas disponíveis
    const ordenados = [...veiculosRef.current].sort((a, b) => b.x - a.x);
    ordenados.forEach((v, idx) => {
      v.faixa = idx % numFaixas;
      v.emCongestionamento = false;
      v.destacadoT = 0.8;
    });

    setEmGargaloAgora(false);
    setFatorGargaloAtual(0);
    setMensagemStatus({
      tipo: 'sucesso',
      titulo: 'Fluxo Redistribuído com Sucesso!',
      texto: `Excelente decisão! Os pacotes de dados foram balanceados entre as ${numFaixas} faixas do barramento, eliminando filas e aproveitando toda a largura disponível.`,
    });
  }, []);

  // Ação do jogador: Despachar pacote manualmente da CPU para a rodovia
  const despacharPacoteManual = useCallback(() => {
    const modo = modoAtualRef.current;
    const numFaixas = modo.faixasVisuais;

    // Procura a faixa com maior espaço livre na saída da CPU (x < 0.24)
    let melhorFaixa = 0;
    let maiorDistancia = -1;

    for (let f = 0; f < numFaixas; f++) {
      const carrosNaFaixa = veiculosRef.current.filter((v) => v.faixa === f);
      const maisPertoEntrada = carrosNaFaixa.reduce((minX, v) => Math.min(minX, v.x), 1.0);
      if (maisPertoEntrada > maiorDistancia) {
        maiorDistancia = maisPertoEntrada;
        melhorFaixa = f;
      }
    }

    // Se todas as faixas estão ocupadas bem na saída da CPU (x < 0.13), forçar a entrada gera COLISÃO educativa!
    if (maiorDistancia < 0.13) {
      colisoesRef.current += 1;
      setColisoesCount(colisoesRef.current);
      if (somHabilitado()) tocarSomErro();

      particulasRef.current.push({
        id: Date.now() + Math.random(),
        x: 0.1,
        faixa: melhorFaixa,
        cor: '#ef4444',
        texto: '💥 COLISÃO DE PACOTES!',
        vida: 1.0,
      });

      setMensagemStatus({
        tipo: 'colisao',
        titulo: 'Colisão de Dados na Saída da CPU!',
        texto:
          'Você forçou a injeção de um pacote quando todas as faixas estavam ocupadas na entrada! Sem controle de fluxo (Handshaking / Wait State), pacotes colidem e precisam ser retransmitidos.',
      });
      return;
    }

    if (somHabilitado()) tocarSomAcerto();
    const tipos = LISTA_TIPOS_PACOTES;
    const escolhido = tipos[Math.floor(Math.random() * tipos.length)];

    veiculosRef.current.push({
      id: proximoIdVeiculoRef.current++,
      tipo: escolhido.id,
      faixa: melhorFaixa,
      faixaVisualY: melhorFaixa,
      x: 0.02,
      velocidadeAtual: 0.14 * modo.velocidadeBaseVisual * escolhido.fatorVelocidade,
      tamanhoKB: escolhido.tamanhoKB,
      emCongestionamento: false,
      destacadoT: 0.7,
    });

    if (filaCpuRef.current > 0) {
      filaCpuRef.current = Math.max(0, filaCpuRef.current - 1);
      setFilaCpu(filaCpuRef.current);
    }

    setMensagemStatus({
      tipo: 'sucesso',
      titulo: `Pacote [${escolhido.rotulo} · ${escolhido.tamanhoKB} KB] Despachado!`,
      texto: `Alocado na Faixa ${melhorFaixa + 1}. Continue monitorando o espaçamento e a frequência do clock!`,
    });
  }, []);

  // Clique direto em um veículo na rodovia para trocá-lo de faixa
  const aoClicarNoCanvas = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    // Geometria normalizada da rodovia (X entre 0.15 e 0.85; Y entre 0.18 e 0.86)
    if (clickX < 0.13 || clickX > 0.87 || clickY < 0.15 || clickY > 0.89) return;

    const xRodovia = (clickX - 0.15) / 0.7;
    const modo = modoAtualRef.current;
    const numFaixas = modo.faixasVisuais;
    const yRodovia = (clickY - 0.19) / 0.66;
    const faixaClicada = Math.max(0, Math.min(numFaixas - 1, Math.floor(yRodovia * numFaixas)));

    // Encontra veículo próximo ao ponto clicado
    let alvo: VeiculoPacote | null = null;
    let menorDist = 0.12;
    for (const v of veiculosRef.current) {
      const distFaixa = Math.abs(v.faixa - faixaClicada);
      const distX = Math.abs(v.x - xRodovia);
      if (distFaixa <= 1 && distX < menorDist) {
        menorDist = distX;
        alvo = v;
      }
    }

    if (!alvo) return;

    if (numFaixas <= 1) {
      if (somHabilitado()) tocarSomErro();
      setMensagemStatus({
        tipo: 'gargalo',
        titulo: 'Rodovia de Faixa Única (8 bits / x1)',
        texto: 'Não há faixa lateral para desviar este pacote! Em um barramento de 1 faixa, os pacotes precisam aguardar em fila indiana.',
      });
      return;
    }

    // Procura uma faixa livre para mover o veículo clicado
    let melhorFaixa = -1;
    for (let offset = 1; offset < numFaixas; offset++) {
      const candidata = (alvo.faixa + offset) % numFaixas;
      const bloqueada = veiculosRef.current.some(
        (outro) => outro.id !== alvo!.id && outro.faixa === candidata && Math.abs(outro.x - alvo!.x) < 0.12
      );
      if (!bloqueada) {
        melhorFaixa = candidata;
        break;
      }
    }

    if (melhorFaixa === -1) {
      // Usuário tentou forçar mudança de faixa sem espaço lateral -> colisão educativa!
      colisoesRef.current += 1;
      setColisoesCount(colisoesRef.current);
      if (somHabilitado()) tocarSomErro();
      particulasRef.current.push({
        id: Date.now() + Math.random(),
        x: alvo.x,
        faixa: alvo.faixa,
        cor: '#ef4444',
        texto: '💥 FAIXA LATERAL OCUPADA!',
        vida: 1.0,
      });
      setMensagemStatus({
        tipo: 'colisao',
        titulo: 'Conflito de Faixa (Colisão de Barramento)!',
        texto:
          'As faixas adjacentes estavam ocupadas nessa posição! Tentar transferir dois pacotes no mesmo canal simultaneamente causa colisão de sinal.',
      });
      return;
    }

    const faixaAntiga = alvo.faixa;
    alvo.faixa = melhorFaixa;
    alvo.emCongestionamento = false;
    alvo.destacadoT = 1.0;
    if (somHabilitado()) tocarSomAcerto();

    const infoPacote = TIPOS_PACOTES[alvo.tipo];
    setMensagemStatus({
      tipo: 'sucesso',
      titulo: `Desvio de Faixa: [${infoPacote.rotulo}] Faixa ${faixaAntiga + 1} → Faixa ${melhorFaixa + 1}`,
      texto: 'Boa manobra! Você desviou o pacote para uma via livre, destravando o fluxo do barramento.',
    });
  }, []);

  // Loop Principal de Simulação e Renderização (Canvas 2D)
  useEffect(() => {
    let animId = 0;
    let ultimoTempo = performance.now();
    let uiSyncTimer = 0;

    const loop = (agora: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoTempo) / 1000));
      ultimoTempo = agora;

      const modo = modoAtualRef.current;
      const missao = missaoAtualRef.current;
      const numFaixas = modo.faixasVisuais;
      const clock = clockAtualRef.current;
      const proporcaoClock = clock / Math.max(0.5, modo.clockPadrao);

      // Fase da animação do pulso de CLOCK
      clockFaseRef.current = (clockFaseRef.current + dt * (1.8 + proporcaoClock * 2.4)) % 1;

      // 1. ATUALIZAÇÃO DA FÍSICA QUANDO A PARTIDA ESTÁ RODANDO
      if (rodandoRef.current && !pausadoRef.current) {
        tempoDecorridoRef.current += dt;
        tempoRestanteRef.current = Math.max(0, tempoRestanteRef.current - dt);

        // Geração de novos pacotes na fila da CPU conforme nível de fluxo
        const intervaloGeracaoCpu =
          nivelFluxoRef.current === 3 ? 0.58 : nivelFluxoRef.current === 2 ? 0.92 : 1.38;
        spawnTimerRef.current += dt;
        ondaDesafioTimerRef.current += dt;

        if (spawnTimerRef.current >= intervaloGeracaoCpu) {
          spawnTimerRef.current = 0;
          filaCpuRef.current = Math.min(18, filaCpuRef.current + 1);
          // Em missões avançadas ou fluxo intenso, surgem rajadas (bursts) ocasionais
          if (nivelFluxoRef.current === 3 && Math.random() < 0.35) {
            filaCpuRef.current = Math.min(18, filaCpuRef.current + 1);
          }
        }

        // Tenta despachar veículos da fila da CPU para as faixas livres da rodovia
        if (filaCpuRef.current > 0) {
          // Ordem de tentativa de faixas para distribuir naturalmente
          const faixasCandidatas = Array.from({ length: numFaixas }, (_, i) => i).sort(
            () => Math.random() - 0.5
          );

          for (const f of faixasCandidatas) {
            if (filaCpuRef.current <= 0) break;
            const ocupadaNaEntrada = veiculosRef.current.some((v) => v.faixa === f && v.x < 0.16);
            if (!ocupadaNaEntrada) {
              const tipos = LISTA_TIPOS_PACOTES;
              const escolhido = tipos[Math.floor(Math.random() * tipos.length)];
              veiculosRef.current.push({
                id: proximoIdVeiculoRef.current++,
                tipo: escolhido.id,
                faixa: f,
                faixaVisualY: f,
                x: 0.01,
                velocidadeAtual: 0.14 * modo.velocidadeBaseVisual * proporcaoClock * escolhido.fatorVelocidade,
                tamanhoKB: escolhido.tamanhoKB,
                emCongestionamento: false,
                destacadoT: 0,
              });
              filaCpuRef.current -= 1;
            }
          }
        }

        // Atualiza posição dos veículos por faixa (respeitando distância segura para não atravessarem uns aos outros!)
        let carrosCongestionados = 0;
        const entreguesNesteFrame: VeiculoPacote[] = [];

        for (let f = 0; f < numFaixas; f++) {
          const daFaixa = veiculosRef.current
            .filter((v) => v.faixa === f)
            .sort((a, b) => b.x - a.x); // Do mais próximo da RAM (maior x) para o mais próximo da CPU

          for (let i = 0; i < daFaixa.length; i++) {
            const v = daFaixa[i];
            const info = TIPOS_PACOTES[v.tipo];
            const velAlvo =
              0.155 *
              modo.velocidadeBaseVisual *
              Math.pow(proporcaoClock, 0.85) *
              info.fatorVelocidade;

            let velPermitida = velAlvo;
            let bloqueadoPorFrente = false;

            if (i > 0) {
              const carroFrente = daFaixa[i - 1];
              const distanciaMinima = numFaixas >= 16 ? 0.13 : 0.155;
              const dist = carroFrente.x - v.x;
              if (dist < distanciaMinima) {
                velPermitida = Math.min(velAlvo, carroFrente.velocidadeAtual * 0.88);
                if (dist < distanciaMinima * 0.78) {
                  velPermitida = Math.max(0.015, carroFrente.velocidadeAtual * 0.45);
                }
                bloqueadoPorFrente = velPermitida < velAlvo * 0.72;
              }
            }

            v.velocidadeAtual = velPermitida;
            v.x += v.velocidadeAtual * dt;
            v.emCongestionamento = bloqueadoPorFrente;
            if (bloqueadoPorFrente) carrosCongestionados += 1;

            // Interpolação suave de troca de faixa (Y)
            v.faixaVisualY += (v.faixa - v.faixaVisualY) * Math.min(1, dt * 11);
            if (v.destacadoT > 0) v.destacadoT = Math.max(0, v.destacadoT - dt);

            if (v.x >= 1.0) {
              entreguesNesteFrame.push(v);
            }
          }
        }

        // Processa veículos que chegaram na Memória RAM
        if (entreguesNesteFrame.length > 0) {
          const idsEntregues = new Set(entreguesNesteFrame.map((v) => v.id));
          veiculosRef.current = veiculosRef.current.filter((v) => !idsEntregues.has(v.id));

          for (const entregue of entreguesNesteFrame) {
            pacotesEntreguesRef.current += 1;
            dadosTransferidosKBRef.current += entregue.tamanhoKB;
            const info = TIPOS_PACOTES[entregue.tipo];
            particulasRef.current.push({
              id: Date.now() + Math.random(),
              x: 0.96,
              faixa: entregue.faixa,
              cor: info.corPrimaria,
              texto: `+${entregue.tamanhoKB} KB`,
              vida: 0.85,
            });
          }
        }

        // Avalia congestionamento / gargalo (fila acumulada na CPU ou carros retidos nas faixas)
        const limiteFilaGargalo = numFaixas <= 2 ? 4 : numFaixas <= 4 ? 6 : 8;
        const gargaloAtivo =
          filaCpuRef.current >= limiteFilaGargalo ||
          carrosCongestionados >= Math.max(2, Math.ceil(numFaixas * 0.6));

        const fatorGargalo = Math.min(
          0.9,
          (filaCpuRef.current >= limiteFilaGargalo ? (filaCpuRef.current - limiteFilaGargalo + 2) * 0.12 : 0) +
            (carrosCongestionados / Math.max(1, veiculosRef.current.length)) * 0.45
        );

        if (gargaloAtivo) {
          tempoEmGargaloRef.current += dt;
          if (!emGargaloAnteriorRef.current) {
            congestionamentosRef.current += 1;
            setCongestionamentosCount(congestionamentosRef.current);
            setMensagemStatus({
              tipo: 'gargalo',
              titulo: 'Gargalo de Desempenho Detectado!',
              texto:
                'Seu barramento não está conseguindo transportar todos os dados com eficiência. Isso está causando um gargalo de desempenho. Aumente a frequência (Clock), redistribua as faixas ou ajuste o fluxo da CPU!',
            });
          }
        } else if (emGargaloAnteriorRef.current && !gargaloAtivo) {
          setMensagemStatus({
            tipo: 'sucesso',
            titulo: 'Gargalo Resolvido · Fluxo Normalizado!',
            texto:
              'Muito bem! O fluxo de veículos voltou a escoar com fluidez para a Memória RAM, recuperando a taxa de transferência.',
          });
        }
        emGargaloAnteriorRef.current = gargaloAtivo;

        // Acumula amostra de taxa de transferência para a média final
        const met = calcularMetricasBarramento(modo, clock, fatorGargalo);
        somaTaxaMBsRef.current += met.taxaEfetivaMBs;
        amostrasTaxaRef.current += 1;

        // Sincroniza estados visuais do React a ~10 Hz para máxima fluidez sem sobrecarregar re-renders
        uiSyncTimer += dt;
        if (uiSyncTimer >= 0.1) {
          uiSyncTimer = 0;
          setTempoRestante(tempoRestanteRef.current);
          setPacotesEntregues(pacotesEntreguesRef.current);
          setDadosTransferidosKB(dadosTransferidosKBRef.current);
          setFilaCpu(filaCpuRef.current);
          setEmGargaloAgora(gargaloAtivo);
          setFatorGargaloAtual(Number(fatorGargalo.toFixed(2)));
        }

        // Verifica condição de vitória (meta de pacotes ou dados atingida) ou fim do tempo
        if (
          pacotesEntreguesRef.current >= missao.metaPacotes ||
          dadosTransferidosKBRef.current >= missao.metaDadosKB
        ) {
          setTempoRestante(tempoRestanteRef.current);
          setPacotesEntregues(pacotesEntreguesRef.current);
          setDadosTransferidosKB(dadosTransferidosKBRef.current);
          finalizarMissao(true);
        } else if (tempoRestanteRef.current <= 0) {
          setTempoRestante(0);
          setPacotesEntregues(pacotesEntreguesRef.current);
          setDadosTransferidosKB(dadosTransferidosKBRef.current);
          finalizarMissao(false);
        }
      } else {
        // Quando em espera (antes de clicar em Iniciar), anima levemente os veículos de demonstração em loop suave
        for (const v of veiculosRef.current) {
          v.x += 0.045 * dt;
          if (v.x > 0.94) v.x = 0.04;
          v.faixaVisualY += (v.faixa - v.faixaVisualY) * Math.min(1, dt * 10);
        }
      }

      // Atualiza partículas flutuantes
      for (const p of particulasRef.current) {
        p.vida -= dt * 0.95;
      }
      particulasRef.current = particulasRef.current.filter((p) => p.vida > 0);

      // 2. RENDERIZAÇÃO DA RODOVIA NO CANVAS 2D
      const cv = canvasRef.current;
      if (cv) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const rect = cv.getBoundingClientRect();
        const W = Math.max(640, Math.round(rect.width));
        const H = Math.max(340, Math.round(rect.height));
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
          cv.width = Math.round(W * dpr);
          cv.height = Math.round(H * dpr);
        }

        const ctx = cv.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Fundo evolutivo conforme a tecnologia da missão (Retrô ISA / Moderno PCI / Cyber PCIe)
          const tema = missao.temaVisual;
          const bgGrad = ctx.createLinearGradient(0, 0, W, H);
          if (tema === 'retro') {
            bgGrad.addColorStop(0, '#061a12');
            bgGrad.addColorStop(0.5, '#092419');
            bgGrad.addColorStop(1, '#05150e');
          } else if (tema === 'moderno') {
            bgGrad.addColorStop(0, '#07162c');
            bgGrad.addColorStop(0.5, '#0b2140');
            bgGrad.addColorStop(1, '#061224');
          } else {
            bgGrad.addColorStop(0, '#070916');
            bgGrad.addColorStop(0.5, '#10142a');
            bgGrad.addColorStop(1, '#080b18');
          }
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, W, H);

          // Grade de trilhas PCB no cenário de fundo
          ctx.strokeStyle =
            tema === 'retro'
              ? 'rgba(34, 197, 94, 0.11)'
              : tema === 'moderno'
              ? 'rgba(56, 189, 248, 0.11)'
              : 'rgba(255, 106, 19, 0.12)';
          ctx.lineWidth = 1;
          const gridStep = 36;
          for (let gx = 0; gx < W; gx += gridStep) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, H);
            ctx.stroke();
          }
          for (let gy = 0; gy < H; gy += gridStep) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(W, gy);
            ctx.stroke();
          }

          // Coordenadas da Rodovia (Barramento) e dos Terminais CPU e RAM
          const roadX = Math.round(W * 0.15);
          const roadW = Math.round(W * 0.7);
          const roadRight = roadX + roadW;
          const roadY = Math.round(H * 0.19);
          const roadH = Math.round(H * 0.67);
          const roadBottom = roadY + roadH;
          const laneH = roadH / numFaixas;

          // PLACA SUPERIOR DA RODOVIA (Identificação da Largura / Pistas e Tecnologia)
          const signW = Math.min(roadW - 12, 620);
          const signH = 34;
          const signX = roadX + (roadW - signW) / 2;
          const signY = 10;

          ctx.fillStyle = tema === 'retro' ? '#064e3b' : tema === 'moderno' ? '#0c4a6e' : '#1e1b4b';
          ctx.strokeStyle = modo.arquitetura === 'serial-pcie' ? '#2dd4bf' : '#ff6a13';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(signX, signY, signW, signH, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`🛣️ ${modo.nomePlacaRodovia}`, signX + signW / 2, signY + signH / 2);

          // Corpo da Rodovia (Asfalto Digital / Barramento)
          const roadGrad = ctx.createLinearGradient(0, roadY, 0, roadBottom);
          roadGrad.addColorStop(0, '#0f172a');
          roadGrad.addColorStop(0.5, '#1e293b');
          roadGrad.addColorStop(1, '#0f172a');
          ctx.fillStyle = roadGrad;
          ctx.fillRect(roadX, roadY, roadW, roadH);

          // Bordas de acostamento da rodovia (piscam em âmbar/vermelho durante gargalo)
          const corBordaRodovia = emGargaloAnteriorRef.current
            ? '#f59e0b'
            : modo.arquitetura === 'serial-pcie'
            ? '#2dd4bf'
            : '#ff6a13';
          ctx.strokeStyle = corBordaRodovia;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(roadX, roadY);
          ctx.lineTo(roadRight, roadY);
          ctx.moveTo(roadX, roadBottom);
          ctx.lineTo(roadRight, roadBottom);
          ctx.stroke();

          // Desenha cada Faixa (Largura do Barramento / Pista Serial)
          const deslocamentoTraco = (clockFaseRef.current * 48) % 48;

          for (let f = 0; f < numFaixas; f++) {
            const fy = roadY + f * laneH;
            const fyCenter = fy + laneH / 2;

            // Fundo alternado sutil por faixa
            if (f % 2 === 1) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
              ctx.fillRect(roadX, fy, roadW, laneH);
            }

            // Linha divisória tracejada entre faixas
            if (f > 0) {
              ctx.save();
              ctx.strokeStyle =
                modo.arquitetura === 'serial-pcie'
                  ? 'rgba(45, 212, 191, 0.42)'
                  : 'rgba(248, 250, 252, 0.32)';
              ctx.lineWidth = numFaixas >= 16 ? 1 : 1.5;
              ctx.setLineDash([16, 14]);
              ctx.lineDashOffset = -deslocamentoTraco;
              ctx.beginPath();
              ctx.moveTo(roadX, fy);
              ctx.lineTo(roadRight, fy);
              ctx.stroke();
              ctx.restore();
            }

            // Numeração e identificação da faixa na pista
            const fontSizeFaixa = numFaixas >= 16 ? 8.5 : numFaixas >= 8 ? 10 : 11.5;
            ctx.font = `700 ${fontSizeFaixa}px "JetBrains Mono", monospace`;
            ctx.fillStyle =
              modo.arquitetura === 'serial-pcie'
                ? 'rgba(45, 212, 191, 0.65)'
                : 'rgba(253, 186, 116, 0.65)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const rotuloFaixa =
              modo.arquitetura === 'serial-pcie'
                ? numFaixas >= 16
                  ? `PISTA x${f + 1}`
                  : `PISTA SERIAL #${f + 1} (LANE x${f + 1})`
                : numFaixas >= 8
                ? `FAIXA ${f + 1} · 8 BITS`
                : `FAIXA ${f + 1} (CONJUNTO DE 8 BITS / 1 BYTE)`;
            ctx.fillText(rotuloFaixa, roadX + 12, fyCenter);

            // Setas luminosas de fluxo (>>>) animadas com o CLOCK
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            for (let sx = roadX + 180; sx < roadRight - 50; sx += 130) {
              const posSetaX = sx + ((clockFaseRef.current * 130) % 130) * 0.45;
              if (posSetaX < roadRight - 30) {
                ctx.fillText('›››', posSetaX, fyCenter);
              }
            }
          }

          // TERMINAL ESQUERDO: CPU (ORIGEM DOS DADOS)
          const cpuW = roadX - 12;
          const cpuX = 8;
          const cpuY = roadY - 6;
          const cpuH = roadH + 12;

          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#ff6a13';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(cpuX, cpuY, cpuW, cpuH, 12);
          ctx.fill();
          ctx.stroke();

          // Pinos dourados conectando a CPU à rodovia
          ctx.fillStyle = '#fbbf24';
          for (let f = 0; f < numFaixas; f++) {
            const py = roadY + f * laneH + laneH / 2;
            ctx.fillRect(cpuX + cpuW - 2, py - 3, 8, 6);
          }

          // Texto e fila dentro do chip da CPU
          ctx.fillStyle = '#ff6a13';
          ctx.font = '800 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('CPU', cpuX + cpuW / 2, cpuY + 24);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillText('ORIGEM DOS', cpuX + cpuW / 2, cpuY + 40);
          ctx.fillText('DADOS', cpuX + cpuW / 2, cpuY + 52);

          // Indicador visual do CLOCK pulsante na CPU
          const pulsoRaio = 11 + Math.sin(clockFaseRef.current * Math.PI * 2) * 3.5;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cpuX + cpuW / 2, cpuY + cpuH / 2 - 12, pulsoRaio, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 106, 19, 0.22)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#ff6a13';
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText('⎍ CLK', cpuX + cpuW / 2, cpuY + cpuH / 2 - 12);
          ctx.restore();

          // Contador de Fila na saída da CPU
          const filaAlerta = filaCpuRef.current >= 5;
          ctx.fillStyle = filaAlerta ? 'rgba(239, 68, 68, 0.25)' : 'rgba(30, 41, 59, 0.9)';
          ctx.strokeStyle = filaAlerta ? '#ef4444' : '#475569';
          ctx.lineWidth = 1.5;
          const boxFilaW = Math.max(48, cpuW - 14);
          ctx.beginPath();
          ctx.roundRect(cpuX + (cpuW - boxFilaW) / 2, cpuY + cpuH - 54, boxFilaW, 42, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = filaAlerta ? '#fca5a5' : '#94a3b8';
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.fillText('FILA CPU', cpuX + cpuW / 2, cpuY + cpuH - 41);
          ctx.fillStyle = filaAlerta ? '#ef4444' : '#ffffff';
          ctx.font = '800 13px "JetBrains Mono", monospace';
          ctx.fillText(`${filaCpuRef.current}`, cpuX + cpuW / 2, cpuY + cpuH - 24);

          // TERMINAL DIREITO: MEMÓRIA RAM (DESTINO DOS DADOS)
          const ramX = roadRight + 4;
          const ramW = W - ramX - 8;
          const ramY = roadY - 6;
          const ramH = roadH + 12;

          ctx.fillStyle = '#062019';
          ctx.strokeStyle = '#2dd4bf';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(ramX, ramY, ramW, ramH, 12);
          ctx.fill();
          ctx.stroke();

          // Contatos dourados da RAM recebendo as faixas
          ctx.fillStyle = '#fbbf24';
          for (let f = 0; f < numFaixas; f++) {
            const py = roadY + f * laneH + laneH / 2;
            ctx.fillRect(ramX - 6, py - 3, 8, 6);
          }

          ctx.fillStyle = '#2dd4bf';
          ctx.font = '800 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('RAM', ramX + ramW / 2, ramY + 24);

          ctx.fillStyle = '#a7f3d0';
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillText('DESTINO DOS', ramX + ramW / 2, ramY + 40);
          ctx.fillText('DADOS', ramX + ramW / 2, ramY + 52);

          // Bancos de chips de memória desenhados dentro do módulo RAM
          const chipsCount = 4;
          for (let c = 0; c < chipsCount; c++) {
            const cy = ramY + 68 + c * ((ramH - 125) / chipsCount);
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
            ctx.lineWidth = 1;
            ctx.fillRect(ramX + 12, cy, Math.max(24, ramW - 24), 18);
            ctx.strokeRect(ramX + 12, cy, Math.max(24, ramW - 24), 18);
          }

          ctx.fillStyle = '#ffffff';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.fillText(
            `${pacotesEntreguesRef.current}/${missao.metaPacotes}`,
            ramX + ramW / 2,
            ramY + ramH - 28
          );
          ctx.fillStyle = '#6ee7b7';
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.fillText('RECEBIDOS', ramX + ramW / 2, ramY + ramH - 14);

          // 3. DESENHO DOS VEÍCULOS (CARROS = PACOTES DE DADOS)
          const carW = numFaixas >= 16 ? 50 : numFaixas >= 8 ? 60 : 72;
          const carH = Math.min(laneH * 0.74, numFaixas >= 16 ? 13 : numFaixas >= 8 ? 22 : 34);

          for (const v of veiculosRef.current) {
            const info = TIPOS_PACOTES[v.tipo];
            const vx = roadX + v.x * (roadW - carW);
            const vy = roadY + v.faixaVisualY * laneH + (laneH - carH) / 2;

            ctx.save();

            // Rastro de alta velocidade proporcional ao clock
            if (proporcaoClock > 1.05 && !v.emCongestionamento) {
              const trailGrad = ctx.createLinearGradient(vx - 26, vy, vx, vy);
              trailGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              trailGrad.addColorStop(1, info.corPrimaria + '66');
              ctx.fillStyle = trailGrad;
              ctx.fillRect(vx - 24, vy + 3, 24, carH - 6);
            }

            // Sombra e chassi do veículo
            ctx.fillStyle = '#090d16';
            ctx.beginPath();
            ctx.roundRect(vx - 1, vy + 2, carW + 2, carH, 6);
            ctx.fill();

            // Carroceria colorida pelo tipo de pacote de dados
            ctx.fillStyle = v.emCongestionamento ? '#7f1d1d' : info.corSecundaria;
            ctx.strokeStyle =
              v.destacadoT > 0 ? '#ffffff' : v.emCongestionamento ? '#ef4444' : info.corPrimaria;
            ctx.lineWidth = v.destacadoT > 0 ? 2.5 : 1.6;
            ctx.beginPath();
            ctx.roundRect(vx, vy, carW, carH, 6);
            ctx.fill();
            ctx.stroke();

            // Para-brisa tecnológico (cabine frontal à direita, rumo à RAM)
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.beginPath();
            ctx.roundRect(vx + carW - 15, vy + 2.5, 10, Math.max(4, carH - 5), 3);
            ctx.fill();

            // Faróis dianteiros (brancos/ciano)
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(vx + carW - 2, vy + 2, 2.5, 3.5);
            ctx.fillRect(vx + carW - 2, vy + carH - 5.5, 2.5, 3.5);

            // Luzes de freio traseiras acesas quando em congestionamento (gargalo)
            if (v.emCongestionamento) {
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(vx - 2, vy + 2, 3, carH - 4);
            }

            // Rótulo do pacote de dados no teto do veículo (0 e 1, Imagem, Áudio, Arquivo, Instrução, Memória)
            ctx.fillStyle = '#ffffff';
            const fontCar = numFaixas >= 16 ? 8 : numFaixas >= 8 ? 9.5 : 10.5;
            ctx.font = `800 ${fontCar}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const textoCarro =
              numFaixas >= 16
                ? info.badgeTexto
                : `${info.icone} ${info.rotulo.toUpperCase()}`;
            ctx.fillText(textoCarro, vx + (carW - 10) / 2, vy + carH / 2);

            ctx.restore();
          }

          // 4. PARTÍCULAS E ALERTAS VISUAIS NA RODOVIA
          for (const p of particulasRef.current) {
            const px = roadX + p.x * roadW;
            const py = roadY + p.faixa * laneH + laneH / 2 - (1 - p.vida) * 22;
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, p.vida));
            ctx.fillStyle = p.cor;
            ctx.font = '800 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(p.texto, px, py);
            ctx.restore();
          }

          // Alerta visual de Congestionamento (Gargalo) na entrada da rodovia
          if (emGargaloAnteriorRef.current) {
            ctx.save();
            ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
            ctx.strokeStyle = '#fca5a5';
            ctx.lineWidth = 1.5;
            const bw = 270;
            const bh = 26;
            const bx = roadX + 14;
            const by = roadBottom - bh - 8;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 10.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚠️ GARGALO ATIVO: FILA NA ENTRADA DA CPU', bx + 10, by + bh / 2);
            ctx.restore();
          }

          // Legenda inferior da rodovia
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            '💡 Dica interativa: Clique diretamente em qualquer veículo na rodovia para desviá-lo para uma faixa livre!',
            W / 2,
            H - 12
          );

          ctx.restore();
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [finalizarMissao]);

  // Fechar tutorial e marcar como visto
  const concluirTutorial = () => {
    if (somHabilitado()) tocarSomAcerto();
    setMostrarTutorial(false);
    setSave((ant) => {
      const novo = { ...ant, tutorialVisto: true };
      salvarSaveEstrada(novo);
      return novo;
    });
  };

  const passoTutorialAtual = PASSOS_TUTORIAL_ESTRADA[passoTutorial] || PASSOS_TUTORIAL_ESTRADA[0];
  const progressoDadosPct = Math.min(
    100,
    Math.max(
      Math.round((dadosTransferidosKB / Math.max(1, missaoAtual.metaDadosKB)) * 100),
      Math.round((pacotesEntregues / Math.max(1, missaoAtual.metaPacotes)) * 100)
    )
  );

  return (
    <div className="space-y-6">
      {/* BARRA DE SELEÇÃO DE MISSÕES PROGRESSIVAS (SEÇÃO 7) */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--ink)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <span className="eyebrow">Progressão Tecnológica · 4 Missões</span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--fg)]">
              Escolha a Missão e a Arquitetura do Barramento
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPassoTutorial(0);
                setMostrarTutorial(true);
              }}
              className="btn btn-secundario btn-pequeno"
            >
              📘 Tutorial Educativo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MISSOES_ESTRADA.map((m, idx) => {
            const selecionada = idx === missaoIdx;
            const statusSalvo = save.missoesConcluidas[m.id];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selecionarMissao(idx)}
                className={`text-left rounded-xl border p-3.5 transition-all ${
                  selecionada
                    ? 'border-[#111] bg-white shadow-[4px_4px_0_var(--violet)]'
                    : 'border-[var(--line)] bg-white/75 hover:border-[#111] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
                    {m.codigo}
                  </span>
                  {statusSalvo?.concluida ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.66rem] font-bold text-emerald-800">
                      ✓ Concluída
                    </span>
                  ) : (
                    <span className="mono text-[0.66rem] text-[var(--muted)]">+{m.xpRecompensa} XP</span>
                  )}
                </div>
                <strong className="mt-1 block text-[0.95rem] font-extrabold text-[var(--fg)]">
                  {m.titulo}
                </strong>
                <span className="mt-0.5 block text-xs text-[var(--fg2)] line-clamp-2">
                  {m.subtitulo}
                </span>
              </button>
            );
          })}
        </div>

        {/* Seletor de Largura do Barramento / Configuração de Pistas (8/16/32/64 bits ou PCIe x1/x4/x8/x16) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white p-3.5">
          <div>
            <span className="mono text-[0.7rem] font-bold uppercase tracking-wider text-[var(--lilac)] block">
              {modoAtual.arquitetura === 'serial-pcie'
                ? 'Configuração de Pistas Seriais (PCI Express Lanes):'
                : 'Largura do Barramento Paralelo (Faixas da Rodovia):'}
            </span>
            <p className="text-xs text-[var(--fg2)] mt-0.5">{modoAtual.notaTecnica}</p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Configuração do Barramento">
            {missaoAtual.modosDisponiveis.map((mod) => {
              const ativo = mod.id === modoAtual.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => selecionarModoBarramento(mod.id)}
                  aria-pressed={ativo}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                    ativo
                      ? 'border-[#111] bg-[var(--violet)] text-[#111] shadow-[2px_2px_0_#111]'
                      : 'border-[var(--line)] bg-[var(--ink)] text-[var(--fg2)] hover:border-[#111]'
                  }`}
                >
                  {mod.nomeCurto}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* PAINEL DE DESEMPENHO E INDICADORES EM TEMPO REAL (SEÇÃO 9) */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5"
        aria-label="Painel de Desempenho em Tempo Real"
      >
        <div className="cartao p-3 border-[1.5px] border-[#111]">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            1. Largura / Pistas
          </span>
          <strong className="mono text-sm font-extrabold text-[var(--fg)] mt-0.5 block">
            {modoAtual.larguraBitsOuPistas}
          </strong>
          <span className="text-[0.68rem] text-[var(--lilac)] font-semibold">
            {modoAtual.faixasVisuais} {modoAtual.faixasVisuais === 1 ? 'faixa ativa' : 'faixas ativas'}
          </span>
        </div>

        <div className="cartao p-3 border-[1.5px] border-[#111]">
          <div className="flex items-center justify-between">
            <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)]">
              2. Frequência (Clock)
            </span>
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--violet)] animate-ping"
              title="Indicador de CLOCK pulsante"
            />
          </div>
          <strong className="mono text-sm font-extrabold text-[var(--lilac)] mt-0.5 block">
            {clockAtual} {modoAtual.unidadeClock}
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">Pulso CLOCK ativo</span>
        </div>

        <div className="cartao p-3">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            3. Veículos Entregues
          </span>
          <strong className="mono text-sm font-extrabold text-[var(--fg)] mt-0.5 block">
            {pacotesEntregues} / {missaoAtual.metaPacotes}
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">Fila CPU: {filaCpu} pacotes</span>
        </div>

        <div className="cartao p-3">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            4. Dados Transferidos
          </span>
          <strong className="mono text-sm font-extrabold text-[var(--fg)] mt-0.5 block">
            {formatarDadosKB(dadosTransferidosKB)}
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">
            Meta: {formatarDadosKB(missaoAtual.metaDadosKB)} ({progressoDadosPct}%)
          </span>
        </div>

        <div className="cartao p-3 border-[1.5px] border-[#111]">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            5. Taxa Transferência
          </span>
          <strong className="mono text-sm font-extrabold text-emerald-700 mt-0.5 block">
            {metricasAtuais.taxaFormatada}
          </strong>
          <span className="text-[0.66rem] text-[var(--muted)] block truncate">
            {metricasAtuais.gtFormatado
              ? `Bruta: ${metricasAtuais.gtFormatado}`
              : `Teórica: ${metricasAtuais.taxaTeoricaMBs} MB/s (Simulado)`}
          </span>
        </div>

        <div className="cartao p-3">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            6. Tempo Restante
          </span>
          <strong
            className={`mono text-sm font-extrabold mt-0.5 block ${
              tempoRestante <= 15 && rodando ? 'text-red-600 animate-pulse' : 'text-[var(--fg)]'
            }`}
          >
            ⏱ {formatarTempo(tempoRestante)}
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">Limite: {missaoAtual.tempoLimiteSeg}s</span>
        </div>

        <div className="cartao p-3">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            7. Congestionamentos
          </span>
          <strong
            className={`mono text-sm font-extrabold mt-0.5 block ${
              congestionamentosCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {congestionamentosCount} gargalo(s)
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">Colisões: {colisoesCount}</span>
        </div>

        <div className="cartao p-3">
          <span className="mono text-[0.63rem] uppercase tracking-wider text-[var(--muted)] block">
            8. Desempenho Geral
          </span>
          <strong
            className={`mono text-sm font-extrabold mt-0.5 block ${
              emGargaloAgora
                ? 'text-red-600'
                : eficienciaAtual >= 85
                ? 'text-emerald-700'
                : 'text-amber-700'
            }`}
          >
            {eficienciaAtual}% · {emGargaloAgora ? 'Gargalo' : eficienciaAtual >= 85 ? 'Ótimo' : 'Estável'}
          </strong>
          <span className="text-[0.68rem] text-[var(--fg2)]">Eficiência da via</span>
        </div>
      </div>

      {/* BANNER EDUCATIVO DINÂMICO DE CONGESTIONAMENTO / FLUXO (SEÇÃO 5) */}
      <div
        role="status"
        aria-live="polite"
        className={`rounded-2xl border-[1.5px] p-4 transition-colors ${
          mensagemStatus.tipo === 'gargalo'
            ? 'border-amber-600 bg-amber-50 text-amber-950'
            : mensagemStatus.tipo === 'colisao'
            ? 'border-red-600 bg-red-50 text-red-950'
            : mensagemStatus.tipo === 'sucesso'
            ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
            : 'border-[#111] bg-[var(--ink)] text-[var(--fg)]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <strong className="text-sm font-extrabold flex items-center gap-2">
              <span>
                {mensagemStatus.tipo === 'gargalo'
                  ? '⚠️'
                  : mensagemStatus.tipo === 'colisao'
                  ? '💥'
                  : mensagemStatus.tipo === 'sucesso'
                  ? '✅'
                  : '📡'}
              </span>
              <span>{mensagemStatus.titulo}</span>
            </strong>
            <p className="text-xs sm:text-sm mt-1 leading-relaxed">{mensagemStatus.texto}</p>
          </div>
          {/* Barra de Progresso da Missão */}
          <div className="sm:w-56 shrink-0 bg-white/90 rounded-xl p-2.5 border border-black/15">
            <div className="flex justify-between text-xs font-mono font-bold mb-1">
              <span>PROGRESSO DA MISSÃO</span>
              <span>{progressoDadosPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[var(--violet)] transition-all duration-300"
                style={{ width: `${progressoDadosPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* PALCO CENTRAL: RODOVIA INTERATIVA (CANVAS 2D) */}
      <div className="rounded-2xl border-[2px] border-[#111] bg-[#050811] p-2 sm:p-3 shadow-[6px_6px_0_var(--violet)]">
        <div className="relative w-full h-[360px] sm:h-[430px] lg:h-[470px] rounded-xl overflow-hidden bg-[#050811]">
          <canvas
            ref={canvasRef}
            onClick={aoClicarNoCanvas}
            aria-label={`Rodovia interativa Estrada de Dados — ${modoAtual.nomePlacaRodovia}`}
            className="w-full h-full block cursor-pointer select-none"
          />
        </div>
      </div>

      {/* PAINEL DE CONTROLES INTERATIVOS E SISTEMA DE FREQUÊNCIA / CLOCK (SEÇÕES 6 E 13) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Coluna 1: Controle Principal da Missão */}
        <div className="cartao p-4 border-[1.5px] border-[#111] flex flex-col justify-between">
          <div>
            <span className="mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
              Controle de Operação
            </span>
            <h3 className="text-base font-extrabold text-[var(--fg)] mt-0.5">
              Gerenciamento do Transporte
            </h3>
            <p className="text-xs text-[var(--fg2)] mt-1">
              Inicie o fluxo de pacotes da CPU para a RAM, organize as faixas ou conclua a análise.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {!rodando ? (
              <button
                type="button"
                onClick={() => prepararMissao(missaoAtual, modoAtual, true, true)}
                className="btn btn-primario flex-1"
              >
                ▶ Iniciar Transporte
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPausado((p) => !p)}
                className="btn btn-primario flex-1"
              >
                {pausado ? '▶ Retomar' : '⏸ Pausar'}
              </button>
            )}

            <button
              type="button"
              onClick={() => prepararMissao(missaoAtual, modoAtual, false)}
              className="btn btn-secundario btn-pequeno"
              title="Reiniciar missão atual"
            >
              🔄 Reiniciar
            </button>

            {rodando && (
              <button
                type="button"
                onClick={() => finalizarMissao(false)}
                className="btn btn-escuro btn-pequeno"
                title="Encerrar turno e abrir o relatório educativo da missão"
              >
                📊 Ver Relatório
              </button>
            )}
          </div>
        </div>

        {/* Coluna 2: Sistema de Frequência — CLOCK Pulsante (Seção 6) */}
        <div className="cartao p-4 border-[1.5px] border-[#111] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
                Sistema de Frequência · CLOCK
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111] px-2.5 py-0.5 text-[0.68rem] font-mono font-bold text-white">
                <span className="h-2 w-2 rounded-full bg-[var(--violet)] animate-pulse" />
                ⎍ CLOCK: {clockAtual} {modoAtual.unidadeClock}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-[var(--fg)] mt-0.5">
              Velocidade dos Pulsos (Frequência ≠ Largura)
            </h3>
            <p className="text-xs text-[var(--fg2)] mt-1">
              Aumentar a frequência acelera os veículos e eleva a taxa ({metricasAtuais.taxaFormatada}), sem mudar a quantidade de faixas.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => alterarClock(-modoAtual.passoClock)}
              disabled={clockAtual <= modoAtual.clockMin}
              className="btn btn-secundario btn-pequeno flex-1"
            >
              ➖ Reduzir Velocidade
            </button>
            <button
              type="button"
              onClick={() => alterarClock(modoAtual.passoClock)}
              disabled={clockAtual >= modoAtual.clockMax}
              className="btn btn-primario btn-pequeno flex-1"
            >
              ➕ Acelerar Clock
            </button>
          </div>
        </div>

        {/* Coluna 3: Controle de Entrada de Veículos e Organização de Faixas */}
        <div className="cartao p-4 border-[1.5px] border-[#111] flex flex-col justify-between">
          <div>
            <span className="mono text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
              Controle de Fluxo & Faixas
            </span>
            <h3 className="text-base font-extrabold text-[var(--fg)] mt-0.5">
              Emissão da CPU e Balanceamento
            </h3>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--fg2)]">Entrada CPU:</span>
              {([1, 2, 3] as const).map((niv) => (
                <button
                  key={niv}
                  type="button"
                  onClick={() => setNivelFluxoCpu(niv)}
                  aria-pressed={nivelFluxoCpu === niv}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold border transition-colors ${
                    nivelFluxoCpu === niv
                      ? 'bg-[#111] text-white border-[#111]'
                      : 'bg-[var(--ink)] text-[var(--fg2)] border-[var(--line)]'
                  }`}
                >
                  {niv === 1 ? 'Cadenciado' : niv === 2 ? 'Normal' : 'Intenso'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={despacharPacoteManual}
              className="btn btn-secundario btn-pequeno flex-1"
            >
              📦 Despachar Pacote
            </button>
            <button
              type="button"
              onClick={redistribuirFluxoFaixas}
              className="btn btn-escuro btn-pequeno flex-1"
            >
              ⚖️ Redistribuir Faixas
            </button>
          </div>
        </div>
      </div>

      {/* GUIA EDUCATIVO DA MISSÃO E TABELAS TÉCNICAS (SEÇÕES 3, 4 E 8) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Explicação técnica da missão atual */}
        <div className="cartao p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <span className="eyebrow">Contexto de Arquitetura · {missaoAtual.tecnologia}</span>
            <h3 className="text-lg font-extrabold text-[var(--fg)] mt-1">
              {missaoAtual.titulo} ({missaoAtual.epoca})
            </h3>
            <p className="text-sm text-[var(--fg2)] mt-2 leading-relaxed">
              {missaoAtual.resumoDidatico}
            </p>
            <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3.5 text-xs text-[var(--fg2)] leading-relaxed">
              <strong className="text-[var(--fg)] block mb-1">
                🔍 Responsabilidade Técnica (ISA vs. PCI vs. PCI Express):
              </strong>
              {missaoAtual.diferencaTecnica}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--line)] text-xs text-[var(--muted)] flex items-center justify-between">
            <span>Recompensa da Missão:</span>
            <strong className="mono text-[var(--lilac)]">
              +{missaoAtual.xpRecompensa} XP · +{missaoAtual.kcoinsRecompensa} K-Coins
            </strong>
          </div>
        </div>

        {/* Abas de Referência Didática: Largura em Faixas, Pistas PCIe e Tipos de Pacotes */}
        <div className="cartao p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
            <div className="segmentado" role="tablist" aria-label="Guias Técnicos dos Barramentos">
              <button
                type="button"
                role="tab"
                aria-selected={abaDidatica === 'tabela-largura'}
                onClick={() => setAbaDidatica('tabela-largura')}
              >
                Largura (Faixas)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaDidatica === 'comparativo-pcie'}
                onClick={() => setAbaDidatica('comparativo-pcie')}
              >
                Pistas PCI Express (GT/s × GB/s)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaDidatica === 'pacotes'}
                onClick={() => setAbaDidatica('pacotes')}
              >
                Veículos (Pacotes de Dados)
              </button>
            </div>
          </div>

          {abaDidatica === 'tabela-largura' && (
            <div className="mt-4">
              <p className="text-xs text-[var(--fg2)] mb-3">
                Nos barramentos paralelos (como ISA e PCI), <strong>cada faixa da rodovia representa um conjunto de 8 bits (1 Byte) transportados simultaneamente</strong>, e não um único bit isolado:
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[var(--muted)] font-mono">
                      <th className="py-2 pr-3">LARGURA</th>
                      <th className="py-2 pr-3">REPRESENTAÇÃO</th>
                      <th className="py-2 pr-3">CAPACIDADE/PULSO</th>
                      <th className="py-2">EXEMPLO & FUNCIONAMENTO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TABELA_LARGURA_BARRAMENTO.map((item) => (
                      <tr key={item.larguraBits} className="border-b border-[var(--line)]/60">
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--fg)]">
                          {item.larguraBits} bits
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--lilac)]">
                          {item.faixas} {item.faixas === 1 ? 'faixa' : 'faixas'}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {item.bytesPorPulso} {item.bytesPorPulso === 1 ? 'Byte/pulso' : 'Bytes/pulso'}
                        </td>
                        <td className="py-2.5 text-[var(--fg2)]">
                          <strong className="text-[var(--fg)]">{item.exemploHistorico}:</strong> {item.explicacao}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {abaDidatica === 'comparativo-pcie' && (
            <div className="mt-4">
              <p className="text-xs text-[var(--fg2)] mb-3">
                O <strong>PCI Express</strong> utiliza comunicação <strong>serial ponto a ponto por pistas (lanes)</strong>. Atenção técnica: <strong>GT/s (Gigatransfers/s) não equivale diretamente a GB/s</strong>, pois é preciso descontar o overhead de codificação (ex.: 128b/130b no PCIe 3.0):
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[var(--muted)] font-mono">
                      <th className="py-2 pr-3">CONFIGURAÇÃO</th>
                      <th className="py-2 pr-3">PISTAS SERIAIS</th>
                      <th className="py-2 pr-3">TAXA BRUTA</th>
                      <th className="py-2 pr-3">TAXA EFETIVA (128b/130b)</th>
                      <th className="py-2">USO TÍPICO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TABELA_PISTAS_PCIE.map((item) => (
                      <tr key={item.configuracao} className="border-b border-[var(--line)]/60">
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--fg)]">
                          PCIe {item.configuracao}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--lilac)]">
                          {item.pistas} {item.pistas === 1 ? 'pista' : 'pistas'}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">{item.gtPorSegundo} GT/s</td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-emerald-700">
                          ~{item.taxaEfetivaGBs.toLocaleString('pt-BR')} GB/s
                        </td>
                        <td className="py-2.5 text-[var(--fg2)]">{item.aplicacaoTipica}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {abaDidatica === 'pacotes' && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {LISTA_TIPOS_PACOTES.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[var(--fg)] flex items-center gap-1.5">
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ backgroundColor: p.corPrimaria }}
                      />
                      {p.icone} {p.rotulo}
                    </span>
                    <span className="mono text-[0.68rem] font-bold text-[var(--lilac)]">
                      {p.tamanhoKB} KB
                    </span>
                  </div>
                  <p className="text-[0.72rem] text-[var(--fg2)] mt-1.5 leading-snug">
                    {p.descricaoDidatica}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODAL DO TUTORIAL EDUCATIVO INTERATIVO (SEÇÃO 11) */}
      {mostrarTutorial && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-tutorial-estrada"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div className="cartao max-h-[90svh] w-full max-w-2xl overflow-y-auto border-[2px] border-[#111] bg-white p-6 shadow-[8px_8px_0_var(--violet)]">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div>
                <span className="eyebrow">
                  Tutorial Interativo · Passo {passoTutorialAtual.numero} de {PASSOS_TUTORIAL_ESTRADA.length}
                </span>
                <h2 id="titulo-tutorial-estrada" className="display text-xl font-extrabold text-[var(--fg)] mt-1">
                  {passoTutorialAtual.titulo}
                </h2>
              </div>
              <button
                type="button"
                onClick={concluirTutorial}
                className="btn btn-secundario btn-pequeno shrink-0"
              >
                Pular Tutorial ×
              </button>
            </div>

            {/* Ilustração Interativa da Rodovia dentro do Tutorial */}
            <div className="mt-4 rounded-xl border border-[#111] bg-[#070b16] p-4 text-white">
              <div className="flex items-center justify-between text-xs font-mono text-amber-300 mb-2">
                <span>⚡ ORIGEM: CPU</span>
                <span>🛣️ {passoTutorialAtual.clockDemoTexto}</span>
                <span>🎯 DESTINO: MEMÓRIA RAM</span>
              </div>

              <div className="space-y-1.5 rounded-lg border border-white/15 bg-[#0f172a] p-2.5">
                {Array.from({ length: Math.min(4, passoTutorialAtual.faixasDemo) }, (_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded bg-white/5 px-3 py-1.5 text-xs font-mono"
                  >
                    <span className="text-teal-300">
                      {passoTutorialAtual.cenarioDemo === 'pcie'
                        ? `PISTA SERIAL x${idx + 1}`
                        : `FAIXA ${idx + 1} (8 bits)`}
                    </span>
                    <span className="text-amber-400">
                      {passoTutorialAtual.cenarioDemo === 'gargalo'
                        ? '🚗 🚗 🚗 ⚠️ [FILA / GARGALO]'
                        : '─── 🚗 [0101 · DADOS] ───►'}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2.5 text-xs font-mono text-teal-300">
                {passoTutorialAtual.destaque}
              </p>
            </div>

            <div className="mt-4 space-y-3">
              <p className="text-sm leading-relaxed text-[var(--fg)]">{passoTutorialAtual.texto}</p>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3.5 text-xs whitespace-pre-line leading-relaxed text-[var(--fg2)]">
                {passoTutorialAtual.analogiaRodovia}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
              <div className="flex gap-1.5">
                {PASSOS_TUTORIAL_ESTRADA.map((p, i) => (
                  <button
                    key={p.numero}
                    type="button"
                    onClick={() => setPassoTutorial(i)}
                    aria-label={`Ir para passo ${p.numero}`}
                    className={`h-2.5 rounded-full transition-all ${
                      i === passoTutorial ? 'w-7 bg-[var(--violet)]' : 'w-2.5 bg-black/20'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {passoTutorial > 0 && (
                  <button
                    type="button"
                    onClick={() => setPassoTutorial((p) => p - 1)}
                    className="btn btn-secundario btn-pequeno"
                  >
                    ← Anterior
                  </button>
                )}
                {passoTutorial < PASSOS_TUTORIAL_ESTRADA.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setPassoTutorial((p) => p + 1)}
                    className="btn btn-primario btn-pequeno"
                  >
                    Próximo →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={concluirTutorial}
                    className="btn btn-primario btn-pequeno"
                  >
                    Começar a Jogar →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RELATÓRIO FINAL EDUCATIVO E PONTUAÇÃO (SEÇÃO 10) */}
      {relatorioFinal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-relatorio-estrada"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="cartao max-h-[92svh] w-full max-w-2xl overflow-y-auto border-[2px] border-[#111] bg-white p-6 shadow-[8px_8px_0_var(--violet)]">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div>
                <span className="eyebrow">
                  Relatório Educativo da Missão · {relatorioFinal.modo.nomeCurto}
                </span>
                <h2 id="titulo-relatorio-estrada" className="display text-xl sm:text-2xl font-extrabold text-[var(--fg)] mt-1">
                  {relatorioFinal.vitoria
                    ? '🏁 Transporte Concluído com Sucesso!'
                    : '⏱ Tempo Esgotado · Diagnóstico de Gargalo'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRelatorioFinal(null)}
                className="btn btn-secundario btn-pequeno"
              >
                Fechar ×
              </button>
            </div>

            {/* Estatísticas Principais da Partida */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--muted)] block">
                  Dados Transportados
                </span>
                <strong className="mono text-base font-extrabold text-[var(--fg)]">
                  {formatarDadosKB(relatorioFinal.dadosTransportadosKB)} ({relatorioFinal.porcentagemConcluida}%)
                </strong>
                <span className="text-xs text-[var(--fg2)] block">
                  {relatorioFinal.pacotesEntregues}/{relatorioFinal.metaPacotes} pacotes
                </span>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--muted)] block">
                  Tempo Utilizado
                </span>
                <strong className="mono text-base font-extrabold text-[var(--fg)]">
                  {relatorioFinal.tempoUtilizadoSeg}s / {relatorioFinal.tempoLimiteSeg}s
                </strong>
                <span className="text-xs text-[var(--fg2)] block">
                  Em gargalo: {relatorioFinal.tempoEmGargaloSeg}s
                </span>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--muted)] block">
                  Taxa Média Transferência
                </span>
                <strong className="mono text-base font-extrabold text-emerald-700">
                  {relatorioFinal.taxaMediaFormatada}
                </strong>
                <span className="text-xs text-[var(--fg2)] block">Valor simulado na partida</span>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--muted)] block">
                  Congestionamentos
                </span>
                <strong className="mono text-base font-extrabold text-amber-700">
                  {relatorioFinal.congestionamentos} gargalo(s)
                </strong>
                <span className="text-xs text-[var(--fg2)] block">
                  Colisões: {relatorioFinal.colisoes}
                </span>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--ink)] p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--muted)] block">
                  Eficiência do Transporte
                </span>
                <strong className="mono text-base font-extrabold text-[var(--lilac)]">
                  {relatorioFinal.eficienciaTransporte}%
                </strong>
                <span className="text-xs text-[var(--fg2)] block">Aproveitamento da via</span>
              </div>

              <div className="rounded-xl border-[1.5px] border-[#111] bg-amber-50 p-3">
                <span className="mono text-[0.65rem] uppercase text-[var(--lilac)] font-bold block">
                  Pontuação & Recompensa
                </span>
                <strong className="mono text-base font-extrabold text-[#111]">
                  {relatorioFinal.pontuacao.toLocaleString('pt-BR')} pts
                </strong>
                <span className="text-xs font-bold text-[var(--lilac)] block">
                  +{relatorioFinal.xpGanho} XP · +{relatorioFinal.kcoinsGanhos} K-Coins
                </span>
              </div>
            </div>

            {/* Explicação Educativa sobre o Resultado */}
            <div className="mt-4 rounded-xl border-[1.5px] border-[#111] bg-[var(--ink)] p-4">
              <strong className="text-sm font-extrabold text-[var(--fg)] block mb-1">
                🎓 Diagnóstico Educativo do Desempenho:
              </strong>
              <p className="text-sm text-[var(--fg)] leading-relaxed">
                “{relatorioFinal.explicacaoEducativa}”
              </p>
              <p className="text-xs text-[var(--fg2)] mt-2.5 pt-2.5 border-t border-[var(--line)] leading-relaxed">
                {relatorioFinal.analiseTecnica}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => prepararMissao(missaoAtual, modoAtual, true)}
                className="btn btn-secundario"
              >
                🔄 Jogar Novamente
              </button>
              {missaoIdx < MISSOES_ESTRADA.length - 1 && (
                <button
                  type="button"
                  onClick={() => selecionarMissao(missaoIdx + 1)}
                  className="btn btn-primario"
                >
                  Avançar para {MISSOES_ESTRADA[missaoIdx + 1].titulo} →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
