/**
 * ============================================================================
 * MATCH MONSTERS — MATEMÁTICA DE UPTIME, POWER BUDGET E CALIBRAÇÃO
 * ----------------------------------------------------------------------------
 * Fonte única de verdade para:
 *  - classificação de poder de cada primitiva de efeito;
 *  - estimativa de poder por ativação (orçamento matemático);
 *  - derivação de cooldown proporcional ao poder (§14);
 *  - uptime máximo teórico = duração / (duração + cooldown) (§15);
 *  - cooldown necessário para um uptime desejado (§15).
 *
 * Nenhuma habilidade define cooldown "na mão": todo cooldown é derivado aqui a
 * partir da categoria de poder e da duração do efeito, com overrides explícitos
 * e documentados em `abilityTuningOverrides.ts`.
 * ============================================================================
 */

import type {
  AbilityEffectDef,
  StatusDurationUnit,
  StatusType,
} from '../rules/types';
import type {
  AbilityPowerCategory,
  SharedCooldownGroupId,
} from './lifecycleTypes';

/**
 * Categorias de política usadas para calibrar cooldown e uptime.
 * `denial` e `immunity` são subcategorias de controle/mitigação com faixas
 * próprias (§16: bloqueio de mana 15–30%, imunidade 10–25%).
 */
export type PolicyCategory = AbilityPowerCategory;

/**
 * Faixas iniciais de uptime por categoria (§16). O cooldown é calculado para
 * atingir o TOPO da faixa: o limite superior ainda garante janela real de
 * contrajogabilidade, enquanto o limite inferior tornaria as habilidades
 * excessivamente burocráticas em partidas com 25s por ação.
 */
export const UPTIME_TARGETS: Record<
  PolicyCategory,
  {
    /** Uptime alvo (limite superior documentado da §16). */
    target: number;
    /** Faixa documentada (mínimo, máximo) usada nos relatórios. */
    band: [number, number];
    /** Cooldown mínimo absoluto para efeitos persistentes. */
    minPersistentCooldown: number;
    /** Cooldown mínimo absoluto para efeitos instantâneos. */
    minInstantCooldown: number;
    /** Rótulo humano. */
    label: string;
  }
> = {
  control: {
    target: 0.2,
    band: [0.1, 0.2],
    minPersistentCooldown: 4,
    minInstantCooldown: 3,
    label: 'Controle severo (sono/atordoamento)',
  },
  immunity: {
    target: 0.25,
    band: [0.1, 0.25],
    minPersistentCooldown: 3,
    minInstantCooldown: 3,
    label: 'Imunidade e evasão',
  },
  denial: {
    target: 0.3,
    band: [0.15, 0.3],
    minPersistentCooldown: 3,
    minInstantCooldown: 3,
    label: 'Negação de recurso (bloqueio de mana/silêncio/dreno)',
  },
  mitigation: {
    target: 0.4,
    band: [0.25, 0.4],
    minPersistentCooldown: 2,
    minInstantCooldown: 2,
    label: 'Escudos e mitigação forte',
  },
  sustain: {
    target: 0.4,
    band: [0.25, 0.4],
    minPersistentCooldown: 2,
    minInstantCooldown: 2,
    label: 'Regeneração e cura periódica',
  },
  dot: {
    target: 0.4,
    band: [0.2, 0.4],
    minPersistentCooldown: 2,
    minInstantCooldown: 2,
    label: 'Dano periódico (queimadura/veneno/maldição)',
  },
  tempo: {
    target: 0.4,
    band: [0.2, 0.4],
    minPersistentCooldown: 2,
    minInstantCooldown: 3,
    label: 'Tempo/ações (jogadas adicionais)',
  },
  resource: {
    target: 0,
    band: [0, 0],
    minPersistentCooldown: 2,
    minInstantCooldown: 2,
    label: 'Geração de recursos (mana/frutas)',
  },
  board: {
    target: 0,
    band: [0, 0],
    minPersistentCooldown: 1,
    minInstantCooldown: 1,
    label: 'Manipulação de tabuleiro',
  },
  offense: {
    target: 0.5,
    band: [0.4, 0.6],
    minPersistentCooldown: 1,
    minInstantCooldown: 1,
    label: 'Bônus ofensivo',
  },
  utility: {
    target: 0.3,
    band: [0.2, 0.4],
    minPersistentCooldown: 2,
    minInstantCooldown: 2,
    label: 'Utilidade (purificação, cargas, postura)',
  },
};

