import { describe, expect, it } from 'vitest';
import { activeSceneRules, findMatches, pickScene, publicView, sceneRules, type MatchState } from '@mm/engine';
import { makeMatch, manaDeltas, mustAct, ofType, withBoard } from './helpers.ts';

const filler = (cats: string) => Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cats[(r + c) % 3]!).join(''));
const put = (rows: string[], r: number, c: number, ch: string) => {
  const out = rows.slice();
  out[r] = out[r]!.slice(0, c) + ch + out[r]!.slice(c + 1);
  return out;
};
function line3(ch: string): string[] {
  let rows = filler('EPL');
  rows = put(rows, 7, 0, ch);
  rows = put(rows, 7, 1, ch);
  return put(rows, 6, 2, ch);
}
const SWAP = { kind: 'swap', a: { r: 6, c: 2 }, b: { r: 7, c: 2 } } as const;

function withScene(s: MatchState, biome: 'rio' | 'floresta' | 'vulcao' | 'neve' | 'canion' | 'gruta', time: 'dia' | 'tarde' | 'noite', weather: 'limpo' | 'chuva' | 'cinzas'): MatchState {
  s.config = { ...s.config, arena: 'scenario' };
  s.scene = { biome, time, weather, seed: 1, label: 'teste' };
  return s;
}

describe('cenários com efeito', () => {
  it('Arena Clássica: sem cenário e sem efeito', () => {
    const s = makeMatch();
    expect(s.scene).toBeUndefined();
    expect(activeSceneRules(s)).toBeNull();
  });

  it('cenário é público, determinístico pelo matchId e não depende do RNG', () => {
    const a = makeMatch({ config: { arena: 'scenario' } });
    const b = makeMatch({ config: { arena: 'scenario' }, seed: 'outra' });
    expect(a.scene).toEqual(b.scene);
    expect(a.scene).toEqual(pickScene('m-test', ['fire', 'water', 'electric', 'fire']));
    expect(publicView(a).scene).toEqual(a.scene);
  });

  it('todo local tem pelo menos um efeito', () => {
    for (const biome of ['rio', 'floresta', 'vulcao', 'neve', 'canion', 'gruta'] as const) {
      expect(sceneRules({ biome, time: 'dia', weather: 'limpo' }).lines.length).toBeGreaterThan(0);
    }
  });

  it('Rio + chuva: água +2 por combinação; fogo −1 (mínimo 1)', () => {
    const r = sceneRules({ biome: 'rio', time: 'dia', weather: 'chuva' });
    expect(r.mana.water).toBe(2);
    expect(r.mana.fire).toBe(-1);
    const sw = withScene(withBoard(makeMatch(), line3('W')), 'rio', 'dia', 'chuva');
    expect(findMatches(sw.board)).toHaveLength(0);
    expect(manaDeltas(mustAct(sw, 0, SWAP).events, 0).get('0:1')).toBe(5);
    const sf = withScene(withBoard(makeMatch(), line3('F')), 'rio', 'dia', 'chuva');
    expect(manaDeltas(mustAct(sf, 0, SWAP).events, 0).get('0:0')).toBe(2);
  });

  it('Cratera: fogo +1 por combinação', () => {
    const s = withScene(withBoard(makeMatch(), line3('F')), 'vulcao', 'dia', 'limpo');
    expect(manaDeltas(mustAct(s, 0, SWAP).events, 0).get('0:0')).toBe(4);
  });

  it('Floresta: curas +2', () => {
    const r = sceneRules({ biome: 'floresta', time: 'dia', weather: 'limpo' });
    expect(r.healBonus).toBe(2);
    let rows = filler('EPL');
    for (const c of [0, 1, 3, 4]) rows = put(rows, 7, c, 'F');
    rows = put(rows, 6, 2, 'F');
    const s = withScene(withBoard(makeMatch(), rows), 'floresta', 'dia', 'limpo');
    s.players[0]!.hp = 50;
    const ev = mustAct(s, 0, SWAP).events;
    expect(ofType(ev, 'HEAL').find((h) => h.label.includes('x5'))!.effective).toBe(7);
  });
});
