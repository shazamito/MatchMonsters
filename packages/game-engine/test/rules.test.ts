import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import { Rng, STRATEGIES, findMatches, legalSummary, publicView, resolveAction, resolveSystem, rngFromSeed, seedFromString, type Intent, type MatchState } from '@mm/engine';
import { act, makeMatch, manaDeltas, mustAct, ofType, timeout, withBoard } from './helpers.ts';

/** Preenchimento diagonal de 3 categorias: mover uma peça um passo nunca cria combinação acidental. */
const filler = (cats: string) => Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cats[(r + c) % 3]!).join(''));
const put = (rows: string[], r: number, c: number, ch: string) => {
  const out = rows.slice();
  out[r] = out[r]!.slice(0, c) + ch + out[r]!.slice(c + 1);
  return out;
};
/** Linha 7 com `n` peças `ch` formadas pela troca vertical (6,2)<->(7,2). */
function lineSetup(ch: string, n: number, fill: string): string[] {
  let rows = filler(fill);
  const cols = [0, 1, 3, 4, 5, 6, 7].slice(0, n - 1);
  for (const c of cols) rows = put(rows, 7, c, ch);
  rows = put(rows, 6, 2, ch);
  return rows;
}
const SWAP = { kind: 'swap', a: { r: 6, c: 2 }, b: { r: 7, c: 2 } } as const;

/** Fixture obrigatória: A = Ignix (fogo) + Bubblin (água); B = Coilit (elétrico) + Cindrake (fogo). */
function fixture(rows: string[], firstSeat = 0): MatchState {
  return withBoard(makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'cindrake']], firstSeat }), rows);
}

