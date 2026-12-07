/**
 * ============================================================================
 * MATCH MONSTERS — REGISTRO UNIVERSAL DE HABILIDADES
 * ----------------------------------------------------------------------------
 * Converte a definição declarativa do catálogo (`MonsterDefinition`) em
 * unidades de habilidade com ciclo de vida completo:
 *
 *   - primária  (recarrega por mana, sem cooldown adicional);
 *   - secundária (efeito complementar com cooldown pós-efeito);
 *   - passiva   (gatilho próprio, também com cooldown).
 *
 * Nenhuma criatura futura precisa de código novo: a derivação é automática a
 * partir de `ability.effects`, `passive.effects`, `passive.trigger` e das
 * tabelas de calibração de `uptimeMath.ts`.
 *
 * Overrides pontuais e auditáveis vivem em `abilityTuningOverrides.ts`.
 * ============================================================================
 */

import type { AbilityEffectDef, MonsterDefinition } from '../rules/types';
import { getMonsterById, getAllMonsters } from '../../content/monsters/catalog';
import { getMonsterFamilyId } from '../rules/selectionRules';
import {
  ABILITY_TUNING_OVERRIDES,
  type AbilityTuningOverride,
} from '../../content/monsters/abilityTuningOverrides';
import {
  PRIMARY_EFFECT_TYPES,
  classifyUnitCategory,
  computeEffectDurationTurns,
  computeEffectDurationUnit,
  derivedSharedGroup,
  estimateTotalPower,
  resolveCooldownTurns,
} from './uptimeMath';
import type {
  AbilityRuntimeState,
  AbilityStackingPolicy,
  AbilityUnitDefinition,
  AbilityUnitKind,
} from './lifecycleTypes';

/** Conjunto de unidades de um monstro (primária + secundária + passiva). */
export interface MonsterAbilityUnits {
  definitionId: string;
  familyId: string;
  name: string;
  primary: AbilityUnitDefinition;
  secondary?: AbilityUnitDefinition;
  passive?: AbilityUnitDefinition;
  units: AbilityUnitDefinition[];
}

/**
 * Cache por IDENTIDADE do objeto de definição (WeakMap).
 * Como o catálogo pode substituir uma definição em runtime (editor
 * administrativo), a chave é o próprio objeto — nunca o id — para evitar
 * qualquer possibilidade de valor derivado desatualizado.
 */
const registryCache = new WeakMap<MonsterDefinition, MonsterAbilityUnits>();

/** Compatibilidade: limpa cache de ids resolvidos dinamicamente. */
const idResolutionCache = new Map<string, MonsterAbilityUnits>();

export function invalidateAbilityRegistryCache(): void {
  idResolutionCache.clear();
}

function isPrimaryEffect(effect: AbilityEffectDef): boolean {
  return PRIMARY_EFFECT_TYPES.has(effect.type);
}

/** Aplica overrides de tuning sobre a lista de efeitos antes de fatiar. */
function applyOverride(
  def: MonsterDefinition,
  override: AbilityTuningOverride | undefined
): { primary: AbilityEffectDef[]; secondary: AbilityEffectDef[] } {
  const all = def.ability.effects;
  let primary = all.filter(isPrimaryEffect);
  let secondary = all.filter((eff) => !isPrimaryEffect(eff));

  if (override?.forcePrimaryStatuses?.length) {
    const forced = new Set(override.forcePrimaryStatuses);
    const moved = secondary.filter(
      (eff) => eff.type === 'apply_status' && eff.status && forced.has(eff.status)
    );
    if (moved.length > 0) {
      secondary = secondary.filter((eff) => !moved.includes(eff));
      primary = [...primary, ...moved];
    }
  }

  if (override?.forceSecondaryEffectTypes?.length) {
    const forced = new Set(override.forceSecondaryEffectTypes);
    const moved = primary.filter((eff) => forced.has(eff.type));
    if (moved.length > 0) {
      primary = primary.filter((eff) => !moved.includes(eff));
      secondary = [...moved, ...secondary];
    }
  }

  if (override?.omitSecondary) {
    return { primary: all, secondary: [] };
  }

  return { primary, secondary };
}

