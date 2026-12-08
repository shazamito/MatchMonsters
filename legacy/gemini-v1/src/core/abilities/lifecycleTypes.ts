/**
 * ============================================================================
 * MATCH MONSTERS — SISTEMA UNIVERSAL DE CICLO DE VIDA DE HABILIDADES
 * ----------------------------------------------------------------------------
 * Este módulo define os tipos canônicos usados por todo o motor para controlar
 * frequência, duração, disponibilidade, recarga e acumulação de habilidades.
 *
 * Máquina de estados central (§4):
 *
 *   DISPONÍVEL → ATIVAÇÃO → EFEITO ATIVO → ENCERRAMENTO → COOLDOWN → DISPONÍVEL
 *
 * Regra fundamental (§2): o cooldown de uma habilidade que produz efeito
 * duradouro SÓ começa depois do encerramento completo do efeito. Durante a
 * vigência do efeito a habilidade permanece indisponível e o cooldown NÃO corre.
 *
 * Unidade temporal (§6): turnos próprios completos do proprietário da
 * habilidade. Nada de gemas, combos, cascatas, jogadas extras, evoluções,
 * boosts ou turnos de terceiros.
 *
 * IMPORTANTE: tudo aqui é serializável (JSON puro) e determinístico, para
 * funcionar em persistência, replays, reconexão e multiplayer autoritativo.
 * ============================================================================
 */

import type {
  AbilityEffectDef,
  EffectTrigger,
  StatusDurationUnit,
  StatusStackPolicy,
  StatusType,
} from '../rules/types';

/** Tipos de unidade de habilidade conforme §3 (separação entre habilidades). */
export type AbilityUnitKind = 'primary' | 'secondary' | 'passive' | 'reaction';

/**
 * Fases da máquina de estados (§4). `activating` é transiente e nunca é
 * persistida entre operações — existe para impedir reentrância durante a
 * resolução da própria ativação (§13).
 */
export type AbilityLifecyclePhase =
  | 'available'
  | 'activating'
  | 'effect_active'
  | 'closing'
  | 'cooldown';

/** Quando o cooldown começa (§11). */
export type CooldownStartPolicy = 'effect_end' | 'resolution_complete';

/** Categorias de poder usadas para calibrar cooldown e uptime (§14–§16). */
export type AbilityPowerCategory =
  | 'offense'
  | 'dot'
  | 'sustain'
  | 'mitigation'
  | 'control'
  | 'denial'
  | 'immunity'
  | 'resource'
  | 'tempo'
  | 'board'
  | 'utility';

/**
 * Grupos compartilhados de cooldown (§18). Impedem que dois monstros alternem
 * habilidades equivalentes para manter disponibilidade permanente.
 */
export type SharedCooldownGroupId =
  | 'cc_action_reduction'
  | 'mana_denial'
  | 'sustain_regen'
  | 'immunity_window'
  | 'heavy_mitigation'
  | 'extra_actions'
  | 'resource_burst'
  | 'board_control';

/** Política de acumulação explícita por unidade de habilidade (§19). */
export type AbilityStackingPolicy =
  | 'no_stack'
  | 'ignore_if_present'
  | 'replace_if_stronger'
  | 'max_value'
  | 'stack_up_to_cap';

/** Motivos de encerramento de efeito (§4, Estado 4 e §9). */
export type EffectEndReason =
  | 'expiration'
  | 'consumed'
  | 'purified'
  | 'destroyed'
  | 'removed'
  | 'cancelled'
  | 'target_eliminated'
  | 'condition_met'
  | 'replaced';

/** Motivos de bloqueio de ativação, para log auditável (§28). */
export type AbilityBlockReason =
  | 'effect_active'
  | 'cooldown'
  | 'shared_cooldown'
  | 'already_activated_this_chain'
  | 'activation_cap_reached'
  | 'silenced'
  | 'owner_eliminated'
  | 'condition_not_met'
  | 'game_finished';

/**
 * Definição ESTÁTICA de uma unidade de habilidade, derivada de `MonsterDefinition`.
 * Nunca é mutada durante a partida.
 */
