'use client';

import { avisarProgresso } from '@/lib/avisos';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type Bit,
  combinations,
  type Circuit,
  type Gate,
  gates,
  type Kind,
  LIMIT,
  outputs,
  inputs,
  type Node,
  parseCircuit,
  simulate,
} from '../../lib/circuitos/engine';
import { blank, check, challenges, conquistasCircuito, example, gateExample, idFaseCircuito as phaseId } from '../../lib/circuitos/challenges';
import { useUsuario } from '@/lib/auth';
import { calcularNivelEProgressoXP, registrarRecompensaJogo, useProgressoQuiz } from '@/lib/konoha/quizProgresso';
import styles from './circuit.module.css';
import SevenSegmentDisplay from './SevenSegmentDisplay';
import GateSymbol from './GateSymbol';

const uid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `n-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const EMPTY: Circuit = { nodes: [], wires: [] };
const store = 'konoha.chakra.v1';
const pinY = (n: Node, p: number, out = false) => n.y + 30 + p * 22 + (out && n.kind === 'FULL' ? 0 : 0);
const pinX = (n: Node, out = false) => n.x + (out ? 120 : 0);

const GUIDE_VERSION = 2;
const tutorial = [
  {
    title: 'Bem-vindo ao Mini-game Circuit!',
    text: 'Você vai construir circuitos digitais como os que existem dentro de um computador. Comece pela primeira missão e desbloqueie as próximas conforme aprende.',
    example: ['Missão 1', 'Missão 2', 'Missão 3', 'Missão 4'],
    note: 'O Sandbox é o modo livre: nele você pode experimentar sem precisar concluir uma missão.',
  },
  {
    title: 'Entenda os sinais 0 e 1',
    text: 'Na coluna Entradas, clique em A ou B para alternar o valor. O 0 representa um sinal lógico baixo; o 1 representa um sinal lógico alto.',
    example: ['A = 0', 'A = 1'],
    note: 'As trilhas laranja representam sinais ativos (1). As trilhas neutras representam 0; “?” significa sinal ainda indefinido.',
  },
  {
    title: 'Adicione as portas lógicas',
    text: 'Em Componentes, clique em uma porta para inseri-la na bancada. Você também pode arrastá-la para a posição desejada.',
    example: ['AND · E', 'OR · OU', 'NOT · NÃO', 'XOR · OU exclusivo'],
    note: 'AND: ambas as entradas são 1. OR: pelo menos uma é 1. NOT: inverte o sinal. XOR: as entradas são diferentes.',
  },
  {
    title: 'Conecte os componentes',
    text: 'Clique primeiro no círculo de saída, à direita de um componente. Depois clique no círculo de entrada, à esquerda de outro. A trilha será criada automaticamente.',
    example: ['Saída', 'Entrada'],
    note: 'Use Desfazer ou Refazer para corrigir uma montagem. Selecione uma trilha ou porta e use Excluir seleção para removê-la. Centralizar ajusta a visão da bancada.',
  },
  {
    title: 'Confira e valide sua missão',
    text: 'Veja os valores no Diagnóstico e altere as entradas para experimentar. Abra a Tabela-verdade para comparar as combinações; depois clique em Validar missão para conferir sua solução.',
    example: ['Tabela-verdade', 'Validar missão'],
    note: 'Se o circuito estiver correto em todas as combinações, você ganha XP na primeira conclusão. Se precisar de ajuda, use Dica. Vamos começar?',
  },
];

function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CircuitGame({ ativo = true }: { ativo?: boolean }) {
  const [level, setLevel] = useState(0);
  const [sandbox, setSandbox] = useState(false);
  const [c, setC] = useState<Circuit>(() => blank(0));
  const [saved, setSaved] = useState<Circuit>(EMPTY);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState('');
  const [hint, setHint] = useState(0);
  const [help, setHelp] = useState(false);
  const [guideSeen, setGuideSeen] = useState(false);
  const [step, setStep] = useState(0);
  const [library, setLibrary] = useState<Record<string, Circuit>>({});
  const [saveName, setSaveName] = useState('');
  const [loadName, setLoadName] = useState('');
  const [table, setTable] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [source, setSource] = useState<{ id: string; port: number } | null>(null);
  const [zoom, setZoom] = useState(0.6);
  const [past, setPast] = useState<Circuit[]>([]);
  const [future, setFuture] = useState<Circuit[]>([]);
  const [first, setFirst] = useState(false);

  const usuario = useUsuario();
  const profile = useProgressoQuiz(usuario?.email);
  const done = challenges.map((_, i) => i).filter((i) => Boolean(profile.conquistasJogo?.[phaseId(i)]));
  const globalRank = calcularNivelEProgressoXP(profile.totalXp).dadosPatente.nome;

  const dialog = useRef<HTMLDialogElement>(null);
  const nextGuideButton = useRef<HTMLButtonElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; before: Circuit } | null>(null);

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(store) || 'null');
      if (data?.version === 1) {
        if (data.library && typeof data.library === 'object') {
          const valid: Record<string, Circuit> = Object.create(null);
          for (const [name, circuit] of Object.entries(data.library).slice(0, 20)) {
            try {
              if (name.length <= 40) valid[name] = parseCircuit(circuit);
            } catch {}
          }
          setLibrary(valid);
        }
        if (data.sandbox) setSaved(parseCircuit(data.sandbox));
        setFirst(data.first === true);
        setGuideSeen(data.guideVersion === GUIDE_VERSION);
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(
        store,
        JSON.stringify({
          version: 1,
          sandbox: sandbox ? c : saved,
          first,
          guideSeen,
          guideVersion: guideSeen ? GUIDE_VERSION : 0,
          library,
        }),
      );
    } catch {
      setMsg('Não foi possível salvar localmente. Exporte o circuito para preservá-lo.');
    }
  }, [ready, sandbox, c, saved, first, guideSeen, library]);

  const tutorialOpen = ready && ativo && (!guideSeen || help);
  const blocked = !ready || !guideSeen || help;

  useEffect(() => {
    const modal = dialog.current;
    if (!tutorialOpen || !modal) return;
    if (!modal.open) modal.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nextGuideButton.current?.focus();
    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [tutorialOpen]);

  const result = useMemo(() => simulate(c), [c]);
  const xp = done.reduce((acc, i) => acc + challenges[i].xp, 0);
  const ch = challenges[level];
  const out = c.nodes.filter((n) => n.kind === 'output');
  const ins = c.nodes.filter((n) => n.kind === 'input');
  const variableInputs = ins.filter((n) => sandbox || n.id !== 'ZERO');

  const rows = useMemo(
    () =>
      table && variableInputs.length <= 8
        ? combinations(variableInputs.map((n) => n.id)).map((input) => ({
            input: ({ ...input, ...(!sandbox && level === 3 ? { ZERO: 0 as Bit } : {}) } as Record<string, Bit>),
            result: simulate(c, { ...input, ...(!sandbox && level === 3 ? { ZERO: 0 as Bit } : {}) }),
          }))
        : [],
    [c, table, sandbox, level, variableInputs.length],
  );

  const selectedNode = c.nodes.find((n) => n.id === selected);
  const bits = out.map((n) => result.values[n.id]?.[0] ?? '?').join('');
  const arithmetic = !sandbox && level >= 2;
  const numeric = arithmetic ? (level === 2 ? `${result.values.C?.[0] ?? '?'}${result.values.S?.[0] ?? '?'}` : bits) : bits;

  const commit = (next: Circuit) => {
    setPast((old) => [...old.slice(-49), c]);
    setFuture([]);
    setC(next);
    setMsg('');
  };

  const reset = (next: Circuit) => {
    setC(next);
    setPast([]);
    setFuture([]);
    setSource(null);
    setSelected(null);
    setMsg('');
    setHint(0);
  };

  const switchMode = (free: boolean, i = level) => {
    if (sandbox) setSaved(c);
    setSandbox(free);
    setLevel(i);
    reset(free ? (sandbox ? c : saved) : blank(i));
  };

  const add = (kind: Kind, x?: number, y?: number) => {
    if (c.nodes.length >= LIMIT) {
      setMsg('Limite de componentes atingido');
      return;
    }
    const id = uid();
    const count = c.nodes.filter((n) => n.kind === kind).length;
    const gateCount = c.nodes.filter((n) => n.kind !== 'input' && n.kind !== 'output').length;
    commit({
      ...c,
      nodes: [
        ...c.nodes,
        {
          id,
          kind,
          name: kind === 'input' ? `IN${count + 1}` : kind === 'output' ? `OUT${count + 1}` : kind,
          x: Math.max(0, Math.min(1020, x ?? (kind === 'input' ? 20 : kind === 'output' ? 970 : 220 + (gateCount % 5) * 145))),
          y: Math.max(0, Math.min(625, y ?? (kind === 'input' || kind === 'output' ? 20 + count * 95 : 70 + Math.floor(gateCount / 5) * 105))),
          ...(kind === 'input' ? { value: 0 as Bit } : {}),
        },
      ],
    });
    setSelected(id);
  };

  const connect = (id: string, pin: number) => {
    if (!source) {
      setMsg('Selecione primeiro um terminal de saída.');
      return;
    }
    const next = {
      ...c,
      wires: [...c.wires, { id: uid(), from: source.id, port: source.port, to: id, pin }],
    };
    const r = simulate(next);
    if (r.status === 'invalid') {
      setMsg(r.errors.join('; '));
      return;
    }
    commit(next);
    setFirst(true);
    setSource(null);
  };

  const remove = () => {
    if (!selected) return;
    const node = c.nodes.find((n) => n.id === selected);
    if (node && !sandbox && (node.kind === 'input' || node.kind === 'output')) return;
    commit({
      nodes: c.nodes.filter((n) => n.id !== selected),
      wires: c.wires.filter((w) => w.id !== selected && w.from !== selected && w.to !== selected),
    });
    setSelected(null);
    setSource(null);
  };

  const validate = () => {
    const r = check(c, level);
    if (!r.ok) {
      setMsg(r.message);
      return;
    }
    const { id, nome, idFase } = conquistasCircuito[level];
    const medals = [{ id: idFase, nome: ch.title }, { id, nome }];
    const reward = registrarRecompensaJogo(usuario?.email, {
      runId: phaseId(level),
      fase: level + 1,
      titulo: `Mini-game Circuit · ${ch.title}`,
      xp: ch.xp,
      kcoins: 0,
      etapas: 2 ** ch.ins.length,
      erros: 0,
      conquistas: medals,
      dadosUsuario: usuario ? { nome: usuario.nome, foto: usuario.foto } : undefined,
    });
    if (reward.xpGanho) avisarProgresso(`Medalha desbloqueada · ${nome}!`);
    setMsg(`${r.message} ${reward.xpGanho ? `+${reward.xpGanho} XP!` : 'Fase já concluída.'} ${ch.lesson}`);
  };

  const point = (x: number, y: number) => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const p = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    return { x: p.x, y: p.y };
  };

  const actionKey = (e: React.KeyboardEvent, fn: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const toggle = (n: Node) => {
    if (n.id === 'ZERO' && !sandbox) return;
    commit({
      ...c,
      nodes: c.nodes.map((x) => (x.id === n.id ? { ...x, value: (1 - (x.value ?? 0)) as Bit } : x)),
    });
  };

  const terminal = (n: Node, p: number, isOut: boolean) => (
    <circle
      key={`${isOut}-${p}`}
      cx={pinX(n, isOut)}
      cy={pinY(n, p, isOut)}
      r={8}
      fill={isOut && result.values[n.id]?.[p] === 1 ? '#ff6a13' : '#253447'}
      stroke={isOut && source?.id === n.id && source.port === p ? '#fff' : '#94a3b8'}
      strokeWidth="2"
      tabIndex={0}
      role="button"
      aria-label={`${n.name} ${isOut ? 'saída' : 'entrada'} ${p + 1}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        isOut ? setSource({ id: n.id, port: p }) : connect(n.id, p);
      }}
      onKeyDown={(e) => actionKey(e, () => (isOut ? setSource({ id: n.id, port: p }) : connect(n.id, p)))}
    />
  );

  const closeGuide = () => {
    setGuideSeen(true);
    setHelp(false);
    setStep(0);
    // O foco retorna a um controle da bancada depois de liberar a interação.
    requestAnimationFrame(() => (help ? helpButton.current : board.current)?.focus({ preventScroll: true }));
  };

  const zoomOut = () => setZoom((z) => Math.max(0.35, z - 0.2));
  const zoomIn = () => setZoom((z) => Math.min(2, z + 0.2));
  const centralize = () => {
    setZoom(Math.max(0.35, Math.min(1, (board.current?.clientWidth ?? 1140) / 1140)));
    board.current?.scrollTo(0, 0);
  };

  return (
    <section className={styles.lab} aria-label="Mini-game Circuit">
      <dialog
        ref={dialog}
        className={styles.tutorialModal}
        aria-labelledby="circuit-tutorial-title"
        aria-describedby="circuit-tutorial-description"
        onCancel={(event) => event.preventDefault()}
      >
        <div className={styles.modalTop}>
          <span className={styles.modalEyebrow}>KONOHA TECH LAB · GUIA RÁPIDO</span>
          <span className={styles.modalCount}>Etapa {step + 1} de {tutorial.length}</span>
        </div>
        <div className={styles.modalProgress} aria-label={`Etapa ${step + 1} de ${tutorial.length}`}>
          {tutorial.map((item, index) => <span key={item.title} data-complete={index <= step} />)}
        </div>
        <div className={styles.modalLesson} key={step} aria-live="polite">
          <span className={styles.modalStepNumber} aria-hidden="true">{String(step + 1).padStart(2, '0')}</span>
          <h2 id="circuit-tutorial-title">{tutorial[step].title}</h2>
          <p id="circuit-tutorial-description">{tutorial[step].text}</p>
          <div className={styles.modalExample} aria-label="Exemplo ilustrativo">
            {tutorial[step].example.map((label, index) => (
              <span className={styles.exampleItem} key={label}>
                {index > 0 && (step === 1 || step === 3) && <span className={styles.exampleArrow} aria-hidden="true">→</span>}
                <span className={styles.exampleTile} data-highlight={step === 1 ? index === 1 : step === 4 ? index === 1 : step === 0 ? index === 0 : step === 3}>
                  {step === 3 && index === 1 && <span className={styles.examplePin} aria-hidden="true" />}
                  {label}
                  {step === 3 && index === 0 && <span className={styles.examplePin} aria-hidden="true" />}
                </span>
              </span>
            ))}
          </div>
          <p className={styles.modalTip}>{tutorial[step].note}</p>
        </div>
        <div className={styles.modalFooter}>
          <button type="button" className={styles.modalBack} disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>← Anterior</button>
          <button type="button" className={styles.modalBack} onClick={closeGuide}>
            {guideSeen ? 'Fechar tutorial' : 'Pular tutorial'}
          </button>
          <button type="button" ref={nextGuideButton} className={styles.modalNext} onClick={step === tutorial.length - 1 ? closeGuide : () => setStep((current) => Math.min(tutorial.length - 1, current + 1))}>
            {step === tutorial.length - 1 ? 'Entendi, começar →' : 'Próximo →'}
          </button>
        </div>
      </dialog>
      <div className={styles.gameContent} inert={blocked}>
        <header className={styles.header}>
          <div className={styles.hero}>
            <h1>Mini-game Circuit</h1>
            <p>Laboratório de circuitos digitais</p>
          </div>
  
          <div className={styles.progressBox}>
            <span className={styles.chip}>{sandbox ? 'SANDBOX' : ch.rank.toUpperCase()}</span>
            <strong>{globalRank} · {xp}/900 XP de circuitos</strong>
            <progress value={xp} max={900} />
            <p>{done.length}/4 missões concluídas</p>
          </div>
  
          <div className={styles.headerActions}>
            <a href="#aprendizado">Voltar à central</a>
          </div>
        </header>
  
        <section className={styles.mission} aria-label="Objetivo">
          <small>{sandbox ? 'SANDBOX' : `MISSÃO ${level + 1} DE ${challenges.length}`}</small>
          <h2>{sandbox ? 'Modo livre' : ch.title}</h2>
          {sandbox ? (
            <p>Monte e explore circuitos personalizados.</p>
          ) : (
            <p>{ch.goal} <strong>{ch.goalCue}</strong></p>
          )}
          <nav className={styles.toolbar} aria-label="Missões">
            {challenges.map((mission, index) => (
              <button
                key={mission.title}
                disabled={index > 0 && !done.includes(index - 1)}
                aria-pressed={!sandbox && level === index}
                onClick={() => switchMode(false, index)}
              >
                {done.includes(index) ? '✓ ' : ''}
                {index + 1}. {mission.title}
              </button>
            ))}
            <button aria-pressed={sandbox} onClick={() => switchMode(true)}>Sandbox</button>
          </nav>
        </section>
  
        <div className={styles.workspace}>
          <aside className={`${styles.panel} ${styles.sidePanel}`}>
            <div className={styles.panelHeader}>
              <div>
                <h2>Entradas</h2>
                <p>Alterne os sinais para testar o circuito.</p>
              </div>
            </div>
            <div className={styles.stack}>
              {ins.map((n) => (
                <button
                  className={styles.switch}
                  key={n.id}
                  disabled={!sandbox && n.id === 'ZERO'}
                  aria-pressed={n.value === 1}
                  onClick={() => toggle(n)}
                >
                  {n.name} <b>{n.value}</b>
                </button>
              ))}
            </div>
          </aside>
  
          <section className={styles.boardWrap} aria-label="Bancada lógica">
            <div className={styles.boardHeader}>
              <div>
                <h2>Bancada lógica</h2>
                <p>Conecte uma saída à entrada de outro componente.</p>
              </div>
              {source && (
                <div className={styles.sourceHint}>
                  Conectando saída {source.port + 1}. Selecione uma entrada.
                  <button onClick={() => setSource(null)}>Cancelar</button>
                </div>
              )}
            </div>
            <section className={styles.parts}>
              <div className={styles.panelHeader}>
                <div>
                  <h2>Componentes</h2>
                  <p>Clique ou arraste uma porta para a bancada.</p>
                </div>
              </div>
              <div className={styles.toolbar}>
                {(sandbox ? gates : ch.available).map((g) => (
                  <button
                    key={g}
                    title={
                      g === 'AND'
                        ? 'Y = A · B'
                        : g === 'OR'
                          ? 'Y = A + B'
                          : g === 'NOT'
                            ? 'Y = ¬A'
                            : g === 'XOR'
                              ? 'Y = A ⊕ B'
                              : 'S = A ⊕ B ⊕ Cin; Cout = AB + (A ⊕ B)Cin'
                    }
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('circuit/gate', g)}
                    onClick={() => add(g)}
                  >
                    {g} ＋
                  </button>
                ))}
                {sandbox && (
                  <>
                    <button onClick={() => add('input')}>Entrada ＋</button>
                    <button onClick={() => add('output')}>Saída ＋</button>
                  </>
                )}
              </div>
              {selectedNode && selectedNode.kind !== 'input' && selectedNode.kind !== 'output' && (
                <p className={styles.note}>
                  Porta selecionada: {selectedNode.kind} · Saída: {result.values[selectedNode.id]?.map((v) => v ?? '?').join(' / ')}
                </p>
              )}
              {sandbox && selectedNode && (
                <div className={styles.toolbar}>
                  <label className={styles.field}>
                    Nome
                    <input
                      value={selectedNode.name}
                      maxLength={60}
                      onChange={(e) => setC({ ...c, nodes: c.nodes.map((n) => (n.id === selected ? { ...n, name: e.target.value } : n)) })}
                    />
                  </label>
                  <button onClick={() => add(selectedNode.kind, Math.min(1020, selectedNode.x + 35), Math.min(625, selectedNode.y + 35))}>Duplicar</button>
                </div>
              )}
            </section>
            <div className={styles.toolbar} role="group" aria-label="Ferramentas da bancada">
              <button
                onClick={() => {
                  if (past.length) {
                    setFuture((f) => [c, ...f]);
                    setC(past[past.length - 1]);
                    setPast((p) => p.slice(0, -1));
                    setSource(null);
                  }
                }}
                disabled={!past.length}
              >
                Desfazer
              </button>
              <button
                onClick={() => {
                  if (future.length) {
                    setPast((p) => [...p, c]);
                    setC(future[0]);
                    setFuture((f) => f.slice(1));
                    setSource(null);
                  }
                }}
                disabled={!future.length}
              >
                Refazer
              </button>
              <button onClick={remove} disabled={!selected}>Excluir seleção</button>
              <button onClick={() => { if (confirm('Reiniciar circuito?')) reset(sandbox ? EMPTY : blank(level)); }}>Reiniciar</button>
              <button onClick={zoomOut}>− Zoom</button>
              <button onClick={zoomIn}>+ Zoom</button>
              <button onClick={centralize}>Centralizar</button>
            </div>
            <div
              ref={board}
              className={styles.board}
              tabIndex={0}
              role="region"
              aria-label="Área de montagem do circuito"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const kind = e.dataTransfer.getData('circuit/gate') as Gate;
                if ((sandbox ? gates : ch.available).includes(kind)) {
                  const p = point(e.clientX, e.clientY);
                  add(kind, Math.max(0, p.x), Math.max(0, p.y));
                }
              }}
            >
              <svg
                ref={svg}
                xmlns="http://www.w3.org/2000/svg"
                width={1140 * zoom}
                height={730 * zoom}
                viewBox="0 0 1140 730"
                aria-label="Placa de circuito"
                onPointerMove={(e) => {
                  const data = drag.current;
                  if (!data) return;
                  const p = point(e.clientX, e.clientY);
                  setC((old) => ({
                    ...old,
                    nodes: old.nodes.map((n) =>
                      n.id === data.id
                        ? { ...n, x: Math.max(0, Math.min(1020, p.x - data.x)), y: Math.max(0, Math.min(625, p.y - data.y)) }
                        : n,
                    ),
                  }));
                }}
                onPointerUp={() => {
                  if (drag.current) {
                    const before = drag.current.before;
                    setPast((p) => [...p.slice(-49), before]);
                    setFuture([]);
                    drag.current = null;
                  }
                }}
                onPointerCancel={() => {
                  if (drag.current) {
                    setC(drag.current.before);
                    drag.current = null;
                  }
                }}
              >
                <defs>
                  <pattern id="circuit-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M20 0H0V20" fill="none" stroke="#1d2935" />
                  </pattern>
                </defs>
                <rect width="1140" height="730" fill="#090e14" />
                <rect width="1140" height="730" fill="url(#circuit-grid)" />
  
                {c.wires.map((w) => {
                  const a = c.nodes.find((n) => n.id === w.from);
                  const b = c.nodes.find((n) => n.id === w.to);
                  if (!a || !b) return null;
                  const x = pinX(a, true);
                  const y = pinY(a, w.port, true);
                  const tx = pinX(b);
                  const ty = pinY(b, w.pin);
                  const middle = (x + tx) / 2;
                  const d = `M${x} ${y} H${middle} V${ty} H${tx}`;
                  const active = result.values[a.id]?.[w.port] === 1;
                  return (
                    <g
                      key={w.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Conexão ${a.name} para ${b.name}`}
                      onClick={() => setSelected(w.id)}
                      onKeyDown={(e) => actionKey(e, () => setSelected(w.id))}
                    >
                      <path d={d} stroke="transparent" strokeWidth="16" fill="none" />
                      <path d={d} stroke={selected === w.id ? 'white' : active ? '#ff6a13' : '#475569'} strokeWidth="3" fill="none" pointerEvents="none" />
                      {active && <path d={d} className={styles.pulse} stroke="#ffdbbd" strokeWidth="3" fill="none" pointerEvents="none" />}
                    </g>
                  );
                })}
  
                {c.nodes.map((n) => (
                  <g key={n.id}>
                    <g
                      tabIndex={0}
                      role="button"
                      aria-label={`Selecionar ${n.name}`}
                      onKeyDown={(e) => {
                        actionKey(e, () => setSelected(n.id));
                        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                          e.preventDefault();
                          commit({
                            ...c,
                            nodes: c.nodes.map((v) =>
                              v.id === n.id
                                ? {
                                    ...v,
                                    x: Math.max(0, Math.min(1020, v.x + (e.key === 'ArrowRight' ? 20 : e.key === 'ArrowLeft' ? -20 : 0))),
                                    y: Math.max(0, Math.min(625, v.y + (e.key === 'ArrowDown' ? 20 : e.key === 'ArrowUp' ? -20 : 0))),
                                  }
                                : v,
                            ),
                          });
                        }
                      }}
                      onPointerDown={(e) => {
                        setSelected(n.id);
                        const p = point(e.clientX, e.clientY);
                        drag.current = { id: n.id, x: p.x - n.x, y: p.y - n.y, before: c };
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                    >
                      <rect x={n.x} y={n.y} width="120" height={n.kind === 'FULL' ? 94 : 76} rx="9" fill="#15212d" stroke={selected === n.id ? '#ff6a13' : '#536275'} strokeWidth="2" />
                      <text x={n.x + 60} y={n.y + 19} textAnchor="middle" fill="#f8fafc" fontSize="12">{n.name.slice(0, 15)}</text>
                      {n.kind === 'input' || n.kind === 'output' ? (
                        <text x={n.x + 60} y={n.y + 53} textAnchor="middle" fill="#ffb17d" fontSize="18">{result.values[n.id]?.[0] ?? '?'}</text>
                      ) : (
                        <GateSymbol kind={n.kind} x={n.x + 30} y={n.y + 25} />
                      )}
                      {n.kind === 'FULL' && <text x={n.x + 60} y={n.y + 77} textAnchor="middle" fill="#94a3b8" fontSize="10">A B Cin / S C</text>}
                    </g>
                    {Array.from({ length: inputs(n.kind) }, (_, p) => terminal(n, p, false))}
                    {Array.from({ length: outputs(n.kind) }, (_, p) => terminal(n, p, true))}
                  </g>
                ))}
              </svg>
            </div>
            {!sandbox && (
              <div className={`${styles.toolbar} ${styles.validation}`}>
                <button className={styles.primary} onClick={validate}>Validar missão</button>
                {done.includes(level) && level < challenges.length - 1 && <button onClick={() => switchMode(false, level + 1)}>Próxima missão →</button>}
              </div>
            )}
            {msg && <p role="status" className={styles.message}>{msg}</p>}
          </section>
  
          <aside className={`${styles.panel} ${styles.sidePanel}`}>
            <div className={styles.panelHeader}>
              <div>
                <h2>Diagnóstico</h2>
                <p>Acompanhe as saídas em tempo real.</p>
              </div>
            </div>
            <p role="status" className={styles.statusLine}>
              {result.status === 'valid' ? 'Circuito válido' : result.status === 'invalid' ? 'Circuito inválido' : 'Circuito incompleto'}
            </p>
            {out.map((n) => (
              <div key={n.id} className={styles.led}>
                <i data-on={result.values[n.id]?.[0] === 1} />
                {n.name} <b>{result.values[n.id]?.[0] ?? '?'}</b>
              </div>
            ))}
            <p>{arithmetic ? 'Resultado binário (carry primeiro)' : 'Saídas binárias'}</p>
            <strong className={styles.binary}>{numeric || '—'}</strong>
            {arithmetic && (
              <>
                <p>Decimal: {numeric.includes('?') ? '—' : parseInt(numeric, 2)}</p>
                <SevenSegmentDisplay value={numeric.includes('?') ? null : parseInt(numeric, 2)} />
              </>
            )}
            {result.errors.slice(0, 3).map((e, i) => (
              <p key={i} className={styles.errorText}>{e}</p>
            ))}
          </aside>
        </div>
  
        <section className={`${styles.panel} ${styles.support}`} aria-labelledby="circuit-support">
          <h2 id="circuit-support">Apoio à montagem</h2>
          <div className={styles.toolbar}>
            <button ref={helpButton} onClick={() => { setStep(0); setHelp(true); }}>Como funciona?</button>
            <button aria-expanded={table} onClick={() => setTable((v) => !v)}>Tabela-verdade</button>
            {!sandbox && <button onClick={() => setHint((h) => Math.min(2, h + 1))} disabled={hint === 2}>Dica {hint}/2</button>}
          </div>
          {!sandbox && hint > 0 && (
            <div className={styles.note}>
              {hint === 1
                ? `Observe as condições da missão e compare a tabela-verdade com as portas disponíveis: ${ch.available.join(', ')}.`
                : ch.hint}
            </div>
          )}
          {table && (
            <div className={styles.reference}>
              <div className={styles.panelHeader}>
                <div>
                  <h2>Tabela-verdade</h2>
                  <p>Compare as entradas atuais com todas as combinações possíveis.</p>
                </div>
              </div>
              {variableInputs.length > 8 ? (
                <p>Mais de oito entradas: explore os interruptores manualmente.</p>
              ) : (
                <div className={styles.table}>
                  <table>
                    <thead>
                      <tr>{[...ins, ...out].map((n) => <th key={n.id}>{n.name}</th>)}</tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i} data-current={ins.every((n) => r.input[n.id] === n.value)}>
                          {ins.map((n) => <td key={n.id}>{r.input[n.id]}</td>)}
                          {out.map((n) => <td key={n.id}>{r.result.values[n.id]?.[0] ?? '?'}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
  
        {sandbox && (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2>Arquivos e exemplos</h2>
                <p>Importe, exporte ou carregue circuitos prontos.</p>
              </div>
            </div>
            <div className={styles.toolbar}>
              <button onClick={() => download('circuit.json', JSON.stringify(c, null, 2), 'application/json')}>Exportar JSON</button>
              <button onClick={() => file.current?.click()}>Importar JSON</button>
              <input
                ref={file}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  try {
                    if (f) {
                      if (f.size > 200000) throw Error('Arquivo muito grande');
                      commit(parseCircuit(JSON.parse(await f.text())));
                    }
                  } catch (err) {
                    setMsg(String(err));
                  }
                  e.target.value = '';
                }}
              />
              <button onClick={() => { if (svg.current) download('circuit.svg', new XMLSerializer().serializeToString(svg.current), 'image/svg+xml'); }}>Exportar SVG</button>
              {challenges.map((m, i) => (
                <button key={i} onClick={() => { if (confirm('Substituir a bancada pelo exemplo?')) commit(example(i)); }}>
                  Exemplo {i + 1}
                </button>
              ))}
              {gates.map((g) => (
                <button key={g} onClick={() => { if (confirm('Substituir a bancada pelo exemplo?')) commit(gateExample(g)); }}>
                  Exemplo {g}
                </button>
              ))}
            </div>
          </section>
        )}
  
        {sandbox && (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2>Biblioteca local</h2>
                <p>Salve seus circuitos neste navegador para continuar depois.</p>
              </div>
            </div>
            <div className={styles.toolbar}>
              <label className={styles.field}>
                Nome do circuito
                <input value={saveName} maxLength={40} onChange={(e) => setSaveName(e.target.value)} />
              </label>
              <button
                disabled={!saveName.trim()}
                onClick={() => {
                  const name = saveName.trim();
                  if (Object.keys(library).length >= 20 && !Object.prototype.hasOwnProperty.call(library, name)) {
                    setMsg('Limite de 20 circuitos salvos.');
                    return;
                  }
                  if (Object.prototype.hasOwnProperty.call(library, name) && !confirm('Substituir circuito salvo?')) return;
                  setLibrary((old) => ({ ...old, [name]: c }));
                  setLoadName(name);
                  setMsg('Circuito salvo.');
                }}
              >
                Salvar circuito
              </button>
              <select aria-label="Circuitos salvos" value={loadName} onChange={(e) => setLoadName(e.target.value)}>
                <option value="">Escolha um circuito</option>
                {Object.keys(library).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <button disabled={!loadName || !Object.prototype.hasOwnProperty.call(library, loadName)} onClick={() => { if (confirm('Carregar circuito salvo e substituir a bancada?')) commit(library[loadName]); }}>
                Carregar
              </button>
              <button disabled={!loadName} onClick={() => { if (confirm('Excluir circuito salvo?')) { setLibrary((old) => Object.fromEntries(Object.entries(old).filter(([n]) => n !== loadName))); setLoadName(''); } }}>
                Excluir salvo
              </button>
            </div>
          </div>
        )}
  
  
        <footer className={styles.panel}>
          <h2>Conquistas e observações</h2>
          <p>
            Conquistas: {first ? 'Primeira Conexão · ' : ''}
            {done.includes(0) ? 'Mestre da Tabela-Verdade · ' : ''}
            {done.includes(2) ? 'Primeira Soma Binária · ' : ''}
            {done.length >= 2 ? 'Engenheiro de Circuitos · ' : ''}
            {done.length === 4 ? 'Arquiteto de CPUs' : ''}
          </p>
          <p>XP integrado ao perfil Konoha deste navegador. Circuitos salvos localmente; sem sincronização entre dispositivos.</p>
        </footer>
      </div>
    </section>
  );
}