/** Status que caracterizam negação de recurso. */
const DENIAL_STATUSES: ReadonlySet<StatusType> = new Set<StatusType>([
  'mana_block',
  'silence',
  'mana_drain',
]);

/** Status que caracterizam proteção absoluta. */
const IMMUNITY_STATUSES: ReadonlySet<StatusType> = new Set<StatusType>([
  'immunity',
  'evasion',
]);

/** Tipos de efeito que compõem o payload OFENSIVO primário (§3). */
export const PRIMARY_EFFECT_TYPES: ReadonlySet<string> = new Set([
  'damage',
  'multi_hit_damage',
  'chain_damage',
  'damage_per_charge',
  'damage_combo_scaled',
  'bonus_damage_if_shielded',
  'shatter_shield',
  'bonus_damage_per_status',
  'consume_markers_for_damage',
  'sacrifice_berries_for_damage',
  'absorb_energy',
  'toggle_stance',
  'add_charge',
]);

/**
 * Classifica uma primitiva de efeito na categoria de poder dominante.
 * A ordem de precedência em `CATEGORY_PRIORITY` corresponde ao
 * "mais restritivo vence".
 */
export function classifyEffect(effect: AbilityEffectDef): PolicyCategory {
  switch (effect.type) {
    case 'damage':
    case 'multi_hit_damage':
    case 'chain_damage':
    case 'damage_per_charge':
    case 'damage_combo_scaled':
    case 'bonus_damage_if_shielded':
    case 'shatter_shield':
    case 'bonus_damage_per_status':
    case 'consume_markers_for_damage':
    case 'sacrifice_berries_for_damage':
    case 'absorb_energy':
      return 'offense';
    case 'apply_status': {
      const st = effect.status;
      if (!st) return 'utility';
      if (st === 'sleep' || st === 'stun') return 'control';
      if (DENIAL_STATUSES.has(st)) return 'denial';
      if (IMMUNITY_STATUSES.has(st)) return 'immunity';
      if (
        st === 'burn' ||
        st === 'poison' ||
        st === 'curse' ||
        st === 'anti_heal'
      ) {
        return 'dot';
      }
      if (st === 'regen') return 'sustain';
      if (
        st === 'shield' ||
        st === 'thorns' ||
        st === 'damage_reduction' ||
        st === 'damage_amp'
      ) {
        return 'mitigation';
      }
      return 'utility';
    }
    case 'heal':
      return 'sustain';
    case 'add_shield':
      return 'mitigation';
    case 'cleanse_status':
      return 'utility';
    case 'add_mana':
    case 'remove_mana':
    case 'steal_mana':
    case 'transfer_mana':
    case 'add_berries':
    case 'consume_berries':
      return 'resource';
    case 'add_extra_moves':
    case 'increase_move_capacity':
      return 'tempo';
    case 'convert_gems':
    case 'convert_to_ally_element':
    case 'destroy_region':
    case 'destroy_row_col':
    case 'collect_region_2x2':
    case 'collect_region_3x2':
    case 'collect_element_gems':
    case 'shuffle_region':
    case 'freeze_gems':
    case 'lock_gems':
    case 'create_board_markers':
    case 'swap_board_positions':
      return 'board';
    default:
      return 'utility';
  }
}

