# Balanceamento

Como os números do catálogo são decididos, medidos e alterados. Os dados brutos ficam em [simulation/](simulation/) e a narrativa das execuções em [SIMULATION_REPORT.md](SIMULATION_REPORT.md).

Princípios (§47–§55 do documento mestre):

- Matemática de proporção, não features de outros jogos. Toda vantagem recorrente tem custo, condição, limite e janela de reação.
- **Corrigir bugs antes de números.** Uma simulação com intenção rejeitada, incidente técnico ou replay divergente invalida a rodada (o simulador falha nesses casos).
- **Uma mudança por vez**, medida antes/depois com a **mesma semente**, e confirmada numa **semente de holdout** independente.
- Taxas sempre com intervalo de Wilson 95%. Diferença dentro do IC não é evidência de desequilíbrio.
- Hipóteses [H] não são vendidas como regras oficiais. Os parâmetros versionados estão em `DEFAULT_CONFIG` (motor) e `MODEL` (`packages/balance`).

## Orçamento de poder (POWER_BUDGET)

Modelo analítico em [`packages/balance/src/index.ts`](../packages/balance/src/index.ts). A unidade é o **PVe** (PV-equivalente). Todas as constantes são **[H] calibráveis**:

| Constante `MODEL` | Valor | Significado |
|---|---|---|
| `manaPerTurn` | 3,2 | mana média recebida por turno próprio do elemento |
| `actionsPerTurn` | 2,2 | ações manuais médias por turno |
| `fruit` | 1,5 PVe | valor de 1 fruta (evolução = 4 frutas) |
| `mana` | 1,2 PVe | valor de 1 mana (≈ dano médio por mana das primárias) |
| `action` | 6 PVe | valor de uma ação extra |
| `incomingPerTurn` | 14 | dano recebido por turno (referência para escudos e mitigação) |
| `sustain` | 0,8 | peso de cura/escudo relativo a dano |
| `passiveChance` | match3 0,75 · match4 0,35 · match5 0,12 · cascata2 0,30 · cascata3 0,12 · dano recebido 0,70 · início de turno 1 | probabilidade por turno de cada gatilho |

Fórmulas:

- **Primária**: dano garantido / esperado / potencial (`primaryDamageProfile`). Turnos para carregar = `max(1, custo / manaPerTurn)`. Valor por turno = esperado ÷ turnos para carregar.
- **Secundária/passiva**: valor por ativação = soma dos efeitos (`effectValue`). D = duração do efeito persistente; C = recarga, que começa **após** o fim dos efeitos.
  - ciclo = `max(1/taxa do gatilho, D + C)`, com D = 1 para efeitos instantâneos (o turno da ativação);
  - uptime = `D / (D + C)`;
  - valor por turno = valor ÷ ciclo.
- **Orçamento por turno** = primária por turno + Σ utilidades por turno.
- **Índice evolutivo** = orçamento evoluído ÷ orçamento base. A faixa-alvo [H] é **1,25–1,60**: fora dela, a tabela marca para revisão.
- **Outliers**: `outliers()` marca |z| > 2 no conjunto de formas do mesmo estágio.

A tabela por monstro (forma, custo, dano g/e/p, utilidades com D/C/uptime, orçamento, índice evolutivo, taxa observada em duelo com IC e observação) é gerada assim:

```
npm run balance:report -- --sim docs/simulation/triagem-10k.json
```

Resultado: [simulation/balance-report.md](simulation/balance-report.md).

## Limites do modelo

- O modelo é **relativo**. Serve para comparar formas, achar outliers e explicar os cálculos na ficha (nível 3). Não prevê taxa de vitória.
- `passiveChance` foi chutado [H]. O caso Sparkyx mostrou o erro: a linha de 5 foi estimada em 0,12/turno, mas a medida foi ~0,02 por assento **por partida**. Recalibrar com as taxas observadas (`Gatilhos/assento` nos relatórios) é trabalho pendente ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
- O dano esperado das primárias de estágio 1 (6–11) fica abaixo das faixas de triagem [H] do documento mestre (8–18), mas a duração das partidas está dentro do alvo (P50 9 rodadas no duelo). As faixas continuam hipóteses: nada foi inflado só para caber nelas.

