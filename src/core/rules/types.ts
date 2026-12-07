import type {
  AbilityRuntimeState,
  PlayerAbilityLedger,
} from '../abilities/lifecycleTypes';

export type ElementType = 'fire' | 'water' | 'earth' | 'electric' | 'psychic';
export type GemCategory = ElementType | 'berry';

export const ALL_ELEMENTS: readonly ElementType[] = [
  'fire',
  'water',
  'earth',
  'electric',
  'psychic',
];

export const ALL_GEM_CATEGORIES: readonly GemCategory[] = [
  'fire',
  'water',
  'earth',
  'electric',
  'psychic',
  'berry',
];

export type TileRemovalOrigin =
  | 'natural_match'
  | 'cascade_match'
  | 'skill_collect'
  | 'skill_destroy'
  | 'skill_convert'
  | 'passive'
  | 'boost'
  | 'steal';

export type BoardMarkerType =
  | 'bomb'
  | 'trap'
  | 'charged'
  | 'cursed'
  | 'blessed'
  | 'spore'
  | 'countdown'
  | 'leech'
  | 'lightning_rod'
  | 'burn_mark'
  | 'tidal_mark';

export interface GemTile {
  id: string;
  category: GemCategory;
  row: number;
  col: number;
  lockedTurns?: number;
  frozenTurns?: number;
  marker?: BoardMarkerType;
  markerOwnerId?: string;
  markerDuration?: number;
  markerValue?: number;
}

export interface BoardCoord {
  row: number;
  col: number;
}

export type MatchShape = 'horizontal' | 'vertical' | 'T' | 'L' | 'cross';

export interface MatchGroup {
  category: GemCategory;
  tiles: BoardCoord[];
  length: number;
  shape: MatchShape;
  grantsExtraMove: boolean;
}

export type StatusType =
  | 'burn'
  | 'poison'
  | 'regen'
  | 'shield'
  | 'thorns'
  | 'damage_reduction'
  | 'damage_amp'
  | 'curse'
  | 'sleep'
  | 'stun'
  | 'silence'
  | 'mana_block'
  | 'mana_drain'
  | 'evasion'
  | 'confusion'
  | 'immunity'
  | 'charge'
  | 'anti_heal';

export type StatusCategory =
  | 'dot'
  | 'hot'
  | 'buff'
  | 'debuff'
  | 'cc'
  | 'special';

export type StatusDurationUnit =
  | 'owner_turns'
  | 'opponent_turns'
  | 'valid_moves'
  | 'attacks_received'
  | 'permanent';

export type StatusStackPolicy =
  | 'replace'
  | 'extend_duration'
  | 'stack_intensity'
  | 'stack_up_to_cap'
  | 'ignore_if_present';

export interface ActiveStatus {
  id: string;
  type: StatusType;
  category?: StatusCategory;
  duration: number; // unidades restantes (-1 para permanente na partida)
  durationUnit?: StatusDurationUnit;
  stackPolicy?: StatusStackPolicy;
  dispellable?: boolean;
  value: number; // dano por turno/jogada, % redução, cargas, etc.
  stacks: number;
  maxStacks: number;
  sourcePlayerId: string;
  sourceMonsterId?: string;
}

export type EffectTrigger =
  | 'match_start'
  | 'turn_start'
  | 'turn_end'
  | 'on_match'
  | 'on_berry_collect'
  | 'on_combo_cascade'
  | 'mana_full'
  | 'damage_taken'
  | 'heal_received'
  | 'on_evolve'
  | 'on_boost'
  | 'on_elimination'
  | 'status_expired'
  | 'board_changed';

export type EffectTarget =
  | 'self'
  | 'ally'
  | 'all_allies'
  | 'selected_enemy'
  | 'all_enemies'
  | 'lowest_hp_enemy'
  | 'highest_mana_enemy'
  | 'other_monster'
  | 'board';

export type EffectPrimitiveType =
  | 'damage'
  | 'damage_per_charge'
  | 'damage_combo_scaled'
  | 'multi_hit_damage'
  | 'chain_damage'
  | 'bonus_damage_if_shielded'
  | 'bonus_damage_per_status'
  | 'shatter_shield'
  | 'consume_markers_for_damage'
  | 'sacrifice_berries_for_damage'
  | 'heal'
  | 'add_mana'
  | 'remove_mana'
  | 'steal_mana'
  | 'transfer_mana'
  | 'add_berries'
  | 'consume_berries'
  | 'convert_gems'
  | 'convert_to_ally_element'
  | 'destroy_region'
  | 'destroy_row_col'
  | 'collect_region_2x2'
  | 'collect_region_3x2'
  | 'collect_element_gems'
  | 'shuffle_region'
  | 'freeze_gems'
  | 'lock_gems'
  | 'create_board_markers'
  | 'add_extra_moves'
  | 'increase_move_capacity'
  | 'apply_status'
  | 'cleanse_status'
  | 'add_shield'
  | 'add_charge'
  | 'swap_board_positions'
  | 'absorb_energy'
  | 'toggle_stance';

