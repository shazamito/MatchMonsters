/**
 * ============================================================================
 * MATCH MONSTERS — GERADOR DO CATÁLOGO DE MONSTROS (documentação auditável)
 * ----------------------------------------------------------------------------
 * Gera `docs/MONSTER_CATALOG.md` a partir das MESMAS definições usadas pelo
 * motor (`getMonsterAbilityUnits`). Nenhum valor é digitado à mão.
 *
 * Uso: npx tsx scripts/generate-monster-catalog.ts
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { getAllMonsters } from '../src/content/monsters/catalog';
import {
  describeEffect,
  getMonsterAbilityUnits,
} from '../src/core/abilities/abilityRegistry';
import type { MonsterDefinition } from '../src/core/rules/types';

function unitCell(def: MonsterDefinition): string {
  const units = getMonsterAbilityUnits(def);
  return units.primary.effects.map(describeEffect).join('; ');
}

function summarize(effects: Parameters<typeof describeEffect>[0][]): string {
  if (effects.length === 0) return '—';
  return effects.map(describeEffect).join('; ');
}

function main(): void {
  const monsters = getAllMonsters().sort((a, b) => {
    if (a.element !== b.element) return a.element.localeCompare(b.element);
    if (a.stage !== b.stage) return a.stage - b.stage;
    return a.id.localeCompare(b.id);
  });

  const lines: string[] = [];
  lines.push('# MONSTER_CATALOG — Catálogo Completo (60 Formas)');
  lines.push('');
  lines.push('> ## ⚠️ TABELA GERADA AUTOMATICAMENTE');
  lines.push('>');
  lines.push('> **Nenhum valor desta tabela foi digitado à mão.** As linhas são produzidas por');
  lines.push('> `scripts/generate-monster-catalog.ts`, que importa as definições reais do motor:');
  lines.push('>');
  lines.push('> ```bash');
  lines.push('> npx tsx scripts/generate-monster-catalog.ts');
  lines.push('> ```');
  lines.push('>');
  lines.push('> A geração usa `getMonsterAbilityUnits` (deriva primária/secundária/passiva de');
  lines.push('> `ability.effects` e `passive.effects`), `describeEffect` e os campos');
  lines.push('> `cooldownTurns`, `effectDurationTurns`, `category`, `powerScore` e');
  lines.push('> `theoreticalUptime` de `AbilityUnitDefinition` — as mesmas estruturas que o');
  lines.push('> motor consulta em partida.');
  lines.push('>');
  lines.push('> Se qualquer definição mudar, **regenere a tabela**. Valores divergentes do');
  lines.push('> motor são considerados bug de documentação.');
  lines.push('');
  lines.push('## Legenda');
  lines.push('');
  lines.push('| Campo | Significado |');
  lines.push('|---|---|');
  lines.push('| `Mana` | custo da habilidade primária (a recarga da primária é a mana) |');
  lines.push('| `Primária` | payload ofensivo resolvido SEMPRE que a mana completa |');
  lines.push('| `Secundária` | payload complementar com ciclo de vida |');
  lines.push('| `Dur.` | duração do efeito persistente em turnos próprios (0 = instantâneo) |');
  lines.push('| `CD` | cooldown integral em turnos próprios completos, iniciado após o efeito |');
  lines.push('| `Uptime` | uptime máximo teórico = Dur / (Dur + CD) |');
  lines.push('| `Grupo` | grupo compartilhado de cooldown (§18) |');
  lines.push('| `Passiva` | gatilho e efeito da passiva, com seu cooldown |');
  lines.push('');
  lines.push(`Total de formas: **${monsters.length}**.`);
  lines.push('');
  lines.push(
    '| Monstro | El. | Papel | Est. | Mana | Primária | Secundária | Dur. | CD | Uptime | Grupo | Passiva (CD) |'
  );
  lines.push('|---|---|---|---:|---:|---|---|---:|---:|---:|---|---|');

  for (const def of monsters) {
    const units = getMonsterAbilityUnits(def);
    const secondary = units.secondary;
    const passive = units.passive;
    lines.push(
      [
        `**${def.name}** (\`${def.id}\`)`,
        def.element,
        def.role,
        String(def.stage),
        String(def.manaCost),
        summarize(units.primary.effects),
        secondary ? summarize(secondary.effects) : 'integrada à primária (override)',
        secondary ? String(secondary.effectDurationTurns) : '—',
        secondary ? String(secondary.cooldownTurns) : '—',
        secondary
          ? secondary.effectDurationTurns > 0
            ? `${(secondary.theoreticalUptime * 100).toFixed(0)}%`
            : 'n/a (instantâneo)'
          : '—',
        secondary?.sharedCooldownGroup ?? '—',
        passive
          ? `${passive.trigger}: ${summarize(passive.effects)} (CD ${passive.cooldownTurns}t)`
          : '—',
      ]
        .join(' | ')
        .replace(/^/, '| ')
        .replace(/$/, ' |')
    );
  }

  lines.push('');
  lines.push('## Cobertura do sistema universal de cooldown');
  lines.push('');
  const allUnits = monsters.flatMap((m) => getMonsterAbilityUnits(m).units);
  const nonPrimary = allUnits.filter((u) => u.kind !== 'primary');
  const withCooldown = nonPrimary.filter((u) => u.cooldownTurns >= 1).length;
  const maxUptime = Math.max(...nonPrimary.map((u) => u.theoreticalUptime));
  const maxCooldown = Math.max(...nonPrimary.map((u) => u.cooldownTurns));
  lines.push(`- Unidades não primárias: **${nonPrimary.length}**`);
  lines.push(`- Com cooldown explícito ≥ 1 turno: **${withCooldown}**`);
  lines.push(`- Maior uptime teórico: **${(maxUptime * 100).toFixed(1)}%**`);
  lines.push(`- Maior recarga: **${maxCooldown} turnos próprios**`);
  lines.push('');

  const target = path.resolve(process.cwd(), 'docs', 'MONSTER_CATALOG.md');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, lines.join('\n') + '\n', 'utf8');
  console.log(`[docs] MONSTER_CATALOG.md gerado com ${monsters.length} formas`);
}

main();
