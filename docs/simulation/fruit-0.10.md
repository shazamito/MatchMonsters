# Relatório de simulação — fruit-0.10

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:29:26.114Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.10 --modes duel:1 --config fruitWeight=0.10 --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"fruitWeight":0.1}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 28326 |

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
| Empates | 2 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 12 / 13 / 24 / 24 |
| Partidas > 20 rodadas | 12 |
| Chegaram ao limite de rodadas | 11 |
| Vitória de quem começa (IC95) | 52.1% (49.0%–55.2%) |
| Vitória por assento | 52.1% / 47.7% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 46 |
| Cadeias > 40 PV nas rodadas 1–2 | 1 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 1 |
| Rodada mediana: perdeu 25% / 50% | 3 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 6 |
| Evoluiu na rodada 1 / até a 2 | 3.5% / 13.45% |
| Vitória: evoluiu até R2 vs não | 69.1% (n=269) vs 47.1% (n=1731) |
| Média por assento: frutas / evoluções / reforços | 8.96 / 1.16 / 0.36 |
| Média por assento: primárias / gatilhos / ações extras | 7.26 / 3.84 / 3.71 |
| Média por assento: dano / cura / escudo absorvido | 67.95 / 1.15 / 1.06 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.68 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 15 |
| ms por partida P50/P95 | 21.1 / 62.8 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 139 | 65.0% | 58.4%–71.0% |
| denial | 212 | 136 | 64.1% | 57.5%–70.3% |
| cc | 192 | 117 | 60.9% | 53.9%–67.6% |
| defense | 238 | 142 | 59.7% | 53.3%–65.7% |
| attack | 212 | 126 | 59.4% | 52.7%–65.8% |
| combo | 196 | 116 | 59.2% | 52.2%–65.8% |
| mana | 218 | 106 | 48.6% | 42.1%–55.2% |
| fruits | 166 | 79 | 47.6% | 40.1%–55.2% |
| random | 178 | 25 | 14.0% | 9.7%–19.9% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 816 | 52.1% | 48.6%–55.5% |
| electric | 810 | 51.1% | 47.7%–54.5% |
| earth | 814 | 50.4% | 46.9%–53.8% |
| fire | 808 | 48.5% | 45.1%–52.0% |
| psychic | 752 | 47.2% | 43.7%–50.8% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Pebblor | earth | 142 | 64.1% | 55.9%–71.5% | 142 | 3.75 | 2.39 | 54.2% |
| Droplet | water | 154 | 61.0% | 53.2%–68.4% | 154 | 3.75 | 1.8 | 49.4% |
| Mindle | psychic | 124 | 60.5% | 51.7%–68.7% | 124 | 3.71 | 1.83 | 56.5% |
| Illusip | psychic | 120 | 60.0% | 51.1%–68.3% | 120 | 3.63 | 1.72 | 55% |
| Zappit | electric | 150 | 57.3% | 49.3%–65.0% | 150 | 5.07 | 2.15 | 44% |
| Ignix | fire | 132 | 56.8% | 48.3%–65.0% | 132 | 3.19 | 1.77 | 50.8% |
| Bubblin | water | 122 | 54.9% | 46.1%–63.5% | 122 | 3.8 | 1.75 | 47.5% |
| Mistfin | water | 134 | 54.5% | 46.0%–62.7% | 134 | 3.84 | 1.86 | 48.5% |
| Coilit | electric | 136 | 54.4% | 46.0%–62.5% | 136 | 3.48 | 4.49 | 53.7% |
| Blazebun | fire | 134 | 53.7% | 45.3%–62.0% | 134 | 4.09 | 2.08 | 38.1% |
| Mudmunch | earth | 130 | 53.1% | 44.5%–61.4% | 130 | 3.94 | 1.85 | 35.4% |
| Shelloo | water | 132 | 53.0% | 44.5%–61.3% | 132 | 4.05 | 2.72 | 44.7% |
| Nimbus | electric | 138 | 51.4% | 43.2%–59.6% | 138 | 3.9 | 2.01 | 45.7% |
| Sparkyx | electric | 132 | 50.8% | 42.3%–59.1% | 132 | 3.3 | 0.7 | 47.7% |
| Frostip | water | 150 | 48.7% | 40.8%–56.6% | 150 | 3.39 | 1.67 | 44.7% |
| Emberpaw | fire | 148 | 48.0% | 40.1%–56.0% | 148 | 5.17 | 0.68 | 46.6% |
| Fungaloo | earth | 138 | 47.8% | 39.7%–56.1% | 138 | 3.56 | 1.75 | 47.8% |
| Thornip | earth | 134 | 47.0% | 38.8%–55.4% | 134 | 3.47 | 1.75 | 42.5% |
| Mossling | earth | 132 | 47.0% | 38.7%–55.5% | 132 | 3.9 | 1.47 | 53% |
| Flarelisk | fire | 130 | 46.9% | 38.6%–55.5% | 130 | 3.78 | 1.87 | 46.9% |
| Electroo | electric | 120 | 46.7% | 38.0%–55.6% | 120 | 3.46 | 1.26 | 45% |
| Orbiton | psychic | 130 | 46.2% | 37.8%–54.7% | 130 | 3.28 | 1.82 | 43.1% |
| Voltik | electric | 134 | 44.8% | 36.6%–53.2% | 134 | 3.1 | 1.61 | 58.2% |
| Magmuru | fire | 128 | 43.0% | 34.7%–51.6% | 128 | 2.8 | 1.74 | 52.3% |
| Sproutle | earth | 138 | 42.8% | 34.8%–51.1% | 138 | 3.57 | 2.08 | 66.7% |
| Cindrake | fire | 136 | 42.6% | 34.6%–51.0% | 136 | 2.68 | 3.1 | 52.2% |
| Voidling | psychic | 138 | 41.3% | 33.4%–49.6% | 138 | 3.12 | 1.59 | 52.2% |
| Dreamlet | psychic | 124 | 40.3% | 32.1%–49.1% | 124 | 3.57 | 1.73 | 66.1% |
| Krakenit | water | 124 | 38.7% | 30.6%–47.5% | 124 | 2.77 | 1.73 | 55.6% |
| Phantix | psychic | 116 | 35.3% | 27.2%–44.4% | 116 | 3.45 | 1.97 | 37.9% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