export type PassiveConditionElement =
  | GemCategory
  | 'ally_element'
  | 'enemy_element'
  | 'non_self_element';

export interface AbilityEffectDef {
  type: EffectPrimitiveType;
  target?: EffectTarget;
  amount?: number;
  hits?: number;
  element?: GemCategory;
  fromElement?: GemCategory;
  toElement?: GemCategory;
  status?: StatusType;
  duration?: number;
  durationUnit?: StatusDurationUnit;
  stackPolicy?: StatusStackPolicy;
  dispellable?: boolean;
  value?: number;
  maxStacks?: number;
  immediateMove?: boolean;
  regionSize?: number;
  collectOnDestroy?: boolean;
  markerType?: BoardMarkerType;
  stanceOnly?: 'offensive' | 'support';
}

export interface MonsterAbilityDef {
  name: string;
  description: string;
  primaryDescription?: string;
  secondaryDescription?: string;
  trigger: EffectTrigger;
  target: EffectTarget;
  effects: AbilityEffectDef[];
  animationType?:
    | 'projectile'
    | 'aoe_wave'
    | 'heal_aura'
    | 'shield_barrier'
    | 'mana_drain'
    | 'board_manip';
  soundCue?: 'fire' | 'water' | 'earth' | 'electric' | 'psychic' | 'support';
}

export interface MonsterPassiveDef {
  name: string;
  description: string;
  trigger: EffectTrigger;
  conditionElement?: PassiveConditionElement;
  effects: AbilityEffectDef[];
}

export interface MonsterEvolutionRules {
  monsterId: string;
  berriesRequired: number;
  movesRequired: number;
  evolutionBonusSummary?: string;
}

export type StrategicRole =
  | 'Atacante'
  | 'Controle'
  | 'Suporte'
  | 'Tanque'
  | 'Manipulador'
  | 'Velocista';

export type SpecialMechanicType =
  | 'stance_toggle'
  | 'marker_detonation'
  | 'shield_retaliation'
  | 'cross_color_reactor'
  | 'berry_sacrifice'
  | 'status_punisher';

export interface MonsterDefinition {
  id: string;
  name: string;
  element: ElementType;
  species: string;
  familyId?: string;
  stage: 1 | 2 | 3;
  evolvesFrom?: string;
  role: StrategicRole;
  archetype?: string;
  specialMechanic?: SpecialMechanicType;
  description: string;
  unlockedByDefault: boolean;
  manaCost: number;
  maxCharges: number;
  ability: MonsterAbilityDef;
  passive?: MonsterPassiveDef;
  evolution?: MonsterEvolutionRules;
  balanceVersion: string;
  tags: string[];
  skins: { id: string; name: string; primaryHue: string; accentHue: string }[];
  silhouetteType:
    | 'drake'
    | 'golem'
    | 'beast'
    | 'serpent'
    | 'rabbit'
    | 'aquatic'
    | 'kraken'
    | 'shell'
    | 'flora'
    | 'fungi'
    | 'avian'
    | 'astral'
    | 'phantom';
}

export interface MonsterDynamicCalculations {
  immediateDamage: number;
  immediateHeal: number;
  immediateShield: number;
  periodicDamagePerTick: number;
  periodicDuration: number;
  periodicTotalDamage: number;
  periodicFormula: string;
  maxPotentialDamage: number;
  maxPotentialFormula: string;
  damagePerMana: number;
  healPerMana: number;
  effectiveManaValue: number;
  chargesFormula: string;
  synergies: string[];
  countermeasures: string[];
  assumptions: string[];
  limitations: string[];
  /** Métricas do sistema universal de cooldown (§25/§26). */
  secondaryCooldownTurns?: number;
  secondaryDurationTurns?: number;
  secondaryDutyCycle?: number;
  secondaryUptime?: number;
  primaryDamage?: number;
  expectedDamagePerCycle?: number;
  expectedHealPerCycle?: number;
  turnsPerActivation?: number;
}

