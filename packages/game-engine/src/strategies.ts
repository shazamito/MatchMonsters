/**
 * Estratégias algorítmicas headless. Usadas pela simulação/QA e, desde 2026-12 [D do proprietário],
 * pelo adversário do modo Treino (sala com IA, fora do matchmaking). Recebem apenas o que um humano vê: visão pública da partida (sem RNG) e o resumo de jogadas legais.
 * A estratégia "tática" explora o futuro somente com RNG HIPOTÉTICO próprio, nunca a sequência autoritativa.
 */
import { findMatches, swapCells } from './board.ts';
import { resolveAction, type LegalSummary, type PublicMatchView } from './engine.ts';
import { rngFromSeed, type Rng } from './rng.ts';
import type { Catalog, Category, Coord, Intent, MatchState, Role } from './types.ts';

export type Decision = Intent | { kind: 'wait' };

export interface StrategyCtx {
  view: PublicMatchView;
  seat: number;
  legal: LegalSummary;
  /** RNG próprio da estratégia (desacoplado do RNG de combate). */
  rng: Rng;
  catalog: Catalog;
  /** Já mirou neste turno (evita laço de set_target, que não consome ação). */
  targetedThisTurn: boolean;
}

export interface Strategy {
  id: string;
  label: string;
  decide(ctx: StrategyCtx): Decision;
}

interface SwapFeatures {
  a: Coord;
  b: Coord;
  tiles: Record<Category, number>;
  maxLine: number;
  groups: number;
}

const ZERO = (): Record<Category, number> => ({ fire: 0, water: 0, earth: 0, electric: 0, psychic: 0, fruit: 0 });

/** Avalia somente a combinação imediata da troca (informação visível no tabuleiro). */
export function swapFeatures(view: PublicMatchView, swaps: LegalSummary['swaps']): SwapFeatures[] {
  const out: SwapFeatures[] = [];
  for (const [a, b] of swaps) {
    const board = { rows: view.board.rows, cols: view.board.cols, cells: view.board.cells.slice() };
    swapCells(board, a, b);
    const groups = findMatches(board);
    const tiles = ZERO();
    let maxLine = 0;
    for (const g of groups) {
      tiles[g.cat] += g.cells.length;
      maxLine = Math.max(maxLine, g.maxLine);
    }
    out.push({ a, b, tiles, maxLine, groups: groups.length });
  }
  return out;
}

function enemies(view: PublicMatchView, seat: number): number[] {
  const me = view.players[seat]!;
  return view.players.filter((p) => !p.eliminated && p.team !== me.team).map((p) => p.seat);
}

/** Necessidade de mana por elemento próprio: 1 − mana/custo (monstro perto de disparar pesa mais quando quase cheio). */
function elementNeed(ctx: StrategyCtx, roleBias?: (roles: readonly Role[]) => number): Partial<Record<Category, number>> {
  const p = ctx.view.players[ctx.seat]!;
  const out: Partial<Record<Category, number>> = {};
  for (const m of p.monsters) {
    const f = ctx.catalog.forms[m.formId]!;
    const cost = f.primary.manaCost;
    const progress = Math.min(1, m.mana / cost);
    // Próximo de completar vale mais (fecha a ativação); excedente acima do custo vale pouco.
    const w = m.mana >= cost * 2 ? 0.1 : m.mana >= cost ? 0.4 : 0.8 + progress;
    out[m.element] = (out[m.element] ?? 0) + w * (roleBias ? roleBias(f.roles) : 1);
  }
  return out;
}

function pickBest(ctx: StrategyCtx, score: (f: SwapFeatures) => number, minimize = false): Decision | null {
  const feats = swapFeatures(ctx.view, ctx.legal.swaps);
  if (feats.length === 0) return null;
  let best: SwapFeatures[] = [];
  let bestScore = minimize ? Infinity : -Infinity;
  for (const f of feats) {
    const s = score(f);
    if (minimize ? s < bestScore - 1e-9 : s > bestScore + 1e-9) {
      best = [f];
      bestScore = s;
    } else if (Math.abs(s - bestScore) <= 1e-9) best.push(f);
  }
  const f = ctx.rng.pick(best);
  return { kind: 'swap', a: f.a, b: f.b };
}

