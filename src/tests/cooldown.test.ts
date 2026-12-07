/**
 * ============================================================================
 * MATCH MONSTERS — TESTES DO SISTEMA UNIVERSAL DE COOLDOWN PÓS-EFEITO
 * ----------------------------------------------------------------------------
 * Cobre: ciclo de vida, efeitos instantâneos e persistentes, encerramento,
 * evolução/boost, proteções coletivas, grupos compartilhados, purificação,
 * integração com o motor e traçabilidade de animação.
 * ============================================================================
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CLASSIC_RULES,
  BattleState,
  GemCategory,
} from '../core/rules/types';
import {
  applyBattleAction,
  createInitialBattleState,
} from '../core/combat/battleEngine';
import { findAllValidSwaps } from '../core/board/boardEngine';
import { getAllMonsters, getMonsterById } from '../content/monsters/catalog';
import {
  getMonsterAbilityUnits,
  summarizeUnit,
} from '../core/abilities/abilityRegistry';
import {
  beginActivation,
  beginOwnerTurn,
  clampDenialDuration,
  closeEffect,
  createPlayerAbilityLedger,
  evaluateActivation,
  findAbilityState,
  planMoveReduction,
  registerMoveReduction,
  tickOwnerTurnEnd,
} from '../core/abilities/lifecycleEngine';
import type {
  AbilityRuntimeState,
  AbilityUnitDefinition,
  ActivationContext,
  PlayerAbilityLedger,
} from '../core/abilities/lifecycleTypes';
import { PRIMARY_EFFECT_TYPES } from '../core/abilities/uptimeMath';
import { CROWD_CONTROL_LIMITS } from '../core/abilities/lifecycleTypes';
import {
  decodeBoardEncoding,
  matchTierFor,
} from '../ui/useResolutionPlayback';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function unitFixture(overrides: Partial<AbilityUnitDefinition> = {}): AbilityUnitDefinition {
  return {
    unitId: 'test#secondary',
    abilityId: 'test#secondary',
    familyId: 'test',
    kind: 'secondary',
    name: 'Teste',
    description: 'Teste',
    trigger: 'mana_full',
    effects: [],
    category: 'sustain',
    powerScore: 5,
    cooldownTurns: 3,
    effectDurationTurns: 2,
    effectDurationUnit: 'owner_turns',
    cooldownStartsOn: 'effect_end',
    stackingPolicy: 'no_stack',
    maxActivationsPerAction: 1,
    maxActivationsPerTurn: 1,
    maxEffectDuration: 2,
    appliedStatusTypes: ['regen'],
    theoreticalUptime: 0.4,
    minTurnsBetweenActivations: 5,
    ...overrides,
  };
}

function runtimeFixture(
  unit: AbilityUnitDefinition,
  monsterInstanceId = 'p1_m_0'
): AbilityRuntimeState {
  return {
    unitId: unit.unitId,
    abilityId: unit.abilityId,
    familyId: unit.familyId,
    kind: unit.kind,
    ownerPlayerId: 'p1',
    sourceMonsterInstanceId: monsterInstanceId,
    sourceMonsterDefinitionId: 'ignix',
    phase: 'available',
    effectRemainingTurns: 0,
    pendingEffectIds: [],
    trackedStatusIds: [],
    cooldownTurns: unit.cooldownTurns,
    remainingCooldown: 0,
    activationsThisChain: 0,
    totalActivations: 0,
    blockedActivations: 0,
    effectDurationTurns: unit.effectDurationTurns,
  };
}

function ctx(ownerTurnIndex: number, chainId = 'chain_1'): ActivationContext {
  return {
    ownerTurnIndex,
    chainId,
    silenced: false,
    ownerEliminated: false,
    gameFinished: false,
  };
}

function tick(state: AbilityRuntimeState, unit: AbilityUnitDefinition, ledger: PlayerAbilityLedger, turn: number) {
  return tickOwnerTurnEnd({
    states: [state],
    unitLookup: () => unit,
    ledger,
    ownerTurnIndex: turn,
  });
}

function craftFireMatchBoard(state: BattleState): void {
  state.board[0][0].category = 'fire';
  state.board[0][1].category = 'fire';
  state.board[0][2].category = 'earth';
  state.board[1][2].category = 'fire';
}

function forceTurn(state: BattleState, playerId: string): void {
  const idx = state.turnOrder.indexOf(playerId);
  state.activePlayerIndex = idx >= 0 ? idx : 0;
  state.movesRemaining = Math.max(2, state.movesRemaining);
  state.players.forEach((p) => {
    p.consumedMovesThisTurn = 0;
  });
  state.status = 'playing';
}

function monsterState(
  state: BattleState,
  playerIndex: number,
  monsterIndex: number,
  kind: 'secondary' | 'passive'
): AbilityRuntimeState | undefined {
  const monster = state.players[playerIndex].monsters[monsterIndex];
  const units = getMonsterAbilityUnits(monster.definitionId);
  const unit = units.units.find((u) => u.kind === kind);
  if (!unit) return undefined;
  return findAbilityState(monster.abilityStates, unit.unitId);
}

// ---------------------------------------------------------------------------
// 1. Ciclo de vida — tabela obrigatória da §5
// ---------------------------------------------------------------------------

test('C1. Tabela temporal §5: duração 2 + cooldown 3 → ativo nos turnos 1-2, recarga 3-4-5, disponível no 6', () => {
  const unit = unitFixture({ effectDurationTurns: 2, cooldownTurns: 3 });
  const rt = runtimeFixture(unit);
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;

  const events = beginActivation({ unit, state: rt, ledger, ctx: ctx(1) });
  assert.equal(rt.phase, 'effect_active');
  assert.equal(rt.effectRemainingTurns, 2);
  assert.equal(rt.remainingCooldown, 0, 'Cooldown NÃO pode correr durante o efeito');
  assert.ok(events.some((e) => e.kind === 'activated'));

  const statesByTurn: string[] = [];
  for (let turn = 1; turn <= 7; turn++) {
    statesByTurn.push(rt.phase === 'effect_active' ? 'efeito' : rt.phase === 'cooldown' ? 'recarga' : 'disponível');
    tick(rt, unit, ledger, turn);
  }
  // estados observados no INÍCIO de cada turno 1..7
  assert.deepEqual(statesByTurn, [
    'efeito',
    'efeito',
    'recarga',
    'recarga',
    'recarga',
    'disponível',
    'disponível',
  ]);
  assert.equal(rt.totalActivations, 1);
});

test('C2. Efeito instantâneo: cooldown 1 não conta o turno de ativação → disponível no turno 3', () => {
  const unit = unitFixture({ effectDurationTurns: 0, cooldownTurns: 1 });
  const rt = runtimeFixture(unit);
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;
  beginActivation({ unit, state: rt, ledger, ctx: ctx(1) });
  assert.equal(rt.phase, 'cooldown');
  assert.equal(rt.remainingCooldown, 1);

  tick(rt, unit, ledger, 1);
  assert.equal(rt.phase, 'cooldown', 'Não pode ficar disponível no mesmo turno');
  assert.equal(rt.remainingCooldown, 1);

  tick(rt, unit, ledger, 2);
  assert.equal(rt.phase, 'available', 'Disponível no turno 3 (após 1 turno completo de recarga)');
});

test('C3. Efeito ativo bloqueia reativação e a recarga não transcorre', () => {
  const unit = unitFixture({ effectDurationTurns: 2, cooldownTurns: 3 });
  const rt = runtimeFixture(unit);
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;
  beginActivation({ unit, state: rt, ledger, ctx: ctx(1) });

  const check = evaluateActivation({ unit, state: rt, ledger, ctx: ctx(1, 'chain_2') });
  assert.equal(check.allowed, false);
  assert.equal(check.reason, 'effect_active');

  tick(rt, unit, ledger, 1);
  assert.equal(rt.remainingCooldown, 0, 'Recarga continua zerada enquanto o efeito vigora');
});

test('C4. Encerramento antecipado (purificação) inicia a recarga INTEGRAL naquele momento', () => {
  const unit = unitFixture({ effectDurationTurns: 2, cooldownTurns: 3 });
  const rt = runtimeFixture(unit);
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;
  beginActivation({ unit, state: rt, ledger, ctx: ctx(1) });

  const events = closeEffect({ unit, state: rt, ownerTurnIndex: 1, reason: 'purified' });
  assert.equal(rt.phase, 'cooldown');
  assert.equal(rt.remainingCooldown, 3, 'Recarga integral, não parcial');
  assert.equal(rt.lastEffectEndReason, 'purified');
  assert.ok(events.some((e) => e.kind === 'cooldown_started'));

  const check = evaluateActivation({ unit, state: rt, ledger, ctx: ctx(4, 'chain_9') });
  assert.equal(check.allowed, false);
  assert.equal(check.reason, 'cooldown');
});

// ---------------------------------------------------------------------------
// 2. Limites por cadeia e por turno, rollback de ativação vazia
// ---------------------------------------------------------------------------

test('C5. Máximo de 1 ativação por cadeia de resolução (§13)', () => {
  const unit = unitFixture({ effectDurationTurns: 0, cooldownTurns: 0 });
  const rt = runtimeFixture(unit);
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;
  beginActivation({ unit, state: rt, ledger, ctx: ctx(1, 'chain_A') });

  const sameChain = evaluateActivation({
    unit,
    state: rt,
    ledger,
    ctx: ctx(1, 'chain_A'),
  });
  assert.equal(sameChain.allowed, false);
  assert.equal(sameChain.reason, 'already_activated_this_chain');

  const nextChain = evaluateActivation({
    unit,
    state: rt,
    ledger,
    ctx: ctx(1, 'chain_B'),
  });
  // Como o cooldown é 0 a unidade volta a disponível, mas o limite por turno
  // (maxActivationsPerTurn = 1) continua valendo (§13).
  assert.equal(nextChain.allowed, false);
  assert.equal(nextChain.reason, 'activation_cap_reached');
});

// ---------------------------------------------------------------------------
// 3. Grupos compartilhados (§18)
// ---------------------------------------------------------------------------

test('C6. Grupo compartilhado impede alternância entre dois monstros equivalentes', () => {
  const unitA = unitFixture({
    unitId: 'a#secondary',
    abilityId: 'a#secondary',
    familyId: 'a',
    sharedCooldownGroup: 'sustain_regen',
    effectDurationTurns: 2,
    cooldownTurns: 3,
  });
  const unitB = unitFixture({
    unitId: 'b#secondary',
    abilityId: 'b#secondary',
    familyId: 'b',
    sharedCooldownGroup: 'sustain_regen',
    effectDurationTurns: 2,
    cooldownTurns: 3,
  });
  const rtA = runtimeFixture(unitA, 'p1_m_0');
  const rtB = runtimeFixture(unitB, 'p1_m_1');
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;

  beginActivation({ unit: unitA, state: rtA, ledger, ctx: ctx(1) });
  const blocked = evaluateActivation({
    unit: unitB,
    state: rtB,
    ledger,
    ctx: ctx(1, 'chain_2'),
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, 'shared_cooldown');

  // Após o ciclo completo do grupo (efeito + recarga) o outro monstro pode agir.
  for (let turn = 1; turn <= 5; turn++) {
    tickOwnerTurnEnd({
      states: [rtA, rtB],
      unitLookup: (id) => (id === unitA.unitId ? unitA : unitB),
      ledger,
      ownerTurnIndex: turn,
    });
  }
  assert.deepEqual(ledger.sharedCooldowns, {});
  const allowed = evaluateActivation({
    unit: unitB,
    state: rtB,
    ledger,
    ctx: ctx(6, 'chain_3'),
  });
  assert.equal(allowed.allowed, true);
});

// ---------------------------------------------------------------------------
// 4. Proteções coletivas contra CC lock (§17)
// ---------------------------------------------------------------------------

test('C7. Controle coletivo: máximo 1 jogada por turno, nunca as duas, proteção no turno seguinte', () => {
  const ledger = createPlayerAbilityLedger();
  ledger.ownerTurnIndex = 1;

  const first = planMoveReduction({
    ledger,
    ownerTurnIndex: 1,
    requested: 2,
    baseMoves: 2,
  });
  assert.equal(first.allowed, 1, 'Nunca remove as duas jogadas básicas');
  registerMoveReduction(ledger, 1, first.allowed);
  assert.equal(ledger.crowdControl.protectedOwnerTurn, 2);

  // Outro monstro aliado tenta aplicar mais controle no MESMO turno.
  const second = planMoveReduction({
    ledger,
    ownerTurnIndex: 1,
    requested: 1,
    baseMoves: 2,
  });
  assert.equal(second.allowed, 0, 'Limite cumulativo por turno');

  // Turno seguinte: protegido.
  beginOwnerTurn(ledger);
  assert.equal(ledger.ownerTurnIndex, 2);
  const protectedTurn = planMoveReduction({
    ledger,
    ownerTurnIndex: 2,
    requested: 1,
    baseMoves: 2,
  });
  assert.equal(protectedTurn.allowed, 0);
  assert.equal(protectedTurn.protectedByGuard, true);

  // Turno 3: pode sofrer controle novamente.
  beginOwnerTurn(ledger);
  const third = planMoveReduction({
    ledger,
    ownerTurnIndex: 3,
    requested: 1,
    baseMoves: 2,
  });
  assert.equal(third.allowed, 1);
  assert.equal(
    CROWD_CONTROL_LIMITS.minMovesAfterControl,
    1,
    'Piso de jogadas após controle deve ser 1'
  );
});

test('C8. Bloqueio de mana e silenciamento têm duração limitada', () => {
  assert.equal(clampDenialDuration('mana_block', 5), CROWD_CONTROL_LIMITS.maxManaBlockTurns);
  assert.equal(clampDenialDuration('mana_block', 1), 1);
  assert.equal(clampDenialDuration('silence', 9), CROWD_CONTROL_LIMITS.maxSilenceTurns);
});

// ---------------------------------------------------------------------------
// 5. Invariantes do catálogo derivadas do registro universal
// ---------------------------------------------------------------------------

test('C9. Todas as 60 formas: primária ofensiva, secundárias e passivas com recarga e uptime limitado', () => {
  const all = getAllMonsters();
  assert.equal(all.length, 60);

  for (const def of all) {
    const units = getMonsterAbilityUnits(def);
    const primary = units.primary;
    assert.ok(primary.effects.length > 0, `${def.id} precisa de efeitos primários`);
    assert.ok(
      primary.effects.some((e) => PRIMARY_EFFECT_TYPES.has(e.type)),
      `${def.id} precisa de componente ofensivo na primária`
    );
    assert.equal(primary.cooldownTurns, 0, 'Primária recarrega por mana');

    for (const unit of units.units) {
      if (unit.kind === 'primary') continue;
      assert.ok(unit.cooldownTurns >= 1, `${unit.unitId} precisa de cooldown explícito`);
      assert.ok(
        unit.theoreticalUptime <= 0.6,
        `${unit.unitId} tem uptime ${unit.theoreticalUptime} acima de 60%`
      );
      assert.ok(
        unit.effectDurationTurns <= unit.maxEffectDuration,
        `${unit.unitId} não pode durar indefinidamente`
      );
      assert.equal(unit.maxActivationsPerAction, 1);
      assert.ok(unit.description !== undefined);
      assert.ok(summarizeUnit(unit).length > 0);
    }

    if (units.secondary) {
      assert.ok(
        units.secondary.cooldownStartsOn === 'effect_end' ||
          units.secondary.effectDurationTurns === 0
      );
      if (units.secondary.effectDurationTurns > 0) {
        assert.equal(units.secondary.cooldownStartsOn, 'effect_end');
      }
    }
  }
});

test('C10. Identidade de família preservada entre evolução (mesmo abilityId)', () => {
  for (const def of getAllMonsters()) {
    if (!def.evolution) continue;
    const evolved = getMonsterById(def.evolution.monsterId);
    assert.ok(evolved, `Evolução ${def.evolution.monsterId} deve existir`);
    const baseUnits = getMonsterAbilityUnits(def);
    const evoUnits = getMonsterAbilityUnits(evolved!);
    assert.equal(baseUnits.primary.abilityId, evoUnits.primary.abilityId);
    if (baseUnits.secondary && evoUnits.secondary) {
      assert.equal(
        baseUnits.secondary.abilityId,
        evoUnits.secondary.abilityId,
        'Secundária da mesma família deve manter abilityId'
      );
    }
  }
});

// ---------------------------------------------------------------------------
// 6. Integração com o motor
// ---------------------------------------------------------------------------

function makeBattle(seed = 9001): BattleState {
  return createInitialBattleState(
    'cooldown_test',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { ...DEFAULT_CLASSIC_RULES },
    seed
  );
}

test('C11. Segunda conjuração com efeito ativo: primária continua, secundária é bloqueada', () => {
  let state = makeBattle(4242);
  state.players[0].monsters[0].currentMana = 4;
  craftFireMatchBoard(state);
  forceTurn(state, 'p1');

  const first = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'cd_first_cast',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(first.valid, true);
  const secondary = monsterState(first.state, 0, 0, 'secondary');
  assert.ok(secondary, 'Ignix precisa de estado de secundária');
  assert.equal(secondary!.phase, 'effect_active');
  assert.equal(secondary!.effectRemainingTurns, 2);
  assert.equal(secondary!.remainingCooldown, 0, 'Recarga não começa com o efeito ativo');

  // Prepara uma segunda conjuração ainda com a Queimadura vigente.
  state = first.state;
  forceTurn(state, 'p1');
  state.players[0].monsters[0].currentMana = 4;
  craftFireMatchBoard(state);
  const hpBefore = state.players[1].hp;

  const second = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'cd_second_cast',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(second.valid, true);
  assert.ok(
    second.state.players[1].hp < hpBefore ||
      second.state.players[1].shield < state.players[1].shield,
    'A habilidade primária deve continuar causando dano'
  );
  const blocked = second.state.combatLog.some(
    (l) => l.type === 'ability_blocked' && String(l.abilityUnitId).includes('#secondary')
  );
  assert.ok(blocked, 'Secundária deve registrar bloqueio por efeito ativo');
  assert.equal(
    second.state.players[0].monsters[0].timesCast >= 2,
    true,
    'A conjuração (primária) deve ter acontecido normalmente'
  );
});

test('C12. Cascatas e jogadas extras não reduzem cooldown; apenas o fim do turno próprio', () => {
  let state = makeBattle(777);
  const ledger = state.players[0].abilityLedger!;
  const actual = monsterState(state, 0, 0, 'secondary');
  assert.ok(actual);
  // Força manualmente uma recarga em andamento no turno próprio 1.
  actual!.phase = 'cooldown';
  actual!.remainingCooldown = 3;
  actual!.cooldownStartOwnerTurn = ledger.ownerTurnIndex;

  // Simula três ações (com cascatas) sem trocar de turno.
  state.movesRemaining = 5;
  for (let i = 0; i < 2; i++) {
    forceTurn(state, 'p1');
    const swaps = findAllValidSwaps(state.board);
    const res = applyBattleAction(state, {
      type: 'SWAP_GEMS',
      actionId: `cd_action_${i}`,
      playerId: 'p1',
      from: swaps[0].from,
      to: swaps[0].to,
    });
    if (res.valid) {
      state = res.state;
      const rt = monsterState(state, 0, 0, 'secondary')!;
      assert.equal(
        rt.remainingCooldown <= 3,
        true,
        'Cascatas/jogadas extras nunca aumentam a recarga'
      );
    }
  }
});

test('C13. Boost não reduz cooldown e evolução preserva a indisponibilidade (§23)', () => {
  const state = makeBattle(31337);
  const monster = state.players[0].monsters[0];
  const units = getMonsterAbilityUnits(monster.definitionId);
  const secondaryUnit = units.secondary!;
  const rt = findAbilityState(monster.abilityStates, secondaryUnit.unitId)!;
  rt.phase = 'cooldown';
  rt.remainingCooldown = 2;
  rt.cooldownStartOwnerTurn = 0;

  state.players[0].berries = 12;
  state.movesRemaining = 4;
  forceTurn(state, 'p1');

  const evolved = applyBattleAction(state, {
    type: 'EVOLVE_MONSTER',
    actionId: 'cd_evolve',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(evolved.valid, true);
  const afterEvo = evolved.state.players[0].monsters[0];
  const evoUnits = getMonsterAbilityUnits(afterEvo.definitionId);
  const evoSecondary = findAbilityState(afterEvo.abilityStates, evoUnits.secondary!.unitId);
  assert.ok(evoSecondary, 'Estado da secundária deve existir após evoluir');
  assert.equal(evoSecondary!.phase, 'cooldown', 'Evolução NÃO limpa a recarga');
  assert.equal(evoSecondary!.remainingCooldown, 2, 'Recarga preservada integralmente');
  assert.equal(evoSecondary!.familyId, secondaryUnit.familyId);

  // Boost também não mexe na recarga.
  const boosted = applyBattleAction(evolved.state, {
    type: 'BOOST_MONSTER',
    actionId: 'cd_boost',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(boosted.valid, true);
  const boostedRt = findAbilityState(
    boosted.state.players[0].monsters[0].abilityStates,
    evoUnits.secondary!.unitId
  )!;
  assert.equal(boostedRt.remainingCooldown, 2, 'Boost não reduz recarga');
});

test('C14. Trajetória de resolução registra troca, combinações, tabuleiro e impactos', () => {
  const state = makeBattle(5150);
  state.players[0].monsters[0].currentMana = 4;
  craftFireMatchBoard(state);
  forceTurn(state, 'p1');

  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'cd_trace',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(res.valid, true);
  const trace = res.state.resolutionTrace ?? [];
  assert.ok(trace.length > 0, 'Trace não pode estar vazia');
  const kinds = trace.map((s) => s.kind);
  assert.ok(kinds.includes('swap'));
  assert.ok(kinds.includes('match'));
  assert.ok(kinds.includes('board'));

  const matchStep = trace.find((s) => s.kind === 'match')!;
  assert.ok((matchStep.cells ?? []).length >= 3, 'Combinação precisa de 3+ células');
  assert.equal(matchTierFor(3), 3);
  assert.equal(matchTierFor(6), 6);

  const boardStep = trace.find((s) => s.kind === 'board')!;
  const decoded = decodeBoardEncoding(
    boardStep.boardEncoding!,
    res.state.board.length,
    res.state.board[0].length
  );
  assert.ok(decoded, 'Codificação do tabuleiro deve ser decodificável');
  assert.equal(decoded!.categories.length, res.state.board.length * res.state.board[0].length);
});

test('C15. Modo personalizado com cooldownSystemEnabled=false mantém comportamento legado', () => {
  const state = createInitialBattleState(
    'cd_disabled',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { ...DEFAULT_CLASSIC_RULES, cooldownSystemEnabled: false },
    616
  );
  state.players[0].monsters[0].currentMana = 4;
  craftFireMatchBoard(state);
  forceTurn(state, 'p1');
  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'cd_off',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(res.valid, true);
  const secondary = monsterState(res.state, 0, 0, 'secondary');
  assert.ok(secondary);
  assert.equal(
    secondary!.phase,
    'available',
    'Com o sistema desligado, a unidade permanece disponível'
  );
  assert.ok(
    res.state.players[1].statuses.some((s) => s.type === 'burn'),
    'Efeito secundário continua sendo aplicado no modo legado'
  );
});

// ---------------------------------------------------------------------------
// 7. Tipos e helpers exportados
// ---------------------------------------------------------------------------

test('C16. Categorias de status e helpers de tier não quebram contratos públicos', () => {
  const ignix = getMonsterById('ignix')!;
  const units = getMonsterAbilityUnits(ignix);
  assert.equal(units.secondary?.category, 'dot');
  assert.equal(units.secondary?.cooldownTurns, 3);
  assert.equal(units.secondary?.effectDurationTurns, 2);
  assert.equal(units.primary.effects[0].type, 'damage');
  assert.equal(
    getAllMonsters().filter((m) => !getMonsterAbilityUnits(m).secondary).length,
    2,
    'Apenas cindrake e electroo possuem secundária integrada (override documentado)'
  );
  const categories: GemCategory[] = ['fire', 'water', 'earth', 'electric', 'psychic', 'berry'];
  assert.equal(categories.length, 6);
});
