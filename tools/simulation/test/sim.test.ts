import { CATALOG } from '@mm/content';
import { MODES, Rng, rngFromSeed, seedFromString, validateSelections, type Mode } from '@mm/engine';
import { describe, expect, it } from 'vitest';
import { percentiles } from '../lib/aggregate.ts';
import { allValidPairs, playMatch, randomTeams } from '../lib/match.ts';
import { STRATEGY_IDS } from '../lib/strategies.ts';

describe('simulador headless (QA)', () => {
  it('360 duplas iniciais válidas com o catálogo de 30 espécies (6 por elemento)', () => {
    expect(allValidPairs()).toHaveLength(360);
  });

  it('equipes sorteadas respeitam as regras reais de seleção em todos os modos', () => {
    const rng = new Rng(rngFromSeed(seedFromString('teams')));
    for (const mode of Object.keys(MODES) as Mode[]) {
      for (let i = 0; i < 20; i++) {
        const teams = randomTeams(mode, rng);
        expect(teams).toHaveLength(MODES[mode].players);
        expect(validateSelections(CATALOG, { mode, pickMode: 'free', allowDuplicates: false }, new Map(teams.map((t, s) => [s, t])))).toEqual([]);
      }
    }
  });

  it('cada estratégia joga partidas completas sem intenções rejeitadas e de forma determinística', () => {
    const rng = new Rng(rngFromSeed(seedFromString('strategies')));
    for (const [i, strategy] of STRATEGY_IDS.entries()) {
      const mode: Mode = (['duel', 'ffa3', 'ffa4', 'team2v2', 'ffa5', 'ffa6', 'team3v3'] as const)[i % 7]!;
      const n = MODES[mode].players;
      const spec = { id: `t-${strategy}`, mode, teams: randomTeams(mode, rng), strategies: Array.from({ length: n }, (_, k) => (k === 0 ? strategy : STRATEGY_IDS[(i + k) % STRATEGY_IDS.length]!)), seed: `t-${strategy}`, firstSeat: 0 };
      const a = playMatch(spec);
      expect(a.rejected).toEqual([]);
      expect(a.stepLimitHit).toBe(false);
      expect(a.incidents).toEqual([]);
      expect(a.result).not.toBeNull();
      expect(a.rounds).toBeLessThanOrEqual(24);
      expect(playMatch(spec).finalHash).toBe(a.finalHash);
    }
  });

  it('percentis por posto mais próximo', () => {
    const p = percentiles([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(p.p50).toBe(5);
    expect(p.p90).toBe(9);
    expect(p.max).toBe(10);
    expect(p.mean).toBe(5.5);
  });
});
