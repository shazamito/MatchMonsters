/**
 * Gera docs/MONSTER_CATALOG.md a partir do catálogo e das MESMAS funções de descrição usadas no jogo.
 * Uso: npm run docs:catalog
 */
import { writeFileSync } from 'node:fs';
import { CATALOG, CATALOG_VERSION } from '@mm/content';
import { ELEMENTS, ELEMENT_LABEL, ROLE_LABEL, describePrimary, describeTriggered, primaryDamageProfile } from '@mm/engine';

const L: string[] = [];
L.push('# Catálogo de monstros', '');
L.push(`Versão \`${CATALOG_VERSION}\` — **gerado** por \`npm run docs:catalog\` a partir de \`packages/game-content\` com as funções de descrição do motor (\`describe.ts\`). Não edite à mão.`, '');
L.push(`${CATALOG.baseFormIds.length} espécies (6 por elemento), cada uma com forma base e evoluída (${Object.keys(CATALOG.forms).length} formas). Primária = somente dano, ativação automática ao completar a mana. Secundárias/passivas têm recarga que começa após o fim de todos os efeitos vinculados.`, '');
for (const el of ELEMENTS) {
  L.push(`## ${ELEMENT_LABEL[el]}`, '');
  for (const id of CATALOG.baseFormIds.filter((x) => CATALOG.forms[x]!.element === el)) {
    const base = CATALOG.forms[id]!;
    const evo = base.evolvesTo ? CATALOG.forms[base.evolvesTo]! : null;
    L.push(`### ${base.name} → ${evo?.name ?? '—'}`, '');
    L.push(`Papéis: ${base.roles.map((r) => ROLE_LABEL[r]).join(', ')}. ${base.flavor}`, '');
    L.push('| Forma | Custo | Primária | Dano g/e/p | Secundária / passiva |', '|---|---|---|---|---|');
    for (const f of [base, evo].filter((x): x is NonNullable<typeof x> => !!x)) {
      const p = primaryDamageProfile(f);
      const abil = f.abilities.map((a) => `**${a.name}** (${a.kind === 'secondary' ? 'secundária' : 'passiva'}): ${describeTriggered(a)}`).join('<br>');
      L.push(`| ${f.name} (${f.stage === 1 ? 'base' : 'evoluída'}) | ${f.primary.manaCost} | **${f.primary.name}**: ${describePrimary(f)} | ${p.guaranteed}/${p.expected}/${p.potential} | ${abil || '—'} |`);
    }
    L.push('');
  }
}
L.push('Legenda: g/e/p = dano garantido / esperado / potencial máximo da primária (sem mitigação; potencial inclui cargas/marcadores máximos).');
writeFileSync('docs/MONSTER_CATALOG.md', L.join('\n') + '\n');
console.log('docs/MONSTER_CATALOG.md gerado.');
