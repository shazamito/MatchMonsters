import type { Category, StatusKind } from '@mm/engine';
import type { SfxCall, SfxId } from './sfxMap.ts';
import { getPrefs, subscribePrefs } from '../prefs.ts';

/**
 * Efeitos sonoros originais, sintetizados na hora com Web Audio (osciladores, ruído e filtros).
 * Não há arquivos de som: nada para baixar e nenhum direito de terceiros.
 * - O AudioContext só nasce no primeiro toque/clique (regra dos navegadores no celular).
 * - Mudo e volume vêm das preferências (`sfx`, `sfxVolume`), independentes da música.
 * - Cada som tem um intervalo mínimo para cascatas longas não virarem ruído.
 */

type Wave = OscillatorType;

const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const;

/** Intervalo mínimo (ms) entre dois disparos do mesmo som. */
const MIN_GAP: Partial<Record<SfxId, number>> = {
  match: 35,
  pop: 60,
  mana: 70,
  fruitGain: 80,
  hit: 45,
  block: 60,
  tick: 90,
  swap: 60,
  heal: 80,
  buff: 70,
  debuff: 70,
  passive: 90,
};

/** Escala pentatônica (semitons) usada para subir o tom a cada cascata. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const semi = (n: number) => Math.pow(2, n / 12);

/** Gerador cosmético só para o timbre do ruído (o jogo em si usa o RNG do servidor). */
let noiseSeed = 0x2f6b1d3;
function noiseRand(): number {
  noiseSeed ^= noiseSeed << 13;
  noiseSeed ^= noiseSeed >>> 17;
  noiseSeed ^= noiseSeed << 5;
  return (noiseSeed >>> 0) / 4294967296;
}

