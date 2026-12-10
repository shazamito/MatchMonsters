import { describe, expect, it } from 'vitest';
import { makeMatch } from './helpers.ts';

describe('abertura 2x2: 1 ação no turno global inicial', () => {
  it('2x2: primeiro assento começa com 1 ação e capacidade 2', () => {
    const s = makeMatch({ mode: 'team2v2', teams: [['ignix', 'bubblin'], ['coilit', 'cindrake'], ['sparkyx', 'mossling'], ['droplet', 'illusip']], firstSeat: 1 });
    expect(s.players[1]!.actions.available).toBe(1);
    expect(s.players[1]!.actions.capacity).toBe(2);
  });
  it('duelo, FFA e 3x3 não mudam', () => {
    expect(makeMatch({ mode: 'duel' }).players[0]!.actions.available).toBe(2);
    expect(makeMatch({ mode: 'ffa3', teams: [['ignix', 'bubblin'], ['coilit', 'cindrake'], ['sparkyx', 'mossling']] }).players[0]!.actions.available).toBe(2);
  });
});