function buildUnit(params: {
  def: MonsterDefinition;
  familyId: string;
  kind: AbilityUnitKind;
  effects: AbilityEffectDef[];
  name: string;
  description: string;
  trigger: AbilityUnitDefinition['trigger'];
  override?: AbilityTuningOverride;
  kindKey: 'secondary' | 'passive';
}): AbilityUnitDefinition {
  const { def, familyId, kind, effects, name, description, trigger, override, kindKey } =
    params;

  const category = classifyUnitCategory(effects);
  const derivedDuration = computeEffectDurationTurns(effects);
  const durationOverride =
    kindKey === 'secondary'
      ? override?.secondary?.effectDurationTurns
      : override?.passive?.effectDurationTurns;
  const effectDurationTurns = Math.min(
    4,
    Math.max(0, durationOverride ?? derivedDuration)
  );

  // §22: passivas que geram recursos a cada turno não podem virar "permanentes".
  const categoryForCooldown =
    kind === 'passive' && category === 'offense' && effectDurationTurns === 0
      ? 'offense'
      : category;

  const powerScore = estimateTotalPower(effects);
  const cooldownOverride =
    kindKey === 'secondary'
      ? override?.secondary?.cooldownTurns
      : override?.passive?.cooldownTurns;

  const resolved = resolveCooldownTurns({
    category: categoryForCooldown,
    effectDurationTurns,
    powerScore,
  });
  const cooldownTurns = Math.max(
    0,
    cooldownOverride ?? resolved.cooldownTurns
  );

  const sharedOverride =
    kindKey === 'secondary'
      ? override?.secondary?.sharedCooldownGroup
      : override?.passive?.sharedCooldownGroup;
  const sharedCooldownGroup =
    sharedOverride === 'none'
      ? undefined
      : sharedOverride ?? derivedSharedGroup(category);

  const stackingPolicy: AbilityStackingPolicy =
    (kindKey === 'secondary'
      ? override?.secondary?.stackingPolicy
      : override?.passive?.stackingPolicy) ??
    (effectDurationTurns > 0 ? 'no_stack' : 'no_stack');

  const appliedStatusTypes = Array.from(
    new Set(
      effects
        .filter((e) => e.type === 'apply_status' && e.status)
        .map((e) => e.status!)
    )
  );

  const maxActivationsPerAction =
    (kindKey === 'secondary'
      ? override?.secondary?.maxActivationsPerAction
      : override?.passive?.maxActivationsPerAction) ?? 1;
  const maxActivationsPerTurn =
    (kindKey === 'secondary'
      ? override?.secondary?.maxActivationsPerTurn
      : override?.passive?.maxActivationsPerTurn) ?? 1;

  const abilityId = `${familyId}#${kindKey}`;

  return {
    unitId: `${def.id}#${kindKey}`,
    abilityId,
    familyId,
    kind,
    name,
    description,
    trigger,
    effects,
    category,
    powerScore,
    cooldownTurns,
    effectDurationTurns,
    effectDurationUnit: computeEffectDurationUnit(effects),
    cooldownStartsOn: effectDurationTurns > 0 ? 'effect_end' : 'resolution_complete',
    sharedCooldownGroup,
    stackingPolicy,
    maxActivationsPerAction,
    maxActivationsPerTurn,
    maxEffectDuration: Math.min(4, Math.max(effectDurationTurns, 1)),
    appliedStatusTypes,
    theoreticalUptime: effectDurationTurns > 0 ? resolved.theoreticalUptime : 0,
    minTurnsBetweenActivations: cooldownTurns + effectDurationTurns,
  };
}

