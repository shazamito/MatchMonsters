import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CATALOG } from '@mm/content';
import {
  DEFAULT_CONFIG,
  createMatch,
  findMatches,
  formOf,
  hasValidMove,
  legalSummary,
  manaCap,
  resolveAction,
  resolveSystem,
  seedFromString,
  type GameEvent,
  type Intent,
  type MatchState,
  type Mode,
} from '@mm/engine';

const TEAMS: Record<Mode, string[][]> = {
  duel: [
    ['ignix', 'bubblin'],
    ['coilit', 'mossling'],
  ],
  ffa3: [
    ['magmuru', 'krakenit'],
    ['pebblor', 'sparkyx'],
    ['phantix', 'frostip'],
  ],
  ffa4: [
    ['emberpaw', 'shelloo'],
    ['thornip', 'voltik'],
    ['dreamlet', 'fungaloo'],
    ['flarelisk', 'nimbus'],
  ],
  team2v2: [
    ['cindrake', 'mistfin'],
    ['sproutle', 'zappit'],
    ['blazebun', 'orbiton'],
    ['droplet', 'voidling'],
  ],
  ffa5: [
    ['ignix', 'bubblin'],
    ['coilit', 'mossling'],
    ['magmuru', 'krakenit'],
    ['pebblor', 'sparkyx'],
    ['phantix', 'frostip'],
  ],
  ffa6: [
    ['emberpaw', 'shelloo'],
    ['thornip', 'voltik'],
    ['dreamlet', 'fungaloo'],
    ['flarelisk', 'nimbus'],
    ['cindrake', 'mistfin'],
    ['sproutle', 'zappit'],
  ],
  team3v3: [
    ['blazebun', 'orbiton'],
    ['droplet', 'voidling'],
    ['ignix', 'bubblin'],
    ['coilit', 'mossling'],
    ['magmuru', 'krakenit'],
    ['pebblor', 'sparkyx'],
  ],
};

export function checkInvariants(s: MatchState, events: GameEvent[]): void {
  for (const p of s.players) {
    expect(Number.isFinite(p.hp)).toBe(true);
    expect(p.hp).toBeGreaterThanOrEqual(0);
    expect(p.hp).toBeLessThanOrEqual(p.maxHp);
    expect(p.fruits).toBeGreaterThanOrEqual(0);
    expect(p.fruits).toBeLessThanOrEqual(s.config.fruitCap);
    expect(p.actions.available).toBeGreaterThanOrEqual(0);
    expect(p.actions.available).toBeLessThanOrEqual(p.actions.capacity);
    if (s.phase === 'awaiting_action' && p.seat !== s.turn.seat) expect(p.actions.available).toBe(0);
    for (const m of p.monsters) {
      expect(m.mana).toBeGreaterThanOrEqual(0);
      expect(m.mana).toBeLessThanOrEqual(manaCap(s.config, formOf(CATALOG, m.formId)));
      for (const rt of m.abilities) {
        expect(rt.lifecycle).not.toBe('RESOLVING');
        if (rt.lifecycle === 'ACTIVE') expect(rt.linked.length).toBeGreaterThan(0);
        if (rt.lifecycle === 'COOLDOWN') expect(rt.cooldownRemaining).toBeGreaterThan(0);
        if (rt.lifecycle === 'READY') expect(rt.linked).toHaveLength(0);
      }
    }
    if (p.eliminated) expect(s.statuses.some((st) => st.holderSeat === p.seat)).toBe(false);
  }
  const ids = s.board.cells.map((t) => t?.id);
  expect(ids.every((x) => typeof x === 'number')).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  if (s.phase === 'awaiting_action') {
    expect(findMatches(s.board)).toHaveLength(0);
    expect(hasValidMove(s.board)).toBe(true);
    expect(s.window.seat).toBe(s.turn.seat);
    expect(s.players[s.turn.seat]!.actions.available).toBeGreaterThan(0);
  }
  const evIds = events.map((e) => e.id);
  expect(new Set(evIds).size).toBe(evIds.length);
  // Vínculos de efeitos ativos apontam para status/modificadores existentes.
  const live = new Set<string>(s.statuses.map((x) => x.id));
  for (const t of s.board.cells) {
    if (t?.frozen) live.add(`f:${t.id}`);
    if (t?.marker) live.add(`m:${t.id}`);
  }
  for (const p of s.players) for (const m of p.monsters) for (const rt of m.abilities) for (const l of rt.linked) expect(live.has(l)).toBe(true);
}