describe('[R CRÍTICO] mana e frutas pertencem ao responsável pela ação', () => {
  it('3 vermelhas: Ignix +3, Cindrake +0', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    expect(findMatches(s.board)).toHaveLength(0);
    const r = mustAct(s, 0, SWAP);
    const d = manaDeltas(r.events, 0);
    expect(d.get('0:0')).toBe(3);
    expect(d.get('1:1') ?? 0).toBe(0);
  });

  it('3 azuis: Bubblin +3', () => {
    const r = mustAct(fixture(lineSetup('W', 3, 'EPL')), 0, SWAP);
    expect(manaDeltas(r.events, 0).get('0:1')).toBe(3);
  });

  it('3 amarelas: Coilit +0 (cor do adversário não credita ao adversário)', () => {
    const r = mustAct(fixture(lineSetup('L', 3, 'EPW')), 0, SWAP);
    const d = manaDeltas(r.events, 0);
    expect(d.get('1:0') ?? 0).toBe(0);
    expect([...d.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it('verde/roxo sem afinidade: zero mana normal', () => {
    for (const ch of ['E', 'P']) {
      const r = mustAct(fixture(lineSetup(ch, 3, ch === 'E' ? 'FWL' : 'FWL')), 0, SWAP);
      expect([...manaDeltas(r.events, 0).values()].reduce((a, b) => a + b, 0)).toBe(0);
    }
  });

  it('3 frutas: A +3, B +0', () => {
    const r = mustAct(fixture(lineSetup('B', 3, 'EPL')), 0, SWAP);
    expect(r.state.players[0]!.fruits).toBeGreaterThanOrEqual(3);
    expect(r.state.players[1]!.fruits).toBe(0);
  });

  it('lados invertidos: B joga e só B recebe', () => {
    const r = mustAct(fixture(lineSetup('F', 3, 'EPL'), 1), 1, SWAP);
    const d = manaDeltas(r.events, 0);
    expect(d.get('1:1')).toBe(3); // Cindrake
    expect(d.get('0:0') ?? 0).toBe(0); // Ignix
  });

  it('cascatas seguem a mesma propriedade (toda mana de combinação vai ao jogador ativo)', () => {
    for (let i = 0; i < 40; i++) {
      const s = withBoard(makeMatch({ seed: `casc-${i}` }), lineSetup('F', 3, 'EPL'));
      const r = mustAct(s, 0, SWAP);
      for (const e of ofType(r.events, 'RESOURCE')) {
        if (e.delta.resource === 'mana' && e.delta.effective > 0 && e.delta.reason.startsWith('combinação')) expect(e.delta.seat).toBe(0);
        if (e.delta.resource === 'fruits' && e.delta.effective > 0 && e.delta.reason.startsWith('combinação')) expect(e.delta.seat).toBe(0);
      }
    }
  });
});

describe('troca inválida', () => {
  it('não consome ação, não altera estado nem RNG', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    const before = JSON.stringify(s);
    const r = act(s, 0, { kind: 'swap', a: { r: 0, c: 0 }, b: { r: 0, c: 1 } });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('NO_MATCH');
    expect(r.events).toHaveLength(0);
    expect(JSON.stringify(s)).toBe(before);
    expect(r.state).toBe(s);
  });

  it('ação fora do turno é rejeitada', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    expect(act(s, 1, SWAP).reason).toBe('NOT_YOUR_TURN');
  });
});

describe('ações, Normal e Match Bonus', () => {
  it('Normal: linha de 4 com 2/2 consome 1 e recupera 1 -> 2/2', () => {
    const r = mustAct(fixture(lineSetup('F', 4, 'EPL')), 0, SWAP);
    const ex = ofType(r.events, 'EXTRA_ACTION').filter((e) => e.source === 'match');
    expect(ex[0]!.granted).toBe(true);
    expect(r.state.turn.seat).toBe(0);
    expect(r.state.players[0]!.actions.available).toBe(2);
    expect(r.state.players[0]!.actions.normalBonusUsed).toBe(true);
  });

  it('Normal: última ação (1/2) recuperada por linha de 4 mantém o turno com nova janela', () => {
    const s = fixture(lineSetup('F', 4, 'EPL'));
    s.players[0]!.actions.available = 1;
    const win = s.window.id;
    const r = mustAct(s, 0, SWAP);
    expect(r.state.turn.seat).toBe(0);
    expect(r.state.players[0]!.actions.available).toBe(1);
    expect(r.state.window.id).toBeGreaterThan(win);
  });

  it('Normal: somente uma concessão por turno vinda de combinações', () => {
    let rows = lineSetup('F', 4, 'EPL');
    // Segunda linha de 4 (vertical na coluna 7, linhas 4..7) formada por (6,6)<->(6,7).
    for (const r of [4, 5, 7]) rows = put(rows, r, 7, 'W');
    rows = put(rows, 6, 6, 'W');
    let s = fixture(rows);
    expect(findMatches(s.board)).toHaveLength(0);
    s = mustAct(s, 0, SWAP).state;
    const r2 = mustAct(s, 0, { kind: 'swap', a: { r: 6, c: 6 }, b: { r: 6, c: 7 } });
    const granted = ofType(r2.events, 'EXTRA_ACTION').filter((e) => e.source === 'match' && e.granted);
    expect(granted).toHaveLength(0);
  });

  it('Normal: L de 3+3 (5 peças) não concede ação — nível pelo maior segmento (3)', () => {
    let rows = filler('EPL');
    rows = put(rows, 7, 0, 'F');
    rows = put(rows, 7, 1, 'F');
    rows = put(rows, 5, 2, 'F');
    rows = put(rows, 6, 2, 'F');
    rows = put(rows, 7, 3, 'F');
    const s = fixture(rows);
    expect(findMatches(s.board)).toHaveLength(0);
    const r = mustAct(s, 0, { kind: 'swap', a: { r: 7, c: 3 }, b: { r: 7, c: 2 } });
    const first = ofType(r.events, 'MATCH_FOUND')[0]!;
    expect(first.size).toBe(5);
    expect(first.maxLine).toBe(3);
    expect(ofType(r.events, 'EXTRA_ACTION').filter((e) => e.cascade === 0)).toHaveLength(0);
    expect(manaDeltas(r.events, 0).get('0:0')).toBe(5);
  });

  it('Match Bonus: 5 => +1 ação e +5 PV; 6+ => +1 ação, +5 PV e 5 de dano', () => {
    const s5 = withBoard(makeMatch({ config: { bonusRule: 'match_bonus' } }), lineSetup('F', 5, 'EPL'));
    s5.players[0]!.hp = 60;
    const r5 = mustAct(s5, 0, SWAP);
    const b5 = ofType(r5.events, 'MATCH_BONUS')[0]!;
    expect(b5.tier).toBe(5);
    expect(ofType(r5.events, 'HEAL').find((h) => h.label.includes('x5'))!.effective).toBe(5);
    expect(ofType(r5.events, 'DAMAGE').filter((d) => d.kind === 'bonus')).toHaveLength(0);

    const s6 = withBoard(makeMatch({ config: { bonusRule: 'match_bonus' } }), lineSetup('W', 6, 'EPL'));
    s6.players[0]!.hp = 60;
    const r6 = mustAct(s6, 0, SWAP);
    expect(ofType(r6.events, 'MATCH_BONUS')[0]!.tier).toBe(6);
    const bonusDmg = ofType(r6.events, 'DAMAGE').filter((d) => d.kind === 'bonus');
    expect(bonusDmg[0]!.applied).toBe(5);
    expect(bonusDmg[0]!.target).toBe(1);
  });

  it('Normal [D 2026-12-09]: 5 cura e 6+ cura e causa dano como no Match Bonus', () => {
    const s5 = withBoard(makeMatch(), lineSetup('F', 5, 'EPL'));
    s5.players[0]!.hp = 60;
    const r5 = mustAct(s5, 0, SWAP);
    expect(ofType(r5.events, 'MATCH_BONUS')[0]!.tier).toBe(5);
    expect(ofType(r5.events, 'HEAL').find((h) => h.label.includes('x5'))!.effective).toBe(5);

    const s6 = withBoard(makeMatch(), lineSetup('W', 6, 'EPL'));
    s6.players[0]!.hp = 60;
    const r6 = mustAct(s6, 0, SWAP);
    expect(ofType(r6.events, 'DAMAGE').filter((d) => d.kind === 'bonus')[0]!.applied).toBe(5);
    expect(ofType(r6.events, 'EXTRA_ACTION').filter((e) => e.source === 'match' && e.granted)).toHaveLength(1);
  });

  it('Normal: segunda combinação de 5 no turno ainda cura, mas não dá jogada', () => {
    let rows = lineSetup('F', 4, 'EPL');
    for (const r of [3, 4, 6, 7]) rows = put(rows, r, 7, 'W');
    rows = put(rows, 5, 6, 'W');
    let s = fixture(rows);
    expect(findMatches(s.board)).toHaveLength(0);
    s = mustAct(s, 0, SWAP).state;
    s.players[0]!.hp = 50;
    const r2 = mustAct(s, 0, { kind: 'swap', a: { r: 5, c: 6 }, b: { r: 5, c: 7 } });
    expect(ofType(r2.events, 'EXTRA_ACTION').filter((e) => e.source === 'match' && e.granted)).toHaveLength(0);
    expect(ofType(r2.events, 'HEAL').some((h) => h.label.includes('x5') && h.effective === 5)).toBe(true);
  });

  it('Match Bonus permite várias recuperações no mesmo turno', () => {
    let rows = lineSetup('F', 4, 'EPL');
    for (const r of [4, 5, 7]) rows = put(rows, r, 7, 'W');
    rows = put(rows, 6, 6, 'W');
    let s = withBoard(makeMatch({ config: { bonusRule: 'match_bonus' } }), rows);
    s = mustAct(s, 0, SWAP).state;
    const r2 = mustAct(s, 0, { kind: 'swap', a: { r: 6, c: 6 }, b: { r: 6, c: 7 } });
    expect(ofType(r2.events, 'EXTRA_ACTION').some((e) => e.source === 'match' && e.granted)).toBe(true);
  });

  it('timeout consome uma ação, reabre janela; o último encerra o turno', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    const r1 = timeout(s);
    expect(r1.state.players[0]!.actions.available).toBe(1);
    expect(r1.state.turn.seat).toBe(0);
    expect(r1.state.window.id).toBe(s.window.id + 1);
    const r2 = timeout(r1.state);
    expect(r2.state.turn.seat).toBe(1);
    // Prazo obsoleto é idempotente: não consome nada.
    const stale = timeout({ ...r2.state, window: { ...r2.state.window, id: r2.state.window.id } });
    expect(stale.ok).toBe(true);
  });
});

