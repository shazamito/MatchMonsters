# Relatório de simulação — holdout (antes do ajuste do Magmuru; depois do Sparkyx)

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:28:21.764Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label holdout --seed holdout-2026-12 |
| matches | 1000 |
| seedBase | holdout-2026-12 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 44236 |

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
| Vitória de quem começa (IC95) | 52.0% (47.8%–56.1%) | 33.3% (26.3%–41.2%) | 32.0% (25.1%–39.8%) | 62.0% (54.0%–69.4%) |
| Vitória por assento | 52.0% / 48.0% | 29.3% / 28.0% / 42.7% | 22.7% / 17.3% / 31.3% / 28.7% | 52.0% / 48.0% / 52.0% / 48.0% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 40 | 9 / 14 / 18 / 24 / 40 | 9 / 14 / 17 / 24 / 38 | 9 / 14 / 17 / 24 / 43 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 1 | 2 | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 3 / 5 | 4 / 6 | 4 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 5 | 3 / 5 | 3 / 5 | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 6.36% / 21.64% | 5.78% / 22.22% | 5.83% / 20.83% | 4.17% / 20.17% |
| Vitória: evoluiu até R2 vs não | 63.4% (n=238) vs 46.3% (n=862) | 45.0% (n=100) vs 30.0% (n=350) | 29.6% (n=125) vs 23.8% (n=475) | 60.3% (n=121) vs 47.4% (n=479) |
| Média por assento: frutas / evoluções / reforços | 10.78 / 1.31 / 0.62 | 10.83 / 1.28 / 0.7 | 11.54 / 1.26 / 0.89 | 10.38 / 1.24 / 0.63 |
| Média por assento: primárias / gatilhos / ações extras | 6.96 / 3.85 / 3.61 | 7.37 / 3.81 / 3.57 | 7.52 / 3.94 / 3.55 | 6.91 / 3.54 / 3.23 |
| Média por assento: dano / cura / escudo absorvido | 67.59 / 0.98 / 1 | 69.88 / 1 / 0.85 | 72.66 / 1.12 / 0.95 | 65.62 / 1.18 / 0.93 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.77 | 0.12 / 0.56 | 0.11 / 0.78 | 0.09 / 0.58 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 9 | 10 | 7 | 11 |
| ms por partida P50/P95 | 21.3 / 63.7 | 34.4 / 95.1 | 59.2 / 152.5 | 50.6 / 124.6 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 108 | 78 | 72.2% | 63.1%–79.8% |
| fruits | 100 | 60 | 60.0% | 50.2%–69.1% |
| attack | 104 | 62 | 59.6% | 50.0%–68.5% |
| combo | 108 | 64 | 59.3% | 49.8%–68.0% |
| defense | 122 | 72 | 59.0% | 50.1%–67.3% |
| cc | 116 | 64 | 55.2% | 46.1%–63.9% |
| denial | 116 | 64 | 55.2% | 46.1%–63.9% |
| mana | 112 | 61 | 54.5% | 45.3%–63.4% |
| random | 106 | 19 | 17.9% | 11.8%–26.3% |
| stall | 108 | 6 | 5.6% | 2.6%–11.6% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 458 | 54.1% | 49.6%–58.7% |
| earth | 436 | 49.5% | 44.9%–54.2% |
| psychic | 430 | 49.5% | 44.8%–54.2% |
| electric | 416 | 49.5% | 44.7%–54.3% |
| fire | 460 | 47.2% | 42.6%–51.7% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Shelloo | water | 80 | 68.8% | 57.9%–77.8% | 180 | 4.38 | 2.46 | 57.2% |
| Illusip | psychic | 66 | 68.2% | 56.2%–78.1% | 183 | 3.89 | 1.74 | 58.5% |
| Nimbus | electric | 64 | 64.1% | 51.8%–74.7% | 168 | 3.92 | 1.96 | 49.4% |
| Krakenit | water | 84 | 61.9% | 51.2%–71.5% | 190 | 2.99 | 1.84 | 68.9% |
| Droplet | water | 82 | 61.0% | 50.1%–70.8% | 183 | 3.96 | 1.83 | 59.6% |
| Pebblor | earth | 78 | 60.3% | 49.2%–70.4% | 179 | 3.58 | 2.56 | 59.8% |
| Ignix | fire | 66 | 57.6% | 45.6%–68.8% | 157 | 3.13 | 1.79 | 52.9% |
| Mindle | psychic | 70 | 57.1% | 45.5%–68.1% | 176 | 3.55 | 1.82 | 60.8% |
| Orbiton | psychic | 72 | 55.6% | 44.1%–66.5% | 183 | 3.19 | 1.86 | 48.6% |
| Mossling | earth | 66 | 54.5% | 42.6%–66.0% | 186 | 3.48 | 1.33 | 55.9% |
| Emberpaw | fire | 66 | 53.0% | 41.2%–64.6% | 210 | 5.33 | 0.83 | 48.1% |
| Thornip | earth | 64 | 51.6% | 39.6%–63.4% | 187 | 3.94 | 1.82 | 56.7% |
| Mudmunch | earth | 74 | 51.3% | 40.2%–62.4% | 176 | 4.18 | 1.98 | 51.1% |
| Cindrake | fire | 90 | 51.1% | 40.9%–61.2% | 215 | 2.8 | 3.14 | 61.4% |
| Blazebun | fire | 76 | 50.0% | 39.0%–61.0% | 180 | 4.32 | 2.15 | 52.8% |
| Voltik | electric | 76 | 50.0% | 39.0%–61.0% | 170 | 3.11 | 1.54 | 59.4% |
| Voidling | psychic | 72 | 50.0% | 38.8%–61.3% | 188 | 2.99 | 1.55 | 61.7% |
| Sparkyx | electric | 74 | 47.3% | 36.3%–58.5% | 173 | 3.38 | 0.83 | 46.8% |
| Zappit | electric | 66 | 47.0% | 35.4%–58.8% | 191 | 4.69 | 1.97 | 53.4% |
| Phantix | psychic | 64 | 46.9% | 35.2%–58.9% | 170 | 3.45 | 1.95 | 57.6% |
| Coilit | electric | 68 | 45.6% | 34.3%–57.3% | 171 | 3 | 4.67 | 60.2% |
| Frostip | water | 82 | 45.1% | 34.8%–55.9% | 181 | 3.29 | 1.66 | 55.2% |
| Electroo | electric | 68 | 44.1% | 33.0%–55.9% | 174 | 3.45 | 1.29 | 47.1% |
| Mistfin | water | 64 | 42.2% | 30.9%–54.4% | 176 | 3.58 | 1.73 | 55.1% |
| Sproutle | earth | 68 | 41.2% | 30.3%–53.0% | 190 | 3.24 | 1.91 | 62.6% |
| Bubblin | water | 66 | 40.9% | 29.9%–52.9% | 179 | 3.34 | 1.64 | 47.5% |
| Flarelisk | fire | 78 | 39.7% | 29.6%–50.8% | 193 | 3.87 | 1.89 | 52.3% |
| Fungaloo | earth | 86 | 39.5% | 29.9%–50.1% | 175 | 3.35 | 1.62 | 52.6% |
| Magmuru | fire | 84 | 34.5% | 25.2%–45.2% | 211 | 2.69 | 1.76 | 52.6% |
| Dreamlet | psychic | 86 | 25.6% | 17.5%–35.7% | 205 | 2.97 | 1.49 | 59.5% |

## Cobertura

- Duplas de duelo observadas: 320/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":550,"ffa3":150,"ffa4":150,"team2v2":150}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
