# Relatório de Simulações Automatizadas

> **Gerado automaticamente** por `scripts/run-simulations.ts` em 2026-12-07T16:51:25.672Z.
> Todas as partidas usam o MESMO motor das partidas reais (`applyBattleAction`).
> Nenhum número deste relatório é estimado manualmente.

## 1. Execução

| Item | Valor |
|---|---|
| Sementes | 20261207 (com cooldown) / 20261224 (baseline) |
| Partidas com sistema de cooldown | 400 |
| Partidas baseline (cooldown desligado) | 120 |
| Benchmark de stalling aninhado | 16 partidas |
| Modo | vs_ai · dificuldade hard · duelos de 2 jogadores |

## 2. Resultado — com sistema universal de cooldown

| Métrica | Valor |
|---|---:|
| Partidas executadas | 1000 |
| Turnos médios por partida | 14.9 |
| Rodadas completas médias | 6.7 |
| p50 rodadas | 7 |
| p90 rodadas | 9 |
| p95 rodadas | 10 |
| p99 rodadas | 13 |
| Partidas longas (>20 rodadas) | 0.0% |
| Partidas prematuras (≤2 rodadas) | 0.4% |
| Empates | 0.1% |
| Pressão ofensiva líquida por rodada | 22.10 |
| Vitória do 1º jogador | 54.1% |
| Vitória do 2º jogador | 45.8% |
| Assimetria pareada | 8.3 p.p. |
| Jogadas extras por partida | 6.31 |
| Evoluções por partida | 3.52 |
| Boosts por partida | 1.77 |
| Mana coletada por partida | 94.2 |
| Ativações de secundária por partida | 4.14 |
| Ativações bloqueadas por recarga por partida | 10.34 |
| Ativações de passiva por partida | 8.80 |
| Taxa de sucesso da secundária (cast / tentativas) | 28.6% |
| Eventos de tick de cooldown por partida | 11.63 |
| Tempo de execução | 795279 ms |

## 3. Comparação com a baseline (sem cooldown)

| Métrica | Sem cooldown | Com cooldown | Δ |
|---|---:|---:|---:|
| Rodadas completas médias | 5.9 | 6.7 | 0.8 |
| p50 rodadas | 5 | 7 | 2 |
| p90 rodadas | 11 | 9 | -2 |
| Partidas longas | 0.0% | 0.0% | 0.0 p.p. |
| Pressão por rodada | 28.54 | 22.10 | -6.44 |
| Empates | 0.0% | 0.1% | 0.1 p.p. |
| Assimetria 1º/2º | 9.4 | 8.3 | -1.1 |
| Secundárias por partida | (n/d no baseline) | 4.14 | — |

> **Aviso metodológico:** a baseline roda com `cooldownSystemEnabled: false`
> (comportamento legado). Diferenças de duração entre as colunas refletem o
> efeito agregado da mudança, não apenas dos cooldowns (a IA também evoluiu).

## 4. Benchmark de stalling dedicado

| Métrica | Valor |
|---|---:|
| Partidas | 16 |
| Rodadas médias | 10.0 |
| p50 | 10 |
| p90 | 12 |
| p95 | 14 |
| Partidas longas | 0.0% |
| Pressão por rodada | 13.54 |

## 5. Distribuição por elemento

- **fire**: 422 vitórias atribuídas
- **water**: 453 vitórias atribuídas
- **earth**: 270 vitórias atribuídas
- **electric**: 451 vitórias atribuídas
- **psychic**: 402 vitórias atribuídas

## 6. Uptime das habilidades secundárias (modelo matemático)

Fator médio de disponibilidade do catálogo (métrica composta — habilidade +
passiva): **79.5%**, usado como
`CATALOG_MEAN_FREQUENCY_FACTOR` no motor de balanceamento.
Somente a camada de habilidade (secundária) tem média
**81.3%** — os dois números são diferentes
porque a passiva tem recarga própria.

