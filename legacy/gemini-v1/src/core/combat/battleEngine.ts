import {
  AbilityEffectDef,
  ActionWindow,
  ActiveStatus,
  BattleState,
  BoardCoord,
  BotAgentArchetype,
  CombatEventLog,
  DEFAULT_CLASSIC_RULES,
  EffectTrigger,
  ElementType,
  GameAction,
  GemCategory,
  GemTile,
  MatchRulesConfig,
  MonsterDefinition,
  MonsterDynamicCalculations,
  MonsterInstance,
  PlayerBattleState,
  ResolutionStep,
  StatusCategory,
  TileRemovalOrigin,
} from '../rules/types';
import {
  cloneBoard,
  findAllValidSwaps,
  findMatches,
  generateValidBoard,
  isValidSwap,
  removeTilesAndApplyGravity,
  shuffleBoardUntilPlayable,
} from '../board/boardEngine';
import { SeededRNG } from '../random/prng';
import { getMonsterById } from '../../content/monsters/catalog';
import {
  getAnomalyById,
  getBossById,
  getStageById,
} from '../../content/stages/stagesCatalog';
import {
  getMonsterAbilityUnits,
  syncMonsterAbilityStates,
} from '../abilities/abilityRegistry';
import {
  beginActivation,
  beginOwnerTurn,
  beginResolutionChain,
  canApplyResourceDenial,
  clampDenialDuration,
  closeEffect,
  consumePendingMoveReduction,
  createPlayerAbilityLedger,
  ensurePlayerAbilityLedger,
  evaluateActivation,
  findAbilityState,
  markBlocked,
  planMoveReduction,
  registerMoveReduction,
  registerPendingEffect,
  registerResourceDenial,
  reservePendingMoveReduction,
  rollbackNoOpActivation,
  tickOwnerTurnEnd,
  trackAppliedStatus,
} from '../abilities/lifecycleEngine';
import type {
  AbilityRuntimeState,
  AbilityUnitDefinition,
  LifecycleEvent,
} from '../abilities/lifecycleTypes';
import { CROWD_CONTROL_LIMITS } from '../abilities/lifecycleTypes';
import { secondaryDutyCycle } from '../abilities/uptimeMath';

const MAX_CASCADE_DEPTH = 25;
const MAX_ABILITY_QUEUE_STEPS = 40;
/** Versão do motor (sistema universal de cooldown pós-efeito da TTApps). */
export const ENGINE_VERSION = '3.0.0-cooldown';
/** Versão do conjunto de regras (documentada em IMPLEMENTATION_STATUS.md). */
export const RULESET_VERSION = 'ttapps-classic-cooldown-v1';

export interface CreateBattlePlayerInput {
  id: string;
  name: string;
  avatarId?: string;
  isBot?: boolean;
  botDifficulty?: 'easy' | 'normal' | 'hard' | 'expert';
  botArchetype?: BotAgentArchetype;
  teamId?: number;
  monsterIds: string[];
}

export function createActionWindow(
  matchId: string,
  playerId: string,
  turnNumber: number,
  stateVersion: number,
  turnTimeSeconds: number,
  nowMs: number
): ActionWindow {
  const durationMs = turnTimeSeconds > 0 ? turnTimeSeconds * 1000 : 0;
  return {
    matchId,
    playerId,
    turnNumber,
    actionWindowId: `aw_t${turnNumber}_v${stateVersion}_${playerId}`,
    stateVersion,
    durationMs,
    openedAt: nowMs,
    deadlineAt: durationMs > 0 ? nowMs + durationMs : Number.MAX_SAFE_INTEGER,
    phase: 'awaiting_action',
  };
}

export function syncPlayerMoveAttributes(state: BattleState): void {
  const activeId = state.turnOrder[state.activePlayerIndex];
  for (const p of state.players) {
    const baseCap = p.maxMovesPerTurn || state.rules.movesPerTurn;
    p.maxMoveCapacity = baseCap + (p.temporaryMoveCapacityBonus || 0);
    if (p.id === activeId) {
      p.availableMoves = state.movesRemaining;
      p.extraMovesFromMatchesThisTurn = state.extraMovesFromMatchesThisTurn;
      p.extraMovesFromAbilitiesThisTurn = state.extraMovesFromAbilitiesThisTurn;
    } else {
      p.availableMoves = 0;
    }
  }
}

export function createInitialBattleState(
  matchId: string,
  playersInput: CreateBattlePlayerInput[],
  rulesPartial?: Partial<MatchRulesConfig>,
  seedInput?: number,
  nowMs: number = Date.now()
): BattleState {
  const rules: MatchRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...rulesPartial,
  };

  const seed = seedInput ?? Math.floor(Math.random() * 2147483647) + 1;
  const rng = new SeededRNG(seed);

  const { board, nextTileCounter } = generateValidBoard(
    rules.boardRows,
    rules.boardCols,
    rng,
    1
  );

  // Calcular bônus inicial de frutas das anomalias
  let startingBerries = 0;
  for (const anomalyId of rules.anomalyIds) {
    const anom = getAnomalyById(anomalyId);
    if (anom?.modifier.startingBerriesBonus) {
      startingBerries += anom.modifier.startingBerriesBonus;
    }
  }

  const players: PlayerBattleState[] = playersInput.map((p, idx) => {
    const isSecondInDuel =
      idx === 1 &&
      (rules.mode === 'classic_duel' || rules.mode === 'vs_ai') &&
      playersInput.length === 2;
    const maxHp =
      rules.initialHp + (isSecondInDuel ? rules.secondPlayerHpBonus : 0);

    const monsters: MonsterInstance[] = p.monsterIds.map((mId, mIdx) => {
      const def = getMonsterById(mId);
      return {
        instanceId: `${p.id}_m_${mIdx}`,
        definitionId: mId,
        currentMana: 0,
        isEvolved: (def?.stage ?? 1) > 1,
        evolutionStage: def?.stage ?? 1,
        charges: 0,
        timesCast: 0,
        skinId: 'default',
        stance: 'support',
      };
    });

    const playerState: PlayerBattleState = {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId || `avatar_${(idx % 6) + 1}`,
      isBot: Boolean(p.isBot),
      botDifficulty: p.botDifficulty,
      teamId: p.teamId ?? idx,
      hp: maxHp,
      maxHp,
      shield: 0,
      berries: startingBerries,
      maxBerriesCap: rules.maxBerriesCap ?? 20,
      maxMovesPerTurn: rules.movesPerTurn,
      maxMoveCapacity: rules.movesPerTurn,
      availableMoves: idx === 0 ? rules.movesPerTurn : 0,
      consumedMovesThisTurn: 0,
      extraMovesFromMatchesThisTurn: 0,
      extraMovesFromAbilitiesThisTurn: 0,
      blockedMovesThisTurn: 0,
      temporaryMoveCapacityBonus: 0,
      totalActionsExecutedThisTurn: 0,
      monsters,
      statuses: [],
      isEliminated: false,
      isConnected: true,
      consecutiveTargetedCount: 0,
      consecutiveDefensiveCasts: 0,
      stats: {
        damageDealt: 0,
        rawDamageDealt: 0,
        effectiveHpDamageDealt: 0,
        shieldDamageDealt: 0,
        healingDone: 0,
        effectiveHealingDone: 0,
        overhealDone: 0,
        shieldsGranted: 0,
        shieldsConsumed: 0,
        shieldsDecayed: 0,
        netOffensivePressure: 0,
        manaCollected: 0,
        berriesCollected: startingBerries,
        abilitiesCast: 0,
        evolutionsPerformed: 0,
        boostsPerformed: 0,
        extraMovesEarned: 0,
        combosTriggered: 0,
      },
    };

    // Estado de ciclo de vida de cada habilidade não-primária (§11)
    playerState.abilityLedger = createPlayerAbilityLedger();
    for (const monster of playerState.monsters) {
      ensureMonsterAbilityStates(playerState, monster);
    }
    return playerState;
  });

  // Se modo cooperativo e não houver boss na lista, adicionar o Boss como jogador final da equipe inimiga
  if (
    rules.mode === 'coop_boss' &&
    !players.some((p) => p.id.startsWith('boss_'))
  ) {
    const bossDef = getBossById(rules.bossId || 'boss_pyrothar');
    players.forEach((p) => {
      p.teamId = 1;
    });
    const bossPlayer: PlayerBattleState = {
      id: bossDef.id,
      name: bossDef.name,
      avatarId: 'boss_crown',
      isBot: true,
      botDifficulty: 'hard',
      teamId: 2,
      hp: bossDef.maxHp,
      maxHp: bossDef.maxHp,
      shield: 10,
      berries: 0,
      maxBerriesCap: rules.maxBerriesCap ?? 20,
      maxMovesPerTurn: rules.movesPerTurn,
      maxMoveCapacity: rules.movesPerTurn,
      availableMoves: 0,
      consumedMovesThisTurn: 0,
      extraMovesFromMatchesThisTurn: 0,
      extraMovesFromAbilitiesThisTurn: 0,
      blockedMovesThisTurn: 0,
      temporaryMoveCapacityBonus: 0,
      totalActionsExecutedThisTurn: 0,
      monsters: bossDef.monsters.map((mId, mIdx) => ({
        instanceId: `${bossDef.id}_m_${mIdx}`,
        definitionId: mId,
        currentMana: 0,
        isEvolved: true,
        evolutionStage: 2,
        charges: 0,
        timesCast: 0,
        stance: 'support',
      })),
      statuses: [],
      isEliminated: false,
      isConnected: true,
      consecutiveTargetedCount: 0,
      consecutiveDefensiveCasts: 0,
      stats: {
        damageDealt: 0,
        rawDamageDealt: 0,
        effectiveHpDamageDealt: 0,
        shieldDamageDealt: 0,
        healingDone: 0,
        effectiveHealingDone: 0,
        overhealDone: 0,
        shieldsGranted: 0,
        shieldsConsumed: 0,
        shieldsDecayed: 0,
        netOffensivePressure: 0,
        manaCollected: 0,
        berriesCollected: 0,
        abilitiesCast: 0,
        evolutionsPerformed: 0,
        boostsPerformed: 0,
        extraMovesEarned: 0,
        combosTriggered: 0,
      },
    };
    bossPlayer.abilityLedger = createPlayerAbilityLedger();
    for (const monster of bossPlayer.monsters) {
      ensureMonsterAbilityStates(bossPlayer, monster);
    }
    players.push(bossPlayer);
  }

  // Configurar alvo padrão para cada jogador (primeiro inimigo vivo)
  for (const player of players) {
    const firstEnemy = players.find(
      (other) => other.id !== player.id && other.teamId !== player.teamId
    );
    if (firstEnemy) {
      player.selectedTargetId = firstEnemy.id;
    }
  }

  const turnOrder = players.map((p) => p.id);
  const nextTurnBonusMoves: Record<string, number> = {};
  for (const p of players) {
    nextTurnBonusMoves[p.id] = 0;
  }

  const firstPlayerId = players[0]?.id || 'p1';

  const initialState: BattleState = {
    matchId,
    seed,
    rngState: rng.getState(),
    version: 1,
    rules,
    board,
    tileCounter: nextTileCounter,
    players,
    turnOrder,
    activePlayerIndex: 0,
    turnNumber: 1,
    completedRounds: 0,
    arenaHealShieldEffectivenessPct: 100,
    isDraw: false,
    movesRemaining: rules.movesPerTurn,
    nextTurnBonusMoves,
    extraMovesFromMatchesThisTurn: 0,
    extraMovesFromAbilitiesThisTurn: 0,
    actionWindow: createActionWindow(
      matchId,
      firstPlayerId,
      1,
      1,
      rules.turnTimeSeconds,
      nowMs
    ),
    status: 'playing',
    winnerIds: [],
    turnStartedAt: nowMs,
    actionHistory: [],
    processedActionIds: [],
    combatLog: [
      {
        id: 'log_init',
        turn: 1,
        timestamp: nowMs,
        type: 'turn_change',
        actorId: firstPlayerId,
        actingPlayerId: firstPlayerId,
        movesBefore: 0,
        movesAfter: rules.movesPerTurn,
        message: `Partida iniciada em ${getStageById(rules.stageId).name}! Turno de ${players[0]?.name}.`,
      },
    ],
    bossPhase: rules.mode === 'coop_boss' ? 1 : undefined,
    bossNextAttackIntent:
      rules.mode === 'coop_boss'
        ? getBossById(rules.bossId || 'boss_pyrothar').phases[0]
            .specialDescription
        : undefined,
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
    resolutionTrace: [],
  };

  // O primeiro jogador entra no turno próprio #1 (§6 — unidade de cooldown).
  for (const player of initialState.players) {
    player.abilityLedger = ensurePlayerAbilityLedger(player.abilityLedger);
  }
  const firstPlayer = initialState.players[0];
  if (firstPlayer?.abilityLedger) {
    beginOwnerTurn(firstPlayer.abilityLedger);
  }
  return initialState;
}

/**
 * Calcula a eficácia percentual de curas e novos escudos conforme a Pressão Antistalling da Arena (§16):
 * - Rodadas 1 a 12: 100%
 * - A partir da Rodada 13: -10 pontos percentuais por rodada completa até o piso configurável de 20%.
 */
export function computeArenaHealShieldEffectivenessPct(
  completedRounds: number,
  rules: MatchRulesConfig = DEFAULT_CLASSIC_RULES
): number {
  const currentRound = completedRounds + 1;
  const startRound = rules.arenaFatigueStartRound ?? 13;
  const stepPct = rules.arenaFatigueStepPct ?? 10;
  const floorPct = rules.arenaFatigueFloorPct ?? 20;
  if (currentRound < startRound) {
    return 100;
  }
  const reduction = (currentRound - startRound + 1) * stepPct;
  return Math.max(floorPct, 100 - reduction);
}

export function cloneBattleState(state: BattleState): BattleState {
  return JSON.parse(JSON.stringify(state)) as BattleState;
}

// ---------------------------------------------------------------------------
// Integração com o sistema universal de cooldown (§4, §11, §28)
// ---------------------------------------------------------------------------

/** Localiza a definição de uma unidade a partir do `unitId` do jogador. */
function findUnitForPlayer(
  player: PlayerBattleState,
  unitId: string
): { unit: AbilityUnitDefinition; monster: MonsterInstance } | undefined {
  for (const monster of player.monsters) {
    const units = getMonsterAbilityUnits(monster.definitionId);
    const unit = units.units.find((u) => u.unitId === unitId);
    if (unit) return { unit, monster };
  }
  return undefined;
}

/**
 * Garante que o monstro tenha estados de runtime para todas as unidades
 * derivadas (inclusive após evolução ou registro dinâmico de monstros).
 */
function ensureMonsterAbilityStates(
  player: PlayerBattleState,
  monster: MonsterInstance,
  options?: { previousDefinitionId?: string }
): AbilityRuntimeState[] {
  const units = getMonsterAbilityUnits(monster.definitionId);
  monster.abilityStates = syncMonsterAbilityStates({
    states: monster.abilityStates,
    unitDef: units,
    ownerPlayerId: player.id,
    monsterInstanceId: monster.instanceId,
    monsterDefinitionId: monster.definitionId,
    previousDefinitionId: options?.previousDefinitionId,
  });
  return monster.abilityStates;
}

/** Contexto determinístico de ativação para o dono. */
function buildActivationContext(
  state: BattleState,
  owner: PlayerBattleState,
  ledgerOwner: PlayerBattleState = owner,
  kind: 'secondary' | 'passive' = 'secondary'
) {
  const ledger = ensurePlayerAbilityLedger(ledgerOwner.abilityLedger);
  const multiplier =
    kind === 'passive'
      ? state.rules.passiveCooldownMultiplier ?? 1
      : state.rules.secondaryCooldownMultiplier ?? 1;
  return {
    ownerTurnIndex: ledger.ownerTurnIndex,
    chainId: ledger.currentChainId,
    silenced: owner.statuses.some((s) => s.type === 'silence' && s.duration !== 0),
    ownerEliminated: owner.isEliminated,
    gameFinished: state.status !== 'playing',
    maxActivationsPerChain: state.rules.maxAbilityActivationsPerChain ?? 1,
    cooldownMultiplier:
      state.rules.cooldownSystemEnabled === false ? 1 : multiplier,
  };
}

/** Converte eventos de ciclo de vida em entradas auditáveis do log (§28). */
function logLifecycleEvents(
  state: BattleState,
  owner: PlayerBattleState,
  events: LifecycleEvent[],
  actionId?: string
): void {
  for (const ev of events) {
    const found = findUnitForPlayer(owner, ev.unitId);
    const unitName = found?.unit.name ?? ev.unitId;
    const monsterName = found ? getMonsterById(found.monster.definitionId)?.name ?? '' : '';
    const base = {
      actionId,
      actorId: owner.id,
      sourcePlayerId: owner.id,
      actingPlayerId: owner.id,
      sourceMonsterId: found?.monster.definitionId,
      monsterId: found?.monster.definitionId,
      abilityId: ev.abilityId,
      abilityUnitId: ev.unitId,
      activationId: ev.activationId,
    };
    switch (ev.kind) {
      case 'activated':
        pushLog(state, {
          ...base,
          type: 'ability_cast',
          effectRemaining: ev.duration,
          cooldownTotal: ev.cooldown,
          message: `${monsterName} ativou [${unitName}]${
            (ev.duration ?? 0) > 0
              ? ` — efeito por ${ev.duration} turno(s); recarga de ${ev.cooldown} turno(s) começa APÓS o encerramento`
              : ` — instantâneo; recarga de ${ev.cooldown} turno(s)`
          }.`,
        });
        break;
      case 'effect_ended':
        pushLog(state, {
          ...base,
          type: 'effect_ended',
          effectEndReason: String(ev.reason ?? 'expiration'),
          cooldownTotal: ev.cooldown,
          message: `[${unitName}] de ${monsterName} encerrou (${ev.reason ?? 'expiration'}) → recarga integral de ${ev.cooldown} turno(s).`,
        });
        break;
      case 'cooldown_started':
        pushLog(state, {
          ...base,
          type: 'cooldown_started',
          cooldownRemaining: ev.remaining,
          cooldownTotal: ev.cooldown,
          message: `Recarga iniciada: [${unitName}] de ${monsterName} — ${ev.remaining} turno(s) próprios completos.`,
        });
        break;
      case 'cooldown_ended':
        pushLog(state, {
          ...base,
          type: 'cooldown_ended',
          message: `[${unitName}] de ${monsterName} está disponível novamente.`,
        });
        break;
      case 'blocked':
        pushLog(state, {
          ...base,
          type: 'ability_blocked',
          cooldownRemaining: ev.remaining,
          message: `[${unitName}] de ${monsterName} impedida: ${ev.reason}.`,
        });
        break;
      default:
        break;
    }
  }
}

// ---------------------------------------------------------------------------
// Trajetória de resolução (animações determinísticas, §17/§28)
// ---------------------------------------------------------------------------

const TRACE_CHAR: Record<GemCategory, string> = {
  fire: 'f',
  water: 'w',
  earth: 't',
  electric: 'e',
  psychic: 'p',
  berry: 'b',
};

const TRACE_MAX_STEPS = 160;

