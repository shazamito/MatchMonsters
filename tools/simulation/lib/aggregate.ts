/** Agregação das métricas do simulador e relatório Markdown. Somente números medidos; nada estimado aqui. */
import { wilson, round } from '@mm/balance';
import { CATALOG } from '@mm/content';
import type { Mode } from '@mm/engine';
import type { MatchRecord, SeatRecord } from './match.ts';

export function percentiles(values: number[], ps = [50, 90, 95, 99]): Record<string, number> & { max: number; mean: number; n: number } {
  const v = values.slice().sort((a, b) => a - b);
  const out: Record<string, number> = {};
  for (const p of ps) out[`p${p}`] = v.length ? v[Math.min(v.length - 1, Math.ceil((p / 100) * v.length) - 1)]! : 0;
  return Object.assign(out, { max: v.length ? v[v.length - 1]! : 0, mean: v.length ? round(v.reduce((s, x) => s + x, 0) / v.length) : 0, n: v.length });
}

const median = (values: number[]) => percentiles(values, [50]).p50 ?? 0;
const rate = (wins: number, n: number) => ({ n, wins, rate: n ? round(wins / n, 4) : 0, ci95: wilson(wins, n) });

export interface ModeAggregate {
  matches: number;
  reasons: Record<string, number>;
  draws: number;
  rounds: ReturnType<typeof percentiles>;
  roundsOver20: number;
  reachedRoundLimit: number;
  seatWinRate: ReturnType<typeof rate>[];
  firstMoverWinRate: ReturnType<typeof rate>;
  msPerMatch: ReturnType<typeof percentiles>;
  rootDamage: ReturnType<typeof percentiles>;
  maxRootDamagePerMatch: ReturnType<typeof percentiles>;
  earlyBigChains: number;
  earlyKills: number;
  killsFromNearFull: number;
  firstPrimaryRound: number;
  lost25Round: number;
  lost50Round: number;
  firstEvolutionRound: number;
  secondEvolutionRound: number;
  evolvedByRound1Pct: number;
  evolvedByRound2Pct: number;
  winRateEvolvedByR2: ReturnType<typeof rate>;
  winRateNotEvolvedByR2: ReturnType<typeof rate>;
  perSeatAvg: { fruitsGained: number; evolutions: number; boosts: number; extraActions: number; primaries: number; triggered: number; damageDealt: number; healed: number; shieldAbsorbed: number; actionsLostToCc: number; timeouts: number; manualActions: number };
  maxManualInTurn: number;
  capHits: number;
  shuffles: number;
  timeouts: number;
}

export interface Aggregate {
  meta: Record<string, unknown>;
  health: {
    matches: number;
    rejectedIntents: number;
    rejectedSamples: { reason: string; intent: string }[];
    stepLimitHits: number;
    incidents: number;
    incidentSamples: string[];
    technicalResults: number;
    replayChecked: number;
    replayMismatches: number;
  };
  byMode: Partial<Record<Mode, ModeAggregate>>;
  duelByStrategy: Record<string, ReturnType<typeof rate>>;
  duelStrategyMatrix: Record<string, Record<string, ReturnType<typeof rate>>>;
  bySpecies: Record<string, { name: string; element: string; duel: ReturnType<typeof rate>; allModesSeats: number; primariesPerSeat: number; triggeredPerSeat: number; evolvedPct: number }>;
  duelByElement: Record<string, ReturnType<typeof rate>>;
  coverage: { duelPairsSeen: number; duelPairsTotal: number; speciesSeen: number; speciesTotal: number; modes: Record<string, number> };
}

