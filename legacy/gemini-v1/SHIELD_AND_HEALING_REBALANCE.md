# SHIELD AND HEALING REBALANCE (§13, §14 & §15)

## 1. Regras Globais de Governança de Escudos (§14)
1. **Teto Absoluto de Escudo (`maxShieldCap = 24`)**:
   - Nenhum jogador pode acumular mais de 24 pontos de Escudo simultâneos (30% do PV base de 80). Qualquer geração excedente é truncada no teto.
2. **Decaimento Natural de Escudo no Início do Turno (20%)**:
   - A partir da Rodada 2 (`completedRounds >= 1`), ao iniciar o turno do jogador, seu escudo residual sofre decaimento natural de **20%** (`Math.max(1, Math.floor(shield * 0.20))`), contabilizado em `stats.shieldsDecayed`.
   - Isso garante que escudos funcionem como **mitigação tática temporária** para absorver o próximo ataque inimigo, e nunca como uma segunda barra de vida permanente.
3. **Primitivas Anti-Escudo**:
   - `shatter_shield` (`Magmuru`: quebra 3 de escudo + bônus de dano; `Volcanor`: quebra 4 de escudo + bônus de dano).
   - `bonus_damage_if_shielded` (`Pebblor`: +4 de dano e quebra escudo; `Titanrock`: +6 de dano e quebra escudo).

## 2. Rebalanceamento de Cura e Alternância de Postura (§13 & §15)
1. **Alternância de Postura (`Bubblin` → `Aquarion`)**:
   - `Bubblin` e `Aquarion` iniciam na **Postura Suporte** (`stance: 'support'`) e alternam automaticamente para a **Postura Ofensiva** (`stance: 'offensive'`) ao final de cada conjuração (`toggle_stance`).
   - **Postura Suporte**: Cura moderada (`6` → `8` PV) + Dano ofensivo (`7` → `9`) + Conversão em Água (+ Purificação no Estágio 2).
   - **Postura Ofensiva**: Dano elevado (`11` → `14`) + Conversão de 3 gemas para o elemento do aliado (`convert_to_ally_element`) + `+2` de Escudo.
   - Impede que o mesmo monstro cure em duas conjurações consecutivas.
2. **Cauterização / Anti-Heal (`anti_heal`)**:
   - `Infernox` aplica `anti_heal` por 2 turnos, reduzindo toda cura recebida pelo alvo em **-35%** (`amount = Math.round(amount * 0.65)`).
3. **Recalibração de `Mossling`/`Elderroot` e `Mistfin`/`Oceanveil`**:
   - Em todas as quatro formas, o dano direto da habilidade primária supera a cura/escudo instantâneo (`Mossling`: 6 dano vs 4 cura; `Elderroot`: 9 dano vs 5 cura; `Mistfin`: 6 dano vs 4 escudo; `Oceanveil`: 8 dano vs 5 escudo).
