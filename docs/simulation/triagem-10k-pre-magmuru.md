# Relatório de simulação — triagem 10k (antes do ajuste do Magmuru; depois do Sparkyx)

> Gerado automaticamente por `tools/simulation/run.ts` com o mesmo motor e catálogo do servidor. Estratégias são agentes de QA headless (não fazem parte do app).

| Campo | Valor |
|---|---|
| startedAt | 2026-12-08T20:38:42.366Z |
| command | npx tsx tools/simulation/run.ts --matches 10000 --label triagem-10k --seed triagem-2026-12 --verify-replay 200 |
| matches | 10000 |
| seedBase | triagem-2026-12 |
| engineVersion | 2.0.0-alpha.1 |
| rulesVersion | mm-rules-2.0.0-alpha.1 |
| catalogVersion | catalog-2.0.0-alpha.1 |
| configOverrides | `{}` |
| strategies | `["random","attack","defense","stall","mana","fruits","combo","cc","denial","tactical"]` |
| node | v25.8.0 |
| durationMs | 419790 |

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
| Empates | 2 | 1 | 0 | 0 |
| Rodadas P50 / P90 / P95 / P99 / máx | 9 / 11 / 13 / 21 / 24 | 10 / 13 / 14 / 17 / 23 | 11 / 15 / 16 / 20 / 24 | 9 / 12 / 14 / 17 / 21 |
| Partidas > 20 rodadas | 56 | 5 | 12 | 1 |
| Chegaram ao limite de rodadas | 48 | 0 | 1 | 0 |
| Vitória de quem começa (IC95) | 52.6% (51.3%–53.9%) | 38.1% (35.7%–40.6%) | 26.1% (23.9%–28.3%) | 56.3% (53.7%–58.8%) |
| Vitória por assento | 52.6% / 47.4% | 27.9% / 33.7% / 38.3% | 20.1% / 22.9% / 28.1% / 28.8% | 47.9% / 52.1% / 47.9% / 52.1% |
| Dano por ação raiz P50/P90/P95/P99/máx | 9 / 14 / 18 / 24 / 53 | 9 / 14 / 18 / 24 / 49 | 9 / 14 / 17 / 24 / 44 | 9 / 14 / 17 / 24 / 46 |
| Cadeias > 40 PV nas rodadas 1–2 | 0 | 0 | 0 | 0 |
| Eliminações nas rodadas 1–2 | 0 | 1 | 3 | 1 |
| Eliminações a partir de ≥ 90% de vida no turno | 0 | 0 | 0 | 0 |
| Rodada mediana: 1ª primária | 1 | 1 | 2 | 1 |
| Rodada mediana: perdeu 25% / 50% | 4 / 6 | 4 / 6 | 4 / 6 | 4 / 5 |
| Rodada mediana: 1ª / 2ª evolução | 4 / 5 | 3 / 5 | 3 / 5 | 3 / 5 |
| Evoluiu na rodada 1 / até a 2 | 4.83% / 18.86% | 5.4% / 20.82% | 5.17% / 19.15% | 5.53% / 20.45% |
| Vitória: evoluiu até R2 vs não | 69.2% (n=2075) vs 45.6% (n=8925) | 38.2% (n=937) vs 32.1% (n=3563) | 31.4% (n=1149) vs 23.5% (n=4851) | 58.1% (n=1227) vs 47.9% (n=4773) |
| Média por assento: frutas / evoluções / reforços | 10.62 / 1.31 / 0.6 | 10.75 / 1.27 / 0.69 | 11.24 / 1.23 / 0.83 | 10.34 / 1.23 / 0.63 |
| Média por assento: primárias / gatilhos / ações extras | 6.96 / 3.79 / 3.51 | 7.32 / 3.81 / 3.47 | 7.57 / 3.92 / 3.51 | 6.85 / 3.59 / 3.22 |
| Média por assento: dano / cura / escudo absorvido | 67.07 / 1.19 / 0.97 | 70.35 / 1.26 / 0.93 | 72.98 / 1.18 / 1.06 | 65.78 / 1.12 / 0.87 |
| Média por assento: ações perdidas por CC / timeouts | 0.09 / 0.76 | 0.09 / 0.67 | 0.09 / 0.73 | 0.09 / 0.63 |
| Máx. ações manuais num turno / teto atingido | 4 / 0 | 4 / 0 | 4 / 0 | 4 / 0 |
| Embaralhamentos | 114 | 59 | 107 | 97 |
| ms por partida P50/P95 | 21.2 / 62.5 | 36.7 / 95.1 | 55.8 / 130.7 | 50.2 / 114.4 |

## Duelo — taxa de vitória por estratégia de QA

| Estratégia | n (assentos) | Vitórias | Taxa | IC95 |
|---|---|---|---|---|
| tactical | 1072 | 731 | 68.2% | 65.3%–70.9% |
| denial | 1074 | 667 | 62.1% | 59.2%–65.0% |
| combo | 1074 | 657 | 61.2% | 58.2%–64.0% |
| defense | 1086 | 661 | 60.9% | 57.9%–63.7% |
| fruits | 1068 | 626 | 58.6% | 55.6%–61.5% |
| attack | 1122 | 638 | 56.9% | 53.9%–59.7% |
| cc | 1140 | 640 | 56.1% | 53.2%–59.0% |
| mana | 1158 | 580 | 50.1% | 47.2%–53.0% |
| random | 1118 | 248 | 22.2% | 19.8%–24.7% |
| stall | 1088 | 50 | 4.6% | 3.5%–6.0% |