export interface AbilityUnitDefinition {
  /** Identidade estável dentro da forma: `${monsterId}#secondary`. */
  unitId: string;
  /** Identidade lógica da habilidade (preservada entre evoluções da família). */
  abilityId: string;
  /** Identidade de família evolutiva (ex.: `familia_salamandra#secondary`). */
  familyId: string;
  kind: AbilityUnitKind;
  name: string;
  description: string;
  trigger: EffectTrigger;
  /** Efeitos resolvidos por esta unidade. */
  effects: AbilityEffectDef[];
  /** Categoria dominante de poder (governa cooldown/uptime). */
  category: AbilityPowerCategory;
  /** Score heurístico de poder por ativação (orçamento matemático, §14/§25). */
  powerScore: number;
  /** Cooldown integral, em turnos próprios completos. */
  cooldownTurns: number;
  /** Duração do efeito persistente em turnos próprios (0 = instantâneo). */
  effectDurationTurns: number;
  /** Unidade de duração herdada dos status aplicados. */
  effectDurationUnit: StatusDurationUnit;
  cooldownStartsOn: CooldownStartPolicy;
  sharedCooldownGroup?: SharedCooldownGroupId;
  stackingPolicy: AbilityStackingPolicy;
  /** Limite de ativações por cadeia de resolução (padrão 1, §13). */
  maxActivationsPerAction: number;
  /** Limite de ativações por turno próprio (padrão 1, §13). */
  maxActivationsPerTurn: number;
  /** Teto absoluto de duração — nenhuma habilidade fica ativa indefinidamente (§8). */
  maxEffectDuration: number;
  /** Status aplicados por esta unidade (usados para detectar encerramento). */
  appliedStatusTypes: StatusType[];
  /** Uptime máximo teórico = duração / (duração + cooldown), §15. */
  theoreticalUptime: number;
  /** Intervalo mínimo entre ativações, em turnos próprios. */
  minTurnsBetweenActivations: number;
}

/**
 * ESTADO ATUAL de uma habilidade pertencente a um monstro instanciado.
 * Serializável e versionável.
 */
export interface AbilityRuntimeState {
  unitId: string;
  abilityId: string;
  familyId: string;
  kind: AbilityUnitKind;
  ownerPlayerId: string;
  /** `instanceId` do monstro dono (estável entre evoluções). */
  sourceMonsterInstanceId: string;
  /** `definitionId` do monstro no momento da última ativação. */
  sourceMonsterDefinitionId: string;
  phase: AbilityLifecyclePhase;
  /** Identificador único da ativação em curso (auditoria, §28). */
  activationId?: string;
  /** Turno próprio (índice do dono) em que a ativação ocorreu. */
  activationOwnerTurn?: number;
  /** Turnos próprios restantes de efeito persistente. */
  effectRemainingTurns: number;
  /** Turno próprio em que o efeito começou. */
  effectStartedOwnerTurn?: number;
  /** Efeitos pendentes para turnos futuros (§8). */
  pendingEffectIds: string[];
  /** Status rastreados no alvo que pertencem a esta ativação. */
  trackedStatusIds: string[];
  /** Cooldown integral configurado. */
  cooldownTurns: number;
  /** Cooldown restante em turnos próprios completos. */
  remainingCooldown: number;
  /** Turno próprio a partir do qual o cooldown passou a correr. */
  cooldownStartOwnerTurn?: number;
  /** Último turno próprio em que a unidade ficou elegível. */
  nextEligibleOwnerTurn?: number;
  lastActivatedOwnerTurn?: number;
  lastEffectEndedOwnerTurn?: number;
  lastEffectEndReason?: EffectEndReason;
  /** Contador de ativações dentro da cadeia de resolução corrente. */
  activationsThisChain: number;
  /** Contador de ativações dentro do turno próprio corrente. */
  activationsThisOwnerTurn?: number;
  lastChainId?: string;
  totalActivations: number;
  blockedActivations: number;
  lastBlockReason?: AbilityBlockReason;
  /** Espelho da definição no momento da ativação (para UI/serialização). */
  effectDurationTurns: number;
}

/** Livro-razão de habilidades por jogador (grupos compartilhados + CC). */
export interface PlayerAbilityLedger {
  /** Índice do turno próprio do jogador. Incrementa no início de cada turno dele. */
  ownerTurnIndex: number;
  /** Cadeia de resolução corrente (uma ação manual = uma cadeia). */
  currentChainId: string;
  /** Grupos compartilhados ativos (§18). */
  sharedCooldowns: Record<
    string,
    {
      remainingCooldown: number;
      totalTurns: number;
      sourceUnitId: string;
      /** Monstro dono da ativação que reservou o grupo. */
      sourceMonsterInstanceId?: string;
      sourceAbilityId: string;
      startOwnerTurn: number;
    }
  >;
  /** Proteções coletivas contra CC lock (§17). */
  crowdControl: CrowdControlLedger;
}