## Processo de ajuste

1. Rodar a triagem (`--matches 10000 --seed triagem-…`) e o relatório por monstro.
2. Escolher **um** candidato com evidência: IC inteiro acima/abaixo de 50% **e** um mecanismo explicável (gatilho que não dispara, custo sem crédito, burst fora do teto).
3. Rodar simulação focada antes/depois com a mesma semente (`--focus <espécie> --modes duel:1 --seed focus-v1`).
4. Confirmar no smoke (`mm-sim-v1`) e no holdout (`holdout-2026-12`), e registrar no [SIMULATION_REPORT.md](SIMULATION_REPORT.md).
5. Comentar a razão junto ao dado no catálogo (`packages/game-content/src/catalog.ts`) e no [CHANGELOG.md](CHANGELOG.md).

## Ajustes aplicados neste ciclo

| Espécie | Mudança | Evidência antes | Evidência depois |
|---|---|---|---|
| Sparkyx / Thunderix | Arco Voltaico/Trovejante: gatilho de **linha de 5 → linha de 4**; dano 5 → 2×2 golpes (evol. 7 → 3×2) | passiva disparou **0,02** vez por assento/partida (smoke `mm-sim-v1`, n=162 assentos): passiva morta | **0,71** vez por assento/partida na mesma semente. Duelo 58,9% → 62,5% (ICs sobrepostos, n=56). No holdout 47,3% (IC 36,3–58,5%) e na triagem 10k pré-Magmuru 48,6% (IC 44,9–52,3%, n=712): sem evidência de excesso |
| Magmuru / Volcanor | Erupção/Grande Erupção: **1 → 2 de dano por gema própria** destruída | duelo focado (n=1200, `focus-v1`): **44,1%** (IC 41,3–46,9%). Triagem 10k pré-ajuste: 43,2% (IC 39,7–46,9%, n=724). A Erupção consome as próprias gemas de fogo (combustível de mana) sem crédito proporcional | mesmo foco e semente: **49,1%** (IC 46,3–51,9%). Duração das partidas igual (P50 9 → 8, P95 12 → 12). Dano máximo por ação raiz 58 nas duas rodadas (ver nota de burst no relatório). Triagem 10k final (mesma semente da pré-ajuste): **48,1%** (IC 44,5–51,7%, n=724) |
| Droplet / Tsunamorph | primária 9/12 → 8/11 | duelo cenário 57,1% (holdout mm-audit-v1, 4000 partidas) | 52,6% |
| Ignix / Infernox | primária 10/13 → 9/12 e queimadura 2/3 → 1/2 | 57,3% (follow-up, 4000 partidas) | 51,1%; 7 modos entre −1,4 e −6,2 pp, sem piora de qualidade |
| Fungaloo / Mycorrex | dano base 7/9 → 9/11 | 43,2% | 49,2%; melhora nos 7 modos |
| Frostip / Glacior | primária 9/12 → 10/13 | 41,1% | 44,9% (passiva linha 3 não teve efeito) |
| Abertura 2x2 | 1 ação no turno global inicial | equipe que abre 55,2% | 51,0% |

Os resultados após os dois ajustes (smoke, holdout e triagem 10k finais) estão em [SIMULATION_REPORT.md](SIMULATION_REPORT.md#resultados-finais).

## Candidatos observados e não alterados

Ver [SIMULATION_REPORT.md §Candidatos](SIMULATION_REPORT.md#candidatos-a-ajuste-não-aplicados). Ficaram fora deste ciclo para não empilhar mudanças sem medição isolada.
