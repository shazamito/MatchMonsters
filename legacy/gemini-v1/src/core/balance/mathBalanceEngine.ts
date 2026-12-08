import {
  AbilityEffectDef,
  MonsterDefinition,
  StrategicRole,
} from '../rules/types';
import { getMonsterAbilityUnits } from '../abilities/abilityRegistry';
import { secondaryDutyCycle } from '../abilities/uptimeMath';

/**
 * ============================================================================
 * MATCH MONSTERS — MOTOR PERMANENTE DE BALANCEAMENTO MATEMÁTICO PROPORCIONAL
 * ============================================================================
 * Fundamentação teórica (§1–§11):
 * 1. Escala Universal de Poder (UP - Unidades de Poder):
 *    1.00 UP = 1 ponto de dano imediato em alvo único (1,25% de HP_max = 80).
 * 2. Curva de Custo-Benefício com Retornos Decrescentes:
 *    P_permitido(C_eff, Estágio) = K_stage * (C_eff ^ alpha)
 *    onde K_1 = 2.05 (Estágio 1), K_2 = 2.70 (Estágio 2), alpha = 1.06.
 * 3. Índice Evolutivo (IE):
 *    IE = Eficiência(Estágio 2) / Eficiência(Estágio 1)
 *    Faixa de equilíbrio estrutural: [1.22, 1.45] (alvo central: ~1.32x).
 * 4. Normalização pela Vida Máxima (HP_max = 80):
 *    Dano Relativo = Dano_Efetivo / 80
 *    Limite de Dano Explosivo por Ativação (Burst Cap): <= 30% de HP_max (24 UP).
 * 5. Controle de Ciclos de Recursos:
 *    Custo Líquido de Mana = Mana_Nominal - Devolução_Esperada_Própria.
 */

export const BASELINE_MAX_HP = 80;
export const BERRY_SPAWN_PROBABILITY = 0.13; // 13,0% para Frutas; 17,4% para cada um dos 5 elementos (soma = 100%)
export const ELEMENT_SPAWN_PROBABILITY = 0.174;

export const POWER_CONVERSION_WEIGHTS = {
  // Ofensivos
  directDamagePerPoint: 1.0,
  multiHitBonusPerExtraHit: 0.35,
  chainSecondaryMultiplier: 0.35,
  expectedChargesForScaling: 1.33, // E[c / (1 + 0.25*(c-1))] com c_médio = 1.5
  expectedCombosForScaling: 1.15, // E[k / (1 + 0.25*(k-1))] com k_médio = 1.25
  dotTemporalDiscountGamma: 0.8, // desconto temporal por turno (sobrevivência/purificação)
  curseVulnerabilityBonusPerTurn: 0.9,

  // Defensivos e Sustentação
  directHealPerPoint: 0.92,
  regenDiscountFactor: 0.85,
  shieldPerPoint: 0.95,
  cleanseFlatValue: 2.6,
  thornsPerPointTurn: 0.95,
  damageReductionPerPctTurn: 0.095,
  damageAmpPerPctTurn: 0.105,
  evasionPerStack: 3.4,
  immunityPerTurn: 4.2,

  // Economia de Recursos e Ações
  selfManaRefundPerPoint: 1.65,
  allyManaGrantPerPoint: 1.5,
  enemyManaRemovePerPoint: 1.25,
  manaStealTotalPerPoint: 2.05, // drena até N no total e transfere ao aliado
  berryPerUnit: 1.35, // 4 frutas + 1 jogada -> evolução/boost
  extraMoveImmediate: 5.0, // E[valor de 1 jogada extra imediata]
  extraMoveNextTurn: 4.2, // E[valor de 1 jogada extra no turno seguinte]
  moveCapacityIncrease: 4.8, // aumento de capacidade máxima (1x ao evoluir)
  chargeAddedFlat: 1.1,

  // Controle Adversário (CC) e Tabuleiro
  hardCcSleepStunPerTurn: 4.5, // bloqueia 1 slot de jogada mantendo mínimo 1
  softCcSilenceManaBlockPerTurn: 3.2,
  confusionPerTurn: 1.4,
  freezeGemPerTileTurn: 0.5,
  lockGemPerTileTurn: 0.5,
  convertGemPerTile: 1.05,
  collectElementGemPerTile: 1.05,
  destroyRegionPerTileNoCollect: 0.24,
  destroyRegionPerTileWithCollect: 0.78,
  boardMarkerPerTile: 0.75,
  swapBoardPerPair: 0.3,
} as const;

export const COST_BENEFIT_CURVE_PARAMS = {
  stage1CoefficientK: 2.05,
  stage2CoefficientK: 2.7,
  exponentAlpha: 1.06,
  passiveBudgetStage1: 2.0,
  passiveBudgetStage2: 2.8,
  targetEfficiencyStage1: 2.45, // UP por unidade de custo efetivo (incluindo passiva)
  targetEfficiencyStage2: 3.22, // UP por unidade de custo efetivo (IE ~ 1.31x)
  maxAcceptableCurveDeviationPct: 18, // +-18% em relação à curva central
  minEvolutionaryIndex: 1.18,
  maxEvolutionaryIndex: 1.48,
  burstDamageRatioThreshold: 0.28, // alerta se > 28% da vida máxima em 1 conjuração
} as const;

/**
 * Fator médio de disponibilidade do catálogo, usado para converter o orçamento
 * NOMINAL da curva em orçamento ESPERADO (§25).
 *
 * Medido sobre as 60 formas com o sistema universal de cooldown ativo:
 * razão média entre poder esperado (secundária ponderada pelo duty cycle e
 * passiva ponderada pela recarga) e poder nominal. Recalibrar sempre que o
 * catálogo ou as tabelas de `UPTIME_TARGETS` mudarem — a medição é reportada
 * em `docs/BUFF_UPTIME.md` e em `docs/SIMULATION_REPORT.md`.
 */
