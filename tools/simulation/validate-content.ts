/**
 * Validação do catálogo de conteúdo (parte do `npm run ci`).
 * ERROS (saída 1): esquema inválido, distribuição de espécies, textos ausentes, primária não-dano, recarga ausente.
 * AVISOS (não falham): valores fora das faixas de triagem [H] do documento mestre — hipóteses, não regras.
 */
import { analyzeCatalog, outliers } from '@mm/balance';
import { CATALOG, CATALOG_VERSION } from '@mm/content';
import { ELEMENTS, describePrimary, describeTriggered, primaryDamageProfile, validateCatalog } from '@mm/engine';

const errors: string[] = [...validateCatalog(CATALOG)];
const warnings: string[] = [];

// Distribuição: 30 espécies, 6 por elemento [R].
const bases = CATALOG.baseFormIds.map((id) => CATALOG.forms[id]!);
if (bases.length !== 30) errors.push(`esperadas 30 espécies iniciais, encontradas ${bases.length}`);
for (const el of ELEMENTS) {
  const n = bases.filter((f) => f.element === el).length;
  if (n !== 6) errors.push(`elemento ${el}: ${n} espécies (esperado 6)`);
}
const species = new Set(bases.map((f) => f.speciesId));
if (species.size !== bases.length) errors.push('speciesId duplicado entre formas iniciais');

// Textos: toda forma precisa de nome, sabor e descrições geradas sem lacunas.
for (const f of Object.values(CATALOG.forms)) {
  if (!f.name.trim()) errors.push(`${f.id}: nome vazio`);
  if (!f.flavor.trim()) errors.push(`${f.id}: texto de sabor vazio`);
  if (!f.roles.length) errors.push(`${f.id}: sem papel tático`);
  const texts = [describePrimary(f), ...f.abilities.map((a) => describeTriggered(a))];
  for (const t of texts) if (/undefined|NaN|\[object/.test(t)) errors.push(`${f.id}: descrição com lacuna: ${t}`);
  if (f.abilities.length === 0) warnings.push(`${f.id}: sem habilidade secundária/passiva`);
}

// Faixas de triagem [H] para 80 PV (avisos). O critério decisivo é a duração/burst medidos no simulador.
const notes: string[] = [];
for (const stage of [1, 2] as const) {
  const forms = Object.values(CATALOG.forms).filter((f) => f.stage === stage);
  const exp = forms.map((f) => primaryDamageProfile(f).expected);
  const [lo, hi] = stage === 1 ? [8, 18] : [12, 25];
  const below = forms.filter((_, i) => exp[i]! < lo).length;
  notes.push(`primária estágio ${stage}: dano esperado ${Math.min(...exp)}–${Math.max(...exp)} (triagem [H] ${lo}–${hi}; ${below}/${forms.length} abaixo)`);
  for (const f of forms) {
    const p = primaryDamageProfile(f);
    const dpm = p.expected / f.primary.manaCost;
    const minDpm = stage === 1 ? 1.0 : 1.3;
    if (dpm < minDpm && !f.roles.includes('acumulador')) warnings.push(`${f.id} (est. ${stage}): ${dpm.toFixed(2)} dano/mana abaixo de ${minDpm}`);
    if (dpm > 2.5) warnings.push(`${f.id} (est. ${stage}): ${dpm.toFixed(2)} dano/mana acima de 2,5`);
    if (p.potential > 40) warnings.push(`${f.id}: potencial máximo ${p.potential} > 40 PV (verificar preparação/condição)`);
  }
}

// Índice evolutivo e outliers do orçamento [H].
const report = analyzeCatalog(CATALOG);
for (const r of report) {
  if (r.evolutionIndex !== null && (r.evolutionIndex < 1.1 || r.evolutionIndex > 2.0)) {
    warnings.push(`${r.speciesId}: índice evolutivo ${r.evolutionIndex} fora de 1,10–2,00 (hipótese inicial 1,25–1,60)`);
  }
}
for (const o of outliers(report.map((r) => ({ id: r.speciesId, v: r.base.budgetPerTurn })))) {
  warnings.push(`${o.id}: orçamento base por turno ${o.v} PVe é outlier (z=${o.z})`);
}

console.log(`Catálogo ${CATALOG_VERSION}: ${Object.keys(CATALOG.forms).length} formas, ${bases.length} espécies iniciais.`);
for (const n of notes) console.log(`  ${n}`);
if (warnings.length) {
  console.log(`\nAvisos [H] (${warnings.length}) — hipóteses de triagem, não falham a validação:`);
  for (const w of warnings) console.log(`  · ${w}`);
}
if (errors.length) {
  console.error(`\nERROS (${errors.length}):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nConteúdo válido.');
