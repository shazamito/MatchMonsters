# Regras do jogo (implementação vigente)

Fonte de verdade: o motor em `packages/game-engine` (valores em `src/config.ts`, `DEFAULT_CONFIG`). Este documento descreve o que o código faz hoje; classificação [R] requisito do documento mestre, [REF] referência a confirmar, [D] decisão própria, [H] hipótese calibrável (ver [RULES_REFERENCE.md](RULES_REFERENCE.md) e [DECISIONS.md](DECISIONS.md)).

Seções que cumprem os entregáveis do §70: **BOARD_INTERACTIONS** (§3), **EVENT_RESOLUTION** (§4), **STATUS_COOLDOWN_CC** (§5–6), **TURN_TIMER_SYSTEM** (§7), **ANTISTALLING** (§8), **BERRY_MANA_ACTION_ECONOMY** (§9), **ELEMENT_IDENTITIES** (§10).

## 1. Partida

| Item | Valor | Classe |
|---|---|---|
| Jogadores | 2 a 6 humanos; modos Duelo 1x1, FFA 3 a 6, Equipes 2x2 (assentos 0+2 vs 1+3) e 3x3 (0+2+4 vs 1+3+5) | [R] |
| Bots / solo / PvE / LLM no app | inexistentes | [R] |
| Vida | 80 por jogador (vida compartilhada pelos 2 monstros); no duelo o segundo jogador começa com 85 | [REF/H] |
| Equipe | 2 formas base de elementos diferentes e espécies diferentes | [R] |
| Exclusividade | duelo: a mesma família não pode estar nos dois lados; FFA/2x2: espécies únicas na sala, duplicatas só com opção explícita da sala | [R]/[D] |
| Seleção | livre (secreta até confirmar; conflito resolvido por prioridade sorteada no servidor) ou draft (duelo A-B-B-A, 4 elementos distintos; 3–6 jogadores em serpente) | [REF]/[D] |
| Tabuleiro | 8x8, 5 elementos + frutas (peso de frutas 12%) | [D]/[H] |
| Vitória | eliminar o lado adversário; limite de rodadas com desempate por proporção de vida (média do time no 2x2/3x3) | [D] |

## 2. Turno e ações

- O turno começa com **2 jogadas** (capacidade 2) [REF]. Cada troca válida, evolução e reforço consome 1 jogada; mirar e abrir fichas não consomem.
- **Evoluir**: 4 frutas + 1 jogada [R]. **Reforço** (forma evoluída): 4 frutas + 1 jogada, +4 mana ao monstro [R].
- Frutas: limite 8 por jogador [H/D]; excedente é perdido e registrado.
- **Regra Normal** [REF]: a primeira combinação natural com linha de 4+ no turno devolve +1 jogada (uma vez por turno).
- **Match Bonus** [REF]: linha de 4 = +1 jogada; 5 = +1 jogada e +5 PV; 6+ = +1 jogada, +5 PV e 5 de dano ao alvo. Combinações criadas por habilidades não dão bônus nem jogada.
- Jogadas extras nunca passam da capacidade (recusa registrada como `EXTRA_ACTION granted:false`).

## 3. Interações de tabuleiro (BOARD_INTERACTIONS)

| Origem da remoção | Crédito de mana/frutas | Bônus 4+/5/6 e jogada extra | Gatilhos “ao combinar” |
|---|---|---|---|
| Combinação natural (troca do jogador e cascatas dela) | ao jogador da ação | sim | sim |
| Combinação formada por peça tocada por habilidade (`source: 'ability'`) | ao jogador da ação | não | não |
| Coleta por habilidade (`collect`) | ao conjurador | não | não |
| Destruição (`destroy_region`) | nenhum | não | não |

- Mana de uma combinação vai **somente** aos monstros do **jogador responsável** cujo elemento é o da combinação; frutas vão ao jogador [R]. Cascatas da sua jogada continuam sendo suas.
- Mana armazenável = 2 × custo da primária [D]; excedente é registrado como perdido.
- Peças congeladas (`freeze`) não podem ser trocadas; marcadores (`plant`, esporos) pertencem a quem os plantou e expiram no fim do turno-limite do dono.
- Sem jogadas válidas: embaralhamento sem consumir ação (`SHUFFLE`); em caso extremo, regenera o tabuleiro e registra incidente técnico.
- A troca inválida é rejeitada sem alterar estado nem avançar o RNG [R].

