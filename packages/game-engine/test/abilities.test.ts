import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import {
  DEFAULT_CONFIG,
  buildCatalog,
  createMatch,
  resolveSystem,
  seedFromString,
  type Catalog,
  type Effect,
  type Element,
  type FormDef,
  type GameEvent,
  type MatchState,
  type TriggeredDef,
} from '@mm/engine';
import { act, makeMatch, mustAct, ofType, withBoard } from './helpers.ts';

const art = { body: 'blob', main: '#fff', accent: '#000', dark: '#000', features: [], eyes: 'round' } as const;
function testForm(id: string, element: Element, abilities: TriggeredDef[] = [], cost = 6, damage = 5): FormDef {
  return {
    id,
    speciesId: id,
    familyId: id,
    name: id,
    element,
    stage: 1,
    roles: ['atacante'],
    flavor: '',
    art: { ...art, features: [] },
    primary: { name: `${id}-p`, manaCost: cost, effects: [{ k: 'damage', amount: damage, target: 'target' }] },
    abilities,
  };
}
const ts = (key: string, cooldown: number, effects: Effect[]): TriggeredDef => ({ key, name: key, kind: 'passive', trigger: { on: 'turn_start' }, cooldown, effects });

const TEST_CATALOG: Catalog = buildCatalog('test', [
  testForm('regenmon', 'earth', [ts('regen', 3, [{ k: 'status', status: 'regen', target: 'self', magnitude: 3, turns: 2 }])]),
  testForm('fruitmon', 'water', [ts('fruit', 1, [{ k: 'fruits', amount: 1 }])]),
  testForm('sleepa', 'psychic', [ts('sleepa', 1, [{ k: 'status', status: 'action_loss', target: 'target', magnitude: 1, turns: 1 }])]),
  testForm('sleepb', 'fire', [ts('sleepb', 1, [{ k: 'status', status: 'action_loss', target: 'target', magnitude: 1, turns: 1 }])]),
  testForm('dummyf', 'fire'),
  testForm('dummyw', 'water'),
  testForm('dummyl', 'electric'),
]);

/** Partida de teste em que todo prazo encerra o turno (avança turnos rapidamente). */
function startTest(a: string[], b: string[]): { state: MatchState; events: GameEvent[] } {
  return createMatch(
    {
      matchId: 'cd',
      config: { ...DEFAULT_CONFIG, timeoutPolicy: 'end_turn' },
      seats: [
        { seat: 0, formIds: a },
        { seat: 1, formIds: b },
      ],
      firstSeat: 0,
    },
    TEST_CATALOG,
    seedFromString('cooldown'),
  );
}
let n = 0;
const passTurn = (s: MatchState, cat: Catalog = TEST_CATALOG) => resolveSystem(s, { kind: 'timeout', windowId: s.window.id }, cat, `pt${n++}`);

/** Avança até o início do próximo turno do assento 0, retornando estado e eventos desse início. */
function nextOwnTurn(s: MatchState): { state: MatchState; events: GameEvent[] } {
  let r = passTurn(s); // fim do turno de A
  r = passTurn(r.state); // fim do turno de B -> início de A
  return { state: r.state, events: r.events };
}

