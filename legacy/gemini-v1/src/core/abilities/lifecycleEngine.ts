/**
 * ============================================================================
 * MATCH MONSTERS — MÁQUINA DE ESTADOS CENTRALIZADA (§4)
 * ----------------------------------------------------------------------------
 * DISPONÍVEL → ATIVAÇÃO → EFEITO ATIVO → ENCERRAMENTO → COOLDOWN → DISPONÍVEL
 *
 * Convenções temporais (§6, §7, §9):
 *  - o relógio é o TURNO PRÓPRIO COMPLETO do dono da habilidade;
 *  - efeitos persistentes: o cooldown só começa no encerramento do efeito;
 *  - efeitos instantâneos: o cooldown começa na resolução completa;
 *  - um cooldown NUNCA corre no mesmo turno em que começou a correr;
 *  - encerramento antecipado (purificação/consumo/remoção) inicia o cooldown
 *    INTEGRAL naquele momento — nunca devolve a habilidade a "disponível".
 *
 * Todas as funções são puras do ponto de vista de I/O: mutam apenas os objetos
 * de runtime recebidos e devolvem eventos descritivos para o log de combate.
 * ============================================================================
 */

import type {
  AbilityRuntimeState,
  AbilityUnitDefinition,
  ActivationCheck,
  ActivationContext,
  CrowdControlLedger,
  EffectEndReason,
  LifecycleEvent,
  PlayerAbilityLedger,
} from './lifecycleTypes';
import { CROWD_CONTROL_LIMITS } from './lifecycleTypes';

/** Cria um livro-razão vazio para um jogador. */
export function createPlayerAbilityLedger(): PlayerAbilityLedger {
  return {
    ownerTurnIndex: 0,
    currentChainId: 'chain_init',
    sharedCooldowns: {},
    crowdControl: {
      reductionsOnCurrentOwnerTurn: 0,
      pendingReductionReservations: 0,
    },
  };
}

/** Garante que o livro-razão exista (compatibilidade com estados antigos). */
export function ensurePlayerAbilityLedger(
  ledger: PlayerAbilityLedger | undefined
): PlayerAbilityLedger {
  if (!ledger) return createPlayerAbilityLedger();
  if (!ledger.crowdControl) {
    ledger.crowdControl = {
      reductionsOnCurrentOwnerTurn: 0,
      pendingReductionReservations: 0,
    };
  }
  if (!ledger.sharedCooldowns) ledger.sharedCooldowns = {};
  if (!ledger.currentChainId) ledger.currentChainId = 'chain_init';
  if (typeof ledger.ownerTurnIndex !== 'number') ledger.ownerTurnIndex = 0;
  return ledger;
}

/** Inicia uma nova cadeia de resolução (uma ação manual = uma cadeia, §13). */
export function beginResolutionChain(ledger: PlayerAbilityLedger, chainId: string): void {
  ledger.currentChainId = chainId;
}

/** Localiza o estado de runtime de uma unidade. */
export function findAbilityState(
  states: AbilityRuntimeState[] | undefined,
  unitId: string
): AbilityRuntimeState | undefined {
  return states?.find((s) => s.unitId === unitId);
}

/**
 * Avalia se uma unidade pode ser ativada AGORA (§4, Estado 1 e 2).
 * Não muta nada.
 */