function modeAggregate(recs: MatchRecord[]): ModeAggregate {
  const reasons: Record<string, number> = {};
  for (const r of recs) {
    const k = r.result?.reason ?? 'unfinished';
    reasons[k] = (reasons[k] ?? 0) + 1;
  }
  const seats = recs.flatMap((r) => r.seats);
  const nSeats = Math.max(1, seats.length);
  const avg = (f: (s: SeatRecord) => number) => round(seats.reduce((a, s) => a + f(s), 0) / nSeats);
  const players = recs[0]?.seats.length ?? 0;
  const seatWinRate = Array.from({ length: players }, (_, i) => rate(recs.filter((r) => r.seats[i]?.won && !r.result?.draw).length, recs.length));
  const firstMover = rate(recs.filter((r) => r.result && !r.result.draw && r.result.winners.includes(r.spec.firstSeat)).length, recs.length);
  const evolvedR2 = seats.filter((s) => s.firstEvolutionRound !== null && s.firstEvolutionRound <= 2);
  const notEvolvedR2 = seats.filter((s) => !(s.firstEvolutionRound !== null && s.firstEvolutionRound <= 2));
  const nn = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  return {
    matches: recs.length,
    reasons,
    draws: recs.filter((r) => r.result?.draw).length,
    rounds: percentiles(recs.map((r) => r.rounds)),
    roundsOver20: recs.filter((r) => r.rounds > 20).length,
    reachedRoundLimit: recs.filter((r) => r.result?.reason === 'round_limit').length,
    seatWinRate,
    firstMoverWinRate: firstMover,
    msPerMatch: percentiles(recs.map((r) => round(r.durationMs, 1))),
    rootDamage: percentiles(recs.flatMap((r) => r.rootDamages)),
    maxRootDamagePerMatch: percentiles(recs.map((r) => r.maxRootDamage)),
    earlyBigChains: recs.reduce((a, r) => a + r.earlyBigChains, 0),
    earlyKills: recs.reduce((a, r) => a + r.earlyKills, 0),
    killsFromNearFull: recs.reduce((a, r) => a + r.killsFromNearFull, 0),
    firstPrimaryRound: median(nn(seats.map((s) => s.firstPrimaryRound))),
    lost25Round: median(nn(seats.map((s) => s.lost25Round))),
    lost50Round: median(nn(seats.map((s) => s.lost50Round))),
    firstEvolutionRound: median(nn(seats.map((s) => s.firstEvolutionRound))),
    secondEvolutionRound: median(nn(seats.map((s) => s.secondEvolutionRound))),
    evolvedByRound1Pct: round((100 * seats.filter((s) => s.firstEvolutionRound === 1).length) / nSeats, 2),
    evolvedByRound2Pct: round((100 * evolvedR2.length) / nSeats, 2),
    winRateEvolvedByR2: rate(evolvedR2.filter((s) => s.won).length, evolvedR2.length),
    winRateNotEvolvedByR2: rate(notEvolvedR2.filter((s) => s.won).length, notEvolvedR2.length),
    perSeatAvg: {
      fruitsGained: avg((s) => s.stats.fruitsGained),
      evolutions: avg((s) => s.stats.evolutions),
      boosts: avg((s) => s.stats.boosts),
      extraActions: avg((s) => s.stats.extraActions),
      primaries: avg((s) => s.stats.primaries),
      triggered: avg((s) => s.stats.triggered),
      damageDealt: avg((s) => s.stats.damageDealt),
      healed: avg((s) => s.stats.healed),
      shieldAbsorbed: avg((s) => s.stats.shieldAbsorbed),
      actionsLostToCc: avg((s) => s.stats.actionsLostToCc),
      timeouts: avg((s) => s.stats.timeouts),
      manualActions: avg((s) => s.manualActions),
    },
    maxManualInTurn: Math.max(0, ...seats.map((s) => s.maxManualInTurn)),
    capHits: recs.reduce((a, r) => a + r.capHits, 0),
    shuffles: recs.reduce((a, r) => a + r.shuffles, 0),
    timeouts: recs.reduce((a, r) => a + r.timeouts, 0),
  };
}