## 4. Ordem de resolução (EVENT_RESOLUTION)

Cada intenção aceita é resolvida de forma pura (`resolveAction(state, seat, intent) → nextState + eventos`), com uma raiz (`root`) por entrada:

1. Consome a jogada (`ACTION_SPENT`) e aplica a troca (`SWAP`, `BOARD`).
2. **Queimadura** do portador atua por ação manual.
3. Laço de cascata (`resolveBoard`): encontra grupos → `MATCH_FOUND` → crédito ao responsável → bônus da regra → gatilhos “ao combinar” → remoção (`TILES_REMOVED`) → gravidade/reposição (`BOARD`) → gatilhos de cascata (profundidade ≥ 2) → eliminações → **primárias prontas** (ordem de turno a partir do ator; no máximo 2 por monstro por ação raiz [D]) → fila de habilidades.
4. Primária: gasta a mana, consome Amplificação, aplica dano; a secundária “após a primária” resolve logo em seguida; mana excedente pode disparar nova primária dentro do limite.
5. Dano: base → Maldição/Vulnerável → Ilusão (anula golpe) → Mitigação → Escudo → vida → Espinhos (sem refletir reflexo) → gatilhos “ao sofrer dano” → eliminação. Cura sofre Corta-cura e a pressão da arena.
6. `afterAction`: se acabaram as jogadas ou o teto manual foi atingido, encerra o turno; senão abre nova janela (`WINDOW_OPENED`).
7. Fim do turno: expiram efeitos cujo último turno coberto terminou → expiram modificadores de peça → recargas contam o turno completo → próximo assento vivo; ao fechar a rodada, `ROUND_STARTED` (pressão) ou fim por limite.
8. Início do turno: penalidade de ação (Sono) → ticks (Veneno/Regeneração) → gatilhos de início de turno → resolução de tabuleiro → janela.

Limites técnicos (não são regra; disparam incidente): 60 passos de cascata, 300 itens de fila, 5000 eventos por resolução.

## 5. Status (STATUS_COOLDOWN_CC)

Textos gerados de `STATUS_INFO` (mesma fonte da interface):

| Status | Tipo | Efeito |
|---|---|---|
| Escudo | buff | absorve até X de dano |
| Regeneração | buff | cura X no início de cada turno próprio coberto |
| Amplificação | buff | próxima primária +X de dano (consumida) |
| Mitigação | buff | reduz X por golpe (cargas) |
| Espinhos | buff | reflete X% do dano de habilidade (cargas) |
| Ilusão | buff | anula golpe(s) de habilidade |
| Veneno | debuff | X de dano no início de cada turno do portador |
| Queimadura | debuff | X de dano por ação manual do portador |
| Maldição / Vulnerável | debuff | dano direto recebido +X% |
| Corta-cura | debuff | cura recebida −X% |
| Bloqueio de mana | CC | monstros não ganham mana do tabuleiro |
| Silêncio | CC | secundárias/passivas não ativam |
| Sono (perda de ação) | CC | perde 1 ação no início do turno afetado |

- **Cobertura**: aplicado durante uma ação cobre os N turnos seguintes do portador; aplicado no início do próprio turno conta o turno atual.
- **CC convencional** [R]: nunca remove as duas ações (mínimo de 1 garantido); no máximo uma perda por turno; o alvo fica protegido no turno seguinte. Bloqueio de mana e Silêncio não acumulam e têm proteção após terminar (`protectedUntil`).
- **Recargas** [R]: toda secundária/passiva tem recarga ≥ 1; ciclo `READY → RESOLVING/ACTIVE → COOLDOWN → READY`. A recarga começa somente quando o **último** efeito vinculado à ativação termina; conta apenas turnos próprios **completos** iniciados após o início da recarga e não acelera com mais jogadores. Exemplo: regeneração por 2 turnos + recarga 3 → volta no 6º turno próprio.