/** Peso de poder de cada primitiva, em Universal Power (UP). */
export function estimateEffectPower(effect: AbilityEffectDef): number {
  const amount = effect.amount ?? 0;
  const duration = Math.max(0, effect.duration ?? 0);
  const value = effect.value ?? 0;
  switch (effect.type) {
    case 'damage':
      return amount;
    case 'multi_hit_damage': {
      const hits = effect.hits ?? 3;
      return hits * amount + Math.max(0, hits - 1) * 0.35;
    }
    case 'chain_damage':
      return amount * 1.07;
    case 'damage_per_charge':
      return amount + 1.33 * value;
    case 'damage_combo_scaled':
      return amount + 1.15 * value;
    case 'bonus_damage_if_shielded':
      return amount * 0.55;
    case 'shatter_shield':
      return amount * 0.7;
    case 'bonus_damage_per_status':
      return amount * 1.8;
    case 'consume_markers_for_damage':
      return amount * 2.2;
    case 'sacrifice_berries_for_damage':
      return amount * value * 0.5;
    case 'absorb_energy':
      return amount + (effect.value ?? Math.round(amount * 0.6)) * 0.92;
    case 'heal':
      return amount * 0.92;
    case 'add_shield':
      return amount * 0.95;
    case 'add_mana':
      return amount * 1.65;
    case 'remove_mana':
    case 'steal_mana':
      return amount * 1.2;
    case 'transfer_mana':
      return amount * 1.4;
    case 'add_berries':
      return amount * 1.35;
    case 'consume_berries':
      return amount * 0.8;
    case 'add_extra_moves':
      return amount * (effect.immediateMove === false ? 4.2 : 5.0);
    case 'increase_move_capacity':
      return amount * 4.4;
    case 'cleanse_status':
      return 3.2;
    case 'add_charge':
      return amount * 2.0;
    case 'toggle_stance':
      return 1.5;
    case 'apply_status': {
      const st = effect.status;
      if (!st) return 0;
      if (st === 'burn' || st === 'poison' || st === 'curse') {
        return value * discountedDuration(duration) * 0.85;
      }
      if (st === 'regen') return value * discountedDuration(duration) * 0.85;
      if (st === 'sleep' || st === 'stun') return duration * 4.5;
      if (st === 'silence') return duration * 4.0;
      if (st === 'mana_block') return duration * 4.2;
      if (st === 'mana_drain') return duration * 2.6;
      if (st === 'immunity') return duration * 6.0;
      if (st === 'evasion') return Math.max(1, effect.duration ?? 1) * 4.0;
      if (st === 'thorns') return value * discountedDuration(duration) * 0.55;
      if (st === 'damage_reduction') {
        return (value / 100) * 9 * discountedDuration(duration);
      }
      if (st === 'damage_amp') return (value / 100) * 8 * discountedDuration(duration);
      if (st === 'anti_heal') return duration * 1.4;
      if (st === 'confusion') return duration * 1.6;
      if (st === 'shield') return value * 0.95;
      return duration;
    }
    case 'convert_gems':
    case 'convert_to_ally_element': {
      const count = amount || 4;
      return count * 1.05 + count * 0.22;
    }
    case 'collect_element_gems': {
      const count = amount || 3;
      return count * 1.05 + count * 0.2;
    }
    case 'collect_region_2x2':
      return 4 * 1.25;
    case 'collect_region_3x2':
      return 6 * 1.25;
    case 'destroy_region': {
      const size = effect.regionSize ?? 3;
      const cells = size * size;
      return cells * (effect.collectOnDestroy ? 0.78 : 0.24);
    }
    case 'destroy_row_col': {
      const rows = amount || 1;
      return rows * 8 * (effect.collectOnDestroy ? 0.78 : 0.24);
    }
    case 'shuffle_region':
      return 3.0;
    case 'freeze_gems':
      return (amount || 4) * 0.8 + duration * 2;
    case 'lock_gems':
      return (amount || 3) * 0.9 + duration * 2.4;
    case 'create_board_markers':
      return (amount || 2) * 1.5 + duration * 0.6;
    case 'swap_board_positions':
      return (amount || 4) * 0.8;
    default:
      return 0;
  }
}

/** Fator de desconto temporal com retornos decrescentes (gamma = 0.8). */
export function discountedDuration(durationTurns: number): number {
  const gamma = 0.8;
  let sum = 0;
  for (let t = 1; t <= Math.max(0, durationTurns); t++) {
    sum += Math.pow(gamma, t);
  }
  return Number(sum.toFixed(3));
}

/** Soma de poder de uma lista de efeitos. */
export function estimateTotalPower(effects: AbilityEffectDef[]): number {
  let total = 0;
  for (const eff of effects) {
    total += estimateEffectPower(eff) * (eff.stanceOnly ? 0.5 : 1);
  }
  return Number(total.toFixed(2));
}

/** Duração persistente máxima de uma lista de efeitos (turnos próprios). */
export function computeEffectDurationTurns(effects: AbilityEffectDef[]): number {
  let duration = 0;
  for (const eff of effects) {
    if (eff.type === 'apply_status') {
      duration = Math.max(duration, eff.duration ?? 2);
    } else if (
      eff.type === 'freeze_gems' ||
      eff.type === 'lock_gems' ||
      eff.type === 'create_board_markers'
    ) {
      duration = Math.max(duration, eff.duration ?? 1);
    }
  }
  return duration;
}

/** Unidade de duração dominante dos efeitos persistentes. */
export function computeEffectDurationUnit(
  effects: AbilityEffectDef[]
): StatusDurationUnit {
  for (const eff of effects) {
    if (eff.type === 'apply_status' && eff.durationUnit) {
      return eff.durationUnit;
    }
  }
  return 'owner_turns';
}

