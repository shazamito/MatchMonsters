# Relatório de simulação — fruit-0.14

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:30:36.666Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.14 --modes duel:1 --config fruitWeight=0.14 --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"fruitWeight":0.14}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 33000 |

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
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 11 / 13 / 24 / 24 |
| Partidas > 20 rodadas | 12 |
| Chegaram ao limite de rodadas | 11 |
| Vitória de quem começa (IC95) | 50.7% (47.6%–53.8%) |
| Vitória por assento | 50.7% / 49.3% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 44 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 8.15% / 26.2% |
| Vitória: evoluiu até R2 vs não | 67.6% (n=524) vs 43.8% (n=1476) |
| Média por assento: frutas / evoluções / reforços | 12.25 / 1.42 / 0.84 |
| Média por assento: primárias / gatilhos / ações extras | 6.87 / 3.72 / 3.55 |
| Média por assento: dano / cura / escudo absorvido | 67.48 / 1.18 / 1.06 |
| Média por assento: ações perdidas por CC / timeouts | 0.09 / 0.69 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 26 |
| ms por partida P50/P95 | 23.3 / 73.5 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 145 | 67.8% | 61.2%–73.7% |
| cc | 192 | 125 | 65.1% | 58.1%–71.5% |
| denial | 212 | 130 | 61.3% | 54.6%–67.6% |
| attack | 212 | 128 | 60.4% | 53.7%–66.7% |
| fruits | 166 | 96 | 57.8% | 50.2%–65.1% |
| defense | 238 | 135 | 56.7% | 50.4%–62.9% |
| combo | 196 | 108 | 55.1% | 48.1%–61.9% |
| mana | 218 | 94 | 43.1% | 36.7%–49.8% |
| random | 178 | 27 | 15.2% | 10.6%–21.2% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 810 | 52.1% | 48.7%–55.5% |
| psychic | 752 | 51.1% | 47.5%–54.6% |
| water | 816 | 49.9% | 46.5%–53.3% |
| earth | 814 | 48.6% | 45.2%–52.1% |
| fire | 808 | 48.4% | 45.0%–51.8% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Ignix | fire | 132 | 61.4% | 52.8%–69.2% | 132 | 3 | 1.86 | 64.4% |
| Coilit | electric | 136 | 59.6% | 51.2%–67.4% | 136 | 3.07 | 4.27 | 72.8% |
| Mindle | psychic | 124 | 58.1% | 49.3%–66.4% | 124 | 3.41 | 1.75 | 62.9% |
| Bubblin | water | 122 | 57.4% | 48.5%–65.8% | 122 | 3.82 | 1.83 | 59.8% |
| Electroo | electric | 120 | 56.7% | 47.7%–65.2% | 120 | 3.55 | 1.27 | 61.7% |
| Mudmunch | earth | 130 | 56.1% | 47.6%–64.4% | 130 | 3.88 | 1.86 | 56.2% |
| Orbiton | psychic | 130 | 56.1% | 47.6%–64.4% | 130 | 3.29 | 1.82 | 60% |
| Voidling | psychic | 138 | 55.8% | 47.5%–63.8% | 138 | 3.01 | 1.5 | 65.2% |
| Pebblor | earth | 142 | 55.6% | 47.4%–63.5% | 142 | 3.5 | 2.45 | 69% |
| Droplet | water | 154 | 55.2% | 47.3%–62.8% | 154 | 3.68 | 1.75 | 66.9% |
| Nimbus | electric | 138 | 55.1% | 46.8%–63.1% | 138 | 3.57 | 1.87 | 65.2% |
| Illusip | psychic | 120 | 53.3% | 44.4%–62.0% | 120 | 3.38 | 1.78 | 64.2% |
| Sparkyx | electric | 132 | 53.0% | 44.5%–61.3% | 132 | 3.15 | 0.74 | 62.9% |
| Blazebun | fire | 134 | 53.0% | 44.6%–61.2% | 134 | 3.79 | 1.9 | 57.5% |
| Mistfin | water | 134 | 53.0% | 44.6%–61.2% | 134 | 3.68 | 1.85 | 65.7% |
| Emberpaw | fire | 148 | 52.7% | 44.7%–60.6% | 148 | 5.19 | 0.6 | 62.8% |
| Shelloo | water | 132 | 52.3% | 43.8%–60.6% | 132 | 3.99 | 2.64 | 64.4% |
| Zappit | electric | 150 | 52.0% | 44.1%–59.9% | 150 | 4.78 | 2.09 | 61.3% |
| Fungaloo | earth | 138 | 49.3% | 41.1%–57.5% | 138 | 3.33 | 1.61 | 65.2% |
| Thornip | earth | 134 | 48.5% | 40.2%–56.9% | 134 | 3.42 | 1.74 | 57.5% |
| Dreamlet | psychic | 124 | 44.4% | 35.9%–53.1% | 124 | 3.02 | 1.52 | 74.2% |
| Frostip | water | 150 | 42.7% | 35.0%–50.7% | 150 | 3.23 | 1.63 | 56% |
| Cindrake | fire | 136 | 42.6% | 34.6%–51.0% | 136 | 2.36 | 2.95 | 69.9% |
| Sproutle | earth | 138 | 41.3% | 33.4%–49.6% | 138 | 3.15 | 1.93 | 66.7% |
| Mossling | earth | 132 | 40.9% | 32.9%–49.4% | 132 | 3.61 | 1.42 | 65.9% |
| Magmuru | fire | 128 | 40.6% | 32.5%–49.3% | 128 | 2.47 | 1.63 | 60.9% |
| Flarelisk | fire | 130 | 39.2% | 31.3%–47.8% | 130 | 3.42 | 1.64 | 57.7% |
| Krakenit | water | 124 | 38.7% | 30.6%–47.5% | 124 | 2.73 | 1.76 | 59.7% |
| Phantix | psychic | 116 | 37.1% | 28.8%–46.1% | 116 | 3.39 | 2.07 | 62.1% |
| Voltik | electric | 134 | 36.6% | 28.9%–45.0% | 134 | 2.75 | 1.54 | 64.2% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
