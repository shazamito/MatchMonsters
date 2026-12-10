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

interface FadeTarget {
  target: number;
  stepPerTick: number;
  resetOnStop: boolean;
}

const TICK_MS = 30;
const CROSSFADE_TICKS = 15; // ~450 ms
const MUTE_FADE_TICKS = 8; // ~240 ms
const VOL_FADE_TICKS = 4; // ~120 ms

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

/**
 * Reprodutor de trilha sonora via streaming de MP3 (HTMLAudioElement):
 * - Criação preguiçosa dos elementos <audio> (usuário mutado nunca baixa MP3s).
 * - Crossfade suave (~450 ms) entre faixas, fade-out (~240 ms) ao silenciar.
 * - Ajuste sutil de andamento em batalha mantendo o tom (preservesPitch).
 * - Pausa automática quando a aba fica em segundo plano.
 */
class SoundtrackEngine {
  private readonly audios = new Map<TrackId, HTMLAudioElement>();
  private readonly fades = new Map<TrackId, FadeTarget>();
  private fadeTimer: number | null = null;
  private activeTrack: TrackId | null = null;
  private unlocked = false;
  private unlockBound = false;

  private desired: DesiredState = {
    enabled: false,
    volume: 0.45,
    track: 'title',
    intensity: 0,
  };

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopFadeTimer();
          for (const audio of this.audios.values()) {
            if (!audio.paused) audio.pause();
          }
        } else if (this.desired.enabled && this.unlocked) {
          this.applyDesired();
        }
      });
    }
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
    audio.volume = 0;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    this.audios.set(track, audio);
    return audio;
  }

  private applyRate(track: TrackId, audio: HTMLAudioElement): void {
    const rate = targetPlaybackRate(track, this.desired.intensity);
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    if (Math.abs(audio.playbackRate - rate) > 0.001) {
      audio.playbackRate = rate;
    }
  }

  private startPlayback(audio: HTMLAudioElement): void {
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      void p.catch(() => {
        // Navegador ainda pode bloquear antes de gesto explícito; desbloqueio futuro retomará.
      });
    }
  }

  private setFade(track: TrackId, target: number, ticks: number, resetOnStop: boolean): void {
    const audio = this.audios.get(track);
    if (!audio) return;
    const diff = Math.abs(target - audio.volume);
    const stepPerTick = Math.max(diff / Math.max(1, ticks), 0.01);
    this.fades.set(track, { target: clamp01(target), stepPerTick, resetOnStop });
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
    if (this.fades.size === 0) {
      this.stopFadeTimer();
      return;
    }
    for (const [id, fade] of Array.from(this.fades.entries())) {
      const audio = this.audios.get(id);
      if (!audio) {
        this.fades.delete(id);
        continue;
      }
      const cur = audio.volume;
      const delta = fade.target - cur;
      if (Math.abs(delta) <= fade.stepPerTick) {
        audio.volume = fade.target;
        if (fade.target === 0 && !audio.paused) {
          audio.pause();
          if (fade.resetOnStop) {
            audio.currentTime = 0;
          }
        }
        this.fades.delete(id);
      } else {
        audio.volume = clamp01(cur + Math.sign(delta) * fade.stepPerTick);
      }
    }
    if (this.fades.size === 0) {
      this.stopFadeTimer();
    }
  }

  private bindUnlockOnce(): void {
    if (this.unlockBound || this.unlocked || typeof document === 'undefined') return;
    this.unlockBound = true;
    const onGesture = () => {
      document.removeEventListener('pointerdown', onGesture, true);
      document.removeEventListener('keydown', onGesture, true);
      this.unlockBound = false;
      this.unlock();
    };
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
  }

  private applyDesired(): void {
    if (!this.desired.enabled) {
      for (const [id, audio] of this.audios.entries()) {
        if (!audio.paused || audio.volume > 0) {
          const existing = this.fades.get(id);
          if (!existing || existing.target !== 0) {
            this.setFade(id, 0, MUTE_FADE_TICKS, false);
          }
        }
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
    const nextAudio = this.getOrCreateAudio(nextId);
    if (!nextAudio) return;

    this.applyRate(nextId, nextAudio);
    const target = this.targetVolume(nextId);

    if (this.activeTrack !== nextId) {
      // Crossfade: baixa quaisquer outras faixas ativas e reseta ao concluir.
      for (const [id, audio] of this.audios.entries()) {
        if (id !== nextId && (!audio.paused || audio.volume > 0)) {
          this.setFade(id, 0, CROSSFADE_TICKS, true);
        }
      }
      this.activeTrack = nextId;
      if (nextAudio.paused) {
        nextAudio.volume = 0;
        this.startPlayback(nextAudio);
      }
      this.setFade(nextId, target, CROSSFADE_TICKS, false);
      return;
    }

    // Mesma faixa ativa: garante reprodução se estava pausada e só agenda fade se o volume alvo mudou.
    const wasPaused = nextAudio.paused;
    if (wasPaused) {
      this.startPlayback(nextAudio);
    }
    for (const [id, audio] of this.audios.entries()) {
      if (id !== nextId && (!audio.paused || audio.volume > 0)) {
        const existing = this.fades.get(id);
        if (!existing || existing.target !== 0) {
          this.setFade(id, 0, CROSSFADE_TICKS, true);
        }
      }
    }
    const pending = this.fades.get(nextId);
    if (pending) {
      if (Math.abs(pending.target - target) >= 0.005) {
        this.setFade(nextId, target, VOL_FADE_TICKS, false);
      }
    } else if (wasPaused || Math.abs(nextAudio.volume - target) >= 0.005) {
      this.setFade(nextId, target, VOL_FADE_TICKS, false);
    }
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.desired.enabled) {
      this.applyDesired();
    }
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
