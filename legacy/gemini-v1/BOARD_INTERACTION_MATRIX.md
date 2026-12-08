# BOARD INTERACTION MATRIX (§8 & §10)

## 1. Taxonomia de Interações com o Tabuleiro 8×8
O motor de tabuleiro (`boardEngine.ts` e `battleEngine.ts`) diferencia rigorosamente duas origens de remoção de peças por habilidade:
1. **`skill_collect` (Coleta por Habilidade)**: Coleta as gemas removidas convertendo-as em Mana para os monstros daquele elemento na equipe do jogador ativo e Frutas para a reserva do jogador ativo, sem conceder bônus de combinação 4/5/6.
2. **`skill_destroy` (Destruição por Habilidade)**: Explode as peças aplicando gravidade e cascatas subsequentes, sem conceder mana direta pelas peças destruídas na explosão inicial.

| Primitiva de Tabuleiro | Origem | Famílias Utilizadoras | Comportamento e Contramedida |
| :--- | :--- | :--- | :--- |
| `collect_region_2x2` | `skill_collect` | `Droplet` (E1) | Seleciona e coleta um bloco 2×2 (4 peças adjacentes), gerando mana e frutas imediatas. |
| `collect_region_3x2` | `skill_collect` | `Tsunamorph` (E2) | Expande a coleta regional para um bloco 3×2 (6 peças), acelerando ambos os monstros da equipe. |
| `collect_element_gems` | `skill_collect` | `Zappit` → `Boltrabbit` | Extrai magneticamente 4→5 gemas aleatórias do tabuleiro sem exigir alinhamento. |
| `convert_to_ally_element` | Transformação | `Bubblin` → `Aquarion` (Postura Ofensiva) | Converte 3 gemas não-aliadas na cor do monstro parceiro da equipe, preparando cascatas sinérgicas. |
| `convert_gems` | Transformação | `Flarelisk`, `Bubblin`, `Sproutle`, `Electroo`, `Orbiton` | Transmuta gemas comuns para o elemento alvo ou Frutas, disparando cascatas naturais. |
| `destroy_region` (3×3 / 4×4) | `skill_destroy` | `Magmuru` → `Volcanor` | Detona uma região quadrada central do tabuleiro, renovando completamente o estado do campo. |
| `freeze_gems` / `lock_gems` | Controle | `Frostip` → `Glacior`, `Thornix` → `Bramblelord` | Impede que as peças marcadas sejam movidas manualmente por 1–2 turnos (`frozenTurns` / `lockedTurns`). |
| `create_board_markers` | Marcador | `Sparkyx` → `Thunderix`, `Nimbus` → `Tempestral` | Aplica marcadores com dono (`markerOwnerId`), duração (`markerDuration`) e valor (`markerValue`). |
| `consume_markers_for_damage` | Detonação | `Teslorex` (E2) | Consome todos os marcadores ativos no tabuleiro causando dano bônus por marcador consumido. |

## 2. Sistema de Contramedida de Marcadores (§8)
- Cada marcador no tabuleiro exibe seu tipo (`trap`, `charged`, `blessed`, `leech`), dono (`markerOwnerId`) e contagem regressiva (`markerDuration`).
- **Contramedida do Oponente**: Se um jogador combinar gemas contendo um marcador pertencente ao adversário (`tile.markerOwnerId !== activePlayer.id`), o marcador inimigo é **desarmado sem disparar seu efeito negativo** e o jogador ativo recebe **`+2 de Escudo`** como recompensa tática de desarme.
