# Relatório de simulação — fruit-0.12

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:29:59.264Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.12 --modes duel:1 --config fruitWeight=0.12 --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"fruitWeight":0.12}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 30649 |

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
| Empates | 1 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 12 / 13 / 24 / 24 |
| Partidas > 20 rodadas | 11 |
| Chegaram ao limite de rodadas | 11 |
| Vitória de quem começa (IC95) | 52.4% (49.3%–55.5%) |
| Vitória por assento | 52.4% / 47.5% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 43 |
| Cadeias > 40 PV nas rodadas 1–2 | 1 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 6 |
| Evoluiu na rodada 1 / até a 2 | 5.55% / 19.6% |
| Vitória: evoluiu até R2 vs não | 65.3% (n=392) vs 46.3% (n=1608) |
| Média por assento: frutas / evoluções / reforços | 10.65 / 1.33 / 0.59 |
| Média por assento: primárias / gatilhos / ações extras | 7.07 / 3.8 / 3.63 |
| Média por assento: dano / cura / escudo absorvido | 68.1 / 1.15 / 1.12 |
| Média por assento: ações perdidas por CC / timeouts | 0.1 / 0.66 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 19 |
| ms por partida P50/P95 | 22.7 / 68.8 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 143 | 66.8% | 60.3%–72.8% |
| denial | 212 | 137 | 64.6% | 58.0%–70.8% |
| cc | 192 | 118 | 61.5% | 54.4%–68.0% |
| defense | 238 | 143 | 60.1% | 53.8%–66.1% |
| attack | 212 | 122 | 57.6% | 50.8%–64.0% |
| combo | 196 | 106 | 54.1% | 47.1%–60.9% |
| fruits | 166 | 89 | 53.6% | 46.0%–61.0% |
| mana | 218 | 104 | 47.7% | 41.2%–54.3% |
| random | 178 | 25 | 14.0% | 9.7%–19.9% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 810 | 51.7% | 48.3%–55.1% |
| psychic | 752 | 50.4% | 46.8%–54.0% |
| fire | 808 | 50.0% | 46.6%–53.4% |
| earth | 814 | 49.5% | 46.1%–52.9% |
| water | 816 | 48.2% | 44.8%–51.6% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Ignix | fire | 132 | 62.9% | 54.4%–70.7% | 132 | 3.15 | 1.83 | 62.1% |
| Coilit | electric | 136 | 62.5% | 54.1%–70.2% | 136 | 3.31 | 4.33 | 68.4% |
| Droplet | water | 154 | 61.7% | 53.8%–69.0% | 154 | 3.86 | 1.84 | 59.1% |
| Illusip | psychic | 120 | 60.8% | 51.9%–69.1% | 120 | 3.59 | 1.73 | 60.8% |
| Zappit | electric | 150 | 56.7% | 48.7%–64.3% | 150 | 4.9 | 2.15 | 54.7% |
| Nimbus | electric | 138 | 56.5% | 48.2%–64.5% | 138 | 3.77 | 1.93 | 55.8% |
| Pebblor | earth | 142 | 54.9% | 46.7%–62.9% | 142 | 3.59 | 2.48 | 62% |
| Mudmunch | earth | 130 | 53.1% | 44.5%–61.4% | 130 | 4.07 | 1.92 | 48.5% |
| Emberpaw | fire | 148 | 52.7% | 44.7%–60.6% | 148 | 5.15 | 0.64 | 56.1% |
| Blazebun | fire | 134 | 52.2% | 43.8%–60.5% | 134 | 3.89 | 1.96 | 52.2% |
| Mistfin | water | 134 | 51.5% | 43.1%–59.8% | 134 | 3.88 | 1.86 | 56% |
| Mindle | psychic | 124 | 50.8% | 42.1%–59.5% | 124 | 3.54 | 1.73 | 53.2% |
| Bubblin | water | 122 | 50.0% | 41.3%–58.7% | 122 | 3.7 | 1.8 | 51.6% |
| Electroo | electric | 120 | 50.0% | 41.2%–58.8% | 120 | 3.42 | 1.24 | 56.7% |
| Dreamlet | psychic | 124 | 50.0% | 41.3%–58.7% | 124 | 3.28 | 1.62 | 74.2% |
| Orbiton | psychic | 130 | 49.2% | 40.8%–57.7% | 130 | 3.45 | 1.93 | 52.3% |
| Thornip | earth | 134 | 48.5% | 40.2%–56.9% | 134 | 3.57 | 1.75 | 54.5% |
| Voidling | psychic | 138 | 47.8% | 39.7%–56.1% | 138 | 3.05 | 1.62 | 64.5% |
| Sparkyx | electric | 132 | 47.7% | 39.4%–56.2% | 132 | 2.99 | 0.68 | 62.1% |
| Fungaloo | earth | 138 | 47.1% | 39.0%–55.4% | 138 | 3.33 | 1.7 | 59.4% |
| Mossling | earth | 132 | 47.0% | 38.7%–55.5% | 132 | 3.83 | 1.51 | 62.1% |
| Sproutle | earth | 138 | 46.4% | 38.3%–54.7% | 138 | 3.46 | 1.99 | 69.6% |
| Shelloo | water | 132 | 46.2% | 37.9%–54.7% | 132 | 3.99 | 2.8 | 51.5% |
| Flarelisk | fire | 130 | 44.6% | 36.4%–53.2% | 130 | 3.66 | 1.85 | 57.7% |
| Phantix | psychic | 116 | 44.0% | 35.3%–53.0% | 116 | 3.53 | 2.03 | 52.6% |
| Magmuru | fire | 128 | 43.8% | 35.5%–52.4% | 128 | 2.45 | 1.6 | 60.9% |
| Cindrake | fire | 136 | 43.4% | 35.4%–51.8% | 136 | 2.53 | 3.1 | 69.1% |
| Frostip | water | 150 | 40.7% | 33.1%–48.7% | 150 | 3.33 | 1.7 | 48.7% |
| Krakenit | water | 124 | 37.1% | 29.1%–45.9% | 124 | 2.56 | 1.67 | 62.1% |
| Voltik | electric | 134 | 35.8% | 28.2%–44.2% | 134 | 2.74 | 1.47 | 57.5% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
