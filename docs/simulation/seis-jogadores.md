# Relatório de simulação — seis-jogadores

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-09T01:06:26.080Z |
| command | npx tsx tools/simulation/run.ts --matches 3000 --modes ffa5:1,ffa6:1,team3v3:1 --seed seis-2026-12-09 --label seis-jogadores |
| matches | 3000 |
| seedBase | seis-2026-12-09 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v22.23.5 |
| durationMs | 118212 |

## Saúde do motor

| Verificação | Resultado |
|---|---|
| Partidas | 3000 |
| Intenções de estratégia rejeitadas pelo motor (esperado 0) | 0 |
| Partidas que atingiram limite de passos (esperado 0) | 0 |
| Incidentes técnicos (esperado 0) | 0 |
| Resultados técnicos | 0 |
| Replays verificados (hash final idêntico) | 50/50 |

## Por modo

| Métrica | ffa5 | ffa6 | team3v3 |
|---|---|---|---|
| Partidas | 1000 | 1000 | 1000 |
| Motivos de fim | elimination: 998, round_limit: 2 | elimination: 995, round_limit: 5 | elimination: 999, round_limit: 1 |
| Empates | 1 | 1 | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 12 / 15 / 17 / 20 / 24 | 12 / 16 / 17 / 21 / 24 | 10 / 12 / 13 / 15 / 24 |
| Partidas > 20 rodadas | 9 | 13 | 1 |
| Chegaram ao limite de rodadas | 2 | 5 | 1 |
| Vitória de quem começa (IC95) | 22.0% (19.5%–24.7%) | 18.9% (16.6%–21.4%) | 54.8% (51.7%–57.9%) |
| Vitória por assento | 14.8% / 17.0% / 23.4% / 21.2% / 23.5% | 11.5% / 12.1% / 17.7% / 20.0% / 20.7% / 17.9% | 48.0% / 52.0% / 48.0% / 52.0% / 48.0% / 52.0% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 52 | 9 / 14 / 18 / 24 / 48 | 9 / 14 / 18 / 24 / 47 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 1 | 0 |
| Eliminações nas rodadas 1–2 | 12 | 10 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 2 | 2 | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 |
| Rodada mediana: 1ª / 2ª evolução | 3 / 5 | 3 / 5 | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 6.14% / 21.24% | 5.18% / 20.9% | 5.28% / 20.5% |
| Vitória: evoluiu até R2 vs não | 24.6% (n=1062) vs 18.8% (n=3938) | 19.9% (n=1254) vs 15.8% (n=4746) | 55.6% (n=1230) vs 48.5% (n=4770) |
| Média por assento: frutas / evoluções / reforços | 11.46 / 1.24 / 0.88 | 11.52 / 1.22 / 0.92 | 10.37 / 1.21 / 0.64 |
| Média por assento: primárias / gatilhos / ações extras | 7.77 / 3.97 / 3.56 | 7.88 / 4 / 3.57 | 6.89 / 3.59 / 3.18 |
| Média por assento: dano / cura / escudo absorvido | 75.19 / 1.24 / 1.07 | 76.33 / 1.16 / 1.12 | 66.52 / 1.07 / 0.91 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.71 | 0.1 / 0.69 | 0.08 / 0.54 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 88 | 115 | 92 |
| ms por partida P50/P95 | 30.3 / 59.6 | 38.4 / 71.9 | 35.5 / 64.1 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Ignix | fire | 0 | 0.0% | 0.0%–100.0% | 1136 | 3.5 | 1.98 | 51.2% |
| Magmuru | fire | 0 | 0.0% | 0.0%–100.0% | 1158 | 2.88 | 1.75 | 55.3% |
| Emberpaw | fire | 0 | 0.0% | 0.0%–100.0% | 1141 | 5.75 | 0.75 | 45.9% |
| Flarelisk | fire | 0 | 0.0% | 0.0%–100.0% | 1153 | 3.96 | 1.91 | 49% |
| Cindrake | fire | 0 | 0.0% | 0.0%–100.0% | 1143 | 2.95 | 3.17 | 58.1% |
| Blazebun | fire | 0 | 0.0% | 0.0%–100.0% | 1131 | 4.38 | 2.08 | 47.6% |
| Bubblin | water | 0 | 0.0% | 0.0%–100.0% | 1140 | 3.81 | 1.75 | 50.5% |
| Krakenit | water | 0 | 0.0% | 0.0%–100.0% | 1129 | 2.96 | 1.77 | 55.4% |
| Mistfin | water | 0 | 0.0% | 0.0%–100.0% | 1154 | 3.61 | 1.74 | 51.2% |
| Droplet | water | 0 | 0.0% | 0.0%–100.0% | 1123 | 4.46 | 1.97 | 56.6% |
| Shelloo | water | 0 | 0.0% | 0.0%–100.0% | 1067 | 4.69 | 2.57 | 51.8% |
| Frostip | water | 0 | 0.0% | 0.0%–100.0% | 1150 | 3.5 | 1.66 | 48.1% |
| Mossling | earth | 0 | 0.0% | 0.0%–100.0% | 1129 | 3.79 | 1.38 | 51.5% |
| Pebblor | earth | 0 | 0.0% | 0.0%–100.0% | 1144 | 3.92 | 2.72 | 56.6% |
| Thornip | earth | 0 | 0.0% | 0.0%–100.0% | 1131 | 3.64 | 1.77 | 50.5% |
| Sproutle | earth | 0 | 0.0% | 0.0%–100.0% | 1105 | 3.69 | 2.02 | 60.1% |
| Mudmunch | earth | 0 | 0.0% | 0.0%–100.0% | 1171 | 4.14 | 1.96 | 48.1% |
| Fungaloo | earth | 0 | 0.0% | 0.0%–100.0% | 1193 | 3.87 | 1.87 | 53.6% |
| Sparkyx | electric | 0 | 0.0% | 0.0%–100.0% | 1118 | 3.05 | 0.69 | 44.3% |
| Voltik | electric | 0 | 0.0% | 0.0%–100.0% | 1121 | 3.16 | 1.58 | 56.4% |
| Zappit | electric | 0 | 0.0% | 0.0%–100.0% | 1070 | 5.28 | 2.1 | 50.9% |
| Electroo | electric | 0 | 0.0% | 0.0%–100.0% | 1144 | 3.54 | 1.25 | 50.2% |
| Nimbus | electric | 0 | 0.0% | 0.0%–100.0% | 1145 | 4.07 | 1.96 | 48% |
| Coilit | electric | 0 | 0.0% | 0.0%–100.0% | 1150 | 3.57 | 4.66 | 55.7% |
| Mindle | psychic | 0 | 0.0% | 0.0%–100.0% | 1115 | 3.57 | 1.8 | 55.8% |
| Phantix | psychic | 0 | 0.0% | 0.0%–100.0% | 1144 | 3.6 | 2 | 52.7% |
| Dreamlet | psychic | 0 | 0.0% | 0.0%–100.0% | 1161 | 3.02 | 1.48 | 52.8% |
| Orbiton | psychic | 0 | 0.0% | 0.0%–100.0% | 1071 | 3.59 | 1.98 | 48.6% |
| Illusip | psychic | 0 | 0.0% | 0.0%–100.0% | 1107 | 3.66 | 1.69 | 51% |
| Voidling | psychic | 0 | 0.0% | 0.0%–100.0% | 1156 | 3.02 | 1.5 | 54.4% |

## Cobertura

- Duplas de duelo observadas: 0/360
- Espécies observadas: 30/30
- Partidas por modo: {"ffa5":1000,"ffa6":1000,"team3v3":1000}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