/** Codifica o tabuleiro em 2 linhas compactas (categorias + decoração). */
export function encodeBoardForAnimation(board: GemTile[][]): string {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  let categories = '';
  let decor = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = board[r][c];
      categories += TRACE_CHAR[tile.category] ?? '?';
      if (tile.lockedTurns) decor += 'L';
      else if (tile.frozenTurns) decor += 'F';
      else if (tile.marker) decor += 'M';
      else decor += '0';
    }
  }
  return `${categories}|${decor}`;
}

/** Adiciona um passo à trajetória de resolução da ação corrente. */
function pushTrace(
  state: BattleState,
  step: Omit<ResolutionStep, 'index'>
): void {
  if (!state.resolutionTrace) state.resolutionTrace = [];
  if (state.resolutionTrace.length >= TRACE_MAX_STEPS) return;
  state.resolutionTrace.push({
    ...step,
    index: state.resolutionTrace.length,
  });
}

/** Encerra efeitos cujos status rastreados foram removidos (purificação etc.). */function closeEffectsForStatusIds(
  state: BattleState,
  removedStatusIds: string[],
  reason: 'purified' | 'consumed' | 'removed' | 'target_eliminated'
): void {
  if (removedStatusIds.length === 0) return;
  const removed = new Set(removedStatusIds);
  for (const player of state.players) {
    for (const monster of player.monsters) {
      const states = monster.abilityStates;
      if (!states) continue;
      for (const rt of states) {
        if (rt.phase !== 'effect_active') continue;
        const stillTracked = rt.trackedStatusIds.filter((id) => !removed.has(id));
        rt.trackedStatusIds = stillTracked;
        if (stillTracked.length === 0) {
          const units = getMonsterAbilityUnits(monster.definitionId);
          const unit = units.units.find((u) => u.unitId === rt.unitId);
          if (!unit) continue;
          const ledger = ensurePlayerAbilityLedger(player.abilityLedger);
          const events = closeEffect({
            unit,
            state: rt,
            ownerTurnIndex: ledger.ownerTurnIndex,
            reason,
          });
          logLifecycleEvents(state, player, events);
        }
      }
    }
  }
}

function pushLog(
  state: BattleState,
  entry: Omit<CombatEventLog, 'id' | 'turn' | 'timestamp'>,
  nowMs: number = Date.now()
): string {
  const lastId = state.combatLog[state.combatLog.length - 1]?.id || '';
  const lastSeqMatch = lastId.match(/_seq(\d+)$/);
  const nextSeq = lastSeqMatch
    ? parseInt(lastSeqMatch[1], 10) + 1
    : state.combatLog.length + 1;

  const id = `log_${state.version}_seq${nextSeq}`;
  state.combatLog.push({
    ...entry,
    id,
    turn: state.turnNumber,
    timestamp: nowMs,
  });
  if (state.combatLog.length > 180) {
    state.combatLog.shift();
  }
  return id;
}

export function getActivePlayer(state: BattleState): PlayerBattleState {
  const activeId = state.turnOrder[state.activePlayerIndex];
  return state.players.find((p) => p.id === activeId) || state.players[0];
}

export function getEffectiveEvolutionCost(state: BattleState): number {
  let cost = state.rules.evolutionBerriesCost;
  if (state.rules.stageEffectsEnabled) {
    const stage = getStageById(state.rules.stageId);
    if (stage.modifier.evolutionCostDelta) {
      cost += stage.modifier.evolutionCostDelta;
    }
  }
  for (const aId of state.rules.anomalyIds) {
    const anom = getAnomalyById(aId);
    if (anom?.modifier.evolutionBerriesDelta) {
      cost += anom.modifier.evolutionBerriesDelta;
    }
  }
  return Math.max(1, cost);
}

export function getEffectiveBoostCost(state: BattleState): number {
  let cost = state.rules.boostBerriesCost;
  if (state.rules.stageEffectsEnabled) {
    const stage = getStageById(state.rules.stageId);
    if (stage.modifier.boostCostDelta) {
      cost += stage.modifier.boostCostDelta;
    }
  }
  return Math.max(1, cost);
}

function getLivingEnemies(
  state: BattleState,
  actor: PlayerBattleState
): PlayerBattleState[] {
  return state.players.filter(
    (p) => !p.isEliminated && p.id !== actor.id && p.teamId !== actor.teamId
  );
}

function getLivingAllies(
  state: BattleState,
  actor: PlayerBattleState
): PlayerBattleState[] {
  return state.players.filter(
    (p) => !p.isEliminated && p.teamId === actor.teamId
  );
}

function resolveEnemyTarget(
  state: BattleState,
  actor: PlayerBattleState
): PlayerBattleState | undefined {
  const enemies = getLivingEnemies(state, actor);
  if (enemies.length === 0) return undefined;
  if (actor.selectedTargetId) {
    const found = enemies.find((e) => e.id === actor.selectedTargetId);
    if (found) return found;
  }
  actor.selectedTargetId = enemies[0].id;
  return enemies[0];
}

function getStatusCategory(type: ActiveStatus['type']): StatusCategory {
  switch (type) {
    case 'burn':
    case 'poison':
    case 'curse':
      return 'dot';
    case 'regen':
      return 'hot';
    case 'shield':
    case 'thorns':
    case 'damage_reduction':
    case 'damage_amp':
    case 'immunity':
    case 'evasion':
    case 'charge':
      return 'buff';
    case 'mana_block':
    case 'mana_drain':
    case 'anti_heal':
      return 'debuff';
    case 'sleep':
    case 'stun':
    case 'silence':
    case 'confusion':
      return 'cc';
    default:
      return 'special';
  }
}

function applyShieldToPlayer(
  state: BattleState,
  source: PlayerBattleState,
  target: PlayerBattleState,
  rawShield: number,
  actionId?: string
): number {
  if (target.isEliminated || rawShield <= 0) return 0;
  const arenaPct = state.arenaHealShieldEffectivenessPct ?? 100;
  const scaled =
    arenaPct < 100
      ? Math.max(0, Math.round((rawShield * arenaPct) / 100))
      : rawShield;
  if (scaled <= 0) return 0;

  const maxShieldCap = state.rules.maxShieldCap ?? 24;
  const beforeShield = target.shield;
  target.shield = Math.min(maxShieldCap, target.shield + scaled);
  const actualGranted = target.shield - beforeShield;
  source.stats.shieldsGranted =
    (source.stats.shieldsGranted || 0) + actualGranted;

  if (actualGranted > 0) {
    pushLog(state, {
      type: 'shield',
      actorId: source.id,
      actionId,
      sourcePlayerId: source.id,
      targetId: target.id,
      recipientPlayerId: target.id,
      amount: actualGranted,
      beforeValue: beforeShield,
      afterValue: target.shield,
      message: `${target.name} recebeu +${actualGranted} de Escudo (${beforeShield} → ${target.shield}/${maxShieldCap}).`,
    });
  }
  return actualGranted;
}

/**
 * Executa passivas dos monstros do jogador quando um gatilho correspondente ocorre.
 * Suporta gatilhos de mesma cor, cor do aliado ('ally_element'), cor do inimigo ('enemy_element')
 * ou qualquer outra cor ('non_self_element') (§9).
 */
function triggerPassiveEffects(
  state: BattleState,
  owner: PlayerBattleState,
  trigger: EffectTrigger,
  abilityQueue: { playerId: string; monsterIndex: number }[],
  contextElement?: GemCategory,
  actionId?: string
): void {
  if (owner.isEliminated || state.status !== 'playing') return;

  for (let mIdx = 0; mIdx < owner.monsters.length; mIdx++) {
    const monster = owner.monsters[mIdx];
    const def = getMonsterById(monster.definitionId);
    if (!def || !def.passive) continue;
    if (def.passive.trigger !== trigger) continue;

    if (def.passive.conditionElement && contextElement) {
      const cond = def.passive.conditionElement;
      if (cond === 'ally_element') {
        const otherIdx = mIdx === 0 ? 1 : 0;
        const otherMonster = owner.monsters[otherIdx];
        const otherDef = otherMonster
          ? getMonsterById(otherMonster.definitionId)
          : undefined;
        if (!otherDef || contextElement !== otherDef.element) {
          continue;
        }
      } else if (cond === 'enemy_element') {
        const enemyElements = new Set<ElementType>();
        for (const en of getLivingEnemies(state, owner)) {
          for (const em of en.monsters) {
            const emDef = getMonsterById(em.definitionId);
            if (emDef) enemyElements.add(emDef.element);
          }
        }
        if (
          contextElement === 'berry' ||
          !enemyElements.has(contextElement as ElementType)
        ) {
          continue;
        }
      } else if (cond === 'non_self_element') {
        if (contextElement === 'berry' || contextElement === def.element) {
          continue;
        }
      } else if (cond !== contextElement) {
        continue;
      }
    }

    // ---------------------------------------------------------------------
    // Sistema universal de cooldown (§2, §4, §13): a passiva só executa se
    // estiver DISPONÍVEL. Cumprir o gatilho não basta.
    // ---------------------------------------------------------------------
    const passiveUnits = getMonsterAbilityUnits(def);
    const passiveUnit = passiveUnits.passive;
    if (!passiveUnit) continue;
    const runtimeStates = ensureMonsterAbilityStates(owner, monster);
    const passiveRuntime = findAbilityState(runtimeStates, passiveUnit.unitId);
    if (!passiveRuntime) continue;
    const ownerLedger = ensurePlayerAbilityLedger(owner.abilityLedger);

    const cooldownEnabled = state.rules.cooldownSystemEnabled !== false;
    if (cooldownEnabled) {
      const actx = buildActivationContext(state, owner, owner, 'passive');
      const check = evaluateActivation({
        unit: passiveUnit,
        state: passiveRuntime,
        ledger: ownerLedger,
        ctx: actx,
      });
      if (!check.allowed) {
        markBlocked(passiveRuntime, check.reason ?? 'condition_not_met');
        // §28: bloqueios rotineiros de passivas NÃO poluem o histórico de
        // combate. Ficam registrados apenas no estado da habilidade
        // (`blockedActivations`/`lastBlockReason`) para o modo detalhado.
        continue;
      }
      const activationEvents = beginActivation({
        unit: passiveUnit,
        state: passiveRuntime,
        ledger: ownerLedger,
        ctx: actx,
      });
      logLifecycleEvents(state, owner, activationEvents, actionId);
    }

    let triggeredAny = false;
    const appliedStatusIds: string[] = [];
    const primaryEnemy = resolveEnemyTarget(state, owner);

    for (const effect of def.passive.effects) {
      switch (effect.type) {
        case 'add_mana': {
          const amt = effect.amount ?? 1;
          if (effect.target === 'other_monster') {
            const otherIdx = mIdx === 0 ? 1 : 0;
            const other = owner.monsters[otherIdx];
            if (other) {
              const otherDef = getMonsterById(other.definitionId);
              const beforeMana = other.currentMana;
              addManaToMonster(state, owner, other, amt, abilityQueue);
              if (otherDef) {
                pushLog(state, {
                  type: 'mana_gain',
                  actorId: owner.id,
                  actionId,
                  sourcePlayerId: owner.id,
                  actingPlayerId: owner.id,
                  recipientPlayerId: owner.id,
                  sourceMonsterId: def.id,
                  recipientMonsterId: otherDef.id,
                  monsterId: otherDef.id,
                  element: otherDef.element,
                  amount: amt,
                  resourceType: 'mana',
                  reason: 'passive',
                  beforeValue: beforeMana,
                  afterValue: other.currentMana,
                  message: `Passiva de ${def.name} concedeu +${amt} Mana a ${otherDef.name} (${beforeMana} → ${other.currentMana}/${otherDef.manaCost}).`,
                });
              }
              triggeredAny = true;
            }
          } else {
            const beforeMana = monster.currentMana;
            addManaToMonster(state, owner, monster, amt, abilityQueue);
            pushLog(state, {
              type: 'mana_gain',
              actorId: owner.id,
              actionId,
              sourcePlayerId: owner.id,
              actingPlayerId: owner.id,
              recipientPlayerId: owner.id,
              sourceMonsterId: def.id,
              recipientMonsterId: def.id,
              monsterId: def.id,
              element: def.element,
              amount: amt,
              resourceType: 'mana',
              reason: 'passive',
              beforeValue: beforeMana,
              afterValue: monster.currentMana,
              message: `Passiva de ${def.name} gerou +${amt} Mana (${beforeMana} → ${monster.currentMana}/${def.manaCost}).`,
            });
            triggeredAny = true;
          }
          break;
        }
        case 'add_berries': {
          const amt = effect.amount ?? 1;
          const cap = owner.maxBerriesCap ?? state.rules.maxBerriesCap ?? 20;
          const beforeB = owner.berries;
          owner.berries = Math.min(cap, owner.berries + amt);
          const gained = owner.berries - beforeB;
          owner.stats.berriesCollected += gained;
          pushLog(state, {
            type: 'berry_gain',
            actorId: owner.id,
            actionId,
            sourcePlayerId: owner.id,
            actingPlayerId: owner.id,
            recipientPlayerId: owner.id,
            sourceMonsterId: def.id,
            element: 'berry',
            amount: gained,
            resourceType: 'berries',
            reason: 'passive',
            beforeValue: beforeB,
            afterValue: owner.berries,
            message: `Passiva de ${def.name} gerou +${gained} Fruta(s) (${beforeB} → ${owner.berries}).`,
          });
          triggeredAny = true;
          break;
        }
        case 'add_shield': {
          const amt = effect.amount ?? 2;
          const granted = applyShieldToPlayer(
            state,
            owner,
            owner,
            amt,
            actionId
          );
          if (granted > 0) {
            triggeredAny = true;
          }
          break;
        }
        case 'heal': {
          const amt = effect.amount ?? 2;
          const healed = applyHealToPlayer(state, owner, owner, amt);
          if (healed > 0) {
            triggeredAny = true;
          }
          break;
        }
        case 'add_charge': {
          const amt = effect.amount ?? 1;
          if (monster.charges < def.maxCharges) {
            monster.charges = Math.min(def.maxCharges, monster.charges + amt);
            triggeredAny = true;
          }
          break;
        }
        case 'damage': {
          if (primaryEnemy && !primaryEnemy.isEliminated) {
            applyDamageToPlayer(
              state,
              owner,
              primaryEnemy,
              effect.amount ?? 2,
              def.element,
              false,
              false
            );
            triggeredAny = true;
          }
          break;
        }
        case 'apply_status': {
          const target = effect.target === 'self' ? owner : primaryEnemy;
          if (target && !target.isEliminated) {
            const appliedId = applyStatusToPlayer(
              state,
              owner,
              target,
              effect,
              def.id,
              passiveRuntime.activationId
            );
            if (appliedId) {
              appliedStatusIds.push(appliedId);
              triggeredAny = true;
            }
          }
          break;
        }
        case 'increase_move_capacity': {
          const amt = effect.amount ?? 1;
          owner.maxMovesPerTurn = Math.min(
            4,
            (owner.maxMovesPerTurn || state.rules.movesPerTurn) + amt
          );
          owner.maxMoveCapacity = owner.maxMovesPerTurn;
          triggeredAny = true;
          break;
        }
      }
    }

    if (triggeredAny) {
      if (cooldownEnabled) {
        if (passiveUnit.effectDurationTurns > 0) {
          // §4 Estado 3: o efeito fica rastreado enquanto estiver vigente.
          trackAppliedStatus(passiveRuntime, appliedStatusIds);
          if (
            appliedStatusIds.length === 0 &&
            passiveRuntime.pendingEffectIds.length === 0
          ) {
            const closingEvents = closeEffect({
              unit: passiveUnit,
              state: passiveRuntime,
              ownerTurnIndex: ownerLedger.ownerTurnIndex,
              reason: 'condition_met',
            });
            logLifecycleEvents(state, owner, closingEvents, actionId);
          }
        }
        owner.stats.passiveTriggers = (owner.stats.passiveTriggers || 0) + 1;
      }
      pushLog(state, {
        type: 'passive_triggered',
        actorId: owner.id,
        actionId,
        sourcePlayerId: owner.id,
        actingPlayerId: owner.id,
        monsterId: def.id,
        element: def.element,
        abilityUnitId: passiveUnit.unitId,
        abilityId: passiveUnit.abilityId,
        activationId: passiveRuntime.activationId,
        cooldownTotal: passiveUnit.cooldownTurns,
        effectRemaining: passiveRuntime.effectRemainingTurns,
        message: `Passiva de ${def.name} [${def.passive.name}]: ${def.passive.description} (recarga ${passiveUnit.cooldownTurns}t${
          passiveUnit.effectDurationTurns > 0
            ? ` após ${passiveUnit.effectDurationTurns}t de efeito`
            : ''
        }).`,
      });
    } else if (cooldownEnabled) {
      // Nenhum efeito aplicável: devolve a disponibilidade (não cobra recarga).
      rollbackNoOpActivation(passiveRuntime, passiveUnit, ownerLedger);
    }
  }
}

