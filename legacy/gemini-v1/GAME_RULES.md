# Match Monsters — Regras Oficiais do Jogo (`GAME_RULES.md` & `RULES_REFERENCE.md`)

## 1. Estrutura da Partida
- **Tabuleiro**: Grade compartilhada `8×8` contendo 6 categorias de peças com silhuetas geométricas distintas:
  1. **Fogo (`fire`)**: Hexágono Vermelho Lapidado com núcleo de chama.
  2. **Água (`water`)**: Gota Azul Lapidada com reflexo cristalino.
  3. **Natureza (`earth`)**: Esmeralda Quadrada Verde com nervura de folha.
  4. **Elétrico (`electric`)**: Octógono Dourado com insígnia de raio.
  5. **Psíquico (`psychic`)**: Losango Roxo Místico com olho arcano.
  6. **Fruta (`berry`)**: Fruta Orgânica Rosa/Magenta com folhas verdes no topo.
- **Pontos de Vida (PV)**: 80 PV base no Duelo Clássico. O 2º jogador a agir em Duelo 1v1 recebe `+5 PV` iniciais (85 PV) para compensar a vantagem de iniciativa do 1º turno.
- **Jogadas por Turno**: Cada jogador inicia seu turno com `2 jogadas` (`baseMovesPerTurn = 2`), representadas por Cristais de Ação (`◆ ◆ 2/2 JOGADAS`).

## 2. Propriedade de Mana e Frutas
- **Isolamento Absoluto**: Toda combinação feita durante o turno de um jogador alimenta **apenas** os monstros da equipe do jogador ativo.
- Se o jogador ativo combinar um elemento que não está presente em sua equipe (mesmo que o adversário possua monstros daquele elemento), **nenhum monstro recebe mana** e o evento `no_mana_match` é registrado.
- Cada Fruta (`berry`) coletada adiciona `+1 Fruta` à reserva do jogador ativo (e aciona passivas `on_berry_collect` aliadas).

## 3. Evolução e Reforço (Boost)
- **Evolução (`EVOLVE_MONSTER`)**: Custa `4 Frutas` e `1 Jogada`. Transforma o monstro de Estágio 1 em sua forma de Estágio 2, preservando a mana e as cargas atuais. Se a mana atual já atingir o custo da forma evoluída, a habilidade evoluída dispara imediatamente.
- **Reforço (`BOOST_MONSTER`)**: Disponível para monstros já evoluídos (Estágio 2). Custa `4 Frutas` e `1 Jogada`. Concede `+4 de Mana` instantaneamente (ou dispara a habilidade se completar a barra de mana).

## 4. Modo Normal vs. Modo Match Bonus
| Tamanho da Combinação | Modo Normal (`comboBonusEnabled: false`) | Modo Match Bonus (`comboBonusEnabled: true`) |
| :--- | :--- | :--- |
| **3 peças** | Coleta normal de Mana/Frutas | Coleta normal de Mana/Frutas |
| **4 peças** | `+1 Jogada Extra` (máx. 1 por turno de match) | `+1 Jogada Extra` |
| **5 peças** | `+1 Jogada Extra` | `+1 Jogada Extra` + **Restaura 5 PV** |
| **6+ peças** | `+1 Jogada Extra` | `+1 Jogada Extra` + **Restaura 5 PV** + **Causa 5 de Dano** |