export interface MonsterInstance {
  instanceId: string;
  definitionId: string;
  currentMana: number;
  isEvolved: boolean;
  evolutionStage: 1 | 2 | 3;
  charges: number;
  timesCast: number;
  skinId?: string;
  lastPassiveTriggeredTurn?: number;
  stance?: 'offensive' | 'support';
  /**
   * Estado de ciclo de vida de cada habilidade não-primária deste monstro
   * (secundária e passiva). Serializável e determinístico (§11).
   */
  abilityStates?: AbilityRuntimeState[];
}

export type SelectionMode =
  | 'all_pick'
  | 'classic_draft'
  | 'snake_draft'
  | 'random'
  | 'custom';

export type GameMode =
  | 'classic_duel'
  | 'classic_draft'
  | 'free_for_all'
  | 'teams_2v2'
  | 'teams_3v3'
  | 'battle_royale'
  | 'coop_boss'
  | 'vs_ai'
  | 'training'
  | 'tournament'
  | 'custom';

export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type BotAgentArchetype =
  | 'attacker'
  | 'defensive'
  | 'stalling_specialist'
  | 'berry_specialist'
  | 'combo_specialist'
  | 'controller'
  | 'balanced'
  | 'tactical_search';

export type ManaOverflowPolicy = 'carry_over' | 'cap_at_zero';
export type EvolutionManaPolicy = 'preserve' | 'reset';

export interface MatchRulesConfig {
  mode: GameMode;
  selectionMode: SelectionMode;
  boardRows: number;
  boardCols: number;
  initialHp: number;
  secondPlayerHpBonus: number;
  monstersPerPlayer: number;
  movesPerTurn: number;
  turnTimeSeconds: number;
  evolutionBerriesCost: number;
  evolutionMovesCost: number;
  boostBerriesCost: number;
  boostMovesCost: number;
  boostManaAmount: number;
  comboBonusEnabled: boolean;
  maxExtraMovesPerTurn: number;
  manaOverflowPolicy: ManaOverflowPolicy;
  evolutionManaPolicy: EvolutionManaPolicy;
  stageId: string;
  stageEffectsEnabled: boolean;
  anomalyIds: string[];
  allowDuplicateMonsters: boolean;
  allowMirrorMatches?: boolean;
  allowDuplicateSpeciesAcrossPlayers?: boolean;
  allowSameElementAcrossPlayers?: boolean;
  allowSameElementInTeam: boolean;
  allySpeciesExclusivity?: boolean;
  classicDraftElementExclusivity?: boolean;
  requireFourDistinctElementsInDuel?: boolean;
  bannedMonsterIds: string[];
  antiFocusProtectionEnabled: boolean;
  aoeDamageMultiplier: number;
  maxTurnsLimit: number;
  maxCompletedRounds?: number;
  arenaFatigueStartRound?: number;
  arenaFatigueStepPct?: number;
  arenaFatigueFloorPct?: number;
  maxManualActionsPerTurn?: number;
  maxShieldCap?: number;
  animationSpeedMultiplier: number;
  bossId?: string;
  maxBerriesCap?: number;
  /**
   * Sistema universal de cooldown pós-efeito (decisão própria da TTApps —
   * NÃO é regra oficial do Plato). Desligar só é permitido em modos
   * personalizados explicitamente sinalizados na interface.
   */
  cooldownSystemEnabled?: boolean;
  /** Multiplicador de calibração para recargas secundárias (1 = padrão). */
  secondaryCooldownMultiplier?: number;
  /** Multiplicador de calibração para recargas passivas (1 = padrão). */
  passiveCooldownMultiplier?: number;
  /** Limite de ativações da mesma habilidade por cadeia de resolução. */
  maxAbilityActivationsPerChain?: number;
}

