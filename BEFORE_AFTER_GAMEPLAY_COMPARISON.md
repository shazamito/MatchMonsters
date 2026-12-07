# BEFORE & AFTER GAMEPLAY COMPARISON (§26)

## Comparativo Direto: Antes vs. Depois do Refinamento Antistalling e Estratégico

| Dimensão do Jogo | Estado Anterior | Estado Atual (Refinado & Auditado) |
| :--- | :--- | :--- |
| **Habilidades Primárias Defensivas** | `Bubblin`, `Aquarion`, `Mistfin`, `Oceanveil`, `Mossling` e `Elderroot` podiam ativar habilidades sem causar dano (`0` de dano), gerando impasses. | **100% das 60 formas** possuem pressão ofensiva positiva na habilidade primária. `Bubblin`/`Aquarion` alternam entre Postura Suporte e Postura Ofensiva (`stance_toggle`). |
| **Governança de Escudos** | Sem teto máximo e sem decaimento entre turnos; escudos funcionavam como vida permanente infinita. | **Teto `maxShieldCap = 24`** + **Decaimento natural de 20%** no início do turno (após Rodada 1) + primitivas `shatter_shield` e `bonus_damage_if_shielded`. |
| **Contramedidas Anti-Cura** | Inexistentes; cura tinha 100% de eficácia durante toda a partida. | Status **`anti_heal` (-35% de cura recebida)** em `Infernox` + **Pressão Antistalling da Arena** (-10%/rodada a partir da Rodada 13 até o piso de 20%). |
| **Telemetria de Combate** | `damageDealt` misturava dano absorvido por escudo com dano em PV; `healingDone` não separava sobrecura. | Separação exata entre `rawDamageDealt`, `shieldDamageDealt`, `effectiveHpDamageDealt`, `effectiveHealingDone`, `overhealDone`, `shieldsDecayed` e **`netOffensivePressure`**. |
| **Reações Entre Cores Diferentes** | Passivas reagiam apenas à própria cor ou a frutas. | Passivas de reação cruzada: **`ally_element`** (`Emberpaw`/`Pyroclaw`), **`enemy_element`** (`Krakenit`/`Abysskraken`), **`non_self_element`** (`Orbiton`/`Cosmoracle`) e conversão **`convert_to_ally_element`**. |
| **Marcadores de Tabuleiro** | Marcadores não tinham dono explícito nem contramedida do adversário. | Metadados `markerOwnerId`, `markerDuration`, `markerValue` + **Contramedida**: combinar marcador inimigo desarma o efeito e concede **`+2 Escudo`**. |
| **Seleção no Modo Clássico e Draft** | Permitia repetir espécies entre jogadores ou repetir elementos no Draft Clássico. | **Exclusividade de espécie (`familyId`)** entre jogadores no Modo Clássico + **4 elementos distintos obrigatórios** no `classic_draft` + resolução imparcial de colisão em `all_pick`. |
| **Desempate por Limite de Rodadas** | Baseado em turnos brutos e PV absoluto, favorecendo o 2º jogador. | Baseado em **24 Rodadas Completas simétricas** comparando a proporção **`hp / maxHp`**, com **Empate Técnico explícito (`isDraw = true`)** em caso de igualdade. |