function applyDamageToPlayer(
  state: BattleState,
  attacker: PlayerBattleState,
  target: PlayerBattleState,
  rawDamage: number,
  sourceElement?: ElementType,
  isAoE = false,
  allowReflection = true,
  abilityQueue?: { playerId: string; monsterIndex: number }[]
): number {
  if (target.isEliminated || rawDamage <= 0) return 0;

  // Verificar imunidade
  if (target.statuses.some((s) => s.type === 'immunity' && s.duration !== 0)) {
    pushLog(state, {
      type: 'shield',
      actorId: attacker.id,
      targetId: target.id,
      amount: 0,
      message: `${target.name} está imune a dano!`,
    });
    return 0;
  }

  // Verificar evasão (evita o próximo ataque direto)
  const evasionIdx = target.statuses.findIndex(
    (s) => s.type === 'evasion' && s.duration !== 0 && s.stacks > 0
  );
  if (evasionIdx >= 0) {
    const ev = target.statuses[evasionIdx];
    ev.stacks -= 1;
    if (ev.stacks <= 0) {
      target.statuses.splice(evasionIdx, 1);
    }
    pushLog(state, {
      type: 'shield',
      actorId: attacker.id,
      targetId: target.id,
      amount: 0,
      message: `${target.name} esquivou do ataque com [EVASÃO]!`,
    });
    return 0;
  }

  let dmg = rawDamage;

  // Pool aditivo com retornos decrescentes para evitar crescimento multiplicativo explosivo (§6)
  let additiveBonusRatio = 0;

  // Amplificação de dano no atacante (damage_amp)
  const dmgAmp = attacker.statuses.find((s) => s.type === 'damage_amp');
  if (dmgAmp) {
    const pct = Math.min(100, Math.max(0, dmgAmp.value));
    additiveBonusRatio += pct / 100;
  }

  // Modificador de cenário por elemento
  if (state.rules.stageEffectsEnabled && sourceElement) {
    const stage = getStageById(state.rules.stageId);
    const mult = stage.modifier.damageMultiplierByElement?.[sourceElement];
    if (mult) {
      additiveBonusRatio += mult - 1;
    }
  }

  // Modificador de anomalia de combo (com teto suave)
  for (const aId of state.rules.anomalyIds) {
    const anom = getAnomalyById(aId);
    if (anom?.modifier.comboDamageBonus && attacker.stats.combosTriggered > 0) {
      const bonus = Math.min(0.3, attacker.stats.combosTriggered * 0.04);
      additiveBonusRatio += bonus;
    }
  }

  // Status: Maldição no alvo (+20% dano recebido adicionado ao pool aditivo)
  const curse = target.statuses.find((s) => s.type === 'curse');
  if (curse) {
    additiveBonusRatio += 0.2;
  }

  if (additiveBonusRatio !== 0) {
    // Retornos decrescentes acima de +25% de bônus acumulado (§6)
    const effectiveBonus =
      additiveBonusRatio <= 0.25
        ? additiveBonusRatio
        : 0.25 +
          (additiveBonusRatio - 0.25) /
            (1 + 0.65 * (additiveBonusRatio - 0.25));
    dmg = Math.max(1, Math.round(dmg * (1 + effectiveBonus)));
  }

  // Multiplicador de ataque em área (mais de 2 jogadores)
  if (isAoE && state.players.length > 2) {
    dmg = Math.max(1, Math.round(dmg * state.rules.aoeDamageMultiplier));
  }

  // Proteção anti-foco consecutivo (somente em partidas com > 2 jogadores e quando ativada)
  if (
    state.players.length > 2 &&
    state.rules.antiFocusProtectionEnabled &&
    state.rules.mode !== 'classic_duel'
  ) {
    if (target.lastAttackerId && target.lastAttackerId !== attacker.id) {
      target.consecutiveTargetedCount += 1;
    } else {
      target.consecutiveTargetedCount = 1;
    }
    target.lastAttackerId = attacker.id;

    if (target.consecutiveTargetedCount >= 2) {
      const reductionFactor = Math.min(
        0.4,
        (target.consecutiveTargetedCount - 1) * 0.2
      );
      dmg = Math.max(1, Math.round(dmg * (1 - reductionFactor)));
    }
  }

  // Status: Redução de dano no alvo
  const dmgRed = target.statuses.find((s) => s.type === 'damage_reduction');
  if (dmgRed) {
    const pct = Math.min(75, Math.max(0, dmgRed.value));
    dmg = Math.max(1, Math.round(dmg * (1 - pct / 100)));
    if (dmgRed.durationUnit === 'attacks_received' && dmgRed.duration > 0) {
      dmgRed.duration -= 1;
      if (dmgRed.duration === 0) {
        target.statuses = target.statuses.filter((s) => s.id !== dmgRed.id);
      }
    }
  }

  // Absorção por Escudo (§12 & §14: separar dano absorvido por escudo de dano efetivo à vida)
  let remainingDmg = dmg;
  let absorbedByShield = 0;
  const beforeHp = target.hp;
  if (target.shield > 0) {
    absorbedByShield = Math.min(target.shield, remainingDmg);
    target.shield -= absorbedByShield;
    remainingDmg -= absorbedByShield;
    target.stats.shieldsConsumed =
      (target.stats.shieldsConsumed || 0) + absorbedByShield;
    attacker.stats.shieldDamageDealt =
      (attacker.stats.shieldDamageDealt || 0) + absorbedByShield;
  }

  const actualHpLost = Math.min(target.hp, remainingDmg);
  target.hp = Math.max(0, target.hp - actualHpLost);

  attacker.stats.rawDamageDealt = (attacker.stats.rawDamageDealt || 0) + dmg;
  attacker.stats.effectiveHpDamageDealt =
    (attacker.stats.effectiveHpDamageDealt || 0) + actualHpLost;
  // damageDealt registra o dano real que reduziu PV (evitando inflar estatísticas em stalling contra escudos)
  attacker.stats.damageDealt += actualHpLost;
  attacker.stats.netOffensivePressure =
    (attacker.stats.effectiveHpDamageDealt || 0) -
    (attacker.stats.effectiveHealingDone || 0);

  pushLog(state, {
    type: 'damage',
    actorId: attacker.id,
    sourcePlayerId: attacker.id,
    targetId: target.id,
    recipientPlayerId: target.id,
    amount: actualHpLost,
    beforeValue: beforeHp,
    afterValue: target.hp,
    element: sourceElement,
    message: `${attacker.name} causou ${dmg} de dano a ${target.name} (${
      absorbedByShield > 0 ? `${absorbedByShield} absorvido por Escudo, ` : ''
    }PV: ${beforeHp} → ${target.hp}${
      target.shield > 0 ? `, Escudo: ${target.shield}` : ''
    }).`,
  });

  pushTrace(state, {
    kind: 'impact',
    actorId: attacker.id,
    targetId: target.id,
    amount: dmg,
    element: sourceElement,
    label: `-${actualHpLost} PV`,
    durationMs: 240,
  });

  // Passivas de dano recebido (damage_taken)
  if (allowReflection && actualHpLost > 0 && abilityQueue) {
    triggerPassiveEffects(state, target, 'damage_taken', abilityQueue);
  }

  // Reflexão / Espinhos
  if (allowReflection && !attacker.isEliminated && attacker.id !== target.id) {
    const thorns = target.statuses.find((s) => s.type === 'thorns');
    if (thorns && thorns.value > 0) {
      const reflected = thorns.value * Math.max(1, thorns.stacks);
      applyDamageToPlayer(
        state,
        target,
        attacker,
        reflected,
        undefined,
        false,
        false
      );
    }
  }

  // Verificar eliminação
  checkEliminationsAndVictory(state);

  return actualHpLost + absorbedByShield;
}

function applyHealToPlayer(
  state: BattleState,
  healer: PlayerBattleState,
  target: PlayerBattleState,
  rawHeal: number
): number {
  if (target.isEliminated || rawHeal <= 0) return 0;

  let amount = rawHeal;
  if (state.rules.stageEffectsEnabled) {
    const stage = getStageById(state.rules.stageId);
    if (stage.modifier.healingMultiplier) {
      amount = Math.round(amount * stage.modifier.healingMultiplier);
    }
  }

  // Redução de cura por status Ferida / Anti-Heal (-35% cura recebida, §15)
  const antiHeal = target.statuses.find(
    (s) => s.type === 'anti_heal' && s.duration !== 0
  );
  if (antiHeal) {
    const reductionPct = Math.min(70, Math.max(20, antiHeal.value || 35));
    amount = Math.max(0, Math.round(amount * (1 - reductionPct / 100)));
  }

  // Escalonamento progressivo de Pressão Antistalling da Arena (§16)
  const arenaPct = state.arenaHealShieldEffectivenessPct ?? 100;
  if (arenaPct < 100) {
    amount = Math.max(0, Math.round((amount * arenaPct) / 100));
  }

  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const actual = target.hp - before;
  const overheal = Math.max(0, amount - actual);

  healer.stats.healingDone += actual;
  healer.stats.effectiveHealingDone =
    (healer.stats.effectiveHealingDone || 0) + actual;
  healer.stats.overhealDone = (healer.stats.overhealDone || 0) + overheal;
  healer.stats.netOffensivePressure =
    (healer.stats.effectiveHpDamageDealt || 0) -
    (healer.stats.effectiveHealingDone || 0);

  pushLog(state, {
    type: 'heal',
    actorId: healer.id,
    sourcePlayerId: healer.id,
    targetId: target.id,
    recipientPlayerId: target.id,
    amount: actual,
    beforeValue: before,
    afterValue: target.hp,
    message: `${target.name} recuperou ${actual} PV (${before} → ${target.hp}/${target.maxHp}${
      overheal > 0 ? `, sobrecura: ${overheal}` : ''
    }).`,
  });

  if (actual > 0) {
    pushTrace(state, {
      kind: 'impact',
      actorId: healer.id,
      targetId: target.id,
      amount: actual,
      label: `+${actual} PV`,
      durationMs: 220,
    });
  }

  return actual;
}

function applyStatusToPlayer(
  state: BattleState,
  source: PlayerBattleState,
  target: PlayerBattleState,
  effect: AbilityEffectDef,
  monsterId?: string,
  activationId?: string
): string | null {
  if (!effect.status || target.isEliminated) return null;
  const statusType = effect.status;

  // §17: bloqueio de mana e silenciamento têm duração limitada e janelas de
  // proteção compartilhadas entre TODAS as fontes de negação.
  let requestedDuration = effect.duration ?? 2;
  if (statusType === 'mana_block' || statusType === 'silence') {
    requestedDuration = clampDenialDuration(statusType, requestedDuration);
    const targetLedger = ensurePlayerAbilityLedger(target.abilityLedger);
    const denial = canApplyResourceDenial({
      ledger: targetLedger,
      ownerTurnIndex: targetLedger.ownerTurnIndex,
      status: statusType,
    });
    if (!denial.allowed) {
      target.stats.ccPrevented = (target.stats.ccPrevented || 0) + 1;
      pushLog(state, {
        type: 'cc_protected',
        actorId: source.id,
        sourcePlayerId: source.id,
        targetId: target.id,
        recipientPlayerId: target.id,
        monsterId,
        message: `Proteção anti-CC de ${target.name} impediu [${statusType.toUpperCase()}]: ${denial.reason}`,
      });
      return null;
    }
  }
  if (statusType === 'sleep' || statusType === 'stun') {
    requestedDuration = Math.max(1, Math.min(1, requestedDuration));
  }

  const maxStacks = effect.maxStacks ?? 3;
  const stackPolicy = effect.stackPolicy ?? 'stack_up_to_cap';
  const existing = target.statuses.find((s) => s.type === statusType);

  if (existing) {
    if (stackPolicy === 'ignore_if_present') {
      return null;
    } else if (stackPolicy === 'replace') {
      existing.duration = requestedDuration;
      existing.value = effect.value ?? 3;
      existing.stacks = 1;
    } else if (stackPolicy === 'extend_duration') {
      // §19: a mesma habilidade nunca renova a própria duração (ela está
      // indisponível enquanto o efeito vigora). Só fontes distintas prolongam,
      // e sempre respeitando o teto de duração.
      existing.duration = Math.min(
        Math.max(requestedDuration, existing.duration),
        requestedDuration + 2
      );
    } else {
      existing.stacks = Math.min(maxStacks, existing.stacks + 1);
      existing.duration = Math.min(
        Math.max(existing.duration, requestedDuration),
        requestedDuration + 2
      );
      existing.value = Math.max(existing.value, effect.value ?? 3);
    }
    existing.sourcePlayerId = source.id;
    existing.sourceMonsterId = monsterId;
    pushLog(state, {
      type: 'status_applied',
      actorId: source.id,
      sourcePlayerId: source.id,
      targetId: target.id,
      recipientPlayerId: target.id,
      monsterId,
      sourceMonsterId: monsterId,
      message: `${target.name} teve [${statusType.toUpperCase()}] reforçado (${existing.stacks}/${maxStacks} acúmulos, ${existing.duration} turno(s)).`,
    });
    return existing.id;
  }

  const occurrence = target.statuses.filter((s) => s.type === statusType).length;
  const newStatus: ActiveStatus = {
    id: `st_${target.id}_${statusType}_${activationId ?? 'na'}_${occurrence}`,
    type: statusType,
    category: getStatusCategory(statusType),
    duration: requestedDuration,
    durationUnit: effect.durationUnit ?? 'owner_turns',
    stackPolicy,
    dispellable: effect.dispellable ?? true,
    value: effect.value ?? 3,
    stacks: 1,
    maxStacks,
    sourcePlayerId: source.id,
    sourceMonsterId: monsterId,
  };
  target.statuses.push(newStatus);

  const targetLedger = ensurePlayerAbilityLedger(target.abilityLedger);
  if (statusType === 'mana_block' || statusType === 'silence') {
    registerResourceDenial(
      targetLedger,
      targetLedger.ownerTurnIndex,
      statusType
    );
  }

  pushLog(state, {
    type: 'status_applied',
    actorId: source.id,
    sourcePlayerId: source.id,
    targetId: target.id,
    recipientPlayerId: target.id,
    monsterId,
    sourceMonsterId: monsterId,
    effectRemaining: requestedDuration,
    message: `${target.name} recebeu o efeito [${statusType.toUpperCase()}] por ${requestedDuration} ${
      effect.durationUnit === 'valid_moves' ? 'jogada(s)' : 'turno(s)'
    }.`,
  });
  return newStatus.id;
}

function addManaToMonster(
  state: BattleState,
  player: PlayerBattleState,
  monster: MonsterInstance,
  amount: number,
  abilityQueue: { playerId: string; monsterIndex: number }[]
): void {
  if (amount <= 0 || player.isEliminated) return;
  const def = getMonsterById(monster.definitionId);
  if (!def) return;

  monster.currentMana += amount;
  player.stats.manaCollected += amount;

  const isSilenced = player.statuses.some(
    (s) => s.type === 'silence' && s.duration !== 0
  );
  if (isSilenced) {
    // Se silenciado, retém mana no teto do custo sem disparar a habilidade até o silêncio expirar
    monster.currentMana = Math.min(monster.currentMana, def.manaCost);
    return;
  }

  const monsterIndex = player.monsters.indexOf(monster);
  while (
    monster.currentMana >= def.manaCost &&
    abilityQueue.length < MAX_ABILITY_QUEUE_STEPS
  ) {
    if (state.rules.manaOverflowPolicy === 'carry_over') {
      monster.currentMana -= def.manaCost;
    } else {
      monster.currentMana = 0;
    }
    abilityQueue.push({ playerId: player.id, monsterIndex });
  }
}

/**
 * Distribui gemas coletadas (mana e frutas) ESTRITAMENTE para o jogador ativo (`player`),
 * registra eventos auditáveis no combatLog com `actingPlayerId`, `recipientPlayerId`, `beforeValue` e `afterValue`,
 * aciona passivas de coleta e enfileira habilidades se mana encher.
 * NUNCA concede mana a monstros do adversário.
 */
function distributeCollectedGems(
  state: BattleState,
  player: PlayerBattleState,
  collected: Record<GemCategory, number>,
  abilityQueue: { playerId: string; monsterIndex: number }[],
  origin: TileRemovalOrigin = 'natural_match',
  actionId?: string,
  cascadeIndex = 1,
  parentEventId?: string
): void {
  const fromMatchBonus =
    origin === 'natural_match' || origin === 'cascade_match';
  const stage = getStageById(state.rules.stageId);
  let anomalyManaBonus = 0;
  for (const aId of state.rules.anomalyIds) {
    const anom = getAnomalyById(aId);
    if (anom?.modifier.manaPerGemBonus) {
      anomalyManaBonus += anom.modifier.manaPerGemBonus;
    }
  }

  // 1. Frutas (berry) — vão exclusivamente para a reserva do jogador ativo
  if (collected.berry > 0) {
    const cap = player.maxBerriesCap ?? state.rules.maxBerriesCap ?? 20;
    const beforeBerries = player.berries;
    player.berries = Math.min(cap, player.berries + collected.berry);
    const gainedBerries = player.berries - beforeBerries;
    player.stats.berriesCollected += gainedBerries;

    pushLog(state, {
      type: 'berry_gain',
      actorId: player.id,
      actionId,
      sourcePlayerId: player.id,
      actingPlayerId: player.id,
      recipientPlayerId: player.id,
      element: 'berry',
      tileCount: collected.berry,
      amount: gainedBerries,
      resourceType: 'berries',
      reason: origin,
      cascadeIndex,
      parentEventId,
      beforeValue: beforeBerries,
      afterValue: player.berries,
      message: `${player.name} coletou +${gainedBerries} Fruta(s) (${beforeBerries} → ${player.berries}).`,
    });

    if (fromMatchBonus) {
      triggerPassiveEffects(
        state,
        player,
        'on_berry_collect',
        abilityQueue,
        'berry',
        actionId
      );
    }
  }

  // Verificar se o jogador ativo está sob bloqueio de mana (mana_block)
  const hasManaBlock = player.statuses.some(
    (s) => s.type === 'mana_block' && s.duration !== 0
  );
  const manaDrainStatus = player.statuses.find(
    (s) => s.type === 'mana_drain' && s.duration !== 0
  );

  // 2. Mana por elemento — verificando cada um dos 5 elementos
  const elements: ElementType[] = [
    'fire',
    'water',
    'earth',
    'electric',
    'psychic',
  ];

  for (const el of elements) {
    const rawGems = collected[el] || 0;
    if (rawGems <= 0) continue;

    // Filtrar APENAS os monstros que pertencem ao jogador ativo (`player.monsters`)
    const alliedMatchingMonsters = player.monsters.filter((m) => {
      const def = getMonsterById(m.definitionId);
      return def?.element === el;
    });

    if (alliedMatchingMonsters.length === 0) {
      // Nenhum monstro deste elemento na equipe do jogador ativo -> 0 mana gerada, NUNCA vai para o oponente
      pushLog(state, {
        type: 'no_mana_match',
        actorId: player.id,
        actionId,
        sourcePlayerId: player.id,
        actingPlayerId: player.id,
        recipientPlayerId: player.id,
        element: el,
        tileCount: rawGems,
        amount: 0,
        resourceType: 'mana',
        reason: origin,
        cascadeIndex,
        parentEventId,
        beforeValue: 0,
        afterValue: 0,
        message: `Combinação de ${rawGems} peça(s) [${el.toUpperCase()}]: nenhum aliado deste elemento na equipe de ${player.name} (0 mana).`,
      });
      continue;
    }

    if (hasManaBlock) {
      pushLog(state, {
        type: 'no_mana_match',
        actorId: player.id,
        actionId,
        sourcePlayerId: player.id,
        actingPlayerId: player.id,
        recipientPlayerId: player.id,
        element: el,
        tileCount: rawGems,
        amount: 0,
        resourceType: 'mana',
        reason: origin,
        cascadeIndex,
        parentEventId,
        beforeValue: 0,
        afterValue: 0,
        message: `[BLOQUEIO DE MANA] impediu que ${player.name} recebesse mana de ${rawGems} peça(s) [${el.toUpperCase()}].`,
      });
      continue;
    }

    for (const monster of alliedMatchingMonsters) {
      const def = getMonsterById(monster.definitionId);
      if (!def) continue;

      let totalMana = rawGems;
      if (fromMatchBonus) {
        totalMana += anomalyManaBonus;
        if (
          state.rules.stageEffectsEnabled &&
          stage.modifier.bonusManaElement === def.element &&
          stage.modifier.bonusManaAmount
        ) {
          totalMana += stage.modifier.bonusManaAmount;
        }
      }

      if (manaDrainStatus && manaDrainStatus.value > 0) {
        totalMana = Math.max(0, totalMana - manaDrainStatus.value);
      }

      const beforeMana = monster.currentMana;
      addManaToMonster(state, player, monster, totalMana, abilityQueue);

      pushLog(state, {
        type: 'mana_gain',
        actorId: player.id,
        actionId,
        sourcePlayerId: player.id,
        actingPlayerId: player.id,
        recipientPlayerId: player.id,
        sourceMonsterId: def.id,
        recipientMonsterId: def.id,
        monsterId: def.id,
        element: def.element,
        tileCount: rawGems,
        amount: totalMana,
        resourceType: 'mana',
        reason: origin,
        cascadeIndex,
        parentEventId,
        beforeValue: beforeMana,
        afterValue: monster.currentMana,
        message: `${def.name} (${player.name}) recebeu +${totalMana} Mana [${def.element.toUpperCase()}] (${beforeMana} → ${monster.currentMana}/${def.manaCost}).`,
      });
    }
  }

  // 3. Acionar passivas baseadas em combinação elemental (on_match) APENAS para o jogador ativo
  if (fromMatchBonus) {
    const allCats: GemCategory[] = [
      'fire',
      'water',
      'earth',
      'electric',
      'psychic',
      'berry',
    ];
    for (const cat of allCats) {
      if ((collected[cat] || 0) > 0) {
        triggerPassiveEffects(
          state,
          player,
          'on_match',
          abilityQueue,
          cat,
          actionId
        );
      }
    }
  }
}