## Duelo — por elemento

| Elemento | n | Taxa | IC95 |
|---|---|---|---|
| water | 4410 | 52.1% | 50.6%–53.6% |
| fire | 4388 | 51.1% | 49.6%–52.6% |
| electric | 4298 | 50.4% | 48.9%–51.9% |
| earth | 4518 | 48.6% | 47.2%–50.1% |
| psychic | 4386 | 47.7% | 46.2%–49.2% |

## Espécies

Taxa de duelo = vitórias do assento que levou a espécie (efeito misto com a parceira e a estratégia; não é força isolada).

| Espécie | Elemento | Duelo n | Duelo taxa | IC95 | Assentos (todos os modos) | Primárias/assento | Gatilhos/assento | % com forma evoluída ativa |
|---|---|---|---|---|---|---|---|---|
| Droplet | water | 706 | 59.5% | 55.8%–63.0% | 1805 | 4.12 | 1.88 | 59.4% |
| Shelloo | water | 756 | 59.3% | 55.7%–62.7% | 1814 | 4.22 | 2.49 | 54.8% |
| Ignix | fire | 708 | 58.2% | 54.5%–61.8% | 1786 | 3.24 | 1.86 | 52.2% |
| Illusip | psychic | 758 | 57.5% | 54.0%–61.0% | 1834 | 3.71 | 1.7 | 56.9% |
| Coilit | electric | 714 | 54.9% | 51.2%–58.5% | 1841 | 3.32 | 4.69 | 58.8% |
| Pebblor | earth | 738 | 54.5% | 50.9%–58.0% | 1810 | 3.65 | 2.58 | 57.2% |
| Zappit | electric | 740 | 53.9% | 50.3%–57.5% | 1876 | 4.97 | 2.05 | 52.3% |
| Mudmunch | earth | 716 | 53.6% | 50.0%–57.3% | 1862 | 4.06 | 1.93 | 51.6% |
| Blazebun | fire | 762 | 53.5% | 50.0%–57.1% | 1841 | 4.03 | 1.99 | 47.7% |
| Nimbus | electric | 672 | 53.3% | 49.5%–57.0% | 1727 | 3.76 | 1.88 | 50.8% |
| Orbiton | psychic | 720 | 52.9% | 49.3%–56.5% | 1862 | 3.37 | 1.9 | 52.9% |
| Bubblin | water | 748 | 52.3% | 48.7%–55.8% | 1871 | 3.53 | 1.69 | 53.2% |
| Cindrake | fire | 760 | 52.2% | 48.7%–55.8% | 1891 | 2.81 | 3.14 | 61.1% |
| Flarelisk | fire | 696 | 51.9% | 48.2%–55.6% | 1837 | 3.99 | 1.92 | 50.7% |
| Electroo | electric | 708 | 51.7% | 48.0%–55.4% | 1834 | 3.24 | 1.24 | 52.6% |
| Thornip | earth | 742 | 51.2% | 47.6%–54.8% | 1872 | 3.47 | 1.73 | 54.5% |
| Mistfin | water | 738 | 50.8% | 47.2%–54.4% | 1808 | 3.61 | 1.78 | 54.8% |
| Voidling | psychic | 776 | 50.6% | 47.1%–54.1% | 1864 | 2.96 | 1.51 | 58.3% |
| Krakenit | water | 736 | 48.9% | 45.3%–52.5% | 1828 | 2.85 | 1.72 | 62.5% |
| Sparkyx | electric | 712 | 48.6% | 44.9%–52.3% | 1826 | 3.18 | 0.71 | 49.7% |
| Mindle | psychic | 734 | 48.1% | 44.5%–51.7% | 1841 | 3.35 | 1.74 | 59.3% |
| Emberpaw | fire | 738 | 47.7% | 44.1%–51.3% | 1874 | 5.34 | 0.7 | 49.1% |
| Sproutle | earth | 794 | 45.7% | 42.3%–49.2% | 1822 | 3.43 | 1.98 | 63.8% |
| Mossling | earth | 760 | 45.4% | 41.9%–48.9% | 1910 | 3.68 | 1.38 | 56% |
| Magmuru | fire | 724 | 43.2% | 39.7%–46.9% | 1843 | 2.67 | 1.68 | 55.4% |
| Fungaloo | earth | 768 | 42.1% | 38.6%–45.6% | 1851 | 3.52 | 1.71 | 52.2% |
| Frostip | water | 726 | 41.7% | 38.2%–45.4% | 1783 | 3.42 | 1.68 | 52.5% |
| Voltik | electric | 752 | 40.7% | 37.2%–44.2% | 1840 | 3.02 | 1.57 | 58.9% |
| Dreamlet | psychic | 662 | 39.3% | 35.6%–43.0% | 1743 | 2.99 | 1.48 | 58.7% |
| Phantix | psychic | 736 | 36.5% | 33.1%–40.1% | 1804 | 3.35 | 1.95 | 52.4% |

## Cobertura

- Duplas de duelo observadas: 360/360
- Espécies observadas: 30/30
- Partidas por modo: {"duel":5500,"ffa3":1500,"ffa4":1500,"team2v2":1500}

## Limitações

- Estratégias heurísticas de QA não representam jogadores humanos; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Tempo de jogo não é simulado (o prazo vencido é modelado como entrada `timeout` imediata pela estratégia de stalling).
- Intervalos de confiança de Wilson 95%; diferenças dentro do IC não são evidência de desequilíbrio.