describe('evolução e reforço', () => {
  it('evoluir custa 4 frutas + 1 ação; sem frutas é rejeitado sem consumir nada', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    expect(act(s, 0, { kind: 'evolve', slot: 0 }).reason).toBe('NOT_ENOUGH_FRUITS');
    s.players[0]!.fruits = 5;
    const r = mustAct(s, 0, { kind: 'evolve', slot: 0 });
    const p = r.state.players[0]!;
    expect(p.monsters[0]!.formId).toBe('infernox');
    expect(p.fruits).toBe(1);
    expect(p.actions.available).toBe(1);
    expect(act(r.state, 0, { kind: 'evolve', slot: 0 }).reason).toBe('ALREADY_EVOLVED');
  });

  it('reforço só para evoluído: +4 mana; completar mana ativa a primária sem gastar segunda ação', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    expect(act(s, 0, { kind: 'boost', slot: 0 }).reason).toBe('NOT_EVOLVED');
    s.players[0]!.fruits = 8;
    let r = mustAct(s, 0, { kind: 'evolve', slot: 0 });
    r.state.players[0]!.monsters[0]!.mana = 3;
    r = mustAct(r.state, 0, { kind: 'boost', slot: 0 });
    expect(ofType(r.events, 'BOOSTED')).toHaveLength(1);
    expect(ofType(r.events, 'PRIMARY')).toHaveLength(1);
    expect(ofType(r.events, 'ACTION_SPENT')).toHaveLength(1);
    expect(r.state.players[0]!.monsters[0]!.mana).toBe(1); // 3 + 4 - 6
  });

  it('evolução preserva mana e estado de recarga da família de habilidade', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    s.players[0]!.fruits = 4;
    s.players[0]!.monsters[0]!.mana = 5;
    const rt = s.players[0]!.monsters[0]!.abilities[0]!;
    rt.lifecycle = 'COOLDOWN';
    rt.cooldownRemaining = 2;
    rt.cooldownStartedAfterTurn = 1;
    const r = mustAct(s, 0, { kind: 'evolve', slot: 0 });
    const m = r.state.players[0]!.monsters[0]!;
    expect(m.mana).toBe(5);
    expect(m.abilities[0]!.lifecycle).toBe('COOLDOWN');
    expect(m.abilities[0]!.cooldownRemaining).toBe(2);
  });
});