/**
 * Resolve todas as cascatas existentes no tabuleiro atual e alimenta mana/frutas do jogador ativo.
 * Implementa as regras separadas do Modo Normal vs. Modo Match Bonus (Seção 6).
 */
function resolveBoardCascades(
  state: BattleState,
  activePlayer: PlayerBattleState,
  rng: SeededRNG,
  abilityQueue: { playerId: string; monsterIndex: number }[],
  isPlayerSwapInitiated: boolean,
  actionId?: string,
  parentEventId?: string
): void {
  let depth = 0;

  while (depth < MAX_CASCADE_DEPTH) {
    const matches = findMatches(state.board);
    if (matches.length === 0) break;

    depth++;
    const currentOrigin: TileRemovalOrigin =
      isPlayerSwapInitiated && depth === 1 ? 'natural_match' : 'cascade_match';

    const cols = state.board[0]?.length ?? 0;
    for (const m of matches) {
      pushTrace(state, {
        kind: 'match',
        cascadeIndex: depth,
        cells: m.tiles.map((t) => t.row * cols + t.col),
        length: m.length,
        shape: m.shape,
        category: m.category,
        label: `Combinação de ${m.length} (${m.shape.toUpperCase()})`,
        durationMs: 220 + Math.min(6, m.length) * 45,
      });
    }

    if (depth > 1) {
      activePlayer.stats.combosTriggered += 1;
      pushTrace(state, {
        kind: 'cascade',
        cascadeIndex: depth,
        label: `Cascata ×${depth - 1}`,
        durationMs: 340,
      });
      pushLog(state, {
        type: 'cascade',
        actorId: activePlayer.id,
        actionId,
        sourcePlayerId: activePlayer.id,
        actingPlayerId: activePlayer.id,
        cascadeIndex: depth,
        parentEventId,
        message: `Cascata #${depth - 1} ativada!`,
      });
      triggerPassiveEffects(
        state,
        activePlayer,
        'on_combo_cascade',
        abilityQueue,
        undefined,
        actionId
      );
    }

    // Verificar jogada extra e Match Bonus (Seções 6.1 e 6.2)
    if (isPlayerSwapInitiated) {
      for (const m of matches) {
        if (m.grantsExtraMove) {
          const canGrantMore = state.rules.comboBonusEnabled
            ? state.extraMovesFromMatchesThisTurn <
              state.rules.maxExtraMovesPerTurn
            : state.extraMovesFromMatchesThisTurn < 1;

          if (canGrantMore) {
            const movesBefore = state.movesRemaining;
            state.movesRemaining += 1;
            state.extraMovesFromMatchesThisTurn += 1;
            activePlayer.extraMovesFromMatchesThisTurn =
              state.extraMovesFromMatchesThisTurn;
            activePlayer.stats.extraMovesEarned += 1;
            pushLog(state, {
              type: 'extra_move',
              actorId: activePlayer.id,
              actionId,
              sourcePlayerId: activePlayer.id,
              actingPlayerId: activePlayer.id,
              recipientPlayerId: activePlayer.id,
              element: m.category,
              tileCount: m.length,
              cascadeIndex: depth,
              movesBefore,
              movesAfter: state.movesRemaining,
              message: `Combinação de ${m.length} peças (${m.shape.toUpperCase()})! +1 Jogada Extra (Jogadas: ${movesBefore} → ${state.movesRemaining})!`,
            });
          }

          // No modo Match Bonus (comboBonusEnabled === true):
          // - 5 peças: recupera 5 PV
          // - 6 ou mais peças: recupera 5 PV e causa 5 de dano ao adversário
          if (state.rules.comboBonusEnabled && m.length >= 5) {
            applyHealToPlayer(state, activePlayer, activePlayer, 5);
            if (m.length >= 6) {
              const enemyTarget = resolveEnemyTarget(state, activePlayer);
              if (enemyTarget) {
                applyDamageToPlayer(
                  state,
                  activePlayer,
                  enemyTarget,
                  5,
                  m.category !== 'berry' ? m.category : undefined,
                  false,
                  false
                );
              }
              pushLog(state, {
                type: 'match_bonus',
                actorId: activePlayer.id,
                actionId,
                sourcePlayerId: activePlayer.id,
                actingPlayerId: activePlayer.id,
                targetId: enemyTarget?.id,
                amount: 5,
                tileCount: m.length,
                cascadeIndex: depth,
                message: `Match Bonus (${m.length} peças): +5 PV recuperados e 5 de dano causado!`,
              });
            } else {
              pushLog(state, {
                type: 'match_bonus',
                actorId: activePlayer.id,
                actionId,
                sourcePlayerId: activePlayer.id,
                actingPlayerId: activePlayer.id,
                amount: 5,
                tileCount: m.length,
                cascadeIndex: depth,
                message: `Match Bonus (5 peças): +5 PV recuperados!`,
              });
            }
          }
        }
      }
    }

    // Coletar todas as coordenadas únicas para remover (sem duplicar interseções T/L/Cruz)
    const coordsToRemove: BoardCoord[] = [];
    for (const m of matches) {
      for (const pt of m.tiles) {
        coordsToRemove.push(pt);
      }
    }

    // Verificar marcadores especiais nas peças removidas (interação e contrajogo, §10)
    const enemyTargetForMarkers = resolveEnemyTarget(state, activePlayer);
    for (const pt of coordsToRemove) {
      const tile = state.board[pt.row]?.[pt.col];
      if (!tile?.marker) continue;

      const isOpponentMarker =
        tile.markerOwnerId && tile.markerOwnerId !== activePlayer.id;

      if (isOpponentMarker) {
        // Contrajogo (§10): combinar uma peça marcada pelo adversário desarma o marcador hostil e concede +2 de Escudo tático
        applyShieldToPlayer(state, activePlayer, activePlayer, 2, actionId);
        pushLog(state, {
          type: 'marker_interaction',
          actorId: activePlayer.id,
          actionId,
          message: `${activePlayer.name} desarmou o marcador [${tile.marker.toUpperCase()}] do oponente em (${pt.row + 1},${pt.col + 1})!`,
        });
      } else {
        if (tile.marker === 'blessed') {
          applyHealToPlayer(state, activePlayer, activePlayer, 2);
        } else if (
          tile.marker === 'cursed' ||
          tile.marker === 'spore' ||
          tile.marker === 'bomb' ||
          tile.marker === 'countdown'
        ) {
          if (enemyTargetForMarkers) {
            applyDamageToPlayer(
              state,
              activePlayer,
              enemyTargetForMarkers,
              tile.markerValue ?? 2,
              undefined,
              false,
              false
            );
          }
        } else if (tile.marker === 'charged') {
          const firstMonster = activePlayer.monsters[0];
          if (firstMonster) {
            addManaToMonster(state, activePlayer, firstMonster, 1, abilityQueue);
          }
        }
      }
    }

    const {
      board: nextBoard,
      nextTileCounter,
      collectedCounts,
    } = removeTilesAndApplyGravity(
      state.board,
      coordsToRemove,
      rng,
      state.tileCounter
    );

    state.board = nextBoard;
    state.tileCounter = nextTileCounter;

    // Etapa de tabuleiro (queda/recarga) para animação determinística.
    pushTrace(state, {
      kind: 'board',
      cascadeIndex: depth,
      boardEncoding: encodeBoardForAnimation(nextBoard),
      durationMs: 260,
    });

    distributeCollectedGems(
      state,
      activePlayer,
      collectedCounts,
      abilityQueue,
      currentOrigin,
      actionId,
      depth,
      parentEventId
    );
  }

  // Garantir que o tabuleiro resultante tenha pelo menos 1 movimento válido
  if (findAllValidSwaps(state.board).length === 0) {
    const shuffled = shuffleBoardUntilPlayable(
      state.board,
      rng,
      state.tileCounter
    );
    state.board = shuffled.board;
    state.tileCounter = shuffled.nextTileCounter;
    pushLog(state, {
      type: 'shuffle',
      actorId: activePlayer.id,
      actionId,
      message:
        'Nenhum movimento disponível! O tabuleiro foi embaralhado automaticamente.',
    });
  }
}

/**
 * Executa a fila determinística de habilidades carregadas, incluindo cascatas geradas por habilidades.
 */
