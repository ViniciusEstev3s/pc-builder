/* =====================================================================
 * HARDWARE QUEST · Operação Gabinete — Motor do jogo
 * Evolução do protótipo "Operação Gabinete 2D": mantém o cenário,
 * a física (andar/pular/escalar), as plataformas, os cabos escaláveis,
 * o estilo dos hotspots e o personagem, e acrescenta fases, ferramentas,
 * animações contextuais, telemetria real, áudio e gamificação.
 * Canvas 2D puro: leve, sem dependências, roda isolado num <iframe>.
 * ===================================================================== */
(function () {
  'use strict';

  const { HOTSPOTS, FERRAMENTAS, ORDEM_FERRAMENTAS, FASES, CONQUISTAS } = window.HQ_DADOS;
  const A = window.HQAudio;
  const W = 1024, H = 576, TAU = Math.PI * 2;

  const cv = document.getElementById('gameCanvas');
  const ctx = cv.getContext('2d');
  const mon = document.getElementById('monCanvas');
  const mctx = mon.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const suave = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mmss = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- Resolução (nitidez em telas HiDPI) ---------------- */
  let DPR = 1;
  function ajustarResolucao() {
    const larg = cv.getBoundingClientRect().width || W;
    DPR = clamp((larg * (window.devicePixelRatio || 1)) / W, 1, 2);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
  }
  window.addEventListener('resize', ajustarResolucao);
  ajustarResolucao();

  /* ---------------- Cenário fotorrealista (original) ---------------- */
  const bgImg = new Image();
  let bgOk = false, escBg = 1376 / 1024;
  bgImg.onload = () => { bgOk = true; escBg = bgImg.naturalWidth / W; };
  bgImg.src = 'gabinete-2d-bg.jpg';
  function bgRegiao(x, y, w, h, dx, dy, dw, dh) {
    if (!bgOk) return;
    ctx.drawImage(bgImg, x * escBg, y * escBg, w * escBg, h * escBg, dx, dy, dw ?? w, dh ?? h);
  }

  /* ---------------- Persistência ---------------- */
  const CHAVE = 'hq_operacao_gabinete_v1';
  const CFG_PADRAO = { master: 0.8, musica: 0.45, sfx: 0.8, rgb: true, guias: true, particulas: true, assistencia: false };
  function saveVazio() { return { v: 1, fases: {}, progresso: null, conquistas: {}, totais: { xp: 0, coins: 0 }, config: { ...CFG_PADRAO } }; }
  let save = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (s && s.v === 1) { const b = saveVazio(); return { ...b, ...s, config: { ...CFG_PADRAO, ...(s.config || {}) }, totais: { ...b.totais, ...(s.totais || {}) } }; }
    } catch (e) { /* save corrompido: recomeça */ }
    return saveVazio();
  })();
  function gravar() { try { localStorage.setItem(CHAVE, JSON.stringify(save)); } catch (e) { /* storage indisponível */ } }
  const faseLiberada = (n) => n === 1 || !!(save.fases[n - 1] && save.fases[n - 1].concluida);
  const todasConcluidas = () => FASES.every((f) => save.fases[f.n] && save.fases[f.n].concluida);
  A.configurar(save.config);

  /* ---------------- Geometria (plataformas e cabos do protótipo + novos) ---------------- */
  const PLATAFORMAS = [
    { x: 245, y: 492, w: 515, h: 12, visivel: false },      // chão interno (original)
    { x: 256, y: 423, w: 164, h: 10, visivel: true },       // topo da fonte (original)
    { x: 538, y: 423, w: 196, h: 10, visivel: true },       // PSU shroud (original)
    { x: 268, y: 272, w: 356, h: 10, visivel: true },       // backplate GPU (original)
    { x: 374, y: 118, w: 68, h: 10, visivel: true, cond: (m) => m.cooler !== 'removido' }, // air cooler (original)
    { x: 442, y: 118, w: 34, h: 10, visivel: true, cond: (m) => m.cooler !== 'removido' }, // topo da ventoinha (novo)
    { x: 480, y: 126, w: 72, h: 10, visivel: true },        // memórias (original)
    { x: 604, y: 410, w: 60, h: 8, visivel: true },         // SSD sobre o shroud (novo)
    // Plataformas da Mesa de Periféricos (ativas no Modo Exploração Livre após concluir os 5 módulos)
    { x: 1088, y: 504, w: 178, h: 10, visivel: true, cond: () => J.modoLivre }, // teclado mecânico RGB
    { x: 1322, y: 506, w: 58, h: 10, visivel: true, cond: () => J.modoLivre },  // mouse gamer wireless
    { x: 1418, y: 462, w: 46, h: 10, visivel: true, cond: () => J.modoLivre },  // apoio do suporte headset
    { x: 1456, y: 392, w: 72, h: 10, visivel: true, cond: () => J.modoLivre },  // arco superior do headset
    { x: 1068, y: 248, w: 274, h: 10, visivel: true, cond: () => J.modoLivre }, // topo do monitor 165Hz
  ];
  const RAPOSA_POS = { x: 908, y: 526 };
  const HOTSPOTS_PERIFERICOS = [
    {
      id: 'perif_teclado', x: 1177, y: 498, r: 72, box: [1088, 502, 178, 22],
      tag: 'PERIFÉRICO DE ENTRADA · USB HID', nome: 'Teclado Mecânico 75% RGB', peca: 'Switches Táteis · Anti-Ghosting NKRO',
      info: () => 'Polling 1000 Hz · Iluminação Chakra ativa',
      desc: 'Cada tecla aciona um switch mecânico dedicado lido pela matriz em 1 ms (1000 Hz), enviando interrupções ao controlador USB sem conflito de teclas.',
    },
    {
      id: 'perif_monitor', x: 1205, y: 432, r: 82, box: [1068, 248, 274, 200],
      tag: 'PERIFÉRICO DE SAÍDA · DISPLAYPORT', nome: 'Monitor Konoha 27" QHD 165Hz', peca: 'Painel IPS · 1ms · Sincronia Adaptativa',
      info: () => '2560×1440 · 165 FPS estáveis',
      desc: 'Recebe o sinal digital da GPU pelo cabo DisplayPort e atualiza a matriz de pixels 165 vezes por segundo para movimentos super fluidos.',
    },
    {
      id: 'perif_mouse', x: 1351, y: 502, r: 58, box: [1322, 504, 58, 20],
      tag: 'PERIFÉRICO DE ENTRADA · ÓPTICO', nome: 'Mouse Gamer Ultraleve 58g', peca: 'Sensor 26.000 DPI · Wireless 2.4 GHz',
      info: () => 'Latência 1 ms · Bateria 100%',
      desc: 'O sensor óptico captura milhares de quadros por segundo da superfície do mousepad para calcular deslocamento preciso sem atraso.',
    },
    {
      id: 'perif_headset', x: 1492, y: 468, r: 72, box: [1450, 388, 84, 136],
      tag: 'ENTRADA E SAÍDA · ÁUDIO DAC', nome: 'Headset Gamer 7.1 + Microfone', peca: 'Drivers 50mm · Suporte RGB',
      info: () => 'Áudio espacial ativo · Mic limpo',
      desc: 'Possui conversor digital-analógico (DAC) que transforma dados binários em ondas sonoras nos drivers de 50mm e digitaliza a voz do microfone.',
    },
  ];
  const ESCADAS = [
    { x: 536, y: 272, w: 34, h: 151 },                       // cabo PCIe trançado (original)
    { x: 545, y: 126, w: 28, h: 146 },                       // cabo 24 pinos (original)
    { x: 442, y: 118, w: 32, h: 154, cond: (m) => m.cooler !== 'removido' }, // grade da ventoinha (novo)
  ];
  const LISTA_HS = Object.keys(HOTSPOTS).map((id) => Object.assign({ id }, HOTSPOTS[id]));

  /* ---------------- Estado ---------------- */
  const J = {
    tela: 'menu', fase: null, etapa: 0, m: null, st: null, ferr: null, inv: [], anim: null, hold: null, escolha: null,
    gt: 0, perto: null, pertoT: 0, raioX: false, pdaAberto: true, celebrar: 0, log: [], cooldown: 0,
    perfilSite: null, ultimoResultado: null, telaVolta: 'menu', faiscaT: 1.5, brilhoT: 0,
    kurama: false, raposaPulo: 0, modoLivre: false, camX: 0,
  };
  const player = {
    x: 455, y: 450, w: 22, h: 36, vx: 0, vy: 0, speed: 3.6, run: 5.4, jump: -8.6,
    noChao: false, naEscada: false, dir: 1, walkFrame: 0, climbFrame: 0, pose: 'idle',
    squash: 0, soltouEscada: 0, piscar: 3, susto: 0, passoAnt: 0,
  };
  function maquinaBase() {
    return {
      ac: true, psu: true, pwrSw: true, on: true, booting: false, bootT: 0, luz: 1, ciclo: -1, posBoot: 99,
      ram: 'ok', ramLatch: 'fechada', ramDiag: false, ramLimpa: false,
      cooler: 'ok', pelicula: false, peliculaVista: false, ihs: 'pasta', pasta: 'ok', pastaQtd: 0, excessoPasta: false, coolerDiag: false,
      temp: 41, tempPico: null, fanRpm: 900,
      gpu: 'ok', gpuDiag: false, ssd: 'ok', ssdDiag: false, testouPower: false, diagPsu: false,
    };
  }
  const termico = (m) => m.pelicula || m.pasta !== 'ok';
  function falhas(m) {
    const f = [];
    if (m.ram !== 'ok') f.push('dram');
    if (m.gpu !== 'ok') f.push('vga');
    if (m.ssd !== 'ok') f.push('boot');
    if (termico(m)) f.push('cpu');
    return f;
  }
  function statusMaquina(m) {
    if (m.booting) return 'INITIALIZING';
    if (!m.on) return 'OFFLINE';
    return falhas(m).length ? 'ERROR' : 'ONLINE';
  }

  /* ---------------- Entrada ---------------- */
  const keys = {};
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    A.iniciar();
    if (J.tela === 'jogando') {
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      if (!e.repeat) teclaJogo(k, e);
      keys[k] = true;
      return;
    }
    teclaTela(k, e);
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    if (J.tela === 'jogando') pausar();
  });
  document.addEventListener('pointerdown', () => A.iniciar(), { capture: true });

  function teclaJogo(k, e) {
    if (k === 'escape' || k === 'p') { pausar(); return; }
    if (k === 'e') { pressionarE(); return; }
    if (k === 'h') { pedirDica(); return; }
    if (k === 'i') { J.raioX = !J.raioX; toast('info', J.raioX ? 'Raio-X ativado' : 'Raio-X desativado', J.raioX ? 'Todos os componentes identificados.' : ''); return; }
    if (k === 'tab') { alternarPda(); return; }
    if (k === 'q') { cicloFerramenta(); return; }
    if (k === ' ' || k === 'w' || k === 'arrowup') { player.puloBuffer = 6; }
    const num = /^Digit([1-6])$/.exec(e.code);
    if (num) selecionarFerramenta(ORDEM_FERRAMENTAS[Number(num[1]) - 1]);
  }

  /* ---------------- Física (fiel ao protótipo, passo fixo de 60 Hz) ---------------- */
  function passoFisica() {
    const p = player, m = J.m;
    const travado = !!(J.anim || J.hold || J.celebrar > 0);
    const plats = PLATAFORMAS.filter((pl) => !pl.cond || pl.cond(m));
    const escs = ESCADAS.filter((es) => !es.cond || es.cond(m));

    p.naEscada = false;
    if (p.soltouEscada > 0) p.soltouEscada--;
    else {
      for (const es of escs) {
        if (p.x + p.w > es.x && p.x < es.x + es.w && p.y + p.h > es.y && p.y < es.y + es.h) { p.naEscada = true; break; }
      }
    }

    const esq = !travado && (keys.a || keys.arrowleft);
    const dir = !travado && (keys.d || keys.arrowright);
    const correr = !!keys.shift;
    const vel = correr ? p.run : p.speed;
    if (esq) { p.vx = -vel; p.dir = -1; p.walkFrame += correr ? 0.44 : 0.25; }
    else if (dir) { p.vx = vel; p.dir = 1; p.walkFrame += correr ? 0.44 : 0.25; }
    else { p.vx *= 0.65; if (Math.abs(p.vx) < 0.1) { p.vx = 0; p.walkFrame = 0; } }

    const cima = !travado && (keys.w || keys.arrowup);
    const baixo = !travado && (keys.s || keys.arrowdown);
    const pulo = !travado && (keys[' '] || (p.puloBuffer > 0 && !p.naEscada));
    if (p.puloBuffer > 0) p.puloBuffer--;
    if (p.naEscada) {
      p.vy = 0;
      if (cima) { p.vy = -3.0; p.climbFrame += 0.2; A.tocar('escalar'); }
      if (baixo) { p.vy = 3.0; p.climbFrame += 0.2; A.tocar('escalar'); }
      if (keys[' '] && !p.puloAnt) { p.vy = p.jump * 0.85; p.soltouEscada = 16; p.naEscada = false; p.puloBuffer = 0; A.tocar('pulo'); }
    } else {
      p.vy += 0.44;
      if ((cima || pulo) && p.noChao) { p.vy = p.jump; p.noChao = false; p.puloBuffer = 0; A.tocar('pulo'); }
    }
    p.puloAnt = !!keys[' '];
    p.vy = Math.min(p.vy, 12);

    const xAntes = p.x;
    p.x += p.vx;
    p.y += p.vy;
    if (p.x < 248) p.x = 248;
    // Parede direita interna: bloqueia acima do duto frontal (y+h < 365) e também no piso inferior (y+h > 435),
    // liberando a passagem secreta exatamente na altura do PSU Shroud (y+h ~ 423)!
    if (xAntes + p.w <= 733 && p.x + p.w > 732 && (p.y + p.h < 365 || p.y + p.h > 435)) {
      p.x = 732 - p.w;
    }
    // Pelo lado externo, impede bater na chapa superior do gabinete acima da abertura do duto
    if (xAntes >= 732 && p.x < 732 && p.y < 330) {
      p.x = 732;
    }
    const limiteDir = J.modoLivre ? 1590 : 992;
    if (p.x + p.w > limiteDir) p.x = limiteDir - p.w;
    if (p.y < 55) p.y = 55;

    const vyAntes = p.vy, estavaNoChao = p.noChao;
    p.noChao = false;
    if (!p.naEscada || p.vy >= 0) {
      for (const pl of plats) {
        if (p.x + p.w - 4 > pl.x && p.x + 4 < pl.x + pl.w && p.y + p.h >= pl.y && p.y + p.h <= pl.y + 16 && p.vy >= 0) {
          p.y = pl.y - p.h; p.vy = 0; p.noChao = true;
        }
      }
    }
    // Rampa contínua no duto frontal (peX 728..788: y 423..526) + bancada direita sólida (peX >= 788: y 526)
    const peX = p.x + p.w / 2;
    if (peX > 728) {
      const ySoloExt = peX >= 788 ? 526 : 423 + ((peX - 728) / 60) * (526 - 423);
      if ((estavaNoChao && p.vy >= 0) || p.y + p.h >= ySoloExt) {
        p.y = ySoloExt - p.h;
        p.vy = 0;
        p.noChao = true;
      }
    } else if (p.y + p.h > 492) {
      // Trava absoluta de piso interno: impossível atravessar o chão do gabinete
      p.y = 492 - p.h;
      p.vy = 0;
      p.noChao = true;
    }
    if (p.noChao && !estavaNoChao && vyAntes > 4) { p.squash = 1; A.tocar('aterrissar'); poeira(p.x + p.w / 2, p.y + p.h, 4); }
    if (p.noChao && Math.abs(p.vx) > 1) {
      const passo = Math.floor(p.walkFrame / Math.PI);
      if (passo !== p.passoAnt) {
        p.passoAnt = passo;
        A.tocar('passo');
        if (correr) poeira(p.x + p.w / 2 - p.dir * 8, p.y + p.h, 2);
      }
    }
    p.squash = Math.max(0, p.squash - 0.09);

    // pose
    if (J.celebrar > 0) p.pose = 'celebrate';
    else if (J.anim || J.hold) p.pose = J.ferr && (ferrReq(etapaAtual()) === J.ferr || (J.anim && J.anim.tipo === 'clean')) ? 'tool' : 'interact';
    else if (p.naEscada && (!p.noChao || p.vy < 0)) p.pose = 'climb';
    else if (!p.noChao) p.pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 0.5) p.pose = correr ? 'run' : 'walk';
    else p.pose = 'idle';
  }

  /* ---------------- Etapas e interação ---------------- */
  const etapaAtual = () => (J.fase ? J.fase.etapas[J.etapa] : null);
  function ferrReq(et) {
    if (!et) return null;
    if (et.id === 'pasta' && J.m.excessoPasta) return 'limpeza';
    return et.tool || null;
  }
  function acaoDe(et) { return et.id === 'pasta' && J.m.excessoPasta ? 'Limpar excesso de pasta' : et.acao; }
  const alvoVisivel = () => save.config.assistencia || (J.st && J.st.dicas >= 2);

  function listaHotspotsAtivos() {
    return J.modoLivre ? LISTA_HS.concat(HOTSPOTS_PERIFERICOS) : LISTA_HS;
  }

  function detectarPerto(dt) {
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    const et = etapaAtual();
    let melhor = null, md = Infinity;
    for (const h of listaHotspotsAtivos()) {
      const d = Math.hypot(px - h.x, py - h.y);
      if (d > h.r) continue;
      const prio = et && et.hs === h.id ? d - 1000 : d;
      if (prio < md) { md = prio; melhor = h; }
    }
    if (melhor !== J.perto) { J.perto = melhor; J.pertoT = 0; } else J.pertoT += dt;
  }

  function pertoDaRaposa() {
    const px = player.x + player.w / 2, py = player.y + player.h;
    return px > 765 && Math.hypot(px - RAPOSA_POS.x, py - RAPOSA_POS.y) < 62;
  }

  function interagirRaposa() {
    J.kurama = !J.kurama;
    J.raposaPulo = 0.55;
    player.dir = RAPOSA_POS.x >= player.x + player.w / 2 ? 1 : -1;
    A.tocar(J.kurama ? 'conquista' : 'ui');
    for (let i = 0; i < 18; i++) {
      const ang = rnd(0, TAU), vel = rnd(0.8, 2.8);
      add({
        t: 'faisca',
        x: player.x + player.w / 2 + rnd(-6, 6),
        y: player.y + player.h / 2 + rnd(-8, 8),
        vx: Math.cos(ang) * vel,
        vy: Math.sin(ang) * vel - 1.2,
        vida: 1,
        dec: rnd(0.02, 0.038),
        cor: i % 3 === 0 ? '#fb923c' : '#ef4444',
        r: rnd(1.4, 2.6),
      });
    }
    if (J.kurama) {
      floatText(player.x + player.w / 2, player.y - 10, 'MANTO KYUUBI!', '#ef4444');
      toast('ok', '🦊 Easter Egg · Nove-Caudas!', 'Chakra vermelho despertado! Você ganhou o brilho e a cauda da Raposa de 9 Caudas.');
    } else {
      toast('info', '🦊 Chakra selado', 'O manto da Raposa de Nove-Caudas foi recolhido.');
    }
  }

  function pressionarE() {
    if (J.tela !== 'jogando' || J.anim || J.hold || J.celebrar > 0 || J.cooldown > 0) return;
    if (pertoDaRaposa()) { interagirRaposa(); return; }
    const h = J.perto;
    if (!h) { toast('info', 'Nada ao alcance', 'Aproxime-se de um componente (pontos holográficos) para interagir.'); return; }
    const et = etapaAtual();
    if (et && et.hs === h.id) {
      const req = ferrReq(et);
      if (req && J.ferr !== req) {
        if (J.ferr) {
          registrarErro(null, h);
          erro('Ferramenta incorreta', `${FERRAMENTAS[J.ferr].nome} não serve para esta etapa. Ela exige: ${FERRAMENTAS[req].nome} (tecla ${ORDEM_FERRAMENTAS.indexOf(req) + 1}).`);
        } else {
          aviso('Ferramenta necessária', `Selecione ${FERRAMENTAS[req].nome} no inventário (tecla ${ORDEM_FERRAMENTAS.indexOf(req) + 1}).`);
        }
        return;
      }
      if (et.id === 'pasta' && J.m.excessoPasta) {
        iniciarAnim({ tipo: 'clean', dur: 1.6, sfx: 'limpeza', fim: () => {
          J.m.excessoPasta = false; J.m.pastaQtd = 0; J.m.ihs = 'limpo';
          toast('ok', 'IHS limpo', 'Agora selecione a pasta térmica (3) e aplique a quantidade certa.');
          log('ok', '<b>Excesso removido</b> — superfície pronta para nova aplicação.');
        } }, h);
        return;
      }
      if (et.tipo === 'escolha') { abrirEscolha(et); return; }
      if (et.tipo === 'segurar' || et.tipo === 'pressionar') {
        J.hold = { et, h, v: et.tipo === 'segurar' ? J.m.pastaQtd : 0 };
        player.dir = h.x >= player.x + player.w / 2 ? 1 : -1;
        return;
      }
      iniciarAnim({ tipo: et.anim, dur: et.dur || 1.2, sfx: et.sfx, para: et.para, et }, h);
      return;
    }
    // Inspeção livre (exploração): nunca conta erro
    const futuro = J.fase.etapas.slice(J.etapa + 1).some((e) => e.hs === h.id);
    A.tocar('scan');
    J.anim = { tipo: 'olhar', t: 0, dur: 0.45, h };
    const textoInfo = J.modoLivre && h.desc ? `${h.info(J.m)} — ${h.desc}` : h.info(J.m) + (futuro ? ' · Siga o diagnóstico: conclua o objetivo atual primeiro.' : '');
    toast('info', h.nome, textoInfo, J.modoLivre ? 5200 : 3800);
  }

  function iniciarAnim(cfg, h) {
    J.anim = Object.assign({ t: 0, h, tocou: false }, cfg);
    player.dir = h.x >= player.x + player.w / 2 ? 1 : -1;
    player.vx = 0;
    if (cfg.tipo === 'boot') iniciarBoot();
    else if (cfg.tipo === 'inspect') A.tocar('scan');
  }

  const SFX_MOMENTO = { plug: 0.72, pins: 0.75, unplug: 0.4, switch: 0.45, latch: 0.5, latch_click: 0.5, ram_out: 0.2, press: 0.3, mount: 0.85, lift: 0.3, peel: 0.1, clean: 0.05, screw_out: 0, screw_in: 0 };

  function atualizarAnim(dt) {
    const a = J.anim;
    if (!a) return;
    a.t += dt;
    const p = a.t / a.dur;
    if (a.sfx && !a.tocou && p >= (SFX_MOMENTO[a.tipo] ?? 0)) {
      a.tocou = true;
      A.tocar(a.sfx);
      if (a.sfx === 'parafuso') setTimeout(() => J.anim === a && A.tocar('parafuso'), a.dur * 450);
      if (a.tipo === 'plug' || a.tipo === 'pins' || a.tipo === 'latch_click') faiscasOk(a.h.x, a.h.y, 8);
    }
    if (a.tipo === 'clean' && Math.random() < 0.35) poeira(a.h.x + rnd(-10, 10), a.h.y + rnd(-6, 6), 1);
    if (a.t >= a.dur) {
      J.anim = null;
      if (a.fim) a.fim();
      else if (a.et) {
        if (a.tipo === 'boot' && falhas(J.m).length) {
          registrarErro(null, a.h);
          erro('O sistema ainda apresenta falhas', 'Volte ao diagnóstico: alguma etapa não foi resolvida.');
          return;
        }
        concluirEtapa(a.et, a.h);
      }
    }
  }

  function concluirEtapa(et, h) {
    const m = J.m;
    et.apply(m);
    if (et.ganha) {
      if (!J.inv.includes(et.ganha)) J.inv.push(et.ganha);
      J.ferr = et.ganha;
      toast('ok', 'Item adicionado', `${FERRAMENTAS[et.ganha].nome} pronto para uso.`);
    }
    J.etapa++;
    const falha = !!et.falha;
    A.tocar(falha ? 'falha_boot' : 'sucesso');
    if (h) {
      if (falha) floatText(h.x, h.y - 24, 'SEM RESPOSTA', '#fbbf24');
      else { floatText(h.x, h.y - 24, '✓ ' + (et.id === 'testar' ? 'SISTEMA OK' : 'OK'), '#4ade80'); faiscasOk(h.x, h.y, 14); }
    }
    log(falha ? 'aviso' : 'ok', `<b>${esc(et.acao)}</b> — ${esc(et.aprendizado)}`);
    toast(falha ? 'aviso' : 'ok', (falha ? '⚠ ' : '✓ ') + et.acao, et.aprendizado, 6500);
    const obj = $('pdaObj');
    obj.classList.remove('flash'); void obj.offsetWidth; obj.classList.add('flash');
    J.cooldown = 0.3;
    if (J.etapa >= J.fase.etapas.length) {
      J.celebrar = 2.4;
      setTimeout(() => A.tocar('missao'), 350);
      for (let i = 0; i < 70; i++) confete();
    } else salvarProgresso();
  }

  function registrarErro(flag, h) {
    J.st.erros++;
    if (flag) J.st[flag] = false;
    A.tocar('erro');
    player.susto = 0.5;
    const alvo = h || J.perto;
    if (alvo) floatText(alvo.x, alvo.y - 24, '✗', '#f87171');
  }

  function atualizarHold(dt) {
    const hd = J.hold;
    if (!hd) return;
    if (!keys.e) { finalizarHold(); return; }
    hd.v += dt * (hd.et.vel || 40);
    if (hd.et.tipo === 'segurar') { J.m.pastaQtd = hd.v; A.tocar('pasta'); }
    if (hd.v >= 100) finalizarHold();
  }
  function finalizarHold() {
    const { et, h, v } = J.hold;
    J.hold = null;
    if (et.tipo === 'pressionar') {
      if (v >= 100) concluirEtapa(et, h);
      else if (v > 6) aviso('Encaixe incompleto', 'A memória não está totalmente encaixada. Segure E até as travas fecharem com o clique.');
      return;
    }
    const [a, b] = et.zona;
    if (v < 6) return;
    if (v < a) { aviso('Pouca pasta', 'Ficariam bolhas de ar entre o IHS e o cooler. Segure E de novo para completar a gota.'); return; }
    if (v > b) {
      J.m.excessoPasta = true;
      registrarErro(et.flag, h);
      erro('Excesso de pasta!', 'Ela transbordaria pelas bordas do IHS e sujaria o soquete. Limpe com o kit de limpeza (4) e aplique de novo.');
      return;
    }
    J.m.pastaQtd = v;
    concluirEtapa(et, h);
  }

  function pedirDica() {
    if (!J.st || J.st.dicas >= 3) return;
    J.st.dicas++;
    A.tocar('dica');
    toast('aviso', `Dica ${J.st.dicas}/3`, J.fase.dicas[J.st.dicas - 1], 7000);
    if (J.st.dicas === 2 && !save.config.assistencia) log('aviso', '<b>Assistência</b> — o componente-alvo agora pisca em laranja.');
    atualizarHUD(true);
  }

  /* ---------------- Escolhas (desafios de conhecimento) ---------------- */
  function abrirEscolha(et) {
    J.tela = 'escolha';
    J.escolha = { et, resolvida: false };
    for (const k in keys) keys[k] = false;
    const ops = et.opcoes.map((o, i) => `<button class="btn opcao" data-acao="opcao" data-arg="${i}"><kbd>${i + 1}</kbd>${esc(o.txt)}</button>`).join('');
    mostrarOverlay(`<div class="janela painel" style="border-left:3px solid var(--orange)">
      <div class="eyebrow">DESAFIO TÉCNICO · ${esc(J.fase.nome)}</div>
      <h2>${esc(et.obj)}</h2>
      <p>${esc(et.pergunta)}</p>
      <div class="opcoes">${ops}</div>
      <div class="retorno" id="retorno"></div>
      <div class="acoes"><button class="btn prim" id="btnContinuarEscolha" data-acao="continuarEscolha" style="display:none">Continuar <kbd>Enter</kbd></button></div>
    </div>`, true);
  }
  function escolherOpcao(i) {
    const ec = J.escolha;
    if (!ec || ec.resolvida) return;
    const op = ec.et.opcoes[i];
    if (!op) return;
    const btn = document.querySelector(`.opcao[data-arg="${i}"]`);
    if (!btn || btn.disabled) return;
    const ret = $('retorno');
    if (op.ok) {
      ec.resolvida = true;
      btn.classList.add('certa');
      document.querySelectorAll('.opcao').forEach((b) => { b.disabled = true; });
      ret.className = 'retorno vis ok';
      ret.innerHTML = `<b>${esc(op.msg)}</b><br>${esc(ec.et.aprendizado)}`;
      A.tocar('sucesso');
      const c = $('btnContinuarEscolha');
      c.style.display = '';
      c.focus();
    } else {
      btn.classList.add('errada');
      btn.disabled = true;
      registrarErro(ec.et.flag);
      ret.className = 'retorno vis erro';
      ret.textContent = op.msg;
    }
  }
  function continuarEscolha() {
    const ec = J.escolha;
    if (!ec || !ec.resolvida) return;
    J.escolha = null;
    esconderOverlay();
    J.tela = 'jogando';
    concluirEtapa(ec.et, HOTSPOTS[ec.et.hs]);
  }

  /* ---------------- Inventário ---------------- */
  function selecionarFerramenta(id) {
    if (!id || !J.inv.includes(id)) return;
    J.ferr = J.ferr === id ? null : id;
    A.tocar('ui');
    atualizarInventario(true);
  }
  function cicloFerramenta() {
    const disp = ORDEM_FERRAMENTAS.filter((f) => J.inv.includes(f));
    if (!disp.length) return;
    const i = disp.indexOf(J.ferr);
    J.ferr = i === disp.length - 1 ? null : disp[i + 1];
    A.tocar('ui');
    atualizarInventario(true);
  }

  /* ---------------- Simulação da máquina ---------------- */
  function iniciarBoot() {
    const m = J.m;
    m.on = true; m.booting = true; m.bootT = 0; m.posBoot = 0;
    A.tocar('ligar');
  }
  function atualizarMaquina(dt) {
    const m = J.m;
    if (m.booting) {
      m.bootT += dt;
      m.luz = Math.min(1, m.bootT / 2.2);
      m.ciclo = Math.floor(m.bootT / 0.6) % 4;
      if (m.bootT >= 2.8) {
        m.booting = false; m.ciclo = -1;
        A.tocar(falhas(m).length ? 'falha_boot' : 'post_ok');
      }
    } else {
      m.luz += ((m.on ? 1 : 0) - m.luz) * Math.min(1, dt * 3);
      if (m.on) m.posBoot += dt;
    }
    const alvoFan = !m.on ? 0 : m.booting ? 1600 : termico(m) && m.temp > 80 ? 2400 : m.temp > 60 ? 1400 : 900;
    m.fanRpm += (alvoFan - m.fanRpm) * Math.min(1, dt * (alvoFan > m.fanRpm ? 1.4 : 0.5));
    const alvoT = !m.on ? 27 : termico(m) ? 97.5 : 42;
    const taxa = !m.on ? 0.06 : termico(m) ? 0.25 : 0.5;
    m.temp += (alvoT - m.temp) * Math.min(1, dt * taxa);
    if (m.on && termico(m)) m.tempPico = Math.max(m.tempPico || 0, Math.round(m.temp));

    // faíscas estilizadas no conector PCIe mal encaixado (fase 4)
    if (m.on && m.gpu === 'solto') {
      J.faiscaT -= dt;
      if (J.faiscaT <= 0) {
        J.faiscaT = rnd(0.9, 2.2);
        for (let i = 0; i < 7; i++) faisca(556 + rnd(-6, 6), 298);
        A.tocar('faisca');
      }
    }
  }

  /* ---------------- Partículas ---------------- */
  const parts = [];
  const MAX_PARTS = 260;
  function add(p) { if (parts.length < MAX_PARTS) parts.push(p); }
  function faiscasOk(x, y, n) { for (let i = 0; i < n; i++) add({ t: 'ok', x, y, vx: rnd(-1.5, 1.5), vy: rnd(-2.2, -0.4), vida: 1, dec: 0.025, cor: Math.random() > 0.3 ? '#2dd4bf' : '#ff6a13', r: 2.2 }); }
  function faisca(x, y) { add({ t: 'faisca', x, y, vx: rnd(-2.2, 2.2), vy: rnd(-2.8, -0.5), vida: 1, dec: rnd(0.04, 0.07), cor: Math.random() > 0.5 ? '#fde047' : '#fb923c', r: 1.4 }); }
  function poeira(x, y, n) { for (let i = 0; i < n; i++) add({ t: 'poeira', x, y, vx: rnd(-0.6, 0.6), vy: rnd(-0.8, -0.1), vida: 1, dec: 0.02, cor: '#cbd5e1', r: rnd(1, 2) }); }
  function confete() {
    const cores = ['#ff6a13', '#2dd4bf', '#fbbf24', '#a78bfa', '#f472b6', '#4ade80'];
    add({ t: 'confete', x: rnd(270, 720), y: rnd(60, 120), vx: rnd(-1.2, 1.2), vy: rnd(-1, 1.5), vida: 1, dec: 0.006, cor: cores[(Math.random() * cores.length) | 0], r: rnd(2, 3.5), rot: rnd(0, TAU), vr: rnd(-0.2, 0.2) });
  }
  const floats = [];
  function floatText(x, y, txt, cor) { floats.push({ x, y, txt, cor, vida: 1 }); }

  function atualizarParticulas() {
    const m = J.m;
    if (save.config.particulas && m) {
      // fluxo de ar: entrada frontal → exaustão traseira, proporcional à rotação
      if (m.fanRpm > 150 && Math.random() < m.fanRpm / 5000) {
        add({ t: 'ar', x: 712, y: rnd(120, 410), vx: -(1.2 + m.fanRpm / 900), vy: 0, vida: 1, dec: 0, cor: '#e0f2fe', fase: rnd(0, TAU) });
      }
      // poeira em suspensão sob a lanterna quando o PC está desligado
      if (!m.on && Math.random() < 0.05) {
        add({ t: 'mote', x: player.x + rnd(-110, 110), y: player.y + rnd(-90, 60), vx: rnd(-0.12, 0.12), vy: rnd(-0.15, 0.05), vida: 1, dec: 0.004, cor: '#e2e8f0', r: rnd(0.6, 1.4) });
      }
      // bolhas sutis de chakra vermelho subindo quando o Manto da Nove-Caudas está ativo
      if (J.kurama && Math.random() < 0.28) {
        add({
          t: 'poeira',
          x: player.x + player.w / 2 + rnd(-9, 9),
          y: player.y + rnd(8, player.h - 2),
          vx: rnd(-0.22, 0.22),
          vy: rnd(-0.85, -0.35),
          vida: 0.95,
          dec: rnd(0.025, 0.042),
          cor: Math.random() < 0.35 ? '#fb923c' : '#ef4444',
          r: rnd(1.2, 2.5),
        });
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.t === 'ar') {
        p.x += p.vx; p.y += Math.sin(p.x * 0.03 + p.fase) * 0.35;
        if (p.x > 380 && p.x < 480 && p.y > 115 && p.y < 265) p.x += p.vx * 0.4; // aceleração ao cruzar o dissipador
        if (p.x < 262) p.vida = 0;
      } else {
        p.x += p.vx; p.y += p.vy;
        if (p.t === 'faisca') p.vy += 0.15;
        if (p.t === 'confete') { p.vy += 0.03; p.vx *= 0.99; p.rot += p.vr; }
        if (p.t === 'poeira') p.vx *= 0.98;
        p.vida -= p.dec;
      }
      if (p.vida <= 0) parts.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].y -= 0.5; floats[i].vida -= 0.014; if (floats[i].vida <= 0) floats.splice(i, 1); }
  }

  /* =====================================================================
   * RENDERIZAÇÃO
   * ===================================================================== */
  function placa(x, y, w, h) {
    ctx.fillStyle = '#111418';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.lineWidth = 1;
    for (let i = 4; i < h; i += 9) { ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + w * 0.6, y + i); ctx.lineTo(x + w * 0.6 + 6, y + i + 4); ctx.stroke(); }
  }
  function rr(x, y, w, h, r, fill, stroke) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function glow(x, y, r, cor, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor.replace('A', a));
    g.addColorStop(1, cor.replace('A', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ----- Detalhes físicos sobre o cenário ----- */
  function desenharFonte(m) {
    // entrada AC + cabo de força saindo pela traseira
    rr(310, 446, 20, 18, 2, '#0b0c0e', '#2b2f36');
    if (m.ac) {
      ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(312, 456); ctx.bezierCurveTo(280, 470, 262, 500, 236, 520); ctx.stroke();
      ctx.strokeStyle = 'rgba(148,163,184,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(312, 454); ctx.bezierCurveTo(280, 468, 262, 498, 236, 518); ctx.stroke();
      rr(307, 447, 22, 18, 2, '#151719', '#3a3f47');
    } else {
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(315, 452, 2, 6); ctx.fillRect(319, 452, 2, 6); ctx.fillRect(323, 452, 2, 6);
    }
    // chave I/O
    rr(291, 448, 14, 20, 2, '#0d0e10', '#3a3f47');
    ctx.fillStyle = m.psu ? '#2a2d33' : '#1a1c20';
    ctx.fillRect(293, m.psu ? 450 : 458, 10, 8);
    ctx.font = 'bold 6px "JetBrains Mono", monospace';
    ctx.fillStyle = m.psu ? '#e2e8f0' : '#64748b'; ctx.fillText('I', 296.5, 456);
    ctx.fillStyle = m.psu ? '#64748b' : '#e2e8f0'; ctx.fillText('O', 295.5, 465);
  }

  function desenharPainelFrontal(m) {
    // header F_PANEL
    rr(487, 379, 28, 13, 1.5, '#0a0b0d', '#2b2f36');
    ctx.fillStyle = '#c9a227';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) ctx.fillRect(490 + i * 5, 382 + j * 5, 2, 2);
    ctx.font = '5px "JetBrains Mono", monospace'; ctx.fillStyle = '#64748b'; ctx.fillText('F_PANEL', 488, 377);
    // fios do painel frontal até o botão
    const fimX = m.pwrSw ? 491 : 520, fimY = m.pwrSw ? 384 : 410;
    ['#e5e7eb', '#111827'].forEach((c, k) => {
      ctx.strokeStyle = c; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(737, 400 + k); ctx.bezierCurveTo(690, 405 + k, 600, 398 + k, fimX + 6, fimY + 2 + k); ctx.stroke();
    });
    rr(fimX, fimY - 1, 10, 6, 1, '#101114', '#4b5563');
    ctx.font = '4px "JetBrains Mono", monospace'; ctx.fillStyle = '#9ca3af'; ctx.fillText('PW', fimX + 1.5, fimY + 3.5);
    // botão Power no frontal do gabinete
    rr(735, 382, 15, 32, 3, '#14171c', '#2c323b');
    ctx.strokeStyle = m.on ? '#e2e8f0' : '#64748b'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(742.5, 393, 3.5, -Math.PI * 0.3, Math.PI * 1.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(742.5, 388.5); ctx.lineTo(742.5, 392.5); ctx.stroke();
  }

  function desenharMemorias(m) {
    // A1 e B1 vazios (o PC tem 2 pentes, em A2 e B2)
    [[481, 'A1'], [512, 'B1']].forEach(([x]) => {
      placa(x, 117, 12, 152);
      rr(x + 3, 121, 6, 144, 1, '#050506', '#24272c');
      ctx.fillStyle = '#3f4650'; ctx.fillRect(x + 2, 116, 8, 4); ctx.fillRect(x + 2, 266, 8, 4);
    });
    // B2 (x 527..539)
    if (m.ram !== 'ok') {
      placa(526, 117, 14, 152);
      rr(530, 121, 6, 144, 1, '#050506', '#24272c');
      if (m.ram === 'solta') {
        ctx.save(); ctx.translate(533, 190); ctx.rotate(0.035); ctx.translate(-533, -190);
        bgRegiao(527, 119, 12, 149, 527, 111);
        ctx.restore();
        if (m.on || m.ramDiag) { ctx.strokeStyle = 'rgba(245,158,11,0.75)'; ctx.lineWidth = 1; ctx.strokeRect(526.5, 110.5, 13, 151); }
      }
      // travas abertas
      ctx.fillStyle = '#6b7280';
      const ab = m.ramLatch !== 'fechada';
      ctx.save(); ctx.translate(533, 118); ctx.rotate(ab ? -0.6 : 0); ctx.fillRect(-1.5, -6, 3, 6); ctx.restore();
      ctx.save(); ctx.translate(533, 268); ctx.rotate(ab ? 0.6 : 0); ctx.fillRect(-1.5, 0, 3, 6); ctx.restore();
    }
    ctx.font = '5px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(148,163,184,0.55)';
    ['A1', 'A2', 'B1', 'B2'].forEach((s, i) => ctx.fillText(s, 482 + i * 15.3, 276));
  }

  function desenharCooler(m) {
    if (m.cooler === 'removido') {
      placa(372, 108, 106, 164);
      // soquete + IHS
      rr(388, 166, 46, 46, 3, '#1c1f24', '#3b4048');
      const g = ctx.createLinearGradient(394, 172, 428, 206);
      g.addColorStop(0, '#d7dbe0'); g.addColorStop(0.5, '#a9afb7'); g.addColorStop(1, '#c9ced4');
      rr(394, 172, 34, 34, 2, g);
      ctx.font = 'bold 4.5px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(30,41,59,0.6)'; ctx.fillText('KONOHA', 402, 191);
      if (m.ihs === 'pasta_velha') {
        ctx.fillStyle = 'rgba(120,128,138,0.85)';
        ctx.beginPath(); ctx.ellipse(411, 189, 13, 11, 0.3, 0, TAU); ctx.fill();
      }
      const q = J.hold && J.hold.et.id === 'pasta' ? J.hold.v : m.pastaQtd;
      if (q > 0 && m.ihs !== 'pasta_velha') {
        const r = Math.sqrt(q) * 1.45;
        ctx.fillStyle = m.excessoPasta ? 'rgba(160,166,175,0.95)' : 'rgba(150,156,165,0.95)';
        ctx.beginPath(); ctx.arc(411, 189, Math.min(r, 22), 0, TAU); ctx.fill();
        if (m.excessoPasta) { ctx.strokeStyle = '#f87171'; ctx.setLineDash([2, 2]); ctx.strokeRect(392, 170, 38, 38); ctx.setLineDash([]); }
      }
      // furos de fixação
      ctx.fillStyle = '#0b0c0e';
      [[380, 158], [442, 158], [380, 220], [442, 220]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill(); });
      ctx.font = '6px "JetBrains Mono", monospace'; ctx.fillStyle = '#64748b'; ctx.fillText('LGA SOCKET', 392, 226);
    } else if (m.cooler === 'solto') {
      ctx.fillStyle = '#fbbf24';
      [[383, 262], [437, 262]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill(); });
    }
  }

  function desenharGpuConector(m) {
    if (m.gpu === 'solto') {
      bgRegiao(538, 282, 40, 18, 539, 277);
      ctx.strokeStyle = m.on ? 'rgba(251,146,60,0.95)' : 'rgba(245,158,11,0.6)';
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(540, 296); ctx.lineTo(576, 296); ctx.stroke();
    } else if (m.gpu === 'removido') {
      ctx.fillStyle = '#16181c'; ctx.fillRect(537, 280, 42, 22);
      rr(543, 292, 28, 8, 1, '#08090a', '#30343b');
      ctx.fillStyle = '#1f2937';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ctx.fillRect(545 + i * 6.5, 293.5 + j * 3, 4, 2);
      // cabo solto pendurado
      ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(556, 330); ctx.quadraticCurveTo(585, 322, 590, 306); ctx.stroke();
      rr(582, 296, 18, 11, 1.5, '#0b0b0c', '#3f4650');
    } else if (m.gpu === 'conectado') {
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(558, 289, 1.8, 0, TAU); ctx.fill();
    }
  }

  function desenharArmazenamento(m) {
    // portas SATA na placa-mãe
    rr(517, 361, 18, 18, 1.5, '#0b0c0e', '#2b2f36');
    ctx.fillStyle = '#1e293b'; ctx.fillRect(520, 364, 12, 5); ctx.fillRect(520, 371, 12, 5);
    ctx.font = '4.5px "JetBrains Mono", monospace'; ctx.fillStyle = '#64748b'; ctx.fillText('SATA', 518, 359);
    // SSD 2,5" sobre o shroud
    const g = ctx.createLinearGradient(0, 401, 0, 415);
    g.addColorStop(0, '#30353d'); g.addColorStop(1, '#16191d');
    rr(602, 402, 64, 13, 2, g, '#3b4250');
    ctx.fillStyle = '#ff6a13'; ctx.fillRect(608, 406, 18, 2);
    ctx.font = 'bold 5px "JetBrains Mono", monospace'; ctx.fillStyle = '#cbd5e1'; ctx.fillText('KONOHA SSD 1TB', 610, 413);
    const atv = m.on && m.ssd === 'ok' && (m.booting || Math.sin(J.gt * 23) > 0.4);
    ctx.fillStyle = atv ? '#38bdf8' : '#1e293b'; ctx.fillRect(660, 405, 3, 2);
    // cabo de energia SATA (preto, vem do shroud)
    ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(666, 411); ctx.quadraticCurveTo(690, 412, 700, 423); ctx.stroke();
    // cabo de dados SATA (vermelho)
    const vermelho = '#b91c1c';
    ctx.lineWidth = 2; ctx.strokeStyle = vermelho;
    if (m.ssd === 'ok') {
      ctx.beginPath(); ctx.moveTo(666, 406); ctx.bezierCurveTo(700, 392, 600, 372, 533, 367); ctx.stroke();
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(527, 364, 7, 5);
    } else if (m.ssd === 'quebrado' || m.ssd === 'ssd') {
      ctx.beginPath(); ctx.moveTo(666, 406); ctx.bezierCurveTo(690, 396, 620, 386, 598, 400); ctx.stroke();
      rr(592, 398, 8, 6, 1, m.ssd === 'quebrado' ? '#7f1d1d' : '#b91c1c');
      if (m.ssd === 'quebrado') { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(592, 397); ctx.lineTo(589, 394); ctx.stroke(); }
    }
  }

  function desenharDebugLeds(m) {
    const nomes = ['CPU', 'DRAM', 'VGA', 'BOOT'];
    const f = m.on && !m.booting ? falhas(m) : [];
    const mapa = { cpu: 0, dram: 1, vga: 2, boot: 3 };
    const acesos = new Set(f.filter((x) => x !== 'cpu').map((x) => mapa[x]));
    ctx.font = '4.5px "JetBrains Mono", monospace';
    nomes.forEach((n, i) => {
      const y = 132 + i * 8;
      const on = (m.booting && m.ciclo === i) || acesos.has(i);
      const piscando = i === 2 && m.gpu === 'solto' ? Math.sin(J.gt * 10) > 0 : true;
      ctx.fillStyle = on && piscando ? '#f59e0b' : '#2a2d33';
      ctx.fillRect(549, y, 4, 3);
      if (on && piscando) glow(551, y + 1.5, 9, 'rgba(245,158,11,A)', 0.5);
      ctx.fillStyle = 'rgba(148,163,184,0.6)'; ctx.fillText(n, 555, y + 3);
    });
    // LED de standby (5VSB)
    if (m.psu) { ctx.fillStyle = '#22c55e'; ctx.fillRect(470, 352, 3, 2); glow(471.5, 353, 8, 'rgba(34,197,94,A)', 0.55); }
  }

  /* ----- Iluminação e efeitos ambientais ----- */
  function desenharIluminacao(m) {
    const escuro = m.psu ? 0.26 : 0.44;
    const a = escuro * (1 - m.luz);
    if (a > 0.01) {
      ctx.fillStyle = `rgba(5, 8, 17, ${a})`;
      ctx.fillRect(235, 42, 540, 470);
      // lanterna/visor do técnico (protótipo original)
      const g = ctx.createRadialGradient(player.x + player.w / 2, player.y + 10, 12, player.x + player.w / 2, player.y + 10, 130);
      g.addColorStop(0, `rgba(45, 212, 191, ${0.14 * (1 - m.luz)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(235, 42, 540, 470);
    }
    if (m.luz > 0.01) {
      const g2 = ctx.createRadialGradient(460, 260, 30, 460, 260, 260);
      g2.addColorStop(0, `rgba(255, 106, 19, ${0.12 * m.luz})`);
      g2.addColorStop(0.6, `rgba(45, 212, 191, ${0.07 * m.luz})`);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(235, 42, 540, 470);
    }
    if (statusMaquina(m) === 'ERROR') {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.035 + 0.03 * Math.sin(J.gt * 3)})`;
      ctx.fillRect(235, 42, 540, 470);
    }
  }

  function desenharEmissivos(m) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // ventoinhas: listras de movimento (vistas de perfil)
    if (m.fanRpm > 30) {
      const vel = m.fanRpm / 60;
      ctx.strokeStyle = `rgba(203, 213, 225, ${Math.min(0.12, m.fanRpm / 16000)})`;
      ctx.lineWidth = 1;
      const faixas = [[258, 140, 30, 180], [700, 118, 24, 300], [440, 122, 34, 142]];
      for (const [x, y, w, h] of faixas) {
        const off = (J.gt * vel * 4) % 12;
        for (let yy = y + off; yy < y + h; yy += 12) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy + 3); ctx.stroke(); }
      }
    }
    // RGB (opcional)
    if (save.config.rgb && m.luz > 0.05) {
      const hue = (J.gt * 40) % 360;
      const a = 0.16 * m.luz;
      const gF = ctx.createLinearGradient(0, 110, 0, 420);
      gF.addColorStop(0, `hsla(${hue}, 90%, 60%, ${a})`);
      gF.addColorStop(0.5, `hsla(${(hue + 120) % 360}, 90%, 60%, ${a})`);
      gF.addColorStop(1, `hsla(${(hue + 240) % 360}, 90%, 60%, ${a})`);
      ctx.fillStyle = gF; ctx.fillRect(699, 110, 26, 312);
      ctx.fillStyle = `hsla(${hue}, 90%, 60%, ${a * 1.4})`;
      ctx.fillRect(497, 118, 10, 3);
      if (m.ram === 'ok') ctx.fillRect(528, 118, 10, 3);
    }
    // LED da GPU (só com alimentação estável)
    if (m.on && !m.booting && m.gpu === 'ok') {
      const gG = ctx.createLinearGradient(300, 0, 530, 0);
      gG.addColorStop(0, 'rgba(45,212,191,0)'); gG.addColorStop(0.5, `rgba(45,212,191,${0.55 * m.luz})`); gG.addColorStop(1, 'rgba(45,212,191,0)');
      ctx.fillStyle = gG; ctx.fillRect(300, 296, 230, 2);
    } else if (m.on && m.gpu === 'solto' && Math.random() > 0.6) {
      ctx.fillStyle = 'rgba(45,212,191,0.25)'; ctx.fillRect(300, 296, 230, 2);
    }
    // LED do botão Power
    if (m.on) glow(742.5, 406, 7, 'rgba(226,232,240,A)', 0.8);
    else if (m.psu) glow(742.5, 406, 6, 'rgba(245,158,11,A)', 0.35 + 0.3 * Math.sin(J.gt * 2.5));
    // brilho especular discreto que percorre as aletas e a GPU
    if (m.luz > 0.5) {
      const ciclo = (J.gt % 7) / 7;
      if (ciclo < 0.25 && m.cooler !== 'removido') {
        const x = lerp(370, 480, ciclo / 0.25);
        const gS = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
        gS.addColorStop(0, 'rgba(255,255,255,0)'); gS.addColorStop(0.5, 'rgba(255,255,255,0.07)'); gS.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gS; ctx.fillRect(x - 14, 115, 28, 150);
      }
    }
    ctx.restore();

    // calor próximo ao processador (superaquecimento)
    if (m.temp > 72 && m.cooler !== 'removido') {
      const k = clamp((m.temp - 72) / 25, 0, 1);
      glow(410, 200, 70, 'rgba(239,68,68,A)', 0.14 * k);
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.22 * k})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const bx = 382 + i * 15;
        ctx.beginPath();
        for (let y = 262; y > 96; y -= 6) {
          const x = bx + Math.sin(y * 0.09 + J.gt * 4 + i) * 3;
          if (y === 262) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function desenharParticulas() {
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, p.vida);
      if (p.t === 'ar') {
        ctx.strokeStyle = 'rgba(224,242,254,0.16)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 5, p.y); ctx.stroke();
      } else if (p.t === 'mote') {
        const d = Math.hypot(p.x - player.x, p.y - player.y);
        ctx.globalAlpha = Math.max(0, p.vida) * clamp(1 - d / 140, 0, 0.7);
        ctx.fillStyle = p.cor; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      } else if (p.t === 'confete') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.cor; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
      } else {
        ctx.fillStyle = p.cor; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        if (p.t === 'faisca') { ctx.globalAlpha *= 0.4; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, TAU); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ----- Guias de plataforma e hotspots (estilo original) ----- */
  function desenharGuias(m) {
    if (!save.config.guias) return;
    PLATAFORMAS.forEach((p) => {
      if (!p.visivel || (p.cond && !p.cond(m))) return;
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y); ctx.stroke();
    });
    ESCADAS.forEach((e) => {
      if (e.cond && !e.cond(m)) return;
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.25)'; ctx.setLineDash([4, 4]);
      ctx.strokeRect(e.x, e.y, e.w, e.h); ctx.setLineDash([]);
    });
  }

  function desenharDestaque(h) {
    const [x, y, w, hh] = h.box;
    const a = 0.35 + 0.25 * Math.sin(J.gt * 4);
    ctx.save();
    ctx.shadowColor = '#2dd4bf'; ctx.shadowBlur = 10;
    ctx.strokeStyle = `rgba(45, 212, 191, ${a})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, hh + 6, 4); ctx.stroke();
    ctx.restore();
  }

  function desenharHotspot(h) {
    const et = etapaAtual();
    const alvo = et && et.hs === h.id && alvoVisivel();
    const perto = J.perto === h;
    const pulse = Math.sin(J.gt * 4) * 3;
    const cor = alvo ? '#ff6a13' : '#2dd4bf';
    const corGlow = alvo ? 'rgba(255, 106, 19, 0.35)' : perto ? 'rgba(45, 212, 191, 0.35)' : 'rgba(45, 212, 191, 0.2)';
    ctx.save();
    ctx.beginPath();
    ctx.arc(h.x, h.y, (perto ? 14 : 12) + (alvo || perto ? pulse : 0), 0, TAU);
    ctx.fillStyle = corGlow; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = cor; ctx.globalAlpha = perto || alvo ? 1 : 0.75; ctx.stroke();
    ctx.beginPath(); ctx.arc(h.x, h.y, 4.5, 0, TAU);
    ctx.fillStyle = alvo || perto ? '#fff' : cor; ctx.fill();
    ctx.restore();
    if (J.raioX) rotuloCanvas(h);
  }

  // Caixa de identificação no estilo do protótipo (modo raio-X)
  function rotuloCanvas(h) {
    const boxW = 118, boxH = 40;
    let bx = h.x + 18;
    const maxR = (J.modoLivre ? 1620 : 1010);
    if (bx + boxW > maxR) bx = h.x - 18 - boxW;
    const by = h.y - 20;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(h.x + (bx > h.x ? 12 : -12), h.y); ctx.lineTo(bx > h.x ? bx : bx + boxW, h.y);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)'; ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2dd4bf'; ctx.font = 'bold 8px "JetBrains Mono", monospace'; ctx.fillText(h.tag, bx + 7, by + 12);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 8.5px "Inter", sans-serif'; ctx.fillText(h.nome.slice(0, 24), bx + 7, by + 24);
    ctx.fillStyle = '#94a3b8'; ctx.font = '7px "JetBrains Mono", monospace'; ctx.fillText(h.info(J.m).slice(0, 30), bx + 7, by + 35);
    ctx.restore();
  }

  /* ----- Personagem: ninja técnico com animações ----- */
  function desenharFerramentaNaMao(x, y, id, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    const giro = J.anim && /screw/.test(J.anim.tipo) ? Math.sin(J.gt * 18) * 0.5 : 0;
    ctx.rotate(-0.5 + giro);
    if (id === 'philips') { ctx.fillStyle = '#ff6a13'; ctx.fillRect(-1.8, -2, 3.6, 6); ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-0.7, -10, 1.4, 8); }
    else if (id === 'pasta') { ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-1.6, -9, 3.2, 10); ctx.fillStyle = '#94a3b8'; ctx.fillRect(-0.6, -12, 1.2, 3); }
    else if (id === 'limpeza') { ctx.fillStyle = '#f1f5f9'; ctx.fillRect(-4, -4, 8, 5); }
    else if (id === 'cabo_pcie' || id === 'cabo_forca') { ctx.fillStyle = '#111'; ctx.fillRect(-3, -6, 6, 6); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, 8); ctx.stroke(); }
    else if (id === 'cabo_sata') { ctx.fillStyle = '#b91c1c'; ctx.fillRect(-3, -4, 6, 4); ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, 8); ctx.stroke(); }
    ctx.restore();
  }

  /* ----- Easter Egg: Raposinha 2D de 9 Caudas na bancada direita ----- */
  function desenharRaposaEasterEgg() {
    const fx = RAPOSA_POS.x, fy = RAPOSA_POS.y, t = J.gt;
    const resp = Math.sin(t * 2.3); // respiração suave
    const sway = Math.sin(t * 1.35) * 1.15; // balançadinha 2D disfarçada
    const pulinho = J.raposaPulo > 0 ? -Math.sin((J.raposaPulo / 0.55) * Math.PI) * 10 : 0;
    const perto = J.tela === 'jogando' && pertoDaRaposa();

    ctx.save();
    // Brilho ambiente bem discreto na bancada para dar charme na penumbra
    glow(fx + 4, fy - 14, J.kurama ? 44 : 28, 'rgba(239, 68, 68, A)', J.kurama ? 0.24 : 0.09);

    // Sombra da raposinha na bancada
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1, 15 - resp * 0.6, 3.5, 0, 0, TAU);
    ctx.fill();

    // Transformação de respiração 2D (squash & stretch bem suave) + balancinho
    const sy = 1 + resp * 0.042;
    const sx = 1 - resp * 0.026;
    ctx.translate(fx + sway * 0.4, fy + pulinho);
    ctx.scale(sx, sy);

    // 9 CAUDAS em leque atrás do corpinho (ondulando suavemente fora de fase)
    for (let i = 0; i < 9; i++) {
      const frac = (i - 4) / 4; // -1 .. +1
      const angBase = 0.52 + frac * 0.72 + Math.sin(t * 2.1 + i * 0.6) * 0.075;
      const comp = 22 + (4 - Math.abs(i - 4)) * 2.2;
      ctx.save();
      ctx.translate(6, -10);
      ctx.rotate(angBase);
      // Pelagem laranja-queimado da Kurama
      ctx.fillStyle = i % 2 === 0 ? '#ea580c' : '#c2410c';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(comp * 0.48, -5.2, comp, -1.2);
      ctx.quadraticCurveTo(comp * 0.55, 5.2, 0, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pontinha escura/carmim característica de cada uma das 9 caudas
      ctx.fillStyle = J.kurama ? '#fca5a5' : '#1c1917';
      ctx.beginPath();
      ctx.arc(comp - 2.2, -0.6, 2.1, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Corpinho sentado (olhando para a esquerda, em direção ao gabinete)
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -11, 9.5, 10.5, -0.12, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Peito mais claro
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.ellipse(-4.2, -10.5, 4.2, 6.2, -0.1, 0, TAU);
    ctx.fill();

    // Patinhas dianteiras apoiadas na mesa
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.roundRect(-8.5, -6, 4.5, 6.5, 1.8);
    ctx.roundRect(-3.2, -5.5, 4.5, 6, 1.8);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-8.5, -1.2, 4.5, 1.6);
    ctx.fillRect(-3.2, -1.2, 4.5, 1.6);

    // Cabeça da raposinha (com leve balancinho no pescoço)
    ctx.save();
    ctx.translate(-3 + sway * 0.35, -22);
    ctx.rotate(Math.sin(t * 1.7) * 0.045);

    // Orelhas compridas pontudas estilo Kurama
    const twitch = (t % 5.2 < 0.18) ? Math.sin(t * 40) * 0.12 : 0;
    // Orelha de trás
    ctx.save();
    ctx.rotate(0.28 + twitch);
    ctx.fillStyle = '#c2410c';
    ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(7, -17); ctx.lineTo(8.5, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.moveTo(4.2, -11); ctx.lineTo(7, -17); ctx.lineTo(7.6, -9); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Formato do rosto + focinho pontudo para a esquerda
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.quadraticCurveTo(8, -10, -2, -9.5);
    ctx.quadraticCurveTo(-11, -8, -13.5, -2.5); // focinho
    ctx.quadraticCurveTo(-9, 3.5, 1, 3.5);
    ctx.quadraticCurveTo(8, 3, 8, -2);
    ctx.closePath();
    ctx.fill();

    // Orelha da frente
    ctx.save();
    ctx.rotate(-0.08 - twitch * 0.5);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath(); ctx.moveTo(-1, -6); ctx.lineTo(4.5, -19); ctx.lineTo(7.5, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.moveTo(2.2, -13); ctx.lineTo(4.5, -19); ctx.lineTo(6.1, -11); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Focinho pretinho
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-13.2, -2.5, 1.5, 0, TAU); ctx.fill();

    // Olhinho vermelho fendido (pisca de tempos em tempos)
    const piscando = ((t + 1.9) % 4.4) < 0.13;
    if (piscando) {
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-7.5, -4.2); ctx.lineTo(-3.5, -4.5); ctx.stroke();
    } else {
      ctx.fillStyle = J.kurama ? '#ff2a2a' : '#dc2626';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = J.kurama ? 7 : 3;
      ctx.beginPath(); ctx.ellipse(-5.6, -4.4, 2.1, 1.4, -0.18, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#111';
      ctx.fillRect(-6.0, -5.5, 0.8, 2.2); // pupila vertical de raposa
    }

    // Risquinhos na bochecha
    ctx.strokeStyle = 'rgba(124, 45, 18, 0.75)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-6, -1); ctx.lineTo(-2.5, -1.3);
    ctx.moveTo(-5.8, 0.6); ctx.lineTo(-2.3, 0.5);
    ctx.stroke();

    ctx.restore(); // fim cabeça
    ctx.restore(); // fim raposa

    // Balãozinho discreto APENAS quando o jogador descobre a passagem e encosta nela
    if (perto) {
      ctx.save();
      const by = fy - 48 + Math.sin(t * 4) * 2;
      rr(fx - 38, by - 11, 76, 16, 5, 'rgba(15, 10, 14, 0.9)', 'rgba(239, 68, 68, 0.75)');
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'center';
      ctx.fillText(J.kurama ? '[E] Selar Chakra' : '[E] 🦊 ???', fx, by);
      ctx.restore();
    }
  }

  function desenharPlayer() {
    const p = player, t = J.gt, w = p.w, h = p.h;
    const pose = p.pose;
    const manto = !!J.kurama;
    let px = p.x;
    const py = p.y;
    if (p.susto > 0) px += Math.sin(t * 70) * 1.5;
    const cx = px + w / 2;
    ctx.save();
    // Aura vermelha pulsante quando o Easter Egg da Nove-Caudas está ativo
    if (manto) {
      glow(cx, py + 18, 30 + Math.sin(t * 8) * 3.5, 'rgba(239, 68, 68, A)', 0.36);
    }
    if (p.noChao) {
      ctx.fillStyle = manto ? 'rgba(220, 38, 38, 0.45)' : 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath(); ctx.ellipse(cx, py + h, 11, 3, 0, 0, TAU); ctx.fill();
    }
    let sx = 1, sy = 1;
    if (p.squash > 0) { sx = 1 + p.squash * 0.18; sy = 1 - p.squash * 0.16; }
    if (pose === 'jump') { sx = 0.94; sy = 1.06; }
    let bob = 0;
    const narutoRun = pose === 'run';
    if (pose === 'idle') bob = Math.sin(t * 2.4) * 0.7;
    else if (pose === 'celebrate') bob = -Math.abs(Math.sin(t * 7)) * 7;
    else if (pose === 'walk') bob = -Math.abs(Math.sin(p.walkFrame)) * 1.3;
    else if (narutoRun) bob = 2.2 - Math.abs(Math.sin(p.walkFrame)) * 1.5;
    ctx.translate(cx, py + h); ctx.scale(sx, sy); ctx.translate(-cx, -(py + h));
    ctx.translate(0, bob);

    // Linhas sutis de vento/velocidade atrás do ninja na corrida Naruto (Shift + A/D)
    const sd = -p.dir;
    if (narutoRun) {
      ctx.save();
      ctx.strokeStyle = manto ? 'rgba(239, 68, 68, 0.78)' : 'rgba(255, 106, 19, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      const off1 = (t * 60) % 10;
      ctx.beginPath();
      ctx.moveTo(cx + sd * (14 + off1 * 0.4), py + 8);
      ctx.lineTo(cx + sd * (28 + off1 * 0.6), py + 8);
      ctx.moveTo(cx + sd * (12 + ((off1 + 5) % 10) * 0.4), py + 20);
      ctx.lineTo(cx + sd * (24 + ((off1 + 5) % 10) * 0.6), py + 20);
      ctx.stroke();
      ctx.restore();
    }

    // Cauda de Raposa Vermelha (Manto de 1 Cauda — Easter Egg Nine-Tails!)
    if (manto) {
      ctx.save();
      const baseX = cx + sd * 5;
      const baseY = py + 23;
      const ond1 = Math.sin(t * 7.2) * 5;
      const ond2 = Math.cos(t * 6.4) * 4;
      const tipX = narutoRun ? baseX + sd * 32 : baseX + sd * (20 + Math.sin(t * 4.5) * 3);
      const tipY = narutoRun ? baseY - 6 + ond1 * 0.6 : baseY - 17 + ond2;
      const ctrl1X = baseX + sd * 12;
      const ctrl1Y = baseY + (narutoRun ? 4 : -2) + ond1 * 0.5;
      const ctrl2X = baseX + sd * 24;
      const ctrl2Y = tipY + 9 + ond2 * 0.5;

      // Halo externo vermelho-fogo translúcido
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.bezierCurveTo(ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, tipX, tipY);
      ctx.stroke();

      // Núcleo intenso de chakra escarlate
      ctx.strokeStyle = 'rgba(255, 72, 56, 0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.bezierCurveTo(ctrl1X, ctrl1Y, ctrl2X, ctrl2Y, tipX, tipY);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // pernas (sempre alinhadas ao quadril; passadas mais ágeis na corrida Naruto)
    let lA = 0, lB = 0, enc = 0;
    if (pose === 'walk' || narutoRun) { const amp = narutoRun ? 0.8 : 0.42; lA = Math.sin(p.walkFrame) * amp; lB = -lA; }
    else if (pose === 'jump') { enc = 3; lA = -0.35; lB = 0.25; }
    else if (pose === 'fall') { lA = 0.2; lB = -0.15; }
    else if (pose === 'climb') { lA = Math.sin(p.climbFrame * 2) * 0.4; lB = -lA; }
    else if (pose === 'celebrate') { enc = Math.abs(Math.sin(t * 7)) * 3; }
    [[px + 6.5, lA], [px + 15.5, lB]].forEach(([hx, ang]) => {
      ctx.save(); ctx.translate(hx, py + 24); ctx.rotate(ang * p.dir);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-2.5, 0, 5, 11 - enc);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-3.5, 8 - enc, 7, 4);
      ctx.restore();
    });

    // Inclinação para frente do tronco, cabeça, cachecol e braços na corrida Naruto
    ctx.save();
    if (narutoRun) {
      ctx.translate(cx, py + 24);
      ctx.rotate(0.44 * p.dir);
      ctx.translate(-cx, -(py + 24));
    }

    // cachecol laranja (original), estica na horizontal na corrida Naruto
    const vento = Math.min(1, Math.abs(p.vx) / 3 + (p.noChao ? 0 : 0.6));
    ctx.fillStyle = '#ff6a13';
    ctx.beginPath();
    ctx.moveTo(cx, py + 12);
    if (narutoRun) {
      const wave = Math.sin(t * 22) * 2.2;
      ctx.quadraticCurveTo(cx + sd * 18, py + 9 + wave, cx + sd * 30, py + 11 - wave * 0.7);
      ctx.lineTo(cx + sd * 21, py + 16);
    } else {
      ctx.quadraticCurveTo(cx + sd * (14 + vento * 6), py + 10 + Math.sin(t * (3 + vento * 6)) * 3, cx + sd * (18 + vento * 8), py + 18 + Math.cos(t * (3 + vento * 6)) * 2);
      ctx.lineTo(cx + sd * 12, py + 20);
    }
    ctx.closePath(); ctx.fill();

    // braço de trás
    const ombroT = [cx - p.dir * 6, py + 15], ombroF = [cx + p.dir * 6, py + 15];
    let aT = 0.15, aF = -0.1 + Math.sin(t * 2.4) * 0.05;
    if (narutoRun) {
      // Corrida do Naruto: ambos os braços esticados para trás!
      const flutter = Math.sin(t * 20) * 0.06;
      aT = -1.82 + flutter;
      aF = -1.62 - flutter;
    }
    else if (pose === 'walk') { aT = lA; aF = -lA; }
    else if (pose === 'jump') { aT = 2.1; aF = 2.5; }
    else if (pose === 'fall') { aT = 2.7 + Math.sin(t * 20) * 0.25; aF = 2.9 - Math.sin(t * 20) * 0.25; }
    else if (pose === 'climb') { const s = Math.sin(p.climbFrame * 2) * 0.45; aT = 2.85 + s; aF = 2.85 - s; }
    else if (pose === 'celebrate') { aT = 2.9 + Math.sin(t * 10) * 0.2; aF = 2.9 - Math.sin(t * 10) * 0.2; }
    else if (pose === 'interact' || pose === 'tool') {
      const alvo = (J.anim && J.anim.h) || (J.hold && J.hold.h);
      if (alvo) {
        const dx = (alvo.x - ombroF[0]) * p.dir, dy = alvo.y - ombroF[1];
        aF = clamp(Math.atan2(dx, dy), 0.3, 2.9);
      } else aF = 1.5;
      aF += Math.sin(t * (pose === 'tool' ? 14 : 8)) * 0.12;
      aT = 0.5;
    }
    const compBraco = narutoRun ? 12.5 : 10;
    const braco = (o, ang) => {
      const hx = o[0] + Math.sin(ang) * compBraco * p.dir, hy = o[1] + Math.cos(ang) * compBraco;
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(hx, hy, 2.2, 0, TAU); ctx.fill();
      return [hx, hy];
    };
    braco(ombroT, aT);

    // jaqueta tática Konoha (com aura vermelha se estiver com Manto da Raposa)
    if (manto) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 9; }
    ctx.fillStyle = manto ? '#451a1a' : '#334155';
    ctx.beginPath(); ctx.roundRect(px + 2, py + 12, w - 4, 15, 3); ctx.fill();
    ctx.fillStyle = manto ? '#ef4444' : '#ff6a13'; ctx.fillRect(px + 3, py + 13, w - 6, 6);

    // orelhas de raposa de chakra vermelho no topo da cabeça quando o Manto está ativo
    if (manto) {
      const incl = -p.dir * (narutoRun ? 2.6 : 0.8) + Math.sin(t * 10) * 0.5;
      ctx.save();
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 8;
      [[-4.8, -1.6], [4.8, 1.6]].forEach(([ox, pontaOff]) => {
        const bx = cx + ox;
        const by = py + 1.5;
        const tx = bx + pontaOff + incl;
        const ty = py - 8.5;
        // Orelha externa de chakra escarlate
        ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
        ctx.beginPath();
        ctx.moveTo(bx - 3.2, by);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx + 3.2, by);
        ctx.closePath();
        ctx.fill();
        // Interior luminoso da orelha
        ctx.fillStyle = 'rgba(254, 202, 202, 0.85)';
        ctx.beginPath();
        ctx.moveTo(bx - 1.5, by - 0.5);
        ctx.lineTo(tx * 0.7 + bx * 0.3, ty + 3);
        ctx.lineTo(bx + 1.5, by - 0.5);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    // capacete técnico + viseira (vermelha Kyuubi quando Manto ativo)
    ctx.fillStyle = manto ? '#2a0a0a' : '#0f172a';
    ctx.beginPath(); ctx.roundRect(px + 2, py, w - 4, 13, 4); ctx.fill();
    ctx.strokeStyle = manto ? '#ef4444' : '#475569'; ctx.lineWidth = 1; ctx.stroke();
    const piscando = p.piscar < 0.12;
    const corVisor = manto ? '#ff3b3b' : p.susto > 0 ? '#f87171' : J.celebrar > 0 ? '#4ade80' : '#2dd4bf';
    ctx.fillStyle = corVisor; ctx.shadowColor = corVisor; ctx.shadowBlur = 8;
    const vx = p.dir === 1 ? px + 10 : px + 4;
    ctx.fillRect(vx, piscando ? py + 5.5 : py + 4, 8, piscando ? 1 : 4);
    ctx.shadowBlur = 0;

    // braço da frente (+ ferramenta)
    const mao = braco(ombroF, aF);
    if (J.ferr && (pose === 'tool' || pose === 'idle' || pose === 'walk' || pose === 'interact')) desenharFerramentaNaMao(mao[0], mao[1], J.ferr, p.dir);
    ctx.restore();
    ctx.restore();
  }

  /* ----- Lente de zoom: close-up animado de cada ação ----- */
  function desenharLente() {
    let tipo, prog, h, extra = {};
    if (J.anim && J.anim.tipo !== 'boot' && J.anim.tipo !== 'olhar') { tipo = J.anim.tipo; prog = J.anim.t / J.anim.dur; h = J.anim.h; extra = J.anim; }
    else if (J.hold) { tipo = J.hold.et.anim; prog = J.hold.v / 100; h = J.hold.h; extra = J.hold.et; }
    else return;
    const R = 46;
    let cx = h.x, cy = h.y - 92;
    if (cy < R + 10) cy = h.y + 96;
    cx = clamp(cx, 250 + R, 772 - R);
    cy = clamp(cy, R + 10, H - R - 40);
    ctx.save();
    ctx.strokeStyle = 'rgba(45,212,191,0.6)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(cx, cy); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = 'rgba(6,10,18,0.96)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2dd4bf'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(prog, 0, 1));
    ctx.strokeStyle = '#ff6a13'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R - 2, 0, TAU); ctx.clip();
    ctx.translate(cx, cy);
    closeUp(tipo, clamp(prog, 0, 1), h, extra);
    ctx.restore();
    ctx.font = 'bold 7.5px "JetBrains Mono", monospace'; ctx.fillStyle = '#2dd4bf'; ctx.textAlign = 'center';
    ctx.fillText('ZOOM · ' + h.tag, cx, cy + R + 13);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function pinos8(x, y, cor) { ctx.fillStyle = cor; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ctx.fillRect(x + i * 9, y + j * 7, 6, 5); }

  function closeUp(tipo, p, h, ex) {
    const m = J.m;
    switch (tipo) {
      case 'inspect': {
        if (bgOk) ctx.drawImage(cv, (h.x - 34) * DPR, (h.y - 34) * DPR, 68 * DPR, 68 * DPR, -44, -44, 88, 88);
        ctx.fillStyle = 'rgba(6,10,18,0.25)'; ctx.fillRect(-46, -46, 92, 92);
        const y = Math.sin(p * TAU * 1.5) * 38;
        const g = ctx.createLinearGradient(0, y - 6, 0, y + 6);
        g.addColorStop(0, 'rgba(45,212,191,0)'); g.addColorStop(0.5, 'rgba(45,212,191,0.8)'); g.addColorStop(1, 'rgba(45,212,191,0)');
        ctx.fillStyle = g; ctx.fillRect(-46, y - 6, 92, 12);
        ctx.font = 'bold 7px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        if (p < 0.75) { ctx.fillStyle = '#2dd4bf'; ctx.fillText('ANALISANDO' + '.'.repeat(1 + ((p * 12) | 0) % 3), 0, 36); }
        else {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(13, 9); ctx.lineTo(-13, 9); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#111'; ctx.font = 'bold 14px Inter'; ctx.fillText('!', 0, 7);
          ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 7px "JetBrains Mono", monospace'; ctx.fillText('FALHA LOCALIZADA', 0, 36);
          if (J.fase && J.fase.n === 3 && h.id === 'cooler' && m.coolerDiag === false) { ctx.fillText(Math.round(m.temp) + ' °C', 0, -22); }
        }
        ctx.textAlign = 'left';
        break;
      }
      case 'switch': {
        rr(-36, -28, 72, 56, 4, '#15171a', '#2a2e35');
        ctx.fillStyle = '#0b0c0e';
        for (let i = -30; i < 30; i += 7) for (let j = -22; j < 24; j += 7) { ctx.beginPath(); ctx.arc(i + 3, j + 3, 2, 0, TAU); ctx.fill(); }
        rr(-12, -20, 24, 40, 3, '#050506', '#3a3f47');
        const s = suave(0.3, 0.6, p);
        const paraI = ex.para === 'I';
        const k = paraI ? s : 1 - s; // 1 = posição I
        const gTop = k > 0.5 ? '#2c3038' : '#454b55', gBot = k > 0.5 ? '#454b55' : '#2c3038';
        rr(-9, -17, 18, 17, 2, gTop); rr(-9, 0, 18, 17, 2, gBot);
        ctx.font = 'bold 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = k > 0.5 ? '#f8fafc' : '#64748b'; ctx.fillText('I', 0, -5);
        ctx.fillStyle = k > 0.5 ? '#64748b' : '#f8fafc'; ctx.fillText('O', 0, 13);
        ctx.textAlign = 'left';
        // dedo (luva) pressionando
        const fy = paraI ? lerp(-34, -9, suave(0, 0.45, p)) : lerp(34, 9, suave(0, 0.45, p));
        ctx.fillStyle = '#ff6a13'; ctx.beginPath(); ctx.ellipse(16, fy, 9, 6, 0.4, 0, TAU); ctx.fill();
        if (paraI && p > 0.6) glow(-24, -20, 10, 'rgba(34,197,94,A)', 0.8);
        break;
      }
      case 'plug': case 'unplug': {
        const sata = h.id === 'ssd' || h.id === 'sata', ac = h.id === 'psu';
        const ent = tipo === 'plug' ? easeOut(p / 0.75) : 1 - easeInOut((p - 0.25) / 0.75);
        const off = lerp(-46, 0, ent);
        // soquete
        rr(-30, 6, 60, 26, 3, '#18191c', '#33373e');
        if (ac) { ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(16, 10); ctx.lineTo(12, 26); ctx.lineTo(-12, 26); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#94a3b8'; [-7, 0, 7].forEach((x) => ctx.fillRect(x - 1, 14, 2, 7)); }
        else if (sata) { ctx.fillStyle = '#050505'; ctx.fillRect(-20, 13, 36, 8); ctx.fillRect(16, 13, 5, 14); }
        else { ctx.fillStyle = '#050505'; ctx.fillRect(-19, 11, 38, 16); pinos8(-17, 12, '#1f2937'); }
        // conector + cabo
        ctx.save(); ctx.translate(0, off);
        ctx.strokeStyle = sata ? '#b91c1c' : '#0a0a0a'; ctx.lineWidth = sata ? 4 : 3;
        for (let i = sata ? 0 : -3; i <= (sata ? 0 : 3); i++) { ctx.beginPath(); ctx.moveTo(i * 4, -12); ctx.lineTo(i * 5, -60); ctx.stroke(); }
        if (ac) rr(-15, -14, 30, 22, 3, '#111214', '#4b5563');
        else if (sata) { rr(-19, -10, 36, 14, 2, '#7f1d1d', '#ef4444'); }
        else { rr(-20, -14, 40, 22, 2, '#0d0d0e', '#4b5563'); pinos8(-17, -10, '#262a30'); }
        // trava
        const travada = tipo === 'plug' ? p > 0.8 : p < 0.2;
        ctx.fillStyle = '#6b7280'; ctx.fillRect(-4, travada ? 2 : -2, 8, 4);
        ctx.restore();
        if (tipo === 'unplug' && p < 0.3) { ctx.fillStyle = '#ff6a13'; ctx.beginPath(); ctx.ellipse(0, -8, 7, 5, 0, 0, TAU); ctx.fill(); }
        if (tipo === 'plug' && p > 0.78) {
          const k = (p - 0.78) / 0.22;
          ctx.strokeStyle = `rgba(74,222,128,${1 - k})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 6, 10 + k * 28, 0, TAU); ctx.stroke();
          ctx.font = 'bold 8px "JetBrains Mono", monospace'; ctx.fillStyle = '#4ade80'; ctx.textAlign = 'center'; ctx.fillText('CLICK', 0, 40); ctx.textAlign = 'left';
        }
        break;
      }
      case 'pins': {
        rr(-32, -14, 64, 30, 3, '#0b0c0e', '#30343b');
        ctx.fillStyle = '#d4a72c';
        for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) ctx.fillRect(-24 + i * 11, -7 + j * 12, 4, 4);
        ctx.font = '5.5px "JetBrains Mono", monospace'; ctx.fillStyle = '#94a3b8';
        ctx.fillText('PWR_SW', -27, -18); ctx.fillText('RESET', -27, 26); ctx.fillText('HDD+  PLED', 6, 26);
        const x = lerp(-70, -27, easeOut(p / 0.8));
        ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 30, -2); ctx.lineTo(x, -2); ctx.stroke();
        ctx.strokeStyle = '#111827'; ctx.beginPath(); ctx.moveTo(x - 30, 1); ctx.lineTo(x, 1); ctx.stroke();
        rr(x, -9, 17, 22, 2, '#111214', '#6b7280');
        ctx.font = 'bold 5px "JetBrains Mono", monospace'; ctx.fillStyle = '#e5e7eb'; ctx.fillText('POWER', x + 1, 0); ctx.fillText('SW', x + 4, 7);
        break;
      }
      case 'press': {
        const k = Math.sin(clamp(p / 0.6, 0, 1) * Math.PI);
        rr(-30, -30, 60, 60, 8, '#121418', '#2c323b');
        ctx.beginPath(); ctx.arc(0, 0, 18 - k * 2.5, 0, TAU); ctx.fillStyle = '#1f2329'; ctx.fill(); ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 7, -Math.PI * 0.3, Math.PI * 1.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -1); ctx.stroke();
        ctx.fillStyle = '#ff6a13'; ctx.beginPath(); ctx.ellipse(lerp(28, 6, k), lerp(-26, -6, k), 9, 6, 0.7, 0, TAU); ctx.fill();
        if (ex.falha && p > 0.6) { ctx.font = 'bold 7px "JetBrains Mono", monospace'; ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'center'; ctx.fillText('SEM RESPOSTA', 0, 36); ctx.textAlign = 'left'; }
        break;
      }
      case 'latch': case 'ram_out': case 'ram_in': {
        placa(-46, -46, 92, 92);
        rr(-8, -40, 16, 84, 2, '#050506', '#2a2d33');
        let sobe = 0;
        if (tipo === 'ram_out') sobe = easeInOut(p) * 46;
        if (tipo === 'ram_in') sobe = (1 - p) * 30;
        if (tipo === 'latch') sobe = 5;
        if (!(tipo === 'ram_out' && p > 0.98)) {
          ctx.save(); ctx.translate(0, -sobe);
          rr(-6, -46, 12, 80, 1.5, '#1d2128', '#3f4650');
          ctx.fillStyle = '#111'; for (let i = -40; i < 28; i += 10) ctx.fillRect(-4, i, 8, 6);
          ctx.fillStyle = '#d4a72c'; ctx.fillRect(-5, 30, 10, 4);
          ctx.restore();
        }
        let ang;
        if (tipo === 'latch') ang = lerp(0.25, 0.9, easeOut(p));
        else if (tipo === 'ram_in') ang = p > 0.92 ? lerp(0.9, 0, (p - 0.92) / 0.08) : 0.9;
        else ang = 0.9;
        ctx.fillStyle = '#9ca3af';
        ctx.save(); ctx.translate(0, 42); ctx.rotate(ang); ctx.fillRect(-2, 0, 4, 10); ctx.restore();
        ctx.save(); ctx.translate(0, -40); ctx.rotate(Math.PI - ang); ctx.fillRect(-2, 0, 4, 10); ctx.restore();
        if (tipo === 'ram_in') { ctx.fillStyle = '#ff6a13'; ctx.beginPath(); ctx.ellipse(0, -44 - sobe + 8, 10, 6, 0, 0, TAU); ctx.fill(); }
        break;
      }
      case 'clean': {
        const ihs = h.id === 'cooler';
        if (ihs) { const g = ctx.createLinearGradient(-26, -26, 26, 26); g.addColorStop(0, '#d7dbe0'); g.addColorStop(1, '#a9afb7'); rr(-26, -26, 52, 52, 3, g); }
        else { rr(-40, -12, 80, 24, 2, '#1d2128'); ctx.fillStyle = '#d4a72c'; for (let i = -36; i < 36; i += 4) ctx.fillRect(i, 2, 2.5, 9); }
        ctx.fillStyle = `rgba(110,90,60,${0.7 * (1 - p)})`;
        [[-12, -6], [8, 4], [-2, 8], [14, -10], [-18, 6]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); });
        const x = Math.sin(p * TAU * 3) * 18;
        rr(x - 12, -8, 24, 14, 3, 'rgba(241,245,249,0.95)', '#cbd5e1');
        if (p > 0.85) { ctx.fillStyle = '#fff'; [[-16, -16], [18, 12], [6, -20]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, TAU); ctx.fill(); }); }
        break;
      }
      case 'screw_out': case 'screw_in': {
        rr(-38, -38, 76, 76, 4, '#1a1d22', '#353a42');
        rr(-16, -16, 32, 32, 2, '#2a2e35');
        const ordem = [[-26, -26], [26, 26], [26, -26], [-26, 26]];
        const atual = Math.min(3, Math.floor(p * 4));
        ordem.forEach(([x, y], i) => {
          let local = clamp(p * 4 - i, 0, 1);
          const solto = tipo === 'screw_out' ? local : 1 - local;
          ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(x + solto * 2, y + solto * 2, 6, 0, TAU); ctx.fill();
          ctx.fillStyle = i === atual ? '#e5e7eb' : '#9ca3af'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
          ctx.save(); ctx.translate(x, y); ctx.rotate(local * TAU * 2 * (tipo === 'screw_out' ? -1 : 1));
          ctx.strokeStyle = '#374151'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.moveTo(0, -3); ctx.lineTo(0, 3); ctx.stroke();
          ctx.restore();
          ctx.font = '6px "JetBrains Mono", monospace'; ctx.fillStyle = '#64748b'; ctx.fillText(String(i + 1), x - 2, y + (y < 0 ? 14 : -9));
        });
        const [sx, sy] = ordem[atual];
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 16, sy - 22); ctx.stroke();
        rr(sx + 12, sy - 34, 10, 14, 3, '#ff6a13');
        break;
      }
      case 'lift': case 'mount': {
        ctx.fillStyle = '#14171b'; ctx.fillRect(-46, 26, 92, 20);
        rr(-18, 18, 36, 8, 1, '#c3c8ce');
        const k = tipo === 'lift' ? easeInOut(p) : 1 - easeInOut(p);
        ctx.save(); ctx.translate(0, -k * 40); ctx.rotate((tipo === 'lift' ? Math.sin(p * 10) * 0.05 : 0) * (1 - k));
        rr(-20, 10, 40, 8, 1, '#b87333');
        ctx.fillStyle = '#9aa1aa'; for (let y = -40; y < 10; y += 4) ctx.fillRect(-24, y, 48, 2.2);
        ctx.strokeStyle = '#c97c3c'; ctx.lineWidth = 2; [-10, 0, 10].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, -40); ctx.stroke(); });
        if (m.pelicula) { ctx.fillStyle = 'rgba(147,197,253,0.55)'; ctx.fillRect(-20, 17, 40, 2.5); }
        ctx.restore();
        break;
      }
      case 'peel': {
        const g = ctx.createLinearGradient(-28, -28, 28, 28); g.addColorStop(0, '#d08a4a'); g.addColorStop(1, '#a8642c');
        rr(-28, -28, 56, 56, 3, g);
        ctx.font = 'bold 5px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText('BASE DE COBRE', -21, 2);
        const k = easeInOut(p);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-28 + k * 56 * 2, -28); ctx.lineTo(28, -28); ctx.lineTo(28, 28); ctx.lineTo(-28, 28); ctx.lineTo(-28, -28 + k * 56 * 2); ctx.closePath();
        ctx.clip();
        ctx.fillStyle = 'rgba(147,197,253,0.5)'; ctx.fillRect(-28, -28, 56, 56);
        ctx.fillStyle = 'rgba(30,64,175,0.7)'; ctx.font = 'bold 6px "JetBrains Mono", monospace'; ctx.fillText('REMOVE BEFORE', -22, 14); ctx.fillText('INSTALLATION', -20, 21);
        ctx.restore();
        const px = lerp(-28, 28, k), py = lerp(-28, 28, k);
        ctx.fillStyle = 'rgba(191,219,254,0.85)';
        ctx.beginPath(); ctx.moveTo(px, -28); ctx.lineTo(-28, py); ctx.lineTo(px - 18, py - 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff6a13'; ctx.beginPath(); ctx.ellipse(px - 16, py - 16, 7, 5, -0.8, 0, TAU); ctx.fill();
        break;
      }
      case 'paste': {
        const g = ctx.createLinearGradient(-26, -26, 26, 26); g.addColorStop(0, '#d7dbe0'); g.addColorStop(0.5, '#a9afb7'); g.addColorStop(1, '#c9ced4');
        rr(-26, -26, 52, 52, 3, g);
        const [za, zb] = ex.zona || [42, 68];
        const r = Math.sqrt(p * 100) * 2.8;
        ctx.strokeStyle = 'rgba(74,222,128,0.6)'; ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.arc(0, 0, Math.sqrt(za) * 2.8, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, Math.sqrt(zb) * 2.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = p * 100 > zb ? '#a3a9b2' : '#8f959e';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.35, 0, TAU); ctx.fill();
        // seringa
        ctx.save(); ctx.translate(14, -30); ctx.rotate(0.6);
        rr(-4, -20, 8, 22, 2, '#e2e8f0', '#94a3b8'); ctx.fillStyle = '#94a3b8'; ctx.fillRect(-1, 2, 2, 6);
        ctx.restore();
        break;
      }
      case 'latch_click': {
        rr(-34, 4, 68, 30, 3, '#18191c', '#33373e');
        rr(-22, -14, 44, 24, 2, '#0d0d0e', '#4b5563');
        pinos8(-17, -10, '#262a30');
        const k = suave(0.35, 0.55, p);
        ctx.fillStyle = '#9ca3af';
        ctx.save(); ctx.translate(0, -14); ctx.rotate(lerp(-0.5, 0, k)); ctx.fillRect(-5, -6, 10, 6); ctx.restore();
        if (p > 0.55) {
          const q = (p - 0.55) / 0.45;
          ctx.strokeStyle = `rgba(74,222,128,${1 - q})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -14, 8 + q * 26, 0, TAU); ctx.stroke();
          ctx.font = 'bold 8px "JetBrains Mono", monospace'; ctx.fillStyle = '#4ade80'; ctx.textAlign = 'center'; ctx.fillText('TRAVADO', 0, 40); ctx.textAlign = 'left';
        }
        break;
      }
      default: break;
    }
  }

  function desenharFloats() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.vida);
      ctx.fillStyle = 'rgba(5,8,17,0.7)'; ctx.fillText(f.txt, f.x + 1, f.y + 1);
      ctx.fillStyle = f.cor; ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.restore();
  }

  /* ----- Cenário estendido: Mesa Gamer & Periféricos (Modo Exploração Livre) ----- */
  function desenharMesaPerifericos() {
    if (!J.modoLivre && J.camX < 2) return;
    const t = J.gt;
    ctx.save();

    // Parede de fundo do estúdio estendida para a direita + iluminação ambilight
    const gWall = ctx.createLinearGradient(980, 0, 1660, H);
    gWall.addColorStop(0, '#060a12');
    gWall.addColorStop(0.5, '#090f1c');
    gWall.addColorStop(1, '#050811');
    ctx.fillStyle = gWall;
    ctx.fillRect(990, 0, 720, 526);

    // Ambilight RGB suave atrás do monitor na parede
    if (save.config.rgb) {
      glow(1205, 340, 185, 'rgba(255, 106, 19, A)', 0.16 + 0.04 * Math.sin(t * 2));
      glow(1485, 430, 110, 'rgba(45, 212, 191, A)', 0.11);
    }

    // Superfície contínua da mesa gamer (de x=760 até x=1700)
    const gDesk = ctx.createLinearGradient(0, 524, 0, H);
    gDesk.addColorStop(0, '#141923');
    gDesk.addColorStop(0.18, '#0d1119');
    gDesk.addColorStop(1, '#05070c');
    ctx.fillStyle = gDesk;
    ctx.fillRect(765, 525, 935, H - 525);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(765, 525.5); ctx.lineTo(1700, 525.5); ctx.stroke();

    // Cabo DisplayPort e USB saindo discretamente de trás dos periféricos rumo ao gabinete
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(1195, 468);
    ctx.bezierCurveTo(1120, 518, 960, 522, 765, 516);
    ctx.stroke();

    // Deskpad / Mousepad XL com costura laranja Konoha
    rr(1038, 521, 498, 5, 2, '#111827', 'rgba(255, 106, 19, 0.65)');

    // 1. MONITOR KONOHA 27" 165Hz (x=1068..1342, y=248..444)
    // Suporte e base metálica em V
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(1196, 442, 18, 74);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(1152, 521); ctx.lineTo(1192, 512); ctx.lineTo(1218, 512); ctx.lineTo(1258, 521);
    ctx.closePath(); ctx.fill();
    // Moldura fina do painel IPS
    rr(1068, 248, 274, 196, 6, '#0b0f17', '#334155');
    // Tela ativa com Konoha OS em tempo real
    const gScreen = ctx.createLinearGradient(1074, 254, 1336, 434);
    gScreen.addColorStop(0, '#0f172a');
    gScreen.addColorStop(0.6, '#1e1b4b');
    gScreen.addColorStop(1, '#31102f');
    rr(1074, 254, 262, 180, 3, gScreen);
    // Espiral animada da Vila da Folha no wallpaper do monitor
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 106, 19, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let a = 0; a < 3.6 * Math.PI; a += 0.22) {
      const r = 3 + a * 4.2;
      const sx = 1205 + Math.cos(a + t * 1.1) * r;
      const sy = 336 + Math.sin(a + t * 1.1) * r;
      if (a === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();
    // Widgets na tela do monitor
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(1082, 262, 104, 22);
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('● 165 FPS · QHD', 1088, 276);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KONOHA.HW OS', 1205, 412);
    ctx.textAlign = 'left';
    // Barra de tarefas do monitor + LED power
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.fillRect(1074, 422, 262, 12);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(1324, 439, 5, 2);

    // 2. TECLADO MECÂNICO 75% RGB (x=1088..1266, y=504..521)
    rr(1088, 509, 178, 12, 3, '#1e293b', '#475569');
    // Fileira de keycaps iluminadas (afundam suavemente quando o jogador pisa em cima!)
    const pxCentro = player.x + player.w / 2;
    const pisandoTeclado = player.noChao && Math.abs(player.y + player.h - 504) < 3 && pxCentro >= 1088 && pxCentro <= 1266;
    for (let k = 0; k < 14; k++) {
      const kx = 1094 + k * 12;
      const distPe = Math.abs(kx + 4.5 - pxCentro);
      const afunda = pisandoTeclado && distPe < 11 ? 2.2 : 0;
      const hue = (t * 65 + k * 22) % 360;
      // Brilho RGB embaixo da tecla (switch housing)
      ctx.fillStyle = save.config.rgb ? `hsla(${hue}, 90%, 60%, 0.85)` : '#ff6a13';
      ctx.fillRect(kx, 507 + afunda, 9.5, 2.5);
      // Keycap (ESC e Espaço em laranja Konoha!)
      const ehDestaque = k === 0 || (k >= 5 && k <= 8);
      ctx.fillStyle = ehDestaque ? '#ff6a13' : '#0f172a';
      ctx.fillRect(kx, 503.5 + afunda, 9.5, 4.5);
    }

    // 3. MOUSE GAMER ULTRALEVE WIRELESS (x=1322..1380, y=506..521)
    ctx.save();
    if (save.config.rgb) glow(1351, 519, 22, 'rgba(45, 212, 191, A)', 0.25);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(1322, 521);
    ctx.quadraticCurveTo(1324, 505, 1348, 505);
    ctx.quadraticCurveTo(1376, 506, 1380, 521);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Scroll wheel iluminado + faixa lateral laranja
    ctx.fillStyle = '#ff6a13';
    ctx.fillRect(1333, 507, 6, 3);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(1336, 515, 24, 1.8);
    ctx.restore();

    // 4. HEADSET GAMER 7.1 NO SUPORTE (x=1450..1534, y=388..521)
    // Base e haste de alumínio do suporte
    rr(1464, 515, 56, 6, 2, '#1e293b', '#475569');
    ctx.fillStyle = '#334155';
    ctx.fillRect(1489, 396, 6, 119);
    // Apoio lateral intermediário (degrau escalável)
    rr(1420, 462, 44, 6, 2, '#1e293b', '#ff6a13');
    // Arco acolchoado superior do headset
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(1492, 424, 32, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = '#ff6a13';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1492, 424, 34, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Conchas acústicas (earcups) com anel RGB
    [1460, 1524].forEach((ex) => {
      rr(ex - 9, 422, 18, 34, 6, '#1e293b', '#475569');
      ctx.strokeStyle = save.config.rgb ? '#2dd4bf' : '#ff6a13';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ex - 5, 428, 10, 22);
    });
    // Microfone boom flexível
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1456, 450);
    ctx.quadraticCurveTo(1438, 466, 1442, 474);
    ctx.stroke();
    ctx.fillStyle = '#ff6a13';
    ctx.beginPath(); ctx.arc(1442, 474, 3, 0, TAU); ctx.fill();

    // Plaquinha discreta na parede indicando a bancada
    rr(1382, 268, 156, 36, 5, 'rgba(15, 23, 42, 0.78)', 'rgba(255, 106, 19, 0.45)');
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ff6a13';
    ctx.fillText('BANCADA KONOHA · SETUP', 1392, 282);
    ctx.font = '7.5px "Inter", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Aperte [E] nos periféricos p/ inspecionar', 1392, 296);

    ctx.restore();
  }

  function desenharCena() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-Math.round((J.camX || 0) * 10) / 10, 0);
    if (bgOk) ctx.drawImage(bgImg, 0, 0, W, H);
    const m = J.m || maquinaBase();
    if (!J.m) { m.on = false; m.luz = 0.15; m.psu = false; }
    desenharMesaPerifericos();
    desenharCooler(m);
    desenharMemorias(m);
    desenharGpuConector(m);
    desenharArmazenamento(m);
    desenharPainelFrontal(m);
    desenharFonte(m);
    desenharIluminacao(m);
    desenharDebugLeds(m);
    desenharEmissivos(m);
    desenharRaposaEasterEgg();
    if (!J.m) { ctx.restore(); return; } // menu: só o cenário
    desenharParticulas();
    desenharGuias(m);
    if (J.perto) desenharDestaque(J.perto);
    listaHotspotsAtivos().forEach(desenharHotspot);
    desenharPlayer();
    desenharLente();
    desenharFloats();
    ctx.restore();
  }

  /* =====================================================================
   * MONITOR DO CLIENTE (saída de vídeo coerente com o diagnóstico)
   * ===================================================================== */
  let monFrame = 0;
  function desenharMonitor() {
    if (++monFrame % 3) return;
    const c = mctx, w = mon.width, h = mon.height, m = J.m, t = J.gt;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    const centro = (txt, cor, tam) => { c.fillStyle = cor; c.font = `bold ${tam}px "JetBrains Mono", monospace`; c.fillText(txt, w / 2, h / 2); };
    if (!m) { centro('—', '#334155', 14); return; }
    if (!m.on) {
      const y = h / 2 + Math.sin(t * 0.8) * 30;
      c.fillStyle = '#1e293b'; c.font = 'bold 13px "JetBrains Mono", monospace'; c.fillText('SEM SINAL', w / 2 + Math.cos(t * 0.6) * 50, y);
      return;
    }
    if (m.booting) {
      c.fillStyle = '#ff6a13'; c.font = 'bold 18px "JetBrains Mono", monospace'; c.fillText('KONOHA', w / 2, h / 2 - 8);
      c.fillStyle = '#334155'; c.fillRect(w / 2 - 50, h / 2 + 10, 100, 4);
      c.fillStyle = '#2dd4bf'; c.fillRect(w / 2 - 50, h / 2 + 10, 100 * clamp(m.bootT / 2.8, 0, 1), 4);
      c.fillStyle = '#64748b'; c.font = '9px "JetBrains Mono", monospace'; c.fillText('POST…', w / 2, h / 2 + 30);
      return;
    }
    if (m.ram !== 'ok') { centro('SEM SINAL', '#1e293b', 13); return; }
    if (m.ssd !== 'ok') {
      c.textAlign = 'left'; c.fillStyle = '#cbd5e1'; c.font = '9px "JetBrains Mono", monospace';
      c.fillText('Reboot and Select proper Boot', 12, 40);
      c.fillText('device or Insert Boot Media', 12, 54);
      c.fillText('in selected Boot device and', 12, 68);
      c.fillText('press a key_', 12, 82);
      return;
    }
    // cena de jogo / área de trabalho
    const jogo = termico(m) || m.gpu !== 'ok' || (J.fase && J.fase.n === 4 && m.posBoot < 6);
    if (jogo) {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.55); sky.addColorStop(0, '#0c4a6e'); sky.addColorStop(1, '#f97316');
      c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.55);
      c.fillStyle = '#1f2937'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.42, h * 0.55); c.lineTo(w * 0.58, h * 0.55); c.lineTo(w, h); c.fill();
      c.fillStyle = '#065f46'; c.fillRect(0, h * 0.55, w * 0.25, h); c.fillRect(w * 0.75, h * 0.55, w, h);
      c.fillStyle = '#e5e7eb';
      for (let i = 0; i < 6; i++) { const k = ((t * 1.4 + i / 6) % 1); const y = h * 0.55 + k * k * h * 0.45; c.fillRect(w / 2 - 1 - k * 3, y, 2 + k * 6, 2 + k * 8); }
      if (m.gpu !== 'ok' && Math.random() > 0.35) {
        for (let i = 0; i < 9; i++) { c.fillStyle = ['#f0f', '#0f0', '#0ff', '#ff0'][(Math.random() * 4) | 0]; c.fillRect(Math.random() * w, Math.random() * h, rnd(4, 18), rnd(3, 10)); }
      }
      c.textAlign = 'left'; c.font = 'bold 9px "JetBrains Mono", monospace';
      if (termico(m)) { c.fillStyle = Math.sin(t * 8) > 0 ? '#ef4444' : '#fca5a5'; c.fillText(`CPU ${Math.round(m.temp)}°C`, 8, 14); }
      else if (m.gpu === 'ok') { c.fillStyle = '#4ade80'; c.fillText('TESTE 3D · 144 FPS · ESTÁVEL', 8, 14); }
      else { c.fillStyle = '#fbbf24'; c.fillText(`FPS ${(Math.random() * 40) | 0}`, 8, 14); }
      return;
    }
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b1220'); g.addColorStop(1, '#1e1b4b');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,106,19,0.8)'; c.lineWidth = 3;
    c.beginPath(); for (let a = 0; a < 3.5 * Math.PI; a += 0.2) { const r = 2 + a * 3; const x = w / 2 + Math.cos(a + t) * r, y = h / 2 - 8 + Math.sin(a + t) * r; if (a === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    c.fillStyle = '#e2e8f0'; c.font = 'bold 10px "JetBrains Mono", monospace'; c.fillText('KONOHA OS', w / 2, h - 30);
    c.fillStyle = 'rgba(15,23,42,0.85)'; c.fillRect(0, h - 14, w, 14);
    c.fillStyle = '#94a3b8'; c.font = '8px "JetBrains Mono", monospace'; c.textAlign = 'right'; c.fillText(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), w - 6, h - 4);
  }

  /* =====================================================================
   * HUD (DOM) — atualização só quando algo muda
   * ===================================================================== */
  function setT(el, s) { if (el._v !== s) { el._v = s; el.textContent = s; } }
  function setH(el, s) { if (el._v !== s) { el._v = s; el.innerHTML = s; } }

  const ICONES = {
    cabo_forca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3v5M17 3v5M5 8h14v3a7 7 0 0 1-14 0V8zM12 18v3"/></svg>',
    philips: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 4l6 6-3 3-6-6zM11 7l-7 7 1 5 5 1 7-7"/><path d="M5 19l3-3"/></svg>',
    pasta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 3l6 6M17 5l-9 9-3 1 1-3 9-9M8 14l-5 5"/></svg>',
    limpeza: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 3h5v4H9zM8 7h7l1 4v10H7V11zM16 4h3M18 2v4"/></svg>',
    cabo_pcie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="5" width="16" height="10" rx="1.5"/><path d="M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01M12 15v6"/></svg>',
    cabo_sata: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h13v4h3v6H4z"/><path d="M8 17v4M12 17v4"/></svg>',
  };

  function atualizarInventario(forcar) {
    const req = J.perto && etapaAtual() && etapaAtual().hs === J.perto.id ? ferrReq(etapaAtual()) : null;
    const chave = J.inv.join(',') + '|' + J.ferr + '|' + req;
    if (!forcar && atualizarInventario._c === chave) return;
    atualizarInventario._c = chave;
    $('invSlots').innerHTML = ORDEM_FERRAMENTAS.map((id, i) => {
      const tem = J.inv.includes(id);
      const cls = ['slot', tem ? '' : 'vazio', J.ferr === id ? 'sel' : '', tem && req === id && J.ferr !== id ? 'precisa' : ''].join(' ');
      return `<button class="${cls}" data-acao="ferr" data-arg="${id}" title="${esc(FERRAMENTAS[id].nome)}" style="color:${J.ferr === id ? '#ff6a13' : '#cbd5e1'}"><b>${i + 1}</b>${ICONES[id]}</button>`;
    }).join('');
    $('invNome').textContent = J.ferr ? `${FERRAMENTAS[J.ferr].nome} · ${FERRAMENTAS[J.ferr].desc}` : 'Mãos livres';
  }

  function linhasTele(m) {
    const semPost = m.on && !m.booting && m.ram !== 'ok';
    const energia = !m.ac ? ['SEM ENTRADA AC', 'err'] : !m.psu ? ['CHAVE I/O EM O', 'off'] : !m.on ? ['STANDBY · 5VSB', 'warn'] : m.gpu === 'solto' ? ['12V OSCILANDO', 'warn'] : ['12V · 5V · 3,3V OK', 'ok'];
    const temp = m.on || m.temp > 31 ? [`${Math.round(m.temp)} °C${!m.on ? ' ↓' : ''}`, m.temp > 90 ? 'err' : m.temp > 70 ? 'warn' : 'ok'] : ['—', 'off'];
    const fan = [`${Math.round(m.fanRpm / 10) * 10} RPM`, m.fanRpm > 2000 ? 'warn' : m.fanRpm > 50 ? 'ok' : 'off'];
    const ram = m.ram === 'ok' ? (m.on && !m.booting ? ['32 GB · DUAL CH', 'ok'] : ['2× DDR5', 'off'])
      : m.ram === 'removida' ? ['B2 REMOVIDA', 'warn']
      : m.on ? ['NÃO DETECTADA', 'err'] : m.ramDiag ? ['B2 MAL ENCAIXADA', 'warn'] : ['—', 'off'];
    const gpu = semPost ? ['— SEM POST', 'off'] : m.gpu === 'ok' ? (m.on && !m.booting ? ['OK · 12V ESTÁVEL', 'ok'] : ['INSTALADA', 'off'])
      : m.gpu === 'solto' ? (m.on ? ['INSTÁVEL', 'err'] : m.gpuDiag ? ['CONECTOR SOLTO', 'warn'] : ['—', 'off'])
      : m.gpu === 'removido' ? ['SEM ALIMENTAÇÃO', 'warn'] : ['TRAVA PENDENTE', 'warn'];
    const ssd = semPost ? ['— SEM POST', 'off'] : m.ssd === 'ok' ? (m.on && !m.booting ? ['SSD 1 TB · OK', 'ok'] : ['CONECTADO', 'off'])
      : m.on ? ['NÃO DETECTADO', 'err'] : m.ssd === 'quebrado' ? (m.ssdDiag ? ['CABO DADOS SOLTO', 'warn'] : ['—', 'off'])
      : m.ssd === 'removido' ? ['SEM CABO DE DADOS', 'warn'] : ['FALTA PLACA-MÃE', 'warn'];
    return [['ENERGIA', energia], ['CPU', temp], ['FAN CPU', fan], ['RAM', ram], ['GPU', gpu], ['ARMAZ.', ssd]];
  }

  function atualizarTelemetria() {
    const m = J.m;
    const st = statusMaquina(m);
    const cores = { OFFLINE: m.psu ? '#f59e0b' : '#ef4444', INITIALIZING: '#38bdf8', ERROR: '#ef4444', ONLINE: '#22c55e' };
    const el = $('teleStatus');
    el.style.color = cores[st];
    el.classList.toggle('pisca', st === 'ERROR' || st === 'INITIALIZING');
    setT(el.querySelector('span'), st);
    const f = falhas(m);
    const sub = st === 'OFFLINE' ? (!m.ac ? 'SEM ENERGIA DA TOMADA' : !m.psu ? 'FONTE DESLIGADA' : 'STANDBY · AGUARDANDO POWER')
      : st === 'INITIALIZING' ? 'POST EM ANDAMENTO…'
      : st === 'ERROR' ? f.map((x) => ({ dram: 'DRAM · NO VIDEO', vga: 'GPU · INSTABILIDADE', boot: 'NO BOOT DEVICE', cpu: 'THERMAL · CPU CRÍTICA' }[x])).join(' · ')
      : 'POST OK · SISTEMA ESTÁVEL';
    setT($('teleSub'), sub);
    setH($('teleRows'), linhasTele(m).map(([k, [v, c]]) => `<dt>${k}</dt><dd class="${c}">${esc(v)}</dd>`).join(''));
    const mapa = { cpu: 0, dram: 1, vga: 2, boot: 3 };
    const acesos = new Set(m.on && !m.booting ? f.map((x) => mapa[x]) : []);
    setH($('teleDbg'), ['CPU', 'DRAM', 'VGA', 'BOOT'].map((n, i) => `<span><i class="${(m.booting && m.ciclo === i) || acesos.has(i) ? 'on' : st === 'ONLINE' ? 'ok' : ''}"></i>${n}</span>`).join(''));
  }

  function atualizarHUD(forcar) {
    if (!J.fase) return;
    const f = J.fase, et = etapaAtual(), st = J.st;
    setT($('pdaTag'), `FASE ${f.n}/5 · PASSO ${f.n} DE 5 · ${f.nome}`);
    setT($('pdaTitulo'), f.titulo);
    setT($('pdaCliente'), f.cliente);
    setT($('pdaProblema'), f.problema);
    setT($('pdaObj'), et ? et.obj : 'Diagnóstico concluído!');
    const total = f.etapas.length;
    $('pdaBar').style.width = `${(J.etapa / total) * 100}%`;
    setT($('pdaCont'), `${J.etapa}/${total} tarefas`);
    const prox = f.etapas[J.etapa + 1];
    setT($('pdaProx'), !et ? '—' : et.id === 'diag' ? 'Conclua o diagnóstico para revelar.' : prox ? prox.obj : 'Concluir a ordem de serviço');
    setT($('dicaCont'), `${st.dicas}/3`);
    $('btnDica').disabled = st.dicas >= 3;
    setH($('pdaDicas'), f.dicas.slice(0, st.dicas).map((d) => `<li>${esc(d)}</li>`).join(''));
    setH($('pdaSec'), [
      [st.erros === 0, 'Sem erros', `${st.erros} erro(s)`],
      [st.dicas === 0, 'Sem dicas', `${st.dicas} dica(s)`],
      [st.t <= f.par, `Tempo-alvo ${mmss(f.par)}`, `Tempo-alvo ${mmss(f.par)} excedido`],
    ].map(([ok, a, b]) => `<span class="${ok ? 'ok' : 'no'}">${ok ? '◆' : '◇'} ${ok ? a : b}</span>`).join(''));
    setT($('pdaTempo'), '⏱ ' + mmss(st.t));
    setT($('pdaErros'), `✗ ${st.erros} · 💡 ${st.dicas}`);
    if (forcar || atualizarHUD._log !== J.log.length) {
      atualizarHUD._log = J.log.length;
      $('pdaLog').innerHTML = J.log.slice(0, 3).map((l, i) => `<div class="${l.tipo}${i === 0 ? ' novo' : ''}">${l.html}</div>`).join('');
    }
    // Quando a câmera acompanha o jogador até a mesa de periféricos, recolhe suavemente os painéis laterais
    const naMesaExterna = J.modoLivre && J.camX > 35;
    ['pda', 'inv'].forEach((id) => {
      const el = $(id);
      if (el) {
        el.style.transition = 'opacity 0.3s ease';
        el.style.opacity = naMesaExterna ? '0' : '1';
        el.style.pointerEvents = naMesaExterna ? 'none' : 'auto';
      }
    });
    const teleEl = document.querySelector('.tele');
    if (teleEl) {
      teleEl.style.transition = 'opacity 0.3s ease';
      teleEl.style.opacity = naMesaExterna ? '0' : '1';
    }
    atualizarTelemetria();
    atualizarInventario(forcar);
    atualizarTooltip();
    atualizarHoldUI();
  }

  function atualizarTooltip() {
    const tip = $('tip');
    const h = J.perto;
    if (!h || J.anim || J.hold || J.tela !== 'jogando') { tip.style.display = 'none'; tip._id = null; return; }
    const et = etapaAtual();
    const alvo = et && et.hs === h.id;
    const req = alvo ? ferrReq(et) : null;
    const acao = alvo ? (et.tipo === 'escolha' ? et.acao : acaoDe(et)) : 'Inspecionar';
    const html = `<div class="t-tag">${esc(h.tag)}</div><div class="t-nome">[${esc(h.nome)}]</div><div class="t-peca">${esc(h.peca)}</div>
      <div class="t-estado">${esc(h.info(J.m))}</div>
      <div class="t-acao"><kbd class="k-acao">E</kbd>${esc(acao)}</div>
      ${req ? `<div class="t-req">Requer: ${esc(FERRAMENTAS[req].nome)} (${ORDEM_FERRAMENTAS.indexOf(req) + 1})${J.ferr === req ? ' ✓' : ''}</div>` : ''}
      <div class="t-desc">${esc(h.desc)}</div>`;
    setH(tip, html);
    tip.style.display = 'block';
    const telaX = clamp(h.x - (J.camX || 0), 90, W - 90);
    tip.style.left = `${(telaX / W) * 100}%`;
    tip.style.top = `${(h.y / H) * 100}%`;
    tip.classList.toggle('abaixo', h.y < 170);
    tip.classList.toggle('longo', J.pertoT > 1.2);
  }

  function atualizarHoldUI() {
    const box = $('hold');
    if (!J.hold) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const et = J.hold.et;
    $('holdFill').style.width = `${clamp(J.hold.v, 0, 100)}%`;
    const z = $('holdZona');
    if (et.zona) { z.style.display = 'block'; z.style.left = `${et.zona[0]}%`; z.style.width = `${et.zona[1] - et.zona[0]}%`; }
    else { z.style.display = 'block'; z.style.left = '94%'; z.style.width = '6%'; }
    setT($('holdTxt'), et.zona ? 'Solte E dentro da faixa verde' : 'Continue segurando E até o clique das travas');
  }

  function alternarPda() {
    J.pdaAberto = !J.pdaAberto;
    $('pda').classList.toggle('recolhido', !J.pdaAberto);
    $('pdaToggle').textContent = J.pdaAberto ? '▾' : '▸';
  }

  let toastTimer = null;
  function toast(tipo, titulo, texto, dur) {
    const el = $('toast');
    el.className = `toast painel vis ${tipo}`;
    el.querySelector('b').textContent = titulo;
    el.querySelector('span').textContent = texto || '';
    el.querySelector('span').style.display = texto ? 'block' : 'none';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('vis'), dur || 3800);
  }
  function erro(t, x) { toast('erro', '✗ ' + t, x, 6000); log('erro', `<b>${esc(t)}</b> — ${esc(x)}`); }
  function aviso(t, x) { toast('aviso', t, x, 4800); A.tocar('alerta'); }
  function log(tipo, html) { J.log.unshift({ tipo, html }); if (J.log.length > 20) J.log.pop(); }

  /* =====================================================================
   * TELAS
   * ===================================================================== */
  const ov = $('overlay');
  function mostrarOverlay(html, leve) {
    ov.innerHTML = html;
    ov.className = 'overlay vis' + (leve ? ' leve' : '');
    const prim = ov.querySelector('[data-prim]') || ov.querySelector('.btn:not(:disabled)');
    if (prim) setTimeout(() => prim.focus({ preventScroll: true }), 30);
  }
  function esconderOverlay() { ov.className = 'overlay'; ov.innerHTML = ''; }
  function mostrarHUD(v) { $('hud').classList.toggle('oculto', !v); }

  function telaMenu() {
    J.tela = 'menu';
    J.fase = null; J.m = null; J.modoLivre = false; J.camX = 0;
    ['pda', 'inv'].forEach((id) => { const el = $(id); if (el) { el.style.opacity = '1'; el.style.pointerEvents = 'auto'; } });
    const teleEl = document.querySelector('.tele'); if (teleEl) teleEl.style.opacity = '1';
    mostrarHUD(false);
    A.pausarMusica(false);
    const pr = save.progresso;
    const proxima = FASES.find((f) => !(save.fases[f.n] && save.fases[f.n].concluida));
    const podeContinuar = !!pr || (!!proxima && proxima.n > 1);
    const livreLib = todasConcluidas();
    const ps = J.perfilSite;
    const conta = ps ? `<div class="menu-conta">Conta Konoha: <b>${esc(ps.nome || 'Visitante')}</b> · Nível ${ps.nivel} (${esc(ps.patente || '')}) · ${ps.xp} XP · <b style="color:#fbbf24">${ps.kcoins} K-Coins</b></div>`
      : `<div class="menu-conta">XP no jogo: <b>${save.totais.xp}</b> · K-Coins: <b style="color:#fbbf24">${save.totais.coins}</b></div>`;
    const nConq = Object.keys(save.conquistas).length;
    mostrarOverlay(`<div class="menu">
      <div class="eyebrow">KONOHA HARDWARE · SIMULADOR DE MANUTENÇÃO</div>
      <div class="logo-hq" style="margin-top:.4em">HARDWARE QUEST</div>
      <div class="logo-sub">Operação Gabinete</div>
      <p class="lema">“Seu conhecimento é a ferramenta. Seu diagnóstico é a solução.”</p>
      <div class="menu-lista">
        <button class="btn prim" data-acao="iniciar" data-prim>▶ Iniciar operação</button>
        <button class="btn" data-acao="continuar" ${podeContinuar ? '' : 'disabled'}>⟲ Continuar de onde parei${pr ? ` <small style="color:#64748b">(Fase ${pr.fase})</small>` : ''}</button>
        <button class="btn" data-acao="explorar" ${livreLib ? 'style="border-color:rgba(255,106,19,.55);color:#ffb27a"' : 'disabled'}>${livreLib ? '🕹️ Exploração Livre · Gabinete & Mesa' : '🔒 Exploração Livre (conclua as 5 fases)'}</button>
        <button class="btn" data-acao="fases">▦ Selecionar fase</button>
        <button class="btn" data-acao="manual">⌨ Manual de controles</button>
        <button class="btn" data-acao="config">⚙ Configurações</button>
        <button class="btn" data-acao="conquistas">🏆 Conquistas (${nConq}/${CONQUISTAS.length})</button>
        <button class="btn" data-acao="diario">📘 Diário técnico</button>
      </div>
      ${conta}
    </div>`);
  }

  function telaFases() {
    J.tela = 'fases';
    const cards = FASES.map((f) => {
      const lib = faseLiberada(f.n);
      const r = save.fases[f.n];
      const info = r && r.concluida ? `✓ Concluída · melhor ${mmss(r.melhorTempo)} · ${r.melhorPontos} pts` : lib ? 'Disponível' : '🔒 Conclua a fase anterior';
      return `<button class="btn fase-card" data-acao="briefing" data-arg="${f.n}" ${lib ? '' : 'disabled'}>
        <small>PASSO ${f.n} DE 5</small><b>${esc(f.nome)}</b><span>${esc(f.titulo)}</span><span style="color:${r && r.concluida ? '#4ade80' : '#64748b'}">${info}</span></button>`;
    }).join('');
    const livreBtn = todasConcluidas() ? '<button class="btn prim" data-acao="explorar">🕹️ Modo Exploração Livre (Gabinete + Periféricos)</button>' : '';
    mostrarOverlay(`<div class="janela larga painel"><div class="eyebrow">ORDENS DE SERVIÇO</div><h2>Selecionar fase</h2>
      <div class="fases">${cards}</div>
      <div class="acoes">${livreBtn}<button class="btn" data-acao="menu">← Voltar</button></div></div>`);
  }

  function telaManual() {
    J.tela = 'manual';
    const linhas = [
      ['<kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd>', 'Movimentar o técnico'],
      ['<kbd>Shift</kbd>', 'Correr'],
      ['<kbd>Espaço</kbd>', 'Pular (também salta para fora de um cabo)'],
      ['<kbd>W</kbd> <kbd>S</kbd> / <kbd>↑</kbd> <kbd>↓</kbd>', 'Escalar cabos e a grade da ventoinha (W também pula)'],
      ['<kbd class="k-acao">E</kbd>', 'Interagir. Em ações de precisão, segure E'],
      ['<kbd>1</kbd>–<kbd>6</kbd> / <kbd>Q</kbd>', 'Selecionar ferramenta do inventário (ou clique)'],
      ['<kbd>H</kbd>', 'Pedir dica progressiva (reduz o bônus)'],
      ['<kbd>I</kbd>', 'Modo raio-X: identifica todos os componentes'],
      ['<kbd>Tab</kbd>', 'Recolher/expandir o PDA de diagnóstico'],
      ['<kbd>Esc</kbd> / <kbd>P</kbd>', 'Pausar'],
    ].map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join('');
    mostrarOverlay(`<div class="janela painel"><div class="eyebrow">MANUAL DO TÉCNICO</div><h2>Controles</h2>
      <dl class="manual">${linhas}</dl>
      <div class="caixa" style="margin-top:1em"><h4>COMO JOGAR</h4><ul>
        <li>Leia a reclamação do cliente no PDA e observe a telemetria e o monitor do cliente.</li>
        <li>Explore o gabinete: suba pelos cabos trançados, pela grade da ventoinha e pelas peças.</li>
        <li>Aproxime-se dos pontos holográficos para identificar cada componente.</li>
        <li>Siga uma ordem lógica de manutenção: diagnosticar → desenergizar → corrigir → testar.</li>
        <li>Ferramentas erradas e escolhas incorretas contam como erro. Inspecionar nunca conta.</li>
      </ul></div>
      <div class="acoes"><button class="btn prim" data-acao="voltar" data-prim>← Voltar</button></div></div>`);
  }

  function telaConfig() {
    const c = save.config;
    const voltaPausa = J.telaVolta === 'pausa';
    J.tela = 'config';
    const sl = (id, nome) => `<label>${nome}<input type="range" min="0" max="100" value="${Math.round(c[id] * 100)}" data-cfg="${id}"><output id="out_${id}">${Math.round(c[id] * 100)}%</output></label>`;
    const ck = (id, nome) => `<label class="chk">${nome}<input type="checkbox" data-cfg="${id}" ${c[id] ? 'checked' : ''}></label>`;
    mostrarOverlay(`<div class="janela painel"><div class="eyebrow">CONFIGURAÇÕES</div><h2>Áudio, vídeo e assistência</h2>
      <div class="cfg">${sl('master', 'Volume geral')}${sl('musica', 'Música')}${sl('sfx', 'Efeitos sonoros')}
      ${ck('rgb', 'Iluminação RGB do gabinete')}${ck('particulas', 'Fluxo de ar e partículas')}${ck('guias', 'Guias de plataformas e cabos escaláveis')}
      ${ck('assistencia', 'Assistência: destacar sempre o componente-alvo (sem bônus extra)')}</div>
      <div class="acoes"><button class="btn prim" data-acao="voltar" data-prim>← Voltar</button>
      ${voltaPausa ? '' : '<button class="btn" data-acao="resetar" style="margin-left:auto;border-color:rgba(239,68,68,.5);color:#fca5a5">Apagar progresso</button>'}</div></div>`);
  }

  function telaConquistas() {
    J.tela = 'conquistas';
    const lista = CONQUISTAS.map((c) => {
      const ok = save.conquistas[c.id];
      return `<div class="conq ${ok ? 'ok' : ''} ${c.especial ? 'esp' : ''}"><div class="ic">${c.icone}</div><div><b>${esc(c.nome)}</b><span>${esc(c.desc)}${ok ? ` · ${new Date(ok).toLocaleDateString('pt-BR')}` : ''} · +${c.xp} XP · +${c.coins} K</span></div></div>`;
    }).join('');
    mostrarOverlay(`<div class="janela larga painel"><div class="eyebrow">CONQUISTAS · ${Object.keys(save.conquistas).length}/${CONQUISTAS.length}</div><h2>Mural do técnico</h2>
      <div class="conquistas">${lista}</div>
      <div class="acoes"><button class="btn prim" data-acao="voltar" data-prim>← Voltar</button>${todasConcluidas() ? '<button class="btn" data-acao="final">📊 Relatório final</button>' : ''}</div></div>`);
  }

  function blocoLicao(f) {
    const l = f.licao;
    return `<div class="caixa licao" style="margin-top:.6em"><h4>FASE ${f.n} · ${esc(f.nome)}</h4>
      <p><b>O que foi corrigido:</b> ${esc(l.corrigido)}</p>
      <p><b>Componente envolvido:</b> ${esc(l.componente)}</p>
      <p><b>Por que aconteceu:</b> ${esc(l.causa)}</p>
      <p><b>Como identificar num PC real:</b> ${esc(l.identificar)}</p>
      <p style="margin-top:.4em;color:#a5f3fc"><b>Saiba mais:</b> ${esc(l.extra)}</p></div>`;
  }

  function telaDiario(apenas) {
    const volta = J.tela === 'fim_fase' ? 'fim_fase' : 'menu';
    J.tela = 'diario';
    J.diarioVolta = volta;
    const fs = FASES.filter((f) => (apenas ? f.n === apenas : save.fases[f.n] && save.fases[f.n].concluida));
    const corpo = fs.length ? fs.map(blocoLicao).join('') : '<p>Conclua uma fase para registrar o aprendizado aqui.</p>';
    mostrarOverlay(`<div class="janela larga painel"><div class="eyebrow">DIÁRIO TÉCNICO</div><h2>O que você aprendeu</h2>${corpo}
      <div class="acoes"><button class="btn prim" data-acao="voltarDiario" data-prim>← Voltar</button></div></div>`);
  }

  function telaResetar() {
    J.tela = 'resetar';
    mostrarOverlay(`<div class="janela painel"><div class="eyebrow" style="color:#f87171">ATENÇÃO</div><h2>Apagar todo o progresso?</h2>
      <p>Fases liberadas, recordes, conquistas e o progresso salvo do jogo serão apagados neste navegador. O XP e as K-Coins já enviados à sua conta Konoha continuam lá.</p>
      <div class="acoes"><button class="btn" data-acao="config" data-prim>Cancelar</button><button class="btn" data-acao="confirmarReset" style="border-color:#ef4444;color:#fca5a5">Apagar</button></div></div>`);
  }

  function telaTerminal(depois) {
    J.tela = 'terminal';
    const linhas = [
      ['lj', 'KONOHA HARDWARE · PDA DE DIAGNÓSTICO v2.6'],
      ['dim', '(c) Oficina da Folha · bancada 03'],
      ['', ''],
      ['', '> Inicializando módulos de telemetria....... '], ['ok', 'OK'],
      ['', '> Calibrando sensores térmicos.............. '], ['ok', 'OK'],
      ['', '> Carregando banco de falhas (5 ordens)..... '], ['ok', 'OK'],
      ['', '> Conectando ao gabinete do cliente......... '], ['ok', 'OK'],
      ['', '> Ferramentas verificadas: chave PH2, pasta, kit de limpeza, cabos.'],
      ['', ''],
      ['lj', '> Técnico autenticado. Boa sorte.'],
    ];
    mostrarOverlay('<div class="terminal painel" id="term"></div>');
    const term = $('term');
    let i = 0, c = 0, html = '';
    const fim = () => { clearInterval(J.termTimer); J.termTimer = null; depois(); };
    J.termPular = fim;
    J.termTimer = setInterval(() => {
      if (i >= linhas.length) { clearInterval(J.termTimer); J.termTimer = null; setTimeout(() => { if (J.tela === 'terminal') fim(); }, 650); return; }
      const [cls, txt] = linhas[i];
      c += 3;
      const parcial = txt.slice(0, c);
      const quebra = cls === 'ok' || (i + 1 < linhas.length && linhas[i + 1][0] === 'ok') ? '' : '\n';
      term.innerHTML = html + `<span class="${cls}">${esc(parcial)}</span><span class="cursor"></span>`;
      if (c >= txt.length) {
        html += `<span class="${cls}">${esc(txt)}</span>` + quebra;
        if (cls === 'ok') A.tocar('ui');
        i++; c = 0;
      }
    }, 16);
  }

  function telaBriefing(n) {
    J.tela = 'briefing';
    J.briefingN = n;
    const f = FASES[n - 1];
    const ferr = f.ferramentas.length ? f.ferramentas.map((id) => FERRAMENTAS[id].nome).join(' · ') : 'Nenhuma no início — o cabo certo será identificado durante o diagnóstico';
    const r = save.fases[n];
    mostrarOverlay(`<div class="janela larga painel" style="border-left:3px solid var(--orange)">
      <div class="eyebrow">ORDEM DE SERVIÇO · PASSO ${n} DE 5</div>
      <h2>FASE ${n} — <em>${esc(f.nome)}</em></h2>
      <p style="font-weight:700;color:#fff">${esc(f.titulo)}</p>
      <p class="cliente">${esc(f.cliente)}</p>
      <div class="grade2">
        <div class="caixa"><h4>PROBLEMA</h4><p>${esc(f.problema)}</p></div>
        <div class="caixa"><h4>OBJETIVO PRINCIPAL</h4><p>${esc(f.objetivo)}</p></div>
        <div class="caixa"><h4>COMPONENTES ENVOLVIDOS</h4><p>${esc(f.componentes.join(' · '))}</p></div>
        <div class="caixa"><h4>FERRAMENTAS DISPONÍVEIS</h4><p>${esc(ferr)}</p></div>
        <div class="caixa"><h4>OBJETIVOS SECUNDÁRIOS</h4><p>Sem erros (+50 XP) · Sem dicas (+30 XP) · Até ${mmss(f.par)} (+40 XP)</p></div>
        <div class="caixa"><h4>RECOMPENSA</h4><p>${f.xp} XP · ${f.coins} K-Coins${r && r.concluida ? ' <span style="color:#64748b">(repetição: 20% do XP, sem K-Coins)</span>' : ''}</p></div>
      </div>
      <div class="acoes"><button class="btn prim" data-acao="jogar" data-arg="${n}" data-prim>▶ Iniciar diagnóstico</button><button class="btn" data-acao="fases">← Fases</button></div></div>`);
  }

  function pausar() {
    if (J.tela !== 'jogando') return;
    J.tela = 'pausa';
    J.hold = null;
    for (const k in keys) keys[k] = false;
    A.pausarMusica(true);
    mostrarHUD(true);
    const subtituloPausa = J.modoLivre
      ? `Modo Exploração Livre · ${mmss(J.st.t)}`
      : `Fase ${J.fase.n} · ${esc(J.fase.nome)} · ${mmss(J.st.t)}`;
    const btnReiniciar = J.modoLivre
      ? '<button class="btn" data-acao="explorar">⟲ Voltar ao início do gabinete</button>'
      : '<button class="btn" data-acao="reiniciarFase">⟲ Reiniciar fase</button>';
    mostrarOverlay(`<div class="janela painel" style="width:min(92%,26em);text-align:center">
      <div class="eyebrow">SIMULAÇÃO PAUSADA</div><h2>Pausa</h2>
      <p style="margin-bottom:.6em">${subtituloPausa}</p>
      <div class="menu-lista">
        <button class="btn prim" data-acao="retomar" data-prim>▶ Continuar</button>
        ${btnReiniciar}
        <button class="btn" data-acao="configPausa">⚙ Configurações</button>
        <button class="btn" data-acao="menu">⌂ Voltar ao menu</button>
      </div></div>`, true);
  }
  function retomar() {
    esconderOverlay();
    J.tela = 'jogando';
    A.pausarMusica(false);
    ultimo = performance.now();
  }

  /* ---------------- Modo Exploração Livre (pós-campanha: Gabinete + Mesa de Periféricos) ---------------- */
  function iniciarExploracaoLivre() {
    J.modoLivre = true;
    J.camX = 0;
    J.fase = {
      n: 5,
      nome: 'Exploração Livre',
      titulo: 'Gabinete 100% revisado + Mesa de Periféricos liberada',
      cliente: 'Mestre da Oficina Konoha',
      problema: 'Todas as 5 ordens de serviço foram concluídas! Passeie livremente pelo gabinete ou saia pela ventoinha frontal inferior rumo à mesa de periféricos.',
      etapas: [{ id: 'livre', hs: '__nenhum__', obj: 'Saia pela ventoinha frontal inferior (direita do PSU Shroud) para explorar a mesa e os periféricos!' }],
      dicas: [
        'Suba no PSU Shroud (plataforma inferior direita) e caminhe para a direita para atravessar a ventoinha até a mesa!',
        'A câmera acompanha você até o teclado mecânico, monitor 165Hz, mouse gamer e headset.',
        'Aperte E perto da raposinha ou de qualquer periférico para interagir e inspecionar!',
      ],
      par: 5999,
    };
    J.etapa = 0;
    J.m = maquinaBase();
    J.m.on = true; J.m.luz = 1; J.m.fanRpm = 960; J.m.temp = 39; J.m.posBoot = 99;
    J.st = { t: 0, erros: 0, dicas: 0, runId: 'livre' };
    J.inv = []; J.ferr = null; J.anim = null; J.hold = null; J.escolha = null; J.celebrar = 0; J.log = []; J.cooldown = 0;
    parts.length = 0; floats.length = 0;
    Object.assign(player, { x: 455, y: 450, vx: 0, vy: 0, dir: 1, pose: 'idle', squash: 0, susto: 0 });
    log('ok', '<b>Modo Exploração Livre</b> — saia pela ventoinha frontal inferior para visitar a mesa e os periféricos!');
    esconderOverlay();
    mostrarHUD(true);
    J.tela = 'jogando';
    A.pausarMusica(false);
    A.ligarMusica();
    A.tocar('conquista');
    atualizarHUD(true);
    toast('ok', '🕹️ Exploração Livre Liberada!', 'Ande pelo gabinete ou saia pela ventoinha frontal inferior para conhecer a mesa de periféricos!', 5600);
    ultimo = performance.now();
  }

  /* ---------------- Início de fase ---------------- */
  function iniciarFase(n, retomarDe) {
    J.modoLivre = false;
    J.camX = 0;
    const f = FASES[n - 1];
    J.fase = f; J.etapa = 0;
    J.m = maquinaBase();
    f.init(J.m);
    J.st = { t: 0, erros: 0, dicas: 0, slotPrimeira: true, pastaPrimeira: true, caboPrimeira: true, ssdPrimeira: true, runId: `hq${n}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
    J.inv = [...f.ferramentas]; J.ferr = null; J.anim = null; J.hold = null; J.escolha = null; J.celebrar = 0; J.log = []; J.cooldown = 0;
    parts.length = 0; floats.length = 0;
    Object.assign(player, { x: 455, y: 450, vx: 0, vy: 0, dir: 1, pose: 'idle', squash: 0, susto: 0 });
    if (retomarDe && retomarDe.etapa > 0) {
      for (let i = 0; i < retomarDe.etapa && i < f.etapas.length; i++) {
        const et = f.etapas[i];
        et.apply(J.m);
        if (et.ganha && !J.inv.includes(et.ganha)) J.inv.push(et.ganha);
      }
      J.etapa = Math.min(retomarDe.etapa, f.etapas.length - 1);
      Object.assign(J.st, { t: retomarDe.t || 0, erros: retomarDe.erros || 0, dicas: retomarDe.dicas || 0 });
      if (!J.m.on) J.m.temp = Math.min(J.m.temp, 45);
      log('aviso', '<b>Progresso restaurado</b> — continuando de onde você parou.');
    }
    J.m.luz = J.m.on ? 1 : 0;
    J.m.fanRpm = J.m.on ? 900 : 0;
    J.m.posBoot = 99;
    log('', `<b>Ordem de serviço aberta</b> — ${esc(f.cliente)}`);
    esconderOverlay();
    mostrarHUD(true);
    J.tela = 'jogando';
    A.pausarMusica(false);
    A.ligarMusica();
    A.tocar('alerta');
    atualizarHUD(true);
    toast('info', `FASE ${f.n} · ${f.nome}`, f.titulo, 4200);
    salvarProgresso();
    ultimo = performance.now();
  }

  function salvarProgresso() {
    if (!J.fase || J.modoLivre) return;
    save.progresso = { fase: J.fase.n, etapa: J.etapa, t: Math.round(J.st.t), erros: J.st.erros, dicas: J.st.dicas };
    gravar();
  }

  /* ---------------- Fim de fase: XP, K-Coins, conquistas ---------------- */
  function verificarConquistas(f, st) {
    const novas = [];
    const ganha = (id) => { if (!save.conquistas[id]) { save.conquistas[id] = new Date().toISOString(); novas.push(CONQUISTAS.find((c) => c.id === id)); } };
    if (f.n === 1) ganha('tecnico_iniciante');
    if (st.dicas === 0) ganha('detetive');
    if (f.n === 2 && st.slotPrimeira) ganha('mestre_memoria');
    if (f.n === 3 && st.pastaPrimeira) ganha('refrigeracao');
    if (f.n === 4) ganha('guardiao_gpu');
    if (f.n === 5) ganha('armazenamento');
    if (st.erros === 0 && st.dicas === 0 && st.t <= f.par) ganha('mestre_oficina');
    if (todasConcluidas()) ganha('mestre_konoha');
    return novas;
  }

  function finalizarFase() {
    const f = J.fase, st = J.st;
    const reg = save.fases[f.n] || {};
    const primeira = !reg.concluida;
    const bon = { base: f.xp, semErro: st.erros === 0 ? 50 : 0, semDica: st.dicas === 0 ? 30 : 0, tempo: st.t <= f.par ? 40 : st.t <= f.par * 1.5 ? 20 : 0 };
    let xp = bon.base + bon.semErro + bon.semDica + bon.tempo;
    let coins = f.coins + (st.erros === 0 ? 10 : 0) + (st.dicas === 0 ? 5 : 0);
    if (!primeira) { xp = Math.round(xp * 0.2); coins = 0; }
    const pontos = Math.max(100, Math.round(f.xp * 10 + bon.semErro * 6 + bon.semDica * 6 + Math.max(0, f.par - st.t) * 4 - st.erros * 80 - st.dicas * 60));
    reg.concluida = true;
    reg.melhorTempo = Math.min(reg.melhorTempo || Infinity, Math.round(st.t));
    reg.melhorPontos = Math.max(reg.melhorPontos || 0, pontos);
    reg.ultimo = { tempo: Math.round(st.t), erros: st.erros, dicas: st.dicas, xp, coins, pontos, data: new Date().toISOString() };
    save.fases[f.n] = reg;
    const novas = verificarConquistas(f, st);
    let xpConq = 0, coinsConq = 0;
    novas.forEach((c) => { xpConq += c.xp; coinsConq += c.coins; });
    const xpTotal = xp + xpConq, coinsTotal = coins + coinsConq;
    save.totais.xp += xpTotal;
    save.totais.coins += coinsTotal;
    const prox = FASES.find((x) => !(save.fases[x.n] && save.fases[x.n].concluida));
    save.progresso = prox ? { fase: prox.n, etapa: 0, t: 0, erros: 0, dicas: 0 } : null;
    gravar();
    J.ultimoResultado = { f, st: { ...st }, bon, xp, coins, xpConq, coinsConq, xpTotal, coinsTotal, pontos, primeira, novas, tempAntes: J.m.tempPico, tempDepois: Math.round(J.m.temp) };
    enviarAoSite('fase-concluida', {
      runId: st.runId, fase: f.n, titulo: `Hardware Quest · Fase ${f.n}: ${f.nome}`, xp: xpTotal, kcoins: coinsTotal,
      etapas: f.etapas.length, erros: st.erros, dicas: st.dicas, tempo: Math.round(st.t), pontos,
      conquistas: novas.map((c) => ({ id: c.id, nome: c.nome })), campanhaCompleta: todasConcluidas(),
    });
    if (novas.length) setTimeout(() => A.tocar('conquista'), 600);
    telaFimFase();
  }

  function telaFimFase() {
    J.tela = 'fim_fase';
    mostrarHUD(false);
    const r = J.ultimoResultado, f = r.f;
    const conq = r.novas.length ? `<div style="margin-top:.5em">${r.novas.map((c) => `<span class="badge-conq">${c.icone} ${esc(c.nome)} · +${c.xp} XP +${c.coins} K</span>`).join('')}</div>` : '';
    const temp = f.n === 3 && r.tempAntes ? `<div class="caixa" style="margin-top:.6em"><h4>TELEMETRIA TÉRMICA</h4><p>Antes: <b style="color:#f87171">${r.tempAntes} °C</b> → Depois: <b style="color:#4ade80">${r.tempDepois} °C</b> (em uso, estabilizando)</p></div>` : '';
    const prox = f.n < 5 ? `<button class="btn prim" data-acao="briefing" data-arg="${f.n + 1}" data-prim>Próxima fase →</button>` : '';
    const final = todasConcluidas() ? `<button class="btn ${f.n === 5 ? 'prim' : ''}" data-acao="final" ${f.n === 5 ? 'data-prim' : ''}>📊 Relatório final</button><button class="btn" data-acao="explorar" style="border-color:rgba(255,106,19,.55);color:#ffb27a">🕹️ Explorar Gabinete &amp; Mesa</button>` : '';
    mostrarOverlay(`<div class="janela larga painel">
      <div class="eyebrow" style="color:#4ade80">ORDEM DE SERVIÇO CONCLUÍDA · PASSO ${f.n} DE 5</div>
      <h2>FASE ${f.n} — <em>${esc(f.nome)}</em></h2>
      <div class="recompensas">
        <div class="rec xp"><b>+${r.xpTotal}</b><span>XP</span></div>
        <div class="rec kc"><b>+${r.coinsTotal}</b><span>K-COINS</span></div>
        <div class="rec pt"><b>${r.pontos}</b><span>PONTOS</span></div>
        <div class="rec"><b>${mmss(r.st.t)}</b><span>TEMPO</span></div>
      </div>
      <div class="grade2">
        <div class="detalhe">
          <div><span>XP da fase</span><b>${r.bon.base}</b></div>
          <div><span>Bônus sem erros</span><b>${r.bon.semErro ? '+' + r.bon.semErro : '—'}</b></div>
          <div><span>Bônus sem dicas</span><b>${r.bon.semDica ? '+' + r.bon.semDica : '—'}</b></div>
          <div><span>Bônus de tempo (alvo ${mmss(f.par)})</span><b>${r.bon.tempo ? '+' + r.bon.tempo : '—'}</b></div>
          <div><span>Conquistas</span><b>${r.xpConq ? '+' + r.xpConq + ' XP · +' + r.coinsConq + ' K' : '—'}</b></div>
          ${r.primeira ? '' : '<div><span>Repetição</span><b>20% do XP · sem K-Coins</b></div>'}
        </div>
        <div class="detalhe">
          <div><span>Erros cometidos</span><b>${r.st.erros}</b></div>
          <div><span>Dicas utilizadas</span><b>${r.st.dicas}/3</b></div>
          <div><span>Tarefas executadas</span><b>${f.etapas.length}</b></div>
          <div><span>Melhor tempo</span><b>${mmss(save.fases[f.n].melhorTempo)}</b></div>
          <div><span>Recorde de pontos</span><b>${save.fases[f.n].melhorPontos}</b></div>
        </div>
      </div>
      ${conq}${temp}
      ${blocoLicao(f)}
      <p style="font-size:.78em;color:#64748b;margin-top:.6em">${J.perfilSite ? 'XP e K-Coins enviados para a sua conta Konoha Hardware.' : 'Abra o jogo pela aba “Mini-Game” do site para somar XP e K-Coins à sua conta Konoha.'}</p>
      <div class="acoes">${prox}${final}<button class="btn" data-acao="diarioFase" data-arg="${f.n}">📘 Rever aprendizado</button><button class="btn" data-acao="jogar" data-arg="${f.n}">⟲ Repetir</button><button class="btn" data-acao="menu">⌂ Menu</button></div></div>`);
  }

  function telaFinal() {
    J.tela = 'final';
    mostrarHUD(false);
    let pts = 0, tempo = 0, erros = 0, dicas = 0;
    const linhas = FASES.map((f) => {
      const r = save.fases[f.n] || {};
      const u = r.ultimo || {};
      pts += r.melhorPontos || 0; tempo += u.tempo || 0; erros += u.erros || 0; dicas += u.dicas || 0;
      return `<tr><td>${f.n}. ${esc(f.nome)}</td><td>${r.concluida ? '✓' : '—'}</td><td>${u.tempo != null ? mmss(u.tempo) : '—'}</td><td>${u.erros ?? '—'}</td><td>${u.dicas ?? '—'}</td><td>${r.melhorPontos || '—'}</td></tr>`;
    }).join('');
    const conq = CONQUISTAS.filter((c) => save.conquistas[c.id]).map((c) => `<span class="badge-conq">${c.icone} ${esc(c.nome)}</span>`).join('') || '<span style="color:#64748b">Nenhuma ainda</span>';
    const mestre = save.conquistas.mestre_konoha;
    mostrarOverlay(`<div class="janela larga painel" style="${mestre ? 'border:1px solid var(--orange)' : ''}">
      <div class="eyebrow">RELATÓRIO FINAL · HARDWARE QUEST</div>
      <h2>${mestre ? '🍥 CONQUISTA: <em>MESTRE DA KONOHA HARDWARE</em>' : 'Campanha em andamento'}</h2>
      <p>${mestre ? 'As cinco ordens de serviço foram concluídas. Energia, memória, refrigeração, GPU e armazenamento: você diagnosticou e consertou cada falha como um técnico de verdade.' : 'Conclua as cinco fases para receber o título máximo.'}</p>
      <div class="recompensas">
        <div class="rec pt"><b>${pts}</b><span>PONTUAÇÃO TOTAL</span></div>
        <div class="rec xp"><b>${save.totais.xp}</b><span>XP CONQUISTADO</span></div>
        <div class="rec kc"><b>${save.totais.coins}</b><span>K-COINS</span></div>
        <div class="rec"><b>${mmss(tempo)}</b><span>TEMPO TOTAL</span></div>
      </div>
      <div class="detalhe" style="grid-template-columns:1fr 1fr;display:grid;gap:.2em 1.2em"><div><span>Erros cometidos</span><b>${erros}</b></div><div><span>Dicas utilizadas</span><b>${dicas}</b></div></div>
      <table class="tabela"><thead><tr><th>FASE</th><th>OK</th><th>TEMPO</th><th>ERROS</th><th>DICAS</th><th>RECORDE</th></tr></thead><tbody>${linhas}</tbody></table>
      <div class="caixa" style="margin-top:.8em"><h4>CONQUISTAS DESBLOQUEADAS · ${Object.keys(save.conquistas).length}/${CONQUISTAS.length}</h4><div>${conq}</div></div>
      <div class="acoes">${todasConcluidas() ? '<button class="btn prim" data-acao="explorar" data-prim>🕹️ Explorar Gabinete &amp; Mesa Livremente</button>' : ''}<button class="btn ${todasConcluidas() ? '' : 'prim'}" data-acao="menu" ${todasConcluidas() ? '' : 'data-prim'}>⌂ Menu</button><button class="btn" data-acao="diario">📘 Diário técnico</button></div></div>`);
  }

  /* ---------------- Integração com o site (postMessage) ---------------- */
  function enviarAoSite(tipo, dados) {
    try {
      if (window.parent && window.parent !== window) {
        const destino = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
        window.parent.postMessage(Object.assign({ origem: 'hardware-quest', tipo }, dados), destino);
      }
    } catch (e) { /* jogo aberto fora do site */ }
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    if (window.location.origin !== 'null' && e.origin !== window.location.origin) return;
    const d = e.data;
    if (!d || d.origem !== 'konoha-site') return;
    if (d.tipo === 'perfil') {
      A.silenciadoPeloSite = d.som === false;
      A.aplicarVolumes();
      J.perfilSite = { nome: d.nome, nivel: d.nivel, patente: d.patente, xp: d.xp, kcoins: d.kcoins };
      if (J.tela === 'menu') telaMenu();
    }
  });

  /* ---------------- Teclado/cliques nas telas ---------------- */
  function teclaTela(k, e) {
    if (J.tela === 'terminal') { e.preventDefault(); if (J.termPular) J.termPular(); return; }
    if (J.tela === 'escolha') {
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n) { escolherOpcao(Number(n[1]) - 1); e.preventDefault(); return; }
      if (k === 'enter' && J.escolha && J.escolha.resolvida) { e.preventDefault(); continuarEscolha(); }
      return;
    }
    if (k === 'escape' || (k === 'p' && J.tela === 'pausa')) {
      e.preventDefault();
      if (J.tela === 'pausa') retomar();
      else if (['fases', 'manual', 'conquistas'].includes(J.tela)) acao('voltar');
      else if (J.tela === 'config') acao('voltar');
      else if (J.tela === 'diario') acao('voltarDiario');
      else if (J.tela === 'briefing') telaFases();
      return;
    }
    if (k === 'arrowdown' || k === 'arrowup') {
      const bts = [...ov.querySelectorAll('.btn:not(:disabled)')];
      if (!bts.length) return;
      e.preventDefault();
      const i = bts.indexOf(document.activeElement);
      const n = k === 'arrowdown' ? (i + 1) % bts.length : (i - 1 + bts.length) % bts.length;
      bts[n].focus();
      A.tocar('ui');
    }
  }

  function acao(nome, arg) {
    A.iniciar();
    switch (nome) {
      case 'iniciar': telaTerminal(() => telaBriefing(1)); break;
      case 'continuar': {
        const pr = save.progresso;
        if (pr && faseLiberada(pr.fase)) iniciarFase(pr.fase, pr);
        else { const prox = FASES.find((f) => !(save.fases[f.n] && save.fases[f.n].concluida)); if (prox) telaBriefing(prox.n); }
        break;
      }
      case 'fases': telaFases(); break;
      case 'manual': J.telaVolta = J.tela === 'pausa' ? 'pausa' : 'menu'; telaManual(); break;
      case 'config': J.telaVolta = J.tela === 'pausa' || J.telaVolta === 'pausa' && J.tela === 'resetar' ? 'pausa' : 'menu'; telaConfig(); break;
      case 'configPausa': J.telaVolta = 'pausa'; telaConfig(); break;
      case 'conquistas': telaConquistas(); break;
      case 'diario': telaDiario(); break;
      case 'diarioFase': telaDiario(Number(arg)); break;
      case 'voltarDiario': if (J.diarioVolta === 'fim_fase') telaFimFase(); else telaMenu(); break;
      case 'final': telaFinal(); break;
      case 'briefing': telaBriefing(Number(arg)); break;
      case 'jogar': iniciarFase(Number(arg)); break;
      case 'explorar': if (todasConcluidas()) iniciarExploracaoLivre(); break;
      case 'menu': if (J.tela === 'pausa') salvarProgresso(); J.telaVolta = 'menu'; telaMenu(); break;
      case 'voltar':
        if (J.telaVolta === 'pausa') { J.tela = 'jogando'; J.telaVolta = 'menu'; pausar(); }
        else telaMenu();
        break;
      case 'retomar': retomar(); break;
      case 'reiniciarFase': iniciarFase(J.fase.n); break;
      case 'resetar': telaResetar(); break;
      case 'confirmarReset': {
        const cfg = save.config;
        save = saveVazio(); save.config = cfg; gravar();
        telaMenu();
        break;
      }
      case 'opcao': escolherOpcao(Number(arg)); break;
      case 'continuarEscolha': continuarEscolha(); break;
      case 'ferr': selecionarFerramenta(arg); break;
      default: return;
    }
    if (!['opcao', 'ferr'].includes(nome)) A.tocar('ui');
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]');
    if (b && !b.disabled) {
      acao(b.dataset.acao, b.dataset.arg);
      if (J.tela === 'jogando' && document.activeElement) document.activeElement.blur();
      return;
    }
    if (e.target.id === 'pdaToggle') alternarPda();
    if (e.target.closest('#btnDica')) pedirDica();
    // botões do HUD não podem segurar o foco (Espaço/Enter os acionariam durante o jogo)
    if (J.tela === 'jogando' && document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (J.tela === 'jogando' && e.target === cv && pertoDaRaposa()) {
      const rect = cv.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * W + (J.camX || 0);
      const my = ((e.clientY - rect.top) / rect.height) * H;
      if (Math.hypot(mx - RAPOSA_POS.x, my - (RAPOSA_POS.y - 14)) < 38) interagirRaposa();
    }
  });
  ov.addEventListener('input', (e) => {
    const el = e.target;
    const id = el.dataset.cfg;
    if (!id) return;
    if (el.type === 'range') { save.config[id] = Number(el.value) / 100; const o = $('out_' + id); if (o) o.textContent = el.value + '%'; }
    else save.config[id] = el.checked;
    A.configurar(save.config);
    gravar();
  });

  /* =====================================================================
   * LAÇO PRINCIPAL
   * ===================================================================== */
  let ultimo = performance.now(), acum = 0;
  const PASSO = 1 / 60;
  function loop(agora) {
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    const ativo = J.tela === 'jogando' || J.tela === 'escolha';
    if (J.tela === 'jogando') {
      acum += dt;
      while (acum >= PASSO) { passoFisica(); acum -= PASSO; }
      // Câmera acompanha suavemente o jogador quando ele sai do gabinete rumo à mesa de periféricos
      const camAlvo = J.modoLivre && player.x > 660 ? clamp(player.x - 420, 0, 620) : 0;
      J.camX = lerp(J.camX || 0, camAlvo, 0.09);
      J.gt += dt;
      J.st.t += dt;
      J.cooldown = Math.max(0, J.cooldown - dt);
      J.raposaPulo = Math.max(0, J.raposaPulo - dt);
      player.susto = Math.max(0, player.susto - dt);
      player.piscar -= dt; if (player.piscar < 0) player.piscar = rnd(2.5, 5);
      detectarPerto(dt);
      atualizarAnim(dt);
      atualizarHold(dt);
      atualizarMaquina(dt);
      atualizarParticulas();
      if (J.celebrar > 0) {
        J.celebrar -= dt;
        if (Math.random() < 0.3) confete();
        if (J.celebrar <= 0) finalizarFase();
      }
      atualizarHUD(false);
    } else if (J.tela === 'escolha') {
      J.st.t += dt;
      atualizarHUD(false);
    } else if (!ativo && J.tela !== 'pausa' && J.tela !== 'config' && J.tela !== 'manual') {
      J.gt += dt; // menu: cenário ambiente
    }
    desenharCena();
    if (J.m) desenharMonitor();
    requestAnimationFrame(loop);
  }

  // Dispara a busca das fontes usadas no canvas
  if (document.fonts && document.fonts.load) {
    document.fonts.load('bold 10px "JetBrains Mono"').catch(() => {});
    document.fonts.load('bold 10px "Inter"').catch(() => {});
  }

  telaMenu();
  enviarAoSite('pronto', {});
  requestAnimationFrame(loop);

  // Ganchos para testes automatizados (não afetam o jogo)
  window.__HQ = { J, player, save: () => save, iniciarFase, acao, HOTSPOTS };
})();
