# CLASSIC SELECTION AND DRAFT RULES (§19)

## 1. Regras Oficiais do Modo Clássico (2 Jogadores)
O validador autoritativo (`selectionRules.ts`, compartilhado entre cliente, servidor Express e motor de IA) aplica rigorosamente:
1. **Exatamente 2 Monstros por Jogador** (`monstersPerPlayer = 2`).
2. **Apenas Formas Iniciais (Estágio 1)** na seleção pré-partida (`STAGE_2_DIRECT_PICK_FORBIDDEN`). As 30 formas de Estágio 2 só podem ser obtidas evoluindo durante a batalha (`4 Frutas + 1 Jogada`).
3. **2 Elementos Diferentes na Mesma Equipe** (`SAME_ELEMENT_IN_OWN_TEAM`): um jogador nunca pode escolher dois monstros do mesmo elemento em sua própria dupla.
4. **Exclusividade Global de Espécie Evolutiva (`familyId`)** (`DUPLICATE_SPECIES_ACROSS_PLAYERS`): o mesmo monstro (ou família evolutiva) não pode se repetir entre o Jogador 1 e o Jogador 2.

## 2. Dois Submodos Clássicos de Seleção
### 2.1. Seleção Clássica Livre (`all_pick`)
- Ambos os jogadores escolhem 2 monstros de elementos distintos.
- Um elemento pode aparecer na equipe do Jogador 1 e também na equipe do Jogador 2 (desde que sejam espécies diferentes, ex.: `Ignix` [Fogo] para P1 e `Emberpaw` [Fogo] para P2).
- **Resolução Imparcial de Colisão Simultânea (`resolveSimultaneousPickConflict`)**: Se em seleção simultânea cega ambos escolherem a mesma espécie (`familyId`), um hash determinístico imparcial de `(matchSeed + charSum(familyId))` decide qual jogador mantém a escolha e atribui/solicita substituição de mesmo elemento para o slot conflitante sem revelar o segundo monstro secreto do oponente.

### 2.2. Draft Clássico (`classic_draft`)
- Seleção alternada em formato serpente (`A1 → B1 → B2 → A2`).
- **Exclusividade Global de Elementos (`DRAFT_ELEMENT_ALREADY_TAKEN`)**: Os 4 monstros escolhidos na partida devem possuir **4 elementos distintos no total** (dos 5 elementos existentes no jogo, 4 entram em campo e 1 fica fora).