/**
 * Proteções coletivas contra CC lock (§17).
 * Regras clássicas:
 *  - no máximo 1 jogada básica removida por turno, cumulativamente;
 *  - nunca remover as duas ações básicas;
 *  - após sofrer redução, proteção no turno próprio imediatamente seguinte;
 *  - a proteção é compartilhada entre todos os monstros/aliados.
 */
export interface CrowdControlLedger {
  /** Turno próprio em que o jogador sofreu a última redução de jogadas. */
  lastReductionOwnerTurn?: number;
  /** Turno próprio no qual o jogador está protegido contra nova redução. */
  protectedOwnerTurn?: number;
  /** Reduções já aplicadas no turno próprio corrente. */
  reductionsOnCurrentOwnerTurn: number;
  /** Turno próprio em que o jogador sofreu bloqueio de mana por último. */
  lastManaBlockOwnerTurn?: number;
  /** Turno próprio em que o jogador sofreu silenciamento por último. */
  lastSilenceOwnerTurn?: number;
  /** Turno próprio até o qual o jogador é imune a bloqueio de mana. */
  manaBlockImmuneUntilOwnerTurn?: number;
  /** Turno próprio até o qual o jogador é imune a novo silenciamento. */
  silenceImmuneUntilOwnerTurn?: number;
  /** Reduções pendentes reservadas para turnos futuros. */
  pendingReductionReservations: number;
}

/** Limites clássicos de controle coletivo (§17). Valores oficiais da TTApps. */
export const CROWD_CONTROL_LIMITS = {
  /** Máximo de jogadas básicas removidas cumulativamente no mesmo turno. */
  maxMovesRemovedPerTurn: 1,
  /** Piso absoluto de jogadas após controle — nunca zera as duas ações. */
  minMovesAfterControl: 1,
  /** Duração máxima de bloqueio de mana, em turnos do afetado. */
  maxManaBlockTurns: 2,
  /** Duração máxima de silenciamento, em turnos do afetado. */
  maxSilenceTurns: 2,
  /** Cobertura máxima de controle severo (sono/atordoamento) no tempo. */
  maxSevereControlUptime: 0.2,
} as const;

/** Resultado de uma tentativa de ativação. */
export interface ActivationCheck {
  allowed: boolean;
  reason?: AbilityBlockReason;
  detail?: string;
}

/** Contexto determinístico para avaliar disponibilidade. */
export interface ActivationContext {
  /** Índice do turno próprio do dono. */
  ownerTurnIndex: number;
  /** Cadeia de resolução corrente. */
  chainId: string;
  /** Verdadeiro quando o dono está silenciado (habilidades não-mana). */
  silenced: boolean;
  /** Verdadeiro quando o dono foi eliminado. */
  ownerEliminated: boolean;
  /** Verdadeiro quando a partida já terminou. */
  gameFinished: boolean;
  /**
   * Limite de ativações da mesma habilidade por cadeia de resolução (§13).
   * Ausente = limite da própria definição da unidade.
   */
  maxActivationsPerChain?: number;
  /**
   * Multiplicador de calibração do cooldown para modos personalizados
   * (§30). 1 = valor padrão do modo clássico.
   */
  cooldownMultiplier?: number;
}

/**
 * Evento de ciclo de vida devolvido pelas funções do motor de cooldown.
 * O `battleEngine` converte cada evento em uma entrada auditável do log (§28).
 */
export interface LifecycleEvent {
  kind:
    | 'activated'
    | 'effect_applied'
    | 'effect_ended'
    | 'cooldown_started'
    | 'cooldown_ended'
    | 'blocked'
    | 'ready';
  unitId: string;
  abilityId: string;
  ownerPlayerId: string;
  ownerTurnIndex: number;
  activationId?: string;
  duration?: number;
  cooldown?: number;
  remaining?: number;
  reason?: EffectEndReason | AbilityBlockReason | string;
}

/** Entrada de telemetria por unidade, usada por simulações e relatórios (§25/§31). */
export interface AbilityTelemetry {
  unitId: string;
  abilityId: string;
  ownerPlayerId: string;
  activations: number;
  blocked: number;
  /** Turnos próprios com efeito ativo. */
  turnsWithEffectActive: number;
  /** Turnos próprios em cooldown. */
  turnsInCooldown: number;
  /** Turnos próprios observados (base do uptime observado). */
  observedOwnerTurns: number;
  totalEffectTurns: number;
  totalCooldownTurns: number;
}
