# Relatório de simulação — smoke

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:39:52.717Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label smoke |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 45124 |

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
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 12 / 13 / 16 / 24 | 10 / 13 / 15 / 19 / 24 | 10 / 14 / 16 / 18 / 20 | 9 / 12 / 13 / 15 / 19 |
| Partidas > 20 rodadas | 4 | 1 | 0 | 0 |
| Chegaram ao limite de rodadas | 4 | 1 | 0 | 0 |
| Vitória de quem começa (IC95) | 53.1% (48.9%–57.2%) | 38.0% (30.6%–46.0%) | 30.0% (23.2%–37.8%) | 58.0% (50.0%–65.6%) |
| Vitória por assento | 53.1% / 46.7% | 26.7% / 31.3% / 42.0% | 21.3% / 24.7% / 24.7% / 29.3% | 52.7% / 47.3% / 52.7% / 47.3% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 38 | 9 / 14 / 18 / 23 / 38 | 9 / 13 / 17 / 23 / 36 | 9 / 14 / 18 / 24 / 42 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 2 | 2 | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 6 | 3 / 5 | 3 / 5 | 4 / 5 |
| Evoluiu na rodada 1 / até a 2 | 5.36% / 18.55% | 4.44% / 19.56% | 5.17% / 23% | 4.83% / 18.67% |
| Vitória: evoluiu até R2 vs não | 65.7% (n=204) vs 46.5% (n=896) | 44.3% (n=88) vs 30.7% (n=362) | 25.4% (n=138) vs 24.9% (n=462) | 59.8% (n=112) vs 47.8% (n=488) |
| Média por assento: frutas / evoluções / reforços | 10.79 / 1.33 / 0.6 | 11.13 / 1.24 / 0.79 | 11.28 / 1.24 / 0.8 | 9.87 / 1.17 / 0.57 |
| Média por assento: primárias / gatilhos / ações extras | 7.13 / 3.84 / 3.64 | 7.32 / 4.06 / 3.46 | 7.38 / 3.81 / 3.66 | 6.78 / 3.52 / 3.19 |
| Média por assento: dano / cura / escudo absorvido | 68.61 / 1.17 / 1.08 | 70.08 / 1.13 / 1.24 | 71.91 / 1.21 / 0.77 | 65 / 1.1 / 0.87 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.58 | 0.1 / 0.84 | 0.09 / 0.58 | 0.08 / 0.59 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 13 | 7 | 10 | 10 |
| ms por partida P50/P95 | 22.4 / 65.4 | 40.6 / 103.3 | 53.4 / 127 | 50.5 / 101.9 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| denial | 128 | 88 | 68.8% | 60.3%–76.1% |
| cc | 96 | 61 | 63.5% | 53.6%–72.5% |
| combo | 96 | 58 | 60.4% | 50.4%–69.6% |
| defense | 130 | 78 | 60.0% | 51.4%–68.0% |
| tactical | 120 | 71 | 59.2% | 50.2%–67.5% |
| attack | 118 | 69 | 58.5% | 49.5%–67.0% |
| fruits | 98 | 53 | 54.1% | 44.3%–63.6% |
| mana | 128 | 56 | 43.8% | 35.5%–52.4% |
| random | 102 | 11 | 10.8% | 6.1%–18.3% |
| stall | 84 | 4 | 4.8% | 1.9%–11.6% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 446 | 52.5% | 47.8%–57.1% |
| psychic | 412 | 51.7% | 46.9%–56.5% |
| fire | 450 | 50.7% | 46.1%–55.3% |
| water | 438 | 49.3% | 44.7%–54.0% |
| earth | 454 | 45.6% | 41.1%–50.2% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 68 | 67.7% | 55.8%–77.6% | 173 | 4.35 | 1.99 | 51.4% |
| Illusip | psychic | 60 | 63.3% | 50.7%–74.4% | 165 | 3.53 | 1.64 | 60% |
| Ignix | fire | 78 | 62.8% | 51.7%–72.7% | 200 | 3.26 | 1.84 | 50.5% |
| Sparkyx | electric | 56 | 62.5% | 49.4%–74.0% | 162 | 3.15 | 0.7 | 59.3% |
| Bubblin | water | 62 | 61.3% | 48.9%–72.4% | 173 | 3.53 | 1.7 | 49.7% |
| Coilit | electric | 80 | 60.0% | 49.0%–70.0% | 199 | 3.28 | 4.65 | 62.3% |
| Emberpaw | fire | 88 | 56.8% | 46.4%–66.7% | 201 | 5.11 | 0.69 | 45.3% |
| Blazebun | fire | 80 | 56.3% | 45.3%–66.6% | 176 | 4.46 | 2.16 | 53.4% |
| Nimbus | electric | 82 | 56.1% | 45.3%–66.3% | 198 | 3.86 | 1.95 | 50% |
| Zappit | electric | 86 | 55.8% | 45.3%–65.8% | 188 | 4.97 | 2.01 | 48.9% |
| Dreamlet | psychic | 78 | 53.8% | 42.9%–64.5% | 199 | 2.85 | 1.45 | 60.8% |
| Mindle | psychic | 72 | 52.8% | 41.4%–63.9% | 191 | 3.35 | 1.7 | 59.7% |
| Mudmunch | earth | 84 | 50.0% | 39.5%–60.5% | 200 | 3.85 | 1.85 | 45.5% |
| Phantix | psychic | 60 | 50.0% | 37.7%–62.3% | 162 | 3.53 | 1.9 | 51.2% |
| Pebblor | earth | 76 | 48.7% | 37.8%–59.7% | 195 | 3.43 | 2.59 | 54.4% |
| Flarelisk | fire | 66 | 48.5% | 36.9%–60.3% | 180 | 4.06 | 1.89 | 53.9% |
| Shelloo | water | 72 | 47.2% | 36.1%–58.6% | 173 | 4.2 | 2.6 | 50.9% |
| Voidling | psychic | 80 | 46.3% | 35.8%–57.1% | 200 | 3.09 | 1.63 | 61% |
| Mossling | earth | 76 | 46.1% | 35.3%–57.2% | 193 | 3.87 | 1.46 | 58% |
| Fungaloo | earth | 74 | 46.0% | 35.1%–57.2% | 179 | 3.46 | 1.75 | 55.9% |
| Orbiton | psychic | 62 | 45.2% | 33.4%–57.5% | 168 | 3.32 | 1.93 | 47.6% |
| Frostip | water | 86 | 44.2% | 34.2%–54.7% | 191 | 3.46 | 1.68 | 46.6% |
| Electroo | electric | 62 | 43.5% | 31.9%–55.9% | 159 | 3.35 | 1.15 | 58.5% |
| Sproutle | earth | 72 | 43.1% | 32.3%–54.6% | 189 | 3.57 | 2.04 | 63.5% |
| Cindrake | fire | 72 | 41.7% | 31.0%–53.2% | 173 | 2.81 | 3.17 | 60.7% |
| Mistfin | water | 70 | 41.4% | 30.6%–53.1% | 191 | 3.65 | 1.82 | 53.9% |
| Thornip | earth | 72 | 38.9% | 28.5%–50.4% | 177 | 3.34 | 1.71 | 48% |
| Krakenit | water | 80 | 38.8% | 28.8%–49.7% | 185 | 2.74 | 1.68 | 61.6% |
| Voltik | electric | 80 | 37.5% | 27.7%–48.4% | 204 | 2.97 | 1.47 | 56.4% |
| Magmuru | fire | 66 | 33.3% | 23.2%–45.3% | 156 | 2.51 | 1.59 | 53.2% |

## Cobertura

- Duplas de duelo observadas: 315/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":550,"ffa3":150,"ffa4":150,"team2v2":150}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