class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.6;
  private readonly last = new Map<SfxId, number>();
  private bound = false;

  constructor() {
    this.bindUnlock();
  }

  private bindUnlock(): void {
    if (this.bound || typeof document === 'undefined') return;
    this.bound = true;
    const onGesture = () => {
      this.ensure();
      if (this.ctx && this.ctx.state === 'running') {
        for (const ev of GESTURES) document.removeEventListener(ev, onGesture, true);
      }
    };
    for (const ev of GESTURES) document.addEventListener(ev, onGesture, true);
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch {
        return null;
      }
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = noiseRand() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.6;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
  }

  play(call: SfxCall, opts: { fastForward?: boolean } = {}): void {
    if (!this.enabled || this.volume <= 0) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (opts.fastForward && call.minor) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.master) return;
    const nowMs = performance.now();
    const gap = MIN_GAP[call.id] ?? 0;
    const prev = this.last.get(call.id) ?? -1e9;
    if (nowMs - prev < gap) return;
    this.last.set(call.id, nowMs);
    const out = ctx.createGain();
    out.gain.value = call.mine === false ? 0.72 : 1;
    out.connect(this.master);
    const t = ctx.currentTime + 0.005;
    try {
      this.render(call, out, t);
    } catch {
      /* som é cosmético: nunca derruba a partida */
    }
    // Libera o barramento depois que o som acaba.
    window.setTimeout(() => out.disconnect(), 2500);
  }

  // ---------------------------------------------------------------- primitivas

  /** Oscilador com envelope (ataque curto + decaimento exponencial) e glissando opcional. */
  private tone(out: AudioNode, t: number, o: { wave: Wave; f0: number; f1?: number; dur: number; gain: number; attack?: number; lp?: number; detune?: number; vib?: [rate: number, depth: number] }): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = o.wave;
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    let node: AudioNode = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      node.connect(f);
      node = f;
    }
    if (o.vib) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = o.vib[0];
      depth.gain.value = o.vib[1];
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + o.dur + 0.05);
    }
    const g = ctx.createGain();
    const a = o.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    node.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  /** Ruído filtrado com envelope (sopros, estalos, impactos). */
  private noise(out: AudioNode, t: number, o: { dur: number; gain: number; type: BiquadFilterType; f0: number; f1?: number; q?: number; attack?: number }): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t + o.dur);
    const g = ctx.createGain();
    const a = o.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, noiseRand() * 0.8);
    src.stop(t + o.dur + 0.05);
  }

  /** Notas em sequência (arpejos curtos). */
  private arp(out: AudioNode, t: number, freqs: number[], step: number, o: { wave: Wave; dur: number; gain: number; lp?: number }): void {
    freqs.forEach((f, i) => this.tone(out, t + i * step, { ...o, f0: f }));
  }

  // ---------------------------------------------------------------- timbres por elemento

  /** Assinatura curta de cada categoria de gema (usada nas combinações e na mana). */
  private gem(out: AudioNode, t: number, cat: Category | undefined, k: number, vol: number): void {
    switch (cat) {
      case 'fire':
        this.noise(out, t, { dur: 0.22, gain: 0.32 * vol, type: 'bandpass', f0: 1400 * k, f1: 380, q: 1.4 });
        this.tone(out, t, { wave: 'sawtooth', f0: 330 * k, f1: 160 * k, dur: 0.18, gain: 0.16 * vol, lp: 1800 });
        break;
      case 'water':
        this.tone(out, t, { wave: 'sine', f0: 420 * k, f1: 980 * k, dur: 0.11, gain: 0.34 * vol, attack: 0.004 });
        this.tone(out, t + 0.07, { wave: 'sine', f0: 560 * k, f1: 1300 * k, dur: 0.09, gain: 0.24 * vol, attack: 0.004 });
        break;
      case 'earth':
        this.tone(out, t, { wave: 'triangle', f0: 190 * k, f1: 85 * k, dur: 0.22, gain: 0.42 * vol });
        this.noise(out, t, { dur: 0.14, gain: 0.26 * vol, type: 'lowpass', f0: 650, f1: 200 });
        break;
      case 'electric':
        this.tone(out, t, { wave: 'square', f0: 880 * k, f1: 1320 * k, dur: 0.13, gain: 0.12 * vol, lp: 4200, vib: [55, 260] });
        this.noise(out, t, { dur: 0.08, gain: 0.18 * vol, type: 'highpass', f0: 4200 });
        break;
      case 'psychic':
        this.tone(out, t, { wave: 'sine', f0: 660 * k, dur: 0.34, gain: 0.2 * vol, attack: 0.03, vib: [7, 14] });
        this.tone(out, t + 0.03, { wave: 'sine', f0: 990 * k, dur: 0.3, gain: 0.14 * vol, attack: 0.03, detune: 8 });
        break;
      default: // fruta: "plim" de sino
        this.tone(out, t, { wave: 'triangle', f0: 1046 * k, dur: 0.2, gain: 0.3 * vol });
        this.tone(out, t + 0.045, { wave: 'triangle', f0: 1568 * k, dur: 0.18, gain: 0.2 * vol });
        break;
    }
  }

  /** Golpe principal: sopro de investida + explosão do elemento. */
  private attack(out: AudioNode, t: number, cat: Category | undefined, p: number): void {
    this.noise(out, t, { dur: 0.24, gain: 0.22, type: 'bandpass', f0: 380, f1: 3200, q: 0.9, attack: 0.08 });
    const h = t + 0.16;
    switch (cat) {
      case 'fire':
        this.noise(out, h, { dur: 0.55, gain: 0.5 * p + 0.1, type: 'lowpass', f0: 2600, f1: 260, q: 0.7 });
        this.tone(out, h, { wave: 'sawtooth', f0: 220, f1: 55, dur: 0.45, gain: 0.22, lp: 1200 });
        break;
      case 'water':
        this.noise(out, h, { dur: 0.45, gain: 0.38 * p + 0.1, type: 'bandpass', f0: 2600, f1: 700, q: 0.8 });
        this.arp(out, h + 0.02, [880, 660, 520, 440], 0.05, { wave: 'sine', dur: 0.12, gain: 0.16 });
        break;
      case 'earth':
        this.tone(out, h, { wave: 'sine', f0: 110, f1: 38, dur: 0.6, gain: 0.55 * p + 0.15 });
        this.noise(out, h, { dur: 0.5, gain: 0.4 * p + 0.1, type: 'lowpass', f0: 900, f1: 120 });
        break;
      case 'electric':
        this.tone(out, h, { wave: 'sawtooth', f0: 1800, f1: 160, dur: 0.32, gain: 0.2, lp: 5000, vib: [70, 420] });
        this.noise(out, h, { dur: 0.3, gain: 0.3 * p + 0.08, type: 'highpass', f0: 3000, f1: 1200 });
        break;
      case 'psychic':
        this.tone(out, h - 0.06, { wave: 'sine', f0: 440, f1: 1320, dur: 0.42, gain: 0.22, attack: 0.08, vib: [9, 30] });
        this.tone(out, h, { wave: 'triangle', f0: 660, f1: 1980, dur: 0.38, gain: 0.14, attack: 0.06, detune: 12 });
        this.noise(out, h + 0.2, { dur: 0.25, gain: 0.12, type: 'bandpass', f0: 5000, q: 3 });
        break;
      default:
        this.tone(out, h, { wave: 'triangle', f0: 300, f1: 90, dur: 0.3, gain: 0.3 });
        break;
    }
  }

  private tick(out: AudioNode, t: number, status: StatusKind | undefined): void {
    switch (status) {
      case 'poison':
        this.tone(out, t, { wave: 'sine', f0: 260, f1: 520, dur: 0.08, gain: 0.2 });
        this.tone(out, t + 0.09, { wave: 'sine', f0: 300, f1: 600, dur: 0.07, gain: 0.16 });
        break;
      case 'burn':
        this.noise(out, t, { dur: 0.18, gain: 0.22, type: 'bandpass', f0: 2200, f1: 900, q: 2 });
        break;
      case 'regen':
        this.tone(out, t, { wave: 'sine', f0: 784, dur: 0.18, gain: 0.14, attack: 0.02 });
        break;
      default:
        this.tone(out, t, { wave: 'triangle', f0: 400, f1: 300, dur: 0.12, gain: 0.14 });
        break;
    }
  }

  // ---------------------------------------------------------------- catálogo

  private render(c: SfxCall, out: AudioNode, t: number): void {
    switch (c.id) {
      case 'swap':
        this.noise(out, t, { dur: 0.09, gain: 0.14, type: 'bandpass', f0: 1100, f1: 2600, q: 1.2 });
        this.tone(out, t, { wave: 'sine', f0: 480, f1: 720, dur: 0.07, gain: 0.12 });
        break;
      case 'match': {
        const lvl = Math.max(0, Math.min(PENTA.length - 1, c.cascade ?? 0));
        const k = semi(PENTA[lvl]!);
        this.gem(out, t, c.cat, k, 1);
        if (lvl > 0) this.tone(out, t + 0.02, { wave: 'triangle', f0: 784 * k, dur: 0.22, gain: 0.16 });
        if ((c.line ?? 3) >= 4) {
          const n = (c.line ?? 4) >= 5 ? 5 : 3;
          const base = 1046 * k;
          this.arp(out, t + 0.08, [1, 1.25, 1.5, 2, 2.5].slice(0, n).map((m) => base * m), 0.045, { wave: 'sine', dur: 0.16, gain: 0.12 });
        }
        break;
      }
      case 'pop':
        this.noise(out, t, { dur: 0.06, gain: 0.12 * (c.power ?? 1), type: 'highpass', f0: 2400 });
        this.tone(out, t, { wave: 'sine', f0: 1200, f1: 300, dur: 0.06, gain: 0.08 });
        break;
      case 'mana': {
        const k = c.cat === 'earth' ? 0.8 : c.cat === 'psychic' ? 1.25 : c.cat === 'electric' ? 1.15 : c.cat === 'water' ? 1.05 : 1;
        this.tone(out, t, { wave: 'sine', f0: 620 * k, f1: 1240 * k, dur: 0.12, gain: 0.13, vib: [24, 30] });
        this.tone(out, t + 0.05, { wave: 'triangle', f0: 1860 * k, dur: 0.1, gain: 0.06 });
        break;
      }
      case 'fruitGain':
        this.tone(out, t, { wave: 'square', f0: 988, dur: 0.07, gain: 0.07, lp: 3500 });
        this.tone(out, t + 0.06, { wave: 'square', f0: 1319, dur: 0.14, gain: 0.07, lp: 3500 });
        break;
      case 'primary':
        this.attack(out, t, c.cat, c.power ?? 0.6);
        break;
      case 'secondary':
        this.tone(out, t, { wave: 'sine', f0: 300, f1: 900, dur: 0.38, gain: 0.2, attack: 0.1, vib: [11, 25] });
        this.gem(out, t + 0.22, c.cat, 1, 0.8);
        this.arp(out, t + 0.28, [1318, 1568, 1976], 0.05, { wave: 'triangle', dur: 0.16, gain: 0.09 });
        break;
      case 'passive':
        this.tone(out, t, { wave: 'triangle', f0: 1318, dur: 0.12, gain: 0.13 });
        this.tone(out, t + 0.07, { wave: 'triangle', f0: 1760, dur: 0.16, gain: 0.11 });
        this.gem(out, t + 0.05, c.cat, 1.5, 0.35);
        break;
      case 'hit': {
        const p = c.power ?? 0.5;
        this.tone(out, t, { wave: 'sine', f0: 170, f1: 42, dur: 0.2 + p * 0.12, gain: 0.35 + p * 0.35 });
        this.noise(out, t, { dur: 0.12 + p * 0.08, gain: 0.25 + p * 0.25, type: 'lowpass', f0: 2400, f1: 300 });
        if (p >= 0.66) this.noise(out, t + 0.01, { dur: 0.1, gain: 0.2, type: 'bandpass', f0: 3200, q: 2 });
        break;
      }
      case 'block':
        this.tone(out, t, { wave: 'triangle', f0: 1240, dur: 0.22, gain: 0.16 });
        this.tone(out, t, { wave: 'triangle', f0: 1587, dur: 0.18, gain: 0.12, detune: 6 });
        this.noise(out, t, { dur: 0.06, gain: 0.16, type: 'bandpass', f0: 3800, q: 4 });
        break;
      case 'heal':
        this.arp(out, t, [523, 659, 784, 1046], 0.06, { wave: 'sine', dur: 0.24, gain: 0.14 });
        this.noise(out, t + 0.1, { dur: 0.3, gain: 0.05, type: 'bandpass', f0: 6000, q: 2, attack: 0.08 });
        break;
      case 'buff':
        this.tone(out, t, { wave: 'sine', f0: 523, f1: 659, dur: 0.18, gain: 0.14, attack: 0.02 });
        this.tone(out, t + 0.08, { wave: 'sine', f0: 784, dur: 0.22, gain: 0.12, attack: 0.02 });
        break;
      case 'debuff':
        this.tone(out, t, { wave: 'sawtooth', f0: 392, f1: 262, dur: 0.26, gain: 0.1, lp: 1400 });
        this.tone(out, t + 0.07, { wave: 'sawtooth', f0: 370, f1: 233, dur: 0.24, gain: 0.08, lp: 1100 });
        break;
      case 'tick':
        this.tick(out, t, c.status);
        break;
      case 'evolve':
        this.tone(out, t, { wave: 'sawtooth', f0: 180, f1: 1500, dur: 0.75, gain: 0.12, attack: 0.25, lp: 2600, vib: [8, 20] });
        this.noise(out, t, { dur: 0.75, gain: 0.12, type: 'bandpass', f0: 500, f1: 6000, q: 1.5, attack: 0.3 });
        this.arp(out, t + 0.7, [523, 659, 784, 1046], 0.0, { wave: 'triangle', dur: 0.9, gain: 0.13 });
        this.gem(out, t + 0.7, c.cat, 1, 0.8);
        break;
      case 'boost':
        this.tone(out, t, { wave: 'square', f0: 330, f1: 990, dur: 0.3, gain: 0.08, lp: 2400, vib: [18, 30] });
        this.tone(out, t + 0.28, { wave: 'triangle', f0: 1318, dur: 0.18, gain: 0.12 });
        break;
      case 'extra':
        this.arp(out, t, [784, 988, 1175, 1568], 0.06, { wave: 'square', dur: 0.1, gain: 0.07, lp: 3800 });
        break;
      case 'control':
        this.tone(out, t, { wave: 'sawtooth', f0: 310, f1: 140, dur: 0.34, gain: 0.14, lp: 1100 });
        this.tone(out, t + 0.02, { wave: 'square', f0: 155, f1: 70, dur: 0.32, gain: 0.08, lp: 700 });
        break;
      case 'bonus': {
        const top = (c.line ?? 4) >= 6 ? 1568 : (c.line ?? 4) >= 5 ? 1319 : 1046;
        this.arp(out, t, [392, 523, 659, top], 0.075, { wave: 'square', dur: 0.16, gain: 0.07, lp: 3200 });
        this.tone(out, t + 0.3, { wave: 'triangle', f0: top, dur: 0.4, gain: 0.12 });
        break;
      }
      case 'timeout':
        this.tone(out, t, { wave: 'square', f0: 220, dur: 0.16, gain: 0.09, lp: 1200 });
        this.tone(out, t + 0.2, { wave: 'square', f0: 165, dur: 0.26, gain: 0.09, lp: 1000 });
        break;
      case 'shuffle':
        for (let i = 0; i < 7; i++) this.noise(out, t + i * 0.055, { dur: 0.05, gain: 0.1, type: 'bandpass', f0: 1500 + i * 280, q: 2 });
        break;
      case 'myTurn':
        this.tone(out, t, { wave: 'sine', f0: 880, dur: 0.16, gain: 0.14 });
        this.tone(out, t + 0.11, { wave: 'sine', f0: 1320, dur: 0.26, gain: 0.14 });
        break;
      case 'ready':
        this.tone(out, t, { wave: 'triangle', f0: 1568, dur: 0.3, gain: 0.1 });
        break;
      case 'eliminated':
        this.tone(out, t, { wave: 'sawtooth', f0: 620, f1: 70, dur: 0.9, gain: 0.13, lp: 1600 });
        this.noise(out, t + 0.5, { dur: 0.5, gain: 0.22, type: 'lowpass', f0: 800, f1: 100 });
        break;
      case 'reject':
        this.tone(out, t, { wave: 'triangle', f0: 200, f1: 150, dur: 0.1, gain: 0.18 });
        this.tone(out, t + 0.11, { wave: 'triangle', f0: 170, f1: 120, dur: 0.12, gain: 0.16 });
        break;
    }
  }
}

const engine = new SfxEngine();
const applyPrefs = () => {
  const p = getPrefs();
  engine.configure(p.sfx, p.sfxVolume);
};
applyPrefs();
subscribePrefs(applyPrefs);

export function configureSfx(enabled: boolean, volume: number): void {
  engine.configure(enabled, volume);
}

export function playSfx(call: SfxCall | null, opts?: { fastForward?: boolean }): void {
  if (call) engine.play(call, opts);
}