function processAbilityQueue(
  state: BattleState,
  rng: SeededRNG,
  abilityQueue: { playerId: string; monsterIndex: number }[],
  actionId?: string
): void {
  let processedCount = 0;

  while (
    abilityQueue.length > 0 &&
    processedCount < MAX_ABILITY_QUEUE_STEPS &&
    state.status === 'playing'
  ) {
    processedCount++;
    const item = abilityQueue.shift()!;
    const casterPlayer = state.players.find((p) => p.id === item.playerId);
    if (!casterPlayer || casterPlayer.isEliminated) continue;

    // Verificar Silêncio antes de conjurar
    if (
      casterPlayer.statuses.some(
        (s) => s.type === 'silence' && s.duration !== 0
      )
    ) {
      continue;
    }

    const monster = casterPlayer.monsters[item.monsterIndex];
    if (!monster) continue;
    const def = getMonsterById(monster.definitionId);
    if (!def) continue;

    monster.timesCast += 1;
    casterPlayer.stats.abilitiesCast += 1;
    const activeStance = monster.stance || 'support';

    const primaryEnemy = resolveEnemyTarget(state, casterPlayer);

    // ---------------------------------------------------------------------
    // Separação primária × secundária (§3, §10).
    // A primária sempre resolve (recarga por mana). A secundária só resolve se
    // estiver DISPONÍVEL — e, quando resolve, é bloqueada imediatamente.
    // ---------------------------------------------------------------------
    const abilityUnitsDef = getMonsterAbilityUnits(def);
    const casterStates = ensureMonsterAbilityStates(casterPlayer, monster);
    const primaryUnit = abilityUnitsDef.primary;
    const secondaryUnit = abilityUnitsDef.secondary;
    const primaryRuntime = findAbilityState(casterStates, primaryUnit.unitId);
    const secondaryRuntime = secondaryUnit
      ? findAbilityState(casterStates, secondaryUnit.unitId)
      : undefined;
    const casterLedger = ensurePlayerAbilityLedger(casterPlayer.abilityLedger);
    const cooldownEnabled = state.rules.cooldownSystemEnabled !== false;

    const primaryRuntimeCheck = primaryRuntime;
    if (primaryRuntimeCheck) {
      const ctx = buildActivationContext(state, casterPlayer);
      const primaryCheck = evaluateActivation({
        unit: primaryUnit,
        state: primaryRuntimeCheck,
        ledger: casterLedger,
        ctx,
      });
      if (primaryCheck.allowed) {
        const primaryEvents = beginActivation({
          unit: primaryUnit,
          state: primaryRuntimeCheck,
          ledger: casterLedger,
          ctx,
        });
        logLifecycleEvents(state, casterPlayer, primaryEvents, actionId);
      }
    }

    let secondaryActivated = false;
    if (secondaryUnit && secondaryRuntime && cooldownEnabled) {
      const ctx = buildActivationContext(state, casterPlayer);
      const secondaryCheck = evaluateActivation({
        unit: secondaryUnit,
        state: secondaryRuntime,
        ledger: casterLedger,
        ctx,
      });
      if (secondaryCheck.allowed) {
        const secondaryEvents = beginActivation({
          unit: secondaryUnit,
          state: secondaryRuntime,
          ledger: casterLedger,
          ctx,
        });
        logLifecycleEvents(state, casterPlayer, secondaryEvents, actionId);
        secondaryActivated = true;
        casterPlayer.stats.secondaryCasts =
          (casterPlayer.stats.secondaryCasts || 0) + 1;
      } else {
        markBlocked(secondaryRuntime, secondaryCheck.reason ?? 'cooldown');
        casterPlayer.stats.abilityBlocks =
          (casterPlayer.stats.abilityBlocks || 0) + 1;
        pushLog(state, {
          type: 'ability_blocked',
          actionId,
          actorId: casterPlayer.id,
          sourcePlayerId: casterPlayer.id,
          actingPlayerId: casterPlayer.id,
          monsterId: def.id,
          sourceMonsterId: def.id,
          abilityId: secondaryUnit.abilityId,
          abilityUnitId: secondaryUnit.unitId,
          effectRemaining: secondaryRuntime.effectRemainingTurns,
          cooldownRemaining: secondaryRuntime.remainingCooldown,
          cooldownTotal: secondaryUnit.cooldownTurns,
          message: `[${secondaryUnit.name}] de ${def.name} não ativou: ${
            secondaryCheck.reason
          }${secondaryCheck.detail ? ` — ${secondaryCheck.detail}` : ''}. A habilidade primária segue normalmente.`,
        });
      }
    } else if (secondaryUnit && secondaryRuntime && !cooldownEnabled) {
      secondaryActivated = true;
    }

    const primaryEffectSet = new Set<AbilityEffectDef>(primaryUnit.effects);
    const secondaryEffectSet = new Set<AbilityEffectDef>(
      secondaryUnit?.effects ?? []
    );

    const castLogId = pushLog(state, {
      type: 'ability_cast',
      actorId: casterPlayer.id,
      actionId,
      sourcePlayerId: casterPlayer.id,
      actingPlayerId: casterPlayer.id,
      targetId: primaryEnemy?.id,
      monsterId: def.id,
      sourceMonsterId: def.id,
      element: def.element,
      activationId: primaryRuntimeCheck?.activationId,
      message: `${def.name} ativou [${def.ability.name}]${
        def.specialMechanic === 'stance_toggle'
          ? ` (Postura: ${activeStance === 'offensive' ? 'Ofensiva' : 'Maré Restauradora'})`
          : ''
      }!${secondaryActivated ? '' : ' (efeito secundário indisponível)'}`,
    });

    let boardModifiedBySkill = false;
    let castHadOffensiveDamage = false;
    const appliedStatusIds: string[] = [];

    pushTrace(state, {
      kind: 'cast',
      actorId: casterPlayer.id,
      targetId: primaryEnemy?.id,
      element: def.element,
      label: `${def.name} · ${def.ability.name}`,
      durationMs: 520,
    });

    for (const effect of def.ability.effects) {
      if (effect.stanceOnly && effect.stanceOnly !== activeStance) {
        continue;
      }
      // Efeitos secundários só resolvem com a unidade disponível (§2, §10).
      if (!primaryEffectSet.has(effect)) {
        if (!secondaryActivated) continue;
        if (!secondaryEffectSet.has(effect)) continue;
      }

      const effTarget = effect.target || def.ability.target;

      switch (effect.type) {
        case 'damage': {
          castHadOffensiveDamage = true;
          if (effTarget === 'all_enemies') {
            const enemies = getLivingEnemies(state, casterPlayer);
            for (const en of enemies) {
              applyDamageToPlayer(
                state,
                casterPlayer,
                en,
                effect.amount ?? 10,
                def.element,
                enemies.length > 1,
                true,
                abilityQueue
              );
            }
          } else if (primaryEnemy) {
            applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              effect.amount ?? 10,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'multi_hit_damage': {
          castHadOffensiveDamage = true;
          const hits = effect.hits ?? 3;
          const perHit = effect.amount ?? 4;
          for (let h = 0; h < hits; h++) {
            const target = resolveEnemyTarget(state, casterPlayer);
            if (!target) break;
            applyDamageToPlayer(
              state,
              casterPlayer,
              target,
              perHit,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'chain_damage': {
          castHadOffensiveDamage = true;
          const enemies = getLivingEnemies(state, casterPlayer);
          if (enemies.length > 0) {
            const mainTarget = primaryEnemy || enemies[0];
            const baseAmount = effect.amount ?? 12;
            applyDamageToPlayer(
              state,
              casterPlayer,
              mainTarget,
              baseAmount,
              def.element,
              false,
              true,
              abilityQueue
            );
            const secondaryEnemies = enemies.filter(
              (e) => e.id !== mainTarget.id
            );
            for (const sec of secondaryEnemies) {
              applyDamageToPlayer(
                state,
                casterPlayer,
                sec,
                Math.round(baseAmount * 0.65),
                def.element,
                true,
                true,
                abilityQueue
              );
            }
          }
          break;
        }

        case 'damage_per_charge': {
          castHadOffensiveDamage = true;
          const activeCharges = Math.min(
            def.maxCharges,
            Math.max(1, monster.charges + 1)
          );
          const effectiveCharges =
            activeCharges / (1 + 0.22 * (activeCharges - 1));
          const dmg = Math.round(
            (effect.amount ?? 8) + effectiveCharges * (effect.value ?? 2)
          );
          // Consome cargas acumuladas mantendo 1 carga residual de aquecimento
          monster.charges = Math.min(
            def.maxCharges,
            Math.max(0, activeCharges - 1)
          );
          if (primaryEnemy) {
            applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              dmg,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'damage_combo_scaled': {
          castHadOffensiveDamage = true;
          // Escala com cargas/combos recentes (com retornos decrescentes e teto de 3), em vez do contador cumulativo vitalício da partida
          const recentCombos = Math.min(
            3,
            Math.max(1, monster.charges + 1)
          );
          const effectiveCombos =
            recentCombos / (1 + 0.25 * (recentCombos - 1));
          const dmg = Math.round(
            (effect.amount ?? 8) + effectiveCombos * (effect.value ?? 2)
          );
          monster.charges = Math.max(0, monster.charges - 1);
          if (primaryEnemy) {
            applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              dmg,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'bonus_damage_if_shielded': {
          if (primaryEnemy && primaryEnemy.shield > 0) {
            castHadOffensiveDamage = true;
            const shatterAmt = Math.min(
              primaryEnemy.shield,
              effect.value ?? 4
            );
            if (shatterAmt > 0) {
              primaryEnemy.shield -= shatterAmt;
              primaryEnemy.stats.shieldsConsumed =
                (primaryEnemy.stats.shieldsConsumed || 0) + shatterAmt;
              casterPlayer.stats.shieldDamageDealt =
                (casterPlayer.stats.shieldDamageDealt || 0) + shatterAmt;
              casterPlayer.stats.rawDamageDealt =
                (casterPlayer.stats.rawDamageDealt || 0) + shatterAmt;
            }
            applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              effect.amount ?? 4,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'shatter_shield': {
          if (primaryEnemy && primaryEnemy.shield > 0) {
            castHadOffensiveDamage = true;
            const shattered = Math.min(
              primaryEnemy.shield,
              effect.amount ?? 8
            );
            primaryEnemy.shield -= shattered;
            primaryEnemy.stats.shieldsConsumed =
              (primaryEnemy.stats.shieldsConsumed || 0) + shattered;
            casterPlayer.stats.shieldDamageDealt =
              (casterPlayer.stats.shieldDamageDealt || 0) + shattered;
            casterPlayer.stats.rawDamageDealt =
              (casterPlayer.stats.rawDamageDealt || 0) + shattered;
            const bonusHpDmg = Math.max(2, Math.round(shattered * 0.5));
            applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              bonusHpDmg,
              def.element,
              false,
              true,
              abilityQueue
            );
          }
          break;
        }

        case 'bonus_damage_per_status': {
          if (primaryEnemy) {
            const negTypes = new Set([
              'burn',
              'poison',
              'curse',
              'sleep',
              'stun',
              'silence',
              'mana_block',
              'mana_drain',
              'confusion',
              'anti_heal',
            ]);
            const count = primaryEnemy.statuses.filter((s) =>
              negTypes.has(s.type)
            ).length;
            if (count > 0) {
              castHadOffensiveDamage = true;
              const bonusDmg =
                Math.min(3, count) * (effect.amount ?? 2);
              applyDamageToPlayer(
                state,
                casterPlayer,
                primaryEnemy,
                bonusDmg,
                def.element,
                false,
                true,
                abilityQueue
              );
            }
          }
          break;
        }

        case 'consume_markers_for_damage': {
          if (primaryEnemy) {
            let consumed = 0;
            const maxToConsume = effect.maxStacks ?? 4;
            for (let r = 0; r < state.board.length; r++) {
              for (let c = 0; c < state.board[0].length; c++) {
                if (consumed >= maxToConsume) break;
                const t = state.board[r][c];
                if (t.marker) {
                  delete t.marker;
                  delete t.markerOwnerId;
                  delete t.markerDuration;
                  delete t.markerValue;
                  consumed++;
                }
              }
            }
            if (consumed > 0) {
              castHadOffensiveDamage = true;
              const bonusDmg = consumed * (effect.amount ?? 2);
              applyDamageToPlayer(
                state,
                casterPlayer,
                primaryEnemy,
                bonusDmg,
                def.element,
                false,
                true,
                abilityQueue
              );
            }
          }
          break;
        }

        case 'sacrifice_berries_for_damage': {
          if (primaryEnemy && casterPlayer.berries > 0) {
            const maxBerries = effect.amount ?? 2;
            const used = Math.min(casterPlayer.berries, maxBerries);
            if (used > 0) {
              castHadOffensiveDamage = true;
              casterPlayer.berries -= used;
              const bonusDmg = used * (effect.value ?? 2);
              applyDamageToPlayer(
                state,
                casterPlayer,
                primaryEnemy,
                bonusDmg,
                def.element,
                false,
                true,
                abilityQueue
              );
            }
          }
          break;
        }

        case 'absorb_energy': {
          castHadOffensiveDamage = true;
          if (primaryEnemy) {
            const dealt = applyDamageToPlayer(
              state,
              casterPlayer,
              primaryEnemy,
              effect.amount ?? 10,
              def.element,
              false,
              true,
              abilityQueue
            );
            if (dealt > 0) {
              applyHealToPlayer(
                state,
                casterPlayer,
                casterPlayer,
                effect.value ?? Math.round(dealt * 0.6)
              );
            }
          }
          break;
        }

        case 'heal': {
          if (effTarget === 'all_allies') {
            for (const ally of getLivingAllies(state, casterPlayer)) {
              applyHealToPlayer(
                state,
                casterPlayer,
                ally,
                effect.amount ?? 10
              );
            }
          } else {
            applyHealToPlayer(
              state,
              casterPlayer,
              casterPlayer,
              effect.amount ?? 10
            );
          }
          break;
        }

        case 'add_shield': {
          const amount = effect.amount ?? 10;
          applyShieldToPlayer(
            state,
            casterPlayer,
            casterPlayer,
            amount,
            actionId
          );
          break;
        }

        case 'toggle_stance': {
          monster.stance =
            activeStance === 'support' ? 'offensive' : 'support';
          break;
        }

        case 'add_charge': {
          const amt = effect.amount ?? 1;
          monster.charges = Math.min(def.maxCharges, monster.charges + amt);
          break;
        }

        case 'add_mana': {
          const amt = effect.amount ?? 3;
          if (effTarget === 'other_monster') {
            const otherIdx = item.monsterIndex === 0 ? 1 : 0;
            const otherMonster = casterPlayer.monsters[otherIdx];
            if (otherMonster) {
              const otherDef = getMonsterById(otherMonster.definitionId);
              const beforeMana = otherMonster.currentMana;
              addManaToMonster(
                state,
                casterPlayer,
                otherMonster,
                amt,
                abilityQueue
              );
              if (otherDef) {
                pushLog(state, {
                  type: 'mana_gain',
                  actorId: casterPlayer.id,
                  actionId,
                  sourcePlayerId: casterPlayer.id,
                  actingPlayerId: casterPlayer.id,
                  recipientPlayerId: casterPlayer.id,
                  sourceMonsterId: def.id,
                  recipientMonsterId: otherDef.id,
                  monsterId: otherDef.id,
                  element: otherDef.element,
                  amount: amt,
                  resourceType: 'mana',
                  reason: 'skill_collect',
                  parentEventId: castLogId,
                  beforeValue: beforeMana,
                  afterValue: otherMonster.currentMana,
                  message: `${def.name} concedeu +${amt} Mana a ${otherDef.name} (${beforeMana} → ${otherMonster.currentMana}/${otherDef.manaCost}).`,
                });
              }
            }
          } else {
            const beforeMana = monster.currentMana;
            addManaToMonster(state, casterPlayer, monster, amt, abilityQueue);
            pushLog(state, {
              type: 'mana_gain',
              actorId: casterPlayer.id,
              actionId,
              sourcePlayerId: casterPlayer.id,
              actingPlayerId: casterPlayer.id,
              recipientPlayerId: casterPlayer.id,
              sourceMonsterId: def.id,
              recipientMonsterId: def.id,
              monsterId: def.id,
              element: def.element,
              amount: amt,
              resourceType: 'mana',
              reason: 'skill_collect',
              parentEventId: castLogId,
              beforeValue: beforeMana,
              afterValue: monster.currentMana,
              message: `${def.name} recebeu +${amt} Mana (${beforeMana} → ${monster.currentMana}/${def.manaCost}).`,
            });
          }
          break;
        }

        case 'remove_mana': {
          if (primaryEnemy) {
            const amt = effect.amount ?? 3;
            for (const em of primaryEnemy.monsters) {
              em.currentMana = Math.max(0, em.currentMana - amt);
            }
          }
          break;
        }

        case 'steal_mana': {
          if (primaryEnemy) {
            let remainingToSteal = effect.amount ?? 2;
            let totalStolen = 0;
            // Drena até effect.amount NO TOTAL (priorizando o monstro inimigo com mais mana), e não 2x effect.amount
            const sortedEnemyMonsters = [...primaryEnemy.monsters].sort(
              (a, b) => b.currentMana - a.currentMana
            );
            for (const em of sortedEnemyMonsters) {
              if (remainingToSteal <= 0) break;
              const taken = Math.min(em.currentMana, remainingToSteal);
              em.currentMana -= taken;
              remainingToSteal -= taken;
              totalStolen += taken;
            }
            if (totalStolen > 0) {
              const otherIdx = item.monsterIndex === 0 ? 1 : 0;
              const receiver =
                casterPlayer.monsters[otherIdx] || casterPlayer.monsters[0];
              if (receiver) {
                const recDef = getMonsterById(receiver.definitionId);
                const beforeMana = receiver.currentMana;
                addManaToMonster(
                  state,
                  casterPlayer,
                  receiver,
                  totalStolen,
                  abilityQueue
                );
                if (recDef) {
                  pushLog(state, {
                    type: 'mana_gain',
                    actorId: casterPlayer.id,
                    actionId,
                    sourcePlayerId: primaryEnemy.id,
                    actingPlayerId: casterPlayer.id,
                    recipientPlayerId: casterPlayer.id,
                    sourceMonsterId: def.id,
                    recipientMonsterId: recDef.id,
                    monsterId: recDef.id,
                    element: recDef.element,
                    amount: totalStolen,
                    resourceType: 'mana',
                    reason: 'steal',
                    parentEventId: castLogId,
                    beforeValue: beforeMana,
                    afterValue: receiver.currentMana,
                    message: `${def.name} drenou +${totalStolen} Mana de ${primaryEnemy.name} para ${recDef.name} (${beforeMana} → ${receiver.currentMana}/${recDef.manaCost}).`,
                  });
                }
              }
            }
          }
          break;
        }

        case 'add_berries': {
          const amt = effect.amount ?? 2;
          const cap =
            casterPlayer.maxBerriesCap ?? state.rules.maxBerriesCap ?? 20;
          const beforeB = casterPlayer.berries;
          casterPlayer.berries = Math.min(cap, casterPlayer.berries + amt);
          const gained = casterPlayer.berries - beforeB;
          casterPlayer.stats.berriesCollected += gained;
          pushLog(state, {
            type: 'berry_gain',
            actorId: casterPlayer.id,
            actionId,
            sourcePlayerId: casterPlayer.id,
            actingPlayerId: casterPlayer.id,
            recipientPlayerId: casterPlayer.id,
            sourceMonsterId: def.id,
            element: 'berry',
            amount: gained,
            resourceType: 'berries',
            reason: 'skill_collect',
            parentEventId: castLogId,
            beforeValue: beforeB,
            afterValue: casterPlayer.berries,
            message: `${def.name} gerou +${gained} Fruta(s) para ${casterPlayer.name} (${beforeB} → ${casterPlayer.berries}).`,
          });
          break;
        }

        case 'add_extra_moves': {
          const amt = effect.amount ?? 1;
          if (effect.immediateMove !== false) {
            const movesBefore = state.movesRemaining;
            state.movesRemaining += amt;
            state.extraMovesFromAbilitiesThisTurn += amt;
            casterPlayer.extraMovesFromAbilitiesThisTurn =
              state.extraMovesFromAbilitiesThisTurn;
            casterPlayer.stats.extraMovesEarned += amt;
            pushLog(state, {
              type: 'extra_move',
              actorId: casterPlayer.id,
              actionId,
              sourcePlayerId: casterPlayer.id,
              actingPlayerId: casterPlayer.id,
              recipientPlayerId: casterPlayer.id,
              sourceMonsterId: def.id,
              amount: amt,
              movesBefore,
              movesAfter: state.movesRemaining,
              message: `${def.name} concedeu +${amt} jogada(s) imediata(s) (Jogadas: ${movesBefore} → ${state.movesRemaining})!`,
            });
          } else {
            // §8: efeito PENDENTE para o próximo turno mantém a habilidade
            // indisponível até ser efetivamente aplicado e encerrado.
            state.nextTurnBonusMoves[casterPlayer.id] =
              (state.nextTurnBonusMoves[casterPlayer.id] || 0) + amt;
            if (secondaryUnit && secondaryRuntime && secondaryEffectSet.has(effect)) {
              registerPendingEffect({
                state: secondaryRuntime,
                unit: secondaryUnit,
                pendingId: `next_turn_moves:${secondaryRuntime.activationId}`,
                turns: 1,
              });
            }
            pushLog(state, {
              type: 'extra_move',
              actionId,
              actorId: casterPlayer.id,
              sourcePlayerId: casterPlayer.id,
              actingPlayerId: casterPlayer.id,
              recipientPlayerId: casterPlayer.id,
              sourceMonsterId: def.id,
              amount: amt,
              message: `${def.name} preparou +${amt} jogada(s) para o próximo turno!`,
            });
          }
          break;
        }

        case 'increase_move_capacity': {
          const amt = effect.amount ?? 1;
          const beforeCap =
            casterPlayer.maxMovesPerTurn || state.rules.movesPerTurn;
          casterPlayer.maxMovesPerTurn = Math.min(4, beforeCap + amt);
          casterPlayer.maxMoveCapacity = casterPlayer.maxMovesPerTurn;
          pushLog(state, {
            type: 'extra_move',
            actorId: casterPlayer.id,
            actionId,
            sourcePlayerId: casterPlayer.id,
            actingPlayerId: casterPlayer.id,
            recipientPlayerId: casterPlayer.id,
            sourceMonsterId: def.id,
            amount: amt,
            beforeValue: beforeCap,
            afterValue: casterPlayer.maxMovesPerTurn,
            message: `${def.name} aumentou a capacidade máxima de jogadas por turno de ${casterPlayer.name} (${beforeCap} → ${casterPlayer.maxMovesPerTurn})!`,
          });
          break;
        }

        case 'apply_status': {
          if (
            effect.status === 'burn' ||
            effect.status === 'poison' ||
            effect.status === 'curse'
          ) {
            castHadOffensiveDamage = true;
          }
          const statusTarget =
            effTarget === 'self' ? casterPlayer : primaryEnemy;
          if (statusTarget) {
            const appliedId = applyStatusToPlayer(
              state,
              casterPlayer,
              statusTarget,
              effect,
              def.id,
              secondaryEffectSet.has(effect)
                ? secondaryRuntime?.activationId
                : primaryRuntimeCheck?.activationId
            );
            if (appliedId) appliedStatusIds.push(appliedId);
          }
          break;
        }

        case 'cleanse_status': {
          const negativeTypes = new Set([
            'burn',
            'poison',
            'curse',
            'sleep',
            'stun',
            'silence',
            'mana_block',
            'mana_drain',
            'confusion',
            'anti_heal',
          ]);
          const removedIds = casterPlayer.statuses
            .filter(
              (s) => negativeTypes.has(s.type) && s.dispellable !== false
            )
            .map((s) => s.id);
          casterPlayer.statuses = casterPlayer.statuses.filter(
            (s) => !negativeTypes.has(s.type) || s.dispellable === false
          );
          // §9: purificação encerra o efeito e inicia o cooldown INTEGRAL.
          closeEffectsForStatusIds(state, removedIds, 'purified');
          break;
        }

        case 'convert_gems': {
          const targetCat = effect.toElement || def.element;
          const count = effect.amount ?? 4;
          const candidates: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              if (state.board[r][c].category !== targetCat) {
                candidates.push({ row: r, col: c });
              }
            }
          }
          rng.shuffle(candidates);
          const chosen = candidates.slice(0, count);
          for (const pt of chosen) {
            state.board[pt.row][pt.col].category = targetCat;
          }
          if (chosen.length > 0) {
            boardModifiedBySkill = true;
          }
          break;
        }

        case 'convert_to_ally_element': {
          const otherIdx = item.monsterIndex === 0 ? 1 : 0;
          const allyMonster = casterPlayer.monsters[otherIdx];
          const allyDef = allyMonster
            ? getMonsterById(allyMonster.definitionId)
            : undefined;
          const targetCat = allyDef ? allyDef.element : def.element;
          const count = effect.amount ?? 2;
          const candidates: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              if (state.board[r][c].category !== targetCat) {
                candidates.push({ row: r, col: c });
              }
            }
          }
          rng.shuffle(candidates);
          const chosen = candidates.slice(0, count);
          for (const pt of chosen) {
            state.board[pt.row][pt.col].category = targetCat;
          }
          if (chosen.length > 0) {
            boardModifiedBySkill = true;
          }
          break;
        }

        case 'collect_region_2x2':
        case 'collect_region_3x2': {
          const rSize = effect.type === 'collect_region_3x2' ? 2 : 2;
          const cSize = effect.type === 'collect_region_3x2' ? 3 : 2;
          const rows = state.board.length;
          const cols = state.board[0].length;
          const startR = rng.nextInt(0, Math.max(0, rows - rSize));
          const startC = rng.nextInt(0, Math.max(0, cols - cSize));
          const coords: BoardCoord[] = [];
          for (let r = startR; r < Math.min(rows, startR + rSize); r++) {
            for (let c = startC; c < Math.min(cols, startC + cSize); c++) {
              coords.push({ row: r, col: c });
            }
          }
          const res = removeTilesAndApplyGravity(
            state.board,
            coords,
            rng,
            state.tileCounter
          );
          state.board = res.board;
          state.tileCounter = res.nextTileCounter;
          if (res.collectedCounts[def.element] > 1) {
            res.collectedCounts[def.element] = Math.max(
              1,
              Math.ceil(res.collectedCounts[def.element] * 0.5)
            );
          }
          distributeCollectedGems(
            state,
            casterPlayer,
            res.collectedCounts,
            abilityQueue,
            'skill_collect',
            actionId,
            1,
            castLogId
          );
          boardModifiedBySkill = true;
          break;
        }

        case 'destroy_region': {
          const size = effect.regionSize ?? 3;
          const rows = state.board.length;
          const cols = state.board[0].length;
          const startR = rng.nextInt(0, Math.max(0, rows - size));
          const startC = rng.nextInt(0, Math.max(0, cols - size));
          const coords: BoardCoord[] = [];
          for (let r = startR; r < Math.min(rows, startR + size); r++) {
            for (let c = startC; c < Math.min(cols, startC + size); c++) {
              coords.push({ row: r, col: c });
            }
          }
          const res = removeTilesAndApplyGravity(
            state.board,
            coords,
            rng,
            state.tileCounter
          );
          state.board = res.board;
          state.tileCounter = res.nextTileCounter;
          pushLog(state, {
            type: 'skill_destroy',
            actorId: casterPlayer.id,
            actionId,
            sourcePlayerId: casterPlayer.id,
            actingPlayerId: casterPlayer.id,
            sourceMonsterId: def.id,
            tileCount: coords.length,
            reason: 'skill_destroy',
            parentEventId: castLogId,
            message: `${def.name} destruiu uma área ${size}×${size} (${coords.length} peças) no tabuleiro!`,
          });
          // Por regra explícita (§5.2), peças destruídas só geram mana direta se collectOnDestroy === true
          if (effect.collectOnDestroy === true) {
            distributeCollectedGems(
              state,
              casterPlayer,
              res.collectedCounts,
              abilityQueue,
              'skill_destroy',
              actionId,
              1,
              castLogId
            );
          }
          boardModifiedBySkill = true;
          break;
        }

        case 'destroy_row_col': {
          const count = effect.amount ?? 1;
          const rows = state.board.length;
          const cols = state.board[0].length;
          const coords: BoardCoord[] = [];
          for (let i = 0; i < count; i++) {
            const targetRow = rng.nextInt(0, rows - 1);
            for (let c = 0; c < cols; c++) {
              coords.push({ row: targetRow, col: c });
            }
          }
          const res = removeTilesAndApplyGravity(
            state.board,
            coords,
            rng,
            state.tileCounter
          );
          state.board = res.board;
          state.tileCounter = res.nextTileCounter;
          pushLog(state, {
            type: 'skill_destroy',
            actorId: casterPlayer.id,
            actionId,
            sourcePlayerId: casterPlayer.id,
            actingPlayerId: casterPlayer.id,
            sourceMonsterId: def.id,
            tileCount: coords.length,
            reason: 'skill_destroy',
            parentEventId: castLogId,
            message: `${def.name} destruiu ${count} linha(s) (${coords.length} peças) no tabuleiro!`,
          });
          if (effect.collectOnDestroy === true) {
            distributeCollectedGems(
              state,
              casterPlayer,
              res.collectedCounts,
              abilityQueue,
              'skill_destroy',
              actionId,
              1,
              castLogId
            );
          }
          boardModifiedBySkill = true;
          break;
        }

        case 'collect_element_gems': {
          const count = effect.amount ?? 3;
          const targetCat = effect.element || def.element;
          const matchingCoords: BoardCoord[] = [];
          const otherCoords: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              if (state.board[r][c].category === targetCat) {
                matchingCoords.push({ row: r, col: c });
              } else {
                otherCoords.push({ row: r, col: c });
              }
            }
          }
          rng.shuffle(matchingCoords);
          rng.shuffle(otherCoords);
          const picked = [...matchingCoords, ...otherCoords].slice(0, count);
          const res = removeTilesAndApplyGravity(
            state.board,
            picked,
            rng,
            state.tileCounter
          );
          state.board = res.board;
          state.tileCounter = res.nextTileCounter;
          // Amortecimento de auto-recarga (50%) para o elemento do próprio conjurador, evitando ciclos infinitos de auto-financiamento (§8)
          if (res.collectedCounts[def.element] > 1) {
            res.collectedCounts[def.element] = Math.max(
              1,
              Math.ceil(res.collectedCounts[def.element] * 0.5)
            );
          }
          distributeCollectedGems(
            state,
            casterPlayer,
            res.collectedCounts,
            abilityQueue,
            'skill_collect',
            actionId,
            1,
            castLogId
          );
          boardModifiedBySkill = true;
          break;
        }

        case 'freeze_gems': {
          const count = effect.amount ?? 4;
          const dur = effect.duration ?? 1;
          const allCoords: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              allCoords.push({ row: r, col: c });
            }
          }
          rng.shuffle(allCoords);
          for (const pt of allCoords.slice(0, count)) {
            state.board[pt.row][pt.col].frozenTurns = dur;
          }
          break;
        }

        case 'lock_gems': {
          const count = effect.amount ?? 3;
          const dur = effect.duration ?? 1;
          const allCoords: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              allCoords.push({ row: r, col: c });
            }
          }
          rng.shuffle(allCoords);
          for (const pt of allCoords.slice(0, count)) {
            state.board[pt.row][pt.col].lockedTurns = dur;
          }
          break;
        }

        case 'create_board_markers': {
          const count = effect.amount ?? 2;
          const markerType = effect.markerType ?? 'charged';
          const allCoords: BoardCoord[] = [];
          for (let r = 0; r < state.board.length; r++) {
            for (let c = 0; c < state.board[0].length; c++) {
              allCoords.push({ row: r, col: c });
            }
          }
          rng.shuffle(allCoords);
          for (const pt of allCoords.slice(0, count)) {
            const tile = state.board[pt.row][pt.col];
            tile.marker = markerType;
            tile.markerOwnerId = casterPlayer.id;
            tile.markerDuration = effect.duration ?? 3;
            tile.markerValue = effect.value ?? 2;
          }
          break;
        }

        case 'swap_board_positions': {
          const swaps = effect.amount ?? 4;
          const rows = state.board.length;
          const cols = state.board[0].length;
          for (let s = 0; s < swaps; s++) {
            const r1 = rng.nextInt(0, rows - 1);
            const c1 = rng.nextInt(0, cols - 1);
            const r2 = rng.nextInt(0, rows - 1);
            const c2 = rng.nextInt(0, cols - 1);
            const tmp = state.board[r1][c1];
            state.board[r1][c1] = {
              ...state.board[r2][c2],
              row: r1,
              col: c1,
            };
            state.board[r2][c2] = { ...tmp, row: r2, col: c2 };
          }
          boardModifiedBySkill = true;
          break;
        }
      }
    }

    if (secondaryUnit && secondaryRuntime && secondaryActivated) {
      if (secondaryUnit.effectDurationTurns > 0) {
        trackAppliedStatus(secondaryRuntime, appliedStatusIds);
        if (
          appliedStatusIds.length === 0 &&
          secondaryRuntime.pendingEffectIds.length === 0
        ) {
          const closingEvents = closeEffect({
            unit: secondaryUnit,
            state: secondaryRuntime,
            ownerTurnIndex: casterLedger.ownerTurnIndex,
            reason: 'condition_met',
          });
          logLifecycleEvents(state, casterPlayer, closingEvents, actionId);
        }
      }
    }

    if (castHadOffensiveDamage) {
      casterPlayer.consecutiveDefensiveCasts = 0;
    } else {
      casterPlayer.consecutiveDefensiveCasts =
        (casterPlayer.consecutiveDefensiveCasts || 0) + 1;
    }

    if (boardModifiedBySkill && state.status === 'playing') {
      resolveBoardCascades(
        state,
        casterPlayer,
        rng,
        abilityQueue,
        false,
        actionId,
        castLogId
      );
    }
  }
}

