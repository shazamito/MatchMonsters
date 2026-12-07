/**
 * ============================================================================
 * MATCH MONSTERS — OVERRIDES DE CALIBRAÇÃO DE HABILIDADES
 * ----------------------------------------------------------------------------
 * O sistema universal (`core/abilities/abilityRegistry.ts`) deriva cooldown,
 * duração e grupos compartilhados AUTOMATICAMENTE para todas as criaturas.
 *
 * Este arquivo existe apenas para decisões DELIBERADAS e documentadas em que a
 * derivação automática não representa a identidade estratégica do monstro.
 * Toda entrada aqui precisa de justificativa matemática e deve aparecer em
 * `docs/POWER_BUDGET.md`.
 *
 * REGRA: nunca use este arquivo para "desligar" o sistema de cooldown.
 * `cooldownTurns` só pode ser sobrescrito para uma unidade cujo poder real já
 * tenha sido avaliado; valores menores exigem justificativa de orçamento.
 * ============================================================================
 */

import type {
  AbilityStackingPolicy,
  SharedCooldownGroupId,
} from '../../core/abilities/lifecycleTypes';
import type { StatusType } from '../../core/rules/types';

export interface AbilityUnitTuning {
  /** Sobrescreve o cooldown derivado (turnos próprios completos). */
  cooldownTurns?: number;
  /** Sobrescreve a duração persistente derivada (turnos próprios). */
  effectDurationTurns?: number;
  /** Grupo compartilhado explícito. Use `'none'` para desativar o derivado. */
  sharedCooldownGroup?: SharedCooldownGroupId | 'none';
  stackingPolicy?: AbilityStackingPolicy;
  maxActivationsPerAction?: number;
  maxActivationsPerTurn?: number;
}

export interface AbilityTuningOverride {
  /** Justificativa obrigatória (aparece na documentação de auditoria). */
  rationale: string;
  secondary?: AbilityUnitTuning;
  passive?: AbilityUnitTuning;
  /** Remove a unidade secundária (efeito está integrado à primária). */
  omitSecondary?: boolean;
  /** Move status listados para o payload primário (exceções de identidade). */
  forcePrimaryStatuses?: StatusType[];
  /** Move primitivas listadas para o payload secundário. */
  forceSecondaryEffectTypes?: string[];
}

export const ABILITY_TUNING_OVERRIDES: Record<string, AbilityTuningOverride> = {
  // -------------------------------------------------------------------------
  // Casos em que o efeito secundário é INDISSOCIÁVEL da primária.
  // Cindrake acumula cargas via passiva `turn_start` e a primária já consome a
  // carga no cálculo de dano; criar uma secundária artificial duplicaria o
  // ganho de carga (violaria §8 e §13).
  // -------------------------------------------------------------------------
  cindrake: {
    rationale:
      'A carga térmica é acumulada pela passiva de início de turno e consumida pela primária `damage_per_charge`. Não existe efeito secundário independente — qualquer unidade extra duplicaria o ganho de carga.',
    omitSecondary: true,
  },
  electroo: {
    rationale:
      'O escalonamento por combinações (+3 por combo) é resolvido dentro da própria primária `damage_combo_scaled`. A "secundária" descrita no catálogo é uma explicação da fórmula, não um efeito autônomo; criar unidade separada duplicaria o bônus.',
    omitSecondary: true,
  },

  // -------------------------------------------------------------------------
  // Tanques: o Escudo de identidade permanece na secundária, mas com cooldown
  // reduzido para 2 turnos porque a capacidade total já é limitada pelo teto
  // global de Escudo (`maxShieldCap`) e pelo decaimento de 20% por turno (§21).
  // -------------------------------------------------------------------------
  shelloo: {
    rationale:
      'Tanque de identidade: Escudo 7 é a defesa central. Cooldown 2 (em vez de 3) mantém a fantasia de muralha sem permitir renovação durante o efeito, pois o Escudo decai 20% por turno e é limitado pelo teto de 24.',
    secondary: { cooldownTurns: 2 },
  },
  tidalguard: {
    rationale:
      'Idem Shelloo: Escudo 9 é a defesa de identidade do tanque; cooldown 2 com teto de Escudo e decaimento natural.',
    secondary: { cooldownTurns: 2 },
  },
  titanrock: {
    rationale:
      'Idem Shelloo: Escudo 11 de identidade, limitado pelo teto global de 24 e pelo decaimento de 20%.',
    secondary: { cooldownTurns: 2 },
  },
  pebblor: {
    rationale:
      'Idem Shelloo: Escudo 8 de identidade, limitado pelo teto global de 24 e pelo decaimento de 20%.',
    secondary: { cooldownTurns: 2 },
  },
};
