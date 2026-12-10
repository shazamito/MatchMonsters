import type { Biome, PublicMatchView } from '@mm/engine';
import type { BattleTrackPref } from '../prefs.ts';

export type TrackId = 'title' | 'prep' | 'battle1' | 'battle2' | 'victory' | 'defeat';
export type BattleTrackId = 'battle1' | 'battle2';
export type BattleIntensity = 0 | 1 | 2;

export interface TrackMeta {
  id: TrackId;
  label: string;
  file: string;
  src: string;
  loop: boolean;
  gain: number;
}

export const TRACK_LABEL: Record<BattleTrackPref, string> = {
  auto: 'Trilha automática (cenário)',
  battle1: 'Batalha 1 (Duel)',
  battle2: 'Batalha 2 (Boss Loop)',
};

const rawBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/match-monsters/';
const BASE = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

function track(id: TrackId, label: string, file: string, loop: boolean, gain: number): TrackMeta {
  return { id, label, file, src: `${BASE}audio/${file}`, loop, gain };
}

export const TRACKS: Record<TrackId, TrackMeta> = {
  title: track('title', 'Menu Inicial', 'title.mp3', true, 0.9),
  // Faixa enviada pelo Andrew (2026-12-10), normalizada para -14 LUFS (o original era ~5,6 dB mais baixo).
  prep: track('prep', 'Lobby & Seleção', 'selecao-monstros.mp3', true, 0.9),
  battle1: track('battle1', 'Batalha 1 (Duel)', 'battle1.mp3', true, 1.0),
  battle2: track('battle2', 'Batalha 2 (Boss Loop)', 'battle2.mp3', true, 1.0),
  victory: track('victory', 'Vitória', 'victory.mp3', true, 0.95),
  defeat: track('defeat', 'Derrota', 'defeat.mp3', true, 0.95),
};

export function biomeToBattleTrack(biome: Biome, pref: BattleTrackPref): BattleTrackId {
  if (pref === 'battle1' || pref === 'battle2') return pref;
  switch (biome) {
    case 'rio':
    case 'floresta':
    case 'canion':
      return 'battle1';
    case 'vulcao':
    case 'neve':
    case 'gruta':
      return 'battle2';
  }
}

/** Calcula intensidade da batalha (0 abertura, 1 evoluído/rodada 8+, 2 vida crítica ou pressão). */
export function computeBattleIntensity(match: PublicMatchView | null | undefined): BattleIntensity {
  if (!match) return 0;
  const pressure = (match as { pressurePct?: number }).pressurePct ?? 100;
  if (pressure < 100) return 2;
  const alive = match.players.filter((p) => !p.eliminated);
  if (alive.some((p) => p.maxHp > 0 && p.hp / p.maxHp <= 0.3)) return 2;
  if (alive.some((p) => p.monsters.some((m) => m.stage === 2)) || match.turn.round >= 8) return 1;
  return 0;
}
