/**
 * Tabela de balanceamento por monstro: modelo analítico [H] (@mm/balance) + números observados do simulador.
 * Uso: npx tsx tools/simulation/balance-report.ts [--sim docs/simulation/smoke.json] [--out docs/simulation/balance-report.md]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { MODEL, analyzeCatalog, round } from '@mm/balance';
import { CATALOG, CATALOG_VERSION } from '@mm/content';
import { ELEMENT_LABEL, ROLE_LABEL, describeEffect } from '@mm/engine';
import type { Aggregate } from './lib/aggregate.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : d;
};
const simPath = opt('sim', 'docs/simulation/smoke.json');
const out = opt('out', 'docs/simulation/balance-report.md');
const sim: Aggregate | null = existsSync(simPath) ? (JSON.parse(readFileSync(simPath, 'utf8')) as Aggregate) : null;

const L: string[] = [];
L.push(`# Tabela de balanceamento por monstro`, '');
L.push(`Catálogo \`${CATALOG_VERSION}\`. Gerado por \`npx tsx tools/simulation/balance-report.ts\`${sim ? ` com dados observados de \`${simPath}\` (${String(sim.meta.matches)} partidas, semente-base \`${String(sim.meta.seedBase)}\`)` : ' (sem dados de simulação)'}.`, '');
L.push('**Unidade PVe** = PV-equivalente do modelo [H] em `packages/balance` (hipóteses calibráveis, não medições):');
L.push(`mana/turno ${MODEL.manaPerTurn}, ações/turno ${MODEL.actionsPerTurn}, fruta ${MODEL.fruit} PVe, mana ${MODEL.mana} PVe, ação ${MODEL.action} PVe, sustento ${MODEL.sustain}.`, '');
L.push('Colunas: custo de mana; dano da primária (garantido / esperado / potencial); utilidades (secundárias/passivas com duração D, recarga C e uptime D/(D+C)); índice evolutivo = orçamento/turno evoluído ÷ base; taxa de vitória observada em duelo (IC95, efeito misto com parceira e estratégia).', '');
L.push('| Espécie | Forma | Elem. | Papéis | Custo | Dano g/e/p | Utilidades (D/C/uptime) | Orçam. PVe/turno | Índ. evol. | Duelo (IC95) | Justificativa / observação |');
L.push('|---|---|---|---|---|---|---|---|---|---|---|');

const report = analyzeCatalog(CATALOG);
for (const r of report) {
  for (const a of [r.base, r.evolved].filter((x): x is NonNullable<typeof x> => !!x)) {
    const f = CATALOG.forms[a.formId]!;
    const util = a.triggered
      .map((t) => {
        const def = f.abilities.find((x) => x.key === t.key)!;
        const fx = def.effects.map((e) => describeEffect(e)).join('; ');
        return `${t.name}: ${fx} (D${t.duration}/C${t.cooldown}${t.uptime !== null ? `/${Math.round(t.uptime * 100)}%` : ''})`;
      })
      .join('<br>');
    const s = sim?.bySpecies[r.base.formId];
    const duel = a.stage === 1 && s ? `${(s.duel.rate * 100).toFixed(1)}% (${(s.duel.ci95[0] * 100).toFixed(0)}–${(s.duel.ci95[1] * 100).toFixed(0)}%, n=${s.duel.n})` : '';
    const notes: string[] = [];
    if (a.stage === 1 && r.evolutionIndex !== null) {
      if (r.evolutionIndex > 1.6) notes.push('crescimento evolutivo acima da hipótese 1,25–1,60: revisar');
      else if (r.evolutionIndex < 1.25) notes.push('crescimento evolutivo modesto (compensado por utilidade?)');
    }
    if (a.stage === 1 && s && s.duel.n >= 60) {
      if (s.duel.ci95[0] > 0.5) notes.push('vence acima de 50% com IC — candidato a ajuste');
      if (s.duel.ci95[1] < 0.5) notes.push('vence abaixo de 50% com IC — candidato a reforço');
    }
    if (a.primary.potential > 40) notes.push('potencial > 40 PV: exige preparação');
    L.push(
      `| ${a.stage === 1 ? r.speciesId : ''} | ${a.name} (${a.stage === 1 ? 'base' : 'evol.'}) | ${ELEMENT_LABEL[f.element]} | ${f.roles.map((x) => ROLE_LABEL[x]).join(', ')} | ${a.manaCost} | ${a.primary.guaranteed}/${a.primary.expected}/${a.primary.potential} | ${util || '—'} | ${a.budgetPerTurn} | ${a.stage === 1 ? (r.evolutionIndex ?? '—') : ''} | ${duel} | ${notes.join('; ')} |`,
    );
  }
}
const idx = report.map((r) => r.evolutionIndex).filter((x): x is number => x !== null);
L.push('', `Índice evolutivo: mín ${Math.min(...idx)}, mediana ${round(idx.slice().sort((a, b) => a - b)[Math.floor(idx.length / 2)]!)}, máx ${Math.max(...idx)}.`);
L.push('', 'Observação: o orçamento em PVe é um modelo heurístico [H] para comparação relativa e detecção de outliers; as decisões de ajuste devem usar as métricas observadas (taxas com IC, burst, duração) do relatório de simulação, sem aplicar vários nerfs ao mesmo tempo.');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, L.join('\n') + '\n');
console.log(`Tabela gravada em ${out} (${report.length} espécies).`);
