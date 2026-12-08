# Relatório de simulação — fruit-0.1667

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:31:08.440Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.1667 --modes duel:1 --config fruitWeight=0.1667 --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"fruitWeight":0.1667}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 29410 |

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
| Motivos de fim | elimination: 988, round_limit: 12 |
| Empates | 1 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 11 / 13 / 24 / 24 |
| Partidas > 20 rodadas | 12 |
| Chegaram ao limite de rodadas | 12 |
| Vitória de quem começa (IC95) | 52.5% (49.4%–55.6%) |
| Vitória por assento | 52.5% / 47.4% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 15 / 18 / 24 / 48 |
| Cadeias > 40 PV nas rodadas 1–2 | 1 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 4 |
| Evoluiu na rodada 1 / até a 2 | 13.2% / 36.05% |
| Vitória: evoluiu até R2 vs não | 66.4% (n=721) vs 40.8% (n=1279) |
| Média por assento: frutas / evoluções / reforços | 13.93 / 1.49 / 1.17 |
| Média por assento: primárias / gatilhos / ações extras | 6.61 / 3.59 / 3.47 |
| Média por assento: dano / cura / escudo absorvido | 66.72 / 1.11 / 0.98 |
| Média por assento: ações perdidas por CC / timeouts | 0.09 / 0.66 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 28 |
| ms por partida P50/P95 | 21.7 / 64.6 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 155 | 72.4% | 66.1%–78.0% |
| denial | 212 | 136 | 64.1% | 57.5%–70.3% |
| cc | 192 | 120 | 62.5% | 55.5%–69.0% |
| combo | 196 | 117 | 59.7% | 52.7%–66.3% |
| defense | 238 | 140 | 58.8% | 52.5%–64.9% |
| attack | 212 | 120 | 56.6% | 49.9%–63.1% |
| fruits | 166 | 84 | 50.6% | 43.1%–58.1% |
| mana | 218 | 88 | 40.4% | 34.1%–47.0% |
| random | 178 | 27 | 15.2% | 10.6%–21.2% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 810 | 51.4% | 47.9%–54.8% |
| water | 816 | 49.9% | 46.5%–53.3% |
| fire | 808 | 49.8% | 46.3%–53.2% |
| earth | 814 | 49.4% | 46.0%–52.8% |
| psychic | 752 | 49.3% | 45.8%–52.9% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Coilit | electric | 136 | 61.0% | 52.6%–68.8% | 136 | 3.08 | 4.22 | 79.4% |
| Pebblor | earth | 142 | 60.6% | 52.3%–68.2% | 142 | 3.42 | 2.34 | 72.5% |
| Illusip | psychic | 120 | 60.0% | 51.1%–68.3% | 120 | 3.34 | 1.61 | 66.7% |
| Blazebun | fire | 134 | 59.0% | 50.5%–66.9% | 134 | 3.76 | 1.9 | 62.7% |
| Ignix | fire | 132 | 58.3% | 49.8%–66.4% | 132 | 2.73 | 1.7 | 65.2% |
| Zappit | electric | 150 | 58.0% | 50.0%–65.6% | 150 | 4.69 | 2 | 66.7% |
| Mistfin | water | 134 | 56.0% | 47.5%–64.1% | 134 | 3.72 | 1.83 | 70.9% |
| Thornip | earth | 134 | 55.2% | 46.8%–63.4% | 134 | 3.37 | 1.71 | 67.9% |
| Bubblin | water | 122 | 54.1% | 45.3%–62.7% | 122 | 3.25 | 1.69 | 61.5% |
| Droplet | water | 154 | 53.9% | 46.0%–61.6% | 154 | 3.49 | 1.71 | 67.5% |
| Nimbus | electric | 138 | 52.2% | 43.9%–60.3% | 138 | 3.45 | 1.74 | 69.6% |
| Voidling | psychic | 138 | 50.7% | 42.5%–58.9% | 138 | 2.98 | 1.54 | 65.9% |
| Mindle | psychic | 124 | 50.0% | 41.3%–58.7% | 124 | 3.31 | 1.65 | 66.1% |
| Shelloo | water | 132 | 49.2% | 40.9%–57.7% | 132 | 3.52 | 2.53 | 66.7% |
| Electroo | electric | 120 | 49.2% | 40.4%–58.0% | 120 | 3.13 | 1.14 | 70% |
| Emberpaw | fire | 148 | 48.6% | 40.7%–56.6% | 148 | 4.89 | 0.49 | 70.9% |
| Sproutle | earth | 138 | 48.5% | 40.4%–56.8% | 138 | 3.38 | 1.9 | 73.2% |
| Sparkyx | electric | 132 | 48.5% | 40.1%–56.9% | 132 | 2.78 | 0.61 | 66.7% |
| Orbiton | psychic | 130 | 48.5% | 40.0%–57.0% | 130 | 3.18 | 1.88 | 60% |
| Mudmunch | earth | 130 | 46.9% | 38.6%–55.5% | 130 | 3.52 | 1.78 | 62.3% |
| Magmuru | fire | 128 | 46.1% | 37.7%–54.7% | 128 | 2.47 | 1.63 | 65.6% |
| Dreamlet | psychic | 124 | 45.2% | 36.7%–53.9% | 124 | 2.98 | 1.45 | 79.8% |
| Cindrake | fire | 136 | 44.1% | 36.0%–52.5% | 136 | 2.34 | 2.86 | 72.8% |
| Krakenit | water | 124 | 43.5% | 35.1%–52.3% | 124 | 2.69 | 1.65 | 62.1% |
| Mossling | earth | 132 | 43.2% | 35.0%–51.7% | 132 | 3.52 | 1.33 | 68.2% |
| Frostip | water | 150 | 42.7% | 35.0%–50.7% | 150 | 3.13 | 1.61 | 66% |
| Flarelisk | fire | 130 | 42.3% | 34.2%–50.9% | 130 | 3.52 | 1.71 | 67.7% |
| Phantix | psychic | 116 | 41.4% | 32.8%–50.5% | 116 | 3.2 | 1.92 | 68.1% |
| Fungaloo | earth | 138 | 41.3% | 33.4%–49.6% | 138 | 3.09 | 1.57 | 63.8% |
| Voltik | electric | 134 | 38.1% | 30.3%–46.5% | 134 | 2.82 | 1.54 | 67.9% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