describe('[R CRÍTICO] recarga começa somente após o fim do efeito', () => {
  it('regeneração no início do turno 1 dura turnos 1 e 2; recarga 3 => turnos 3,4,5 indisponíveis; volta no 6', () => {
    let { state, events } = startTest(['regenmon', 'dummyf'], ['dummyw', 'dummyl']);
    const lifecycles: string[] = [];
    const fired: boolean[] = [];
    const ticks: number[] = [];
    for (let turn = 1; turn <= 7; turn++) {
      const rt = state.players[0]!.monsters[0]!.abilities[0]!;
      lifecycles.push(rt.lifecycle);
      fired.push(ofType(events, 'ABILITY').some((e) => e.seat === 0));
      ticks.push(ofType(events, 'STATUS_TICK').filter((e) => e.seat === 0).length);
      expect(state.players[0]!.ownTurnNo).toBe(turn);
      ({ state, events } = nextOwnTurn(state));
    }
    expect(fired).toEqual([true, false, false, false, false, true, false]);
    expect(lifecycles).toEqual(['ACTIVE', 'ACTIVE', 'COOLDOWN', 'COOLDOWN', 'COOLDOWN', 'ACTIVE', 'ACTIVE']);
    expect(ticks.slice(0, 2)).toEqual([1, 1]);
    expect(ticks[2]).toBe(0);
  });

  it('instantâneo com recarga 1 no turno 1: turno 2 completo em recarga, disponível a partir do turno 3', () => {
    let { state, events } = startTest(['fruitmon', 'dummyf'], ['dummyw', 'dummyl']);
    const fired: boolean[] = [];
    for (let turn = 1; turn <= 6; turn++) {
      fired.push(ofType(events, 'ABILITY').some((e) => e.seat === 0));
      ({ state, events } = nextOwnTurn(state));
    }
    expect(fired).toEqual([true, false, true, false, true, false]);
  });

  it('número de jogadores não acelera a recarga (mesma contagem em FFA4)', () => {
    const r = createMatch(
      {
        matchId: 'ffa',
        config: { ...DEFAULT_CONFIG, mode: 'ffa4', timeoutPolicy: 'end_turn' },
        seats: [
          { seat: 0, formIds: ['regenmon', 'dummyf'] },
          { seat: 1, formIds: ['dummyw', 'dummyl'] },
          { seat: 2, formIds: ['dummyw', 'dummyl'] },
          { seat: 3, formIds: ['dummyw', 'dummyl'] },
        ],
        firstSeat: 0,
      },
      TEST_CATALOG,
      seedFromString('ffa-cd'),
    );
    let state = r.state;
    const fired: boolean[] = [ofType(r.events, 'ABILITY').some((e) => e.seat === 0)];
    for (let turn = 2; turn <= 7; turn++) {
      let evs: GameEvent[] = [];
      for (let k = 0; k < 4; k++) {
        const x = passTurn(state);
        state = x.state;
        evs = x.events;
      }
      fired.push(ofType(evs, 'ABILITY').some((e) => e.seat === 0));
    }
    expect(fired).toEqual([true, false, false, false, false, true, false]);
  });
});

describe('[R] controle coletivo de ações', () => {
  it('no máximo 1 ação removida por turno do alvo; segunda fonte é bloqueada; mínimo 1 ação garantida', () => {
    const { state, events } = startTest(['sleepa', 'sleepb'], ['dummyw', 'dummyl']);
    expect(ofType(events, 'STATUS_APPLIED').filter((e) => e.status.kind === 'action_loss')).toHaveLength(1);
    expect(ofType(events, 'CONTROL_BLOCKED')[0]!.reason).toContain('pendente');
    const r = passTurn(state); // início do turno de B
    const applied = ofType(r.events, 'CONTROL_APPLIED')[0]!;
    expect(applied.actionsLost).toBe(1);
    expect(r.state.players[1]!.actions.available).toBe(1);
    // A fonte permanece ACTIVE até o fim do turno afetado (não só até o anúncio).
    expect(r.state.players[0]!.monsters[0]!.abilities[0]!.lifecycle).toBe('ACTIVE');
    const r2 = passTurn(r.state); // fim do turno de B -> recarga começa
    expect(ofType(r2.events, 'LIFECYCLE').some((e) => e.seat === 0 && e.slot === 0 && e.to === 'COOLDOWN')).toBe(true);
  });

  it('proteção: quem sofreu redução no turno T não sofre outra no turno T+1, mesmo de outra fonte', () => {
    const { state } = startTest(['sleepa', 'sleepb'], ['dummyw', 'dummyl']);
    let r = passTurn(state); // B turno 1 (reduzido)
    const s = structuredClone(r.state);
    // Força as fontes a READY para provar que a proteção vale independentemente da recarga.
    for (const m of s.players[0]!.monsters) for (const a of m.abilities) Object.assign(a, { lifecycle: 'READY', linked: [], activationId: null });
    for (const st of s.statuses.slice()) if (st.kind === 'action_loss') s.statuses.splice(s.statuses.indexOf(st), 1);
    r = passTurn(s); // fim de B1 -> início de A2: tenta reduzir B2
    const blocked = ofType(r.events, 'CONTROL_BLOCKED');
    expect(blocked.some((b) => b.reason.includes('proteção'))).toBe(true);
    const r3 = passTurn(r.state); // início de B2
    expect(r3.state.players[1]!.actions.available).toBe(2);
  });
});

