import type { PublicMatchView } from '@mm/engine';
import type { Timing } from '@mm/protocol';
import type { BattleIntensity } from './tracks.ts';

/**
 * Estado musical contínuo da batalha (só cosmético, calculado no cliente a partir da visão pública).
 * A trilha nunca para nem recomeça: estes valores apenas abrem/fecham camadas, brilho e andamento.
 */
export interface BattleMood {
  /** 0..1: quão acirrada está a partida (vida baixa, evoluções, rodadas avançadas, pressão). */
  tension: number;
  /** 0..1: o seu próprio relógio de ação está acabando. */
  urgency: number;
  /** −1 (perdendo feio) .. +1 (vencendo com folga), comparando o seu lado com o rival mais forte. */
  balance: number;
  /** A vez é sua (lead em destaque) ou do rival (contramelodia em destaque). */
  myTurn: boolean;
  /** Reta final: algum jogador vivo com ≤ 25% de vida. */
  pinch: boolean;
  /** O seu lado está com ≤ 30% de vida (camada de "batimento"). */
  danger: boolean;
}

export const CALM_MOOD: BattleMood = { tension: 0, urgency: 0, balance: 0, myTurn: false, pinch: false, danger: false };

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

/** Janela final do relógio em que a música começa a "contar" (ms). */
export const URGENCY_WINDOW_MS = 10_000;

export function computeBattleMood(
  match: PublicMatchView | null | undefined,
  mySeat: number | null,
  timing: Timing | null = null,
  now = 0,
): BattleMood {
  if (!match) return CALM_MOOD;
  const players = match.players;
  const ratio = (hp: number, max: number) => (max > 0 ? clamp(hp / max) : 0);
  const alive = players.filter((p) => !p.eliminated);
  const lowest = alive.length > 0 ? Math.min(...alive.map((p) => ratio(p.hp, p.maxHp))) : 1;

  const me = mySeat !== null ? players[mySeat] : undefined;
  const sideRatio = (team: number) => {
    const side = players.filter((p) => p.team === team);
    const max = side.reduce((s, p) => s + p.maxHp, 0);
    const hp = side.reduce((s, p) => s + (p.eliminated ? 0 : p.hp), 0);
    return ratio(hp, max);
  };
  let balance = 0;
  let danger = false;
  if (me) {
    const mine = sideRatio(me.team);
    const rivalTeams = [...new Set(players.filter((p) => p.team !== me.team).map((p) => p.team))];
    const best = rivalTeams.length > 0 ? Math.max(...rivalTeams.map(sideRatio)) : 0;
    balance = clamp((mine - best) * 2, -1, 1);
    danger = !me.eliminated && ratio(me.hp, me.maxHp) <= 0.3;
  }

  const evolved = players.some((p) => p.monsters.some((m) => m.stage === 2));
  const pressured = ((match as { pressurePct?: number }).pressurePct ?? 100) < 100;
  const lateRounds = clamp((match.turn.round - 2) / 6);
  const tension = clamp(0.1 + 0.6 * (1 - lowest) + (evolved ? 0.3 : 0) + 0.3 * lateRounds + (pressured ? 0.35 : 0));
  const pinch = lowest <= 0.25 || pressured;

  // A vez exibida (a do estado apresentado), não a do prazo: o prazo novo chega antes da animação acabar.
  const myTurn = mySeat !== null && match.turn.seat === mySeat;
  let urgency = 0;
  if (myTurn && timing && timing.seat === mySeat && !timing.unlimited && now >= timing.openedAt) {
    const left = timing.deadlineAt - now;
    const win = Math.min(URGENCY_WINDOW_MS, timing.durationMs * 0.45);
    if (left < win) urgency = clamp(1 - left / win);
  }
  return { tension, urgency, balance, myTurn, pinch, danger };
}

/** Patamar discreto (0/1/2) usado pelo arranjo: abertura, aquecida, reta final. */
export function moodTier(m: BattleMood): BattleIntensity {
  if (m.pinch || m.tension >= 0.7) return 2;
  if (m.tension >= 0.4) return 1;
  return 0;
}