function bonusValue(ctx: StrategyCtx, f: SwapFeatures): number {
  const p = ctx.view.players[ctx.seat]!;
  if (f.maxLine < 4) return 0;
  if (ctx.view.config.bonusRule === 'normal') return p.actions.normalBonusUsed ? 0 : 6;
  return 6 + (f.maxLine >= 5 ? 3 : 0) + (f.maxLine >= 6 ? 3 : 0);
}

function fruitRoom(ctx: StrategyCtx): number {
  const p = ctx.view.players[ctx.seat]!;
  return Math.max(0, ctx.view.config.fruitCap - p.fruits);
}

/** Evolui quando possível (prioriza o monstro com maior custo/dano), senão reforça o mais próximo do disparo. */
function growth(ctx: StrategyCtx, opts: { evolve: boolean; boost: boolean; prefer?: (roles: readonly Role[]) => number }): Decision | null {
  const p = ctx.view.players[ctx.seat]!;
  if (opts.evolve && ctx.legal.evolve.length) {
    const slot = ctx.legal.evolve
      .slice()
      .sort((x, y) => {
        const fx = ctx.catalog.forms[p.monsters[x]!.formId]!;
        const fy = ctx.catalog.forms[p.monsters[y]!.formId]!;
        return (opts.prefer ? opts.prefer(fy.roles) - opts.prefer(fx.roles) : 0) || fy.primary.manaCost - fx.primary.manaCost;
      })[0]!;
    return { kind: 'evolve', slot };
  }
  if (opts.boost && ctx.legal.boost.length) {
    const slot = ctx.legal.boost
      .slice()
      .sort((x, y) => {
        const mx = p.monsters[x]!;
        const my = p.monsters[y]!;
        const cx = ctx.catalog.forms[mx.formId]!.primary.manaCost;
        const cy = ctx.catalog.forms[my.formId]!.primary.manaCost;
        return cy - my.mana - (cx - mx.mana);
      })
      .reverse()[0]!;
    return { kind: 'boost', slot };
  }
  return null;
}

function focus(ctx: StrategyCtx, how: 'weakest' | 'leader' | 'random'): Decision | null {
  if (ctx.targetedThisTurn) return null;
  const es = enemies(ctx.view, ctx.seat);
  if (es.length < 2) return null;
  const me = ctx.view.players[ctx.seat]!;
  let target: number;
  if (how === 'random') target = ctx.rng.pick(es);
  else {
    const sorted = es.slice().sort((a, b) => {
      const pa = ctx.view.players[a]!;
      const pb = ctx.view.players[b]!;
      return how === 'weakest' ? pa.hp - pb.hp : pb.hp - pa.hp;
    });
    target = sorted[0]!;
  }
  return target === me.targetSeat ? null : { kind: 'set_target', seat: target };
}

const ROLE = (wanted: Role[], w = 2.5) => (roles: readonly Role[]) => (roles.some((r) => wanted.includes(r)) ? w : 1);

function elementScore(ctx: StrategyCtx, need: Partial<Record<Category, number>>, fruitW: number, extra = 0) {
  return (f: SwapFeatures) => {
    let s = extra * f.groups;
    for (const [cat, n] of Object.entries(f.tiles) as [Category, number][]) {
      if (cat === 'fruit') s += Math.min(n, fruitRoom(ctx)) * fruitW;
      else s += n * (need[cat] ?? 0.05);
    }
    return s + bonusValue(ctx, f);
  };
}

// ---------------------------------------------------------------------------

const random: Strategy = {
  id: 'random',
  label: 'Aleatória válida',
  decide(ctx) {
    const t = ctx.rng.next() < 0.3 ? focus(ctx, 'random') : null;
    if (t) return t;
    if ((ctx.legal.evolve.length || ctx.legal.boost.length) && ctx.rng.next() < 0.5) {
      const g = growth(ctx, { evolve: true, boost: true });
      if (g) return g;
    }
    if (!ctx.legal.swaps.length) return { kind: 'wait' };
    const [a, b] = ctx.rng.pick(ctx.legal.swaps);
    return { kind: 'swap', a, b };
  },
};