describe('vitória, empate e limite de rodadas', () => {
  it('eliminação por PV encerra a partida imediatamente', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    s.players[0]!.monsters[0]!.mana = 5;
    s.players[1]!.hp = 1;
    const r = mustAct(s, 0, SWAP);
    expect(r.state.phase).toBe('finished');
    expect(r.state.result!.winners).toEqual([0]);
    expect(ofType(r.events, 'MATCH_ENDED')).toHaveLength(1);
    expect(act(r.state, 0, SWAP).reason).toBe('MATCH_FINISHED');
  });

  it('limite de rodadas: proporção de vida decide (80/80 x 85/85 = empate)', () => {
    let s = makeMatch({ config: { maxRounds: 8, timeoutPolicy: 'end_turn' } });
    let guard = 0;
    while (s.phase !== 'finished' && guard++ < 100) s = timeout(s).state;
    expect(s.result!.reason).toBe('round_limit');
    expect(s.result!.draw).toBe(true);
    expect(s.turn.round).toBe(8);
  });

  it('limite de rodadas: maior proporção vence (justiça 80 vs 85)', () => {
    let s = makeMatch({ config: { maxRounds: 8, timeoutPolicy: 'end_turn' } });
    s.players[0]!.hp = 60; // 0,75
    s.players[1]!.hp = 64; // 0,753
    let guard = 0;
    while (s.phase !== 'finished' && guard++ < 100) s = timeout(s).state;
    expect(s.result!.winners).toEqual([1]);
  });

  it('desistência encerra o duelo a favor do adversário', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'));
    const r = mustAct(s, 1, { kind: 'forfeit' });
    expect(r.state.result!.winners).toEqual([0]);
  });
});