export interface PlayerBattleState {
  id: string;
  name: string;
  avatarId: string;
  isBot: boolean;
  botDifficulty?: AIDifficulty;
  botArchetype?: BotAgentArchetype;
  teamId: number;
  hp: number;
  maxHp: number;
  shield: number;
  berries: number;
  maxBerriesCap?: number;
  maxMovesPerTurn?: number;
  maxMoveCapacity?: number;
  availableMoves?: number;
  consumedMovesThisTurn?: number;
  extraMovesFromMatchesThisTurn?: number;
  extraMovesFromAbilitiesThisTurn?: number;
  blockedMovesThisTurn?: number;
  temporaryMoveCapacityBonus?: number;
  totalActionsExecutedThisTurn?: number;
  monsters: MonsterInstance[];
  statuses: ActiveStatus[];
  /** Livro-razão de habilidades (turno próprio, grupos compartilhados, anti-CC). */
  abilityLedger?: PlayerAbilityLedger;
  isEliminated: boolean;
  isConnected: boolean;
  consecutiveTargetedCount: number;
  consecutiveDefensiveCasts?: number;
  lastAttackerId?: string;
  selectedTargetId?: string;
  stats: {
    damageDealt: number;
    rawDamageDealt: number;
    effectiveHpDamageDealt: number;
    shieldDamageDealt: number;
    healingDone: number;
    effectiveHealingDone: number;
    overhealDone: number;
    shieldsGranted: number;
    shieldsConsumed: number;
    shieldsDecayed: number;
    netOffensivePressure: number;
    manaCollected: number;
    berriesCollected: number;
    abilitiesCast: number;
    evolutionsPerformed: number;
    boostsPerformed: number;
    extraMovesEarned: number;
    combosTriggered: number;
    /** Telemetria do sistema de cooldown (§25/§31). */
    abilityBlocks?: number;
    secondaryCasts?: number;
    passiveTriggers?: number;
    cooldownTicks?: number;
    effectTurns?: number;
    ccPrevented?: number;
  };
}

export interface CombatEventLog {
  id: string;
  turn: number;
  timestamp: number;
  type:
    | 'swap'
    | 'match'
    | 'cascade'
    | 'extra_move'
    | 'match_bonus'
    | 'mana_gain'
    | 'berry_gain'
    | 'no_mana_match'
    | 'skill_destroy'
    | 'skill_collect'
    | 'ability_cast'
    | 'passive_triggered'
    | 'damage'
    | 'heal'
    | 'shield'
    | 'status_applied'
    | 'evolve'
    | 'boost'
    | 'shuffle'
    | 'turn_change'
    | 'timer_expired'
    | 'boss_phase'
    | 'anomaly'
    | 'arena_fatigue'
    | 'marker_interaction'
    | 'elimination'
    | 'ability_blocked'
    | 'effect_applied'
    | 'effect_ended'
    | 'cooldown_started'
    | 'cooldown_ended'
    | 'ability_ready'
    | 'cc_protected'
    | 'game_over';
  actorId?: string;
  targetId?: string;
  monsterId?: string;
  amount?: number;
  element?: GemCategory;
  message: string;
  // Campos de rastreabilidade e auditoria (§4.1 & §19.3)
  actionId?: string;
  sourcePlayerId?: string;
  actingPlayerId?: string;
  recipientPlayerId?: string;
  sourceMonsterId?: string;
  recipientMonsterId?: string;
  tileCount?: number;
  resourceType?: 'mana' | 'berries';
  reason?: TileRemovalOrigin;
  cascadeIndex?: number;
  parentEventId?: string;
  beforeValue?: number;
  afterValue?: number;
  movesBefore?: number;
  movesAfter?: number;
  /** Rastreabilidade do sistema universal de cooldown (§11/§28). */
  abilityId?: string;
  abilityUnitId?: string;
  activationId?: string;
  effectRemaining?: number;
  cooldownRemaining?: number;
  cooldownTotal?: number;
  effectEndReason?: string;
}

/**
 * Passo de resolução para animação determinística no cliente.
 * O motor grava a trajetória (combinações, quedas e tabuleiro por etapa) e a
 * interface reproduz com tempo suficiente para o jogador compreender cada
 * evento — inclusive cascatas encadeadas (§17/§28).
 */
export type ResolutionStepKind =
  | 'swap'
  | 'match'
  | 'cascade'
  | 'board'
  | 'cast'
  | 'impact'
  | 'status'
  | 'banner';

export interface ResolutionStep {
  /** Ordem monotônica dentro da ação. */
  index: number;
  kind: ResolutionStepKind;
  /** Índice da cascata (1 = combinação da troca). */
  cascadeIndex?: number;
  /** Células afetadas, codificadas como `row * cols + col`. */
  cells?: number[];
  length?: number;
  shape?: MatchShape;
  category?: GemCategory;
  /**
   * Tabuleiro compacto após a etapa: `categories` (1 char por célula) +
   * separador `|` + `decor` (1 char por célula: 0 = livre, F = congelada,
   * L = selada, M = marcador).
   */
  boardEncoding?: string;
  label?: string;
  actorId?: string;
  targetId?: string;
  amount?: number;
  element?: GemCategory;
  /** Duração sugerida da etapa em ms (respeita multiplicador de velocidade). */
  durationMs?: number;
}

