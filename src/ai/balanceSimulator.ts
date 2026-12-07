import {
  AIDifficulty,
  BotAgentArchetype,
  ElementType,
  GameMode,
} from '../core/rules/types';
import {
  applyBattleAction,
  createInitialBattleState,
  getActivePlayer,
} from '../core/combat/battleEngine';
import { chooseBotAction, selectBotMonsters } from './botEngine';
import { getBaseMonsters, getMonsterById } from '../content/monsters/catalog';

export interface MonsterSimulationMetrics {
  monsterId: string;
  name: string;
  element: ElementType;
  picks: number;
  wins: number;
  winRate: number;
  pickRate: number;
  avgDamageContribution: number;
  avgHealContribution: number;
  avgNetPressureContribution: number;
  evolutionsCount: number;
  abilitiesCastCount: number;
  /** §25/§31 — ativações da habilidade secundária e bloqueios por recarga. */
  secondaryCastsCount: number;
  cooldownBlockedCount: number;
  passiveTriggersCount: number;
  balanceFlag: 'balanced' | 'overpowered' | 'underpowered' | 'low_sample';
}

export interface StallingBenchmarkMetrics {
  matchesRun: number;
  avgCompletedRounds: number;
  p50CompletedRounds: number;
  p90CompletedRounds: number;
  p95CompletedRounds: number;
  longMatchRatePct: number;
  avgNetOffensivePressurePerRound: number;
}

export interface SimulationReport {
  totalMatches: number;
  mode: GameMode;
  difficulty: AIDifficulty;
  seedStart: number;
  avgTurnsPerMatch: number;
  avgCompletedRounds: number;
  p50CompletedRounds: number;
  p90CompletedRounds: number;
  p95CompletedRounds: number;
  p99CompletedRounds: number;
  longMatchRatePct: number;
  prematureMatchRatePct: number;
  drawRatePct: number;
  avgNetOffensivePressurePerRound: number;
  firstPlayerWinRate: number;
  secondPlayerWinRate: number;
  pairedSymmetryDelta: number;
  avgExtraMovesPerMatch: number;
  avgEvolutionsPerMatch: number;
  avgBoostsPerMatch: number;
  avgManaCollectedPerMatch: number;
  /** §25/§31 — métricas do sistema universal de cooldown. */
  avgSecondaryCastsPerMatch: number;
  avgCooldownBlockedPerMatch: number;
  avgPassiveTriggersPerMatch: number;
  secondaryCastRatePct: number;
  avgCooldownTicksPerMatch: number;
  elementWinDistribution: Record<ElementType, number>;
  monsterMetrics: MonsterSimulationMetrics[];
  topSynergyPairs: {
    pair: [string, string];
    matches: number;
    wins: number;
    winRate: number;
  }[];
  stallingBenchmark: StallingBenchmarkMetrics;
  executionTimeMs: number;
}

export interface SimulationConfig {
  matchCount: number;
  mode: GameMode;
  difficulty: AIDifficulty;
  seed: number;
  comboBonusEnabled?: boolean;
  /** Permite comparar o comportamento legado (sistema de cooldown desligado). */
  cooldownSystemEnabled?: boolean;
  pairedFairnessMode?: boolean;
  fixedMonsterPool?: string[];
  bot1Archetype?: BotAgentArchetype;
  bot2Archetype?: BotAgentArchetype;
  includeStallingBenchmark?: boolean;
}

function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sortedValues.length) - 1)
  );
  return sortedValues[idx];
}

/**
 * Executa um benchmark específico Stalling Specialist vs Stalling Specialist (§11, §23, §24)
 * para provar que mesmo equipes focadas em cura/escudo encerram partidas dentro da meta de rodadas.
 */