export function aggregate(recs: MatchRecord[], meta: Record<string, unknown>, replay: { checked: number; mismatches: number }): Aggregate {
  const byMode: Aggregate['byMode'] = {};
  for (const mode of ['duel', 'ffa3', 'ffa4', 'team2v2', 'ffa5', 'ffa6', 'team3v3'] as Mode[]) {
    const m = recs.filter((r) => r.spec.mode === mode);
    if (m.length) byMode[mode] = modeAggregate(m);
  }
  const duel = recs.filter((r) => r.spec.mode === 'duel' && r.result && !r.result.draw && r.result.reason === 'elimination');
  const duelAll = recs.filter((r) => r.spec.mode === 'duel');

  const byStrat: Record<string, { w: number; n: number }> = {};
  const matrix: Record<string, Record<string, { w: number; n: number }>> = {};
  for (const r of duelAll) {
    const [a, b] = r.seats;
    if (!a || !b) continue;
    for (const [me, op] of [
      [a, b],
      [b, a],
    ] as const) {
      const s = (byStrat[me.strategy] ??= { w: 0, n: 0 });
      s.n++;
      if (me.won && !r.result?.draw) s.w++;
      if (me.strategy !== op.strategy) {
        const cell = ((matrix[me.strategy] ??= {})[op.strategy] ??= { w: 0, n: 0 });
        cell.n++;
        if (me.won && !r.result?.draw) cell.w++;
      }
    }
  }
  const species: Aggregate['bySpecies'] = {};
  for (const id of CATALOG.baseFormIds) {
    const f = CATALOG.forms[id]!;
    const evo = f.evolvesTo;
    const duelSeats = duelAll.flatMap((r) => r.seats.filter((s) => s.forms.includes(id)).map((s) => ({ s, r })));
    const allSeats = recs.flatMap((r) => r.seats.filter((s) => s.forms.includes(id)));
    const n = Math.max(1, allSeats.length);
    species[id] = {
      name: f.name,
      element: f.element,
      duel: rate(duelSeats.filter(({ s, r }) => s.won && !r.result?.draw).length, duelSeats.length),
      allModesSeats: allSeats.length,
      primariesPerSeat: round(allSeats.reduce((a, s) => a + (s.primariesByForm[id] ?? 0) + (evo ? (s.primariesByForm[evo] ?? 0) : 0), 0) / n),
      triggeredPerSeat: round(allSeats.reduce((a, s) => a + (s.triggeredByForm[id] ?? 0) + (evo ? (s.triggeredByForm[evo] ?? 0) : 0), 0) / n),
      // Evoluiu esta espécie: houve primária/gatilho da forma evoluída OU contamos evoluções do assento (aproximação conservadora: só formas evoluídas observadas).
      evolvedPct: round((100 * allSeats.filter((s) => evo && ((s.primariesByForm[evo] ?? 0) > 0 || (s.triggeredByForm[evo] ?? 0) > 0)).length) / n, 1),
    };
  }
  const byElement: Record<string, { w: number; n: number }> = {};
  for (const r of duelAll) {
    for (const s of r.seats) {
      for (const id of s.forms) {
        const el = CATALOG.forms[id]!.element;
        const e = (byElement[el] ??= { w: 0, n: 0 });
        e.n++;
        if (s.won && !r.result?.draw) e.w++;
      }
    }
  }
  const pairKey = (forms: string[]) => forms.slice().sort().join('+');
  const pairs = new Set(duelAll.flatMap((r) => r.seats.map((s) => pairKey(s.forms))));
  const seenSpecies = new Set(recs.flatMap((r) => r.seats.flatMap((s) => s.forms)));
  const rejected = recs.flatMap((r) => r.rejected);
  const incidents = recs.flatMap((r) => r.incidents);
  void duel;
  return {
    meta,
    health: {
      matches: recs.length,
      rejectedIntents: rejected.length,
      rejectedSamples: rejected.slice(0, 10),
      stepLimitHits: recs.filter((r) => r.stepLimitHit).length,
      incidents: incidents.length,
      incidentSamples: [...new Set(incidents)].slice(0, 10),
      technicalResults: recs.filter((r) => r.result?.reason === 'technical').length,
      replayChecked: replay.checked,
      replayMismatches: replay.mismatches,
    },
    byMode,
    duelByStrategy: Object.fromEntries(Object.entries(byStrat).map(([k, v]) => [k, rate(v.w, v.n)])),
    duelStrategyMatrix: Object.fromEntries(Object.entries(matrix).map(([k, row]) => [k, Object.fromEntries(Object.entries(row).map(([o, v]) => [o, rate(v.w, v.n)]))])),
    bySpecies: species,
    duelByElement: Object.fromEntries(Object.entries(byElement).map(([k, v]) => [k, rate(v.w, v.n)])),
    coverage: {
      duelPairsSeen: pairs.size,
      duelPairsTotal: 0,
      speciesSeen: seenSpecies.size,
      speciesTotal: CATALOG.baseFormIds.length,
      modes: Object.fromEntries(Object.entries(byMode).map(([k, v]) => [k, v!.matches])),
    },
  };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const ci = (r: { ci95: [number, number] }) => `${pct(r.ci95[0])}–${pct(r.ci95[1])}`;

export function toMarkdown(a: Aggregate): string {
  const L: string[] = [];
  const m = a.meta;
  L.push(`# Relatório de simulação — ${String(m.label)}`, '');
  L.push('> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).', '');
  L.push('| Campo | Valor |', '|---|---|');
  for (const k of ['startedAt', 'command', 'matches', 'seedBase', 'engineVersion', 'rulesVersion', 'catalogVersion', 'configOverrides', 'strategies', 'node', 'durationMs']) {
    L.push(`| ${k} | ${typeof m[k] === 'object' ? '`' + JSON.stringify(m[k]) + '`' : String(m[k])} |`);
  }
  L.push('', '## Saúde do motor', '');
  const h = a.health;
  L.push('| Verificação | Resultado |', '|---|---|');
  L.push(`| Partidas | ${h.matches} |`);
  L.push(`| Intenções de estratégia rejeitadas pelo motor (esperado 0) | ${h.rejectedIntents} |`);
  L.push(`| Partidas que atingiram limite de passos (esperado 0) | ${h.stepLimitHits} |`);
  L.push(`| Incidentes técnicos (esperado 0) | ${h.incidents} |`);
  L.push(`| Resultados técnicos | ${h.technicalResults} |`);
  L.push(`| Replays verificados (hash final idêntico) | ${h.replayChecked - h.replayMismatches}/${h.replayChecked} |`);
  if (h.rejectedSamples.length) L.push('', 'Amostras rejeitadas: `' + JSON.stringify(h.rejectedSamples.slice(0, 3)) + '`');
  if (h.incidentSamples.length) L.push('', 'Incidentes: ' + h.incidentSamples.map((s) => '`' + s + '`').join(', '));

  L.push('', '## Por modo', '');
  const modes = Object.entries(a.byMode) as [string, ModeAggregate][];
  const row = (label: string, f: (x: ModeAggregate) => string) => L.push(`| ${label} | ${modes.map(([, x]) => f(x)).join(' | ')} |`);
  L.push(`| Métrica | ${modes.map(([k]) => k).join(' | ')} |`, `|---|${modes.map(() => '---').join('|')}|`);
  row('Partidas', (x) => String(x.matches));
  row('Motivos de fim', (x) => Object.entries(x.reasons).map(([k, v]) => `${k}: ${v}`).join(', '));
  row('Empates', (x) => String(x.draws));
  row('Rodadas P50 / P90 / P95 / P99 / máx', (x) => `${x.rounds.p50} / ${x.rounds.p90} / ${x.rounds.p95} / ${x.rounds.p99} / ${x.rounds.max}`);
  row('Partidas > 20 rodadas', (x) => String(x.roundsOver20));
  row('Chegaram ao limite de rodadas', (x) => String(x.reachedRoundLimit));
  row('Vitória de quem começa (IC95)', (x) => `${pct(x.firstMoverWinRate.rate)} (${ci(x.firstMoverWinRate)})`);
  row('Vitória por assento', (x) => x.seatWinRate.map((r) => pct(r.rate)).join(' / '));
  row('Dano por ação raiz P50/P90/P95/P99/máx', (x) => `${x.rootDamage.p50} / ${x.rootDamage.p90} / ${x.rootDamage.p95} / ${x.rootDamage.p99} / ${x.rootDamage.max}`);
  row('Cadeias > 40 PV nas rodadas 1–2', (x) => String(x.earlyBigChains));
  row('Eliminações nas rodadas 1–2', (x) => String(x.earlyKills));
  row('Eliminações a partir de ≥ 90% de vida no turno', (x) => String(x.killsFromNearFull));
  row('Rodada mediana: 1ª primária', (x) => String(x.firstPrimaryRound));
  row('Rodada mediana: perdeu 25% / 50%', (x) => `${x.lost25Round} / ${x.lost50Round}`);
  row('Rodada mediana: 1ª / 2ª evolução', (x) => `${x.firstEvolutionRound} / ${x.secondEvolutionRound}`);
  row('Evoluiu na rodada 1 / até a 2', (x) => `${x.evolvedByRound1Pct}% / ${x.evolvedByRound2Pct}%`);
  row('Vitória: evoluiu até R2 vs não', (x) => `${pct(x.winRateEvolvedByR2.rate)} (n=${x.winRateEvolvedByR2.n}) vs ${pct(x.winRateNotEvolvedByR2.rate)} (n=${x.winRateNotEvolvedByR2.n})`);
  row('Média por assento: frutas / evoluções / reforços', (x) => `${x.perSeatAvg.fruitsGained} / ${x.perSeatAvg.evolutions} / ${x.perSeatAvg.boosts}`);
  row('Média por assento: primárias / gatilhos / ações extras', (x) => `${x.perSeatAvg.primaries} / ${x.perSeatAvg.triggered} / ${x.perSeatAvg.extraActions}`);
  row('Média por assento: dano / cura / escudo absorvido', (x) => `${x.perSeatAvg.damageDealt} / ${x.perSeatAvg.healed} / ${x.perSeatAvg.shieldAbsorbed}`);
  row('Média por assento: ações perdidas por CC / timeouts', (x) => `${x.perSeatAvg.actionsLostToCc} / ${x.perSeatAvg.timeouts}`);
  row('Máx. ações manuais num turno / teto atingido', (x) => `${x.maxManualInTurn} / ${x.capHits}`);
  row('Embaralhamentos', (x) => String(x.shuffles));
  row('ms por partida P50/P95', (x) => `${x.msPerMatch.p50} / ${x.msPerMatch.p95}`);

  L.push('', '## Duelo — taxa de vitória por estratégia de QA', '');
  L.push('| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |', '|---|---|---|---|---|');
  for (const [k, r] of Object.entries(a.duelByStrategy).sort((x, y) => y[1].rate - x[1].rate)) L.push(`| ${k} | ${r.n} | ${r.wins} | ${pct(r.rate)} | ${ci(r)} |`);

  L.push('', '## Duelo — por elemento', '');
  L.push('| Elemento | n | Taxa | IC95 |', '|---|---|---|---|');
  for (const [k, r] of Object.entries(a.duelByElement).sort((x, y) => y[1].rate - x[1].rate)) L.push(`| ${k} | ${r.n} | ${pct(r.rate)} | ${ci(r)} |`);

  L.push('', '## Espécies', '');
  L.push('Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).', '');
  L.push('| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |', '|---|---|---|---|---|---|---|---|---|');
  for (const [, s] of Object.entries(a.bySpecies).sort((x, y) => y[1].duel.rate - x[1].duel.rate)) {
    L.push(`| ${s.name} | ${s.element} | ${s.duel.n} | ${pct(s.duel.rate)} | ${ci(s.duel)} | ${s.allModesSeats} | ${s.primariesPerSeat} | ${s.triggeredPerSeat} | ${s.evolvedPct}% |`);
  }
  L.push('', '## Cobertura', '');
  L.push(`- Duplas de duelo observadas: ${a.coverage.duelPairsSeen}/${a.coverage.duelPairsTotal}`);
  L.push(`- Espécies observadas: ${a.coverage.speciesSeen}/${a.coverage.speciesTotal}`);
  L.push(`- Partidas por modo: ${JSON.stringify(a.coverage.modes)}`);
  L.push('', '## Limitações', '');
  L.push('- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.');
  L.push('- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).');
  L.push('- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.');
  return L.join('\n') + '\n';
}
