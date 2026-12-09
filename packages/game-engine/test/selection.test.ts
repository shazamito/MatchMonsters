import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import { checkDraftPick, draftOrder, resolvePickConflicts, validateSelections, validateTeam } from '@mm/engine';

const duel = { mode: 'duel', pickMode: 'free', allowDuplicates: false } as const;

describe('seleção clássica', () => {
  it('exige dois monstros base de elementos e espécies diferentes', () => {
    expect(validateTeam(CATALOG, 0, ['ignix', 'bubblin'])).toEqual([]);
    expect(validateTeam(CATALOG, 0, ['ignix', 'cindrake'])[0]!.code).toBe('SAME_ELEMENT');
    expect(validateTeam(CATALOG, 0, ['ignix', 'ignix']).map((p) => p.code)).toContain('SAME_SPECIES_IN_TEAM');
    expect(validateTeam(CATALOG, 0, ['infernox', 'bubblin'])[0]!.code).toBe('EVOLVED_FORM');
    expect(validateTeam(CATALOG, 0, ['ignix'])[0]!.code).toBe('WRONG_COUNT');
  });

  it('[R] mesma família proibida entre adversários; mesmo elemento entre adversários é permitido', () => {
    const ok = new Map([
      [0, ['ignix', 'bubblin']],
      [1, ['cindrake', 'pebblor']],
    ]);
    expect(validateSelections(CATALOG, duel, ok)).toEqual([]);
    const bad = new Map([
      [0, ['ignix', 'bubblin']],
      [1, ['ignix', 'pebblor']],
    ]);
    expect(validateSelections(CATALOG, duel, bad)[0]!.code).toBe('FAMILY_TAKEN_BY_OPPONENT');
  });

  it('[REF] Draft clássico: ordem A-B-B-A e quatro elementos distintos', () => {
    expect(draftOrder([0, 1])).toEqual([0, 1, 1, 0]);
    const draft = { ...duel, pickMode: 'draft' } as const;
    const picks = new Map([[0, ['ignix']]]);
    expect(checkDraftPick(CATALOG, draft, 1, 'cindrake', picks)!.code).toBe('DRAFT_ELEMENT_TAKEN');
    expect(checkDraftPick(CATALOG, draft, 1, 'bubblin', picks)).toBeNull();
  });

  it('escolhas simultâneas: conflito resolvido por prioridade sem troca automática', () => {
    const picks = new Map([
      [0, ['ignix', 'bubblin']],
      [1, ['ignix', 'pebblor']],
    ]);
    const c = resolvePickConflicts(CATALOG, duel, picks, [1, 0]);
    expect(c.get(0)).toEqual(['ignix']);
    expect(c.has(1)).toBe(false);
  });
});

describe('seleção para 3 a 6 jogadores', () => {
  const ffa = { mode: 'ffa4', pickMode: 'free', allowDuplicates: false } as const;
  const four = new Map([
    [0, ['ignix', 'bubblin']],
    [1, ['cindrake', 'pebblor']],
    [2, ['magmuru', 'voltik']],
    [3, ['mindle', 'droplet']],
  ]);
  it('elementos podem repetir entre jogadores; espécies únicas por padrão', () => {
    expect(validateSelections(CATALOG, ffa, four)).toEqual([]);
    const dup = new Map(four);
    dup.set(3, ['ignix', 'droplet']);
    expect(validateSelections(CATALOG, ffa, dup)[0]!.code).toBe('SPECIES_TAKEN');
    expect(validateSelections(CATALOG, { ...ffa, allowDuplicates: true }, dup)).toEqual([]);
  });

  it('2x2: aliados nunca repetem espécie, mesmo com duplicatas permitidas', () => {
    const team = { mode: 'team2v2', pickMode: 'free', allowDuplicates: true } as const;
    const dup = new Map(four);
    dup.set(2, ['ignix', 'voltik']); // assento 2 é aliado do assento 0
    expect(validateSelections(CATALOG, team, dup)[0]!.code).toBe('SPECIES_TAKEN');
  });

  it('3x3: seis jogadores com espécies únicas; aliados nunca repetem espécie', () => {
    const team = { mode: 'team3v3', pickMode: 'free', allowDuplicates: true } as const;
    const six = new Map(four);
    six.set(4, ['emberpaw', 'shelloo']);
    six.set(5, ['thornip', 'mistfin']);
    expect(validateSelections(CATALOG, { ...team, allowDuplicates: false }, six)).toEqual([]);
    const dup = new Map(six);
    dup.set(4, ['ignix', 'shelloo']); // assento 4 é aliado do assento 0
    expect(validateSelections(CATALOG, team, dup)[0]!.code).toBe('SPECIES_TAKEN');
  });

  it('draft expandido em serpente', () => {
    expect(draftOrder([0, 1, 2, 3, 4, 5])).toEqual([0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0]);
    expect(draftOrder([0, 1, 2, 3])).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);
    expect(draftOrder([2, 0, 1])).toEqual([2, 0, 1, 1, 0, 2]);
  });
});
