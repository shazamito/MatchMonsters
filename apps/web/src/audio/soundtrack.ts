import { TRACKS, noteToHz, type BattleIntensity, type TrackId } from './tracks.ts';

interface DesiredState {
  enabled: boolean;
  volume: number;
  track: TrackId;
  intensity: BattleIntensity;
}

/**
 * Sequenciador Web Audio sem arquivos externos e sem "estalinhos" no loop:
 * agenda notas em janela lookahead sobre `AudioContext.currentTime`, permitindo variar
 * andamento, camada harmônica, filtro e chimbal ao vivo sem reiniciar a música.
 */
class SoundtrackEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private introLeft: readonly (string | null)[] | null = null;
  private introIdx = 0;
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

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 3400;
      this.filter.Q.value = 0.6;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.noiseBuf = this.buildNoiseBuffer(this.ctx);
    }
    return true;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    // Xorshift32 determinístico (evita Math.random conforme lint do repositório).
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
    const onGesture = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  /** Desbloqueia o contexto de áudio dentro de um gesto do usuário. */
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
    if (!this.ctx && next.enabled) {
      // Aguarda gesto se ainda não houver desbloqueio explícito.
      return;
    }
    if (trackChanged && wasEnabled && next.enabled) {
      this.crossfadeTo(next.track);
      return;
    }
    this.applyDesired();
  }

  private crossfadeTo(nextTrack: TrackId): void {
    if (!this.ctx || !this.master) return;
    if (this.fadeTimer !== null) clearTimeout(this.fadeTimer);
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.11);
    this.fadeTimer = window.setTimeout(() => {
      this.fadeTimer = null;
      this.switchTrack(nextTrack);
      this.applyDesired();
    }, 115);
  }

  private switchTrack(track: TrackId): void {
    this.playingTrack = track;
    this.step = 0;
    const spec = TRACKS[track];
    this.introLeft = spec.introSteps ?? null;
    this.introIdx = 0;
    if (this.ctx) this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + 0.04);
  }

  private applyDesired(): void {
    if (!this.ctx || !this.master || !this.filter) return;
    if (!this.desired.enabled || this.desired.volume <= 0 || (typeof document !== 'undefined' && document.hidden)) {
      this.stopScheduler();
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    if (!this.unlocked && this.ctx.state === 'suspended') return;
    if (this.playingTrack !== this.desired.track) this.switchTrack(this.desired.track);
    const now = this.ctx.currentTime;
    const cutoff = this.desired.intensity === 2 ? 5200 : this.desired.intensity === 1 ? 4200 : 3400;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.desired.volume * 0.34, now, 0.06);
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
    if (!this.ctx || !this.filter || !this.playingTrack) return;
    const horizon = this.ctx.currentTime + 0.13;
    while (this.nextTime < horizon) {
      this.scheduleStep(this.nextTime);
    }
  }

  private stepDuration(): number {
    const spec = TRACKS[this.playingTrack!];
    const mult = this.desired.intensity === 2 ? 1.1 : this.desired.intensity === 1 ? 1.04 : 1;
    return 60 / (spec.bpm * mult) / 4; // semicolcheia
  }

  private scheduleStep(at: number): void {
    const spec = TRACKS[this.playingTrack!];
    const dur = this.stepDuration();

    if (this.introLeft && this.introIdx < this.introLeft.length) {
      const n = this.introLeft[this.introIdx]!;
      this.introIdx += 1;
      if (n) this.playTone(noteToHz(n), at, dur * 1.4, spec.leadWave, 0.24, 0.008);
      this.nextTime += dur;
      return;
    }

    const i = this.step % spec.steps;
    const intensity = this.desired.intensity;

    const lead = spec.lead[i];
    if (lead) this.playTone(noteToHz(lead), at, dur * 1.65, spec.leadWave, 0.2, 0.008);

    if (intensity >= 1) {
      const harm = spec.harmony[i];
      if (harm) this.playTone(noteToHz(harm), at, dur * 1.55, spec.harmonyWave, intensity === 2 ? 0.15 : 0.11, 0.01);
    }

    const arp = spec.arp[i];
    if (arp) this.playTone(noteToHz(arp), at, dur * 0.85, 'triangle', intensity === 2 ? 0.11 : 0.08, 0.004);

    const bass = spec.bass[i];
    if (bass) {
      this.playTone(noteToHz(bass), at, dur * 1.45, 'triangle', 0.28, 0.005);
      if (intensity >= 1) this.playTone(noteToHz(bass), at, dur * 0.7, 'sawtooth', 0.07, 0.005);
    }

    const d = spec.drums[i];
    if (d === 'K' || d === 'X') this.playKick(at);
    if (d === 'S' || d === 'A') this.playSnare(at);
    if (d === 'H' || d === 'X' || d === 'A' || (intensity === 2 && i % 2 === 1)) {
      this.playHat(at, intensity === 2 && i % 2 === 1 ? 0.035 : 0.055);
    }

    this.step = (i + 1) % spec.steps;
    this.nextTime += dur;
  }

  private playTone(freq: number, at: number, dur: number, type: OscillatorType, peak: number, attack: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(this.filter!);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private playKick(at: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, at);
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.09);
    g.gain.setValueAtTime(0.38, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    osc.connect(g);
    g.connect(this.filter!);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(at);
    osc.stop(at + 0.13);
  }

  private playSnare(at: number): void {
    if (!this.noiseBuf) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, at);
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.filter!);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    src.start(at);
    src.stop(at + 0.11);
  }

  private playHat(at: number, peak: number): void {
    if (!this.noiseBuf) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, at);
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.filter!);
    src.onended = () => {
      src.disconnect();
      hp.disconnect();
      g.disconnect();
    };
    src.start(at);
    src.stop(at + 0.045);
  }
}

const engine = new SoundtrackEngine();

export function unlockSoundtrack(): void {
  engine.unlock();
}

export function syncSoundtrack(state: DesiredState): void {
  engine.sync(state);
}