/** Executa uma sequência de escolhas (índices) sobre as intenções legais; retorna estado final e eventos. */
export function playScript(mode: Mode, seed: string, choices: number[], check = true): { state: MatchState; events: GameEvent[] } {
  const teams = TEAMS[mode];
  const created = createMatch(
    { matchId: `p-${seed}`, config: { ...DEFAULT_CONFIG, mode }, seats: teams.map((formIds, seat) => ({ seat, formIds })) },
    CATALOG,
    seedFromString(seed),
  );
  let state = created.state;
  const all: GameEvent[] = [...created.events];
  let k = 0;
  for (const choice of choices) {
    if (state.phase === 'finished') break;
    const seat = state.turn.seat;
    const legal = legalSummary(state, seat, CATALOG);
    const options: (Intent | 'timeout')[] = [
      ...legal.swaps.map(([a, b]) => ({ kind: 'swap', a, b }) as Intent),
      ...legal.evolve.map((slot) => ({ kind: 'evolve', slot }) as Intent),
      ...legal.boost.map((slot) => ({ kind: 'boost', slot }) as Intent),
      'timeout',
    ];
    const pick = options[choice % options.length]!;
    // Intenção ilegal aleatória deve ser rejeitada sem mutação.
    if (check && choice % 7 === 0) {
      const before = JSON.stringify(state);
      const bad = resolveAction(state, (seat + 1) % state.players.length, { kind: 'swap', a: { r: 0, c: 0 }, b: { r: 0, c: 1 } }, CATALOG, 'bad');
      expect(bad.ok).toBe(false);
      expect(JSON.stringify(state)).toBe(before);
    }
    const r =
      pick === 'timeout'
        ? resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, CATALOG, `s${k++}`)
        : resolveAction(state, seat, pick, CATALOG, `a${k++}`);
    expect(r.ok).toBe(true);
    state = r.state;
    all.push(...r.events);
    if (check) checkInvariants(state, all);
  }
  return { state, events: all };
}

describe('propriedades do motor (sequências aleatórias de ações legais)', () => {
  for (const mode of ['duel', 'ffa3', 'ffa4', 'team2v2', 'ffa5', 'ffa6', 'team3v3'] as Mode[]) {
    it(`invariantes em ${mode}`, () => {
      fc.assert(
        fc.property(fc.string({ minLength: 1, maxLength: 8 }), fc.array(fc.nat({ max: 10_000 }), { minLength: 30, maxLength: 160 }), (seed, choices) => {
          playScript(mode, seed, choices);
        }),
        { numRuns: 25 },
      );
    });
  }

  it('determinismo: mesma versão, semente e sequência reproduzem o mesmo resultado', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 8 }), fc.array(fc.nat({ max: 10_000 }), { minLength: 50, maxLength: 200 }), (seed, choices) => {
        const a = playScript('duel', seed, choices, false);
        const b = playScript('duel', seed, choices, false);
        expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
        expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events));
      }),
      { numRuns: 15 },
    );
  });

  it('partidas completas terminam (sem cadeia interminável) e nunca registram incidente técnico', () => {
    for (const mode of ['duel', 'ffa3', 'ffa4', 'team2v2', 'ffa5', 'ffa6', 'team3v3'] as Mode[]) {
      for (let i = 0; i < 6; i++) {
        const choices = Array.from({ length: 3000 }, (_, j) => (j * 7919 + i * 104729) % 9973);
        const { state } = playScript(mode, `full-${mode}-${i}`, choices, false);
        expect(state.phase).toBe('finished');
        expect(state.incidents).toEqual([]);
      }
    }
  });
});
