import { useSyncExternalStore } from 'react';

export type BattleTrackPref = 'auto' | 'battle1' | 'battle2';

/** Preferências locais (sem impacto competitivo). */
export interface Prefs {
  name: string;
  speed: 'normal' | 'fast' | 'reduced';
  hints: boolean;
  sound: boolean;
  /** true depois que a pessoa mexeu no botão de música (antes disso vale o padrão: ligada). */
  soundChosen?: boolean;
  musicVolume: number;
  /** Efeitos sonoros da batalha (golpes, cascatas, mana...), independentes da música. */
  sfx: boolean;
  sfxVolume: number;
  musicTrack: BattleTrackPref;
  favorites: string[];
}

const KEY = 'mm.prefs.v1';
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULTS: Prefs = {
  name: '',
  speed: reducedMotion ? 'reduced' : 'normal',
  hints: true,
  sound: true,
  musicVolume: 0.45,
  sfx: true,
  sfxVolume: 0.6,
  musicTrack: 'auto',
  favorites: [],
};

const VALID_TRACK_PREFS = new Set<BattleTrackPref>(['auto', 'battle1', 'battle2']);

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    const merged: Prefs = { ...DEFAULTS, ...parsed };
    if (!VALID_TRACK_PREFS.has(merged.musicTrack)) merged.musicTrack = 'auto';
    // Até 2026-12-10 a música vinha desligada e esse "false" era gravado junto com o apelido.
    // Quem nunca escolheu passa a ter a música ligada; quem desligou no botão continua sem.
    if (!merged.soundChosen) merged.sound = true;
    return merged;
  } catch {
    return DEFAULTS;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function setPrefs(patch: Partial<Prefs>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* armazenamento indisponível */
  }
  listeners.forEach((l) => l());
}

export const getPrefs = (): Prefs => current;

export function subscribePrefs(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    subscribePrefs,
    () => current,
  );
}

export function speedFactor(p: Prefs): number {
  return p.speed === 'fast' ? 0.55 : p.speed === 'reduced' ? 0.15 : 1;
}