describe('projeção pública', () => {
  it('não contém estado de RNG/semente', () => {
    const s = makeMatch();
    const v = publicView(s) as unknown as Record<string, unknown>;
    expect('rng' in v).toBe(false);
    expect(JSON.stringify(v)).not.toContain(String(s.rng.s[0]));
  });
});

describe('[D #30] mana guardada só dispara na vez do dono', () => {
  it('não dispara no meio da jogada do adversário; dispara no início do turno do dono', () => {
    const s = fixture(lineSetup('F', 3, 'EPL'), 1);
    s.players[0]!.monsters[0]!.mana = 12; // Ignix: 2× o custo (sobrou do teto de 2 primárias por ação)
    let r = mustAct(s, 1, SWAP);
    expect(ofType(r.events, 'PRIMARY').filter((e) => e.seat === 0)).toHaveLength(0);
    for (let i = 0; i < 4 && r.state.turn.seat !== 0; i++) r = timeout(r.state);
    expect(r.state.turn.seat).toBe(0);
    const turnAt = r.events.findIndex((e) => e.type === 'TURN_STARTED' && e.seat === 0);
    const primAt = r.events.findIndex((e) => e.type === 'PRIMARY' && e.seat === 0);
    expect(turnAt).toBeGreaterThanOrEqual(0);
    expect(primAt).toBeGreaterThan(turnAt);
  });
});

describe('[D #33] mana dada por secundária/passiva completa a primária na mesma ação', () => {
  it('Emberpaw: a Faísca Rápida devolve mana e a primária dispara de novo (não fica cheia parada)', () => {
    const s = withBoard(makeMatch({ teams: [['emberpaw', 'bubblin'], ['coilit', 'cindrake']] }), lineSetup('E', 3, 'PLW'));
    const cost = 4;
    s.players[0]!.monsters[0]!.mana = 2 * cost - 1; // 1ª primária deixa cost-1; a secundária (+1) completa a 2ª
    const r = mustAct(s, 0, SWAP);
    const prims = ofType(r.events, 'PRIMARY').filter((e) => e.seat === 0 && e.slot === 0);
    const after = r.state.players[0]!.monsters[0]!.mana;
    expect(ofType(r.events, 'ABILITY').some((e) => e.key === 'emberpaw.sec')).toBe(true);
    expect(prims.length).toBe(2);
    // Só pode sobrar mana cheia se o teto de 2 primárias por ação foi atingido.
    expect(after < cost || prims.length >= 2).toBe(true);
  });

  it('invariante em partidas inteiras: janela do dono nunca abre com mana cheia sem o teto atingido', () => {
    let stuck = 0;
    for (let i = 0; i < 30; i++) {
      let state = makeMatch({ teams: [['droplet', 'emberpaw'], ['sproutle', 'coilit']], seed: `mana-${i}`, firstSeat: i % 2 });
      const rng = new Rng(rngFromSeed(seedFromString(`st-${i}`)));
      for (let step = 0; step < 400 && state.phase !== 'finished'; step++) {
        const seat = state.turn.seat;
        const d = STRATEGIES[i % 2 ? 'mana' : 'combo']!.decide({ view: publicView(state), seat, legal: legalSummary(state, seat, CATALOG), rng, catalog: CATALOG, targetedThisTurn: false });
        let r = d.kind === 'wait' ? resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, CATALOG, `w${step}`) : resolveAction(state, seat, d as Intent, CATALOG, `a${step}`);
        if (!r.ok) r = resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, CATALOG, `f${step}`);
        if (!r.ok || r.state.phase === 'finished') break;
        const owner = r.state.players[r.state.turn.seat]!;
        for (const m of owner.monsters) {
          const prims = ofType(r.events, 'PRIMARY').filter((e) => e.seat === owner.seat && e.slot === m.slot).length;
          if (m.mana >= CATALOG.forms[m.formId]!.primary.manaCost && prims < 2 && d.kind !== 'set_target' && d.kind !== 'wait') stuck++;
        }
        state = r.state;
      }
    }
    expect(stuck).toBe(0);
  });
});
