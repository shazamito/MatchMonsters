/**
 * Simulador headless de QA/balanceamento (NÃO é modo de jogo; não é implantado).
 *
 * Uso:
 *   npx tsx tools/simulation/run.ts --matches 1000 --label smoke
 *   npx tsx tools/simulation/run.ts --matches 10000 --label triagem --modes duel:0.6,ffa3:0.1,ffa4:0.15,team2v2:0.15
 *   npx tsx tools/simulation/run.ts --matches 2000 --label frutas-10 --config fruitWeight=0.10
 *   npx tsx tools/simulation/run.ts --matches 2000 --label holdout --seed holdout-2026
 *
 * Opções: --seed <base> --strategies a,b,c --verify-replay <n> --out <dir> --matches-jsonl (grava registros por partida)
 *        --focus <formaBase> (duelo: um lado sempre leva a espécie; útil para medir um ajuste isolado)
 * Duelo: duplas estratificadas (cobre as duplas válidas em ciclo) e pares espelhados (mesma semente, lados/ordem invertidos).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG_VERSION, CATALOG } from '@mm/content';
import { ENGINE_VERSION, MODES, RULESET_VERSION, Rng, rngFromSeed, seedFromString, type MatchConfig, type Mode } from '@mm/engine';
import { aggregate, toMarkdown } from './lib/aggregate.ts';
import { allValidPairs, playMatch, randomTeams, type MatchRecord, type SimMatchSpec } from './lib/match.ts';
import { STRATEGY_IDS } from './lib/strategies.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1]! : d;
};
const flag = (k: string) => args.includes(`--${k}`);

const total = Number(opt('matches', '1000'));
const label = opt('label', `sim-${total}`);
const seedBase = opt('seed', 'mm-sim-v1');
const outDir = opt('out', 'docs/simulation');
const verifyReplay = Number(opt('verify-replay', String(Math.min(50, total))));
const focus = opt('focus', '');
if (focus && !CATALOG.baseFormIds.includes(focus)) {
  console.error(`--focus: forma base desconhecida ${focus}`);
  process.exit(2);
}
const strategies = opt('strategies', STRATEGY_IDS.join(',')).split(',').filter((s) => STRATEGY_IDS.includes(s));
const modeWeights = opt('modes', 'duel:0.55,ffa3:0.15,ffa4:0.15,team2v2:0.15')
  .split(',')
  .map((x) => x.split(':'))
  .map(([m, w]) => [m as Mode, Number(w ?? 1)] as const)
  .filter(([m]) => m in MODES);
const configOverrides: Partial<MatchConfig> = {};
for (const kv of opt('config', '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('=');
  if (!k || v === undefined) continue;
  (configOverrides as Record<string, unknown>)[k] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'null' ? null : v;
}

if (!Number.isFinite(total) || total < 1) {
  console.error('--matches inválido');
  process.exit(2);
}

// ---------------------------------------------------------------------------
// Plano de partidas (determinístico a partir da semente-base)
// ---------------------------------------------------------------------------
const planRng = new Rng(rngFromSeed(seedFromString(`plan:${seedBase}`)));
const weightSum = modeWeights.reduce((s, [, w]) => s + w, 0);
const counts = modeWeights.map(([m, w]) => [m, Math.round((total * w) / weightSum)] as [Mode, number]);
const diff = total - counts.reduce((s, [, n]) => s + n, 0);
if (counts[0]) counts[0][1] += diff;

const pairs = planRng.shuffle(allValidPairs());
let pairCursor = 0;
const specs: SimMatchSpec[] = [];
for (const [mode, n] of counts) {
  const players = MODES[mode].players;
  if (mode === 'duel') {
    for (let i = 0; i < n; i += 2) {
      const focusPairs = focus ? pairs.filter((p) => p.includes(focus)) : pairs;
      const first = focusPairs[pairCursor++ % focusPairs.length]!;
      const teams = randomTeams('duel', planRng, CATALOG, first);
      const strat = [planRng.pick(strategies), planRng.pick(strategies)];
      const seed = `${seedBase}:duel:${i / 2}`;
      specs.push({ id: `duel-${i}`, mode, teams, strategies: strat, seed, firstSeat: 0, config: configOverrides });
      // Espelho: mesmas equipes/estratégias/semente com lados (e portanto ordem) invertidos.
      if (i + 1 < n) specs.push({ id: `duel-${i + 1}`, mode, teams: [teams[1]!, teams[0]!], strategies: [strat[1]!, strat[0]!], seed, firstSeat: 0, config: configOverrides });
    }
  } else {
    for (let i = 0; i < n; i++) {
      const teams = randomTeams(mode, planRng);
      const strat = Array.from({ length: players }, () => planRng.pick(strategies));
      specs.push({ id: `${mode}-${i}`, mode, teams, strategies: strat, seed: `${seedBase}:${mode}:${i}`, firstSeat: planRng.int(0, players - 1), config: configOverrides });
    }
  }
}

// ---------------------------------------------------------------------------
const startedAt = new Date().toISOString();
const t0 = performance.now();
const records: MatchRecord[] = [];
let lastLog = t0;
for (const spec of specs) {
  records.push(playMatch(spec));
  if (performance.now() - lastLog > 5000) {
    lastLog = performance.now();
    console.log(`  ${records.length}/${specs.length} partidas (${((lastLog - t0) / 1000).toFixed(0)} s)`);
  }
}
// Verificação de determinismo: mesma especificação => mesmo hash final.
let mismatches = 0;
const toVerify = records.slice(0, verifyReplay);
for (const r of toVerify) {
  const again = playMatch(r.spec);
  if (again.finalHash !== r.finalHash) {
    mismatches++;
    console.error(`replay divergente: ${r.spec.id} ${r.finalHash} != ${again.finalHash}`);
  }
}
const durationMs = Math.round(performance.now() - t0);

const agg = aggregate(
  records,
  {
    label,
    startedAt,
    command: `npx tsx tools/simulation/run.ts ${args.join(' ')}`.trim(),
    matches: records.length,
    seedBase,
    engineVersion: ENGINE_VERSION,
    rulesVersion: RULESET_VERSION,
    catalogVersion: CATALOG_VERSION,
    configOverrides,
    strategies,
    focus: focus || null,
    node: process.version,
    durationMs,
  },
  { checked: toVerify.length, mismatches },
);
agg.coverage.duelPairsTotal = allValidPairs().length;

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, `${label}.json`), JSON.stringify(agg, null, 2));
writeFileSync(join(outDir, `${label}.md`), toMarkdown(agg));
if (flag('matches-jsonl')) {
  mkdirSync('reports/tmp', { recursive: true });
  writeFileSync(join('reports/tmp', `${label}.matches.jsonl`), records.map((r) => JSON.stringify({ ...r, rootDamages: undefined })).join('\n'));
}

const h = agg.health;
console.log(`\n${records.length} partidas em ${(durationMs / 1000).toFixed(1)} s → ${join(outDir, `${label}.md`)}`);
console.log(`rejeitadas=${h.rejectedIntents} limitePassos=${h.stepLimitHits} incidentes=${h.incidents} técnicos=${h.technicalResults} replay=${h.replayChecked - h.replayMismatches}/${h.replayChecked}`);
for (const [mode, m] of Object.entries(agg.byMode)) {
  console.log(`${mode.padEnd(8)} n=${m!.matches} rodadas P50=${m!.rounds.p50} P95=${m!.rounds.p95} máx=${m!.rounds.max} >20=${m!.roundsOver20} limite=${m!.reachedRoundLimit} 1º=${(m!.firstMoverWinRate.rate * 100).toFixed(1)}% dano/raiz P99=${m!.rootDamage.p99} máx=${m!.rootDamage.max}`);
}
const failed = h.rejectedIntents > 0 || h.stepLimitHits > 0 || h.incidents > 0 || h.replayMismatches > 0;
process.exit(failed ? 1 : 0);
