/* =====================================================================
 * HARDWARE QUEST · Motor de áudio (Web Audio API, 100% sintetizado)
 * Canais separados: geral, música e efeitos. Variação aleatória de
 * timbre/altura para evitar repetição cansativa.
 * ===================================================================== */
(function () {
  'use strict';

  const rnd = (a, b) => a + Math.random() * (b - a);

  const HQAudio = {
    ctx: null, master: null, musica: null, sfx: null, ruidoBuf: null,
    cfg: { master: 0.8, musica: 0.45, sfx: 0.8 },
    silenciadoPeloSite: false,
    musicaLigada: false, musicaPausada: false, proxNota: 0, passoMusica: 0, timer: null,
    ultimo: {},

    iniciar() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return true;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch (e) {
        return false;
      }
      this.master = this.ctx.createGain();
      this.musica = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.musica.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      this.ruidoBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.ruidoBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.aplicarVolumes();
      return true;
    },

    configurar(cfg) {
      Object.assign(this.cfg, cfg);
      this.aplicarVolumes();
    },

    aplicarVolumes() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.silenciadoPeloSite ? 0 : this.cfg.master, t, 0.05);
      this.musica.gain.setTargetAtTime(this.musicaPausada ? this.cfg.musica * 0.08 : this.cfg.musica * 0.32, t, 0.15);
      this.sfx.gain.setTargetAtTime(this.cfg.sfx, t, 0.05);
    },

    tom(f, ini, dur, tipo, vol, fFim, destino) {
      if (!this.ctx) return;
      const c = this.ctx;
      const t0 = c.currentTime + (ini || 0);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = tipo || 'sine';
      o.frequency.setValueAtTime(f, t0);
      if (fFim) o.frequency.exponentialRampToValueAtTime(Math.max(20, fFim), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.15, t0 + Math.min(0.02, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(destino || this.sfx);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    },

    ruido(ini, dur, vol, freq, q, tipoFiltro, freqFim) {
      if (!this.ctx) return;
      const c = this.ctx;
      const t0 = c.currentTime + (ini || 0);
      const s = c.createBufferSource();
      s.buffer = this.ruidoBuf;
      s.playbackRate.value = rnd(0.9, 1.1);
      const f = c.createBiquadFilter();
      f.type = tipoFiltro || 'bandpass';
      f.frequency.setValueAtTime(freq || 1000, t0);
      if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t0 + dur);
      f.Q.value = q || 1;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.1, t0 + Math.min(0.01, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f);
      f.connect(g);
      g.connect(this.sfx);
      s.start(t0, Math.random() * 0.3);
      s.stop(t0 + dur + 0.05);
    },

    /** Evita metralhar o mesmo som (ex.: passos) */
    pode(nome, intervalo) {
      const agora = performance.now();
      if (this.ultimo[nome] && agora - this.ultimo[nome] < intervalo) return false;
      this.ultimo[nome] = agora;
      return true;
    },

    tocar(nome) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      switch (nome) {
        case 'passo':
          if (!this.pode('passo', 120)) return;
          this.ruido(0, 0.05, 0.05, rnd(1400, 2400), 2.5, 'bandpass');
          this.tom(rnd(90, 120), 0, 0.04, 'sine', 0.03);
          break;
        case 'pulo':
          this.tom(rnd(260, 300), 0, 0.14, 'square', 0.035, rnd(520, 600));
          break;
        case 'aterrissar':
          if (!this.pode('aterrissar', 150)) return;
          this.ruido(0, 0.08, 0.07, 500, 1, 'lowpass');
          this.tom(85, 0, 0.07, 'sine', 0.06, 55);
          break;
        case 'escalar':
          if (!this.pode('escalar', 210)) return;
          this.ruido(0, 0.06, 0.035, rnd(2500, 3500), 3, 'bandpass');
          break;
        case 'encaixe':
          this.ruido(0, 0.03, 0.12, 3200, 2, 'highpass');
          this.tom(1300, 0, 0.04, 'square', 0.04);
          this.ruido(0.07, 0.04, 0.14, 2600, 2, 'highpass');
          this.tom(900, 0.07, 0.06, 'triangle', 0.06);
          break;
        case 'desencaixe':
          this.ruido(0, 0.05, 0.1, 2200, 2, 'highpass');
          this.tom(700, 0.02, 0.12, 'triangle', 0.05, 380);
          break;
        case 'trava':
          this.ruido(0, 0.025, 0.15, 4200, 3, 'highpass');
          this.ruido(0.09, 0.025, 0.15, 3800, 3, 'highpass');
          this.tom(1600, 0.09, 0.03, 'square', 0.03);
          break;
        case 'chave':
          this.ruido(0, 0.04, 0.16, 1800, 1.5, 'bandpass');
          this.tom(160, 0, 0.08, 'square', 0.05, 90);
          break;
        case 'botao':
          this.ruido(0, 0.03, 0.1, 2400, 2, 'bandpass');
          this.tom(420, 0, 0.05, 'triangle', 0.05);
          break;
        case 'parafuso':
          for (let i = 0; i < 6; i++) this.ruido(i * 0.065, 0.03, 0.07, rnd(3000, 4200), 4, 'bandpass');
          break;
        case 'limpeza':
          this.ruido(0, 0.35, 0.06, 5000, 0.8, 'highpass', 2500);
          this.ruido(0.38, 0.3, 0.05, 4200, 0.8, 'highpass', 2200);
          break;
        case 'pasta':
          if (!this.pode('pasta', 180)) return;
          this.ruido(0, 0.16, 0.05, 380, 2, 'lowpass');
          break;
        case 'pelicula':
          this.ruido(0, 0.6, 0.06, 1200, 1, 'bandpass', 4200);
          break;
        case 'scan':
          this.tom(880, 0, 0.06, 'sine', 0.05);
          this.tom(1320, 0.08, 0.06, 'sine', 0.05);
          this.tom(1760, 0.16, 0.1, 'sine', 0.04);
          break;
        case 'ligar':
          // zumbido subindo + bipe de POST
          this.tom(55, 0, 1.6, 'sawtooth', 0.04, 110);
          this.ruido(0.1, 1.6, 0.04, 300, 0.7, 'lowpass', 1600);
          this.tom(1000, 2.0, 0.16, 'square', 0.05);
          break;
        case 'post_ok':
          this.tom(659, 0, 0.12, 'triangle', 0.1);
          this.tom(988, 0.1, 0.25, 'triangle', 0.1);
          break;
        case 'falha_boot':
          this.tom(440, 0, 0.35, 'square', 0.05);
          this.tom(440, 0.5, 0.35, 'square', 0.05);
          break;
        case 'alerta':
          this.tom(880, 0, 0.08, 'square', 0.04);
          this.tom(880, 0.14, 0.08, 'square', 0.04);
          break;
        case 'erro':
          this.tom(277, 0, 0.14, 'sawtooth', 0.06);
          this.tom(220, 0.11, 0.22, 'sawtooth', 0.06);
          break;
        case 'sucesso':
          this.tom(rnd(690, 710), 0, 0.1, 'triangle', 0.09);
          this.tom(rnd(1040, 1060), 0.08, 0.18, 'triangle', 0.09);
          break;
        case 'faisca':
          if (!this.pode('faisca', 300)) return;
          this.ruido(0, 0.07, 0.05, 6000, 2, 'highpass');
          break;
        case 'ui':
          this.tom(rnd(600, 640), 0, 0.05, 'sine', 0.05);
          break;
        case 'dica':
          this.tom(784, 0, 0.08, 'sine', 0.07);
          this.tom(1175, 0.07, 0.14, 'sine', 0.06);
          break;
        case 'missao':
          [523, 659, 784, 988, 1047].forEach((f, i) => this.tom(f, i * 0.1, 0.22 + i * 0.05, i < 3 ? 'triangle' : 'sine', 0.11));
          break;
        case 'conquista':
          [784, 988, 1175, 1568].forEach((f, i) => this.tom(f, i * 0.08, 0.3, 'triangle', 0.08));
          break;
        default:
          break;
      }
    },

    /* --------- Música ambiente gerativa (retrô tecnológica) --------- */
    ligarMusica() {
      if (!this.ctx || this.musicaLigada) return;
      this.musicaLigada = true;
      this.proxNota = this.ctx.currentTime + 0.2;
      this.passoMusica = 0;
      this.timer = setInterval(() => this.agendar(), 120);
    },

    pausarMusica(p) {
      this.musicaPausada = !!p;
      this.aplicarVolumes();
    },

    agendar() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const bpm = 84;
      const semi = 60 / bpm / 2; // colcheias
      // Am - F - C - G (graus em semitons a partir de A2 = 110 Hz)
      const acordes = [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]];
      while (this.proxNota < this.ctx.currentTime + 0.5) {
        const p = this.passoMusica;
        const compasso = Math.floor(p / 8) % 4;
        const ac = acordes[compasso];
        const t = this.proxNota - this.ctx.currentTime;
        if (p % 8 === 0) {
          this.tom(110 * Math.pow(2, ac[0] / 12) / 2, t, semi * 7, 'sine', 0.22, null, this.musica);
          this.tom(110 * Math.pow(2, ac[1] / 12), t, semi * 7.5, 'triangle', 0.035, null, this.musica);
        }
        // arpejo com variação: às vezes pula notas
        if (Math.random() > 0.22) {
          const nota = ac[(p + (Math.random() > 0.8 ? 1 : 0)) % 4] + 12;
          this.tom(110 * Math.pow(2, nota / 12), t, semi * 0.9, 'triangle', 0.05, null, this.musica);
        }
        if (p % 16 === 12 && Math.random() > 0.5) {
          this.tom(110 * Math.pow(2, (ac[2] + 24) / 12), t, semi * 2.5, 'sine', 0.03, null, this.musica);
        }
        this.proxNota += semi;
        this.passoMusica++;
      }
    },
  };

  window.HQAudio = HQAudio;
})();
