# Relatório de simulação — smoke (antes do ajuste do Magmuru; depois do Sparkyx)

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:27:35.390Z |
| command | npx tsx tools/simulation/run.ts --matches 1000 --label smoke |
| matches | 1000 |
| seedBase | mm-sim-v1 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 43102 |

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
| Vitória de quem começa (IC95) | 52.7% (48.5%–56.9%) | 38.0% (30.6%–46.0%) | 30.0% (23.2%–37.8%) | 58.0% (50.0%–65.6%) |
| Vitória por assento | 52.7% / 47.1% | 26.7% / 30.7% / 42.7% | 21.3% / 24.0% / 25.3% / 29.3% | 52.7% / 47.3% / 52.7% / 47.3% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 17 / 23 / 38 | 9 / 14 / 17 / 23 / 38 | 9 / 13 / 17 / 23 / 36 | 9 / 14 / 18 / 24 / 42 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 2 | 2 | 2 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 | 3 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 6 | 3 / 5 | 3 / 5 | 4 / 5 |
| Evoluiu na rodada 1 / até a 2 | 5.36% / 18.55% | 4.44% / 19.56% | 5.17% / 23% | 4.83% / 18.67% |
| Vitória: evoluiu até R2 vs não | 66.2% (n=204) vs 46.4% (n=896) | 44.3% (n=88) vs 30.7% (n=362) | 24.6% (n=138) vs 25.1% (n=462) | 59.8% (n=112) vs 47.8% (n=488) |
| Média por assento: frutas / evoluções / reforços | 10.82 / 1.33 / 0.61 | 11.16 / 1.24 / 0.8 | 11.34 / 1.24 / 0.81 | 9.92 / 1.17 / 0.58 |
| Média por assento: primárias / gatilhos / ações extras | 7.15 / 3.84 / 3.65 | 7.36 / 4.06 / 3.46 | 7.43 / 3.83 / 3.68 | 6.81 / 3.54 / 3.2 |
| Média por assento: dano / cura / escudo absorvido | 68.55 / 1.17 / 1.09 | 70.25 / 1.15 / 1.24 | 72.16 / 1.22 / 0.77 | 65.13 / 1.1 / 0.88 |
| Média por assento: ações perdidas por CC / timeouts | 0.11 / 0.58 | 0.1 / 0.84 | 0.09 / 0.58 | 0.08 / 0.59 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 13 | 7 | 10 | 10 |
| ms por partida P50/P95 | 21.4 / 66 | 38.2 / 99.1 | 52.3 / 123.5 | 48.4 / 93.6 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| denial | 128 | 88 | 68.8% | 60.3%–76.1% |
| cc | 96 | 61 | 63.5% | 53.6%–72.5% |
| tactical | 120 | 73 | 60.8% | 51.9%–69.1% |
| combo | 96 | 57 | 59.4% | 49.4%–68.7% |
| defense | 130 | 77 | 59.2% | 50.6%–67.3% |
| attack | 118 | 69 | 58.5% | 49.5%–67.0% |
| fruits | 98 | 53 | 54.1% | 44.3%–63.6% |
| mana | 128 | 56 | 43.8% | 35.5%–52.4% |
| random | 102 | 11 | 10.8% | 6.1%–18.3% |
| stall | 84 | 4 | 4.8% | 1.9%–11.6% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| electric | 446 | 52.7% | 48.0%–57.3% |
| psychic | 412 | 51.7% | 46.9%–56.5% |
| fire | 450 | 50.2% | 45.6%–54.8% |
| water | 438 | 49.5% | 44.9%–54.2% |
| earth | 454 | 45.6% | 41.1%–50.2% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 68 | 67.7% | 55.8%–77.6% | 173 | 4.36 | 1.99 | 52% |
| Illusip | psychic | 60 | 63.3% | 50.7%–74.4% | 165 | 3.54 | 1.65 | 60% |
| Ignix | fire | 78 | 62.8% | 51.7%–72.7% | 200 | 3.26 | 1.85 | 50.5% |
| Sparkyx | electric | 56 | 62.5% | 49.4%–74.0% | 162 | 3.17 | 0.71 | 59.3% |
| Bubblin | water | 62 | 61.3% | 48.9%–72.4% | 173 | 3.55 | 1.71 | 49.7% |
| Coilit | electric | 80 | 60.0% | 49.0%–70.0% | 199 | 3.29 | 4.67 | 62.3% |
| Zappit | electric | 86 | 57.0% | 46.4%–66.9% | 188 | 4.98 | 2.01 | 48.9% |
| Emberpaw | fire | 88 | 56.8% | 46.4%–66.7% | 201 | 5.12 | 0.68 | 45.3% |
| Blazebun | fire | 80 | 56.3% | 45.3%–66.6% | 176 | 4.48 | 2.18 | 54% |
| Nimbus | electric | 82 | 56.1% | 45.3%–66.3% | 198 | 3.86 | 1.95 | 50% |
| Dreamlet | psychic | 78 | 53.8% | 42.9%–64.5% | 199 | 2.86 | 1.45 | 60.3% |
| Mindle | psychic | 72 | 51.4% | 40.1%–62.6% | 191 | 3.36 | 1.71 | 60.2% |
| Phantix | psychic | 60 | 50.0% | 37.7%–62.3% | 162 | 3.53 | 1.9 | 51.2% |
| Mudmunch | earth | 84 | 48.8% | 38.4%–59.3% | 200 | 3.87 | 1.85 | 45.5% |
| Pebblor | earth | 76 | 48.7% | 37.8%–59.7% | 195 | 3.45 | 2.59 | 55.4% |
| Flarelisk | fire | 66 | 48.5% | 36.9%–60.3% | 180 | 4.06 | 1.89 | 53.9% |
| Voidling | psychic | 80 | 47.5% | 36.9%–58.3% | 200 | 3.11 | 1.65 | 61.5% |
| Shelloo | water | 72 | 47.2% | 36.1%–58.6% | 173 | 4.21 | 2.61 | 50.3% |
| Mossling | earth | 76 | 46.1% | 35.3%–57.2% | 193 | 3.88 | 1.47 | 58% |
| Fungaloo | earth | 74 | 46.0% | 35.1%–57.2% | 179 | 3.51 | 1.75 | 55.9% |
| Orbiton | psychic | 62 | 45.2% | 33.4%–57.5% | 168 | 3.33 | 1.93 | 47% |
| Sproutle | earth | 72 | 44.4% | 33.5%–55.9% | 189 | 3.58 | 2.05 | 63.5% |
| Frostip | water | 86 | 44.2% | 34.2%–54.7% | 191 | 3.47 | 1.69 | 46.6% |
| Electroo | electric | 62 | 43.5% | 31.9%–55.9% | 159 | 3.36 | 1.16 | 58.5% |
| Mistfin | water | 70 | 42.9% | 31.9%–54.5% | 191 | 3.69 | 1.83 | 55% |
| Cindrake | fire | 72 | 41.7% | 31.0%–53.2% | 173 | 2.84 | 3.18 | 60.7% |
| Thornip | earth | 72 | 38.9% | 28.5%–50.4% | 177 | 3.34 | 1.71 | 48% |
| Krakenit | water | 80 | 38.8% | 28.8%–49.7% | 185 | 2.74 | 1.68 | 61.6% |
| Voltik | electric | 80 | 37.5% | 27.7%–48.4% | 204 | 2.99 | 1.47 | 56.9% |
| Magmuru | fire | 66 | 30.3% | 20.5%–42.2% | 156 | 2.53 | 1.61 | 52.6% |

## Cobertura

- Duplas de duelo observadas: 315/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":550,"ffa3":150,"ffa4":150,"team2v2":150}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