const attack: Strategy = {
  id: 'attack',
  label: 'Ataque (mana para primárias, foco no mais fraco)',
  decide(ctx) {
    return focus(ctx, 'weakest') ?? growth(ctx, { evolve: true, boost: true, prefer: ROLE(['atacante', 'pesado']) }) ?? pickBest(ctx, elementScore(ctx, elementNeed(ctx, ROLE(['atacante', 'pesado', 'rapido'])), 0.4)) ?? { kind: 'wait' };
  },
};

const defense: Strategy = {
  id: 'defense',
  label: 'Defesa (curandeiros/defensores primeiro)',
  decide(ctx) {
    const prefer = ROLE(['curandeiro', 'defensor', 'suporte'], 3);
    return growth(ctx, { evolve: true, boost: true, prefer }) ?? pickBest(ctx, elementScore(ctx, elementNeed(ctx, prefer), 0.6)) ?? { kind: 'wait' };
  },
};

/** Stalling deliberado: jogadas de menor valor e deixa o prazo correr às vezes (testa antistalling/timeout). */
const stall: Strategy = {
  id: 'stall',
  label: 'Stalling deliberado',
  decide(ctx) {
    if (ctx.rng.next() < 0.35) return { kind: 'wait' };
    const need = elementNeed(ctx);
    return pickBest(ctx, (f) => Object.entries(f.tiles).reduce((s, [c, n]) => s + n * (c === 'fruit' ? 1 : (need[c as Category] ?? 0) + 0.1), 0) + f.maxLine, true) ?? { kind: 'wait' };
  },
};

const mana: Strategy = {
  id: 'mana',
  label: 'Mana (maximiza mana útil)',
  decide(ctx) {
    return growth(ctx, { evolve: false, boost: true }) ?? pickBest(ctx, elementScore(ctx, elementNeed(ctx), 0.15)) ?? growth(ctx, { evolve: true, boost: false }) ?? { kind: 'wait' };
  },
};

const fruits: Strategy = {
  id: 'fruits',
  label: 'Frutas/evolução precoce',
  decide(ctx) {
    return growth(ctx, { evolve: true, boost: true }) ?? pickBest(ctx, elementScore(ctx, elementNeed(ctx), 2.2)) ?? { kind: 'wait' };
  },
};

const combo: Strategy = {
  id: 'combo',
  label: 'Combos (linhas de 4+, múltiplos grupos)',
  decide(ctx) {
    const need = elementNeed(ctx);
    return (
      growth(ctx, { evolve: true, boost: ctx.rng.next() < 0.5 }) ??
      pickBest(ctx, (f) => f.maxLine * 3 + f.groups * 4 + bonusValue(ctx, f) * 1.5 + elementScore(ctx, need, 0.3)(f) * 0.3) ?? { kind: 'wait' }
    );
  },
};

const control: Strategy = {
  id: 'cc',
  label: 'Controle (controladores/inibidores primeiro)',
  decide(ctx) {
    const prefer = ROLE(['controlador', 'inibidor', 'marcador'], 3);
    return focus(ctx, 'leader') ?? growth(ctx, { evolve: true, boost: true, prefer }) ?? pickBest(ctx, elementScore(ctx, elementNeed(ctx, prefer), 0.4)) ?? { kind: 'wait' };
  },
};

/** Negação: remove do tabuleiro as cores que os adversários mais precisam (além das próprias). */
const denial: Strategy = {
  id: 'denial',
  label: 'Negação de recursos',
  decide(ctx) {
    const own = elementNeed(ctx);
    const deny: Partial<Record<Category, number>> = {};
    for (const s of enemies(ctx.view, ctx.seat)) {
      for (const m of ctx.view.players[s]!.monsters) {
        const cost = ctx.catalog.forms[m.formId]!.primary.manaCost;
        if (m.mana < cost) deny[m.element] = (deny[m.element] ?? 0) + 0.5 + m.mana / cost;
      }
    }
    return (
      focus(ctx, 'leader') ??
      growth(ctx, { evolve: true, boost: true }) ??
      pickBest(ctx, (f) => {
        let s = bonusValue(ctx, f);
        for (const [cat, n] of Object.entries(f.tiles) as [Category, number][]) s += n * ((own[cat] ?? 0) + (deny[cat] ?? 0) * 0.7 + (cat === 'fruit' ? 0.3 : 0));
        return s;
      }) ?? { kind: 'wait' }
    );
  },
};