| Monstro | Recarga (t) | Duração (t) | Uptime teórico | Duty cycle | Desvio da curva |
|---|---:|---:|---:|---:|---:|
| ignix | 3 | 2 | 40% | 40% | -5.9% |
| infernox | 3 | 2 | 40% | 40% | -3.5% |
| solarlisk | 3 | 2 | 40% | 40% | -1.8% |
| mistfin | 3 | 2 | 40% | 40% | 7.1% |
| oceanveil | 3 | 2 | 40% | 40% | 6.2% |
| shelloo | 2 | 2 | 40% | 50% | 0.8% |
| tidalguard | 2 | 2 | 40% | 50% | 0.7% |
| mossling | 3 | 2 | 40% | 40% | -4.1% |
| elderroot | 3 | 2 | 40% | 40% | 2% |
| thornip | 3 | 2 | 40% | 40% | -7.6% |
| briarhorn | 3 | 2 | 40% | 40% | 2.3% |
| fungaloo | 3 | 2 | 40% | 40% | -16.6% |
| mycorrex | 3 | 2 | 40% | 40% | -10.8% |
| coilit | 3 | 2 | 40% | 40% | -11.5% |
| teslorex | 3 | 2 | 40% | 40% | -8.1% |
| phantix | 3 | 2 | 40% | 40% | 4% |
| spectragon | 3 | 2 | 40% | 40% | 5.4% |
| miragion | 3 | 2 | 40% | 40% | 0.5% |
| abysskraken | 2 | 1 | 33% | 33% | 2.5% |
| frostip | 2 | 1 | 33% | 33% | -9.6% |
| glacior | 4 | 2 | 33% | 33% | -12.7% |
| sparkyx | 2 | 1 | 33% | 33% | -0.9% |
| thunderix | 2 | 1 | 33% | 33% | -0.4% |
| nimbus | 2 | 1 | 33% | 33% | -2.5% |
| tempestral | 2 | 1 | 33% | 33% | -5.5% |
| illusip | 4 | 2 | 33% | 33% | -9.4% |
| dreamlet | 4 | 1 | 20% | 20% | -8.9% |
| hypnox | 4 | 1 | 20% | 20% | -5.6% |
| magmuru | 2 | 0 | 0% | 56% | -12.6% |
| volcanor | 2 | 0 | 0% | 56% | -15.8% |
| emberpaw | 2 | 0 | 0% | 48% | -8.4% |
| pyroclaw | 2 | 0 | 0% | 48% | -2.2% |
| flarelisk | 1 | 0 | 0% | 69% | -7.4% |
| ashdragon | 2 | 0 | 0% | 52% | -11% |
| blazebun | 2 | 0 | 0% | 48% | -12.3% |
| inferabbit | 2 | 0 | 0% | 48% | -3.8% |
| bubblin | 2 | 0 | 0% | 52% | 4.6% |
| aquarion | 3 | 0 | 0% | 42% | 2.8% |
| krakenit | 2 | 0 | 0% | 52% | -2.9% |
| droplet | 2 | 0 | 0% | 52% | -3.8% |
| tsunamorph | 2 | 0 | 0% | 52% | -3.5% |
| pebblor | 2 | 0 | 0% | 52% | -5.7% |
| titanrock | 2 | 0 | 0% | 52% | 0.6% |
| sproutle | 2 | 0 | 0% | 48% | -6.5% |
| arborion | 2 | 0 | 0% | 48% | -7.2% |
| mudmunch | 1 | 0 | 0% | 69% | -11% |
| terragolem | 3 | 0 | 0% | 42% | -2.8% |
| voltik | 3 | 0 | 0% | 46% | -15.7% |
| stormagon | 4 | 0 | 0% | 39% | -13.1% |
| zappit | 1 | 0 | 0% | 69% | -6.6% |
| boltrabbit | 1 | 0 | 0% | 65% | -3.8% |
| ampstrike | 1 | 0 | 0% | 69% | -7% |
| mindle | 2 | 0 | 0% | 52% | -7.9% |
| cerebron | 2 | 0 | 0% | 52% | -7.1% |
| orbiton | 1 | 0 | 0% | 69% | -7.2% |
| cosmoracle | 2 | 0 | 0% | 52% | -7.3% |
| voidling | 2 | 0 | 0% | 52% | -2.2% |
| astravoid | 2 | 0 | 0% | 52% | 6.3% |

## 7. Desempenho por monstro (cooldown ativo)