export function runStallingSpecialistBenchmark(
  matchCount = 24,
  seed = 7777
): StallingBenchmarkMetrics {
  const roundsList: number[] = [];
  let totalNetPressurePerRound = 0;

  for (let i = 0; i < matchCount; i++) {
    const matchSeed = seed + i * 131 + 7;
    const teamA = selectBotMonsters(
      'hard',
      2,
      matchSeed,
      [],
      [],
      'stalling_specialist'
    );
    const teamB = selectBotMonsters(
      'hard',
      2,
      matchSeed + 53,
      [],
      teamA,
      'stalling_specialist'
    );

    let state = createInitialBattleState(
      `stall_bench_${i}`,
      [
        {
          id: 'stall_1',
          name: 'Stall Alpha',
          isBot: true,
          botDifficulty: 'hard',
          botArchetype: 'stalling_specialist',
          teamId: 0,
          monsterIds: teamA,
        },
        {
          id: 'stall_2',
          name: 'Stall Omega',
          isBot: true,
          botDifficulty: 'hard',
          botArchetype: 'stalling_specialist',
          teamId: 1,
          monsterIds: teamB,
        },
      ],
      {
        mode: 'classic_duel',
        maxCompletedRounds: 24,
        maxTurnsLimit: 48,
      },
      matchSeed
    );

    let safetySteps = 0;
    while (state.status === 'playing' && safetySteps < 240) {
      safetySteps++;
      const active = getActivePlayer(state);
      const action = chooseBotAction(state, 'hard', 'stalling_specialist');
      if (!action) break;
      const res = applyBattleAction(state, action);
      if (!res.valid) {
        state = applyBattleAction(state, {
          type: 'END_TURN_TIMEOUT',
          actionId: `stall_fb_${safetySteps}_${state.version}`,
          playerId: active.id,
        }).state;
      } else {
        state = res.state;
      }
    }

    const completedRounds = Math.max(
      1,
      state.completedRounds || Math.ceil(state.turnNumber / 2)
    );
    roundsList.push(completedRounds);

    const matchNetPressure = state.players.reduce(
      (acc, p) => acc + p.stats.netOffensivePressure,
      0
    );
    totalNetPressurePerRound += matchNetPressure / completedRounds;
  }

  const sorted = [...roundsList].sort((a, b) => a - b);
  const avgRounds =
    roundsList.reduce((acc, r) => acc + r, 0) / Math.max(1, roundsList.length);
  const longCount = roundsList.filter((r) => r > 20).length;

  return {
    matchesRun: matchCount,
    avgCompletedRounds: Number(avgRounds.toFixed(1)),
    p50CompletedRounds: computePercentile(sorted, 50),
    p90CompletedRounds: computePercentile(sorted, 90),
    p95CompletedRounds: computePercentile(sorted, 95),
    longMatchRatePct: Number(
      ((longCount / Math.max(1, matchCount)) * 100).toFixed(1)
    ),
    avgNetOffensivePressurePerRound: Number(
      (totalNetPressurePerRound / Math.max(1, matchCount)).toFixed(2)
    ),
  };
}

/**
 * Executa partidas automatizadas headless entre bots para avaliar balanceamento real,
 * distribuição de duração em rodadas completas (P50, P90, P95, P99), Net Offensive Pressure,
 * simetria 1º vs 2º jogador e exclusividade de espécies (§23, §24).
 */
