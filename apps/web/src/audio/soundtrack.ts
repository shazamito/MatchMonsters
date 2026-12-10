import { TRACKS, type BattleIntensity, type TrackId } from './tracks.ts';
import type { BattleMood } from './mood.ts';
import type { MusicCue } from './cues.ts';

interface DesiredState {
  enabled: boolean;
  volume: number;
  track: TrackId;
  intensity: BattleIntensity;
  mood?: BattleMood;
}

interface Fade {
  from: number;
  to: number;
  ticksLeft: number;
  total: number;
  resetOnStop: boolean;
}

const TICK_MS = 30;
const CROSSFADE_TICKS = 15; // ~450 ms
const MUTE_FADE_TICKS = 8; // ~240 ms
const VOL_FADE_TICKS = 4; // ~120 ms
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function isBattleTrack(track: TrackId): boolean {
  return track === 'battle1' || track === 'battle2';
}

function targetPlaybackRate(track: TrackId, intensity: BattleIntensity): number {
  if (!isBattleTrack(track)) return 1.0;
  return intensity === 2 ? 1.05 : intensity === 1 ? 1.02 : 1.0;
}

/** iPhone/iPad (e alguns navegadores embutidos) ignoram `audio.volume`: lá não há fade, só troca seca. */
function detectVolumeControl(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

/**
 * Reprodutor de trilha sonora via streaming de MP3 (HTMLAudioElement):
 * - Criação preguiçosa dos elementos <audio> (usuário mutado nunca baixa MP3s).
 * - Só UMA faixa toca por vez: toda faixa que não é a desejada é levada a pausa, sempre.
 * - Fades contados em passos (não leem `audio.volume` de volta). Antes, o fade esperava o volume
 *   lido chegar ao alvo; no celular em que o volume é só leitura (iPhone) ele nunca chegava, a faixa
 *   antiga nunca pausava e as músicas ficavam sobrepostas até recarregar a página.
 * - Desbloqueio no fim do toque/clique (no celular o pointerdown não conta como gesto para tocar áudio)
 *   e só é considerado feito quando o play() realmente começa.
 * - Pausa automática quando a aba fica em segundo plano.
 */
class SoundtrackEngine {
  private readonly audios = new Map<TrackId, HTMLAudioElement>();
  private readonly fades = new Map<TrackId, Fade>();
  private fadeTimer: number | null = null;
  private activeTrack: TrackId | null = null;
  private unlocked = false;
  private unlockBound = false;
  private volumeControl: boolean | null = null;

  private desired: DesiredState = {
    enabled: false,
    volume: 0.45,
    track: 'title',
    intensity: 0,
  };

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pauseAll();
        else this.applyDesired();
      });
      // Volta do cache de navegação (bfcache): garante estado limpo.
      window.addEventListener('pageshow', () => this.applyDesired());
    }
  }

  private canFade(): boolean {
    if (this.volumeControl === null) this.volumeControl = detectVolumeControl();
    return this.volumeControl;
  }

  private targetVolume(track: TrackId): number {
    return clamp01(this.desired.volume * TRACKS[track].gain);
  }

  private getOrCreateAudio(track: TrackId): HTMLAudioElement | null {
    const cached = this.audios.get(track);
    if (cached) return cached;
    if (typeof Audio === 'undefined') return null;
    const spec = TRACKS[track];
    const audio = new Audio(spec.src);
    audio.loop = spec.loop;
    audio.preload = 'auto';
    if (this.canFade()) audio.volume = 0;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    this.audios.set(track, audio);
    return audio;
  }

  private applyRate(track: TrackId, audio: HTMLAudioElement): void {
    const rate = targetPlaybackRate(track, this.desired.intensity);
    if (Math.abs(audio.playbackRate - rate) > 0.001) {
      audio.playbackRate = rate;
    }
  }

  private startPlayback(audio: HTMLAudioElement): void {
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      void p.catch((err: unknown) => {
        // Bloqueado por falta de gesto: volta a esperar um toque e tenta de novo.
        if ((err as { name?: string } | null)?.name === 'NotAllowedError') {
          this.unlocked = false;
          this.bindUnlockOnce();
        }
      });
    }
  }

  private stopNow(track: TrackId, audio: HTMLAudioElement, reset: boolean): void {
    this.fades.delete(track);
    if (!audio.paused) audio.pause();
    if (reset) {
      try {
        audio.currentTime = 0;
      } catch {
        /* ainda sem metadados */
      }
    }
    if (this.canFade()) audio.volume = 0;
  }

  /** Leva a faixa ao volume `to` em `ticks` passos; com `to` = 0 ela termina pausada (sempre). */
  private setFade(track: TrackId, to: number, ticks: number, resetOnStop: boolean): void {
    const audio = this.audios.get(track);
    if (!audio) return;
    if (!this.canFade()) {
      if (to === 0) this.stopNow(track, audio, resetOnStop);
      return;
    }
    const target = clamp01(to);
    const total = Math.max(1, ticks);
    this.fades.set(track, { from: audio.volume, to: target, ticksLeft: total, total, resetOnStop });
    this.ensureFadeTimer();
  }

  private ensureFadeTimer(): void {
    if (this.fadeTimer !== null || typeof window === 'undefined') return;
    this.fadeTimer = window.setInterval(() => this.tickFades(), TICK_MS);
  }

  private stopFadeTimer(): void {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private tickFades(): void {
    for (const [id, fade] of Array.from(this.fades.entries())) {
      const audio = this.audios.get(id);
      if (!audio) {
        this.fades.delete(id);
        continue;
      }
      fade.ticksLeft -= 1;
      if (fade.ticksLeft <= 0) {
        if (fade.to === 0) this.stopNow(id, audio, fade.resetOnStop);
        else {
          audio.volume = fade.to;
          this.fades.delete(id);
        }
      } else {
        const k = 1 - fade.ticksLeft / fade.total;
        audio.volume = clamp01(fade.from + (fade.to - fade.from) * k);
      }
    }
    if (this.fades.size === 0) this.stopFadeTimer();
  }

  private pauseAll(): void {
    this.stopFadeTimer();
    for (const [id, audio] of this.audios.entries()) {
      // A faixa ativa mantém a posição; as outras recomeçam do início quando voltarem.
      this.stopNow(id, audio, id !== this.activeTrack);
    }
  }

  private bindUnlockOnce(): void {
    if (this.unlockBound || this.unlocked || typeof document === 'undefined') return;
    this.unlockBound = true;
    const onGesture = () => {
      for (const ev of GESTURES) document.removeEventListener(ev, onGesture, true);
      this.unlockBound = false;
      this.unlock();
    };
    for (const ev of GESTURES) document.addEventListener(ev, onGesture, true);
  }

  private applyDesired(): void {
    if (!this.desired.enabled) {
      for (const [id, audio] of this.audios.entries()) {
        const f = this.fades.get(id);
        if (!audio.paused && !(f && f.to === 0)) this.setFade(id, 0, MUTE_FADE_TICKS, false);
      }
      return;
    }

    if (!this.unlocked) {
      this.bindUnlockOnce();
      return;
    }

    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const nextId = this.desired.track;
    const switching = this.activeTrack !== nextId;
    const nextAudio = this.getOrCreateAudio(nextId);
    if (!nextAudio) return;
    this.activeTrack = nextId;

    // Invariante: nenhuma outra faixa continua tocando.
    for (const [id, audio] of this.audios.entries()) {
      if (id === nextId) continue;
      const f = this.fades.get(id);
      if (!audio.paused && !(f && f.to === 0)) this.setFade(id, 0, CROSSFADE_TICKS, true);
    }

    this.applyRate(nextId, nextAudio);
    const target = this.targetVolume(nextId);
    const wasPaused = nextAudio.paused;
    if (wasPaused) {
      if (this.canFade()) nextAudio.volume = 0;
      this.startPlayback(nextAudio);
    }
    if (!this.canFade()) return;
    const pending = this.fades.get(nextId);
    if (wasPaused || switching || (pending && pending.to === 0)) {
      this.setFade(nextId, target, CROSSFADE_TICKS, false);
    } else if (pending ? Math.abs(pending.to - target) >= 0.005 : Math.abs(nextAudio.volume - target) >= 0.005) {
      this.setFade(nextId, target, VOL_FADE_TICKS, false);
    }
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.applyDesired();
  }

  sync(next: DesiredState): void {
    const vol = Number.isFinite(next.volume) ? clamp01(next.volume) : 0.45;
    this.desired = {
      enabled: next.enabled,
      volume: vol,
      track: next.track,
      intensity: next.intensity,
      mood: next.mood,
    };
    this.applyDesired();
  }
}

const engine = new SoundtrackEngine();

export function unlockSoundtrack(): void {
  engine.unlock();
}

export function syncSoundtrack(state: DesiredState): void {
  engine.sync(state);
}

/** Compatibilidade com room.ts: destaques opcionais sem interromper o streaming MP3. */
export function cueSoundtrack(_cue: MusicCue): void {
  void _cue;
}
