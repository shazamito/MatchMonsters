import { TRACKS, noteToHz, type BattleIntensity, type ChordEvent, type DrumHit, type NoteEvent, type SectionData, type TimbrePreset, type TrackId } from './tracks.ts';

interface DesiredState {
  enabled: boolean;
  volume: number;
  track: TrackId;
  intensity: BattleIntensity;
}

interface IndexedSection {
  steps: number;
  lead: Map<number, NoteEvent[]>;
  harmony: Map<number, NoteEvent[]>;
  strings: Map<number, NoteEvent[]>;
  chords: Map<number, ChordEvent[]>;
  bass: Map<number, NoteEvent[]>;
  drums: readonly (readonly DrumHit[])[];
}

function indexByStep<T extends { step: number }>(items: readonly T[]): Map<number, T[]> {
  const m = new Map<number, T[]>();
  for (const it of items) {
    const list = m.get(it.step);
    if (list) list.push(it);
    else m.set(it.step, [it]);
  }
  return m;
}

function compileSection(s: SectionData): IndexedSection {
  return {
    steps: s.steps,
    lead: indexByStep(s.lead),
    harmony: indexByStep(s.harmony),
    strings: indexByStep(s.strings),
    chords: indexByStep(s.chords),
    bass: indexByStep(s.bass),
    drums: s.drums,
  };
}

/**
 * Sintetizador multi-instrumento estilo RPG portátil (GBA/DS) sobre Web Audio API:
 * - 6 camadas reais: Lead (metais/flauta com vibrato + filtro ADSR), Contramelodia (-28% pan),
 *   Cordas staccato em ostinato (+32% pan), Pads polifônicos de acordes, Baixo duplo e Bateria/Tímpanos.
 * - Bus estéreo com eco espacial suave, filtro dinâmico por fase e compressor no master.
 */
class SoundtrackEngine {
  private ctx: AudioContext | null = null;
  private dryBus: GainNode | null = null;
  private wetSend: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private readonly cache = new Map<string, IndexedSection>();
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private inIntro = false;
  private playingTrack: TrackId | null = null;
  private unlocked = false;
  private unlockBound = false;
  private fadeTimer: number | null = null;