export const CATALOG_MEAN_FREQUENCY_FACTOR = 0.795;

/**
 * Calcula o fator acumulado de um efeito periódico (DoT / HoT) com desconto temporal gamma^t.
 */
export function computeDiscountedDurationFactor(durationTurns: number): number {
  const gamma = POWER_CONVERSION_WEIGHTS.dotTemporalDiscountGamma;
  let sum = 0;
  const T = Math.max(1, durationTurns);
  for (let t = 1; t <= T; t++) {
    sum += Math.pow(gamma, t);
  }
  return Number(sum.toFixed(3));
}

/**
 * Função de retornos decrescentes para escalonamento de cargas, combos e bônus aditivos (§6).
 */
export function applyDiminishingReturns(
  linearCount: number,
  dampeningCoefficient = 0.25
): number {
  if (linearCount <= 0) return 0;
  if (linearCount <= 1) return linearCount;
  return linearCount / (1 + dampeningCoefficient * (linearCount - 1));
}

export interface MonsterMathEvaluation {
  monsterId: string;
  name: string;
  stage: 1 | 2 | 3;
  role: StrategicRole;
  nominalManaCost: number;
  expectedSelfManaRefundPerCast: number;
  effectiveManaCost: number;
  allowedAbilityPower: number;
  allowedTotalPowerBudget: number;
  estimatedAbilityPower: number;
  estimatedPassivePowerPerCycle: number;
  estimatedTotalPower: number;
  offensivePowerUP: number;
  defensivePowerUP: number;
  utilityAndControlPowerUP: number;
  resourceEconomyPowerUP: number;
  efficiencyPerNominalMana: number;
  efficiencyPerEffectiveCost: number;
  targetEfficiencyForStage: number;
  curveDeviationPct: number;
  expectedDirectDamage: number;
  expectedPeriodicDamage: number;
  expectedTotalDamage: number;
  expectedHeal: number;
  expectedShield: number;
  relativeDamageToMaxHp: number;
  relativeHealToMaxHp: number;
  relativeShieldToMaxHp: number;
  expectedActionsToActivate: number;
  expectedDamagePerAction: number;
  expectedDamagePerTurn: number;
  burstRiskFlag: boolean;
  resourceLoopRiskFlag: boolean;
  outlierFlag: boolean;
  /** §25 — métricas de frequência e uptime (sistema universal de cooldown). */
  nominalAbilityPower: number;
  secondaryPowerAtNominalFrequency: number;
  secondaryCooldownTurns: number;
  secondaryEffectDurationTurns: number;
  secondaryDutyCycle: number;
  secondaryUptime: number;
  passiveCooldownTurns: number;
  abilityFrequencyDiscount: number;
  allowedExpectedPowerBudget: number;
  expectedCurveDeviationPct: number;
  frequencyOutlierFlag: boolean;
  /** §25 — poder esperado (ponderado por disponibilidade) por ciclo. */
  expectedTotalPowerExpected: number;
  expectedTotalDamageWeighted: number;
}

export interface EvolutionPairMathAudit {
  baseMonsterId: string;
  baseName: string;
  evolvedMonsterId: string;
  evolvedName: string;
  baseEfficiency: number;
  evolvedEfficiency: number;
  evolutionaryIndex: number; // IE = Eficiência_Evoluída / Eficiência_Inicial
  powerGrowthRatio: number; // Poder_Total_Evoluído / Poder_Total_Inicial
  evolutionCostUP: number; // 4 frutas + 1 ação em UP
  expectedCastsToPaybackEvolution: number;
  isProportional: boolean;
}

/**
 * Avalia um único efeito primitivo em Unidades de Poder (UP) e decompõe seus vetores.
 */
