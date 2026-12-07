# MONSTER SPECIALIZATION MATRIX (§5, §6 & §7)

## Matriz de Especialização das 30 Famílias Evolutivas (60 Formas)

| Família (Estágio 1 → Estágio 2) | Elemento | Papel Tático | Custo Mana (E1→E2) | Mecânica Distintiva Primária & Secundária | Gatilho Passivo |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Ignix → Infernox** | Fogo | Atacante / Anti-Cura | 6 → 6 | Dano direto + Queimadura (`burn`) + Ferida Cauterizada (`anti_heal` -35% no E2) | `on_match (fire)`: +1 Dano extra |
| **Magmuru → Volcanor** | Fogo | Manipulador / Anti-Escudo | 7 → 7 | `shatter_shield` (3→4) + Dano (10→12) + Explosão Regional 3×3 → 4×4 + Escudo | `damage_taken`: +2 → +3 Escudo |
| **Emberpaw → Pyroclaw** | Fogo | Velocista / Sinergia Aliada | 5 → 5 | Multi-hit 3×3 → 3×4 + Colheita de Frutas (+1 → +2) | `on_match (ally_element)`: +1 Mana (+1 Carga no E2) |
| **Flarelisk → Solarlisk** | Fogo | Manipulador / Conversor | 6 → 6 | Dano (9→11) + Converte 4→5 gemas em Fogo (+Queimadura no E2) | `turn_end`: +1 Mana ao parceiro |
| **Cindrake → Ashdragon** | Fogo | Atacante Escalável | 6 → 6 | `damage_per_charge` (9+3/carga → 11+4/carga) + Dreno de Mana no E2 | `turn_start`: +1 Carga térmica |
| **Blazebun → Inferabbit** | Fogo | Bateria de Mana | 5 → 5 | Dano (7→9) + Transfere +3→+4 Mana ao parceiro (+1 Fruta no E2) | `on_evolve` / `on_match (fire)`: Escudo |
| **Bubblin → Aquarion** | Água | Alternância de Postura | 6 → 6 | **Postura Suporte**: Cura (6→8) + Dano (7→9) + Água; **Postura Ofensiva**: Dano (11→14) + `convert_to_ally_element` + Escudo | `on_berry_collect`: +2 PV |
| **Krakenit → Abysskraken** | Água | Controle / Reação Inimiga | 6 → 6 | Dano (10→12) + Remove Mana inimiga (3→4) + Congela no E2 | `on_match (enemy_element)`: +1 Mana (+1 Escudo no E2) |
| **Mistfin → Oceanveil** | Água | Tanque Ativo | 5 → 5 | Dano (6→8) + Escudo (4→5) + Redução de Dano (20%→25%) | `turn_start`: +1 Escudo (+1 PV no E2) |
| **Droplet → Tsunamorph** | Água | Coletor Regional | 6 → 6 | Dano (8→10) + Coleta Regional `collect_region_2x2` (4 gemas) → `collect_region_3x2` (6 gemas) | `on_combo_cascade`: +1 Mana ao aliado |
| **Shelloo → Tidalguard** | Água | Tanque de Riposta | 6 → 6 | Escudo (7→9) + Dano (5→6) + Espinhos (`thorns` 2→3) | `damage_taken`: +1 → +2 Escudo |
| **Frostip → Glacior** | Água | Controle Glacial | 6 → 6 | Dano (11→13) + Congela 4 gemas (1→2 turnos) | `turn_end`: +1 Dano gélido |
| **Mossling → Elderroot** | Terra | Sustentação Ofensiva | 5 → 5 | Dano (6→9) + Cura (4→5) + Regeneração (2/turno) (+1 Fruta no E2) | `turn_start`: +1 PV |
| **Pebblor → Titanrock** | Terra | Demolidor Anti-Escudo | 6 → 6 | Dano (8→11) + `bonus_damage_if_shielded` (+4→+6 e quebra escudo) + Escudo (5→6) | `damage_taken`: +1 → +2 Escudo |
| **Thornix → Bramblelord** | Terra | Controle de Espinhos | 6 → 6 | Dano (9→12) + Veneno (`poison` 3→4) + Bloqueio de gemas | `damage_taken`: +1 → +2 Dano refletido |
| **Terrapod → Gaiasaur** | Terra | Economia de Frutas | 6 → 6 | Dano (9→11) + `sacrifice_berries_for_damage` + Gera Frutas no tabuleiro | `on_berry_collect`: +1 Escudo (+1 Mana no E2) |
| **Quakeling → Seismorex** | Terra | Manipulador Sísmico | 7 → 7 | Dano (11→14) + Destrói Coluna/Cruz no tabuleiro + Atordoamento leve | `on_combo_cascade`: +2 Escudo |
| **Sproutle → Floravine** | Terra | Suporte de Crescimento | 5 → 5 | Dano (7→9) + Converte gemas em Frutas (2→3) + Cura leve | `on_berry_collect`: +1 Mana ao aliado |
| **Sparkyx → Thunderix** | Elétrico | Atacante em Cadeia | 6 → 6 | `chain_damage` (12→15) + Cria marcadores elétricos (2→3) | `on_match (electric)`: +1 → +2 Dano |
| **Voltik → Stormagon** | Elétrico | Velocista Temporal | 7 → 7 | Dano (10→11) + `+1 Jogada Extra Imediata` (+1 agendada no E2) | `on_evolve` / `on_combo_cascade`: Capacidade / Mana |
| **Zappit → Boltrabbit** | Elétrico | Coletor Magnético | 6 → 5 | Dano (10→11, custo cai para 5 no E2) + Coleta 4→5 gemas do tabuleiro | `on_berry_collect`: +1 Mana ao aliado |
| **Electroo → Ampstrike** | Elétrico | Escalador de Combos | 6 → 6 | `damage_combo_scaled` (10+3/combo → 12+4/combo) + Converte Elétrico | `on_combo_cascade`: +1 Mana |
| **Nimbus → Tempestral** | Elétrico | Marcador de Campo | 5 → 5 | Multi-hit (2×5 → 3×4) + `create_board_markers` (2→3) | `turn_start`: +1 Mana |
| **Coilit → Teslorex** | Elétrico | Detonador de Bobina | 6 → 6 | `damage_per_charge` (7+2/carga) + `consume_markers_for_damage` (+2/marcador no E2) + Espinhos | `damage_taken`: +1 Carga (+1 Escudo no E2) |
| **Mindle → Psykron** | Psíquico | Sifão de Mana | 6 → 6 | Dano (9→11) + `steal_mana` (2→3) para o aliado | `on_match (psychic)`: +1 Mana ao aliado |
| **Noctul → Dreamweaver** | Psíquico | Controle de Ações | 7 → 7 | Dano (10→12) + Aplica Sono (`sleep` bloqueia 1 slot de jogada) + Maldição | `turn_end`: +1 Mana própria |
| **Phantix → Spectragon** | Psíquico | Executor de Status | 6 → 6 | Dano (9→11) + `bonus_damage_per_status` (+2→+3 por debuff) + Maldição (`curse`) | `on_match (psychic)`: +1 Carga |
| **Vortexia → Singularix** | Psíquico | Punidor de Mana | 6 → 6 | `damage_per_enemy_mana` + Bloqueio de Mana (`mana_block`) | `turn_start`: +1 Escudo |
| **Gloomoth → Eclipsia** | Psíquico | Drenador Vital | 6 → 6 | `absorb_energy` (drena PV inimigo) + Silêncio (`silence`) | `damage_taken`: +1 Mana |
| **Orbiton → Cosmoracle** | Psíquico | Telecinético Multicolor | 6 → 6 | Dano (9→11) + `swap_board_positions` (4→5 pares) + Converte Psíquico | `on_match (non_self_element)`: +1 Fruta (+1 Mana no E2) |
