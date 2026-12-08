# Relatório de simulação — focus-magmuru-before

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:32:40.258Z |
| command | npx tsx tools/simulation/run.ts --matches 1200 --modes duel:1 --focus magmuru --label focus-magmuru-before --seed focus-v1 --out reports/tmp --verify-replay 10 |
| matches | 1200 |
| seedBase | focus-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 34357 |

## Saúde do motor

| Verificação | Resultado |
|---|---|
| Partidas | 1200 |
| Intenções de estratégia rejeitadas pelo motor (esperado 0) | 0 |
| Partidas que atingiram limite de passos (esperado 0) | 0 |
| Incidentes técnicos (esperado 0) | 0 |
| Resultados técnicos | 0 |
| Replays verificados (hash final idêntico) | 10/10 |

## Por modo

| Métrica | duel |
|---|---|
| Partidas | 1200 |
| Motivos de fim | elimination: 1192, round_limit: 8 |
| Empates | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 11 / 12 / 19 / 24 |
| Partidas > 20 rodadas | 11 |
| Chegaram ao limite de rodadas | 8 |
| Vitória de quem começa (IC95) | 53.4% (50.6%–56.2%) |
| Vitória por assento | 53.4% / 46.6% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 16 / 18 / 25 / 58 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 5 |
| Evoluiu na rodada 1 / até a 2 | 5.96% / 21.63% |
| Vitória: evoluiu até R2 vs não | 68.8% (n=519) vs 44.8% (n=1881) |
| Média por assento: frutas / evoluções / reforços | 10.84 / 1.35 / 0.63 |
| Média por assento: primárias / gatilhos / ações extras | 6.57 / 3.64 / 3.54 |
| Média por assento: dano / cura / escudo absorvido | 66.83 / 0.97 / 0.76 |
| Média por assento: ações perdidas por CC / timeouts | 0.07 / 0.72 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 23 |
| ms por partida P50/P95 | 21.7 / 63 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 258 | 185 | 71.7% | 65.9%–76.8% |
| denial | 222 | 155 | 69.8% | 63.5%–75.5% |
| defense | 214 | 128 | 59.8% | 53.1%–66.1% |
| combo | 230 | 129 | 56.1% | 49.6%–62.4% |
| attack | 256 | 142 | 55.5% | 49.3%–61.4% |
| cc | 278 | 153 | 55.0% | 49.2%–60.8% |
| mana | 234 | 121 | 51.7% | 45.3%–58.0% |
| fruits | 248 | 122 | 49.2% | 43.0%–55.4% |
| random | 242 | 57 | 23.5% | 18.6%–29.3% |
| stall | 218 | 8 | 3.7% | 1.9%–7.1% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 822 | 55.4% | 51.9%–58.7% |
| water | 790 | 52.9% | 49.4%–56.4% |
| earth | 798 | 51.4% | 47.9%–54.8% |
| psychic | 810 | 46.9% | 43.5%–50.4% |
| fire | 1580 | 46.7% | 44.2%–49.1% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 120 | 66.7% | 57.8%–74.5% | 120 | 3.93 | 1.76 | 60% |
| Blazebun | fire | 62 | 64.5% | 52.1%–75.3% | 62 | 3.9 | 2.03 | 61.3% |
| Illusip | psychic | 124 | 62.9% | 54.1%–70.9% | 124 | 3.93 | 1.81 | 65.3% |
| Zappit | electric | 148 | 60.1% | 52.1%–67.7% | 148 | 4.68 | 1.95 | 56.1% |
| Mudmunch | earth | 132 | 59.1% | 50.6%–67.1% | 132 | 4.08 | 1.89 | 59.1% |
| Coilit | electric | 128 | 58.6% | 49.9%–66.8% | 128 | 3.23 | 4.32 | 66.4% |
| Cindrake | fire | 82 | 58.5% | 47.7%–68.6% | 82 | 2.52 | 3.09 | 70.7% |
| Orbiton | psychic | 138 | 58.0% | 49.6%–65.9% | 138 | 3.49 | 1.84 | 61.6% |
| Ignix | fire | 82 | 57.3% | 46.5%–67.5% | 82 | 2.43 | 1.52 | 52.4% |
| Pebblor | earth | 138 | 57.3% | 48.9%–65.2% | 138 | 3.65 | 2.43 | 52.2% |
| Nimbus | electric | 112 | 56.3% | 47.0%–65.1% | 112 | 3.82 | 1.84 | 56.3% |
| Bubblin | water | 142 | 54.9% | 46.7%–62.9% | 142 | 3.73 | 1.77 | 57% |
| Sproutle | earth | 148 | 54.7% | 46.7%–62.5% | 148 | 3.51 | 1.99 | 66.9% |
| Electroo | electric | 164 | 53.0% | 45.4%–60.5% | 164 | 3.41 | 1.32 | 59.8% |
| Sparkyx | electric | 136 | 52.9% | 44.6%–61.1% | 136 | 3.12 | 0.7 | 42.6% |
| Thornip | earth | 134 | 52.2% | 43.8%–60.5% | 134 | 3.5 | 1.69 | 49.3% |
| Voltik | electric | 134 | 51.5% | 43.1%–59.8% | 134 | 3.12 | 1.62 | 60.4% |
| Mistfin | water | 134 | 50.7% | 42.4%–59.1% | 134 | 3.58 | 1.8 | 57.5% |
| Krakenit | water | 138 | 50.7% | 42.5%–58.9% | 138 | 3.04 | 1.78 | 70.3% |
| Emberpaw | fire | 74 | 50.0% | 38.9%–61.1% | 74 | 4.05 | 0.46 | 45.9% |
| Shelloo | water | 136 | 49.3% | 41.0%–57.6% | 136 | 4.24 | 2.37 | 44.1% |
| Voidling | psychic | 162 | 46.9% | 39.4%–54.6% | 162 | 2.9 | 1.46 | 58% |
| Frostip | water | 120 | 45.8% | 37.2%–54.7% | 120 | 3.48 | 1.76 | 58.3% |
| Flarelisk | fire | 80 | 45.0% | 34.6%–55.9% | 80 | 3.19 | 1.79 | 51.3% |
| Magmuru | fire | 1200 | 44.1% | 41.3%–46.9% | 1200 | 2.66 | 1.72 | 62.8% |
| Fungaloo | earth | 124 | 42.7% | 34.4%–51.5% | 124 | 3.4 | 1.72 | 49.2% |
| Mindle | psychic | 128 | 41.4% | 33.3%–50.1% | 128 | 3.4 | 1.84 | 60.2% |
| Mossling | earth | 122 | 40.2% | 31.9%–49.0% | 122 | 3.5 | 1.37 | 54.9% |
| Phantix | psychic | 146 | 37.7% | 30.2%–45.8% | 146 | 3.19 | 1.87 | 51.4% |
| Dreamlet | psychic | 112 | 33.9% | 25.8%–43.1% | 112 | 2.9 | 1.44 | 52.7% |

## Cobertura

- Duplas de duelo observadas: 301/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1200}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
