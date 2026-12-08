# Relatório de simulação — fruit-0.08

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:28:54.607Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.08 --modes duel:1 --config fruitWeight=0.08 --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"fruitWeight":0.08}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 30165 |

## Saúde do motor

| Verificação | Resultado |
|---|---|
| Partidas | 1000 |
| Intenções de estratégia rejeitadas pelo motor (esperado 0) | 0 |
| Partidas que atingiram limite de passos (esperado 0) | 0 |
| Incidentes técnicos (esperado 0) | 0 |
| Resultados técnicos | 0 |
| Replays verificados (hash final idêntico) | 10/10 |

## Por modo

| Métrica | duel |
|---|---|
| Partidas | 1000 |
| Motivos de fim | elimination: 989, round_limit: 11 |
| Empates | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 8 / 11 / 13 / 24 / 24 |
| Partidas > 20 rodadas | 11 |
| Chegaram ao limite de rodadas | 11 |
| Vitória de quem começa (IC95) | 49.5% (46.4%–52.6%) |
| Vitória por assento | 49.5% / 50.5% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 23 / 41 |
| Cadeias > 40 PV nas rodadas 1–2 | 1 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 1 |
| Rodada mediana: perdeu 25% / 50% | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 5 / 6 |
| Evoluiu na rodada 1 / até a 2 | 1.15% / 7.35% |
| Vitória: evoluiu até R2 vs não | 64.6% (n=147) vs 48.8% (n=1853) |
| Média por assento: frutas / evoluções / reforços | 6.94 / 0.92 / 0.18 |
| Média por assento: primárias / gatilhos / ações extras | 7.45 / 3.87 / 3.78 |
| Média por assento: dano / cura / escudo absorvido | 67.72 / 1.16 / 1.11 |
| Média por assento: ações perdidas por CC / timeouts | 0.1 / 0.68 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 25 |
| ms por partida P50/P95 | 23.1 / 65.8 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 144 | 67.3% | 60.8%–73.2% |
| denial | 212 | 135 | 63.7% | 57.0%–69.9% |
| defense | 238 | 145 | 60.9% | 54.6%–66.9% |
| cc | 192 | 113 | 58.9% | 51.8%–65.6% |
| combo | 196 | 111 | 56.6% | 49.6%–63.4% |
| mana | 218 | 123 | 56.4% | 49.8%–62.8% |
| attack | 212 | 112 | 52.8% | 46.1%–59.4% |
| fruits | 166 | 83 | 50.0% | 42.5%–57.5% |
| random | 178 | 22 | 12.4% | 8.3%–18.0% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| earth | 814 | 51.6% | 48.2%–55.0% |
| electric | 810 | 51.4% | 47.9%–54.8% |
| water | 816 | 49.9% | 46.5%–53.3% |
| psychic | 752 | 49.5% | 45.9%–53.0% |
| fire | 808 | 47.6% | 44.2%–51.1% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Zappit | electric | 150 | 64.0% | 56.1%–71.2% | 150 | 5.11 | 2.16 | 28% |
| Illusip | psychic | 120 | 61.7% | 52.7%–69.9% | 120 | 3.86 | 1.68 | 40% |
| Pebblor | earth | 142 | 61.3% | 53.1%–68.9% | 142 | 3.84 | 2.47 | 52.1% |
| Coilit | electric | 136 | 58.8% | 50.4%–66.7% | 136 | 3.6 | 4.54 | 47.8% |
| Bubblin | water | 122 | 58.2% | 49.3%–66.6% | 122 | 3.89 | 1.82 | 37.7% |
| Ignix | fire | 132 | 57.6% | 49.0%–65.7% | 132 | 3.21 | 1.84 | 37.1% |
| Mistfin | water | 134 | 55.2% | 46.8%–63.4% | 134 | 4.09 | 1.86 | 37.3% |
| Mindle | psychic | 124 | 54.8% | 46.1%–63.3% | 124 | 3.69 | 1.89 | 37.9% |
| Mudmunch | earth | 130 | 53.1% | 44.5%–61.4% | 130 | 4.15 | 1.95 | 31.5% |
| Droplet | water | 154 | 52.6% | 44.7%–60.3% | 154 | 4.03 | 1.85 | 37.7% |
| Voidling | psychic | 138 | 52.2% | 43.9%–60.3% | 138 | 3.22 | 1.53 | 43.5% |
| Shelloo | water | 132 | 50.8% | 42.3%–59.1% | 132 | 4.36 | 2.84 | 35.6% |
| Sparkyx | electric | 132 | 50.8% | 42.3%–59.1% | 132 | 3.48 | 0.87 | 36.4% |
| Blazebun | fire | 134 | 50.7% | 42.4%–59.1% | 134 | 3.96 | 1.87 | 28.4% |
| Thornip | earth | 134 | 50.7% | 42.4%–59.1% | 134 | 3.73 | 1.85 | 37.3% |
| Emberpaw | fire | 148 | 50.7% | 42.7%–58.6% | 148 | 5.3 | 0.72 | 29.1% |
| Fungaloo | earth | 138 | 49.3% | 41.1%–57.5% | 138 | 3.79 | 1.86 | 31.9% |
| Nimbus | electric | 138 | 48.5% | 40.4%–56.8% | 138 | 3.8 | 1.87 | 34.1% |
| Mossling | earth | 132 | 48.5% | 40.1%–56.9% | 132 | 4.05 | 1.43 | 40.2% |
| Orbiton | psychic | 130 | 46.9% | 38.6%–55.5% | 130 | 3.35 | 1.96 | 32.3% |
| Sproutle | earth | 138 | 46.4% | 38.3%–54.7% | 138 | 3.57 | 1.98 | 55.1% |
| Flarelisk | fire | 130 | 45.4% | 37.1%–53.9% | 130 | 3.82 | 1.84 | 36.9% |
| Electroo | electric | 120 | 44.2% | 35.6%–53.1% | 120 | 3.36 | 1.42 | 33.3% |
| Dreamlet | psychic | 124 | 42.7% | 34.4%–51.5% | 124 | 3.45 | 1.59 | 46.8% |
| Krakenit | water | 124 | 41.9% | 33.6%–50.7% | 124 | 2.81 | 1.65 | 39.5% |
| Frostip | water | 150 | 41.3% | 33.8%–49.3% | 150 | 3.55 | 1.67 | 34% |
| Cindrake | fire | 136 | 41.2% | 33.3%–49.6% | 136 | 2.79 | 3.14 | 37.5% |
| Magmuru | fire | 128 | 39.8% | 31.8%–48.5% | 128 | 2.81 | 1.71 | 33.6% |
| Voltik | electric | 134 | 39.6% | 31.7%–48.0% | 134 | 3.12 | 1.54 | 41% |
| Phantix | psychic | 116 | 37.9% | 29.6%–47.0% | 116 | 3.53 | 1.98 | 33.6% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
