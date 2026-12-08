# Relatório de simulação — triagem-10k

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:47:47.633Z |
| command | npx tsx tools/simulation/run.ts --matches 10000 --label triagem-10k --seed triagem-2026-12 --verify-replay 200 |
| matches | 10000 |
| seedBase | triagem-2026-12 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 424279 |

## Saúde do motor

| Verificação | Resultado |
|---|---|
| Partidas | 10000 |
| Intenções de estratégia rejeitadas pelo motor (esperado 0) | 0 |
| Partidas que atingiram limite de passos (esperado 0) | 0 |
| Incidentes técnicos (esperado 0) | 0 |
| Resultados técnicos | 0 |
| Replays verificados (hash final idêntico) | 200/200 |

## Por modo

| Métrica | duel | ffa3 | ffa4 | team2v2 |
|---|---|---|---|---|
| Partidas | 5500 | 1500 | 1500 | 1500 |
| Motivos de fim | elimination: 5452, round_limit: 48 | elimination: 1500 | elimination: 1499, round_limit: 1 | elimination: 1500 |
| Empates | 3 | 1 | 0 | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 11 / 13 / 21 / 24 | 10 / 13 / 14 / 17 / 23 | 11 / 14 / 16 / 19 / 24 | 9 / 12 / 14 / 16 / 21 |
| Partidas > 20 rodadas | 56 | 5 | 11 | 1 |
| Chegaram ao limite de rodadas | 48 | 0 | 1 | 0 |
| Vitória de quem começa (IC95) | 52.7% (51.4%–54.0%) | 38.3% (35.9%–40.8%) | 25.7% (23.5%–27.9%) | 56.1% (53.5%–58.6%) |
| Vitória por assento | 52.7% / 47.3% | 28.0% / 33.7% / 38.2% | 20.6% / 22.2% / 28.2% / 29.0% | 48.1% / 51.9% / 48.1% / 51.9% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 53 | 9 / 14 / 18 / 24 / 49 | 9 / 14 / 18 / 24 / 47 | 9 / 14 / 18 / 24 / 46 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 1 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 1 | 3 | 1 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 1 | 2 | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 | 4 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 5 | 3 / 5 | 3 / 5 | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 4.83% / 18.86% | 5.4% / 20.84% | 5.17% / 19.17% | 5.53% / 20.45% |
| Vitória: evoluiu até R2 vs não | 69.3% (n=2075) vs 45.6% (n=8925) | 38.4% (n=938) vs 32.0% (n=3562) | 31.2% (n=1150) vs 23.5% (n=4850) | 58.4% (n=1227) vs 47.9% (n=4773) |
| Média por assento: frutas / evoluções / reforços | 10.59 / 1.3 / 0.59 | 10.7 / 1.26 / 0.68 | 11.19 / 1.23 / 0.82 | 10.31 / 1.22 / 0.63 |
| Média por assento: primárias / gatilhos / ações extras | 6.93 / 3.78 / 3.5 | 7.29 / 3.79 / 3.46 | 7.54 / 3.91 / 3.5 | 6.83 / 3.58 / 3.21 |
| Média por assento: dano / cura / escudo absorvido | 67.06 / 1.19 / 0.97 | 70.27 / 1.25 / 0.92 | 72.97 / 1.17 / 1.05 | 65.81 / 1.11 / 0.87 |
| Média por assento: ações perdidas por CC / timeouts | 0.09 / 0.76 | 0.09 / 0.67 | 0.09 / 0.72 | 0.09 / 0.63 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 113 | 57 | 108 | 97 |
| ms por partida P50/P95 | 21 / 61.2 | 36.5 / 95.9 | 56.8 / 135.3 | 52.6 / 122.1 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 1072 | 732 | 68.3% | 65.4%–71.0% |
| denial | 1074 | 662 | 61.6% | 58.7%–64.5% |
| combo | 1074 | 662 | 61.6% | 58.7%–64.5% |
| defense | 1086 | 659 | 60.7% | 57.7%–63.5% |
| fruits | 1068 | 629 | 58.9% | 55.9%–61.8% |
| attack | 1122 | 638 | 56.9% | 53.9%–59.7% |
| cc | 1140 | 636 | 55.8% | 52.9%–58.7% |
| mana | 1158 | 580 | 50.1% | 47.2%–53.0% |
| random | 1118 | 249 | 22.3% | 19.9%–24.8% |
| stall | 1088 | 50 | 4.6% | 3.5%–6.0% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 4410 | 52.0% | 50.5%–53.4% |
| fire | 4388 | 51.5% | 50.1%–53.0% |
| electric | 4298 | 50.4% | 48.9%–51.9% |
| earth | 4518 | 48.5% | 47.0%–49.9% |
| psychic | 4386 | 47.5% | 46.0%–48.9% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 706 | 59.6% | 56.0%–63.2% | 1805 | 4.11 | 1.87 | 59.1% |
| Shelloo | water | 756 | 59.3% | 55.7%–62.7% | 1814 | 4.22 | 2.48 | 54.7% |
| Ignix | fire | 708 | 57.8% | 54.1%–61.4% | 1786 | 3.23 | 1.85 | 51.8% |
| Illusip | psychic | 758 | 57.1% | 53.6%–60.6% | 1834 | 3.7 | 1.7 | 56.5% |
| Coilit | electric | 714 | 55.0% | 51.4%–58.7% | 1841 | 3.31 | 4.68 | 58.5% |
| Pebblor | earth | 738 | 54.7% | 51.1%–58.3% | 1810 | 3.63 | 2.56 | 56.9% |
| Zappit | electric | 740 | 54.0% | 50.4%–57.6% | 1876 | 4.96 | 2.05 | 52.1% |
| Mudmunch | earth | 716 | 53.5% | 49.8%–57.1% | 1862 | 4.05 | 1.93 | 51.6% |
| Orbiton | psychic | 720 | 53.3% | 49.7%–57.0% | 1862 | 3.35 | 1.89 | 52.6% |
| Blazebun | fire | 762 | 53.3% | 49.7%–56.8% | 1841 | 4.02 | 1.98 | 47.5% |
| Nimbus | electric | 672 | 53.0% | 49.2%–56.7% | 1727 | 3.75 | 1.88 | 50.3% |
| Bubblin | water | 748 | 52.0% | 48.4%–55.6% | 1871 | 3.5 | 1.69 | 53% |
| Electroo | electric | 708 | 51.8% | 48.2%–55.5% | 1834 | 3.23 | 1.23 | 52.6% |
| Cindrake | fire | 760 | 51.6% | 48.0%–55.1% | 1891 | 2.8 | 3.13 | 61.1% |
| Flarelisk | fire | 696 | 51.4% | 47.7%–55.1% | 1837 | 3.98 | 1.91 | 50.6% |
| Thornip | earth | 742 | 50.8% | 47.2%–54.4% | 1872 | 3.45 | 1.72 | 54.3% |
| Mistfin | water | 738 | 50.5% | 46.9%–54.1% | 1808 | 3.6 | 1.78 | 54.4% |
| Voidling | psychic | 776 | 50.4% | 46.9%–53.9% | 1864 | 2.95 | 1.51 | 58.3% |
| Krakenit | water | 736 | 48.6% | 45.1%–52.3% | 1828 | 2.84 | 1.71 | 62.5% |
| Sparkyx | electric | 712 | 48.5% | 44.8%–52.1% | 1826 | 3.17 | 0.72 | 49.5% |
| Magmuru | fire | 724 | 48.1% | 44.5%–51.7% | 1843 | 2.62 | 1.66 | 54.7% |
| Mindle | psychic | 734 | 47.4% | 43.8%–51.0% | 1841 | 3.33 | 1.73 | 59% |
| Emberpaw | fire | 738 | 47.3% | 43.7%–50.9% | 1874 | 5.33 | 0.69 | 48.9% |
| Sproutle | earth | 794 | 45.3% | 41.9%–48.8% | 1822 | 3.41 | 1.98 | 63.4% |
| Mossling | earth | 760 | 45.3% | 41.8%–48.8% | 1910 | 3.67 | 1.37 | 55.9% |
| Fungaloo | earth | 768 | 41.9% | 38.5%–45.5% | 1851 | 3.5 | 1.7 | 52% |
| Frostip | water | 726 | 41.7% | 38.2%–45.4% | 1783 | 3.41 | 1.68 | 52.3% |
| Voltik | electric | 752 | 40.8% | 37.4%–44.4% | 1840 | 3 | 1.56 | 58.3% |
| Dreamlet | psychic | 662 | 39.3% | 35.6%–43.0% | 1743 | 2.98 | 1.48 | 58.7% |
| Phantix | psychic | 736 | 36.1% | 32.8%–39.7% | 1804 | 3.35 | 1.95 | 52.3% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":5500,"ffa3":1500,"ffa4":1500,"team2v2":1500}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