export function evaluateActivation(params: {
  unit: AbilityUnitDefinition;
  state: AbilityRuntimeState;
  ledger: PlayerAbilityLedger;
  ctx: ActivationContext;
}): ActivationCheck {
  const { unit, state, ledger, ctx } = params;

  if (ctx.gameFinished) {
    return { allowed: false, reason: 'game_finished' };
  }
  if (ctx.ownerEliminated) {
    return { allowed: false, reason: 'owner_eliminated' };
  }
  // §10: a primária nunca é bloqueada por secundária em recarga.
  if (unit.kind === 'primary') {
    return { allowed: true };
  }
  if (ctx.silenced) {
    return { allowed: false, reason: 'silenced' };
  }

  if (state.phase === 'effect_active' || state.phase === 'closing') {
    return {
      allowed: false,
      reason: 'effect_active',
      detail: `Efeito ativo por mais ${state.effectRemainingTurns} turno(s) próprios.`,
    };
  }
  if (state.phase === 'cooldown' && state.remainingCooldown > 0) {
    return {
      allowed: false,
      reason: 'cooldown',
      detail: `Recarga: restam ${state.remainingCooldown} turno(s) próprios completos.`,
    };
  }

  // Limite por cadeia de resolução (§13)
  const chainCap = Math.min(
    Math.max(1, unit.maxActivationsPerAction),
    Math.max(1, ctx.maxActivationsPerChain ?? 99)
  );
  if (
    state.lastChainId === ctx.chainId &&
    state.activationsThisChain >= chainCap
  ) {
    return {
      allowed: false,
      reason: 'already_activated_this_chain',
      detail: 'Já ativada nesta cadeia de resolução.',
    };
  }

  // Limite por turno próprio
  if (
    state.lastActivatedOwnerTurn === ctx.ownerTurnIndex &&
    (state.activationsThisOwnerTurn ?? 0) >= Math.max(1, unit.maxActivationsPerTurn)
  ) {
    return {
      allowed: false,
      reason: 'activation_cap_reached',
      detail: 'Limite de ativações por turno atingido.',
    };
  }

  // Grupo compartilhado de cooldown (§18)
  if (unit.sharedCooldownGroup) {
    const group = ledger.sharedCooldowns[unit.sharedCooldownGroup];
    if (group && group.remainingCooldown > 0) {
      // §18: o grupo existe para impedir que DOIS monstros alternem efeitos
      // equivalentes. Passiva e secundária do MESMO monstro não se bloqueiam
      // (evita nerf invisível na própria criatura).
      const sameMonster =
        group.sourceMonsterInstanceId !== undefined &&
        group.sourceMonsterInstanceId === state.sourceMonsterInstanceId;
      if (!sameMonster) {
        return {
          allowed: false,
          reason: 'shared_cooldown',
          detail: `Grupo compartilhado [${unit.sharedCooldownGroup}] em recarga por ${group.remainingCooldown} turno(s).`,
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Executa a transição DISPONÍVEL → ATIVAÇÃO e reserva imediatamente a
 * habilidade, impedindo ativações simultâneas (§4, Estados 2 e 3).
 */
export function beginActivation(params: {
  unit: AbilityUnitDefinition;
  state: AbilityRuntimeState;
  ledger: PlayerAbilityLedger;
  ctx: ActivationContext;
}): LifecycleEvent[] {
  const { unit, state, ledger, ctx } = params;
  const events: LifecycleEvent[] = [];

  if (state.lastChainId !== ctx.chainId) {
    state.activationsThisChain = 0;
    state.lastChainId = ctx.chainId;
  }
  if (state.lastActivatedOwnerTurn !== ctx.ownerTurnIndex) {
    state.activationsThisOwnerTurn = 0;
  }

  state.activationId = `${unit.unitId}:t${ctx.ownerTurnIndex}:n${state.totalActivations + 1}`;
  state.activationOwnerTurn = ctx.ownerTurnIndex;
  state.lastActivatedOwnerTurn = ctx.ownerTurnIndex;
  state.activationsThisChain += 1;
  state.activationsThisOwnerTurn = (state.activationsThisOwnerTurn ?? 0) + 1;
  state.totalActivations += 1;
  state.trackedStatusIds = [];
  state.pendingEffectIds = [];

  // §30: modos personalizados podem calibrar a recarga; o valor efetivo fica
  // gravado no runtime para que o encerramento use exatamente o mesmo número.
  const multiplier =
    ctx.cooldownMultiplier === undefined || ctx.cooldownMultiplier <= 0
      ? 1
      : ctx.cooldownMultiplier;
  const effectiveCooldown = Math.max(
    0,
    Math.min(10, Math.round(unit.cooldownTurns * multiplier))
  );
  state.cooldownTurns = effectiveCooldown;

  events.push({
    kind: 'activated',
    unitId: unit.unitId,
    abilityId: unit.abilityId,
    ownerPlayerId: state.ownerPlayerId,
    ownerTurnIndex: ctx.ownerTurnIndex,
    activationId: state.activationId,
    duration: unit.effectDurationTurns,
    cooldown: effectiveCooldown,
  });

  if (unit.effectDurationTurns > 0) {
    state.phase = 'effect_active';
    state.effectRemainingTurns = Math.min(
      unit.maxEffectDuration || unit.effectDurationTurns,
      unit.effectDurationTurns
    );
    state.effectStartedOwnerTurn = ctx.ownerTurnIndex;
    state.remainingCooldown = 0;
    state.cooldownStartOwnerTurn = undefined;
  } else {
    // Efeito instantâneo: cooldown começa na resolução completa (§7).
    state.phase = 'cooldown';
    state.effectRemainingTurns = 0;
    state.remainingCooldown = effectiveCooldown;
    state.cooldownStartOwnerTurn = ctx.ownerTurnIndex;
    if (state.remainingCooldown <= 0) {
      state.phase = 'available';
    }
  }

  // §18: reserva o grupo compartilhado durante TODO o ciclo (efeito + recarga).
  // O número de turnos bloqueados é `duração + recarga` para efeitos
  // persistentes e `recarga` para instantâneos; como o turno da ativação não
  // sofre tick, subtraímos 1 no primeiro caso.
  if (unit.sharedCooldownGroup && unit.kind !== 'primary') {
    const blockedTurns =
      unit.effectDurationTurns > 0
        ? unit.effectDurationTurns + effectiveCooldown - 1
        : effectiveCooldown;
    const total = Math.max(0, blockedTurns);
    if (total > 0) {
      const current = ledger.sharedCooldowns[unit.sharedCooldownGroup];
      ledger.sharedCooldowns[unit.sharedCooldownGroup] = {
        remainingCooldown: Math.max(current?.remainingCooldown ?? 0, total),
        totalTurns: total,
        sourceUnitId: unit.unitId,
        sourceMonsterInstanceId: state.sourceMonsterInstanceId,
        sourceAbilityId: unit.abilityId,
        startOwnerTurn: ctx.ownerTurnIndex,
      };
    }
  }

  state.nextEligibleOwnerTurn =
    ctx.ownerTurnIndex +
    unit.effectDurationTurns +
    effectiveCooldown +
    (unit.effectDurationTurns > 0 ? 0 : 1);

  return events;
}

/** Registra o vínculo entre a ativação e um efeito pendente para turnos futuros. */
export function registerPendingEffect(params: {
  state: AbilityRuntimeState;
  unit: AbilityUnitDefinition;
  pendingId: string;
  turns?: number;
}): void {
  const { state, unit, pendingId, turns } = params;
  state.pendingEffectIds.push(pendingId);
  // §8: efeito pendente mantém a habilidade indisponível até ser efetivamente
  // aplicado e encerrado — nunca inicia o cooldown de forma antecipada.
  state.phase = 'effect_active';
  state.effectRemainingTurns = Math.max(1, turns ?? 1);
  state.remainingCooldown = 0;
  state.cooldownStartOwnerTurn = undefined;
  state.nextEligibleOwnerTurn =
    (state.activationOwnerTurn ?? 0) + state.effectRemainingTurns + unit.cooldownTurns + 1;
}

/** Associa status aplicados à ativação, para detectar encerramento precoce. */
export function trackAppliedStatus(
  state: AbilityRuntimeState,
  statusIds: string[]
): void {
  for (const id of statusIds) {
    if (id && !state.trackedStatusIds.includes(id)) {
      state.trackedStatusIds.push(id);
    }
  }
}

/**
 * Encerra o efeito persistente e inicia o cooldown INTEGRAL (§4 Estado 4, §9).
 * Idempotente: chamar fora de `effect_active` não faz nada.
 */
export function closeEffect(params: {
  unit: AbilityUnitDefinition;
  state: AbilityRuntimeState;
  ownerTurnIndex: number;
  reason: EffectEndReason;
}): LifecycleEvent[] {
  const { unit, state, ownerTurnIndex, reason } = params;
  if (state.phase !== 'effect_active' && state.phase !== 'closing') {
    return [];
  }
  const events: LifecycleEvent[] = [];
  state.phase = 'cooldown';
  state.effectRemainingTurns = 0;
  state.pendingEffectIds = [];
  state.trackedStatusIds = [];
  state.lastEffectEndedOwnerTurn = ownerTurnIndex;
  state.lastEffectEndReason = reason;
  state.cooldownStartOwnerTurn = ownerTurnIndex;
  // Usa a recarga EFETIVA gravada na ativação (modos personalizados podem
  // calibrar o multiplicador sem alterar a definição estática).
  state.remainingCooldown = Math.max(0, state.cooldownTurns || unit.cooldownTurns);
  state.nextEligibleOwnerTurn =
    ownerTurnIndex + state.remainingCooldown + 1;

  events.push({
    kind: 'effect_ended',
    unitId: unit.unitId,
    abilityId: unit.abilityId,
    ownerPlayerId: state.ownerPlayerId,
    ownerTurnIndex,
    reason,
    cooldown: state.remainingCooldown,
  });
  if (state.remainingCooldown > 0) {
    events.push({
      kind: 'cooldown_started',
      unitId: unit.unitId,
      abilityId: unit.abilityId,
      ownerPlayerId: state.ownerPlayerId,
      ownerTurnIndex,
      cooldown: state.remainingCooldown,
      remaining: state.remainingCooldown,
    });
  } else {
    state.phase = 'available';
    events.push({
      kind: 'cooldown_ended',
      unitId: unit.unitId,
      abilityId: unit.abilityId,
      ownerPlayerId: state.ownerPlayerId,
      ownerTurnIndex,
    });
  }
  return events;
}

/**
 * Tick de FIM de turno próprio do dono (§6).
 *  - efeitos persistentes decrementam e encerram ao chegar a zero;
 *  - cooldowns NUNCA decrementam no turno em que começaram a correr;
 *  - grupos compartilhados seguem a mesma convenção.
 */
export function tickOwnerTurnEnd(params: {
  states: AbilityRuntimeState[];
  unitLookup: (unitId: string) => AbilityUnitDefinition | undefined;
  ledger: PlayerAbilityLedger;
  ownerTurnIndex: number;
}): LifecycleEvent[] {
  const { states, unitLookup, ledger, ownerTurnIndex } = params;
  const events: LifecycleEvent[] = [];

  for (const state of states) {
    const unit = unitLookup(state.unitId);
    if (!unit) continue;

    if (state.phase === 'effect_active') {
      if (state.effectRemainingTurns > 0) {
        state.effectRemainingTurns -= 1;
      }
      if (state.effectRemainingTurns <= 0) {
        events.push(
          ...closeEffect({
            unit,
            state,
            ownerTurnIndex,
            reason: 'expiration',
          })
        );
      }
      continue;
    }

    if (state.phase === 'cooldown') {
      // Convenção §6: um cooldown nunca conta o turno em que começou.
      if (
        state.cooldownStartOwnerTurn !== undefined &&
        ownerTurnIndex > state.cooldownStartOwnerTurn
      ) {
        state.remainingCooldown = Math.max(0, state.remainingCooldown - 1);
        if (state.remainingCooldown === 0) {
          state.phase = 'available';
          events.push({
            kind: 'cooldown_ended',
            unitId: unit.unitId,
            abilityId: unit.abilityId,
            ownerPlayerId: state.ownerPlayerId,
            ownerTurnIndex,
          });
        }
      }
    }
  }

  // Grupos compartilhados de cooldown (§18)
  for (const [groupId, group] of Object.entries(ledger.sharedCooldowns)) {
    if (ownerTurnIndex > group.startOwnerTurn) {
      group.remainingCooldown = Math.max(0, group.remainingCooldown - 1);
    }
    if (group.remainingCooldown === 0) {
      delete ledger.sharedCooldowns[groupId];
    }
  }

  return events;
}

/** Marca bloqueios de ativação no runtime para auditoria (§28). */
export function markBlocked(
  state: AbilityRuntimeState,
  reason: NonNullable<ActivationCheck['reason']>
): void {
  state.blockedActivations += 1;
  state.lastBlockReason = reason;
}

/**
 * Reverte uma ativação que não produziu nenhum efeito (por exemplo, Escudo já
 * no teto). Sem isso a habilidade seria cobrada por uma ativação vazia, o que
 * violaria o princípio de custo proporcional ao benefício real (§14).
 */
export function rollbackNoOpActivation(
  state: AbilityRuntimeState,
  unit: AbilityUnitDefinition,
  ledger?: PlayerAbilityLedger
): void {
  state.phase = 'available';
  state.remainingCooldown = 0;
  state.cooldownStartOwnerTurn = undefined;
  state.effectRemainingTurns = 0;
  state.effectStartedOwnerTurn = undefined;
  state.pendingEffectIds = [];
  state.trackedStatusIds = [];
  state.activationId = undefined;
  state.activationOwnerTurn = undefined;
  state.activationsThisChain = Math.max(0, state.activationsThisChain - 1);
  state.activationsThisOwnerTurn = Math.max(
    0,
    (state.activationsThisOwnerTurn ?? 0) - 1
  );
  state.totalActivations = Math.max(0, state.totalActivations - 1);
  state.nextEligibleOwnerTurn = undefined;
  if (ledger && unit.sharedCooldownGroup) {
    const group = ledger.sharedCooldowns[unit.sharedCooldownGroup];
    if (group && group.sourceUnitId === unit.unitId) {
      delete ledger.sharedCooldowns[unit.sharedCooldownGroup];
    }
  }
  void unit;
}

// ---------------------------------------------------------------------------
// Proteções coletivas contra CC lock (§17)
// ---------------------------------------------------------------------------

export interface MoveReductionPlan {
  /** Redução efetivamente permitida. */
  allowed: number;
  /** Redução solicitada pelas fontes. */
  requested: number;
  /** Verdadeiro quando a proteção coletiva impediu a redução. */
  protectedByGuard: boolean;
  /** Verdadeiro quando o limite por turno foi aplicado. */
  clamped: boolean;
  reason?: string;
}

/**
 * Aplica os limites coletivos de controle antes de reduzir jogadas.
 * Regras clássicas: máximo 1 jogada por turno, nunca zerar as ações básicas,
 * proteção no turno próprio seguinte, proteção compartilhada entre fontes.
 */
export function planMoveReduction(params: {
  ledger: PlayerAbilityLedger;
  ownerTurnIndex: number;
  requested: number;
  baseMoves: number;
}): MoveReductionPlan {
  const { ledger, ownerTurnIndex, requested, baseMoves } = params;
  const cc = ledger.crowdControl;
  const clampedRequest = Math.max(0, requested);

  if (clampedRequest === 0) {
    return {
      allowed: 0,
      requested: 0,
      protectedByGuard: false,
      clamped: false,
    };
  }

  if (cc.protectedOwnerTurn === ownerTurnIndex) {
    return {
      allowed: 0,
      requested: clampedRequest,
      protectedByGuard: true,
      clamped: false,
      reason: 'Proteção coletiva contra controle (turno seguinte protegido).',
    };
  }

  const alreadyApplied = cc.reductionsOnCurrentOwnerTurn ?? 0;
  const hardCap = CROWD_CONTROL_LIMITS.maxMovesRemovedPerTurn;
  const availableBudget = Math.max(0, hardCap - alreadyApplied);
  const floorBudget = Math.max(
    0,
    baseMoves - CROWD_CONTROL_LIMITS.minMovesAfterControl
  );
  const allowed = Math.min(clampedRequest, availableBudget, floorBudget);

  return {
    allowed,
    requested: clampedRequest,
    protectedByGuard: allowed < clampedRequest && availableBudget === 0,
    clamped: allowed < clampedRequest,
    reason:
      allowed < clampedRequest
        ? `Limite coletivo de controle aplicado (${allowed}/${clampedRequest} jogadas).`
        : undefined,
  };
}

/** Registra que o jogador sofreu controle e arma a proteção do turno seguinte. */
export function registerMoveReduction(
  ledger: PlayerAbilityLedger,
  ownerTurnIndex: number,
  applied: number
): void {
  if (applied <= 0) return;
  const cc = ledger.crowdControl;
  cc.reductionsOnCurrentOwnerTurn = (cc.reductionsOnCurrentOwnerTurn ?? 0) + applied;
  cc.lastReductionOwnerTurn = ownerTurnIndex;
  // §17: proteção no turno próprio imediatamente seguinte.
  cc.protectedOwnerTurn = ownerTurnIndex + 1;
}

/**
 * Reserva o limite de controle para um efeito PENDENTE que só será aplicado no
 * próximo turno do alvo (§17: "efeitos pendentes deverão reservar corretamente
 * o limite de controle do turno afetado").
 */
export function reservePendingMoveReduction(
  ledger: PlayerAbilityLedger
): boolean {
  const cc = ledger.crowdControl;
  if ((cc.pendingReductionReservations ?? 0) >= CROWD_CONTROL_LIMITS.maxMovesRemovedPerTurn) {
    return false;
  }
  cc.pendingReductionReservations = (cc.pendingReductionReservations ?? 0) + 1;
  return true;
}

/** Consome a reserva quando a penalidade pendente é efetivamente aplicada. */
export function consumePendingMoveReduction(ledger: PlayerAbilityLedger): void {
  const cc = ledger.crowdControl;
  cc.pendingReductionReservations = Math.max(
    0,
    (cc.pendingReductionReservations ?? 0) - 1
  );
}

/** Limita a duração de bloqueio de mana e silenciamento (§17). */
export function clampDenialDuration(
  status: 'mana_block' | 'silence',
  requestedTurns: number
): number {
  const cap =
    status === 'mana_block'
      ? CROWD_CONTROL_LIMITS.maxManaBlockTurns
      : CROWD_CONTROL_LIMITS.maxSilenceTurns;
  return Math.max(1, Math.min(cap, requestedTurns));
}

/**
 * Verifica se uma nova negação de recurso é permitida, respeitando grupos
 * compartilhados e janelas de imunidade do afetado (§17, §18).
 */
export function canApplyResourceDenial(params: {
  ledger: PlayerAbilityLedger;
  ownerTurnIndex: number;
  status: 'mana_block' | 'silence' | 'mana_drain' | 'anti_heal';
}): { allowed: boolean; reason?: string } {
  const { ledger, ownerTurnIndex, status } = params;
  const cc = ledger.crowdControl;
  if (status === 'mana_block') {
    if (
      cc.manaBlockImmuneUntilOwnerTurn !== undefined &&
      ownerTurnIndex <= cc.manaBlockImmuneUntilOwnerTurn
    ) {
      return {
        allowed: false,
        reason: 'Bloqueio de mana bloqueado pela proteção anti-CC.',
      };
    }
  }
  if (status === 'silence') {
    if (
      cc.silenceImmuneUntilOwnerTurn !== undefined &&
      ownerTurnIndex <= cc.silenceImmuneUntilOwnerTurn
    ) {
      return {
        allowed: false,
        reason: 'Silenciamento bloqueado pela proteção anti-CC.',
      };
    }
  }
  return { allowed: true };
}

/** Registra a aplicação de negação de recurso e arma a imunidade seguinte. */
export function registerResourceDenial(
  ledger: PlayerAbilityLedger,
  ownerTurnIndex: number,
  status: 'mana_block' | 'silence' | 'mana_drain' | 'anti_heal'
): void {
  const cc = ledger.crowdControl;
  if (status === 'mana_block') {
    cc.lastManaBlockOwnerTurn = ownerTurnIndex;
    cc.manaBlockImmuneUntilOwnerTurn = ownerTurnIndex + 1;
  } else if (status === 'silence') {
    cc.lastSilenceOwnerTurn = ownerTurnIndex;
    cc.silenceImmuneUntilOwnerTurn = ownerTurnIndex + 1;
  }
}

/** Reinicia contadores por turno próprio no INÍCIO do turno do jogador. */
export function beginOwnerTurn(ledger: PlayerAbilityLedger): void {
  ledger.ownerTurnIndex += 1;
  ledger.crowdControl.reductionsOnCurrentOwnerTurn = 0;
  ledger.crowdControl.pendingReductionReservations = 0;
  if (
    ledger.crowdControl.protectedOwnerTurn !== undefined &&
    ledger.ownerTurnIndex > ledger.crowdControl.protectedOwnerTurn
  ) {
    ledger.crowdControl.protectedOwnerTurn = undefined;
  }
}

/** Estado legível para a interface (§26). */
export type AbilityUiState = 'available' | 'effect_active' | 'cooldown' | 'blocked';

export interface AbilityUiView {
  unitId: string;
  kind: AbilityUnitDefinition['kind'];
  name: string;
  category: string;
  state: AbilityUiState;
  /** Turnos restantes do efeito (0 quando não há efeito ativo). */
  effectRemainingTurns: number;
  /** Turnos restantes de recarga. */
  remainingCooldown: number;
  cooldownTurns: number;
  effectDurationTurns: number;
  theoreticalUptime: number;
  nextEligibleOwnerTurn?: number;
  blockedReason?: string;
  detail: string;
}

function describeEffectState(state: AbilityRuntimeState): string {
  if (state.phase === 'effect_active') {
    return `Efeito ativo — ${state.effectRemainingTurns} turno(s) restante(s). Recarga de ${state.cooldownTurns} turno(s) começa APÓS o encerramento.`;
  }
  if (state.phase === 'cooldown') {
    return `Em recarga — restam ${state.remainingCooldown} turno(s) próprios completos.`;
  }
  return 'Disponível.';
}

/** Converte o runtime em visão de interface. */
export function toAbilityUiView(params: {
  unit: AbilityUnitDefinition;
  state: AbilityRuntimeState;
}): AbilityUiView {
  const { unit, state } = params;
  const uiState: AbilityUiState =
    state.phase === 'effect_active'
      ? 'effect_active'
      : state.phase === 'cooldown'
      ? 'cooldown'
      : 'available';
  return {
    unitId: unit.unitId,
    kind: unit.kind,
    name: unit.name,
    category: unit.category,
    state: uiState,
    effectRemainingTurns: state.effectRemainingTurns,
    remainingCooldown: state.remainingCooldown,
    cooldownTurns: state.cooldownTurns || unit.cooldownTurns,
    effectDurationTurns: unit.effectDurationTurns,
    theoreticalUptime: unit.theoreticalUptime,
    nextEligibleOwnerTurn: state.nextEligibleOwnerTurn,
    blockedReason: state.lastBlockReason,
    detail: describeEffectState(state),
  };
}

/** Telemetria por unidade, consumida por simulações e relatórios (§25, §31). */
export function collectRuntimeTelemetry(states: AbilityRuntimeState[]): {
  unitId: string;
  phase: AbilityRuntimeState['phase'];
  activations: number;
  blocked: number;
  remainingCooldown: number;
  effectRemainingTurns: number;
}[] {
  return states.map((s) => ({
    unitId: s.unitId,
    phase: s.phase,
    activations: s.totalActivations,
    blocked: s.blockedActivations,
    remainingCooldown: s.remainingCooldown,
    effectRemainingTurns: s.effectRemainingTurns,
  }));
}
