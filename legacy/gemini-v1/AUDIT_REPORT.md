# Match Monsters — Relatório de Auditoria Profunda (24 Pontos)

## 1. Diagnóstico Inicial & Regras Auditadas
Esta auditoria revisou integralmente o motor determinístico (`/src/core/`), a inteligência artificial (`/src/ai/`), o catálogo das 60 formas (`/src/content/monsters/catalog.ts`), o servidor multiplayer (`/server.ts`) e a interface de batalha (`/src/screens/` e `/src/components/`).

## 2. Isolamento de Propriedade de Mana e Frutas (§3, §4, §11, §19)
- **Regra implementada**: `distributeCollectedGems` processa exclusivamente o `activePlayer` (`getActivePlayer(state)`).
- **Garantia**: Nenhuma combinação natural, cascata ou habilidade do jogador ativo jamais concede mana aos monstros do adversário.
- **Rastreabilidade**: Cada combinação gera logs estruturados (`mana_gain`, `berry_gain` ou `no_mana_match`) contendo `actionId`, `actingPlayerId`, `recipientPlayerId`, `recipientMonsterId`, `tileCount`, `resourceType`, `reason`, `cascadeIndex`, `beforeValue` e `afterValue`.

## 3. Distinção Entre Origens de Remoção (`TileRemovalOrigin`) (§5)
- `natural_match`: Combinação realizada diretamente pela troca de gemas do jogador ativo. Elegível para `+1 jogada extra` em 4+ peças e para Match Bonus (5/6 peças) quando o modo Match Bonus está ativo.
- `cascade_match`: Combinação formada por queda gravitacional após o movimento inicial. Concede mana/frutas ao jogador ativo, e segue a regra de limite de 1 jogada extra por turno oriunda de combinações.
- `skill_collect` (`collect_element_gems`): Remove peças específicas e converte em mana/frutas para o conjurador, mas **nunca** concede jogada extra por 4+ peças nem bônus de 5/6 peças.
- `skill_destroy` (`destroy_region`, `destroy_row_col`): Destrói peças no tabuleiro e aciona gravidade sem coleta direta de mana (exceto se `effect.collectOnDestroy === true`) e sem bônus de 4/5/6 peças.

## 4. Modo Normal vs. Modo Match Bonus (§6)
- **Modo Normal (`comboBonusEnabled: false`)**: 4, 5 ou 6 peças concedem apenas `+1 jogada extra` (máximo 1 jogada extra por combinações por turno), sem cura nem dano direto.
- **Modo Match Bonus (`comboBonusEnabled: true`)**:
  - 4 peças: `+1 jogada extra`
  - 5 peças: `+1 jogada extra` + `Restaura 5 PV`
  - 6+ peças: `+1 jogada extra` + `Restaura 5 PV` + `Causa 5 de dano ao adversário`

## 5. Temporizador Autoritativo de 25 Segundos por Ação (`ActionWindow`) (§15, §30)
- Modelado via estrutura formal `ActionWindow` (`matchId`, `playerId`, `turnNumber`, `actionWindowId`, `stateVersion`, `durationMs: 25000`, `openedAt`, `deadlineAt`, `phase`).
- Renova para 25 segundos completos a cada início de turno e após cada ação válida que consuma jogada enquanto ainda restarem jogadas (`movesRemaining > 0`), inclusive quando uma combinação de 4+ peças ou habilidade concede `+1 jogada extra`.
- Trocas inválidas, cliques fora do turno, seleção de alvo (`SELECT_TARGET`) e inspeção de monstros não reiniciam o cronômetro.
- Barra visual regressiva de largura total posicionada imediatamente acima do tabuleiro 8×8 com 3 faixas de urgência (Esmeralda `25–11s`, Âmbar `10–6s`, Vermelho Pulsante `5–1s`).

## 6. Justiça da Inteligência Artificial (§26)
- O motor de busca (`chooseBotAction`) sanitiza o estado simulado com uma semente hipotética derivada apenas de coordenadas visíveis (`turnNumber`, `version`, `from`, `to`), impedindo que a IA nos níveis `hard` e `expert` espie `state.rngState` para prever quais peças cairão do topo.
