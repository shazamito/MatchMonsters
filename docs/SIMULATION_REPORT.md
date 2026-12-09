# Relatório de simulação

Todas as execuções usam o **mesmo motor e catálogo do servidor** (`packages/game-engine`, `packages/game-content`). Quem joga são agentes de QA headless em `tools/simulation` (fora do app, menu ou matchmaking). Cada execução gera um `.json` estruturado e um `.md` legível em [simulation/](simulation/), com comando, semente-base, versões (`engineVersion 2.0.0-alpha.1`, `rulesVersion mm-rules-2.0.0-alpha.1`, `catalogVersion catalog-2.0.0-alpha.1`), Node e duração.

Nenhum número abaixo é estimado: tudo foi copiado dos relatórios gerados em 2026-12-08 (Node v25.8.0, Windows 11).

## Até 6 jogadores (2026-12-09)

`npm run simulate -- --matches 3000 --modes ffa5:1,ffa6:1,team3v3:1 --seed seis-2026-12-09 --label seis-jogadores` (Linux, Node v22). Zero rejeições, incidentes ou divergências de replay (50/50).

| Modo | n | Rodadas P50 | P95 | Limite de 24 | Vitória de quem começa |
|---|---|---|---|---|---|
| FFA5 | 1000 | 12 | 17 | 2 | 22,0% (justo: 20%) |
| FFA6 | 1000 | 12 | 17 | 5 | 18,9% (justo: 16,7%) |
| 3x3 | 1000 | 10 | 13 | 1 | 54,8% (2x2: 56,1%) |

Nenhum parâmetro mudou para esses modos. Mais jogadores não alongam a partida em rodadas, porque cada alvo sofre ataques de mais adversários; o tempo real cresce com o número de turnos por rodada (até 5 turnos alheios de espera no FFA6).

## Método

- **Estratégias de QA** (10): `random`, `attack`, `defense`, `stall`, `mana`, `fruits`, `combo`, `cc`, `denial`, `tactical`. Cada assento recebe uma estratégia sorteada pela semente. `stall` deixa todo prazo vencer (timeout imediato) e mede o antistalling.
- **Equipes**: sorteadas pela semente, respeitando as regras reais de seleção do modo (família, elementos, duplicatas). O duelo tem pares espelhados (mesmas equipes com assentos trocados) para reduzir o viés de quem começa.
- **Mistura de modos** padrão: duelo 55%, FFA3 15%, FFA4 15%, 2x2 15%. `--modes duel:1` restringe ao duelo.
- **Saúde do motor**: a execução **falha** se houver intenção de estratégia rejeitada, partida que atinja o limite de passos, incidente técnico ou replay divergente. `--verify-replay N` rejoga as N primeiras partidas e compara o hash final.
- **Estatística**: percentis pelo posto mais próximo e taxas com intervalo de Wilson 95%. A taxa por espécie é a vitória do assento que levou a espécie, um **efeito misto** com parceira, estratégia e tabuleiro, e não a força isolada da espécie.
- **Campo `startedAt`**: nos relatórios desta data, o campo registrou o horário de **término** (bug corrigido em `tools/simulation/run.ts`; execuções futuras gravam o início). A ordem das execuções abaixo leva isso em conta.

Comandos:

```
npm run simulate:smoke                                                  # 1.000 partidas, semente mm-sim-v1
npx tsx tools/simulation/run.ts --matches 1000 --label holdout --seed holdout-2026-12
npx tsx tools/simulation/run.ts --matches 10000 --label triagem-10k --seed triagem-2026-12 --verify-replay 200
npx tsx tools/simulation/run.ts --matches 1000 --label fruit-0.10 --modes duel:1 --config fruitWeight=0.10 --verify-replay 10
npx tsx tools/simulation/run.ts --matches 1200 --modes duel:1 --focus magmuru --label focus-magmuru-after --seed focus-v1 --verify-replay 10
npm run balance:report -- --sim docs/simulation/triagem-10k.json
```

## Resultados finais

Catálogo final (com os ajustes do Sparkyx e do Magmuru). Três amostras: smoke (`mm-sim-v1`), holdout independente (`holdout-2026-12`) e triagem (`triagem-2026-12`).

**Saúde do motor**: 0 intenções rejeitadas, 0 limites de passos, 0 incidentes técnicos e 0 resultados técnicos nas três. Replays 50/50, 50/50 e **200/200**.