/**
 * Processa status configurados com durationUnit === 'valid_moves' (ex: Queimadura por jogada válida).
 */
function processPerMoveStatuses(
  state: BattleState,
  activePlayer: PlayerBattleState,
  actionId?: string
): void {
  if (activePlayer.isEliminated || state.status !== 'playing') return;

  const nextStatuses: ActiveStatus[] = [];
  for (const st of activePlayer.statuses) {
    if (st.durationUnit === 'valid_moves') {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'curse') {
        const dotDmg = st.value * st.stacks;
        const beforeHp = activePlayer.hp;
        activePlayer.hp = Math.max(0, activePlayer.hp - dotDmg);
        const sourcePlayer = state.players.find(
          (p) => p.id === st.sourcePlayerId
        );
        if (sourcePlayer) {
          sourcePlayer.stats.damageDealt += dotDmg;
          sourcePlayer.stats.effectiveHpDamageDealt =
            (sourcePlayer.stats.effectiveHpDamageDealt || 0) + dotDmg;
          sourcePlayer.stats.netOffensivePressure =
            (sourcePlayer.stats.effectiveHpDamageDealt || 0) -
            (sourcePlayer.stats.effectiveHealingDone || 0);
        }
        pushLog(state, {
          type: 'damage',
          actionId,
          targetId: activePlayer.id,
          recipientPlayerId: activePlayer.id,
          amount: dotDmg,
          beforeValue: beforeHp,
          afterValue: activePlayer.hp,
          message: `${activePlayer.name} sofreu ${dotDmg} de dano por jogada [${st.type.toUpperCase()}] (${beforeHp} → ${activePlayer.hp}).`,
        });
      } else if (st.type === 'regen') {
        const healVal = st.value * st.stacks;
        applyHealToPlayer(state, activePlayer, activePlayer, healVal);
      }

      if (st.duration > 0) {
        st.duration -= 1;
      }
      if (st.duration !== 0) {
        nextStatuses.push(st);
      }
    } else {
      nextStatuses.push(st);
    }
  }
  activePlayer.statuses = nextStatuses;
  checkEliminationsAndVictory(state);
}

/**
 * Verifica eliminações, fases de Boss Cooperativo e condições de vitória por modo.
 */
export function checkEliminationsAndVictory(state: BattleState): void {
  for (const player of state.players) {
    if (!player.isEliminated && player.hp <= 0) {
      player.hp = 0;
      player.isEliminated = true;
      pushLog(state, {
        type: 'elimination',
        targetId: player.id,
        message: `${player.name} foi eliminado da batalha!`,
      });
      // §9: eliminação do alvo encerra efeitos vinculados e inicia recarga.
      purgeEffectsForEliminatedPlayer(state, player);
    }
  }

  // Atualizar fase do Boss no modo Cooperativo
  if (state.rules.mode === 'coop_boss') {
    const bossPlayer = state.players.find((p) => p.id.startsWith('boss_'));
    if (bossPlayer && !bossPlayer.isEliminated) {
      const bossDef = getBossById(state.rules.bossId || bossPlayer.id);
      const hpPct = (bossPlayer.hp / bossPlayer.maxHp) * 100;
      let targetPhase: 1 | 2 | 3 = 1;
      for (const ph of bossDef.phases) {
        if (hpPct <= ph.hpThresholdPercent) {
          targetPhase = ph.phase;
        }
      }
      if (state.bossPhase && targetPhase > state.bossPhase) {
        state.bossPhase = targetPhase;
        const phaseObj = bossDef.phases.find((p) => p.phase === targetPhase)!;
        state.bossNextAttackIntent = phaseObj.specialDescription;
        applyShieldToPlayer(state, bossPlayer, bossPlayer, 12);
        pushLog(state, {
          type: 'boss_phase',
          actorId: bossPlayer.id,
          message: `ALERTA DE PERIGO! ${bossPlayer.name} entrou na ${phaseObj.title}!`,
        });
      }
    }
  }

  const livingPlayers = state.players.filter((p) => !p.isEliminated);
  const livingTeams = Array.from(new Set(livingPlayers.map((p) => p.teamId)));

  // Modo Treinamento nunca encerra por morte: cura o dummy automaticamente
  if (state.rules.mode === 'training') {
    for (const p of state.players) {
      if (p.hp <= 0) {
        p.hp = p.maxHp;
        p.isEliminated = false;
      }
    }
    return;
  }

  if (livingTeams.length <= 1) {
    state.status = 'finished';
    if (state.actionWindow) {
      state.actionWindow.phase = 'finished';
    }
    if (livingTeams.length === 1) {
      const winTeam = livingTeams[0];
      state.winnerTeamId = winTeam;
      state.winnerIds = state.players
        .filter((p) => p.teamId === winTeam)
        .map((p) => p.id);
      const winnerNames = state.players
        .filter((p) => p.teamId === winTeam)
        .map((p) => p.name)
        .join(', ');
      pushLog(state, {
        type: 'game_over',
        message: `Vitória de ${winnerNames}!`,
      });
    } else {
      state.winnerIds = [];
      state.isDraw = true;
      pushLog(state, {
        type: 'game_over',
        message: 'Partida encerrada em Empate!',
      });
    }
  }
}

/**
 * Resolve o desempate simétrico ao atingir o limite máximo de rodadas completas (§16).
 * Compara a proporção de vida restante em relação à vida inicial (`hp / maxHp`).
 * Se houver igualdade exata, declara empate técnico explícito (`isDraw = true`).
 */
function resolveMaxRoundsTiebreaker(state: BattleState, nowMs: number): void {
  state.status = 'finished';
  if (state.actionWindow) {
    state.actionWindow.phase = 'finished';
  }
  const living = state.players.filter((p) => !p.isEliminated);
  living.sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);

  if (living.length >= 2) {
    const topRatio = living[0].hp / living[0].maxHp;
    const secondRatio = living[1].hp / living[1].maxHp;
    if (Math.abs(topRatio - secondRatio) < 0.0001) {
      state.isDraw = true;
      state.winnerIds = [];
      state.winnerTeamId = undefined;
      pushLog(
        state,
        {
          type: 'game_over',
          message: `Limite máximo de ${state.completedRounds} rodadas completas atingido! Empate técnico por proporção idêntica de vitalidade restante (${Math.round(topRatio * 100)}%).`,
        },
        nowMs
      );
      return;
    }
  }

  if (living.length > 0) {
    state.isDraw = false;
    state.winnerIds = [living[0].id];
    state.winnerTeamId = living[0].teamId;
    const winRatioPct = Math.round((living[0].hp / living[0].maxHp) * 100);
    pushLog(
      state,
      {
        type: 'game_over',
        message: `Limite máximo de ${state.completedRounds} rodadas completas atingido! Vitória de ${living[0].name} por maior proporção de vitalidade restante (${winRatioPct}%).`,
      },
      nowMs
    );
  }
}

/**
 * Encerra efeitos pendentes de jogadas agendadas que acabaram de ser aplicados
 * no início do turno do destinatário (§8).
 */
function closeResolvedPendingEffects(
  state: BattleState,
  player: PlayerBattleState
): void {
  if (state.rules.cooldownSystemEnabled === false) return;
  const ledger = ensurePlayerAbilityLedger(player.abilityLedger);
  for (const monster of player.monsters) {
    const states = monster.abilityStates;
    if (!states) continue;
    for (const rt of states) {
      if (rt.phase !== 'effect_active') continue;
      const pendingMoves = rt.pendingEffectIds.filter((id) =>
        id.startsWith('next_turn_moves:')
      );
      if (pendingMoves.length === 0) continue;
      const units = getMonsterAbilityUnits(monster.definitionId);
      const unit = units.units.find((u) => u.unitId === rt.unitId);
      if (!unit) continue;
      rt.pendingEffectIds = rt.pendingEffectIds.filter(
        (id) => !id.startsWith('next_turn_moves:')
      );
      if (rt.trackedStatusIds.length === 0 && rt.pendingEffectIds.length === 0) {
        const events = closeEffect({
          unit,
          state: rt,
          ownerTurnIndex: ledger.ownerTurnIndex,
          reason: 'condition_met',
        });
        logLifecycleEvents(state, player, events);
      }
    }
  }
}

/**
 * Executa o tick de fim de turno próprio para todas as habilidades do jogador.
 * Ponto ÚNICO de decremento de cooldown no motor (§6) — nunca em resolução de
 * ação, nunca por cascata, nunca por turno alheio.
 */
function tickPlayerAbilityTurnEnd(
  state: BattleState,
  player: PlayerBattleState
): void {
  if (state.rules.cooldownSystemEnabled === false) return;
  const ledger = ensurePlayerAbilityLedger(player.abilityLedger);
  const states: AbilityRuntimeState[] = [];
  const lookup = new Map<string, AbilityUnitDefinition>();
  for (const monster of player.monsters) {
    const units = getMonsterAbilityUnits(monster.definitionId);
    for (const u of units.units) lookup.set(u.unitId, u);
    const monsterStates = ensureMonsterAbilityStates(player, monster);
    states.push(...monsterStates);
  }
  const events = tickOwnerTurnEnd({
    states,
    unitLookup: (unitId) => lookup.get(unitId),
    ledger,
    ownerTurnIndex: ledger.ownerTurnIndex,
  });
  logLifecycleEvents(state, player, events);
  player.stats.cooldownTicks = (player.stats.cooldownTicks || 0) + events.length;
}

/**
 * Remove efeitos vinculados a um jogador eliminado e encerra as habilidades
 * correspondentes (§9: "eliminação do alvo, quando aplicável").
 */
function purgeEffectsForEliminatedPlayer(
  state: BattleState,
  eliminated: PlayerBattleState
): void {
  const removedIds = eliminated.statuses.map((s) => s.id);
  eliminated.statuses = [];
  closeEffectsForStatusIds(state, removedIds, 'target_eliminated');
}

/**
 * Avança para o próximo jogador vivo, processa passivas de fim/início de turno, status, anomalias e Pressão Antistalling da Arena (§16).
 */
