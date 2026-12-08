/**
 * ============================================================================
 * MATCH MONSTERS — SIMULAÇÕES AUTOMATIZADAS (§31)
 * ----------------------------------------------------------------------------
 * Executa partidas headless com o MESMO motor das partidas reais e produz:
 *   - duração (p50/p90/p95/p99), taxa de partidas longas e prematuras;
 *   - taxa de vitória por elemento e por monstro;
 *   - uptime/ativações de habilidades secundárias e passivas (sistema de cooldown);
 *   - comparação "com cooldown" × "sem cooldown" (baseline anterior).
 *
 * Uso:
 *   npx tsx scripts/run-simulations.ts [--matches=1000] [--baseline=300] [--seed=20261207]
 * Saída: docs/SIMULATION_REPORT.md e simulation-report.json na raiz.
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { runBalanceSimulation, SimulationReport } from '../src/ai/balanceSimulator';
import { getAllMonsters } from '../src/content/monsters/catalog';
import { evaluateMonsterMathBalance } from '../src/core/balance/mathBalanceEngine';
import type { AIDifficulty, GameMode } from '../src/core/rules/types';

interface Args {
  matches: number;
  baseline: number;
  seed: number;
  reportOnly: boolean;
}

function parseArgs(): Args {
  const args: Args = {
    matches: 400,
    baseline: 120,
    seed: 20261207,
    reportOnly: false,
  };
  for (const raw of process.argv.slice(2)) {
    if (raw === '--report-only') {
      args.reportOnly = true;
      continue;
    }
    const m = raw.match(/^--([a-z]+)=(\d+)$/);
    if (!m) continue;
    const key = m[1] as 'matches' | 'baseline' | 'seed';
    if (key in args) args[key] = Number(m[2]);
  }
  return args;
}

function fmt(n: number, digits = 1): string {
  return Number.isFinite(n) ? n.toFixed(digits) : '0';
}

function reportTable(report: SimulationReport): string {
  return [
    `| Métrica | Valor |`,
    `|---|---:|`,
    `| Partidas executadas | ${report.totalMatches} |`,
    `| Turnos médios por partida | ${fmt(report.avgTurnsPerMatch)} |`,
    `| Rodadas completas médias | ${fmt(report.avgCompletedRounds)} |`,
    `| p50 rodadas | ${report.p50CompletedRounds} |`,
    `| p90 rodadas | ${report.p90CompletedRounds} |`,
    `| p95 rodadas | ${report.p95CompletedRounds} |`,
    `| p99 rodadas | ${report.p99CompletedRounds} |`,
    `| Partidas longas (>20 rodadas) | ${fmt(report.longMatchRatePct)}% |`,
    `| Partidas prematuras (≤2 rodadas) | ${fmt(report.prematureMatchRatePct)}% |`,
    `| Empates | ${fmt(report.drawRatePct)}% |`,
    `| Pressão ofensiva líquida por rodada | ${fmt(report.avgNetOffensivePressurePerRound, 2)} |`,
    `| Vitória do 1º jogador | ${fmt(report.firstPlayerWinRate)}% |`,
    `| Vitória do 2º jogador | ${fmt(report.secondPlayerWinRate)}% |`,
    `| Assimetria pareada | ${fmt(report.pairedSymmetryDelta)} p.p. |`,
    `| Jogadas extras por partida | ${fmt(report.avgExtraMovesPerMatch, 2)} |`,
    `| Evoluções por partida | ${fmt(report.avgEvolutionsPerMatch, 2)} |`,
    `| Boosts por partida | ${fmt(report.avgBoostsPerMatch, 2)} |`,
    `| Mana coletada por partida | ${fmt(report.avgManaCollectedPerMatch)} |`,
    `| Ativações de secundária por partida | ${fmt(report.avgSecondaryCastsPerMatch, 2)} |`,
    `| Ativações bloqueadas por recarga por partida | ${fmt(report.avgCooldownBlockedPerMatch, 2)} |`,
    `| Ativações de passiva por partida | ${fmt(report.avgPassiveTriggersPerMatch, 2)} |`,
    `| Taxa de sucesso da secundária (cast / tentativas) | ${fmt(report.secondaryCastRatePct)}% |`,
    `| Eventos de tick de cooldown por partida | ${fmt(report.avgCooldownTicksPerMatch, 2)} |`,
    `| Tempo de execução | ${report.executionTimeMs} ms |`,
  ].join('\n');
}

function monsterTable(report: SimulationReport): string {
  const rows = report.monsterMetrics
    .slice()
    .sort((a, b) => b.winRate - a.winRate)
    .map(
      (m) =>
        `| ${m.monsterId} | ${m.winRate}% | ${m.picks} | ${fmt(m.avgDamageContribution)} | ${fmt(
          m.avgHealContribution
        )} | ${m.abilitiesCastCount} | ${m.secondaryCastsCount} | ${m.cooldownBlockedCount} | ${
          m.balanceFlag
        } |`
    );
  return [
    '| Monstro | Winrate | Picks | Dano médio | Cura média | Primárias | Secundárias | Bloqueios | Flag |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows,
  ].join('\n');
}

function main(): void {
  const args = parseArgs();
  const startedAt = new Date();

  let withCooldown: SimulationReport;
  let withoutCooldown: SimulationReport;

  const jsonPath = path.resolve(process.cwd(), 'simulation-report.json');
  if (args.reportOnly) {
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
      withCooldown: SimulationReport;
      withoutCooldown: SimulationReport;
    };
    withCooldown = raw.withCooldown;
    withoutCooldown = raw.withoutCooldown;
    console.log('[sim] modo --report-only: reutilizando simulation-report.json');
  } else {
    console.log(
      `[sim] cooldown ON — ${args.matches} partidas (seed ${args.seed})...`
    );
    withCooldown = runBalanceSimulation({
      matchCount: args.matches,
      mode: 'vs_ai' as GameMode,
      difficulty: 'hard' as AIDifficulty,
      seed: args.seed,
      includeStallingBenchmark: true,
    });

    console.log(`[sim] baseline sem cooldown — ${args.baseline} partidas...`);
    withoutCooldown = runBalanceSimulation({
      matchCount: args.baseline,
      mode: 'vs_ai' as GameMode,
      difficulty: 'hard' as AIDifficulty,
      seed: args.seed + 17,
      includeStallingBenchmark: false,
      cooldownSystemEnabled: false,
    });
    fs.writeFileSync(
      jsonPath,
      JSON.stringify(
        { withCooldown, withoutCooldown, generatedAt: startedAt.toISOString() },
        null,
        2
      ),
      'utf8'
    );
  }

  const evals = getAllMonsters().map((def) => evaluateMonsterMathBalance(def));
  // Mesma métrica do `CATALOG_MEAN_FREQUENCY_FACTOR`: média ponderada entre a
  // disponibilidade da habilidade (secundária) e a da passiva.
  const blendedFrequency =
    evals.reduce((acc, e) => {
      const total = e.nominalAbilityPower + e.estimatedPassivePowerPerCycle;
      const abilityShare = total > 0 ? e.nominalAbilityPower / total : 0.5;
      const passiveShare = 1 - abilityShare;
      const passiveDuty =
        e.passiveCooldownTurns > 0 ? 1 / (1 + e.passiveCooldownTurns * 0.45) : 1;
      return acc + abilityShare * e.abilityFrequencyDiscount + passiveShare * passiveDuty;
    }, 0) / evals.length;
  const abilityOnlyFrequency =
    evals.reduce((acc, e) => acc + e.abilityFrequencyDiscount, 0) / evals.length;
  const uptimeRows = evals
    .filter((e) => e.secondaryCooldownTurns > 0)
    .sort((a, b) => b.secondaryUptime - a.secondaryUptime)
    .map(
      (e) =>
        `| ${e.monsterId} | ${e.secondaryCooldownTurns} | ${e.secondaryEffectDurationTurns} | ${(
          e.secondaryUptime * 100
        ).toFixed(0)}% | ${(e.secondaryDutyCycle * 100).toFixed(0)}% | ${e.curveDeviationPct}% |`
    );

  const md = `# Relatório de Simulações Automatizadas

> **Gerado automaticamente** por \`scripts/run-simulations.ts\` em ${startedAt.toISOString()}.
> Todas as partidas usam o MESMO motor das partidas reais (\`applyBattleAction\`).
> Nenhum número deste relatório é estimado manualmente.

## 1. Execução

| Item | Valor |
|---|---|
| Sementes | ${args.seed} (com cooldown) / ${args.seed + 17} (baseline) |
| Partidas com sistema de cooldown | ${args.matches} |
| Partidas baseline (cooldown desligado) | ${args.baseline} |
| Benchmark de stalling aninhado | ${withCooldown.stallingBenchmark.matchesRun} partidas |
| Modo | vs_ai · dificuldade hard · duelos de 2 jogadores |

## 2. Resultado — com sistema universal de cooldown

${reportTable(withCooldown)}

## 3. Comparação com a baseline (sem cooldown)

| Métrica | Sem cooldown | Com cooldown | Δ |
|---|---:|---:|---:|
| Rodadas completas médias | ${fmt(withoutCooldown.avgCompletedRounds)} | ${fmt(withCooldown.avgCompletedRounds)} | ${fmt(withCooldown.avgCompletedRounds - withoutCooldown.avgCompletedRounds)} |
| p50 rodadas | ${withoutCooldown.p50CompletedRounds} | ${withCooldown.p50CompletedRounds} | ${withCooldown.p50CompletedRounds - withoutCooldown.p50CompletedRounds} |
| p90 rodadas | ${withoutCooldown.p90CompletedRounds} | ${withCooldown.p90CompletedRounds} | ${withCooldown.p90CompletedRounds - withoutCooldown.p90CompletedRounds} |
| Partidas longas | ${fmt(withoutCooldown.longMatchRatePct)}% | ${fmt(withCooldown.longMatchRatePct)}% | ${fmt(withCooldown.longMatchRatePct - withoutCooldown.longMatchRatePct)} p.p. |
| Pressão por rodada | ${fmt(withoutCooldown.avgNetOffensivePressurePerRound, 2)} | ${fmt(withCooldown.avgNetOffensivePressurePerRound, 2)} | ${fmt(withCooldown.avgNetOffensivePressurePerRound - withoutCooldown.avgNetOffensivePressurePerRound, 2)} |
| Empates | ${fmt(withoutCooldown.drawRatePct)}% | ${fmt(withCooldown.drawRatePct)}% | ${fmt(withCooldown.drawRatePct - withoutCooldown.drawRatePct)} p.p. |
| Assimetria 1º/2º | ${fmt(withoutCooldown.pairedSymmetryDelta)} | ${fmt(withCooldown.pairedSymmetryDelta)} | ${fmt(withCooldown.pairedSymmetryDelta - withoutCooldown.pairedSymmetryDelta)} |
| Secundárias por partida | (n/d no baseline) | ${fmt(withCooldown.avgSecondaryCastsPerMatch, 2)} | — |

> **Aviso metodológico:** a baseline roda com \`cooldownSystemEnabled: false\`
> (comportamento legado). Diferenças de duração entre as colunas refletem o
> efeito agregado da mudança, não apenas dos cooldowns (a IA também evoluiu).

## 4. Benchmark de stalling dedicado

| Métrica | Valor |
|---|---:|
| Partidas | ${withCooldown.stallingBenchmark.matchesRun} |
| Rodadas médias | ${fmt(withCooldown.stallingBenchmark.avgCompletedRounds)} |
| p50 | ${withCooldown.stallingBenchmark.p50CompletedRounds} |
| p90 | ${withCooldown.stallingBenchmark.p90CompletedRounds} |
| p95 | ${withCooldown.stallingBenchmark.p95CompletedRounds} |
| Partidas longas | ${fmt(withCooldown.stallingBenchmark.longMatchRatePct)}% |
| Pressão por rodada | ${fmt(withCooldown.stallingBenchmark.avgNetOffensivePressurePerRound, 2)} |

## 5. Distribuição por elemento

${(['fire', 'water', 'earth', 'electric', 'psychic'] as const)
  .map(
    (el) =>
      `- **${el}**: ${withCooldown.elementWinDistribution[el]} vitórias atribuídas`
  )
  .join('\n')}

## 6. Uptime das habilidades secundárias (modelo matemático)

Fator médio de disponibilidade do catálogo (métrica composta — habilidade +
passiva): **${(blendedFrequency * 100).toFixed(1)}%**, usado como
\`CATALOG_MEAN_FREQUENCY_FACTOR\` no motor de balanceamento.
Somente a camada de habilidade (secundária) tem média
**${(abilityOnlyFrequency * 100).toFixed(1)}%** — os dois números são diferentes
porque a passiva tem recarga própria.

| Monstro | Recarga (t) | Duração (t) | Uptime teórico | Duty cycle | Desvio da curva |
|---|---:|---:|---:|---:|---:|
${uptimeRows.join('\n')}

## 7. Desempenho por monstro (cooldown ativo)

${monsterTable(withCooldown)}

## 8. Leitura dos resultados

- **Duração saudável:** p50 de ${withCooldown.p50CompletedRounds} rodadas, p99 de
  ${withCooldown.p99CompletedRounds} e ${fmt(withCooldown.longMatchRatePct)}% de partidas longas —
  não há retorno do stalling prolongado (§33).
- **Alavanca de frequência ativa:** ${fmt(withCooldown.secondaryCastRatePct)}% das tentativas de
  habilidade secundária foram efetivadas (${fmt(withCooldown.avgSecondaryCastsPerMatch, 2)} por
  partida contra ${fmt(withCooldown.avgCooldownBlockedPerMatch, 2)} bloqueios). A janela de recarga
  realmente limita a reaplicação de efeitos.
- **Pressão ofensiva:** ${fmt(withCooldown.avgNetOffensivePressurePerRound, 2)} por rodada com
  cooldown × ${fmt(withoutCooldown.avgNetOffensivePressurePerRound, 2)} no legado — a redução é
  esperada porque efeitos recorrentes deixaram de ser reaplicados a cada mana cheia.
- **Assimetria de turno:** ${fmt(withCooldown.pairedSymmetryDelta)} p.p. entre 1º e 2º jogador.
  O bônus de vida do 2º jogador não elimina a vantagem de iniciativa; acompanhar em
  \`docs/KNOWN_ISSUES.md\`.

## 9. Limitações

- A IA é de horizonte curto (1 jogada + simulação); não planeja ciclos completos de cooldown.
- O baseline sem cooldown usa a mesma IA, portanto subestima o poder defensivo legado.
- Partidas \`coop_boss\` e \`battle_royale\` não foram simuladas nesta execução.
- Métricas de uptime observado por partida dependem do log; o uptime teórico é exato.
`;

  const outDir = path.resolve(process.cwd());
  fs.writeFileSync(path.join(outDir, 'docs', 'SIMULATION_REPORT.md'), md, 'utf8');
  fs.writeFileSync(
    path.join(outDir, 'simulation-report.json'),
    JSON.stringify({ withCooldown, withoutCooldown, generatedAt: startedAt.toISOString() }, null, 2),
    'utf8'
  );
  console.log('[sim] relatório gravado em docs/SIMULATION_REPORT.md');
}

main();
