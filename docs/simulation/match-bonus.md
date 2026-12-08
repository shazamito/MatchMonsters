# Relatório de simulação — match-bonus

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:31:39.677Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label match-bonus --modes duel:1 --config bonusRule=match_bonus --verify-replay 10 |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{"bonusRule":"match_bonus"}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 28880 |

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
| Rodadas P50 / P90 / P95 / P99 / máx | 8 / 11 / 12 / 24 / 24 |
| Partidas > 20 rodadas | 11 |
| Chegaram ao limite de rodadas | 11 |
| Vitória de quem começa (IC95) | 53.0% (49.9%–56.1%) |
| Vitória por assento | 53.0% / 47.0% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 42 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 |
| Eliminações nas rodadas 1–2 | 1 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 1 |
| Rodada mediana: perdeu 25% / 50% | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 9.3% / 25% |
| Vitória: evoluiu até R2 vs não | 67.0% (n=500) vs 44.3% (n=1500) |
| Média por assento: frutas / evoluções / reforços | 10.56 / 1.32 / 0.57 |
| Média por assento: primárias / gatilhos / ações extras | 6.92 / 3.53 / 5.13 |
| Média por assento: dano / cura / escudo absorvido | 66.49 / 2.33 / 0.93 |
| Média por assento: ações perdidas por CC / timeouts | 0.09 / 0.63 |
| Máx. ações manuais num turno / teto atingido | 13 / 0 |
| Embaralhamentos | 26 |
| ms por partida P50/P95 | 21.8 / 64.7 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 214 | 136 | 63.5% | 56.9%–69.7% |
| denial | 212 | 134 | 63.2% | 56.5%–69.4% |
| combo | 196 | 121 | 61.7% | 54.8%–68.3% |
| cc | 192 | 117 | 60.9% | 53.9%–67.6% |
| fruits | 166 | 96 | 57.8% | 50.2%–65.1% |
| attack | 212 | 116 | 54.7% | 48.0%–61.3% |
| mana | 218 | 117 | 53.7% | 47.0%–60.2% |
| defense | 238 | 127 | 53.4% | 47.0%–59.6% |
| random | 178 | 24 | 13.5% | 9.2%–19.3% |
| stall | 174 | 12 | 6.9% | 4.0%–11.7% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 810 | 52.0% | 48.5%–55.4% |
| psychic | 752 | 51.1% | 47.5%–54.6% |
| fire | 808 | 49.5% | 46.1%–52.9% |
| earth | 814 | 49.3% | 45.8%–52.7% |
| water | 816 | 48.3% | 44.9%–51.7% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Coilit | electric | 136 | 70.6% | 62.5%–77.6% | 136 | 3.38 | 4.16 | 68.4% |
| Illusip | psychic | 120 | 60.8% | 51.9%–69.1% | 120 | 3.58 | 1.65 | 55% |
| Electroo | electric | 120 | 59.2% | 50.2%–67.5% | 120 | 3.48 | 1.18 | 55.8% |
| Ignix | fire | 132 | 56.8% | 48.3%–65.0% | 132 | 3.08 | 1.73 | 57.6% |
| Droplet | water | 154 | 56.5% | 48.6%–64.1% | 154 | 3.59 | 1.68 | 57.8% |
| Mudmunch | earth | 130 | 56.1% | 47.6%–64.4% | 130 | 3.87 | 1.74 | 47.7% |
| Mindle | psychic | 124 | 55.6% | 46.9%–64.1% | 124 | 3.33 | 1.69 | 60.5% |
| Bubblin | water | 122 | 54.9% | 46.1%–63.5% | 122 | 3.63 | 1.65 | 54.1% |
| Flarelisk | fire | 130 | 54.6% | 46.1%–62.9% | 130 | 3.73 | 1.72 | 60% |
| Mistfin | water | 134 | 53.0% | 44.6%–61.2% | 134 | 3.87 | 1.73 | 54.5% |
| Orbiton | psychic | 130 | 52.3% | 43.8%–60.7% | 130 | 3.25 | 1.86 | 46.2% |
| Thornip | earth | 134 | 51.5% | 43.1%–59.8% | 134 | 3.41 | 1.63 | 48.5% |
| Nimbus | electric | 138 | 51.4% | 43.2%–59.6% | 138 | 3.75 | 1.84 | 53.6% |
| Pebblor | earth | 142 | 50.7% | 42.6%–58.8% | 142 | 3.41 | 2.19 | 60.6% |
| Emberpaw | fire | 148 | 50.0% | 42.0%–58.0% | 148 | 5.07 | 0.58 | 55.4% |
| Zappit | electric | 150 | 50.0% | 42.1%–57.9% | 150 | 4.76 | 1.86 | 49.3% |
| Voidling | psychic | 138 | 49.3% | 41.1%–57.5% | 138 | 2.96 | 1.51 | 60.9% |
| Fungaloo | earth | 138 | 48.5% | 40.4%–56.8% | 138 | 3.21 | 1.59 | 56.5% |
| Blazebun | fire | 134 | 48.5% | 40.2%–56.9% | 134 | 3.81 | 1.87 | 47% |
| Magmuru | fire | 128 | 46.9% | 38.5%–55.5% | 128 | 2.4 | 1.48 | 59.4% |
| Dreamlet | psychic | 124 | 45.2% | 36.7%–53.9% | 124 | 3.19 | 1.52 | 74.2% |
| Mossling | earth | 132 | 44.7% | 36.5%–53.2% | 132 | 3.8 | 1.44 | 60.6% |
| Sparkyx | electric | 132 | 44.7% | 36.5%–53.2% | 132 | 3.08 | 0.62 | 59.8% |
| Sproutle | earth | 138 | 44.2% | 36.2%–52.5% | 138 | 3.5 | 1.89 | 66.7% |
| Phantix | psychic | 116 | 43.1% | 34.5%–52.2% | 116 | 3.41 | 1.9 | 56.9% |
| Shelloo | water | 132 | 42.4% | 34.3%–50.9% | 132 | 3.86 | 2.48 | 56.1% |
| Krakenit | water | 124 | 41.9% | 33.6%–50.7% | 124 | 2.56 | 1.48 | 59.7% |
| Frostip | water | 150 | 40.7% | 33.1%–48.7% | 150 | 3.15 | 1.56 | 47.3% |
| Cindrake | fire | 136 | 40.4% | 32.6%–48.8% | 136 | 2.48 | 2.68 | 64.7% |
| Voltik | electric | 134 | 36.6% | 28.9%–45.0% | 134 | 2.8 | 1.4 | 58.2% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