/** Ordem de precedência: a categoria mais restritiva define o cooldown. */
const CATEGORY_PRIORITY: readonly PolicyCategory[] = [
  'control',
  'immunity',
  'denial',
  'mitigation',
  'sustain',
  'dot',
  'tempo',
  'resource',
  'board',
  'offense',
  'utility',
];

export function classifyUnitCategory(effects: AbilityEffectDef[]): PolicyCategory {
  const found = new Set<PolicyCategory>();
  for (const eff of effects) {
    found.add(classifyEffect(eff));
  }
  for (const cat of CATEGORY_PRIORITY) {
    if (found.has(cat)) return cat;
  }
  return 'utility';
}

/** Uptime máximo teórico = duração / (duração + cooldown) (§15). */
export function theoreticalUptime(
  durationTurns: number,
  cooldownTurns: number
): number {
  if (durationTurns <= 0) return 0;
  const total = durationTurns + Math.max(0, cooldownTurns);
  if (total <= 0) return 0;
  return Number((durationTurns / total).toFixed(4));
}

/** Cooldown mínimo para atingir um uptime desejado (§15). */
export function requiredCooldownForUptime(
  durationTurns: number,
  desiredUptime: number
): number {
  if (durationTurns <= 0) return 0;
  const clamped = Math.min(0.95, Math.max(0.01, desiredUptime));
  return Math.ceil(durationTurns * (1 / clamped - 1));
}

/**
 * Resolve o cooldown integral de uma unidade de habilidade.
 *
 * Efeitos persistentes seguem §15 (duração + uptime alvo).
 * Efeitos instantâneos seguem §14 (categoria + poder por ativação).
 */
export function resolveCooldownTurns(params: {
  category: PolicyCategory;
  effectDurationTurns: number;
  powerScore: number;
}): { cooldownTurns: number; theoreticalUptime: number } {
  const { category, effectDurationTurns, powerScore } = params;
  const policy = UPTIME_TARGETS[category];

  if (effectDurationTurns > 0) {
    const uptimeGoal = policy.target > 0 ? policy.target : 0.35;
    const derived = requiredCooldownForUptime(effectDurationTurns, uptimeGoal);
    const cooldownTurns = Math.min(
      6,
      Math.max(policy.minPersistentCooldown, derived)
    );
    return {
      cooldownTurns,
      theoreticalUptime: theoreticalUptime(effectDurationTurns, cooldownTurns),
    };
  }

  const base = policy.minInstantCooldown;
  const scoreBump = powerScore >= 16 ? 2 : powerScore >= 9 ? 1 : 0;
  const cooldownTurns = Math.min(5, Math.max(1, base + scoreBump));
  return { cooldownTurns, theoreticalUptime: 0 };
}

/**
 * Duty cycle efetivo de uma habilidade secundária instanciada, usado pelo
 * módulo de balanceamento para não contar poder como se a habilidade estivesse
 * sempre disponível (§25).
 *
 *  - efeito persistente: fração do tempo com efeito ativo = duração/(duração+cd);
 *  - efeito instantâneo: probabilidade de estar disponível na janela de cast
 *    = turnosPorAtivação/(turnosPorAtivação+cooldown).
 */
export function secondaryDutyCycle(params: {
  effectDurationTurns: number;
  cooldownTurns: number;
  turnsPerActivation: number;
}): number {
  const { effectDurationTurns, cooldownTurns, turnsPerActivation } = params;
  const turns = Math.max(1, turnsPerActivation);
  const cooldown = Math.max(0, cooldownTurns);
  if (effectDurationTurns > 0) {
    const cycle = effectDurationTurns + cooldown;
    return cycle <= 0
      ? 1
      : Number(Math.min(1, effectDurationTurns / cycle).toFixed(4));
  }
  if (cooldown <= 0) return 1;
  return Number(Math.min(1, turns / (turns + cooldown)).toFixed(4));
}

/**
 * Grupos compartilhados derivados automaticamente da categoria (§18).
 * Impede que dois monstros alternem habilidades equivalentes.
 */
export function derivedSharedGroup(
  category: PolicyCategory
): SharedCooldownGroupId | undefined {
  switch (category) {
    case 'control':
      return 'cc_action_reduction';
    case 'denial':
      return 'mana_denial';
    case 'immunity':
      return 'immunity_window';
    case 'mitigation':
      return 'heavy_mitigation';
    case 'sustain':
      return 'sustain_regen';
    case 'tempo':
      return 'extra_actions';
    case 'resource':
      return 'resource_burst';
    case 'board':
      return 'board_control';
    default:
      return undefined;
  }
}
