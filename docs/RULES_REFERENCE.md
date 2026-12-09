# Referência de regras — origem, código e teste

Classes: **[R]** requisito do documento mestre · **[REF]** referência do jogo original a confirmar em fonte pública · **[D]** decisão própria · **[H]** hipótese calibrável por simulação.

> **Lacuna declarada:** neste ciclo nenhuma fonte pública (Monsterpedia/wiki do jogo de referência) foi consultada. Todo item [REF] abaixo vem do documento mestre e permanece **a confirmar**, com data de consulta pendente. Nenhum benchmark externo foi alegado.

| Regra | Classe | Valor vigente | Código | Teste |
|---|---|---|---|---|
| Máximo 4 jogadores; sem bots/PvE/LLM (exceto modo Treino, [D] do proprietário) | [R] | 2–4 humanos; Treino: 1 humano vs IA no duelo | `config.ts` `MAX_PLAYERS`, `MODES`; protocolo `seat ≤ 3` | `room.test.ts` (5º participante); `network-matches.ts` |
| Mana/frutas ao responsável pela ação (inclui cascatas) | [R] | — | `engine.ts` `creditTiles`, `resolveBoard` | `rules.test.ts` “[R CRÍTICO] mana e frutas…” |
| Troca inválida não altera estado nem RNG | [R] | — | `resolveAction` (rejeição antes do clone) | `rules.test.ts` “troca inválida” |
| Primária somente dano, por mana, automática | [R] | — | `validate.ts`, `runPrimary` | `catalog.test.ts`, `validate-content` |
| Recarga começa após o fim de todos os efeitos; conta turnos próprios completos; não acelera com mais jogadores | [R] | — | `startCooldown`, `unlink`, `endTurn` | `abilities.test.ts` “[R CRÍTICO] recarga…” |
| CC nunca remove as duas ações; 1 por turno; proteção no turno seguinte | [R] | mínimo 1 ação | `startTurn` (action_loss), `applyStatus` | `abilities.test.ts` “[R] controle coletivo…” |
| 25 s por ação no servidor; inválidas/reconexão não reiniciam | [R] | 25 s (sala: 10/15/25/40/60/sem limite) | `authority.ts` (`openTiming`, `processDue`) | `room.test.ts` (cronômetro) |
| Semente secreta, revelada só após o fim | [R] | 128 bits | `authority.ts` `randomWords`, `publicView` | `rules.test.ts` “projeção pública”; `room.test.ts` |
| Duelo: mesma família proibida entre adversários | [R] | — | `selection.ts` `validateSelections` | `selection.test.ts` |
| Evoluir 4 frutas + 1 ação; Reforço 4 frutas + 1 ação, +4 mana | [R] | 4 / 4 / +4 | `resolveAction` (evolve/boost) | `rules.test.ts` “evolução e reforço” |
| Capacidade de 2 ações | [REF] | 2 | `DEFAULT_CONFIG.actionCapacity` | `rules.test.ts` |
| Regra Normal: linha de 4+ devolve 1 ação, 1×/turno | [REF] | — | `applyMatchBonus` | `rules.test.ts` |
| Match Bonus: 4 → +1 ação; 5 → +5 PV; 6+ → +5 dano | [REF] | 5 / 5 | `applyMatchBonus` | `rules.test.ts` |
| Nível do bônus pelo maior segmento reto (L/T/cruz não somam) | [D] | — | `findMatches` `maxLine` | `board.test.ts`, `rules.test.ts` |
| Vida 80; segundo jogador do duelo 85 | [REF/H] | 80 / 85 | `DEFAULT_CONFIG` | `rules.test.ts` (limite de rodadas 80 × 85) |
| Draft de duelo A-B-B-A com 4 elementos distintos | [REF] | — | `draftOrder`, `validateSelections` | `selection.test.ts` |
| Draft 3–4 jogadores em serpente; espécies únicas em FFA/2x2 | [D] | — | `selection.ts` | `selection.test.ts` |
| Tabuleiro 8x8; frutas 12% | [D]/[H] | 8x8 / 0,12 | `DEFAULT_CONFIG` | `board.test.ts`; comparação 8–16,67% no simulador |
| Limite de frutas 8 | [H/D] | 8 | `changeFruits` | simulador |
| Mana armazenável 2× custo | [D] | 2× | `manaCap` | `property.test.ts` (invariantes) |
| Máx. 2 primárias por monstro por ação raiz | [D] | 2 | `enqueueReadyPrimaries` | `property.test.ts` (término) |
| Teto de 30 ações manuais por turno | [H] | 30 | `afterAction` | `abilities.test.ts` “teto…”; simulador (0 ocorrências) |
| Pressão: a partir da rodada 13, −10 p.p./rodada em curas e novos escudos | [D/H] | 13 / 10 | `pressurePctForRound` | `abilities.test.ts` “pressão de arena” |
| Limite de 24 rodadas; desempate por proporção de vida (média no 2x2) | [D/H] | 24 | `finishByRoundLimit` | `rules.test.ts` |
| Timeout consome 1 ação (padrão) | [D] | `consume_one` | `resolveSystem` | `rules.test.ts`, `room.test.ts` |
| Abandono após 90 s desconectado na batalha | [D] | 90 s | `POLICY.disconnectGraceMs` | `room.test.ts` |
| Seleção livre 90 s; draft 30 s por escolha; auto-escolha aleatória válida segura | [D] | — | `authority.ts` | `room.test.ts` |
| Ordem de dano: amplificadores → Ilusão → Mitigação → Escudo → vida → Espinhos | [D] | — | `dealDamage` | `abilities.test.ts` |

Discrepâncias conhecidas com o documento mestre: nenhuma regra [R] conhecida está em desacordo. Itens [REF] não verificados estão listados acima; decisões [D] justificadas em [DECISIONS.md](DECISIONS.md).