function buildPrimaryUnit(
  def: MonsterDefinition,
  familyId: string,
  effects: AbilityEffectDef[]
): AbilityUnitDefinition {
  const appliedStatusTypes = Array.from(
    new Set(
      effects
        .filter((e) => e.type === 'apply_status' && e.status)
        .map((e) => e.status!)
    )
  );
  return {
    unitId: `${def.id}#primary`,
    abilityId: `${familyId}#primary`,
    familyId,
    kind: 'primary',
    name: def.ability.name,
    description: def.ability.primaryDescription ?? def.ability.description,
    trigger: 'mana_full',
    effects,
    category: 'offense',
    powerScore: estimateTotalPower(effects),
    // §3/§10: a primária recarrega por mana e não possui cooldown adicional.
    // Também não entra no limite "1 ativação por cadeia" (esse limite vale para
    // secundárias e passivas, §13).
    cooldownTurns: 0,
    effectDurationTurns: 0,
    effectDurationUnit: 'owner_turns',
    cooldownStartsOn: 'resolution_complete',
    stackingPolicy: 'no_stack',
    maxActivationsPerAction: 99,
    maxActivationsPerTurn: 99,
    maxEffectDuration: 0,
    appliedStatusTypes,
    theoreticalUptime: 0,
    minTurnsBetweenActivations: 0,
  };
}

/** Deriva (com cache) todas as unidades de habilidade de um monstro. */
export function getMonsterAbilityUnits(
  defOrId: MonsterDefinition | string
): MonsterAbilityUnits {
  const def = typeof defOrId === 'string' ? getMonsterById(defOrId) : defOrId;
  if (!def) {
    throw new Error(`Monstro desconhecido: ${String(defOrId)}`);
  }
  const cached = registryCache.get(def);
  if (cached) return cached;

  const familyId = getMonsterFamilyId(def);
  const override = ABILITY_TUNING_OVERRIDES[def.id];
  const { primary: primaryEffects, secondary: secondaryEffects } = applyOverride(
    def,
    override
  );

  const primary = buildPrimaryUnit(def, familyId, primaryEffects);
  const units: AbilityUnitDefinition[] = [primary];

  let secondary: AbilityUnitDefinition | undefined;
  if (secondaryEffects.length > 0) {
    secondary = buildUnit({
      def,
      familyId,
      kind: 'secondary',
      effects: secondaryEffects,
      name: 'Efeito Secundário',
      description: def.ability.secondaryDescription ?? '',
      trigger: 'mana_full',
      override,
      kindKey: 'secondary',
    });
    units.push(secondary);
  }

  let passive: AbilityUnitDefinition | undefined;
  if (def.passive) {
    passive = buildUnit({
      def,
      familyId,
      kind: 'passive',
      effects: def.passive.effects,
      name: def.passive.name,
      description: def.passive.description,
      trigger: def.passive.trigger,
      override,
      kindKey: 'passive',
    });
    units.push(passive);
  }

  const result: MonsterAbilityUnits = {
    definitionId: def.id,
    familyId,
    name: def.name,
    primary,
    secondary,
    passive,
    units,
  };
  registryCache.set(def, result);
  return result;
}

/** Todas as unidades de todos os monstros registrados (para docs/simulações). */
export function getAllAbilityUnits(): AbilityUnitDefinition[] {
  const all: AbilityUnitDefinition[] = [];
  for (const def of getAllMonsters()) {
    const units = getMonsterAbilityUnits(def);
    all.push(...units.units);
  }
  return all;
}

