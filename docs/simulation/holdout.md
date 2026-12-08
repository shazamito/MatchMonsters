# Relatório de simulação — holdout

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:40:40.771Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label holdout --seed holdout-2026-12 |
| matches | 1000 |
| seedBase | holdout-2026-12 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 45749 |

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
| Motivos de fim | elimination: 547, round_limit: 3 | elimination: 150 | elimination: 150 | elimination: 150 |
| Empates | 0 | 0 | 0 | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 12 / 13 / 20 / 24 | 9 / 12 / 14 / 19 / 22 | 11 / 15 / 16 / 17 / 18 | 9 / 12 / 13 / 15 / 20 |
| Partidas > 20 rodadas | 4 | 1 | 0 | 0 |
| Chegaram ao limite de rodadas | 3 | 0 | 0 | 0 |
| Vitória de quem começa (IC95) | 52.0% (47.8%–56.1%) | 35.3% (28.1%–43.3%) | 31.3% (24.4%–39.1%) | 62.0% (54.0%–69.4%) |
| Vitória por assento | 52.0% / 48.0% | 28.0% / 28.0% / 44.0% | 21.3% / 18.0% / 32.7% / 28.0% | 52.0% / 48.0% / 52.0% / 48.0% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 40 | 9 / 14 / 18 / 24 / 43 | 9 / 14 / 18 / 24 / 38 | 9 / 14 / 18 / 24 / 43 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 1 | 2 | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 5 | 4 / 6 | 4 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 5 | 3 / 5 | 3 / 5 | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 6.36% / 21.64% | 5.78% / 22.22% | 5.83% / 20.83% | 4.17% / 20.17% |
| Vitória: evoluiu até R2 vs não | 63.0% (n=238) vs 46.4% (n=862) | 45.0% (n=100) vs 30.0% (n=350) | 29.6% (n=125) vs 23.8% (n=475) | 60.3% (n=121) vs 47.4% (n=479) |
| Média por assento: frutas / evoluções / reforços | 10.7 / 1.31 / 0.61 | 10.76 / 1.29 / 0.68 | 11.49 / 1.26 / 0.88 | 10.31 / 1.24 / 0.62 |
| Média por assento: primárias / gatilhos / ações extras | 6.93 / 3.83 / 3.59 | 7.35 / 3.8 / 3.57 | 7.46 / 3.91 / 3.53 | 6.88 / 3.53 / 3.22 |
| Média por assento: dano / cura / escudo absorvido | 67.55 / 0.97 / 1 | 70.15 / 1 / 0.83 | 72.59 / 1.15 / 0.94 | 65.69 / 1.18 / 0.94 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.77 | 0.12 / 0.55 | 0.11 / 0.77 | 0.09 / 0.59 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 9 | 10 | 6 | 11 |
| ms por partida P50/P95 | 21.8 / 66.6 | 36.9 / 99.1 | 59.8 / 139.8 | 56.5 / 130.1 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 108 | 76 | 70.4% | 61.2%–78.2% |
| defense | 122 | 74 | 60.7% | 51.8%–68.9% |
| attack | 104 | 63 | 60.6% | 51.0%–69.4% |
| fruits | 100 | 58 | 58.0% | 48.2%–67.2% |
| denial | 116 | 67 | 57.8% | 48.7%–66.4% |
| combo | 108 | 62 | 57.4% | 48.0%–66.3% |
| mana | 112 | 62 | 55.4% | 46.1%–64.2% |
| cc | 116 | 64 | 55.2% | 46.1%–63.9% |
| random | 106 | 18 | 17.0% | 11.0%–25.3% |
| stall | 108 | 6 | 5.6% | 2.6%–11.6% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 458 | 53.9% | 49.4%–58.4% |
| psychic | 430 | 49.8% | 45.1%–54.5% |
| earth | 436 | 49.5% | 44.9%–54.2% |
| electric | 416 | 49.3% | 44.5%–54.1% |
| fire | 460 | 47.4% | 42.9%–52.0% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Shelloo | water | 80 | 68.8% | 57.9%–77.8% | 180 | 4.37 | 2.44 | 57.2% |
| Illusip | psychic | 66 | 66.7% | 54.7%–76.8% | 183 | 3.86 | 1.73 | 57.9% |
| Nimbus | electric | 64 | 62.5% | 50.2%–73.3% | 168 | 3.93 | 1.96 | 49.4% |
| Droplet | water | 82 | 62.2% | 51.4%–71.9% | 183 | 3.97 | 1.84 | 59.6% |
| Pebblor | earth | 78 | 61.5% | 50.4%–71.5% | 179 | 3.55 | 2.54 | 59.8% |
| Krakenit | water | 84 | 60.7% | 50.0%–70.5% | 190 | 2.98 | 1.83 | 68.9% |
| Mindle | psychic | 70 | 58.6% | 46.9%–69.4% | 176 | 3.55 | 1.82 | 60.8% |
| Ignix | fire | 66 | 56.1% | 44.1%–67.4% | 157 | 3.13 | 1.79 | 52.9% |
| Orbiton | psychic | 72 | 55.6% | 44.1%–66.5% | 183 | 3.18 | 1.85 | 48.6% |
| Mossling | earth | 66 | 53.0% | 41.2%–64.6% | 186 | 3.46 | 1.33 | 55.9% |
| Thornip | earth | 64 | 51.6% | 39.6%–63.4% | 187 | 3.91 | 1.81 | 56.1% |
| Voidling | psychic | 72 | 51.4% | 40.1%–62.6% | 188 | 2.97 | 1.54 | 61.2% |
| Mudmunch | earth | 74 | 51.3% | 40.2%–62.4% | 176 | 4.15 | 1.97 | 51.1% |
| Cindrake | fire | 90 | 51.1% | 40.9%–61.2% | 215 | 2.78 | 3.14 | 61.4% |
| Blazebun | fire | 76 | 48.7% | 37.8%–59.7% | 180 | 4.29 | 2.14 | 52.8% |
| Voltik | electric | 76 | 48.7% | 37.8%–59.7% | 170 | 3.09 | 1.52 | 59.4% |
| Emberpaw | fire | 66 | 48.5% | 36.9%–60.3% | 210 | 5.3 | 0.83 | 47.6% |
| Sparkyx | electric | 74 | 47.3% | 36.3%–58.5% | 173 | 3.37 | 0.82 | 46.8% |
| Zappit | electric | 66 | 47.0% | 35.4%–58.8% | 191 | 4.63 | 1.95 | 51.8% |
| Phantix | psychic | 64 | 46.9% | 35.2%–58.9% | 170 | 3.45 | 1.94 | 57.6% |
| Electroo | electric | 68 | 45.6% | 34.3%–57.3% | 174 | 3.43 | 1.29 | 46.6% |
| Coilit | electric | 68 | 45.6% | 34.3%–57.3% | 171 | 3.01 | 4.63 | 60.8% |
| Frostip | water | 82 | 45.1% | 34.8%–55.9% | 181 | 3.28 | 1.65 | 55.2% |
| Mistfin | water | 64 | 42.2% | 30.9%–54.4% | 176 | 3.57 | 1.72 | 55.1% |
| Magmuru | fire | 84 | 41.7% | 31.7%–52.3% | 211 | 2.63 | 1.75 | 55% |
| Sproutle | earth | 68 | 41.2% | 30.3%–53.0% | 190 | 3.21 | 1.88 | 62.6% |
| Flarelisk | fire | 78 | 39.7% | 29.6%–50.8% | 193 | 3.84 | 1.87 | 50.3% |
| Fungaloo | earth | 86 | 39.5% | 29.9%–50.1% | 175 | 3.34 | 1.62 | 52.6% |
| Bubblin | water | 66 | 39.4% | 28.5%–51.4% | 179 | 3.32 | 1.63 | 48% |
| Dreamlet | psychic | 86 | 25.6% | 17.5%–35.7% | 205 | 2.95 | 1.48 | 59% |

## Cobertura

- Duplas de duelo observadas: 320/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":550,"ffa3":150,"ffa4":150,"team2v2":150}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
