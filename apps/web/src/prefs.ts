import { useSyncExternalStore } from 'react';

export type BattleTrackPref = 'auto' | 'trainer' | 'gym' | 'champion';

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

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Prefs>) } : DEFAULTS;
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
