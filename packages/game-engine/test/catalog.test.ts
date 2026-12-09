import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import {
  ELEMENTS,
  describePrimary,
  describeTriggered,
  findMatches,
  validateCatalog,
  type Category,
  type FormDef,
  type MatchState,
} from '@mm/engine';
import { act, makeMatch, mustAct, ofType, withBoard } from './helpers.ts';

const LETTER: Record<Category, string> = { fire: 'F', water: 'W', earth: 'E', electric: 'L', psychic: 'P', fruit: 'B' };
const forms = Object.values(CATALOG.forms);
const bases = forms.filter((f) => f.stage === 1);

describe('catálogo inicial', () => {
  it('30 espécies, 60 formas, 6 espécies por elemento, todas com evolução', () => {
    expect(bases).toHaveLength(30);
    expect(forms).toHaveLength(60);
    for (const el of ELEMENTS) expect(bases.filter((b) => b.element === el)).toHaveLength(6);
    for (const b of bases) expect(CATALOG.forms[b.evolvesTo!]?.stage).toBe(2);
  });

  it('schema válido: sem IDs duplicados, custos > 0, primária só com dano positivo, recargas > 0', () => {
    expect(validateCatalog(CATALOG)).toEqual([]);
  });

  it('validação rejeita primária sem dano, recarga zero e efeito desconhecido', () => {
    const broken = structuredClone(CATALOG);
    const f = broken.forms['ignix']!;
    f.primary.effects = [{ k: 'damage', amount: 0, target: 'target' }];
    f.abilities[0]!.cooldown = 0;
    (f.abilities[0]!.effects as unknown[]).push({ k: 'teleport' });
    const problems = validateCatalog(broken);
    expect(problems.some((p) => p.includes('dano deve ser inteiro positivo'))).toBe(true);
    expect(problems.some((p) => p.includes('recarga deve ser inteiro positivo'))).toBe(true);
    expect(problems.some((p) => p.includes('efeito desconhecido'))).toBe(true);
  });

  it('descrições geradas trazem exatamente os números do motor', () => {
    for (const f of forms) {
      const text = describePrimary(f);
      expect(text).toContain(`Custa ${f.primary.manaCost} mana`);
      for (const e of f.primary.effects) {
        if (e.randomRange) expect(text).toContain(`${e.randomRange[0]}–${e.randomRange[1]}`);
        else expect(text).toContain(`${e.amount}`);
      }
      for (const a of f.abilities) expect(describeTriggered(a)).toContain(`${a.cooldown} turno`);
    }
  });

  it('nomes únicos e espécies distintas por família', () => {
    expect(new Set(forms.map((f) => f.name)).size).toBe(60);
    expect(new Set(bases.map((f) => f.familyId)).size).toBe(30);
  });

  it('todas as 60 formas possuem secundária vinculada à primária e passiva independente', () => {
    for (const f of forms) {
      expect(f.abilities.some((a) => a.kind === 'secondary' && a.trigger.on === 'primary')).toBe(true);
      expect(f.abilities.some((a) => a.kind === 'passive' && a.trigger.on !== 'primary')).toBe(true);
    }
  });
});

/** Monta duelo em que A tem a forma testada no slot 0 e tabuleiro com trinca do elemento pronta para (6,2)<->(7,2). */
function arena(form: FormDef): MatchState {
  const partner = bases.find((b) => b.element !== form.element && b.familyId !== form.familyId)!;
  const foes = bases.filter((b) => b.familyId !== form.familyId && b.familyId !== partner.familyId);
  const f1 = foes.find((b) => b.element !== form.element)!;
  const f2 = foes.find((b) => b.element !== f1.element && b.familyId !== f1.familyId)!;
  const baseId = form.stage === 1 ? form.id : form.evolvesFrom!;
  const fill = (['fire', 'water', 'earth', 'electric', 'psychic', 'fruit'] as Category[]).filter((c) => c !== form.element).slice(0, 3).map((c) => LETTER[c]).join('');
  const rows = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => fill[(r + c) % 3]!).join(''));
  const ch = LETTER[form.element];
  rows[7] = ch + ch + rows[7]!.slice(2);
  rows[6] = rows[6]!.slice(0, 2) + ch + rows[6]!.slice(3);
  const s = withBoard(makeMatch({ teams: [[baseId, partner.id], [f1.id, f2.id]], seed: `form-${form.id}` }), rows);
  s.players[1]!.monsters[0]!.mana = 4; // alvo com mana para drenagem
  s.players[1]!.fruits = 3; // alvo com frutas para roubo
  return s;
}