describe('efeitos, escudos e status', () => {
  /** Duelo do catálogo real com tabuleiro preparado para o jogador da vez. */
  const filler = (cats: string) => Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cats[(r + c) % 3]!).join(''));
  const put = (rows: string[], r: number, c: number, ch: string) => {
    const out = rows.slice();
    out[r] = out[r]!.slice(0, c) + ch + out[r]!.slice(c + 1);
    return out;
  };
  const triple = (ch: string, fill: string) => put(put(put(filler(fill), 7, 0, ch), 7, 1, ch), 6, 2, ch);
  const SWAP = { kind: 'swap', a: { r: 6, c: 2 }, b: { r: 7, c: 2 } } as const;

  it('secundária em recarga: primária seguinte ainda causa dano, sem reaplicar o efeito', () => {
    const s = withBoard(makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'mossling']] }), triple('F', 'EPL'));
    s.players[0]!.monsters[0]!.mana = 9; // 9+3 = 12 => duas ativações de 6
    const r = mustAct(s, 0, SWAP);
    const prim = ofType(r.events, 'PRIMARY').filter((e) => e.seat === 0 && e.slot === 0);
    expect(prim.length).toBeGreaterThanOrEqual(2);
    expect(ofType(r.events, 'ABILITY').filter((e) => e.key === 'ignix.sec')).toHaveLength(1);
    expect(ofType(r.events, 'DAMAGE').filter((d) => d.source === 0 && d.kind === 'ability').length).toBeGreaterThanOrEqual(2);
  });

  it('queimadura: dano por AÇÃO MANUAL do portador durante o turno coberto; timeout não queima', () => {
    const s = withBoard(makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'mossling']] }), triple('F', 'EPL'));
    s.players[0]!.monsters[0]!.mana = 5;
    let r = mustAct(s, 0, SWAP);
    expect(r.state.statuses.some((x) => x.kind === 'burn' && x.holderSeat === 1)).toBe(true);
    // Encerra o turno de A por prazo.
    while (r.state.turn.seat === 0) r = resolveSystem(r.state, { kind: 'timeout', windowId: r.state.window.id }, CATALOG, `b${n++}`);
    expect(r.state.turn.seat).toBe(1);
    const hpBefore = r.state.players[1]!.hp;
    const t = resolveSystem(r.state, { kind: 'timeout', windowId: r.state.window.id }, CATALOG, `b${n++}`);
    expect(t.state.players[1]!.hp).toBe(hpBefore);
    // Ação manual válida de B (combinação elétrica): queima exatamente a magnitude do catálogo antes da resolução.
    const b = withBoard(t.state, triple('L', 'FWP'));
    const hit = mustAct(b, 1, SWAP);
    const burn = ofType(hit.events, 'DAMAGE').filter((d) => d.kind === 'status' && d.target === 1);
    const burnEff = CATALOG.forms.ignix!.abilities.find((a) => a.key === 'ignix.sec')!.effects[0] as { magnitude: number };
    expect(burn).toHaveLength(1);
    expect(burn[0]!.applied).toBe(burnEff.magnitude);
  });

  it('escudo consumido inicia a recarga integral quando o último vínculo termina', () => {
    // A = Pebblor (escudo no início do turno). B ataca com Ignix.
    const s0 = makeMatch({ teams: [['pebblor', 'ignix'], ['cindrake', 'bubblin']] });
    const rt0 = s0.players[0]!.monsters[0]!.abilities[0]!;
    expect(rt0.lifecycle).toBe('ACTIVE');
    // Passa o turno de A.
    let r = resolveSystem(s0, { kind: 'timeout', windowId: s0.window.id }, CATALOG, `e${n++}`);
    r = resolveSystem(r.state, { kind: 'timeout', windowId: r.state.window.id }, CATALOG, `e${n++}`);
    expect(r.state.turn.seat).toBe(1);
    // B (Cindrake, fogo) com mana pronta combina fogo: dano 7 contra escudo 5.
    const s1 = withBoard(r.state, triple('F', 'EPL'));
    s1.players[1]!.monsters[0]!.mana = 6;
    const hit = mustAct(s1, 1, SWAP);
    const dmg = ofType(hit.events, 'DAMAGE').find((d) => d.source === 1 && d.kind === 'ability')!;
    expect(dmg.absorbed).toBe(5);
    expect(ofType(hit.events, 'STATUS_ENDED').some((e) => e.kind === 'shield' && e.reason === 'consumed')).toBe(true);
    const lc = ofType(hit.events, 'LIFECYCLE').find((e) => e.seat === 0 && e.to === 'COOLDOWN');
    expect(lc?.from).toBe('ACTIVE');
  });

  it('espinhos refletem uma vez; reflexo não é refletido novamente', () => {
    const s = withBoard(makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'thornip']] }), triple('F', 'EPL'));
    s.players[0]!.monsters[0]!.mana = 5;
    for (const holder of [0, 1]) {
      s.statuses.push({
        id: `t${holder}`,
        kind: 'thorns',
        holderSeat: holder,
        sourceSeat: holder,
        sourceFormId: null,
        activationId: null,
        abilityKey: null,
        magnitude: 50,
        charges: 2,
        lastCoveredTurn: 5,
        appliedAtTurn: 0,
        appliedAtTurnStart: false,
      });
    }
    const r = mustAct(s, 0, SWAP);
    const reflects = ofType(r.events, 'DAMAGE').filter((d) => d.kind === 'reflect');
    expect(reflects).toHaveLength(1);
    expect(reflects[0]!.target).toBe(0);
  });

  it('bloqueio de mana impede ganho de mana por combinação do portador', () => {
    let s = makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'cindrake']], firstSeat: 0 });
    s.statuses.push({
      id: 'mb',
      kind: 'mana_block',
      holderSeat: 0,
      sourceSeat: 1,
      sourceFormId: null,
      activationId: null,
      abilityKey: null,
      magnitude: 1,
      charges: null,
      lastCoveredTurn: 1,
      appliedAtTurn: 0,
      appliedAtTurnStart: false,
    });
    s = withBoard(s, triple('F', 'EPL'));
    const r = mustAct(s, 0, SWAP);
    const mana = ofType(r.events, 'RESOURCE').filter((e) => e.delta.resource === 'mana' && e.cascade === 0);
    expect(mana.every((e) => e.delta.effective === 0)).toBe(true);
  });

  it('silêncio bloqueia secundária mas a primária continua ofensiva', () => {
    let s = makeMatch({ teams: [['ignix', 'bubblin'], ['coilit', 'cindrake']] });
    s.statuses.push({
      id: 'si',
      kind: 'silence',
      holderSeat: 0,
      sourceSeat: 1,
      sourceFormId: null,
      activationId: null,
      abilityKey: null,
      magnitude: 1,
      charges: null,
      lastCoveredTurn: 1,
      appliedAtTurn: 0,
      appliedAtTurnStart: false,
    });
    s = withBoard(s, triple('F', 'EPL'));
    s.players[0]!.monsters[0]!.mana = 5;
    const r = mustAct(s, 0, SWAP);
    expect(ofType(r.events, 'PRIMARY')).toHaveLength(1);
    expect(ofType(r.events, 'ABILITY_BLOCKED')[0]!.reason).toBe('silêncio');
    expect(r.state.players[0]!.monsters[0]!.abilities[0]!.lifecycle).toBe('READY');
  });

  it('teto de ações manuais por turno encerra o turno após resolver', () => {
    let rows = triple('F', 'EPL');
    rows = put(rows, 7, 3, 'F'); // linha de 4 => +1 ação
    const s = withBoard(makeMatch({ config: { maxManualActionsPerTurn: 1 } }), rows);
    const r = mustAct(s, 0, SWAP);
    expect(ofType(r.events, 'ACTION_CAP_REACHED')).toHaveLength(1);
    expect(r.state.turn.seat).toBe(1);
  });

  it('pressão de arena: a partir da rodada 13 a cura perde 10 p.p. por rodada', () => {
    let s = makeMatch({ teams: [['bubblin', 'ignix'], ['coilit', 'cindrake']] });
    s.turn.round = 13;
    s = withBoard(s, triple('W', 'EPL'));
    s.players[0]!.hp = 40;
    s.players[0]!.monsters[0]!.mana = 5;
    const r = mustAct(s, 0, SWAP);
    const heal = ofType(r.events, 'HEAL').find((h) => h.label === 'Bubblin')!;
    expect(heal.effective).toBe(Math.floor((8 * 90) / 100));
  });

  it('alvo inválido (aliado ou eliminado) é rejeitado', () => {
    const s = makeMatch({ mode: 'team2v2', teams: [['ignix', 'bubblin'], ['coilit', 'cindrake'], ['mossling', 'voltik'], ['mindle', 'droplet']] });
    expect(act(s, 0, { kind: 'set_target', seat: 2 }).reason).toBe('INVALID_TARGET');
    expect(act(s, 0, { kind: 'set_target', seat: 3 }).ok).toBe(true);
  });
});
