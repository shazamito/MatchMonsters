import { GemCategory } from '../core/rules/types';
import { loadUserSettings } from '../persistence/storageAdapter';

class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const settings = loadUserSettings();
    if (settings.muted || settings.masterVolume <= 0 || settings.sfxVolume <= 0) {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getGainMultiplier(): number {
    const s = loadUserSettings();
    if (s.muted) return 0;
    return (s.masterVolume / 100) * (s.sfxVolume / 100) * 0.25;
  }

  public playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const gainVal = this.getGainMultiplier();
    if (gainVal <= 0) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          ctx.currentTime + durationSec
        );
      }
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + durationSec
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    } catch {
      // Ignore Web Audio restriction errors
    }
  }

  public playUiClick(): void {
    this.playTone(520, 0.06, 'triangle', 640);
  }

  public playSwap(): void {
    this.playTone(340, 0.09, 'sine', 460);
  }

  public playInvalidSwap(): void {
    this.playTone(180, 0.14, 'sawtooth', 120);
  }

  public playMatch(element?: GemCategory, cascadeLevel = 1): void {
    const baseFreqs: Record<GemCategory, number> = {
      fire: 440,
      water: 493.88,
      earth: 392,
      electric: 587.33,
      psychic: 523.25,
      berry: 659.25,
    };
    const base = (element ? baseFreqs[element] : 440) * (1 + (cascadeLevel - 1) * 0.12);
    this.playTone(base, 0.14, 'triangle', base * 1.35);
  }

  public playManaFill(): void {
    this.playTone(587.33, 0.12, 'sine', 880);
  }

  public playAbilityCast(): void {
    this.playTone(320, 0.25, 'sawtooth', 780);
  }

  public playDamage(): void {
    this.playTone(160, 0.18, 'square', 65);
  }

  public playHeal(): void {
    this.playTone(523.25, 0.22, 'sine', 783.99);
  }

  public playEvolve(): void {
    this.playTone(440, 0.35, 'triangle', 1046.5);
  }

  public playExtraMove(): void {
    this.playTone(660, 0.18, 'triangle', 990);
  }

  public playVictory(): void {
    this.playTone(523.25, 0.35, 'triangle', 1046.5);
  }

  public playDefeat(): void {
    this.playTone(300, 0.4, 'sawtooth', 130);
  }
}

export const soundEngine = new SoundEngine();