describe('todas as 60 formas: primária funcional e secundária vinculada', () => {
  it.each(forms.map((f) => [f.id, f] as const))('%s', (_id, form) => {
    let s = arena(form);
    expect(findMatches(s.board)).toHaveLength(0);
    if (form.stage === 2) {
      s.players[0]!.fruits = 4;
      s = mustAct(s, 0, { kind: 'evolve', slot: 0 }).state;
      expect(s.players[0]!.monsters[0]!.formId).toBe(form.id);
      expect(s.turn.seat).toBe(0);
    }
    s.players[0]!.monsters[0]!.mana = Math.max(0, form.primary.manaCost - 3);
    const r = act(s, 0, { kind: 'swap', a: { r: 6, c: 2 }, b: { r: 7, c: 2 } });
    expect(r.ok).toBe(true);
    const prim = ofType(r.events, 'PRIMARY').filter((e) => e.seat === 0 && e.slot === 0);
    expect(prim.length).toBeGreaterThanOrEqual(1);
    expect(prim[0]!.name).toBe(form.primary.name);
    const dmg = ofType(r.events, 'DAMAGE').filter((d) => d.source === 0 && d.kind === 'ability');
    expect(dmg.length).toBeGreaterThanOrEqual(1);
    expect(dmg.every((d) => d.requested > 0)).toBe(true);
    for (const a of form.abilities.filter((x) => x.trigger.on === 'primary')) {
      expect(ofType(r.events, 'ABILITY').some((e) => e.key === a.key && e.seat === 0)).toBe(true);
    }
    // Invariantes básicas após a resolução.
    for (const p of r.state.players) {
      expect(p.hp).toBeGreaterThanOrEqual(0);
      expect(p.hp).toBeLessThanOrEqual(p.maxHp);
      for (const m of p.monsters) expect(m.mana).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('passivas por gatilho', () => {
  const lineRows = (ch: string, n: number, fill: string) => {
    const rows = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => fill[(r + c) % 3]!).join(''));
    const cols = [0, 1, 3, 4, 5, 6, 7].slice(0, n - 1);
    let r7 = rows[7]!.split('');
    for (const c of cols) r7[c] = ch;
    rows[7] = r7.join('');
    r7 = rows[6]!.split('');
    r7[2] = ch;
    rows[6] = r7.join('');
    return rows;
  };
  const SWAP = { kind: 'swap', a: { r: 6, c: 2 }, b: { r: 7, c: 2 } } as const;

  it('Emberpaw: linha de 4 de fogo dispara Investida (4 de dano), linha de 3 não', () => {
    const s4 = withBoard(makeMatch({ teams: [['emberpaw', 'bubblin'], ['coilit', 'mossling']] }), lineRows('F', 4, 'EPL'));
    const r4 = mustAct(s4, 0, SWAP);
    expect(ofType(r4.events, 'ABILITY').some((e) => e.key === 'emberpaw.pas')).toBe(true);
    const s3 = withBoard(makeMatch({ teams: [['emberpaw', 'bubblin'], ['coilit', 'mossling']] }), lineRows('F', 3, 'EPL'));
    const r3 = mustAct(s3, 0, SWAP);
    expect(ofType(r3.events, 'ABILITY').filter((e) => e.key === 'emberpaw.pas' && e.cascade === 0)).toHaveLength(0);
  });

  it('Sparkyx: linha de 4 elétrica dispara Arco Voltaico (2 golpes de 2), linha de 3 não', () => {
    const s = withBoard(makeMatch({ teams: [['sparkyx', 'bubblin'], ['ignix', 'mossling']] }), lineRows('L', 4, 'EPW'));
    const r = mustAct(s, 0, SWAP);
    expect(ofType(r.events, 'ABILITY').some((e) => e.key === 'sparkyx.pas' && e.cascade === 0)).toBe(true);
    expect(ofType(r.events, 'DAMAGE').filter((d) => d.source === 0 && d.kind === 'ability' && d.cascade === 0 && d.requested === 2).length).toBeGreaterThanOrEqual(2);
    const s3 = withBoard(makeMatch({ teams: [['sparkyx', 'bubblin'], ['ignix', 'mossling']] }), lineRows('L', 3, 'EPW'));
    expect(ofType(mustAct(s3, 0, SWAP).events, 'ABILITY').filter((e) => e.key === 'sparkyx.pas' && e.cascade === 0)).toHaveLength(0);
  });

  it('Cindrake: trinca de fogo concede 1 carga; primária consome cargas (+5 cada)', () => {
    const s = withBoard(makeMatch({ teams: [['cindrake', 'bubblin'], ['coilit', 'mossling']] }), lineRows('F', 3, 'EPL'));
    s.players[0]!.monsters[0]!.mana = 4;
    const r = mustAct(s, 0, SWAP);
    const prim = ofType(r.events, 'DAMAGE').find((d) => d.source === 0 && d.kind === 'ability')!;
    expect(prim.requested).toBe(7 + 5);
    expect(r.state.players[0]!.monsters[0]!.charges).toBe(0);
  });

  it('Shelloo: ao receber 6+ de dano direto ganha escudo (reação fora do turno)', () => {
    const s = withBoard(makeMatch({ teams: [['ignix', 'bubblin'], ['shelloo', 'mossling']] }), lineRows('F', 3, 'EPL'));
    s.players[0]!.monsters[0]!.mana = 5;
    const r = mustAct(s, 0, SWAP);
    expect(ofType(r.events, 'ABILITY').some((e) => e.key === 'shelloo.pas' && e.seat === 1)).toBe(true);
    expect(r.state.statuses.some((x) => x.kind === 'shield' && x.holderSeat === 1)).toBe(true);
  });

  it('Coilit: dano recebido concede carga (no máximo uma vez por recarga)', () => {
    const s = withBoard(makeMatch({ teams: [['sparkyx', 'bubblin'], ['coilit', 'mossling']] }), lineRows('L', 3, 'EPW'));
    s.players[0]!.monsters[0]!.mana = 5; // 3 golpes de 3
    const r = mustAct(s, 0, SWAP);
    expect(r.state.players[1]!.monsters[0]!.charges).toBe(1);
  });
});