function advanceTurn(
  state: BattleState,
  rng: SeededRNG,
  nowMs: number = Date.now()
): void {
  if (state.status !== 'playing') return;

  const endingPlayer = getActivePlayer(state);
  endingPlayer.temporaryMoveCapacityBonus = 0;

  const endTurnAbilityQueue: { playerId: string; monsterIndex: number }[] = [];
  triggerPassiveEffects(state, endingPlayer, 'turn_end', endTurnAbilityQueue);
  if (endTurnAbilityQueue.length > 0) {
    processAbilityQueue(state, rng, endTurnAbilityQueue);
  }
  if (state.status !== 'playing') return;

  // -------------------------------------------------------------------------
  // TICK DE FIM DE TURNO PRÓPRIO DO SISTEMA DE COOLDOWN (§6)
  // Efeitos persistentes encerram; cooldowns só avançam em turnos próprios
  // completos e nunca no turno em que começaram.
  // -------------------------------------------------------------------------
  tickPlayerAbilityTurnEnd(state, endingPlayer);

  // Reduzir duração de status baseados em 'opponent_turns' em outros jogadores
  for (const p of state.players) {
    if (p.id === endingPlayer.id || p.isEliminated) continue;
    p.statuses = p.statuses.filter((st) => {
      if (st.durationUnit === 'opponent_turns' && st.duration > 0) {
        st.duration -= 1;
        return st.duration !== 0;
      }
      return true;
    });
  }

  // Reduzir duração de bloqueios/congelamentos e marcadores temporários no tabuleiro
  for (let r = 0; r < state.board.length; r++) {
    for (let c = 0; c < state.board[0].length; c++) {
      const t = state.board[r][c];
      if (t.frozenTurns && t.frozenTurns > 0) {
        t.frozenTurns -= 1;
        if (t.frozenTurns <= 0) delete t.frozenTurns;
      }
      if (t.lockedTurns && t.lockedTurns > 0) {
        t.lockedTurns -= 1;
        if (t.lockedTurns <= 0) delete t.lockedTurns;
      }
      if (t.marker && t.markerDuration && t.markerDuration > 0) {
        t.markerDuration -= 1;
        if (t.markerDuration <= 0) {
          delete t.marker;
          delete t.markerOwnerId;
          delete t.markerDuration;
          delete t.markerValue;
        }
      }
    }
  }

  // Encontrar próximo jogador não eliminado
  const prevIdx = state.activePlayerIndex;
  const totalPlayers = state.turnOrder.length;
  let nextIdx = state.activePlayerIndex;
  for (let step = 1; step <= totalPlayers; step++) {
    const candidateIdx = (state.activePlayerIndex + step) % totalPlayers;
    const candidateId = state.turnOrder[candidateIdx];
    const candidatePlayer = state.players.find((p) => p.id === candidateId);
    if (candidatePlayer && !candidatePlayer.isEliminated) {
      nextIdx = candidateIdx;
      break;
    }
  }

  // Se o ciclo completou uma volta inteira pelos jogadores ativos, incrementamos completedRounds (§16)
  const completedFullRoundNow = nextIdx <= prevIdx;
  if (completedFullRoundNow) {
    state.completedRounds = (state.completedRounds || 0) + 1;
  }

  const maxRounds =
    state.rules.maxCompletedRounds ??
    Math.max(12, Math.floor(state.rules.maxTurnsLimit / Math.max(2, totalPlayers)));

  // Verificar encerramento simétrico ao fim de uma rodada completa (§16)
  if (
    state.rules.mode !== 'training' &&
    completedFullRoundNow &&
    state.completedRounds >= maxRounds
  ) {
    resolveMaxRoundsTiebreaker(state, nowMs);
    return;
  }

  // Atualizar eficácia de cura/escudo conforme a Pressão Antistalling da Arena (§16)
  const prevPct = state.arenaHealShieldEffectivenessPct ?? 100;
  state.arenaHealShieldEffectivenessPct =
    computeArenaHealShieldEffectivenessPct(state.completedRounds, state.rules);

  if (
    completedFullRoundNow &&
    state.arenaHealShieldEffectivenessPct < 100 &&
    state.arenaHealShieldEffectivenessPct !== prevPct
  ) {
    pushLog(
      state,
      {
        type: 'arena_fatigue',
        amount: state.arenaHealShieldEffectivenessPct,
        message: `Pressão da Arena (Rodada ${state.completedRounds + 1}/${maxRounds}): eficácia de curas e novos escudos ajustada para ${state.arenaHealShieldEffectivenessPct}%.`,
      },
      nowMs
    );
  }

  state.activePlayerIndex = nextIdx;
  state.turnNumber += 1;
  state.extraMovesFromMatchesThisTurn = 0;
  state.extraMovesFromAbilitiesThisTurn = 0;
  state.turnStartedAt = nowMs;

  const activePlayer = getActivePlayer(state);
  activePlayer.consumedMovesThisTurn = 0;
  activePlayer.extraMovesFromMatchesThisTurn = 0;
  activePlayer.extraMovesFromAbilitiesThisTurn = 0;
  activePlayer.totalActionsExecutedThisTurn = 0;
  activePlayer.blockedMovesThisTurn = 0;
  // §6: novo turno próprio do jogador — incrementa o relógio de cooldown.
  const activeLedger = ensurePlayerAbilityLedger(activePlayer.abilityLedger);
  beginOwnerTurn(activeLedger);

  // Decaimento natural de escudo residual no início do turno do dono (20% após a 1ª rodada, §14)
  if (activePlayer.shield > 0 && state.completedRounds >= 1) {
    const decay = Math.max(1, Math.floor(activePlayer.shield * 0.2));
    activePlayer.shield = Math.max(0, activePlayer.shield - decay);
    activePlayer.stats.shieldsDecayed =
      (activePlayer.stats.shieldsDecayed || 0) + decay;
  }

  // Processar efeitos periódicos (Queimadura, Veneno, Maldição, Regeneração, Sono, Atordoamento) no início do turno
  const remainingStatuses: ActiveStatus[] = [];
  let ccBlockedMoves = 0;

  for (const st of activePlayer.statuses) {
    const unit = st.durationUnit || 'owner_turns';
    if (unit === 'owner_turns' || unit === 'permanent') {
      if (st.type === 'burn' || st.type === 'poison' || st.type === 'curse') {
        const dotDmg = st.value * st.stacks;
        const beforeHp = activePlayer.hp;
        activePlayer.hp = Math.max(0, activePlayer.hp - dotDmg);
        const sourcePlayer = state.players.find(
          (p) => p.id === st.sourcePlayerId
        );
        if (sourcePlayer) {
          sourcePlayer.stats.damageDealt += dotDmg;
          sourcePlayer.stats.effectiveHpDamageDealt =
            (sourcePlayer.stats.effectiveHpDamageDealt || 0) + dotDmg;
          sourcePlayer.stats.netOffensivePressure =
            (sourcePlayer.stats.effectiveHpDamageDealt || 0) -
            (sourcePlayer.stats.effectiveHealingDone || 0);
        }
        pushLog(
          state,
          {
            type: 'damage',
            targetId: activePlayer.id,
            recipientPlayerId: activePlayer.id,
            amount: dotDmg,
            beforeValue: beforeHp,
            afterValue: activePlayer.hp,
            message: `${activePlayer.name} sofreu ${dotDmg} de dano por [${st.type.toUpperCase()}] (${beforeHp} → ${activePlayer.hp}).`,
          },
          nowMs
        );
      } else if (st.type === 'regen') {
        const healVal = st.value * st.stacks;
        applyHealToPlayer(state, activePlayer, activePlayer, healVal);
      } else if (st.type === 'sleep' || st.type === 'stun') {
        ccBlockedMoves += Math.max(1, st.value);
      }

      if (unit === 'owner_turns' && st.duration > 0) {
        st.duration -= 1;
      }
    }

    if (st.duration !== 0) {
      remainingStatuses.push(st);
    }
  }
  activePlayer.statuses = remainingStatuses;

  checkEliminationsAndVictory(state);
  if (state.status !== 'playing') return;

  // Se o jogador morreu para DoT no início do turno, pular para o próximo
  if (activePlayer.isEliminated) {
    advanceTurn(state, rng, nowMs);
    return;
  }

  // Passivas de início de turno (turn_start)
  const startTurnQueue: { playerId: string; monsterIndex: number }[] = [];
  triggerPassiveEffects(state, activePlayer, 'turn_start', startTurnQueue);
  if (startTurnQueue.length > 0) {
    processAbilityQueue(state, rng, startTurnQueue);
    if (state.status !== 'playing') return;
  }

  // Pressão progressiva de Battle Royale (a partir do turno 16)
  if (state.rules.mode === 'battle_royale' && state.turnNumber >= 16) {
    const stormDmg = Math.min(12, Math.floor((state.turnNumber - 12) / 2));
    activePlayer.hp = Math.max(0, activePlayer.hp - stormDmg);
    pushLog(
      state,
      {
        type: 'anomaly',
        targetId: activePlayer.id,
        amount: stormDmg,
        message: `Tempestade da Arena (Battle Royale) causou ${stormDmg} de dano a ${activePlayer.name}!`,
      },
      nowMs
    );
    checkEliminationsAndVictory(state);
    if (state.status !== 'playing') return;
    if (activePlayer.isEliminated) {
      advanceTurn(state, rng, nowMs);
      return;
    }
  }

  // Ataque especial de fase se o jogador ativo for um Boss Cooperativo
  if (
    state.rules.mode === 'coop_boss' &&
    activePlayer.id.startsWith('boss_')
  ) {
    const bossDef = getBossById(state.rules.bossId || activePlayer.id);
    const phaseObj =
      bossDef.phases.find((p) => p.phase === (state.bossPhase || 1)) ||
      bossDef.phases[0];

    const heroes = getLivingEnemies(state, activePlayer);
    for (const hero of heroes) {
      applyDamageToPlayer(
        state,
        activePlayer,
        hero,
        Math.round(phaseObj.attackDamage * 0.75),
        bossDef.element,
        true
      );
    }
    pushLog(
      state,
      {
        type: 'boss_phase',
        actorId: activePlayer.id,
        message: `${activePlayer.name} executou [${phaseObj.title}]: ${phaseObj.specialDescription}`,
      },
      nowMs
    );
    if (state.status !== 'playing') return;
  }

  // Anomalia de embaralhamento periódico
  for (const aId of state.rules.anomalyIds) {
    const anom = getAnomalyById(aId);
    if (
      anom?.modifier.periodicShuffleEveryTurns &&
      state.turnNumber % anom.modifier.periodicShuffleEveryTurns === 0
    ) {
      const shuf = shuffleBoardUntilPlayable(
        state.board,
        rng,
        state.tileCounter
      );
      state.board = shuf.board;
      state.tileCounter = shuf.nextTileCounter;
      pushLog(
        state,
        {
          type: 'anomaly',
          message: `Anomalia [${anom.name}] reorganizou o tabuleiro!`,
        },
        nowMs
      );
    }
  }

  // Limite máximo absoluto de turnos de segurança
  if (
    state.rules.mode !== 'training' &&
    state.turnNumber > state.rules.maxTurnsLimit
  ) {
    resolveMaxRoundsTiebreaker(state, nowMs);
    return;
  }

  // Calcular movimentos do turno (capacidade do jogador + bônus agendado −
  // penalidade de sono/stun), respeitando as PROTEÇÕES COLETIVAS anti-CC (§17):
  // no máximo 1 jogada básica removida por turno, nunca as duas, e proteção no
  // turno próprio imediatamente seguinte a uma redução.
  const baseCapacity = activePlayer.maxMovesPerTurn || state.rules.movesPerTurn;
  const bonus = state.nextTurnBonusMoves[activePlayer.id] || 0;
  state.nextTurnBonusMoves[activePlayer.id] = 0;
  const rawMoves = baseCapacity + bonus;
  const reductionPlan = planMoveReduction({
    ledger: activeLedger,
    ownerTurnIndex: activeLedger.ownerTurnIndex,
    requested: ccBlockedMoves,
    baseMoves: rawMoves,
  });
  if (reductionPlan.protectedByGuard) {
    activePlayer.stats.ccPrevented = (activePlayer.stats.ccPrevented || 0) + 1;
    pushLog(
      state,
      {
        type: 'cc_protected',
        targetId: activePlayer.id,
        recipientPlayerId: activePlayer.id,
        amount: reductionPlan.requested - reductionPlan.allowed,
        message: `Proteção coletiva anti-CC: ${activePlayer.name} não pode perder jogadas neste turno${
          reductionPlan.reason ? ` (${reductionPlan.reason})` : ''
        }.`,
      },
      nowMs
    );
  }
  registerMoveReduction(
    activeLedger,
    activeLedger.ownerTurnIndex,
    reductionPlan.allowed
  );
  const effectiveMoves = Math.max(
    CROWD_CONTROL_LIMITS.minMovesAfterControl,
    rawMoves - reductionPlan.allowed
  );
  activePlayer.blockedMovesThisTurn = Math.max(0, rawMoves - effectiveMoves);
  state.movesRemaining = effectiveMoves;

  // §8: a penalidade pendente foi efetivamente aplicada — encerra o vínculo e
  // só então o cooldown da habilidade correspondente pode começar a correr.
  closeResolvedPendingEffects(state, activePlayer);

  // Abrir nova janela de ação de 25s para a primeira ação do novo turno
  state.actionWindow = createActionWindow(
    state.matchId,
    activePlayer.id,
    state.turnNumber,
    state.version,
    state.rules.turnTimeSeconds,
    nowMs
  );

  syncPlayerMoveAttributes(state);

  // Garantir que o alvo selecionado ainda está vivo
  resolveEnemyTarget(state, activePlayer);

  pushLog(
    state,
    {
      type: 'turn_change',
      actorId: activePlayer.id,
      actingPlayerId: activePlayer.id,
      movesBefore: 0,
      movesAfter: state.movesRemaining,
      message: `Turno ${state.turnNumber} (Rodada ${state.completedRounds + 1}): vez de ${activePlayer.name} (${state.movesRemaining} jogadas${
        activePlayer.blockedMovesThisTurn > 0
          ? `, ${activePlayer.blockedMovesThisTurn} bloqueada(s) por CC`
          : ''
      }).`,
    },
    nowMs
  );
}

export interface ActionResolutionResult {
  valid: boolean;
  reason?: string;
  state: BattleState;
}

/**
 * Ponto único determinístico de mutação do estado da partida.
 * Aceita `nowMs` opcional para testes determinísticos de temporizador com relógio simulado (§30 e §32.I).
 */