function evaluateEffectPrimitive(
  effect: AbilityEffectDef,
  isPassive = false,
  passiveTriggerFrequencyPerCastCycle = 1.0
): {
  totalUP: number;
  offensiveUP: number;
  defensiveUP: number;
  utilityUP: number;
  economyUP: number;
  directDmg: number;
  periodicDmg: number;
  healVal: number;
  shieldVal: number;
  selfManaRefund: number;
} {
  const W = POWER_CONVERSION_WEIGHTS;
  const stanceFactor = effect.stanceOnly ? 0.5 : 1.0;
  const freq = (isPassive ? passiveTriggerFrequencyPerCastCycle : 1.0) * stanceFactor;

  let offensiveUP = 0;
  let defensiveUP = 0;
  let utilityUP = 0;
  let economyUP = 0;
  let directDmg = 0;
  let periodicDmg = 0;
  let healVal = 0;
  let shieldVal = 0;
  let selfManaRefund = 0;

  switch (effect.type) {
    case 'damage': {
      const amt = effect.amount ?? 8;
      const aoeFactor = effect.target === 'all_enemies' ? 1.15 : 1.0;
      directDmg = amt * freq;
      offensiveUP = amt * W.directDamagePerPoint * aoeFactor * freq;
      break;
    }
    case 'multi_hit_damage': {
      const hits = effect.hits ?? 2;
      const perHit = effect.amount ?? 4;
      const raw = hits * perHit;
      directDmg = raw * freq;
      offensiveUP =
        (raw * W.directDamagePerPoint +
          Math.max(0, hits - 1) * W.multiHitBonusPerExtraHit) *
        freq;
      break;
    }
    case 'chain_damage': {
      const base = effect.amount ?? 10;
      directDmg = base * freq;
      offensiveUP = base * (1 + 0.2 * W.chainSecondaryMultiplier) * freq;
      break;
    }
    case 'damage_per_charge': {
      const base = effect.amount ?? 8;
      const perCharge = effect.value ?? 2;
      const expectedDmg = base + W.expectedChargesForScaling * perCharge;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'damage_combo_scaled': {
      const base = effect.amount ?? 8;
      const perCombo = effect.value ?? 2;
      const expectedDmg = base + W.expectedCombosForScaling * perCombo;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'bonus_damage_if_shielded': {
      // Expected trigger rate ~0.45 across matchups
      const expectedDmg = (effect.amount ?? 4) * 0.45;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'shatter_shield': {
      const expectedDmg = (effect.amount ?? 6) * 0.35;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'bonus_damage_per_status': {
      const expectedDmg = (effect.amount ?? 2) * 1.1;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'consume_markers_for_damage': {
      const expectedDmg = (effect.amount ?? effect.value ?? 2) * 0.55;
      directDmg = expectedDmg * freq;
      offensiveUP = expectedDmg * W.directDamagePerPoint * freq;
      break;
    }
    case 'sacrifice_berries_for_damage': {
      // Net UP accounts for berry consumption cost
      const expectedBerries = Math.min(2, effect.amount ?? 1) * 0.6;
      const expectedDmg = expectedBerries * (effect.value ?? 2);
      directDmg = expectedDmg * freq;
      offensiveUP = Math.max(0.5, expectedDmg - expectedBerries * 0.7) * freq;
      break;
    }
    case 'absorb_energy': {
      const dmg = effect.amount ?? 8;
      const heal = effect.value ?? Math.round(dmg * 0.5);
      directDmg = dmg * freq;
      healVal = heal * freq;
      offensiveUP = dmg * W.directDamagePerPoint * freq;
      defensiveUP = heal * W.directHealPerPoint * freq;
      break;
    }
    case 'heal': {
      const amt = effect.amount ?? 6;
      healVal = amt * freq;
      defensiveUP = amt * W.directHealPerPoint * freq;
      break;
    }
    case 'add_shield': {
      const amt = effect.amount ?? 6;
      shieldVal = amt * freq;
      defensiveUP = amt * W.shieldPerPoint * freq;
      break;
    }
    case 'cleanse_status': {
      defensiveUP = W.cleanseFlatValue * freq;
      break;
    }
    case 'toggle_stance': {
      // Pure state-machine transition (power is accounted on the stance effects themselves)
      break;
    }
    case 'add_charge': {
      const amt = effect.amount ?? 1;
      utilityUP = amt * W.chargeAddedFlat * freq;
      break;
    }
    case 'add_mana': {
      const amt = effect.amount ?? 1;
      if (effect.target === 'other_monster') {
        economyUP = amt * W.allyManaGrantPerPoint * freq;
      } else {
        selfManaRefund = amt * freq;
        economyUP = amt * W.selfManaRefundPerPoint * freq;
      }
      break;
    }
    case 'remove_mana': {
      const amt = effect.amount ?? 2;
      utilityUP = amt * W.enemyManaRemovePerPoint * freq;
      break;
    }
    case 'steal_mana': {
      const amt = effect.amount ?? 2;
      economyUP = amt * W.manaStealTotalPerPoint * freq;
      break;
    }
    case 'add_berries': {
      const amt = effect.amount ?? 1;
      economyUP = amt * W.berryPerUnit * freq;
      break;
    }
    case 'add_extra_moves': {
      const amt = effect.amount ?? 1;
      const unitVal =
        effect.immediateMove !== false
          ? W.extraMoveImmediate
          : W.extraMoveNextTurn;
      economyUP = amt * unitVal * freq;
      break;
    }
    case 'increase_move_capacity': {
      const amt = effect.amount ?? 1;
      economyUP = amt * W.moveCapacityIncrease * freq;
      break;
    }
    case 'convert_gems': {
      const count = effect.amount ?? 3;
      economyUP = count * W.convertGemPerTile * freq;
      // Conversão para o próprio elemento gera retorno parcial de mana (~0.25 por peça após amortecimento)
      selfManaRefund += count * 0.22 * freq;
      break;
    }
    case 'convert_to_ally_element': {
      const count = effect.amount ?? 2;
      economyUP = count * W.convertGemPerTile * freq;
      break;
    }
    case 'collect_element_gems': {
      const count = effect.amount ?? 3;
      economyUP = count * W.collectElementGemPerTile * freq;
      selfManaRefund += count * 0.2 * freq;
      break;
    }
    case 'collect_region_2x2': {
      economyUP = 4 * W.destroyRegionPerTileWithCollect * freq;
      selfManaRefund += 0.35 * freq;
      break;
    }
    case 'collect_region_3x2': {
      economyUP = 6 * W.destroyRegionPerTileWithCollect * freq;
      selfManaRefund += 0.5 * freq;
      break;
    }
    case 'destroy_region': {
      const s = effect.regionSize ?? 3;
      const tiles = s * s;
      const weight = effect.collectOnDestroy
        ? W.destroyRegionPerTileWithCollect
        : W.destroyRegionPerTileNoCollect;
      utilityUP = tiles * weight * freq;
      break;
    }
    case 'destroy_row_col': {
      const count = effect.amount ?? 1;
      const tiles = count * 8;
      const weight = effect.collectOnDestroy
        ? W.destroyRegionPerTileWithCollect
        : W.destroyRegionPerTileNoCollect;
      utilityUP = tiles * weight * freq;
      break;
    }
    case 'freeze_gems': {
      const count = effect.amount ?? 3;
      const dur = effect.duration ?? 1;
      utilityUP = count * dur * W.freezeGemPerTileTurn * freq;
      break;
    }
    case 'lock_gems': {
      const count = effect.amount ?? 3;
      const dur = effect.duration ?? 1;
      utilityUP = count * dur * W.lockGemPerTileTurn * freq;
      break;
    }
    case 'create_board_markers': {
      const count = effect.amount ?? 2;
      utilityUP = count * W.boardMarkerPerTile * freq;
      break;
    }
    case 'swap_board_positions': {
      const count = effect.amount ?? 3;
      utilityUP = count * W.swapBoardPerPair * freq;
      break;
    }
    case 'apply_status': {
      const dur = effect.duration ?? 2;
      const val = effect.value ?? 2;
      const discFactor = computeDiscountedDurationFactor(dur);
      switch (effect.status) {
        case 'burn':
        case 'poison': {
          periodicDmg = val * dur * freq;
          offensiveUP = val * discFactor * freq;
          break;
        }
        case 'curse': {
          periodicDmg = val * dur * freq;
          offensiveUP =
            (val * discFactor + dur * W.curseVulnerabilityBonusPerTurn) * freq;
          break;
        }
        case 'anti_heal': {
          utilityUP = dur * 1.1 * freq;
          break;
        }
        case 'regen': {
          healVal = val * dur * freq;
          defensiveUP = val * discFactor * W.regenDiscountFactor * freq;
          break;
        }
        case 'sleep':
        case 'stun': {
          utilityUP = dur * W.hardCcSleepStunPerTurn * freq;
          break;
        }
        case 'silence':
        case 'mana_block':
        case 'mana_drain': {
          utilityUP = dur * W.softCcSilenceManaBlockPerTurn * freq;
          break;
        }
        case 'confusion': {
          utilityUP = dur * W.confusionPerTurn * freq;
          break;
        }
        case 'thorns': {
          defensiveUP = val * dur * W.thornsPerPointTurn * freq;
          break;
        }
        case 'damage_reduction': {
          defensiveUP = val * dur * W.damageReductionPerPctTurn * freq;
          break;
        }
        case 'damage_amp': {
          offensiveUP = val * dur * W.damageAmpPerPctTurn * freq;
          break;
        }
        case 'evasion': {
          defensiveUP = val * W.evasionPerStack * freq;
          break;
        }
        case 'immunity': {
          defensiveUP = dur * W.immunityPerTurn * freq;
          break;
        }
      }
      break;
    }
  }

  const totalUP = offensiveUP + defensiveUP + utilityUP + economyUP;
  return {
    totalUP,
    offensiveUP,
    defensiveUP,
    utilityUP,
    economyUP,
    directDmg,
    periodicDmg,
    healVal,
    shieldVal,
    selfManaRefund,
  };
}

/**
 * Estima a frequência esperada de disparo de uma passiva ao longo de 1 ciclo de conjuração da habilidade primária.
 */
function estimatePassiveFrequencyPerCastCycle(
  trigger: string,
  nominalManaCost: number
): number {
  // Em média, 1 combinação do elemento gera ~3.3 de mana -> um ciclo de custo M dura ~(M / 2.6) turnos
  const expectedTurnsPerCast = Math.max(1.5, nominalManaCost / 2.75);
  switch (trigger) {
    case 'turn_start':
    case 'turn_end':
      return expectedTurnsPerCast * 0.85;
    case 'on_match':
      return Math.max(1.2, nominalManaCost / 3.2);
    case 'on_combo_cascade':
      return 1.15; // limitado a 1 ativação por ação com cascata
    case 'on_berry_collect':
      return 0.95;
    case 'damage_taken':
      return 1.1;
    case 'on_evolve':
      return 0.45; // efeito único amortizado na partida
    default:
      return 1.0;
  }
}

/**
 * Calcula o orçamento de poder permitido pela Curva de Custo-Benefício (§3).
 */
export function computeAllowedPowerBudget(
  nominalManaCost: number,
  stage: 1 | 2 | 3
): {
  allowedAbilityPower: number;
  allowedPassivePower: number;
  allowedTotalPowerBudget: number;
} {
  const P = COST_BENEFIT_CURVE_PARAMS;
  const K = stage >= 2 ? P.stage2CoefficientK : P.stage1CoefficientK;
  const allowedAbilityPower = Number(
    (K * Math.pow(nominalManaCost, P.exponentAlpha)).toFixed(2)
  );
  const allowedPassivePower =
    stage >= 2 ? P.passiveBudgetStage2 : P.passiveBudgetStage1;
  return {
    allowedAbilityPower,
    allowedPassivePower,
    allowedTotalPowerBudget: Number(
      (allowedAbilityPower + allowedPassivePower).toFixed(2)
    ),
  };
}

/**
 * Avalia matematicamente uma definição de monstro em todas as métricas das Seções 1 a 11.
 */
export function evaluateMonsterMathBalance(
  def: MonsterDefinition
): MonsterMathEvaluation {
  let offensivePowerUP = 0;
  let defensivePowerUP = 0;
  let utilityAndControlPowerUP = 0;
  let resourceEconomyPowerUP = 0;
  let expectedDirectDamage = 0;
  let expectedPeriodicDamage = 0;
  let expectedHeal = 0;
  let expectedShield = 0;
  let expectedSelfManaRefundPerCast = 0;

  let estimatedAbilityPower = 0;
  let expectedAbilityPower = 0;
  let nominalAbilityPower = 0;
  let secondaryPowerAtNominalFrequency = 0;
  let expectedDirectDamageWeighted = 0;
  let expectedPeriodicDamageWeighted = 0;
  let expectedHealWeighted = 0;
  let expectedShieldWeighted = 0;

  // ---------------------------------------------------------------------
  // §25: o poder da habilidade SECUNDÁRIA é ponderado pelo duty cycle real
  // (duração do efeito + recarga pós-efeito). Poder nominal de uma habilidade
  // que fica indisponível não pode ser contado como se estivesse sempre pronta.
  // ---------------------------------------------------------------------
  const abilityUnits = getMonsterAbilityUnits(def);
  const secondaryUnit = abilityUnits.secondary;
  const turnsPerActivation = Math.max(1.5, def.manaCost / 2.75);
  const secondaryDuty = secondaryUnit
    ? secondaryDutyCycle({
        effectDurationTurns: secondaryUnit.effectDurationTurns,
        cooldownTurns: secondaryUnit.cooldownTurns,
        turnsPerActivation,
      })
    : 1;
  const secondaryEffectSet = new Set(secondaryUnit?.effects ?? []);

  for (const eff of def.ability.effects) {
    const res = evaluateEffectPrimitive(eff, false, 1.0);
    const isSecondary = secondaryEffectSet.has(eff);
    const duty = isSecondary ? secondaryDuty : 1;
    nominalAbilityPower += res.totalUP;
    if (isSecondary) secondaryPowerAtNominalFrequency += res.totalUP;
    // Poder NOMINAL do kit (curva de custo-benefício, §3) — a disponibilidade
    // é avaliada em eixo separado (`expectedAbilityPower`, §25).
    estimatedAbilityPower += res.totalUP;
    expectedAbilityPower += res.totalUP * duty;
    offensivePowerUP += res.offensiveUP;
    defensivePowerUP += res.defensiveUP;
    utilityAndControlPowerUP += res.utilityUP;
    resourceEconomyPowerUP += res.economyUP;
    expectedDirectDamage += res.directDmg;
    expectedPeriodicDamage += res.periodicDmg;
    expectedHeal += res.healVal;
    expectedShield += res.shieldVal;
    expectedSelfManaRefundPerCast += res.selfManaRefund;
    expectedDirectDamageWeighted += res.directDmg * duty;
    expectedPeriodicDamageWeighted += res.periodicDmg * duty;
    expectedHealWeighted += res.healVal * duty;
    expectedShieldWeighted += res.shieldVal * duty;
  }

  let estimatedPassivePowerPerCycle = 0;
  if (def.passive) {
    const passiveUnit = abilityUnits.passive;
    const rawFreq = estimatePassiveFrequencyPerCastCycle(
      def.passive.trigger,
      def.manaCost
    );
    // §22: passivas recorrentes agora têm recarga própria — o poder esperado
    // por ciclo é ponderado pela disponibilidade real da passiva.
    const passiveDuty = passiveUnit
      ? 1 /
        (1 +
          Math.max(0, passiveUnit.cooldownTurns) *
            Math.max(0.5, 1 / Math.max(0.2, rawFreq)))
      : 1;
    const freq = rawFreq * passiveDuty;
    for (const pEff of def.passive.effects) {
      const res = evaluateEffectPrimitive(pEff, true, freq);
      estimatedPassivePowerPerCycle += res.totalUP;
      offensivePowerUP += res.offensiveUP;
      defensivePowerUP += res.defensiveUP;
      utilityAndControlPowerUP += res.utilityUP;
      resourceEconomyPowerUP += res.economyUP;
      expectedDirectDamage += res.directDmg;
      expectedPeriodicDamage += res.periodicDmg;
      expectedHeal += res.healVal;
      expectedShield += res.shieldVal;
      expectedSelfManaRefundPerCast += res.selfManaRefund * 0.5;
    }
  }

  const estimatedTotalPower = Number(
    (estimatedAbilityPower + estimatedPassivePowerPerCycle).toFixed(2)
  );
  const effectiveManaCost = Number(
    Math.max(
      2.5,
      def.manaCost - Math.min(def.manaCost * 0.45, expectedSelfManaRefundPerCast)
    ).toFixed(2)
  );

  const { allowedAbilityPower, allowedTotalPowerBudget } =
    computeAllowedPowerBudget(def.manaCost, def.stage);

  const efficiencyPerNominalMana = Number(
    (estimatedTotalPower / def.manaCost).toFixed(2)
  );
  const efficiencyPerEffectiveCost = Number(
    (estimatedTotalPower / effectiveManaCost).toFixed(2)
  );

  const targetEfficiencyForStage =
    def.stage >= 2
      ? COST_BENEFIT_CURVE_PARAMS.targetEfficiencyStage2
      : COST_BENEFIT_CURVE_PARAMS.targetEfficiencyStage1;

  const curveDeviationPct = Number(
    (
      ((estimatedTotalPower - allowedTotalPowerBudget) /
        allowedTotalPowerBudget) *
      100
    ).toFixed(1)
  );

  const expectedTotalDamage = Number(
    (expectedDirectDamage + expectedPeriodicDamage).toFixed(1)
  );
  // §25: dano esperado por turno considera a frequência real de ativação.
  const expectedTotalDamageWeighted = Number(
    (expectedDirectDamageWeighted + expectedPeriodicDamageWeighted).toFixed(1)
  );
  const relativeDamageToMaxHp = Number(
    (expectedTotalDamage / BASELINE_MAX_HP).toFixed(3)
  );
  const relativeHealToMaxHp = Number(
    (expectedHeal / BASELINE_MAX_HP).toFixed(3)
  );
  const relativeShieldToMaxHp = Number(
    (expectedShield / BASELINE_MAX_HP).toFixed(3)
  );

  // Em média, 1 ação focada no elemento do monstro gera ~2.4 de mana efetiva
  const expectedActionsToActivate = Number(
    Math.max(1.2, effectiveManaCost / 2.4).toFixed(2)
  );
  const expectedDamagePerAction = Number(
    (expectedTotalDamageWeighted / expectedActionsToActivate).toFixed(2)
  );
  const expectedDamagePerTurn = Number(
    (expectedDamagePerAction * 2).toFixed(2)
  );

  const burstRiskFlag =
    expectedTotalDamage / BASELINE_MAX_HP >
    COST_BENEFIT_CURVE_PARAMS.burstDamageRatioThreshold;
  const resourceLoopRiskFlag =
    expectedSelfManaRefundPerCast >= def.manaCost * 0.45;
  const outlierFlag =
    Math.abs(curveDeviationPct) >
    COST_BENEFIT_CURVE_PARAMS.maxAcceptableCurveDeviationPct;

  // ---------------------------------------------------------------------
  // §25: avaliação por PODER ESPERADO (nominal × frequência efetiva).
  // O orçamento esperado desconta o orçamento nominal pelo fator médio de
  // disponibilidade do catálogo (medido, documentado em BUFF_UPTIME.md).
  // ---------------------------------------------------------------------
  const abilityFrequencyDiscount =
    estimatedAbilityPower > 0
      ? Number((expectedAbilityPower / estimatedAbilityPower).toFixed(4))
      : 1;
  const expectedTotalPowerExpected = Number(
    (expectedAbilityPower + estimatedPassivePowerPerCycle).toFixed(2)
  );
  const allowedExpectedPowerBudget = Number(
    (allowedTotalPowerBudget * CATALOG_MEAN_FREQUENCY_FACTOR).toFixed(2)
  );
  const expectedCurveDeviationPct =
    allowedExpectedPowerBudget > 0
      ? Number(
          (
            ((expectedTotalPowerExpected - allowedExpectedPowerBudget) /
              allowedExpectedPowerBudget) *
            100
          ).toFixed(1)
        )
      : 0;
  const frequencyOutlierFlag = Math.abs(expectedCurveDeviationPct) > 30;

  return {
    monsterId: def.id,
    name: def.name,
    stage: def.stage,
    role: def.role,
    nominalManaCost: def.manaCost,
    expectedSelfManaRefundPerCast: Number(
      expectedSelfManaRefundPerCast.toFixed(2)
    ),
    effectiveManaCost,
    allowedAbilityPower,
    allowedTotalPowerBudget,
    estimatedAbilityPower: Number(estimatedAbilityPower.toFixed(2)),
    estimatedPassivePowerPerCycle: Number(
      estimatedPassivePowerPerCycle.toFixed(2)
    ),
    estimatedTotalPower,
    offensivePowerUP: Number(offensivePowerUP.toFixed(2)),
    defensivePowerUP: Number(defensivePowerUP.toFixed(2)),
    utilityAndControlPowerUP: Number(utilityAndControlPowerUP.toFixed(2)),
    resourceEconomyPowerUP: Number(resourceEconomyPowerUP.toFixed(2)),
    efficiencyPerNominalMana,
    efficiencyPerEffectiveCost,
    targetEfficiencyForStage,
    curveDeviationPct,
    expectedDirectDamage: Number(expectedDirectDamage.toFixed(1)),
    expectedPeriodicDamage: Number(expectedPeriodicDamage.toFixed(1)),
    expectedTotalDamage,
    expectedHeal: Number(expectedHeal.toFixed(1)),
    expectedShield: Number(expectedShield.toFixed(1)),
    relativeDamageToMaxHp,
    relativeHealToMaxHp,
    relativeShieldToMaxHp,
    expectedActionsToActivate,
    expectedDamagePerAction,
    expectedDamagePerTurn,
    burstRiskFlag,
    resourceLoopRiskFlag,
    outlierFlag,
    nominalAbilityPower: Number(nominalAbilityPower.toFixed(2)),
    secondaryPowerAtNominalFrequency: Number(
      secondaryPowerAtNominalFrequency.toFixed(2)
    ),
    secondaryCooldownTurns: secondaryUnit?.cooldownTurns ?? 0,
    secondaryEffectDurationTurns: secondaryUnit?.effectDurationTurns ?? 0,
    secondaryDutyCycle: secondaryDuty,
    secondaryUptime: secondaryUnit?.theoreticalUptime ?? 0,
    passiveCooldownTurns: abilityUnits.passive?.cooldownTurns ?? 0,
    abilityFrequencyDiscount,
    allowedExpectedPowerBudget,
    expectedCurveDeviationPct,
    frequencyOutlierFlag,
    expectedTotalPowerExpected,
    expectedTotalDamageWeighted,
  };
}

/**
 * Avalia a proporcionalidade evolutiva entre a forma inicial (Estágio 1) e sua evolução (Estágio 2) (§5).
 */
export function evaluateEvolutionPairMath(
  baseDef: MonsterDefinition,
  evolvedDef: MonsterDefinition
): EvolutionPairMathAudit {
  const baseEval = evaluateMonsterMathBalance(baseDef);
  const evoEval = evaluateMonsterMathBalance(evolvedDef);

  const evolutionaryIndex = Number(
    (
      evoEval.efficiencyPerNominalMana /
      Math.max(0.1, baseEval.efficiencyPerNominalMana)
    ).toFixed(2)
  );
  const powerGrowthRatio = Number(
    (
      evoEval.estimatedTotalPower / Math.max(0.1, baseEval.estimatedTotalPower)
    ).toFixed(2)
  );

  // Custo de evolução = 4 frutas (4 * 1.35 = 5.4 UP) + 1 ação (~3.8 UP líquido) = 9.2 UP
  const evolutionCostUP = 9.2;
  const marginalGainPerCast = Math.max(
    1.0,
    evoEval.estimatedTotalPower - baseEval.estimatedTotalPower
  );
  const expectedCastsToPaybackEvolution = Number(
    (evolutionCostUP / marginalGainPerCast).toFixed(2)
  );

  const isProportional =
    evolutionaryIndex >= COST_BENEFIT_CURVE_PARAMS.minEvolutionaryIndex &&
    evolutionaryIndex <= COST_BENEFIT_CURVE_PARAMS.maxEvolutionaryIndex;

  return {
    baseMonsterId: baseDef.id,
    baseName: baseDef.name,
    evolvedMonsterId: evolvedDef.id,
    evolvedName: evolvedDef.name,
    baseEfficiency: baseEval.efficiencyPerNominalMana,
    evolvedEfficiency: evoEval.efficiencyPerNominalMana,
    evolutionaryIndex,
    powerGrowthRatio,
    evolutionCostUP,
    expectedCastsToPaybackEvolution,
    isProportional,
  };
}

/**
 * Snapshot histórico de referência ANTES do rebalanceamento proporcional (§10, §11, §12),
 * permitindo comparação direta Antes vs. Depois na UI e nos relatórios de auditoria.
 */
export const PRE_REBALANCE_BENCHMARK_SUMMARY: Record<
  string,
  {
    beforeCost: number;
    beforeTotalPowerUP: number;
    beforeEfficiency: number;
    beforeMaxDamageRatioPct: number;
    beforeEvolutionaryIndex?: number;
  }
> = {
  ignix: { beforeCost: 6, beforeTotalPowerUP: 18.6, beforeEfficiency: 3.1, beforeMaxDamageRatioPct: 22.5 },
  infernox: { beforeCost: 6, beforeTotalPowerUP: 30.8, beforeEfficiency: 5.14, beforeMaxDamageRatioPct: 41.3, beforeEvolutionaryIndex: 1.66 },
  magmuru: { beforeCost: 7, beforeTotalPowerUP: 14.3, beforeEfficiency: 2.04, beforeMaxDamageRatioPct: 12.5 },
  volcanor: { beforeCost: 7, beforeTotalPowerUP: 28.0, beforeEfficiency: 4.0, beforeMaxDamageRatioPct: 20.0, beforeEvolutionaryIndex: 1.96 },
  emberpaw: { beforeCost: 5, beforeTotalPowerUP: 15.8, beforeEfficiency: 3.16, beforeMaxDamageRatioPct: 15.0 },
  pyroclaw: { beforeCost: 5, beforeTotalPowerUP: 26.9, beforeEfficiency: 5.38, beforeMaxDamageRatioPct: 25.0, beforeEvolutionaryIndex: 1.7 },
  flarelisk: { beforeCost: 6, beforeTotalPowerUP: 16.0, beforeEfficiency: 2.66, beforeMaxDamageRatioPct: 11.3 },
  solarlisk: { beforeCost: 6, beforeTotalPowerUP: 29.9, beforeEfficiency: 4.98, beforeMaxDamageRatioPct: 25.0, beforeEvolutionaryIndex: 1.87 },
  cindrake: { beforeCost: 6, beforeTotalPowerUP: 17.3, beforeEfficiency: 2.89, beforeMaxDamageRatioPct: 37.5 },
  ashdragon: { beforeCost: 6, beforeTotalPowerUP: 30.9, beforeEfficiency: 5.15, beforeMaxDamageRatioPct: 63.8, beforeEvolutionaryIndex: 1.78 },
  blazebun: { beforeCost: 5, beforeTotalPowerUP: 13.4, beforeEfficiency: 2.67, beforeMaxDamageRatioPct: 10.0 },
  inferabbit: { beforeCost: 5, beforeTotalPowerUP: 23.4, beforeEfficiency: 4.68, beforeMaxDamageRatioPct: 16.3, beforeEvolutionaryIndex: 1.75 },
  bubblin: { beforeCost: 6, beforeTotalPowerUP: 15.0, beforeEfficiency: 2.5, beforeMaxDamageRatioPct: 0.0 },
  aquarion: { beforeCost: 6, beforeTotalPowerUP: 26.1, beforeEfficiency: 4.35, beforeMaxDamageRatioPct: 0.0, beforeEvolutionaryIndex: 1.74 },
  krakenit: { beforeCost: 6, beforeTotalPowerUP: 14.6, beforeEfficiency: 2.43, beforeMaxDamageRatioPct: 11.3 },
  abysskraken: { beforeCost: 6, beforeTotalPowerUP: 25.9, beforeEfficiency: 4.31, beforeMaxDamageRatioPct: 18.8, beforeEvolutionaryIndex: 1.77 },
  mistfin: { beforeCost: 5, beforeTotalPowerUP: 16.6, beforeEfficiency: 3.31, beforeMaxDamageRatioPct: 0.0 },
  oceanveil: { beforeCost: 5, beforeTotalPowerUP: 33.2, beforeEfficiency: 6.64, beforeMaxDamageRatioPct: 0.0, beforeEvolutionaryIndex: 2.01 },
  droplet: { beforeCost: 6, beforeTotalPowerUP: 13.6, beforeEfficiency: 2.27, beforeMaxDamageRatioPct: 12.5 },
  tsunamorph: { beforeCost: 6, beforeTotalPowerUP: 23.3, beforeEfficiency: 3.88, beforeMaxDamageRatioPct: 20.0, beforeEvolutionaryIndex: 1.71 },
  shelloo: { beforeCost: 6, beforeTotalPowerUP: 26.2, beforeEfficiency: 4.37, beforeMaxDamageRatioPct: 18.8 },
  tidalguard: { beforeCost: 6, beforeTotalPowerUP: 50.2, beforeEfficiency: 8.37, beforeMaxDamageRatioPct: 40.0, beforeEvolutionaryIndex: 1.92 },
  frostip: { beforeCost: 6, beforeTotalPowerUP: 13.9, beforeEfficiency: 2.31, beforeMaxDamageRatioPct: 13.8 },
  glacior: { beforeCost: 6, beforeTotalPowerUP: 26.7, beforeEfficiency: 4.45, beforeMaxDamageRatioPct: 22.5, beforeEvolutionaryIndex: 1.93 },
  mossling: { beforeCost: 5, beforeTotalPowerUP: 15.2, beforeEfficiency: 3.04, beforeMaxDamageRatioPct: 0.0 },
  elderroot: { beforeCost: 5, beforeTotalPowerUP: 25.7, beforeEfficiency: 5.15, beforeMaxDamageRatioPct: 0.0, beforeEvolutionaryIndex: 1.69 },
  pebblor: { beforeCost: 6, beforeTotalPowerUP: 22.1, beforeEfficiency: 3.68, beforeMaxDamageRatioPct: 7.5 },
  titanrock: { beforeCost: 6, beforeTotalPowerUP: 36.4, beforeEfficiency: 6.07, beforeMaxDamageRatioPct: 12.5, beforeEvolutionaryIndex: 1.65 },
  thornip: { beforeCost: 5, beforeTotalPowerUP: 24.5, beforeEfficiency: 4.89, beforeMaxDamageRatioPct: 31.3 },
  briarhorn: { beforeCost: 5, beforeTotalPowerUP: 42.9, beforeEfficiency: 8.59, beforeMaxDamageRatioPct: 50.0, beforeEvolutionaryIndex: 1.76 },
  sproutle: { beforeCost: 5, beforeTotalPowerUP: 13.5, beforeEfficiency: 2.69, beforeMaxDamageRatioPct: 8.8 },
  arborion: { beforeCost: 5, beforeTotalPowerUP: 25.4, beforeEfficiency: 5.07, beforeMaxDamageRatioPct: 15.0, beforeEvolutionaryIndex: 1.88 },
  mudmunch: { beforeCost: 6, beforeTotalPowerUP: 15.3, beforeEfficiency: 2.55, beforeMaxDamageRatioPct: 11.3 },
  terragolem: { beforeCost: 6, beforeTotalPowerUP: 27.3, beforeEfficiency: 4.55, beforeMaxDamageRatioPct: 17.5, beforeEvolutionaryIndex: 1.78 },
  fungaloo: { beforeCost: 5, beforeTotalPowerUP: 17.0, beforeEfficiency: 3.4, beforeMaxDamageRatioPct: 25.0 },
  mycorrex: { beforeCost: 5, beforeTotalPowerUP: 30.2, beforeEfficiency: 6.05, beforeMaxDamageRatioPct: 40.0, beforeEvolutionaryIndex: 1.78 },
  sparkyx: { beforeCost: 6, beforeTotalPowerUP: 16.2, beforeEfficiency: 2.71, beforeMaxDamageRatioPct: 16.3 },
  thunderix: { beforeCost: 6, beforeTotalPowerUP: 25.3, beforeEfficiency: 4.21, beforeMaxDamageRatioPct: 26.3, beforeEvolutionaryIndex: 1.55 },
  voltik: { beforeCost: 7, beforeTotalPowerUP: 14.2, beforeEfficiency: 2.02, beforeMaxDamageRatioPct: 8.8 },
  stormagon: { beforeCost: 7, beforeTotalPowerUP: 24.1, beforeEfficiency: 3.44, beforeMaxDamageRatioPct: 16.3, beforeEvolutionaryIndex: 1.7 },
  zappit: { beforeCost: 6, beforeTotalPowerUP: 13.6, beforeEfficiency: 2.27, beforeMaxDamageRatioPct: 10.0 },
  boltrabbit: { beforeCost: 5, beforeTotalPowerUP: 22.2, beforeEfficiency: 4.43, beforeMaxDamageRatioPct: 16.3, beforeEvolutionaryIndex: 1.95 },
  electroo: { beforeCost: 6, beforeTotalPowerUP: 15.3, beforeEfficiency: 2.56, beforeMaxDamageRatioPct: 35.0 },
  ampstrike: { beforeCost: 6, beforeTotalPowerUP: 27.7, beforeEfficiency: 4.62, beforeMaxDamageRatioPct: 56.3, beforeEvolutionaryIndex: 1.8 },
  nimbus: { beforeCost: 5, beforeTotalPowerUP: 14.3, beforeEfficiency: 2.86, beforeMaxDamageRatioPct: 12.5 },
  tempestral: { beforeCost: 5, beforeTotalPowerUP: 26.3, beforeEfficiency: 5.26, beforeMaxDamageRatioPct: 22.5, beforeEvolutionaryIndex: 1.84 },
  coilit: { beforeCost: 6, beforeTotalPowerUP: 22.4, beforeEfficiency: 3.73, beforeMaxDamageRatioPct: 21.3 },
  teslorex: { beforeCost: 6, beforeTotalPowerUP: 48.0, beforeEfficiency: 8.0, beforeMaxDamageRatioPct: 36.3, beforeEvolutionaryIndex: 2.14 },
  mindle: { beforeCost: 6, beforeTotalPowerUP: 15.0, beforeEfficiency: 2.49, beforeMaxDamageRatioPct: 10.0 },
  cerebron: { beforeCost: 6, beforeTotalPowerUP: 26.8, beforeEfficiency: 4.47, beforeMaxDamageRatioPct: 16.3, beforeEvolutionaryIndex: 1.8 },
  phantix: { beforeCost: 5, beforeTotalPowerUP: 16.5, beforeEfficiency: 3.3, beforeMaxDamageRatioPct: 18.8 },
  spectragon: { beforeCost: 5, beforeTotalPowerUP: 30.3, beforeEfficiency: 6.05, beforeMaxDamageRatioPct: 36.3, beforeEvolutionaryIndex: 1.83 },
  dreamlet: { beforeCost: 7, beforeTotalPowerUP: 17.6, beforeEfficiency: 2.51, beforeMaxDamageRatioPct: 11.3 },
  hypnox: { beforeCost: 6, beforeTotalPowerUP: 29.4, beforeEfficiency: 4.9, beforeMaxDamageRatioPct: 18.8, beforeEvolutionaryIndex: 1.95 },
  orbiton: { beforeCost: 6, beforeTotalPowerUP: 14.9, beforeEfficiency: 2.48, beforeMaxDamageRatioPct: 11.3 },
  cosmoracle: { beforeCost: 6, beforeTotalPowerUP: 28.7, beforeEfficiency: 4.78, beforeMaxDamageRatioPct: 17.5, beforeEvolutionaryIndex: 1.93 },
  illusip: { beforeCost: 5, beforeTotalPowerUP: 14.4, beforeEfficiency: 2.88, beforeMaxDamageRatioPct: 10.0 },
  miragion: { beforeCost: 5, beforeTotalPowerUP: 31.1, beforeEfficiency: 6.22, beforeMaxDamageRatioPct: 16.3, beforeEvolutionaryIndex: 2.16 },
  voidling: { beforeCost: 6, beforeTotalPowerUP: 21.0, beforeEfficiency: 3.51, beforeMaxDamageRatioPct: 12.5 },
  astravoid: { beforeCost: 6, beforeTotalPowerUP: 38.4, beforeEfficiency: 6.4, beforeMaxDamageRatioPct: 18.8, beforeEvolutionaryIndex: 1.82 },
};