| Monstro | Winrate | Picks | Dano médio | Cura média | Primárias | Secundárias | Bloqueios | Flag |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| electroo | 76.6% | 192 | 40.1 | 0.3 | 697 | 200 | 124 | overpowered |
| cindrake | 74.4% | 125 | 39.9 | 1.1 | 373 | 71 | 81 | overpowered |
| flarelisk | 70.9% | 110 | 39.4 | 0.2 | 513 | 229 | 284 | overpowered |
| mudmunch | 68.6% | 35 | 40.3 | 3.3 | 156 | 56 | 100 | overpowered |
| sparkyx | 67.5% | 77 | 38.9 | 1.2 | 263 | 147 | 116 | overpowered |
| voltik | 67.2% | 116 | 38.9 | 0.2 | 407 | 174 | 233 | overpowered |
| nimbus | 63.5% | 96 | 38.1 | 1.3 | 402 | 180 | 222 | balanced |
| ignix | 62.9% | 167 | 38.9 | 0.6 | 540 | 235 | 305 | balanced |
| frostip | 59.1% | 164 | 38.6 | 0.3 | 571 | 276 | 295 | balanced |
| krakenit | 58.9% | 158 | 38.8 | 0.5 | 606 | 162 | 444 | balanced |
| fungaloo | 58.1% | 117 | 39.2 | 0.8 | 446 | 159 | 287 | balanced |
| droplet | 57.9% | 152 | 37.4 | 0.1 | 483 | 55 | 428 | balanced |
| mindle | 57.8% | 90 | 39.0 | 0.2 | 305 | 64 | 241 | balanced |
| zappit | 56.5% | 124 | 37.2 | 1.2 | 499 | 284 | 215 | balanced |
| phantix | 56.2% | 89 | 38.6 | 0.1 | 354 | 127 | 227 | balanced |
| bubblin | 54.6% | 163 | 37.5 | 5.7 | 669 | 235 | 434 | balanced |
| magmuru | 54.1% | 109 | 36.8 | 0.2 | 325 | 60 | 265 | balanced |
| illusip | 53.5% | 101 | 37.7 | 0.2 | 432 | 92 | 340 | balanced |
| dreamlet | 51.9% | 185 | 36.9 | 1.6 | 658 | 288 | 370 | balanced |
| orbiton | 51.7% | 120 | 36.1 | 0.9 | 477 | 191 | 286 | balanced |
| voidling | 49.4% | 178 | 36.0 | 8.3 | 631 | 181 | 450 | balanced |
| emberpaw | 48.4% | 95 | 35.4 | 1.6 | 356 | 50 | 306 | balanced |
| sproutle | 45% | 129 | 35.4 | 2.8 | 550 | 163 | 387 | balanced |
| blazebun | 41% | 100 | 35.7 | 1.4 | 404 | 113 | 291 | balanced |
| mossling | 34.6% | 107 | 33.5 | 3.5 | 529 | 38 | 491 | underpowered |
| thornip | 33.3% | 138 | 33.4 | 0.3 | 596 | 84 | 512 | underpowered |
| mistfin | 27.6% | 203 | 31.3 | 1.6 | 870 | 26 | 844 | underpowered |
| coilit | 27.4% | 157 | 31.1 | 0.2 | 491 | 86 | 405 | underpowered |
| pebblor | 17.4% | 213 | 27.0 | 1.2 | 773 | 9 | 764 | underpowered |
| shelloo | 15.8% | 190 | 28.1 | 1.0 | 694 | 104 | 590 | underpowered |

## 8. Leitura dos resultados

- **Duração saudável:** p50 de 7 rodadas, p99 de
  13 e 0.0% de partidas longas —
  não há retorno do stalling prolongado (§33).
- **Alavanca de frequência ativa:** 28.6% das tentativas de
  habilidade secundária foram efetivadas (4.14 por
  partida contra 10.34 bloqueios). A janela de recarga
  realmente limita a reaplicação de efeitos.
- **Pressão ofensiva:** 22.10 por rodada com
  cooldown × 28.54 no legado — a redução é
  esperada porque efeitos recorrentes deixaram de ser reaplicados a cada mana cheia.
- **Assimetria de turno:** 8.3 p.p. entre 1º e 2º jogador.
  O bônus de vida do 2º jogador não elimina a vantagem de iniciativa; acompanhar em
  `docs/KNOWN_ISSUES.md`.

## 9. Limitações

- A IA é de horizonte curto (1 jogada + simulação); não planeja ciclos completos de cooldown.
- O baseline sem cooldown usa a mesma IA, portanto subestima o poder defensivo legado.
- Partidas `coop_boss` e `battle_royale` não foram simuladas nesta execução.
- Métricas de uptime observado por partida dependem do log; o uptime teórico é exato.