/** Cria o estado inicial de runtime de uma unidade para um monstro instanciado. */
export function createRuntimeState(params: {
  unit: AbilityUnitDefinition;
  ownerPlayerId: string;
  monsterInstanceId: string;
  monsterDefinitionId: string;
}): AbilityRuntimeState {
  const { unit, ownerPlayerId, monsterInstanceId, monsterDefinitionId } = params;
  return {
    unitId: unit.unitId,
    abilityId: unit.abilityId,
    familyId: unit.familyId,
    kind: unit.kind,
    ownerPlayerId,
    sourceMonsterInstanceId: monsterInstanceId,
    sourceMonsterDefinitionId: monsterDefinitionId,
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

/**
 * Garante que o monstro instanciado possua estados de runtime para todas as
 * unidades derivadas (inclusive após evolução/registro dinâmico).
 * Preserva estados existentes por `abilityId` de família (§23).
 */
export function syncMonsterAbilityStates(params: {
  states: AbilityRuntimeState[] | undefined;
  unitDef: MonsterAbilityUnits;
  ownerPlayerId: string;
  monsterInstanceId: string;
  monsterDefinitionId: string;
  /** `definitionId` anterior, quando houve evolução. */
  previousDefinitionId?: string;
}): AbilityRuntimeState[] {
  const {
    states,
    unitDef,
    ownerPlayerId,
    monsterInstanceId,
    monsterDefinitionId,
    previousDefinitionId,
  } = params;
  const existing = states ?? [];
  const next: AbilityRuntimeState[] = [];

  for (const unit of unitDef.units) {
    const byUnit = existing.find((s) => s.unitId === unit.unitId);
    if (byUnit) {
      next.push(byUnit);
      continue;
    }
    // §23: habilidade de mesma família preserva indisponibilidade na evolução.
    const byFamily =
      previousDefinitionId !== undefined
        ? existing.find(
            (s) =>
              s.familyId === unit.familyId &&
              s.kind === unit.kind &&
              s.abilityId === unit.abilityId
          )
        : undefined;
    if (byFamily) {
      next.push({
        ...byFamily,
        unitId: unit.unitId,
        sourceMonsterDefinitionId: monsterDefinitionId,
        effectDurationTurns: Math.max(byFamily.effectDurationTurns, unit.effectDurationTurns),
      });
      continue;
    }
    next.push(
      createRuntimeState({
        unit,
        ownerPlayerId,
        monsterInstanceId,
        monsterDefinitionId,
      })
    );
  }
  return next;
}

/** Busca o unitId de uma unidade pelo tipo. */
export function getUnitId(
  defOrId: MonsterDefinition | string,
  kind: AbilityUnitKind
): string | undefined {
  const units = getMonsterAbilityUnits(defOrId);
  return units.units.find((u) => u.kind === kind)?.unitId;
}

// ---------------------------------------------------------------------------
// Descrições derivadas (fonte única: as definições efetivamente usadas)
// ---------------------------------------------------------------------------

const STATUS_LABEL: Record<string, string> = {
  burn: 'Queimadura',
  poison: 'Veneno',
  regen: 'Regeneração',
  shield: 'Escudo',
  thorns: 'Espinhos',
  damage_reduction: 'Redução de Dano',
  damage_amp: 'Amplificação',
  curse: 'Maldição',
  sleep: 'Sono',
  stun: 'Atordoamento',
  silence: 'Silêncio',
  mana_block: 'Bloqueio de Mana',
  mana_drain: 'Dreno de Mana',
  evasion: 'Evasão',
  confusion: 'Confusão',
  immunity: 'Imunidade',
  charge: 'Carga',
  anti_heal: 'Corta-Cura',
};

/** Descrição curta e determinística de uma primitiva de efeito. */
export function describeEffect(effect: AbilityEffectDef): string {
  const amount = effect.amount ?? 0;
  const duration = effect.duration ?? 0;
  const value = effect.value ?? 0;
  switch (effect.type) {
    case 'damage':
      return `Causa ${amount} de dano`;
    case 'multi_hit_damage':
      return `Causa ${amount} de dano × ${effect.hits ?? 3} golpes`;
    case 'chain_damage':
      return `Causa ${amount} de dano (repique em área)`;
    case 'damage_per_charge':
      return `Causa ${amount} + ${value} por carga`;
    case 'damage_combo_scaled':
      return `Causa ${amount} + ${value} por combinação`;
    case 'bonus_damage_if_shielded':
      return `+${amount} de dano se o alvo tiver Escudo`;
    case 'shatter_shield':
      return `Estilhaça até ${amount} de Escudo`;
    case 'bonus_damage_per_status':
      return `+${amount} de dano por status negativo (máx. 3)`;
    case 'consume_markers_for_damage':
      return `Detona marcadores por ${amount} de dano cada`;
    case 'sacrifice_berries_for_damage':
      return `Sacrifica até ${amount} frutas por ${value} de dano cada`;
    case 'absorb_energy':
      return `Drena ${amount} de dano e cura ${value || Math.round(amount * 0.6)}`;
    case 'heal':
      return `Restaura ${amount} PV`;
    case 'add_shield':
      return `Concede ${amount} de Escudo`;
    case 'add_mana':
      return `Concede +${amount} de Mana`;
    case 'remove_mana':
      return `Remove ${amount} de Mana`;
    case 'steal_mana':
      return `Drena até ${amount} de Mana`;
    case 'transfer_mana':
      return `Transfere ${amount} de Mana`;
    case 'add_berries':
      return `Gera +${amount} Fruta(s)`;
    case 'consume_berries':
      return `Consome até ${amount} fruta(s)`;
    case 'add_extra_moves':
      return effect.immediateMove === false
        ? `Agenda +${amount} jogada(s) para o próximo turno`
        : `Concede +${amount} jogada(s)`;
    case 'increase_move_capacity':
      return `Aumenta a capacidade de jogadas em +${amount}`;
    case 'cleanse_status':
      return 'Purifica status negativos';
    case 'add_charge':
      return `Acumula +${amount} carga(s)`;
    case 'toggle_stance':
      return 'Alterna a postura';
    case 'apply_status':
      return `Aplica ${STATUS_LABEL[effect.status ?? ''] ?? effect.status} (${value || duration} por ${duration} turno(s))`;
    case 'convert_gems':
      return `Converte ${amount || 4} gemas`;
    case 'convert_to_ally_element':
      return `Converte ${amount || 2} gemas para o elemento aliado`;
    case 'collect_element_gems':
      return `Coleta ${amount || 3} gemas`;
    case 'collect_region_2x2':
      return 'Coleta uma região 2×2';
    case 'collect_region_3x2':
      return 'Coleta uma região 3×2';
    case 'destroy_region':
      return `Destrói uma região ${effect.regionSize ?? 3}×${effect.regionSize ?? 3}`;
    case 'destroy_row_col':
      return `Destrói ${amount || 1} linha(s)`;
    case 'shuffle_region':
      return 'Reorganiza uma região do tabuleiro';
    case 'freeze_gems':
      return `Congela ${amount || 4} gema(s) por ${duration || 1} turno(s)`;
    case 'lock_gems':
      return `Sela ${amount || 3} gema(s) por ${duration || 1} turno(s)`;
    case 'create_board_markers':
      return `Cria ${amount || 2} marcador(es)`;
    case 'swap_board_positions':
      return `Permuta ${amount || 4} peça(s)`;
    default:
      return effect.type;
  }
}

/** Resumo textual de uma unidade completa (usado em fichas e documentação). */
export function summarizeUnit(unit: AbilityUnitDefinition): string {
  const parts = unit.effects.map(describeEffect);
  const base = parts.length > 0 ? parts.join('; ') : 'Sem efeitos declarados';
  if (unit.effectDurationTurns > 0) {
    return `${base} — duração ${unit.effectDurationTurns} turno(s) próprios, cooldown ${unit.cooldownTurns} turno(s) após o efeito.`;
  }
  return `${base} — instantâneo, cooldown ${unit.cooldownTurns} turno(s) após a resolução.`;
}