| Métrica | Amostra | Duelo | FFA3 | FFA4 | 2x2 |
|---|---|---|---|---|---|
| Partidas | triagem | 5.500 | 1.500 | 1.500 | 1.500 |
| Rodadas P50 / P95 / P99 / máx | smoke | 9 / 13 / 16 / 24 | 10 / 15 / 19 / 24 | 10 / 16 / 18 / 20 | 9 / 13 / 15 / 19 |
| | holdout | 9 / 13 / 20 / 24 | 9 / 14 / 19 / 22 | 11 / 16 / 17 / 18 | 9 / 13 / 15 / 20 |
| | triagem | 9 / 13 / 21 / 24 | 10 / 14 / 17 / 23 | 11 / 16 / 19 / 24 | 9 / 14 / 16 / 21 |
| Chegaram ao limite de 24 rodadas | triagem | 48 (0,87%) | 0 | 1 (0,07%) | 0 |
| Vitória de quem começa (IC95) | triagem | 52,7% (51,4–54,0) | 38,3% (35,9–40,8) | 25,7% (23,5–27,9) | 56,1% (53,5–58,6) |
| | holdout | 52,0% (47,8–56,1) | 35,3% (28,1–43,3) | 31,3% (24,4–39,1) | 62,0% (54,0–69,4) |
| Dano por ação raiz P95 / P99 / máx | triagem | 18 / 24 / 53 | 18 / 24 / 49 | 18 / 24 / 47 | 18 / 24 / 46 |
| Cadeias > 40 PV nas rodadas 1–2 | triagem | 0 | 1 | 0 | 0 |
| Eliminações nas rodadas 1–2 | triagem | 0 | 1 | 3 | 1 |
| Eliminações a partir de ≥ 90% de vida no turno | triagem | 0 | 0 | 0 | 0 |
| Rodada mediana: perdeu 25% / 50% da vida | triagem | 4 / 6 | 4 / 6 | 4 / 6 | 4 / 5 |
| Rodada mediana: 1ª / 2ª evolução | triagem | 4 / 5 | 3 / 5 | 3 / 5 | 3 / 5 |
| Vitória: evoluiu até R2 vs não | triagem | 69,3% vs 45,6% | 38,4% vs 32,0% | 31,2% vs 23,5% | 58,4% vs 47,9% |
| Frutas / evoluções / reforços por assento | triagem | 10,59 / 1,3 / 0,59 | 10,7 / 1,26 / 0,68 | 11,19 / 1,23 / 0,82 | 10,31 / 1,22 / 0,63 |
| Ações perdidas por CC / timeouts por assento | triagem | 0,09 / 0,76 | 0,09 / 0,67 | 0,09 / 0,72 | 0,09 / 0,63 |
| Teto de ações manuais atingido | triagem | 0 | 0 | 0 | 0 |
| ms por partida P50 / P95 | triagem | 21 / 61 | 37 / 96 | 57 / 135 | 53 / 122 |

Durações: smoke 45,1 s, holdout 45,7 s, triagem 424,3 s (inclui os 200 replays).

Leitura:

- **Fim garantido**: nenhuma partida passou de 24 rodadas. 0,87% dos duelos foram decididos pelo limite (proporção de vida), o que confirma a afirmação de [DECISIONS.md](DECISIONS.md) nº 13 (P95 de 12–16 rodadas em todas as execuções; ≤ 1,2% no limite).
- **Stalling não compensa**: a estratégia `stall` venceu 4,6% dos duelos (IC 3,5–6,0%, n=1.088) e `random`, 22,3%. As demais estratégias ficam entre 50,1% (`mana`) e 68,3% (`tactical`).
- **Burst**: P99 de 24 PV por ação raiz em todos os modos. Nenhuma eliminação partiu de ≥ 90% de vida. No duelo, 0 cadeias > 40 PV nas rodadas 1–2. As eliminações precoces em FFA/2x2 (5 em 4.500) vêm de vários adversários sobre o mesmo alvo, não de uma ação só.
- **Primeiro a jogar**: no duelo, +2,7 p.p. (IC exclui 50%). Em **2x2**, 56,1% (IC 53,5–58,6%; holdout 62,0%) é a maior vantagem de abertura observada. É candidato a mitigação (ver [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
- **Evolução cedo** se associa a vencer em todos os modos (efeito em parte reverso: quem combina bem evolui e também causa dano).
- **Elementos (duelo)**: água 52,0% (50,5–53,4) e psíquico 47,5% (46,0–48,9) têm ICs que excluem 50%. Os demais ficam dentro.
- **Magmuru** na mesma semente da triagem: 43,2% (39,7–46,9%) antes → 48,1% (44,5–51,7%) depois. **Sparkyx** 48,5% (44,8–52,1%).

Tabela por monstro com orçamento [H], utilidades, uptime e índice evolutivo: [simulation/balance-report.md](simulation/balance-report.md). Índice evolutivo: mín 1,18 (Cindrake, modesto), mediana 1,37, máx 1,61 (Mindle, acima da faixa 1,25–1,60).

## Candidatos a ajuste (não aplicados)

Espécies cujo IC95 na triagem final ficou inteiro de um lado de 50%. As duas triagens de 10k usam a mesma semente e não são amostras independentes, por isso o holdout (n ≈ 66–86, ICs largos) e o smoke aparecem como referência.

| Espécie | Triagem final | Holdout | Smoke | Leitura |
|---|---|---|---|---|
| Droplet | 59,6% (56,0–63,2) | 62,2% | 67,7% | acima nas três amostras |
| Shelloo | 59,3% (55,7–62,7) | 68,8% | 47,2% | acima na triagem e no holdout |
| Ignix | 57,8% (54,1–61,4) | 56,1% | 62,8% | acima nas três |
| Illusip | 57,1% (53,6–60,6) | 66,7% | 63,3% | acima nas três |
| Coilit | 55,0% (51,4–58,7) | 45,6% | 60,0% | inconsistente |
| Pebblor | 54,7% (51,1–58,3) | 61,5% | 48,7% | inconsistente |
| Zappit | 54,0% (50,4–57,6) | 47,0% | 55,8% | inconsistente |
| Mossling | 45,3% (41,8–48,8) | 53,0% | 46,1% | inconsistente |
| Sproutle | 45,3% (41,9–48,8) | 41,2% | 43,1% | abaixo nas três |
| Fungaloo | 41,9% (38,5–45,5) | 39,5% | 46,0% | abaixo nas três |
| Frostip | 41,7% (38,2–45,4) | 45,1% | 44,2% | abaixo nas três |
| Voltik | 40,8% (37,4–44,4) | 48,7% | 37,5% | abaixo nas três |
| Dreamlet | 39,3% (35,6–43,0) | 25,6% | 53,8% | abaixo na triagem e no holdout |
| Phantix | 36,1% (32,8–39,7) | 46,9% | 50,0% | menor taxa da triagem |

Com 30 espécies e IC de 95%, cerca de 1–2 ficariam fora de 50% só por acaso. Aqui são 14, então há dispersão real. Mas a taxa mistura parceira e estratégia de QA, e as estratégias não exploram igualmente CC, cura e controle de tabuleiro (perfil de Phantix, Dreamlet e Fungaloo). Próximo passo: para cada candidato consistente (Droplet, Ignix, Illusip, Sproutle, Fungaloo, Frostip, Voltik), rodar uma simulação focada antes/depois com uma mudança por vez, como foi feito com o Magmuru.


## Histórico das execuções (em ordem)

| # | Relatório | Catálogo | Partidas | Semente | Duração | Saúde |
|---|---|---|---|---|---|---|
| 1 | [baseline-pre-sparkyx](simulation/baseline-pre-sparkyx.md) | original | 1.000 | mm-sim-v1 | 44,1 s | 0 rejeições, 0 incidentes, replay 50/50 |
| 2 | [smoke-pre-magmuru](simulation/smoke-pre-magmuru.md) | + Sparkyx | 1.000 | mm-sim-v1 | 43,1 s | idem |
| 3 | [holdout-pre-magmuru](simulation/holdout-pre-magmuru.md) | + Sparkyx | 1.000 | holdout-2026-12 | 44,2 s | idem |
| 4 | [fruit-0.08](simulation/fruit-0.08.md) … [fruit-0.1667](simulation/fruit-0.1667.md) | + Sparkyx | 5 × 1.000 (duelo) | mm-sim-v1 | 28–33 s cada | 0 / 0, replay 10/10 cada |
| 5 | [match-bonus](simulation/match-bonus.md) | + Sparkyx | 1.000 (duelo) | mm-sim-v1 | 28,9 s | 0 / 0, replay 10/10 |
| 6 | [triagem-10k-pre-magmuru](simulation/triagem-10k-pre-magmuru.md) | + Sparkyx | 10.000 | triagem-2026-12 | 419,8 s | 0 / 0, replay 200/200 |
| 7 | [focus-magmuru-before](simulation/focus-magmuru-before.md) | + Sparkyx | 1.200 (duelo, Magmuru em toda partida) | focus-v1 | 34,4 s | 0 / 0, replay 10/10 |
| 8 | [focus-magmuru-after](simulation/focus-magmuru-after.md) | + Sparkyx + Magmuru | 1.200 (idem) | focus-v1 | 33,7 s | 0 / 0, replay 10/10 |
| 9 | [smoke](simulation/smoke.md), [holdout](simulation/holdout.md), [triagem-10k](simulation/triagem-10k.md) | final | 1.000 / 1.000 / 10.000 | mm-sim-v1 / holdout-2026-12 / triagem-2026-12 | ver acima | ver acima |

A triagem nº 6 começou antes da alteração do Magmuru: o processo carrega o catálogo na partida, e o arquivo foi alterado ~1 min depois. Os focos (7–8) foram gravados primeiro em `reports/tmp` e copiados para `docs/simulation`.

## Linha de base (catálogo original)

[baseline-pre-sparkyx](simulation/baseline-pre-sparkyx.md), 1.000 partidas:

| Métrica | Duelo | FFA3 | FFA4 | 2x2 |
|---|---|---|---|---|
| Rodadas P50 / P95 / máx | 9 / 13 / 24 | 10 / 15 / 24 | 10 / 16 / 20 | 9 / 13 / 19 |
| Chegaram ao limite de rodadas | 4 | 1 | 0 | 0 |
| Vitória de quem começa (IC95) | 52,7% (48,5–56,9) | 37,3% (30,0–45,3) | 31,3% (24,4–39,1) | 58,0% (50,0–65,6) |
| Dano por ação raiz P99 / máx | 23 / 38 | 23 / 38 | 23 / 36 | 24 / 42 |
| Cadeias > 40 PV / eliminações nas rodadas 1–2 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

Achados: a passiva do **Sparkyx** (linha de 5) disparou **0,02** vez por assento/partida, ou seja, estava morta. O **Magmuru** ficou em 30,3% no duelo (IC 20,5–42,2%, n=66), a menor taxa da amostra. As estratégias `stall` (4,8%) e `random` (11,8%) perdem muito: esperado, e indica que o jogo premia decisões.

## Economia de frutas

Duelo, 1.000 partidas cada, semente `mm-sim-v1`, catálogo com o ajuste do Sparkyx, variando só `fruitWeight` (peso de geração de frutas no tabuleiro; padrão 12%):

| Peso | Rodadas P50 / P95 | Limite | Frutas/assento | Evoluções/assento | Reforços/assento | Evoluiu até R2 | Vitória: evoluiu até R2 vs não | Cadeias > 40 PV R1–2 | Dano raiz máx |
|---|---|---|---|---|---|---|---|---|---|
| 8% | 8 / 13 | 11 | 6,94 | 0,92 | 0,18 | 7,35% | 64,6% vs 48,8% | 1 | 41 |
| 10% | 9 / 13 | 11 | 8,96 | 1,16 | 0,36 | 13,45% | 69,1% vs 47,1% | 1 | 46 |
| **12%** | 9 / 13 | 11 | 10,65 | 1,33 | 0,59 | 19,6% | 65,3% vs 46,3% | 1 | 43 |
| 14% | 9 / 13 | 11 | 12,25 | 1,42 | 0,84 | 26,2% | 67,6% vs 43,8% | 0 | 44 |
| 16,67% | 9 / 13 | 12 | 13,93 | 1,49 | 1,17 | 36,05% | 66,4% vs 40,8% | 1 | 48 |

Leitura:

- A **duração não se moveu** (P50 8–9, P95 13 em todos). O peso de frutas muda **quando** e **quantas vezes** se evolui, não quanto a partida dura.
- **Snowball**: evoluir até a rodada 2 se associa a vencer cerca de 65–69% em todos os pesos. A vantagem existe, mas não cresce com mais frutas. O que cresce é a fração de quem evolui cedo (7% → 36%).
- Abaixo de 10%, evoluções/assento caem abaixo de 1,2 e reforços quase somem: a segunda forma vira exceção. Acima de 14%, mais de um terço dos assentos evolui até R2, e a evolução deixa de ser escolha para virar rotina.
- **Decisão**: manter **12%** ([DECISIONS.md](DECISIONS.md) nº 21). A diferença em duração é nula, e 12% preserva a evolução como marco de meio de partida (mediana na rodada 4 no duelo).

## Regra de bônus (Normal × Match Bonus)

[match-bonus](simulation/match-bonus.md), duelo, 1.000 partidas, mesma semente do controle `fruit-0.12` (Normal, 12%):

| Métrica | Normal (controle) | Match Bonus |
|---|---|---|
| Rodadas P50 / P95 / P99 | 9 / 13 / 24 | 8 / 12 / 24 |
| Chegaram ao limite | 11 | 11 |
| Vitória de quem começa | 52,4% (49,3–55,5) | 53,0% (49,9–56,1) |
| Evoluiu na rodada 1 / até a 2 | 5,55% / 19,6% | 9,3% / 25% |
| Eliminações nas rodadas 1–2 | 0 | 1 |
| Dano por ação raiz máx | 43 | 42 |

O Match Bonus encurta a partida em ~1 rodada, antecipa evoluções (os +5 PV de linhas de 5/6+ entram na conta) e produziu 1 eliminação precoce em 1.000. É uma opção de sala; o padrão continua **Normal**.

## Ajuste do Sparkyx

Gatilho linha de 5 → linha de 4, dano 5 → 2×2 (evol. 7 → 3×2). Comparação na mesma semente (`mm-sim-v1`):

| | Antes ([baseline](simulation/baseline-pre-sparkyx.md)) | Depois ([smoke-pre-magmuru](simulation/smoke-pre-magmuru.md)) |
|---|---|---|
| Gatilhos/assento (Sparkyx) | 0,02 | 0,71 |
| Duelo (n=56) | 58,9% (45,9–70,8) | 62,5% (49,4–74,0) |
| Duração duelo P50 / P95 | 9 / 13 | 9 / 13 |

Confirmação independente: holdout 47,3% (36,3–58,5%, n=74) e triagem 10k 48,6% (44,9–52,3%, n=712), ambos sem evidência de excesso.

## Ajuste do Magmuru

Erupção: 1 → 2 de dano por gema própria destruída (forma base 2×2, evoluída 3×3). Simulação focada: duelo com Magmuru em todas as 1.200 partidas, mesma semente `focus-v1`:

| | Antes | Depois |
|---|---|---|
| Magmuru no duelo | 44,1% (41,3–46,9) | 49,1% (46,3–51,9) |
| Rodadas P50 / P95 / P99 | 9 / 12 / 19 | 8 / 12 / 18 |
| Chegaram ao limite | 8 | 8 |
| Dano por ação raiz P95 / P99 / máx | 18 / 25 / 58 | 19 / 27 / 58 |
| Cadeias > 40 PV / eliminações nas rodadas 1–2 | 0 / 0 | 0 / 0 |

O máximo de 58 já existia antes do ajuste nas partidas com Magmuru: Punho de Magma (10/13) somado a cascatas e secundárias no mesmo turno. Nas rodadas 1–2 não houve cadeia acima de 40 PV.

## Limitações

- As estratégias são heurísticas de QA, não pessoas. Leitura do tabuleiro, blefe e coordenação de equipe 2x2 não estão modelados.
- O tempo real não é simulado: o prazo vencido é uma entrada `timeout` imediata.
- As amostras por espécie no smoke e no holdout (n ≈ 56–88 no duelo) são pequenas: só a triagem 10k separa diferenças de ~8 p.p.
- Uma comparação de frutas e uma de regra de bônus, ambas só no duelo. Os modos de 3–4 jogadores não foram varridos por parâmetro.
- A calibração 50k+ por modo e a recalibração de `MODEL.passiveChance` estão pendentes ([ROADMAP.md](ROADMAP.md)).
