import { useSyncExternalStore } from 'react';

export type BattleTrackPref = 'auto' | 'battle1' | 'battle2';

/** Preferências locais (sem impacto competitivo). */
export interface Prefs {
  name: string;
  speed: 'normal' | 'fast' | 'reduced';
  hints: boolean;
  sound: boolean;
  musicVolume: number;
  musicTrack: BattleTrackPref;
  favorites: string[];
}

const KEY = 'mm.prefs.v1';
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULTS: Prefs = {
  name: '',
  speed: reducedMotion ? 'reduced' : 'normal',
  hints: true,
  sound: false,
  musicVolume: 0.45,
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

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

export function speedFactor(p: Prefs): number {
  return p.speed === 'fast' ? 0.55 : p.speed === 'reduced' ? 0.15 : 1;
}
