# ELEMENTAL AND ABILITY AUDIT (§2 & §6)

## 1. Filosofia Estratégica por Elemento (Sem Multiplicadores Pokémon)
O sistema elemental de **Match Monsters** não utiliza multiplicadores de dano fixos do tipo "pedra-papel-tesoura" (ex.: Água causar 2x de dano em Fogo). A identidade de cada um dos 5 elementos emerge de suas **primitivas mecânicas, economia de recursos e interação com o tabuleiro 8×8**:

| Elemento | Geometria da Gema | Identidade Estratégica Central | Primitivas Mecânicas Dominantes |
| :--- | :--- | :--- | :--- |
| **Fogo (`fire`)** | Octógono Rubi | Pressão ofensiva direta, dano periódico, cauterização de cura e quebra de escudos | `damage`, `multi_hit_damage`, `shatter_shield`, `apply_status (burn / anti_heal)`, `destroy_region`, `convert_gems` |
| **Água (`water`)** | Quadrado Chanfrado Safira | Alternância de postura (Suporte/Ofensiva), coleta regional 2×2/3×2, controle de ritmo e purificação | `toggle_stance`, `collect_region_2x2`, `collect_region_3x2`, `convert_to_ally_element`, `freeze_gems`, `remove_mana` |
| **Terra (`earth`)** | Quadrado Esmeralda | Defesa ativa com contra-ataque, punição a escudos inimigos, economia de frutas e sustentação ofensiva | `bonus_damage_if_shielded`, `sacrifice_berries_for_damage`, `spawn_berries`, `lock_gems`, `apply_status (thorns / regen)` |
| **Elétrico (`electric`)** | Octógono Âmbar | Economia de ações, dano em cadeia, escalonamento de combos e detonação de marcadores | `add_extra_moves`, `chain_damage`, `damage_combo_scaled`, `create_board_markers`, `consume_markers_for_damage` |
| **Psíquico (`psychic`)** | Losango Ametista | Manipulação assimétrica de mana, punição por status negativos, telecinese e controle mental | `steal_mana`, `damage_per_enemy_mana`, `bonus_damage_per_status`, `swap_board_positions`, `apply_status (silence / curse)` |

## 2. Auditoria Antistalling das 60 Formas Jogáveis
- **100% das 60 formas (30 Estágio 1 + 30 Estágio 2)** possuem componente ofensivo positivo garantido em sua habilidade primária (`mana_full`).
- Famílias antes puramente reativas (`Bubblin`/`Aquarion`, `Mistfin`/`Oceanveil`, `Mossling`/`Elderroot`) foram redesenhadas para combinar pressão ofensiva direta com suas ferramentas de suporte, eliminando loops de cura/escudo sem avanço do estado da partida.
