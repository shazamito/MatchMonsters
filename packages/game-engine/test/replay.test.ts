import { CATALOG } from '@mm/content';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  Rng,
  createMatch,
  inputsFromEvents,
  legalSummary,
  replayMatch,
  resolveAction,
  resolveSystem,
  rngFromSeed,
  seedFromHex,
  seedFromString,
  type GameEvent,
  type MatchConfig,
  type MatchState,
  type Mode,
  type ResolveResult,
} from '@mm/engine';

/** Joga uma partida com entradas variadas (trocas, evolução, reforço, alvo, timeout, abandono, desistência). */
function playLogged(mode: Mode, teams: string[][], seedText: string, firstSeat: number | null) {
  const seed = seedFromString(seedText);
  const config: MatchConfig = { ...DEFAULT_CONFIG, mode };
  const seats = teams.map((formIds, seat) => ({ seat, formIds }));
  let { state } = createMatch({ matchId: 'replay-test', config, seats, ...(firstSeat !== null ? { firstSeat } : {}) }, CATALOG, seed);
  const rng = new Rng(rngFromSeed(seedFromString(`driver:${seedText}`)));
  const events: GameEvent[] = [];
  let i = 0;
  while (state.phase !== 'finished' && i < 4000) {
    i++;
    const seat = state.turn.seat;
    const legal = legalSummary(state, seat, CATALOG);
    const roll = rng.next();
    let r: ResolveResult;
    if (roll < 0.05) r = resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, CATALOG, `r${i}`);
    else if (roll < 0.08 && teams.length > 2) {
      const enemies = state.players.filter((p) => !p.eliminated && p.team !== state.players[seat]!.team).map((p) => p.seat);
      r = resolveAction(state, seat, { kind: 'set_target', seat: rng.pick(enemies) }, CATALOG, `r${i}`);
    } else if (legal.evolve.length && roll < 0.5) r = resolveAction(state, seat, { kind: 'evolve', slot: legal.evolve[0]! }, CATALOG, `r${i}`);
    else if (legal.boost.length && roll < 0.5) r = resolveAction(state, seat, { kind: 'boost', slot: legal.boost[0]! }, CATALOG, `r${i}`);
    else if (legal.swaps.length) {
      const [a, b] = rng.pick(legal.swaps);
      r = resolveAction(state, seat, { kind: 'swap', a, b }, CATALOG, `r${i}`);
    } else r = resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, CATALOG, `r${i}`);
    // Abandono de um assento fora do turno no meio de partidas de 4 a 6 (entrada de sistema).
    if (r.ok && teams.length >= 4 && i === 40) {
      const other = r.state.players.find((p) => !p.eliminated && p.seat !== r.state.turn.seat);
      if (other) {
        events.push(...r.events);
        state = r.state;
        r = resolveSystem(state, { kind: 'abandon', seat: other.seat }, CATALOG, `ab${i}`);
      }
    }
    expect(r.ok).toBe(true);
    events.push(...r.events);
    state = r.state;
  }
  return { state, events, seed, config, picks: Object.fromEntries(teams.map((t, s) => [s, t])) };
}

const summary = (s: MatchState) => JSON.stringify({ hp: s.players.map((p) => p.hp), result: s.result, board: s.board.cells.map((c) => c?.cat), v: s.stateVersion });

describe('replay a partir de eventos públicos', () => {
  const cases: [Mode, string[][]][] = [
    ['duel', [['ignix', 'bubblin'], ['coilit', 'mossling']]],
    ['ffa3', [['ignix', 'bubblin'], ['coilit', 'mossling'], ['mindle', 'shelloo']]],
    ['ffa4', [['ignix', 'bubblin'], ['coilit', 'mossling'], ['mindle', 'shelloo'], ['emberpaw', 'voidling']]],
    ['team2v2', [['ignix', 'bubblin'], ['coilit', 'mossling'], ['mindle', 'shelloo'], ['emberpaw', 'voidling']]],
    ['ffa6', [['ignix', 'bubblin'], ['coilit', 'mossling'], ['mindle', 'shelloo'], ['emberpaw', 'voidling'], ['magmuru', 'krakenit'], ['pebblor', 'sparkyx']]],
    ['team3v3', [['ignix', 'bubblin'], ['coilit', 'mossling'], ['mindle', 'shelloo'], ['emberpaw', 'voidling'], ['magmuru', 'krakenit'], ['pebblor', 'sparkyx']]],
  ];
  for (const [mode, teams] of cases) {
    it(`${mode}: entradas reconstruídas reproduzem o estado final exato`, () => {
      for (const [k, first] of [
        [1, null],
        [2, 1],
      ] as const) {
        const live = playLogged(mode, teams, `rp-${mode}-${k}`, first);
        const inputs = inputsFromEvents(live.events);
        const out = replayMatch({ matchId: 'replay-test', config: live.config, picks: live.picks, firstSeat: first, seed: live.seed, inputs }, CATALOG);
        expect(out.failures).toEqual([]);
        expect(summary(out.state)).toBe(summary(live.state));
      }
    });
  }

  it('semente hexadecimal revelada converte para as 4 palavras', () => {
    expect(seedFromHex('0000000100000002fffffffe0000000a')).toEqual([1, 2, 0xfffffffe, 10]);
    expect(() => seedFromHex('xyz')).toThrow();
  });
});
