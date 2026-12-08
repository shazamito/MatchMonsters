# Relatório de simulação — focus-magmuru-after

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:33:25.039Z |
| command | npx tsx tools/simulation/run.ts --matches 1200 --modes duel:1 --focus magmuru --label focus-magmuru-after --seed focus-v1 --out reports/tmp --verify-replay 10 |
| matches | 1200 |
| seedBase | focus-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 33696 |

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
| Empates | 1 |
| Rodadas P50 / P90 / P95 / P99 / máx | 8 / 11 / 12 / 18 / 24 |
| Partidas > 20 rodadas | 10 |
| Chegaram ao limite de rodadas | 8 |
| Vitória de quem começa (IC95) | 54.4% (51.6%–57.2%) |
| Vitória por assento | 54.4% / 45.5% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 17 / 19 / 27 / 58 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 |
| Eliminações nas rodadas 1–2 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 |
| Rodada mediana: 1ª primária | 2 |
| Rodada mediana: perdeu 25% / 50% | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 5 |
| Evoluiu na rodada 1 / até a 2 | 6% / 21.67% |
| Vitória: evoluiu até R2 vs não | 68.5% (n=520) vs 45.0% (n=1880) |
| Média por assento: frutas / evoluções / reforços | 10.56 / 1.33 / 0.58 |
| Média por assento: primárias / gatilhos / ações extras | 6.39 / 3.56 / 3.46 |
| Média por assento: dano / cura / escudo absorvido | 67 / 0.94 / 0.73 |
| Média por assento: ações perdidas por CC / timeouts | 0.07 / 0.7 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 |
| Embaralhamentos | 23 |
| ms por partida P50/P95 | 21.3 / 62.1 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 258 | 184 | 71.3% | 65.5%–76.5% |
| denial | 222 | 155 | 69.8% | 63.5%–75.5% |
| defense | 214 | 126 | 58.9% | 52.2%–65.3% |
| cc | 278 | 157 | 56.5% | 50.6%–62.2% |
| attack | 256 | 143 | 55.9% | 49.7%–61.8% |
| combo | 230 | 127 | 55.2% | 48.8%–61.5% |
| mana | 234 | 119 | 50.8% | 44.5%–57.2% |
| fruits | 248 | 121 | 48.8% | 42.6%–55.0% |
| random | 242 | 59 | 24.4% | 19.4%–30.2% |
| stall | 218 | 8 | 3.7% | 1.9%–7.1% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 790 | 53.0% | 49.5%–56.5% |
| electric | 822 | 52.8% | 49.4%–56.2% |
| earth | 798 | 49.8% | 46.3%–53.2% |
| fire | 1580 | 49.0% | 46.6%–51.5% |
| psychic | 810 | 46.1% | 42.6%–49.5% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 120 | 66.7% | 57.8%–74.5% | 120 | 3.87 | 1.74 | 60% |
| Blazebun | fire | 62 | 59.7% | 47.3%–71.0% | 62 | 3.82 | 1.98 | 59.7% |
| Zappit | electric | 148 | 58.1% | 50.0%–65.8% | 148 | 4.51 | 1.89 | 52% |
| Illusip | psychic | 124 | 58.1% | 49.3%–66.4% | 124 | 3.81 | 1.76 | 62.1% |
| Mudmunch | earth | 132 | 56.8% | 48.3%–65.0% | 132 | 3.95 | 1.84 | 59.8% |
| Orbiton | psychic | 138 | 55.8% | 47.5%–63.8% | 138 | 3.33 | 1.78 | 60.9% |
| Bubblin | water | 142 | 55.6% | 47.4%–63.5% | 142 | 3.67 | 1.73 | 55.6% |
| Nimbus | electric | 112 | 55.4% | 46.1%–64.2% | 112 | 3.72 | 1.81 | 54.5% |
| Pebblor | earth | 138 | 54.4% | 46.0%–62.4% | 138 | 3.59 | 2.36 | 52.2% |
| Coilit | electric | 128 | 53.9% | 45.3%–62.3% | 128 | 3.16 | 4.18 | 61.7% |
| Mistfin | water | 134 | 53.0% | 44.6%–61.2% | 134 | 3.52 | 1.78 | 57.5% |
| Sproutle | earth | 148 | 52.0% | 44.0%–59.9% | 148 | 3.39 | 1.91 | 63.5% |
| Electroo | electric | 164 | 51.8% | 44.2%–59.4% | 164 | 3.34 | 1.29 | 57.3% |
| Thornip | earth | 134 | 51.5% | 43.1%–59.8% | 134 | 3.37 | 1.63 | 46.3% |
| Krakenit | water | 138 | 49.3% | 41.1%–57.5% | 138 | 2.98 | 1.75 | 70.3% |
| Sparkyx | electric | 136 | 49.3% | 41.0%–57.6% | 136 | 3.03 | 0.7 | 39.7% |
| Magmuru | fire | 1200 | 49.1% | 46.3%–51.9% | 1200 | 2.59 | 1.69 | 61.9% |
| Ignix | fire | 82 | 48.8% | 38.3%–59.4% | 82 | 2.35 | 1.51 | 53.7% |
| Cindrake | fire | 82 | 48.8% | 38.3%–59.4% | 82 | 2.45 | 3.01 | 69.5% |
| Emberpaw | fire | 74 | 48.6% | 37.6%–59.8% | 74 | 4.05 | 0.47 | 45.9% |
| Voltik | electric | 134 | 48.5% | 40.2%–56.9% | 134 | 3.07 | 1.59 | 58.2% |
| Shelloo | water | 136 | 47.8% | 39.6%–56.1% | 136 | 4.14 | 2.31 | 44.9% |
| Frostip | water | 120 | 46.7% | 38.0%–55.6% | 120 | 3.39 | 1.71 | 58.3% |
| Voidling | psychic | 162 | 45.7% | 38.2%–53.4% | 162 | 2.79 | 1.41 | 56.8% |
| Mindle | psychic | 128 | 44.5% | 36.2%–53.2% | 128 | 3.33 | 1.77 | 58.6% |
| Flarelisk | fire | 80 | 41.3% | 31.1%–52.2% | 80 | 3.11 | 1.75 | 51.3% |
| Fungaloo | earth | 124 | 41.1% | 32.9%–49.9% | 124 | 3.26 | 1.65 | 49.2% |
| Mossling | earth | 122 | 41.0% | 32.7%–49.9% | 122 | 3.38 | 1.33 | 53.3% |
| Phantix | psychic | 146 | 37.0% | 29.6%–45.1% | 146 | 3.11 | 1.84 | 51.4% |
| Dreamlet | psychic | 112 | 34.8% | 26.6%–44.0% | 112 | 2.84 | 1.42 | 51.8% |

## Cobertura

- Duplas de duelo observadas: 301/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":1200}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