  private desired: DesiredState = {
    enabled: false,
    volume: 0.45,
    track: 'title',
    intensity: 0,
  };

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.stopScheduler();
          void this.ctx.suspend().catch(() => {});
        } else if (this.desired.enabled && this.unlocked) {
          void this.ctx.resume().then(() => {
            this.nextTime = this.ctx!.currentTime + 0.05;
            this.startScheduler();
          }).catch(() => {});
        }
      });
    }
  }

  private getSection(trackId: TrackId, intro: boolean): IndexedSection | null {
    const spec = TRACKS[trackId];
    if (intro && !spec.intro) return null;
    const key = `${trackId}:${intro ? 'intro' : 'main'}`;
    let hit = this.cache.get(key);
    if (!hit) {
      hit = compileSection(intro ? spec.intro! : spec);
      this.cache.set(key, hit);
    }
    return hit;
  }

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      const ctx = new AC();
      this.ctx = ctx;

      this.masterFilter = ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 4600;
      this.masterFilter.Q.value = 0.55;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0;

      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = 0.88;
      this.dryBus.connect(this.masterFilter);

      // Bus estéreo de ambiência leve (dá profundidade de trilha de RPG ao invés de som seco).
      this.wetSend = ctx.createGain();
      this.wetSend.gain.value = 0.24;
      const delayL = ctx.createDelay(0.4);
      delayL.delayTime.value = 0.115;
      const delayR = ctx.createDelay(0.4);
      delayR.delayTime.value = 0.175;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2300;
      const fbL = ctx.createGain();
      fbL.gain.value = 0.22;
      const fbR = ctx.createGain();
      fbR.gain.value = 0.2;
      const panL = this.makePanner(-0.55);
      const panR = this.makePanner(0.55);

      this.wetSend.connect(wetFilter);
      wetFilter.connect(delayL);
      wetFilter.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.masterFilter);
      panR.connect(this.masterFilter);

      this.masterFilter.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);
      this.noiseBuf = this.buildNoiseBuffer(ctx);
    }
    return true;
  }

  private makePanner(pan: number): AudioNode {
    const ctx = this.ctx!;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      return p;
    }
    const g = ctx.createGain();
    g.gain.value = 1;
    return g;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let x = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      ch[i] = ((x >>> 0) / 0xffffffff) * 2 - 1;
    }
    return buf;
  }

  private bindAutoUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const onGesture = () => this.unlock();
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  public unlock(): void {
    if (!this.ensureContext() || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        this.unlocked = true;
        if (this.desired.enabled) this.applyDesired();
      }).catch(() => {});
    } else {
      this.unlocked = true;
      if (this.desired.enabled) this.applyDesired();
    }
  }

  public sync(next: DesiredState): void {
    const trackChanged = next.track !== this.desired.track;
    const wasEnabled = this.desired.enabled;
    this.desired = {
      ...next,
      volume: Math.max(0, Math.min(1, next.volume)),
    };
    if (next.enabled) this.bindAutoUnlock();
    if (!this.ctx && next.enabled) return;
    if (trackChanged && wasEnabled && next.enabled) {
      this.crossfadeTo(next.track);
      return;
    }
    this.applyDesired();
  }

  private crossfadeTo(nextTrack: TrackId): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0, now + 0.13);
    this.fadeTimer = window.setTimeout(() => {
      this.fadeTimer = null;
      this.switchTrack(nextTrack);
      this.applyDesired();
    }, 135);
  }

  private switchTrack(track: TrackId): void {
    this.playingTrack = track;
    this.step = 0;
    this.inIntro = Boolean(TRACKS[track].intro);
    if (this.ctx) this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + 0.04);
  }

  private applyDesired(): void {
    if (!this.ctx || !this.masterGain || !this.masterFilter) return;
    if (!this.desired.enabled || this.desired.volume <= 0 || (typeof document !== 'undefined' && document.hidden)) {
      this.stopScheduler();
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    if (!this.unlocked && this.ctx.state === 'suspended') return;
    if (this.playingTrack !== this.desired.track) this.switchTrack(this.desired.track);
    const now = this.ctx.currentTime;
    const cutoff = this.desired.intensity === 2 ? 7400 : this.desired.intensity === 1 ? 5800 : 4600;
    this.masterFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.desired.volume * 0.42, now, 0.06);
    this.startScheduler();
  }

  private startScheduler(): void {
    if (this.timer !== null || !this.ctx) return;
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.pump(), 25);
    this.pump();
  }

  private stopScheduler(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private pump(): void {
    if (!this.ctx || !this.playingTrack) return;
    const horizon = this.ctx.currentTime + 0.14;
    while (this.nextTime < horizon) {
      this.scheduleStep(this.nextTime);
    }
  }

  private stepDuration(): number {
    const spec = TRACKS[this.playingTrack!];
    const mult = this.desired.intensity === 2 ? 1.09 : this.desired.intensity === 1 ? 1.03 : 1;
    return 60 / (spec.bpm * mult) / 4;
  }

  private scheduleStep(at: number): void {
    const trackId = this.playingTrack!;
    const spec = TRACKS[trackId];
    const sec = this.getSection(trackId, this.inIntro) ?? this.getSection(trackId, false)!;
    const stepDur = this.stepDuration();
    const intensity = this.desired.intensity;
    const i = this.step;

    // 1. Lead principal (metais Pokémon ou flauta/sino suave)
    const leads = sec.lead.get(i);
    if (leads) {
      for (const ev of leads) {
        const dur = Math.max(0.05, ev.dur * stepDur * 0.94);
        this.playLead(noteToHz(ev.note), at, dur, spec.timbre, (ev.vel ?? 1) * 0.22);
        if (intensity === 2 && ev.dur >= 3 && (spec.timbre === 'battle_brass' || spec.timbre === 'battle_rock' || spec.timbre === 'battle_epic')) {
          this.playStringHit(noteToHz(ev.note) * 2, at, Math.min(0.24, dur * 0.65), 0.045, 0.25);
        }
      }
    }

    // 2. Contramelodia / Metais de resposta (ganha força no estágio 1 e 2)
    const harms = sec.harmony.get(i);
    if (harms) {
      const hGain = intensity === 0 ? 0.065 : intensity === 1 ? 0.125 : 0.15;
      for (const ev of harms) {
        const dur = Math.max(0.05, ev.dur * stepDur * 0.92);
        this.playHarmonyBrass(noteToHz(ev.note), at, dur, hGain * (ev.vel ?? 1), -0.28);
      }
    }

    // 3. Cordas staccato em ostinato (energia portátil clássica)
    const strs = sec.strings.get(i);
    if (strs && (intensity >= 1 || i % 2 === 0)) {
      const sGain = intensity === 2 ? 0.095 : intensity === 1 ? 0.078 : 0.048;
      for (const ev of strs) {
        const dur = Math.max(0.04, ev.dur * stepDur * 0.8);
        this.playStringHit(noteToHz(ev.note), at, dur, sGain * (ev.vel ?? 1), 0.32);
      }
    }

    // 4. Pad polifônico de acordes sustentados
    const chs = sec.chords.get(i);
    if (chs) {
      for (const ch of chs) {
        const dur = Math.max(0.12, ch.dur * stepDur * 0.96);
        this.playChordPad(ch.notes.map(noteToHz), at, dur, (ch.vel ?? 1) * 0.058);
      }
    }

    // 5. Baixo encorpado (fundamental + punch de ataque)
    const basses = sec.bass.get(i);
    if (basses) {
      for (const ev of basses) {
        const dur = Math.max(0.05, ev.dur * stepDur * 0.9);
        this.playBass(noteToHz(ev.note), at, dur, (ev.vel ?? 1) * 0.26);
      }
    }

    // 6. Bateria completa + Tímpanos / Toms / Prato de ataque
    const hits = sec.drums[i] ?? [];
    for (const d of hits) {
      if (d === 'K') this.playKick(at);
      else if (d === 'S') this.playSnare(at);
      else if (d === 'H') this.playHat(at, 0.055, false);
      else if (d === 'O') this.playHat(at, 0.075, true);
      else if (d === 'C') this.playCrash(at);
      else if (d === 'T1') this.playTom(at, 225, 130);
      else if (d === 'T2') this.playTom(at, 165, 96);
      else if (d === 'T3') this.playTom(at, 120, 72);
    }
    if (intensity === 2 && !this.inIntro && i % 2 === 1 && !hits.includes('H') && !hits.includes('O')) {
      this.playHat(at, 0.032, false);
    }

    this.step += 1;
    if (this.step >= sec.steps) {
      this.step = 0;
      if (this.inIntro) this.inIntro = false;
    }
    this.nextTime += stepDur;
  }

  private route(node: AudioNode, wetAmount: number, pan = 0): void {
    let target: AudioNode = node;
    if (pan !== 0) {
      const p = this.makePanner(pan);
      node.connect(p);
      target = p;
    }
    target.connect(this.dryBus!);
    if (wetAmount > 0) {
      const s = this.ctx!.createGain();
      s.gain.value = wetAmount;
      target.connect(s);
      s.connect(this.wetSend!);
    }
  }

  private playLead(freq: number, at: number, dur: number, timbre: TimbrePreset, peak: number): void {
    const ctx = this.ctx!;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const isSoft = timbre === 'adventure' || timbre === 'calm';
    oscA.type = isSoft ? 'triangle' : timbre === 'battle_rock' ? 'sawtooth' : 'square';
    oscB.type = isSoft ? 'sine' : 'sawtooth';
    oscA.frequency.setValueAtTime(freq, at);
    oscB.frequency.setValueAtTime(freq * (isSoft ? 2 : 1), at);
    oscA.detune.setValueAtTime(-4, at);
    oscB.detune.setValueAtTime(isSoft ? 0 : 4, at);

    // Filtro com ataque de metais: abre no ataque e estabiliza para soar encorpado
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(isSoft ? 2600 : 4800, at);
    filt.frequency.exponentialRampToValueAtTime(isSoft ? 1700 : 2300, at + Math.min(0.14, dur * 0.5));
    filt.Q.value = isSoft ? 0.5 : 1.1;

    // Vibrato expressivo entrando após ~0.16s em notas sustentadas
    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (dur > 0.2) {
      lfo = ctx.createOscillator();
      lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.5, at);
      lfoGain.gain.setValueAtTime(0, at);
      lfoGain.gain.linearRampToValueAtTime(isSoft ? 8 : 13, at + Math.min(0.28, dur * 0.7));
      lfo.connect(lfoGain);
      lfoGain.connect(oscA.detune);
      lfoGain.connect(oscB.detune);
      lfo.start(at);
      lfo.stop(at + dur + 0.04);
    }

    const mixB = ctx.createGain();
    mixB.gain.value = isSoft ? 0.22 : 0.62;
    oscA.connect(filt);
    oscB.connect(mixB);
    mixB.connect(filt);

    const attack = Math.min(0.018, dur * 0.2);
    const release = Math.min(0.065, dur * 0.3);
    const sustainAt = Math.max(at + attack + 0.01, at + dur - release);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.linearRampToValueAtTime(peak * 0.82, sustainAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.025);

    filt.connect(gain);
    this.route(gain, isSoft ? 0.45 : 0.35, 0);

    oscA.onended = () => {
      oscA.disconnect();
      oscB.disconnect();
      mixB.disconnect();
      filt.disconnect();
      gain.disconnect();
      lfo?.disconnect();
      lfoGain?.disconnect();
    };
    oscA.start(at);
    oscB.start(at);
    oscA.stop(at + dur + 0.04);
    oscB.stop(at + dur + 0.04);
  }

  private playHarmonyBrass(freq: number, at: number, dur: number, peak: number, pan: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, at);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(2800, at);
    filt.frequency.exponentialRampToValueAtTime(1600, at + Math.min(0.15, dur * 0.6));

    const attack = Math.min(0.02, dur * 0.2);
    const release = Math.min(0.06, dur * 0.3);
    const sustainAt = Math.max(at + attack + 0.01, at + dur - release);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.linearRampToValueAtTime(peak * 0.78, sustainAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.02);

    osc.connect(filt);
    filt.connect(gain);
    this.route(gain, 0.32, pan);
    osc.onended = () => {
      osc.disconnect();
      filt.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  private playStringHit(freq: number, at: number, dur: number, peak: number, pan: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, at);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(Math.min(4200, freq * 2.4), at);
    filt.Q.value = 0.75;

    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.015);

    osc.connect(filt);
    filt.connect(gain);
    this.route(gain, 0.28, pan);
    osc.onended = () => {
      osc.disconnect();
      filt.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + dur + 0.025);
  }

  private playChordPad(freqs: readonly number[], at: number, dur: number, peakPerVoice: number): void {
    const ctx = this.ctx!;
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1450, at);

    const oscs: OscillatorNode[] = [];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, at);
      osc.detune.setValueAtTime((idx - 1) * 4, at);
      osc.connect(filt);
      oscs.push(osc);
    });

    const attack = Math.min(0.06, dur * 0.2);
    const release = Math.min(0.12, dur * 0.25);
    const sustainAt = Math.max(at + attack + 0.02, at + dur - release);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peakPerVoice * freqs.length, at + attack);
    gain.gain.linearRampToValueAtTime(peakPerVoice * freqs.length * 0.85, sustainAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.03);

    filt.connect(gain);
    this.route(gain, 0.4, 0);

    oscs[0]!.onended = () => {
      oscs.forEach((o) => o.disconnect());
      filt.disconnect();
      gain.disconnect();
    };
    oscs.forEach((o) => {
      o.start(at);
      o.stop(at + dur + 0.04);
    });
  }

  private playBass(freq: number, at: number, dur: number, peak: number): void {
    const ctx = this.ctx!;
    const sub = ctx.createOscillator();
    const pluck = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    sub.type = 'triangle';
    pluck.type = 'sawtooth';
    sub.frequency.setValueAtTime(freq, at);
    pluck.frequency.setValueAtTime(freq, at);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1150, at);
    filt.frequency.exponentialRampToValueAtTime(340, at + Math.min(0.14, dur));

    const pGain = ctx.createGain();
    pGain.gain.value = 0.42;
    sub.connect(gain);
    pluck.connect(pGain);
    pGain.connect(filt);
    filt.connect(gain);

    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.006);
    gain.gain.linearRampToValueAtTime(peak * 0.72, at + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.015);

    this.route(gain, 0.04, 0);
    sub.onended = () => {
      sub.disconnect();
      pluck.disconnect();
      pGain.disconnect();
      filt.disconnect();
      gain.disconnect();
    };
    sub.start(at);
    pluck.start(at);
    sub.stop(at + dur + 0.025);
    pluck.stop(at + dur + 0.025);
  }

  private playKick(at: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, at);
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.09);
    g.gain.setValueAtTime(0.42, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    osc.connect(g);
    this.route(g, 0.03, 0);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(at);
    osc.stop(at + 0.14);
  }

  private playSnare(at: number): void {
    if (!this.noiseBuf) return;
    const ctx = this.ctx!;
    // Corpo tonal + estalo filtrado da caixa
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, at);
    body.frequency.exponentialRampToValueAtTime(115, at + 0.06);
    bGain.gain.setValueAtTime(0.14, at);
    bGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    body.connect(bGain);
    this.route(bGain, 0.14, 0.04);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, at);
    bp.Q.value = 0.75;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, at);
    nGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    src.connect(bp);
    bp.connect(nGain);
    this.route(nGain, 0.22, -0.04);

    src.onended = () => {
      body.disconnect();
      bGain.disconnect();
      src.disconnect();
      bp.disconnect();
      nGain.disconnect();
    };
    body.start(at);
    body.stop(at + 0.09);
    src.start(at);
    src.stop(at + 0.13);
  }

  private playHat(at: number, peak: number, open: boolean): void {
    if (!this.noiseBuf) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 5800 : 7400, at);
    const g = ctx.createGain();
    const len = open ? 0.18 : 0.045;
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(hp);
    hp.connect(g);
    this.route(g, 0.16, 0.2);
    src.onended = () => {
      src.disconnect();
      hp.disconnect();
      g.disconnect();
    };
    src.start(at);
    src.stop(at + len + 0.01);
  }

  private playCrash(at: number): void {
    if (!this.noiseBuf) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4200, at);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    src.connect(hp);
    hp.connect(g);
    this.route(g, 0.45, -0.25);
    src.onended = () => {
      src.disconnect();
      hp.disconnect();
      g.disconnect();
    };
    src.start(at);
    src.stop(at + 0.44);
  }

  private playTom(at: number, startHz: number, endHz: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startHz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + 0.11);
    g.gain.setValueAtTime(0.24, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
    osc.connect(g);
    this.route(g, 0.2, startHz > 180 ? -0.18 : 0.18);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(at);
    osc.stop(at + 0.15);
  }
}

const engine = new SoundtrackEngine();

export function unlockSoundtrack(): void {
  engine.unlock();
}

export function syncSoundtrack(state: DesiredState): void {
  engine.sync(state);
}