/**
 * Busca tática equilibrada: avalia as melhores candidatas resolvendo a ação num CLONE com RNG hipotético
 * (reposição de peças imaginária), pontuando dano causado, vida própria, mana útil, frutas e ações.
 */
const tactical: Strategy = {
  id: 'tactical',
  label: 'Busca tática (1 jogada, RNG hipotético)',
  decide(ctx) {
    const t = focus(ctx, 'weakest');
    if (t) return t;
    const need = elementNeed(ctx);
    const feats = swapFeatures(ctx.view, ctx.legal.swaps);
    const base = elementScore(ctx, need, 0.6);
    const candidates: Decision[] = feats
      .map((f) => ({ f, s: base(f) }))
      .sort((x, y) => y.s - x.s)
      .slice(0, 6)
      .map(({ f }) => ({ kind: 'swap', a: f.a, b: f.b }) as Decision);
    for (const slot of ctx.legal.evolve) candidates.push({ kind: 'evolve', slot });
    for (const slot of ctx.legal.boost) candidates.push({ kind: 'boost', slot });
    if (!candidates.length) return { kind: 'wait' };
    const { pressurePct: _p, ...pub } = ctx.view;
    void _p;
    let best = candidates[0]!;
    let bestScore = -Infinity;
    for (const c of candidates) {
      const hypothetical: MatchState = { ...structuredClone(pub), rng: rngFromSeed([ctx.rng.nextU32(), ctx.rng.nextU32(), 7, 11]) };
      const r = resolveAction(hypothetical, ctx.seat, c as Intent, ctx.catalog, 'hyp');
      if (!r.ok) continue;
      const s = evaluate(r.state, ctx) + ctx.rng.next() * 0.01;
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    return best;
  },
};

function evaluate(s: MatchState, ctx: StrategyCtx): number {
  const me = s.players[ctx.seat]!;
  const before = ctx.view.players[ctx.seat]!;
  let score = 0;
  for (const p of s.players) {
    const prev = ctx.view.players[p.seat]!;
    if (p.team === me.team) score += (p.hp - prev.hp) * 1.0;
    else score += (prev.hp - p.hp) * 1.2 + (p.eliminated && !prev.eliminated ? 60 : 0);
  }
  for (const m of me.monsters) {
    const cost = ctx.catalog.forms[m.formId]!.primary.manaCost;
    const prev = before.monsters[m.slot]!;
    score += (Math.min(m.mana, cost) - Math.min(prev.mana, cost)) * 1.1 + (m.stage - prev.stage) * 14;
  }
  score += (Math.min(me.fruits, 8) - Math.min(before.fruits, 8)) * 1.3;
  if (s.turn.seat === ctx.seat) score += (me.actions.available - (before.actions.available - 1)) * 6;
  if (s.phase === 'finished' && s.result?.winningTeam === me.team) score += 500;
  return score;
}

export const STRATEGIES: Record<string, Strategy> = Object.fromEntries(
  [random, attack, defense, stall, mana, fruits, combo, control, denial, tactical].map((s) => [s.id, s]),
);

export const STRATEGY_IDS = Object.keys(STRATEGIES);

export type PracticeLevel = 'easy' | 'normal' | 'hard';

/** Chance de a IA do Treino fazer uma jogada aleatória válida em vez da tática, por dificuldade [D/H, calibrada por simulação]. */
export const PRACTICE_BLUNDER: Record<PracticeLevel, number> = { easy: 0.7, normal: 0.35, hard: 0 };

/** Adversário do modo Treino: a busca tática, que às vezes troca por uma jogada aleatória válida conforme a dificuldade. */
export function practiceStrategy(level: PracticeLevel): Strategy {
  const p = PRACTICE_BLUNDER[level];
  return {
    id: `practice-${level}`,
    label: `Treino (${level})`,
    decide(ctx) {
      if (p > 0 && ctx.rng.next() < p) {
        const d = random.decide({ ...ctx, targetedThisTurn: true });
        if (d.kind !== 'wait') return d;
      }
      return tactical.decide(ctx);
    },
  };
}