export type GameAction =
  | {
      type: 'SWAP_GEMS';
      actionId: string;
      playerId: string;
      from: BoardCoord;
      to: BoardCoord;
    }
  | {
      type: 'EVOLVE_MONSTER';
      actionId: string;
      playerId: string;
      monsterIndex: number;
    }
  | {
      type: 'BOOST_MONSTER';
      actionId: string;
      playerId: string;
      monsterIndex: number;
    }
  | {
      type: 'SELECT_TARGET';
      actionId: string;
      playerId: string;
      targetPlayerId: string;
    }
  | {
      type: 'END_TURN_TIMEOUT';
      actionId: string;
      playerId: string;
    }
  | {
      type: 'SURRENDER';
      actionId: string;
      playerId: string;
    };

export type ActionWindowPhase =
  | 'awaiting_action'
  | 'resolving_action'
  | 'transitioning'
  | 'expired'
  | 'finished';

export interface ActionWindow {
  matchId: string;
  playerId: string;
  turnNumber: number;
  actionWindowId: string;
  stateVersion: number;
  durationMs: number;
  openedAt: number;
  deadlineAt: number;
  phase: ActionWindowPhase;
}

export interface BattleState {
  matchId: string;
  seed: number;
  rngState: number;
  version: number;
  rules: MatchRulesConfig;
  board: GemTile[][];
  tileCounter: number;
  players: PlayerBattleState[];
  turnOrder: string[];
  activePlayerIndex: number;
  turnNumber: number;
  completedRounds: number;
  arenaHealShieldEffectivenessPct: number;
  isDraw?: boolean;
  movesRemaining: number;
  nextTurnBonusMoves: Record<string, number>;
  extraMovesFromMatchesThisTurn: number;
  extraMovesFromAbilitiesThisTurn: number;
  actionWindow: ActionWindow;
  status: 'waiting' | 'drafting' | 'playing' | 'paused' | 'finished';
  winnerIds: string[];
  winnerTeamId?: number;
  turnStartedAt: number;
  actionHistory: GameAction[];
  processedActionIds: string[];
  combatLog: CombatEventLog[];
  bossPhase?: number;
  bossNextAttackIntent?: string;
  /** Versão do motor e do conjunto de regras (replays/multiplayer, §30). */
  engineVersion?: string;
  rulesetVersion?: string;
  /** Trajetória de resolução da última ação, consumida pelas animações. */
  resolutionTrace?: ResolutionStep[];
}

export const DEFAULT_CLASSIC_RULES: MatchRulesConfig = {
  mode: 'classic_duel',
  selectionMode: 'all_pick',
  boardRows: 8,
  boardCols: 8,
  initialHp: 80,
  secondPlayerHpBonus: 5,
  monstersPerPlayer: 2,
  movesPerTurn: 2,
  turnTimeSeconds: 25,
  evolutionBerriesCost: 4,
  evolutionMovesCost: 1,
  boostBerriesCost: 4,
  boostMovesCost: 1,
  boostManaAmount: 4,
  comboBonusEnabled: false,
  maxExtraMovesPerTurn: 4,
  manaOverflowPolicy: 'carry_over',
  evolutionManaPolicy: 'preserve',
  stageId: 'classic_arena',
  stageEffectsEnabled: true,
  anomalyIds: [],
  allowDuplicateMonsters: false,
  allowDuplicateSpeciesAcrossPlayers: false,
  allowSameElementAcrossPlayers: true,
  allowSameElementInTeam: false,
  allySpeciesExclusivity: true,
  classicDraftElementExclusivity: true,
  bannedMonsterIds: [],
  antiFocusProtectionEnabled: true,
  aoeDamageMultiplier: 0.75,
  maxTurnsLimit: 48,
  maxCompletedRounds: 24,
  arenaFatigueStartRound: 13,
  arenaFatigueStepPct: 10,
  arenaFatigueFloorPct: 20,
  maxManualActionsPerTurn: 8,
  maxShieldCap: 24,
  animationSpeedMultiplier: 1,
  maxBerriesCap: 20,
  cooldownSystemEnabled: true,
  secondaryCooldownMultiplier: 1,
  passiveCooldownMultiplier: 1,
  maxAbilityActivationsPerChain: 1,
};