export function applyBattleAction(
  currentState: BattleState,
  action: GameAction,
  nowMs?: number
): ActionResolutionResult {
  const effectiveNowMs = nowMs ?? Date.now();

  // Prevenção de ações duplicadas (idempotência)
  if (currentState.processedActionIds.includes(action.actionId)) {
    return {
      valid: false,
      reason: 'Ação duplicada já processada.',
      state: currentState,
    };
  }

  if (currentState.status !== 'playing') {
    return {
      valid: false,
      reason: 'A partida não está em andamento.',
      state: currentState,
    };
  }

  const state = cloneBattleState(currentState);
  const rng = new SeededRNG(1);
  rng.setState(state.rngState);

  const actor = state.players.find((p) => p.id === action.playerId);
  if (!actor || actor.isEliminated) {
    return {
      valid: false,
      reason: 'Participante inválido ou eliminado.',
      state: currentState,
    };
  }

  // Nova cadeia de resolução (§13) e trajetória limpa para animações (§28).
  const actorLedger = ensurePlayerAbilityLedger(actor.abilityLedger);
  beginResolutionChain(actorLedger, action.actionId);
  state.resolutionTrace = [];

  // Ações que podem ocorrer fora do turno (Desistência ou Seleção de Alvo do próprio jogador)
  if (action.type === 'SURRENDER') {
    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;
    actor.hp = 0;
    actor.isEliminated = true;
    pushLog(
      state,
      {
        type: 'elimination',
        actorId: actor.id,
        actionId: action.actionId,
        message: `${actor.name} desistiu da partida.`,
      },
      effectiveNowMs
    );
    checkEliminationsAndVictory(state);
    if (
      state.status === 'playing' &&
      getActivePlayer(state).id === actor.id
    ) {
      advanceTurn(state, rng, effectiveNowMs);
    }
    syncPlayerMoveAttributes(state);
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  if (action.type === 'SELECT_TARGET') {
    const target = state.players.find((p) => p.id === action.targetPlayerId);
    if (!target || target.isEliminated || target.teamId === actor.teamId) {
      return {
        valid: false,
        reason: 'Alvo selecionado inválido.',
        state: currentState,
      };
    }
    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;
    actor.selectedTargetId = target.id;
    // Importante (§30.3): SELECT_TARGET NÃO consome jogada e NÃO reinicia a janela de 25s (actionWindow)
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  // Demais ações exigem que seja o turno do jogador
  const activePlayer = getActivePlayer(state);
  if (activePlayer.id !== action.playerId) {
    return {
      valid: false,
      reason: 'Não é o turno deste jogador.',
      state: currentState,
    };
  }

  // Se um relógio explícito (`nowMs`) foi fornecido e a janela de ação já expirou, rejeitar ações manuais tardias (§30.10 / §32.I)
  if (
    nowMs !== undefined &&
    action.type !== 'END_TURN_TIMEOUT' &&
    state.rules.turnTimeSeconds > 0 &&
    state.rules.mode !== 'training' &&
    state.actionWindow &&
    nowMs > state.actionWindow.deadlineAt
  ) {
    return {
      valid: false,
      reason: 'Tempo da jogada esgotado (janela expirada).',
      state: currentState,
    };
  }

  const maxManualActions = state.rules.maxManualActionsPerTurn ?? 8;

  const abilityQueue: { playerId: string; monsterIndex: number }[] = [];

  if (action.type === 'END_TURN_TIMEOUT') {
    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;
    const movesBefore = state.movesRemaining;
    state.movesRemaining = Math.max(0, state.movesRemaining - 1);
    activePlayer.consumedMovesThisTurn =
      (activePlayer.consumedMovesThisTurn || 0) + 1;
    pushLog(
      state,
      {
        type: 'timer_expired',
        actorId: activePlayer.id,
        actionId: action.actionId,
        actingPlayerId: activePlayer.id,
        movesBefore,
        movesAfter: state.movesRemaining,
        message: `Tempo esgotado (25s)! ${activePlayer.name} perdeu 1 ação (Jogadas: ${movesBefore} → ${state.movesRemaining}).`,
      },
      effectiveNowMs
    );
    if (state.movesRemaining <= 0) {
      advanceTurn(state, rng, effectiveNowMs);
    } else {
      // Ainda restam ações neste turno: abrir nova janela de 25s para a próxima ação (§30.4)
      state.turnStartedAt = effectiveNowMs;
      state.actionWindow = createActionWindow(
        state.matchId,
        activePlayer.id,
        state.turnNumber,
        state.version,
        state.rules.turnTimeSeconds,
        effectiveNowMs
      );
    }
    syncPlayerMoveAttributes(state);
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  if (action.type === 'EVOLVE_MONSTER') {
    const monster = activePlayer.monsters[action.monsterIndex];
    if (!monster) {
      return {
        valid: false,
        reason: 'Monstro não encontrado.',
        state: currentState,
      };
    }
    const def = getMonsterById(monster.definitionId);
    if (!def || !def.evolution) {
      return {
        valid: false,
        reason: 'Este monstro já está em sua forma máxima.',
        state: currentState,
      };
    }
    const berriesCost = getEffectiveEvolutionCost(state);
    const movesCost = state.rules.evolutionMovesCost;

    if (activePlayer.berries < berriesCost) {
      return {
        valid: false,
        reason: `Frutas insuficientes (${activePlayer.berries}/${berriesCost}).`,
        state: currentState,
      };
    }
    if (state.movesRemaining < movesCost) {
      return {
        valid: false,
        reason: 'Jogadas insuficientes para evoluir.',
        state: currentState,
      };
    }

    const evolvedDef = getMonsterById(def.evolution.monsterId);
    if (!evolvedDef) {
      return {
        valid: false,
        reason: 'Forma evoluída não encontrada no catálogo.',
        state: currentState,
      };
    }

    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;

    const berriesBefore = activePlayer.berries;
    const movesBefore = state.movesRemaining;
    activePlayer.berries -= berriesCost;
    state.movesRemaining -= movesCost;
    activePlayer.consumedMovesThisTurn =
      (activePlayer.consumedMovesThisTurn || 0) + movesCost;
    activePlayer.totalActionsExecutedThisTurn =
      (activePlayer.totalActionsExecutedThisTurn || 0) + 1;

    const previousDefinitionId = monster.definitionId;
    monster.definitionId = evolvedDef.id;
    monster.isEvolved = true;
    monster.evolutionStage = evolvedDef.stage;
    activePlayer.stats.evolutionsPerformed += 1;

    // §23: a evolução NÃO limpa cooldowns, NÃO reinicia efeitos ativos e NÃO
    // torna disponível uma habilidade bloqueada. A identidade é preservada por
    // `abilityId` de família; só habilidades realmente novas começam livres.
    ensureMonsterAbilityStates(activePlayer, monster, {
      previousDefinitionId,
    });

    if (state.rules.evolutionManaPolicy === 'reset') {
      monster.currentMana = 0;
    }

    pushLog(
      state,
      {
        type: 'evolve',
        actorId: activePlayer.id,
        actionId: action.actionId,
        sourcePlayerId: activePlayer.id,
        actingPlayerId: activePlayer.id,
        recipientPlayerId: activePlayer.id,
        sourceMonsterId: def.id,
        recipientMonsterId: evolvedDef.id,
        monsterId: evolvedDef.id,
        element: evolvedDef.element,
        beforeValue: berriesBefore,
        afterValue: activePlayer.berries,
        movesBefore,
        movesAfter: state.movesRemaining,
        message: `${def.name} evoluiu para ${evolvedDef.name} (-${berriesCost} Frutas: ${berriesBefore} → ${activePlayer.berries}; Jogadas: ${movesBefore} → ${state.movesRemaining})!`,
      },
      effectiveNowMs
    );

    // Disparar passivas de evolução (on_evolve)
    triggerPassiveEffects(
      state,
      activePlayer,
      'on_evolve',
      abilityQueue,
      undefined,
      action.actionId
    );

    // Verificar se a mana preservada já atinge o custo da evolução
    if (monster.currentMana >= evolvedDef.manaCost) {
      addManaToMonster(state, activePlayer, monster, 0, abilityQueue);
      if (monster.currentMana >= evolvedDef.manaCost) {
        monster.currentMana -= evolvedDef.manaCost;
        abilityQueue.push({
          playerId: activePlayer.id,
          monsterIndex: action.monsterIndex,
        });
      }
    }

    if (abilityQueue.length > 0) {
      processAbilityQueue(state, rng, abilityQueue, action.actionId);
    }

    processPerMoveStatuses(state, activePlayer, action.actionId);

    if (
      (activePlayer.totalActionsExecutedThisTurn || 0) >= maxManualActions
    ) {
      state.movesRemaining = 0;
    }

    if (state.status === 'playing') {
      if (state.movesRemaining <= 0) {
        advanceTurn(state, rng, effectiveNowMs);
      } else {
        // Reiniciar o cronômetro de 25s para a próxima jogada disponível (§30.3)
        state.turnStartedAt = effectiveNowMs;
        state.actionWindow = createActionWindow(
          state.matchId,
          activePlayer.id,
          state.turnNumber,
          state.version,
          state.rules.turnTimeSeconds,
          effectiveNowMs
        );
      }
    }

    syncPlayerMoveAttributes(state);
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  if (action.type === 'BOOST_MONSTER') {
    const monster = activePlayer.monsters[action.monsterIndex];
    if (!monster) {
      return {
        valid: false,
        reason: 'Monstro não encontrado.',
        state: currentState,
      };
    }
    const def = getMonsterById(monster.definitionId);
    if (!def || (!monster.isEvolved && def.evolution)) {
      return {
        valid: false,
        reason: 'Apenas monstros evoluídos podem receber Boost.',
        state: currentState,
      };
    }

    const berriesCost = getEffectiveBoostCost(state);
    const movesCost = state.rules.boostMovesCost;

    if (activePlayer.berries < berriesCost) {
      return {
        valid: false,
        reason: `Frutas insuficientes para Boost (${activePlayer.berries}/${berriesCost}).`,
        state: currentState,
      };
    }
    if (state.movesRemaining < movesCost) {
      return {
        valid: false,
        reason: 'Jogadas insuficientes para realizar Boost.',
        state: currentState,
      };
    }

    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;

    const berriesBefore = activePlayer.berries;
    const movesBefore = state.movesRemaining;
    const manaBefore = monster.currentMana;

    activePlayer.berries -= berriesCost;
    state.movesRemaining -= movesCost;
    activePlayer.consumedMovesThisTurn =
      (activePlayer.consumedMovesThisTurn || 0) + movesCost;
    activePlayer.totalActionsExecutedThisTurn =
      (activePlayer.totalActionsExecutedThisTurn || 0) + 1;
    activePlayer.stats.boostsPerformed += 1;

    addManaToMonster(
      state,
      activePlayer,
      monster,
      state.rules.boostManaAmount,
      abilityQueue
    );

    pushLog(
      state,
      {
        type: 'boost',
        actorId: activePlayer.id,
        actionId: action.actionId,
        sourcePlayerId: activePlayer.id,
        actingPlayerId: activePlayer.id,
        recipientPlayerId: activePlayer.id,
        sourceMonsterId: def.id,
        recipientMonsterId: def.id,
        monsterId: def.id,
        amount: state.rules.boostManaAmount,
        element: def.element,
        resourceType: 'mana',
        reason: 'boost',
        beforeValue: manaBefore,
        afterValue: monster.currentMana,
        movesBefore,
        movesAfter: state.movesRemaining,
        message: `${def.name} recebeu Reforço (+${state.rules.boostManaAmount} Mana: ${manaBefore} → ${monster.currentMana}/${def.manaCost}; -${berriesCost} Frutas: ${berriesBefore} → ${activePlayer.berries}; Jogadas: ${movesBefore} → ${state.movesRemaining})!`,
      },
      effectiveNowMs
    );

    triggerPassiveEffects(
      state,
      activePlayer,
      'on_boost',
      abilityQueue,
      undefined,
      action.actionId
    );

    processAbilityQueue(state, rng, abilityQueue, action.actionId);

    processPerMoveStatuses(state, activePlayer, action.actionId);

    if (
      (activePlayer.totalActionsExecutedThisTurn || 0) >= maxManualActions
    ) {
      state.movesRemaining = 0;
    }

    if (state.status === 'playing') {
      if (state.movesRemaining <= 0) {
        advanceTurn(state, rng, effectiveNowMs);
      } else {
        // Reiniciar o cronômetro de 25s para a próxima jogada disponível (§30.3)
        state.turnStartedAt = effectiveNowMs;
        state.actionWindow = createActionWindow(
          state.matchId,
          activePlayer.id,
          state.turnNumber,
          state.version,
          state.rules.turnTimeSeconds,
          effectiveNowMs
        );
      }
    }

    syncPlayerMoveAttributes(state);
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  if (action.type === 'SWAP_GEMS') {
    if (state.movesRemaining <= 0) {
      return {
        valid: false,
        reason: 'Nenhuma jogada restante neste turno.',
        state: currentState,
      };
    }

    if (!isValidSwap(state.board, action.from, action.to)) {
      return {
        valid: false,
        reason:
          'Troca inválida: as peças precisam ser adjacentes e formar uma combinação de 3 ou mais.',
        state: currentState,
      };
    }

    state.processedActionIds.push(action.actionId);
    state.actionHistory.push(action);
    state.version += 1;

    // Consumir 1 jogada
    const movesBefore = state.movesRemaining;
    state.movesRemaining -= 1;
    activePlayer.consumedMovesThisTurn =
      (activePlayer.consumedMovesThisTurn || 0) + 1;
    activePlayer.totalActionsExecutedThisTurn =
      (activePlayer.totalActionsExecutedThisTurn || 0) + 1;

    const swapLogId = pushLog(
      state,
      {
        type: 'swap',
        actorId: activePlayer.id,
        actionId: action.actionId,
        sourcePlayerId: activePlayer.id,
        actingPlayerId: activePlayer.id,
        movesBefore,
        movesAfter: state.movesRemaining,
        message: `${activePlayer.name} trocou (${action.from.row + 1},${action.from.col + 1}) ↔ (${action.to.row + 1},${action.to.col + 1}) (Jogadas: ${movesBefore} → ${state.movesRemaining}).`,
      },
      effectiveNowMs
    );

    // Realizar a troca no tabuleiro
    const nextBoard = cloneBoard(state.board);
    const tileA = nextBoard[action.from.row][action.from.col];
    const tileB = nextBoard[action.to.row][action.to.col];
    nextBoard[action.from.row][action.from.col] = {
      ...tileB,
      row: action.from.row,
      col: action.from.col,
    };
    nextBoard[action.to.row][action.to.col] = {
      ...tileA,
      row: action.to.row,
      col: action.to.col,
    };
    state.board = nextBoard;

    const swapCols = state.board[0]?.length ?? 0;
    pushTrace(state, {
      kind: 'swap',
      cells: [
        action.from.row * swapCols + action.from.col,
        action.to.row * swapCols + action.to.col,
      ],
      label: 'Troca',
      durationMs: 150,
    });

    // Resolver combinações e cascatas
    resolveBoardCascades(
      state,
      activePlayer,
      rng,
      abilityQueue,
      true,
      action.actionId,
      swapLogId
    );

    // Processar habilidades ativadas automaticamente pela mana cheia
    processAbilityQueue(state, rng, abilityQueue, action.actionId);

    // Processar status que contam por jogada válida ('valid_moves')
    processPerMoveStatuses(state, activePlayer, action.actionId);

    if (
      (activePlayer.totalActionsExecutedThisTurn || 0) >= maxManualActions
    ) {
      state.movesRemaining = 0;
    }

    // Se a partida continua: se acabaram as jogadas do turno, avançar turno;
    // caso contrário (incluindo +1 jogada extra obtida por match 4+!), renovar a janela de 25s (§30.3)
    if (state.status === 'playing') {
      if (state.movesRemaining <= 0) {
        advanceTurn(state, rng, effectiveNowMs);
      } else {
        state.turnStartedAt = effectiveNowMs;
        state.actionWindow = createActionWindow(
          state.matchId,
          activePlayer.id,
          state.turnNumber,
          state.version,
          state.rules.turnTimeSeconds,
          effectiveNowMs
        );
      }
    }

    syncPlayerMoveAttributes(state);
    state.rngState = rng.getState();
    return { valid: true, state };
  }

  return {
    valid: false,
    reason: 'Tipo de ação desconhecido.',
    state: currentState,
  };
}

/**
 * Acumulador de poder esperado por ciclo de conjuração.
 * `scale` aplica o duty cycle da habilidade secundária (§25) — poder nominal de
 * uma habilidade que fica indisponível não pode ser contado como se estivesse
 * sempre pronta.
 */
interface AbilityPowerAccumulator {
  damage: number;
  heal: number;
  shield: number;
  periodicTick: number;
  periodicDuration: number;
  periodicTotal: number;
  maxPotential: number;
  formulaParts: string[];
  chargesFormula: string;
  periodicFormula: string;
}

function emptyAccumulator(): AbilityPowerAccumulator {
  return {
    damage: 0,
    heal: 0,
    shield: 0,
    periodicTick: 0,
    periodicDuration: 0,
    periodicTotal: 0,
    maxPotential: 0,
    formulaParts: [],
    chargesFormula: 'Sem acúmulo de cargas',
    periodicFormula: 'Sem dano periódico',
  };
}

function accumulateAbilityPower(
  effects: AbilityEffectDef[],
  def: MonsterDefinition,
  currentCharges: number,
  currentCombos: number,
  scale: number
): AbilityPowerAccumulator {
  const acc = emptyAccumulator();

  const add = (target: 'damage' | 'heal' | 'shield' | 'maxPotential', value: number) => {
    acc[target] += value * scale;
  };

  for (const eff of effects) {
    switch (eff.type) {
      case 'damage': {
        const amt = eff.amount ?? 10;
        add('damage', amt);
        add('maxPotential', amt);
        acc.formulaParts.push(
          eff.stanceOnly === 'offensive'
            ? `${amt} (postura ofensiva)`
            : `${amt} (direto)`
        );
        break;
      }
      case 'multi_hit_damage': {
        const hits = eff.hits ?? 3;
        const perHit = eff.amount ?? 4;
        const total = hits * perHit;
        add('damage', total);
        add('maxPotential', total);
        acc.formulaParts.push(`${hits} × ${perHit} = ${total} (múltiplos golpes)`);
        break;
      }
      case 'chain_damage': {
        const base = eff.amount ?? 12;
        add('damage', base);
        add('maxPotential', base);
        acc.formulaParts.push(
          `${base} (principal) + ${Math.round(base * 0.65)} (secundário em área)`
        );
        break;
      }
      case 'damage_per_charge': {
        const base = eff.amount ?? 10;
        const perCharge = eff.value ?? 4;
        const activeCharges = Math.max(1, currentCharges + 1);
        const maxC = Math.max(1, def.maxCharges);
        const imm = base + activeCharges * perCharge;
        const maxD = base + maxC * perCharge;
        add('damage', imm);
        add('maxPotential', maxD);
        acc.chargesFormula = `Dano = ${base} + (${perCharge} × cargas) [Máx ${maxC} cargas = ${maxD}]`;
        acc.formulaParts.push(`${base} + (${maxC} × ${perCharge}) = ${maxD}`);
        break;
      }
      case 'damage_combo_scaled': {
        const base = eff.amount ?? 10;
        const perCombo = eff.value ?? 3;
        const imm = base + Math.min(3, currentCombos) * perCombo;
        const maxD = base + 3 * perCombo;
        add('damage', imm);
        add('maxPotential', maxD);
        acc.chargesFormula = `Dano = ${base} + (${perCombo} × cascatas, até 3) [Máx = ${maxD}]`;
        acc.formulaParts.push(`${base} + (3 × ${perCombo}) = ${maxD}`);
        break;
      }
      case 'bonus_damage_if_shielded': {
        const amt = eff.amount ?? 4;
        add('maxPotential', amt);
        acc.formulaParts.push(`${amt} (bônus vs escudo)`);
        break;
      }
      case 'shatter_shield': {
        const amt = Math.round((eff.amount ?? 6) * 0.5);
        add('maxPotential', amt);
        acc.formulaParts.push(`${amt} (quebra de escudo)`);
        break;
      }
      case 'bonus_damage_per_status': {
        const perSt = eff.amount ?? 2;
        const maxBonus = perSt * 3;
        add('maxPotential', maxBonus);
        acc.formulaParts.push(`${maxBonus} (até 3 status)`);
        break;
      }
      case 'consume_markers_for_damage': {
        const perMk = eff.amount ?? 2;
        const maxMk = eff.maxStacks ?? 3;
        const maxBonus = perMk * maxMk;
        add('maxPotential', maxBonus);
        acc.formulaParts.push(`${maxBonus} (detonação de marcadores)`);
        break;
      }
      case 'sacrifice_berries_for_damage': {
        const berries = eff.amount ?? 2;
        const perB = eff.value ?? 2;
        const maxBonus = berries * perB;
        add('maxPotential', maxBonus);
        acc.formulaParts.push(`${maxBonus} (sacrifício de frutas)`);
        break;
      }
      case 'absorb_energy': {
        const dmg = eff.amount ?? 10;
        const heal = eff.value ?? Math.round(dmg * 0.6);
        add('damage', dmg);
        add('heal', heal);
        add('maxPotential', dmg);
        acc.formulaParts.push(`${dmg} (dreno)`);
        break;
      }
      case 'heal': {
        add('heal', eff.amount ?? 10);
        break;
      }
      case 'add_shield': {
        add('shield', eff.amount ?? 10);
        break;
      }
      case 'apply_status': {
        if (
          eff.status === 'burn' ||
          eff.status === 'poison' ||
          eff.status === 'curse'
        ) {
          const tick = eff.value ?? 3;
          const dur = eff.duration ?? 2;
          const tot = tick * dur;
          acc.periodicTick += tick * scale;
          acc.periodicDuration = Math.max(acc.periodicDuration, dur);
          acc.periodicTotal += tot * scale;
          acc.maxPotential += tot * scale;
          const unitLabel = eff.durationUnit === 'valid_moves' ? 'jogadas' : 'turnos';
          acc.periodicFormula = `${tick} × ${dur} ${unitLabel} = ${tot} (${eff.status.toUpperCase()})`;
          acc.formulaParts.push(`${tot} (${eff.status})`);
        } else if (eff.status === 'regen') {
          const tick = eff.value ?? 3;
          const dur = eff.duration ?? 2;
          add('heal', tick * dur);
        }
        break;
      }
      default:
        break;
    }
  }

  return acc;
}

/**
 * Calcula dinamicamente todos os indicadores matemáticos de Nível 3 (Fórmulas,
 * Dano Imediato, Dano Periódico, Potencial Máximo, Dano/Mana, Cura/Mana,
 * Sinergias e Contramedidas) diretamente das definições efetivamente usadas
 * pelo motor (§22 e §23).
 *
 * A partir da versão 3.0 (sistema universal de cooldown), o poder da habilidade
 * secundária é ponderado pelo seu DUTY CYCLE real (§25): uma habilidade que fica
 * indisponível após o efeito NÃO conta como se pudesse ser usada a cada
 * conjuração.
 */
export function computeMonsterCalculations(
  def: MonsterDefinition,
  currentCharges = 0,
  currentCombos = 0
): MonsterDynamicCalculations {
  const units = getMonsterAbilityUnits(def);
  const secondaryUnit = units.secondary;
  const turnsPerActivation = Math.max(1.5, def.manaCost / 2.75);
  const secondaryDuty = secondaryUnit
    ? secondaryDutyCycle({
        effectDurationTurns: secondaryUnit.effectDurationTurns,
        cooldownTurns: secondaryUnit.cooldownTurns,
        turnsPerActivation,
      })
    : 1;

  const primaryAcc = accumulateAbilityPower(
    units.primary.effects,
    def,
    currentCharges,
    currentCombos,
    1
  );
  const secondaryAcc = secondaryUnit
    ? accumulateAbilityPower(
        secondaryUnit.effects,
        def,
        currentCharges,
        currentCombos,
        secondaryDuty
      )
    : emptyAccumulator();

  const immediateDamage = Number(primaryAcc.damage.toFixed(2));
  const immediateHeal = Number((primaryAcc.heal + secondaryAcc.heal).toFixed(2));
  const immediateShield = Number(
    (primaryAcc.shield + secondaryAcc.shield).toFixed(2)
  );
  const periodicDamagePerTick = Number(
    (primaryAcc.periodicTick + secondaryAcc.periodicTick).toFixed(2)
  );
  const periodicDuration = Math.max(
    primaryAcc.periodicDuration,
    secondaryAcc.periodicDuration
  );
  const periodicTotalDamage = Number(
    (primaryAcc.periodicTotal + secondaryAcc.periodicTotal).toFixed(2)
  );
  const maxPotentialDamage = Number(
    (primaryAcc.maxPotential + secondaryAcc.maxPotential).toFixed(2)
  );
  const expectedDamagePerCycle = Number(
    (primaryAcc.damage + secondaryAcc.damage).toFixed(2)
  );
  const expectedHealPerCycle = Number(
    (primaryAcc.heal + secondaryAcc.heal).toFixed(2)
  );

  const formulaParts = [...primaryAcc.formulaParts];
  if (secondaryUnit && secondaryAcc.formulaParts.length > 0) {
    formulaParts.push(
      `${secondaryAcc.formulaParts.join(' + ')} (×${secondaryDuty.toFixed(2)} de disponibilidade da secundária)`
    );
  }

  const manaCost = Math.max(1, def.manaCost);
  const damagePerMana = Number((maxPotentialDamage / manaCost).toFixed(2));
  const healPerMana = Number(
    ((immediateHeal + immediateShield) / manaCost).toFixed(2)
  );
  const effectiveManaValue = Number(
    ((maxPotentialDamage + immediateHeal + immediateShield) / manaCost).toFixed(2)
  );

  const synergies: string[] = [];
  const countermeasures: string[] = [];

  if (def.ability.effects.some((e) => e.type === 'convert_gems')) {
    synergies.push(
      `Conversores de tabuleiro aceleram a coleta de [${def.element.toUpperCase()}] e criam combinações de 4+ peças.`
    );
  } else {
    synergies.push(
      `Aliados Manipuladores que convertem peças para [${def.element.toUpperCase()}] ou geram Frutas aceleram [${def.ability.name}].`
    );
  }

  if (
    def.ability.effects.some(
      (e) =>
        e.type === 'apply_status' &&
        (e.status === 'burn' || e.status === 'poison' || e.status === 'curse')
    )
  ) {
    synergies.push(
      'Combina com aliados de Controle/Tanque que prolongam a partida para maximizar o dano periódico.'
    );
    countermeasures.push(
      'Purificação (cleanse_status) ou Escudos/Cura contínua neutralizam o dano periódico.'
    );
  } else {
    countermeasures.push(
      'Dreno/Remoção de mana (steal_mana / remove_mana) atrasa o carregamento da barra de mana.'
    );
  }

  if (def.role === 'Atacante' || immediateDamage >= 12) {
    countermeasures.push(
      'Escudos preventivos, Redução de Dano ou Espinhos (reflexão) mitigam o impacto direto.'
    );
  }

  if (secondaryUnit && secondaryUnit.cooldownTurns > 0) {
    countermeasures.push(
      `A janela de vulnerabilidade de ${secondaryUnit.cooldownTurns} turno(s) próprios após o efeito é o melhor momento para atacar.`
    );
  }

  return {
    immediateDamage,
    immediateHeal,
    immediateShield,
    periodicDamagePerTick,
    periodicDuration,
    periodicTotalDamage,
    periodicFormula: primaryAcc.periodicFormula,
    maxPotentialDamage,
    maxPotentialFormula:
      formulaParts.length > 0
        ? `${formulaParts.join(' + ')} = ${maxPotentialDamage}`
        : '0 (habilidade utilitária/suporte)',
    damagePerMana,
    healPerMana,
    effectiveManaValue,
    chargesFormula: primaryAcc.chargesFormula,
    synergies,
    countermeasures,
    assumptions: [
      'Alvo sem Escudo ativo, Imunidade ou Redução de Dano.',
      'Dano periódico calculado assumindo duração completa sem purificação.',
      'Poder da habilidade secundária ponderado pelo duty cycle (duração e recarga reais).',
    ],
    limitations: [
      'Não inclui cascatas aleatórias geradas pela queda de novas peças.',
      'O duty cycle usa o ciclo médio de conjuração estimado (mana ÷ 2.75 por turno).',
    ],
    secondaryCooldownTurns: secondaryUnit ? secondaryUnit.cooldownTurns : 0,
    secondaryDurationTurns: secondaryUnit ? secondaryUnit.effectDurationTurns : 0,
    secondaryDutyCycle: secondaryDuty,
    secondaryUptime: secondaryUnit ? secondaryUnit.theoreticalUptime : 0,
    primaryDamage: Number(primaryAcc.damage.toFixed(2)),
    expectedDamagePerCycle,
    expectedHealPerCycle,
    turnsPerActivation: Number(turnsPerActivation.toFixed(2)),
  };
}
