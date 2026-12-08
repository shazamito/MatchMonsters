# Relatório de simulação — baseline (antes do ajuste do Sparkyx; mesma semente do smoke)

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:20:12.621Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label smoke |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 44089 |

## Saúde do motor

| Verificação | Resultado |
|---|---|
| Partidas | 1000 |
| Intenções de estratégia rejeitadas pelo motor (esperado 0) | 0 |
| Partidas que atingiram limite de passos (esperado 0) | 0 |
| Incidentes técnicos (esperado 0) | 0 |
| Resultados técnicos | 0 |
| Replays verificados (hash final idêntico) | 50/50 |

## Por modo

| Métrica | duel | ffa3 | ffa4 | team2v2 |
|---|---|---|---|---|
| Partidas | 550 | 150 | 150 | 150 |
| Motivos de fim | elimination: 546, round_limit: 4 | elimination: 149, round_limit: 1 | elimination: 150 | elimination: 150 |
| Empates | 1 | 0 | 0 | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 12 / 13 / 16 / 24 | 10 / 14 / 15 / 19 / 24 | 10 / 14 / 16 / 18 / 20 | 9 / 12 / 13 / 15 / 19 |
| Partidas > 20 rodadas | 4 | 1 | 0 | 0 |
| Chegaram ao limite de rodadas | 4 | 1 | 0 | 0 |
| Vitória de quem começa (IC95) | 52.7% (48.5%–56.9%) | 37.3% (30.0%–45.3%) | 31.3% (24.4%–39.1%) | 58.0% (50.0%–65.6%) |
| Vitória por assento | 52.7% / 47.1% | 28.0% / 30.7% / 41.3% | 20.7% / 26.7% / 24.7% / 28.0% | 52.7% / 47.3% / 52.7% / 47.3% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 17 / 23 / 38 | 9 / 14 / 17 / 23 / 38 | 9 / 13 / 17 / 23 / 36 | 9 / 14 / 18 / 24 / 42 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 2 | 2 | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 6 | 3 / 5 | 3 / 5 | 4 / 5 |
| Evoluiu na rodada 1 / até a 2 | 5.36% / 18.55% | 4.44% / 19.56% | 5.17% / 23% | 4.83% / 18.67% |
| Vitória: evoluiu até R2 vs não | 66.2% (n=204) vs 46.4% (n=896) | 44.3% (n=88) vs 30.7% (n=362) | 24.6% (n=138) vs 25.1% (n=462) | 59.8% (n=112) vs 47.8% (n=488) |
| Média por assento: frutas / evoluções / reforços | 10.84 / 1.33 / 0.62 | 11.18 / 1.24 / 0.8 | 11.37 / 1.24 / 0.81 | 9.96 / 1.17 / 0.57 |
| Média por assento: primárias / gatilhos / ações extras | 7.16 / 3.81 / 3.66 | 7.37 / 4.04 / 3.47 | 7.46 / 3.79 / 3.68 | 6.84 / 3.5 / 3.22 |
| Média por assento: dano / cura / escudo absorvido | 68.56 / 1.17 / 1.1 | 70.29 / 1.14 / 1.22 | 72.17 / 1.25 / 0.77 | 65.28 / 1.11 / 0.87 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.58 | 0.1 / 0.84 | 0.09 / 0.58 | 0.08 / 0.59 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 14 | 7 | 10 | 10 |
| ms por partida P50/P95 | 21.8 / 63.4 | 38.5 / 99.7 | 54.4 / 126.9 | 50.2 / 98.1 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| denial | 128 | 89 | 69.5% | 61.1%–76.8% |
| cc | 96 | 61 | 63.5% | 53.6%–72.5% |
| tactical | 120 | 72 | 60.0% | 51.1%–68.3% |
| combo | 96 | 57 | 59.4% | 49.4%–68.7% |
| defense | 130 | 77 | 59.2% | 50.6%–67.3% |
| attack | 118 | 69 | 58.5% | 49.5%–67.0% |
| fruits | 98 | 52 | 53.1% | 43.3%–62.6% |
| mana | 128 | 56 | 43.8% | 35.5%–52.4% |
| random | 102 | 12 | 11.8% | 6.9%–19.4% |
| stall | 84 | 4 | 4.8% | 1.9%–11.6% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 446 | 52.2% | 47.6%–56.8% |
| psychic | 412 | 51.2% | 46.4%–56.0% |
| fire | 450 | 50.2% | 45.6%–54.8% |
| water | 438 | 49.8% | 45.1%–54.4% |
| earth | 454 | 46.3% | 41.7%–50.8% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 68 | 67.7% | 55.8%–77.6% | 173 | 4.36 | 1.99 | 52.6% |
| Ignix | fire | 78 | 62.8% | 51.7%–72.7% | 200 | 3.28 | 1.85 | 50.5% |
| Illusip | psychic | 60 | 61.7% | 49.0%–72.9% | 165 | 3.55 | 1.66 | 60% |
| Bubblin | water | 62 | 61.3% | 48.9%–72.4% | 173 | 3.56 | 1.72 | 49.7% |
| Coilit | electric | 80 | 60.0% | 49.0%–70.0% | 199 | 3.29 | 4.67 | 62.3% |
| Sparkyx | electric | 56 | 58.9% | 45.9%–70.8% | 162 | 3.2 | 0.02 | 59.3% |
| Zappit | electric | 86 | 57.0% | 46.4%–66.9% | 188 | 4.98 | 2.01 | 48.9% |
| Emberpaw | fire | 88 | 56.8% | 46.4%–66.7% | 201 | 5.15 | 0.68 | 46.3% |
| Nimbus | electric | 82 | 56.1% | 45.3%–66.3% | 198 | 3.87 | 1.95 | 50.5% |
| Blazebun | fire | 80 | 55.0% | 44.1%–65.4% | 176 | 4.46 | 2.18 | 52.8% |
| Dreamlet | psychic | 78 | 52.6% | 41.6%–63.3% | 199 | 2.86 | 1.45 | 60.3% |
| Mindle | psychic | 72 | 51.4% | 40.1%–62.6% | 191 | 3.36 | 1.71 | 60.2% |
| Flarelisk | fire | 66 | 50.0% | 38.3%–61.7% | 180 | 4.07 | 1.89 | 53.3% |
| Mudmunch | earth | 84 | 50.0% | 39.5%–60.5% | 200 | 3.9 | 1.87 | 46% |
| Pebblor | earth | 76 | 48.7% | 37.8%–59.7% | 195 | 3.46 | 2.59 | 55.4% |
| Phantix | psychic | 60 | 48.3% | 36.2%–60.7% | 162 | 3.55 | 1.91 | 51.2% |
| Voidling | psychic | 80 | 47.5% | 36.9%–58.3% | 200 | 3.1 | 1.64 | 61.5% |
| Shelloo | water | 72 | 47.2% | 36.1%–58.6% | 173 | 4.22 | 2.61 | 49.7% |
| Orbiton | psychic | 62 | 46.8% | 34.9%–59.0% | 168 | 3.37 | 1.95 | 47% |
| Mossling | earth | 76 | 46.1% | 35.3%–57.2% | 193 | 3.89 | 1.47 | 58% |
| Fungaloo | earth | 74 | 46.0% | 35.1%–57.2% | 179 | 3.51 | 1.75 | 55.9% |
| Frostip | water | 86 | 45.4% | 35.3%–55.8% | 191 | 3.48 | 1.7 | 46.6% |
| Sproutle | earth | 72 | 44.4% | 33.5%–55.9% | 189 | 3.62 | 2.06 | 63.5% |
| Electroo | electric | 62 | 43.5% | 31.9%–55.9% | 159 | 3.36 | 1.16 | 58.5% |
| Mistfin | water | 70 | 42.9% | 31.9%–54.5% | 191 | 3.7 | 1.83 | 55% |
| Cindrake | fire | 72 | 41.7% | 31.0%–53.2% | 173 | 2.86 | 3.18 | 60.7% |
| Thornip | earth | 72 | 41.7% | 31.0%–53.2% | 177 | 3.37 | 1.71 | 48% |
| Krakenit | water | 80 | 38.8% | 28.8%–49.7% | 185 | 2.74 | 1.68 | 61.6% |
| Voltik | electric | 80 | 37.5% | 27.7%–48.4% | 204 | 3 | 1.49 | 56.9% |
| Magmuru | fire | 66 | 30.3% | 20.5%–42.2% | 156 | 2.54 | 1.61 | 53.2% |

## Cobertura

- Duplas de duelo observadas: 315/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":550,"ffa3":150,"ffa4":150,"team2v2":150}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
