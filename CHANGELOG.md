# Match Monsters — Histórico de Alterações (`CHANGELOG.md`)

## v2.0.0 — Revisão Profunda do Motor, Game Design, Balanceamento e UX (36 Seções)
- **Motor de Combate & Isolamento de Mana**: Garantido que combinações e cascatas alimentam exclusivamente os monstros do jogador ativo, com logs auditáveis (`mana_gain`, `berry_gain`, `no_mana_match`) contendo `beforeValue`, `afterValue`, `actingPlayerId`, `recipientPlayerId` e `reason`.
- **Origens de Remoção de Peças (`TileRemovalOrigin`)**: Separação estrita entre `natural_match`, `cascade_match`, `skill_collect` e `skill_destroy`.
- **Temporizador Autoritativo de 25 Segundos por Ação (`ActionWindow`)**: Implementado no motor (`battleEngine.ts`), no servidor multiplayer (`server.ts`) e na barra regressiva acima do tabuleiro (`MatchBoard.tsx` / `BattleArenaScreen.tsx`).
- **Redesenho Geométrico das 6 Gemas**: Silhuetas externas distintas para Fogo (Hexágono), Água (Gota), Natureza (Esmeralda Quadrada), Elétrico (Octógono), Psíquico (Losango) e Fruta (Cacho Orgânico com Folhas).
- **Cristais de Ação (`ActionJewelSvg`)**: Indicador visual de jogadas (`◆ ◆ 2/2 JOGADAS`) com suporte a slots preenchidos, vazios, brilhantes (`+1 EXTRA`), bloqueados por CC e temporários.
- **Ficha de Monstro em 3 Níveis**: Resumo Rápido (Nível 1), Detalhes e Comparação Evolutiva Estágio 1 → Estágio 2 (Nível 2) e Fórmulas e Eficiência por Mana derivadas do motor (Nível 3).
- **IA Sem Oráculo PRNG & Simulador Simétrico de 1.000 Partidas**: Sanitização do `rngState` na árvore de busca da IA e modo de simulação espelhada em pares (`pairedFairnessMode`).