## 6. Seleção de alvo

Em FFA o alvo padrão é o próximo inimigo vivo na ordem; mirar (`set_target`) não consome ação; se o alvo é eliminado, o alvo é recalculado. Aliados nunca são alvo de dano (rejeição `INVALID_TARGET`).

## 7. Cronômetro (TURN_TIMER_SYSTEM)

- **25 s por AÇÃO** [R] (sala pode escolher 10/15/25/40/60 s ou “sem limite”), contados pelo **servidor**.
- Após cada resolução, o servidor calcula a apresentação obrigatória (`presentationBudgetMs`, 250–4500 ms; 2 s de introdução na 1ª janela) e só então abre a janela: `openedAt = agora + apresentação`, `deadlineAt = openedAt + duração`.
- Intenção recebida antes de `openedAt` → `WINDOW_NOT_OPEN`; recebida com `recebidoEm < deadlineAt` é aceita; a partir do prazo → expirada e o alarme aplica o timeout uma única vez (idempotente por `windowId`).
- Jogada válida abre um prazo novo completo; jogadas inválidas, reconexão e recarregar a página **não** reiniciam o prazo.
- Timeout: política padrão `consume_one` (consome 1 ação e abre nova janela) ou `end_turn` (sala).
- “Sem limite”: o relógio exibe “Livre”, mas há abandono por inatividade de 5 min.
- O cliente sincroniza o relógio por ping/pong (amostra de menor RTT) e só **exibe** o prazo.

## 8. Fim garantido (ANTISTALLING)

- Teto de **30 ações manuais por turno** [H] (cascatas/habilidades não contam); ao atingir, a ação termina e o turno se encerra (`ACTION_CAP_REACHED`, métrica de investigação).
- **Pressão da arena** a partir da rodada 13: curas e novos escudos −10% por rodada [D/H].
- **Limite de 24 rodadas** [D/H]: vence a maior proporção de vida (média do time no 2x2/3x3); empate possível.
- Abandono: desconexão por 90 s durante a batalha elimina o assento (a partida continua se restarem dois lados); desistência confirmada elimina na hora.
- Medido no simulador: ver [SIMULATION_REPORT.md](SIMULATION_REPORT.md) (partidas que chegam ao limite, P95 de rodadas, teto atingido).

## 9. Economia de frutas, mana e ações (BERRY_MANA_ACTION_ECONOMY)

- Frutas: só de combinações/efeitos; servem para evoluir (4) e reforçar (4 → +4 mana). Limite 8. Roubo de frutas existe (Água) e é registrado.
- Mana: só do elemento próprio, ao responsável; primária dispara automaticamente ao atingir o custo; armazenamento até 2× custo; Bloqueio de mana zera o crédito do tabuleiro (registrado como solicitado/efetivo).
- Ações: capacidade 2; extras por combinação (regra da sala) ou habilidade, limitadas à capacidade; CC remove no máximo 1 por turno.
- Pesos de frutas comparados por simulação (8%–16,67%): [SIMULATION_REPORT.md](SIMULATION_REPORT.md#economia-de-frutas).

## 10. Identidade dos elementos (ELEMENT_IDENTITIES)

Derivado do catálogo (`npm run docs:catalog` → [MONSTER_CATALOG.md](MONSTER_CATALOG.md)):

| Elemento | Identidade | Efeitos característicos |
|---|---|---|
| Fogo | dano direto e pressão; manipulação destrutiva | Queimadura, destruição de região, cargas, conversão |
| Água | sustento, defesa e controle de tabuleiro | cura, escudo, Mitigação, Vulnerável, roubo de frutas, coleta, congelamento |
| Terra | resistência e economia | Regeneração, escudo, Espinhos, frutas, plantio (marcadores), conversão |
| Elétrico | ritmo e combos | ação extra, Amplificação, coleta, cargas, efeitos de chance |
| Psíquico | controle e inibição | Maldição, Sono, Bloqueio de mana, drenagem de mana, Ilusão |

Os números de cada monstro (custo, dano, recarga, uptime) estão na [tabela de balanceamento](simulation/balance-report.md).
