import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import type { GameEvent } from '@mm/engine';
import { sfxFor, type SfxContext } from '../src/audio/sfxMap.ts';

const ctx: SfxContext = {
  me: 0,
  formElement: (id) => CATALOG.forms[id]?.element,
  abilityKind: (id, key) => CATALOG.forms[id]?.abilities.find((a) => a.key === key)?.kind,
  slotElement: () => 'water',
};
const base = { id: 1, root: 'r', cascade: 0 };
const ev = (e: object) => ({ ...base, ...e }) as GameEvent;

describe('efeitos sonoros da batalha', () => {
  it('combinação usa o elemento da gema e sobe com a cascata natural', () => {
    expect(sfxFor(ev({ type: 'MATCH_FOUND', seat: 0, cat: 'fire', tiles: [], maxLine: 3, size: 3, source: 'swap' }), ctx)).toMatchObject({ id: 'match', cat: 'fire', cascade: 0, mine: true });
    expect(sfxFor(ev({ cascade: 3, type: 'MATCH_FOUND', seat: 1, cat: 'fruit', tiles: [], maxLine: 5, size: 5, source: 'natural' }), ctx)).toMatchObject({ id: 'match', cat: 'fruit', cascade: 3, line: 5, mine: false });
  });

  it('secundária e passiva têm sons diferentes, com o elemento do monstro', () => {
    const form = Object.values(CATALOG.forms).find((f) => f.abilities.some((a) => a.kind === 'passive') && f.abilities.some((a) => a.kind === 'secondary'))!;
    const pas = form.abilities.find((a) => a.kind === 'passive')!;
    const sec = form.abilities.find((a) => a.kind === 'secondary')!;
    const ab = (key: string) => ev({ type: 'ABILITY', seat: 0, slot: 0, formId: form.id, key, name: 'x', activationId: 'a' });
    expect(sfxFor(ab(pas.key), ctx)).toMatchObject({ id: 'passive', cat: form.element });
    expect(sfxFor(ab(sec.key), ctx)).toMatchObject({ id: 'secondary', cat: form.element });
    expect(sfxFor(ev({ type: 'PRIMARY', seat: 0, slot: 0, formId: form.id, name: 'x', manaSpent: 6, targetSeat: 1 }), ctx)).toMatchObject({ id: 'primary', cat: form.element });
  });

  it('mana, frutas, dano, escudo e cura', () => {
    const res = (resource: string, effective: number) => ev({ type: 'RESOURCE', delta: { resource, seat: 0, slot: resource === 'mana' ? 1 : null, requested: effective, effective, before: 0, after: effective, reason: 'match' } });
    expect(sfxFor(res('mana', 2), ctx)).toMatchObject({ id: 'mana', cat: 'water', minor: true });
    expect(sfxFor(res('mana', 0), ctx)).toBeNull();
    expect(sfxFor(res('fruits', 1), ctx)).toMatchObject({ id: 'fruitGain' });
    expect(sfxFor(ev({ type: 'DAMAGE', source: 0, target: 1, requested: 5, mitigated: 0, absorbed: 0, applied: 5, kind: 'ability', label: '' }), ctx)?.id).toBe('hit');
    expect(sfxFor(ev({ type: 'DAMAGE', source: 0, target: 1, requested: 5, mitigated: 0, absorbed: 5, applied: 0, kind: 'ability', label: '' }), ctx)?.id).toBe('block');
    expect(sfxFor(ev({ type: 'HEAL', seat: 0, requested: 3, effective: 3, wasted: 0, label: '' }), ctx)?.id).toBe('heal');
  });

  it('só toca "sua vez" no turno de quem está na tela', () => {
    expect(sfxFor(ev({ type: 'TURN_STARTED', seat: 0, ownTurnNo: 1, round: 1, turnId: 1 }), ctx)?.id).toBe('myTurn');
    expect(sfxFor(ev({ type: 'TURN_STARTED', seat: 1, ownTurnNo: 1, round: 1, turnId: 1 }), ctx)).toBeNull();
  });
});