export function runBalanceSimulation(
  config: SimulationConfig
): SimulationReport {
  const startTime = Date.now();
  const basePool =
    config.fixedMonsterPool && config.fixedMonsterPool.length >= 4
      ? config.fixedMonsterPool
      : getBaseMonsters().map((m) => m.id);

  const statsMap = new Map<
    string,
    {
      picks: number;
      wins: number;
      totalDamage: number;
      totalHeal: number;
      totalNetPressure: number;
      evolutions: number;
      casts: number;
      secondaryCasts: number;
      cooldownBlocked: number;
      passiveTriggers: number;
    }
  >();

  for (const mId of basePool) {
    statsMap.set(mId, {
      picks: 0,
      wins: 0,
      totalDamage: 0,
      totalHeal: 0,
      totalNetPressure: 0,
      evolutions: 0,
      casts: 0,
      secondaryCasts: 0,
      cooldownBlocked: 0,
      passiveTriggers: 0,
    });
  }

  const pairStats = new Map<string, { matches: number; wins: number }>();
  const elementWins: Record<ElementType, number> = {
    fire: 0,
    water: 0,
    earth: 0,
    electric: 0,
    psychic: 0,
  };

  const archetypesCycle: BotAgentArchetype[] = [
    'balanced',
    'attacker',
    'defensive',
    'stalling_specialist',
    'berry_specialist',
    'combo_specialist',
    'controller',
    'tactical_search',
  ];

  let totalTurns = 0;
  let totalCompletedRounds = 0;
  const completedRoundsList: number[] = [];
  let totalNetPressurePerRound = 0;
  let drawMatches = 0;
  let firstPlayerWins = 0;
  let secondPlayerWins = 0;
  let totalExtraMoves = 0;
  let totalEvolutions = 0;
  let totalBoosts = 0;
  let totalManaCollected = 0;
  let totalSecondaryCasts = 0;
  let totalCooldownBlocked = 0;
  let totalPassiveTriggers = 0;
  let totalCooldownTicks = 0;

  for (let m = 0; m < config.matchCount; m++) {
    const pairIndex = config.pairedFairnessMode ? Math.floor(m / 2) : m;
    const isInvertedPair = config.pairedFairnessMode && m % 2 === 1;
    const matchSeed = config.seed + pairIndex * 97 + 1;

    const archA =
      config.bot1Archetype ||
      archetypesCycle[pairIndex % archetypesCycle.length];
    const archB =
      config.bot2Archetype ||
      archetypesCycle[(pairIndex + 3) % archetypesCycle.length];

    const teamA = selectBotMonsters(
      config.difficulty,
      2,
      matchSeed,
      [],
      [],
      archA
    );
    const teamAElements =
      config.mode === 'classic_draft'
        ? (teamA
            .map((id) => getMonsterById(id)?.element)
            .filter(Boolean) as string[])
        : [];
    const teamB = selectBotMonsters(
      config.difficulty,
      2,
      matchSeed + 31,
      teamAElements,
      teamA,
      archB
    );

    const p1Monsters = isInvertedPair ? teamB : teamA;
    const p2Monsters = isInvertedPair ? teamA : teamB;
    const p1Arch = isInvertedPair ? archB : archA;
    const p2Arch = isInvertedPair ? archA : archB;

    let state = createInitialBattleState(
      `sim_${m}`,
      [
        {
          id: 'bot_1',
          name: 'Bot Alpha',
          isBot: true,
          botDifficulty: config.difficulty,
          botArchetype: p1Arch,
          teamId: 0,
          monsterIds: p1Monsters,
        },
        {
          id: 'bot_2',
          name: 'Bot Omega',
          isBot: true,
          botDifficulty: config.difficulty,
          botArchetype: p2Arch,
          teamId: 1,
          monsterIds: p2Monsters,
        },
      ],
      {
        mode: config.mode,
        comboBonusEnabled: Boolean(config.comboBonusEnabled),
        cooldownSystemEnabled:
          config.cooldownSystemEnabled === undefined
            ? true
            : config.cooldownSystemEnabled,
        maxCompletedRounds: 24,
        maxTurnsLimit: 48,
      },
      matchSeed
    );

    let safetySteps = 0;
    while (state.status === 'playing' && safetySteps < 240) {
      safetySteps++;
      const active = getActivePlayer(state);
      const botAction = chooseBotAction(
        state,
        active.botDifficulty || config.difficulty,
        active.botArchetype || 'balanced'
      );
      if (!botAction) break;
      const res = applyBattleAction(state, botAction);
      if (!res.valid) {
        const fallback = applyBattleAction(state, {
          type: 'END_TURN_TIMEOUT',
          actionId: `fb_${safetySteps}_${state.version}`,
          playerId: active.id,
        });
        state = fallback.state;
      } else {
        state = res.state;
      }
    }

    totalTurns += state.turnNumber;
    const rounds = Math.max(
      1,
      state.completedRounds || Math.ceil(state.turnNumber / 2)
    );
    totalCompletedRounds += rounds;
    completedRoundsList.push(rounds);

    if (state.isDraw) {
      drawMatches++;
    }

    const matchNetPressure = state.players.reduce(
      (acc, pl) => acc + pl.stats.netOffensivePressure,
      0
    );
    totalNetPressurePerRound += matchNetPressure / rounds;

    const p1Won = state.winnerIds.includes('bot_1');
    const p2Won = state.winnerIds.includes('bot_2');
    if (p1Won) firstPlayerWins++;
    if (p2Won) secondPlayerWins++;

    for (const pl of state.players) {
      totalExtraMoves += pl.stats.extraMovesEarned;
      totalEvolutions += pl.stats.evolutionsPerformed;
      totalBoosts += pl.stats.boostsPerformed;
      totalManaCollected += pl.stats.manaCollected;
      totalSecondaryCasts += pl.stats.secondaryCasts || 0;
      totalCooldownBlocked += pl.stats.abilityBlocks || 0;
      totalPassiveTriggers += pl.stats.passiveTriggers || 0;
      totalCooldownTicks += pl.stats.cooldownTicks || 0;
    }

    const recordTeam = (
      initialIds: string[],
      playerState: (typeof state.players)[0],
      won: boolean
    ) => {
      const sortedPair = [...initialIds].sort() as [string, string];
      const pairKey = sortedPair.join('+');
      const ps = pairStats.get(pairKey) || { matches: 0, wins: 0 };
      ps.matches += 1;
      if (won) ps.wins += 1;
      pairStats.set(pairKey, ps);

      for (let i = 0; i < initialIds.length; i++) {
        const baseId = initialIds[i];
        const mStat = statsMap.get(baseId);
        if (mStat) {
          mStat.picks += 1;
          if (won) mStat.wins += 1;
          mStat.totalDamage += playerState.stats.effectiveHpDamageDealt / 2;
          mStat.totalHeal += playerState.stats.effectiveHealingDone / 2;
          mStat.totalNetPressure += playerState.stats.netOffensivePressure / 2;
          mStat.evolutions += playerState.monsters[i]?.isEvolved ? 1 : 0;
          mStat.casts += playerState.monsters[i]?.timesCast || 0;
          const monsterStates = playerState.monsters[i]?.abilityStates || [];
          let secCasts = 0;
          let blockedCasts = 0;
          let passiveCasts = 0;
          for (const rt of monsterStates) {
            if (rt.kind === 'secondary') {
              secCasts += rt.totalActivations;
              blockedCasts += rt.blockedActivations;
            } else if (rt.kind === 'passive') {
              passiveCasts += rt.totalActivations;
            }
          }
          mStat.secondaryCasts += secCasts;
          mStat.cooldownBlocked += blockedCasts;
          mStat.passiveTriggers += passiveCasts;
        }
        const def = getMonsterById(baseId);
        if (def && won) {
          elementWins[def.element] += 1;
        }
      }
    };

    recordTeam(p1Monsters, state.players[0], p1Won);
    recordTeam(p2Monsters, state.players[1], p2Won);
  }

  const totalPicks = config.matchCount * 2;
  const monsterMetrics: MonsterSimulationMetrics[] = [];

  for (const [mId, st] of statsMap.entries()) {
    const def = getMonsterById(mId);
    if (!def) continue;
    const winRate = st.picks > 0 ? (st.wins / st.picks) * 100 : 0;
    const pickRate = totalPicks > 0 ? (st.picks / totalPicks) * 100 : 0;

    let balanceFlag: MonsterSimulationMetrics['balanceFlag'] = 'balanced';
    if (st.picks < 4) {
      balanceFlag = 'low_sample';
    } else if (winRate >= 64) {
      balanceFlag = 'overpowered';
    } else if (winRate <= 36) {
      balanceFlag = 'underpowered';
    }

    monsterMetrics.push({
      monsterId: mId,
      name: def.name,
      element: def.element,
      picks: st.picks,
      wins: st.wins,
      winRate: Number(winRate.toFixed(1)),
      pickRate: Number(pickRate.toFixed(1)),
      avgDamageContribution:
        st.picks > 0 ? Number((st.totalDamage / st.picks).toFixed(1)) : 0,
      avgHealContribution:
        st.picks > 0 ? Number((st.totalHeal / st.picks).toFixed(1)) : 0,
      avgNetPressureContribution:
        st.picks > 0 ? Number((st.totalNetPressure / st.picks).toFixed(1)) : 0,
      evolutionsCount: st.evolutions,
      abilitiesCastCount: st.casts,
      secondaryCastsCount: st.secondaryCasts,
      cooldownBlockedCount: st.cooldownBlocked,
      passiveTriggersCount: st.passiveTriggers,
      balanceFlag,
    });
  }

  monsterMetrics.sort((a, b) => b.winRate - a.winRate);

  const topSynergyPairs = Array.from(pairStats.entries())
    .map(([key, val]) => {
      const [a, b] = key.split('+');
      return {
        pair: [a, b] as [string, string],
        matches: val.matches,
        wins: val.wins,
        winRate: Number(((val.wins / val.matches) * 100).toFixed(1)),
      };
    })
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate)
    .slice(0, 8);

  const fpWinRate = Number(
    ((firstPlayerWins / Math.max(1, config.matchCount)) * 100).toFixed(1)
  );
  const spWinRate = Number(
    ((secondPlayerWins / Math.max(1, config.matchCount)) * 100).toFixed(1)
  );

  const sortedRounds = [...completedRoundsList].sort((a, b) => a - b);
  const longMatches = completedRoundsList.filter((r) => r > 20).length;
  const prematureMatches = completedRoundsList.filter((r) => r <= 2).length;

  const stallingBenchmark =
    config.includeStallingBenchmark !== false
      ? runStallingSpecialistBenchmark(
          Math.min(16, Math.max(6, Math.floor(config.matchCount / 4))),
          config.seed + 9001
        )
      : {
          matchesRun: 0,
          avgCompletedRounds: 0,
          p50CompletedRounds: 0,
          p90CompletedRounds: 0,
          p95CompletedRounds: 0,
          longMatchRatePct: 0,
          avgNetOffensivePressurePerRound: 0,
        };

  return {
    totalMatches: config.matchCount,
    mode: config.mode,
    difficulty: config.difficulty,
    seedStart: config.seed,
    avgTurnsPerMatch: Number(
      (totalTurns / Math.max(1, config.matchCount)).toFixed(1)
    ),
    avgCompletedRounds: Number(
      (totalCompletedRounds / Math.max(1, config.matchCount)).toFixed(1)
    ),
    p50CompletedRounds: computePercentile(sortedRounds, 50),
    p90CompletedRounds: computePercentile(sortedRounds, 90),
    p95CompletedRounds: computePercentile(sortedRounds, 95),
    p99CompletedRounds: computePercentile(sortedRounds, 99),
    longMatchRatePct: Number(
      ((longMatches / Math.max(1, config.matchCount)) * 100).toFixed(1)
    ),
    prematureMatchRatePct: Number(
      ((prematureMatches / Math.max(1, config.matchCount)) * 100).toFixed(1)
    ),
    drawRatePct: Number(
      ((drawMatches / Math.max(1, config.matchCount)) * 100).toFixed(1)
    ),
    avgNetOffensivePressurePerRound: Number(
      (totalNetPressurePerRound / Math.max(1, config.matchCount)).toFixed(2)
    ),
    firstPlayerWinRate: fpWinRate,
    secondPlayerWinRate: spWinRate,
    pairedSymmetryDelta: Number(Math.abs(fpWinRate - spWinRate).toFixed(1)),
    avgExtraMovesPerMatch: Number(
      (totalExtraMoves / Math.max(1, config.matchCount)).toFixed(2)
    ),
    avgEvolutionsPerMatch: Number(
      (totalEvolutions / Math.max(1, config.matchCount)).toFixed(2)
    ),
    avgBoostsPerMatch: Number(
      (totalBoosts / Math.max(1, config.matchCount)).toFixed(2)
    ),
    avgManaCollectedPerMatch: Number(
      (totalManaCollected / Math.max(1, config.matchCount)).toFixed(1)
    ),
    avgSecondaryCastsPerMatch: Number(
      (totalSecondaryCasts / Math.max(1, config.matchCount)).toFixed(2)
    ),
    avgCooldownBlockedPerMatch: Number(
      (totalCooldownBlocked / Math.max(1, config.matchCount)).toFixed(2)
    ),
    avgPassiveTriggersPerMatch: Number(
      (totalPassiveTriggers / Math.max(1, config.matchCount)).toFixed(2)
    ),
    secondaryCastRatePct: Number(
      ( (totalSecondaryCasts / Math.max(1, totalSecondaryCasts + totalCooldownBlocked)) * 100 ).toFixed(1)
    ),
    avgCooldownTicksPerMatch: Number(
      (totalCooldownTicks / Math.max(1, config.matchCount)).toFixed(2)
    ),
    elementWinDistribution: elementWins,
    monsterMetrics,
    topSynergyPairs,
    stallingBenchmark,
    executionTimeMs: Date.now() - startTime,
  };
}
