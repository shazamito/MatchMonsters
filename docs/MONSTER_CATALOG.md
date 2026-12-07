# MONSTER_CATALOG — Catálogo Completo (60 Formas)

> ## ⚠️ TABELA GERADA AUTOMATICAMENTE
>
> **Nenhum valor desta tabela foi digitado à mão.** As linhas são produzidas por
> `scripts/generate-monster-catalog.ts`, que importa as definições reais do motor:
>
> ```bash
> npx tsx scripts/generate-monster-catalog.ts
> ```
>
> A geração usa `getMonsterAbilityUnits` (deriva primária/secundária/passiva de
> `ability.effects` e `passive.effects`), `describeEffect` e os campos
> `cooldownTurns`, `effectDurationTurns`, `category`, `powerScore` e
> `theoreticalUptime` de `AbilityUnitDefinition` — as mesmas estruturas que o
> motor consulta em partida.
>
> Se qualquer definição mudar, **regenere a tabela**. Valores divergentes do
> motor são considerados bug de documentação.

## Legenda

| Campo | Significado |
|---|---|
| `Mana` | custo da habilidade primária (a recarga da primária é a mana) |
| `Primária` | payload ofensivo resolvido SEMPRE que a mana completa |
| `Secundária` | payload complementar com ciclo de vida |
| `Dur.` | duração do efeito persistente em turnos próprios (0 = instantâneo) |
| `CD` | cooldown integral em turnos próprios completos, iniciado após o efeito |
| `Uptime` | uptime máximo teórico = Dur / (Dur + CD) |
| `Grupo` | grupo compartilhado de cooldown (§18) |
| `Passiva` | gatilho e efeito da passiva, com seu cooldown |

Total de formas: **60**.

| Monstro | El. | Papel | Est. | Mana | Primária | Secundária | Dur. | CD | Uptime | Grupo | Passiva (CD) |
|---|---|---|---:|---:|---|---|---:|---:|---:|---|---|
| **Fungaloo** (`fungaloo`) | earth | Atacante | 1 | 5 | Causa 6 de dano | Aplica Veneno (3 por 2 turno(s)) | 2 | 3 | 40% | — | turn_end: Aplica Veneno (1 por 2 turno(s)) (CD 3t) |
| **Mossling** (`mossling`) | earth | Suporte | 1 | 5 | Causa 6 de dano | Restaura 4 PV; Aplica Regeneração (2 por 2 turno(s)) | 2 | 3 | 40% | sustain_regen | turn_start: Restaura 1 PV (CD 2t) |
| **Mudmunch** (`mudmunch`) | earth | Manipulador | 1 | 6 | Causa 9 de dano | Converte 4 gemas | 0 | 1 | n/a (instantâneo) | board_control | on_combo_cascade: Restaura 2 PV (CD 2t) |
| **Pebblor** (`pebblor`) | earth | Tanque | 1 | 6 | Causa 5 de dano; +3 de dano se o alvo tiver Escudo | Concede 8 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_match: Concede 1 de Escudo (CD 2t) |
| **Sproutle** (`sproutle`) | earth | Suporte | 1 | 5 | Causa 7 de dano | Gera +2 Fruta(s); Converte 2 gemas | 0 | 2 | n/a (instantâneo) | resource_burst | turn_end: Restaura 1 PV (CD 2t) |
| **Thornip** (`thornip`) | earth | Tanque | 1 | 5 | Causa 6 de dano | Aplica Espinhos (3 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | damage_taken: Causa 1 de dano (CD 1t) |
| **Arborion** (`arborion`) | earth | Suporte | 2 | 5 | Causa 9 de dano | Gera +3 Fruta(s); Converte 2 gemas | 0 | 2 | n/a (instantâneo) | resource_burst | turn_end: Restaura 2 PV (CD 2t) |
| **Briarhorn** (`briarhorn`) | earth | Tanque | 2 | 5 | Causa 8 de dano | Concede 2 de Escudo; Aplica Espinhos (4 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | damage_taken: Causa 1 de dano (CD 1t) |
| **Elderroot** (`elderroot`) | earth | Suporte | 2 | 5 | Causa 9 de dano | Restaura 5 PV; Aplica Regeneração (2 por 2 turno(s)); Gera +1 Fruta(s) | 2 | 3 | 40% | sustain_regen | turn_start: Restaura 1 PV (CD 2t) |
| **Mycorrex** (`mycorrex`) | earth | Atacante | 2 | 5 | Causa 8 de dano | Aplica Veneno (4 por 2 turno(s)); Remove 1 de Mana | 2 | 3 | 40% | — | turn_end: Aplica Veneno (1 por 2 turno(s)) (CD 3t) |
| **Terragolem** (`terragolem`) | earth | Manipulador | 2 | 6 | Causa 11 de dano | Converte 5 gemas; Concede 3 de Escudo | 0 | 3 | n/a (instantâneo) | heavy_mitigation | on_combo_cascade: Restaura 3 PV (CD 2t) |
| **Titanrock** (`titanrock`) | earth | Tanque | 2 | 6 | Causa 7 de dano; +4 de dano se o alvo tiver Escudo | Concede 11 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_match: Concede 2 de Escudo (CD 2t) |
| **Coilit** (`coilit`) | electric | Tanque | 1 | 6 | Causa 7 + 2 por carga | Aplica Espinhos (2 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | damage_taken: Acumula +1 carga(s) (CD 2t) |
| **Electroo** (`electroo`) | electric | Atacante | 1 | 6 | Causa 10 + 3 por combinação | integrada à primária (override) | — | — | — | — | on_combo_cascade: Concede +1 de Mana (CD 2t) |
| **Nimbus** (`nimbus`) | electric | Atacante | 1 | 5 | Causa 5 de dano × 2 golpes | Cria 2 marcador(es) | 1 | 2 | 33% | board_control | turn_start: Concede +1 de Mana (CD 2t) |
| **Sparkyx** (`sparkyx`) | electric | Atacante | 1 | 6 | Causa 12 de dano (repique em área) | Cria 2 marcador(es) | 1 | 2 | 33% | board_control | on_match: Causa 1 de dano (CD 1t) |
| **Voltik** (`voltik`) | electric | Velocista | 1 | 7 | Causa 10 de dano | Concede +1 jogada(s) | 0 | 3 | n/a (instantâneo) | extra_actions | on_evolve: Aumenta a capacidade de jogadas em +1 (CD 3t) |
| **Zappit** (`zappit`) | electric | Manipulador | 1 | 6 | Causa 10 de dano | Coleta 4 gemas | 0 | 1 | n/a (instantâneo) | board_control | on_berry_collect: Concede +1 de Mana (CD 2t) |
| **Ampstrike** (`ampstrike`) | electric | Atacante | 2 | 6 | Causa 12 + 4 por combinação | Converte 2 gemas | 0 | 1 | n/a (instantâneo) | board_control | on_combo_cascade: Concede +1 de Mana (CD 2t) |
| **Boltrabbit** (`boltrabbit`) | electric | Manipulador | 2 | 5 | Causa 11 de dano | Coleta 5 gemas | 0 | 1 | n/a (instantâneo) | board_control | on_berry_collect: Concede +1 de Mana; Concede 1 de Escudo (CD 2t) |
| **Stormagon** (`stormagon`) | electric | Velocista | 2 | 7 | Causa 11 de dano | Concede +1 jogada(s); Agenda +1 jogada(s) para o próximo turno | 0 | 4 | n/a (instantâneo) | extra_actions | on_combo_cascade: Concede +1 de Mana (CD 2t) |
| **Tempestral** (`tempestral`) | electric | Atacante | 2 | 5 | Causa 4 de dano × 3 golpes | Cria 3 marcador(es) | 1 | 2 | 33% | board_control | turn_start: Concede +1 de Mana; Concede 1 de Escudo (CD 2t) |
| **Teslorex** (`teslorex`) | electric | Tanque | 2 | 6 | Causa 7 + 2 por carga; Detona marcadores por 0 de dano cada | Concede 2 de Escudo; Aplica Espinhos (3 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | damage_taken: Acumula +1 carga(s); Concede 1 de Escudo (CD 2t) |
| **Thunderix** (`thunderix`) | electric | Atacante | 2 | 6 | Causa 15 de dano (repique em área) | Cria 3 marcador(es) | 1 | 2 | 33% | board_control | on_match: Causa 2 de dano (CD 1t) |
| **Blazebun** (`blazebun`) | fire | Suporte | 1 | 5 | Causa 7 de dano | Concede +3 de Mana | 0 | 2 | n/a (instantâneo) | resource_burst | on_evolve: Concede 2 de Escudo (CD 2t) |
| **Cindrake** (`cindrake`) | fire | Atacante | 1 | 6 | Causa 9 + 3 por carga | integrada à primária (override) | — | — | — | — | turn_start: Acumula +1 carga(s) (CD 2t) |
| **Emberpaw** (`emberpaw`) | fire | Velocista | 1 | 5 | Causa 3 de dano × 3 golpes | Gera +1 Fruta(s) | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede +1 de Mana (CD 2t) |
| **Flarelisk** (`flarelisk`) | fire | Manipulador | 1 | 6 | Causa 9 de dano | Converte 4 gemas | 0 | 1 | n/a (instantâneo) | board_control | turn_end: Concede +1 de Mana (CD 2t) |
| **Ignix** (`ignix`) | fire | Atacante | 1 | 6 | Causa 10 de dano | Aplica Queimadura (3 por 2 turno(s)) | 2 | 3 | 40% | — | on_combo_cascade: Acumula +1 carga(s) (CD 2t) |
| **Magmuru** (`magmuru`) | fire | Manipulador | 1 | 7 | Estilhaça até 3 de Escudo; Causa 10 de dano | Destrói uma região 3×3; Concede 2 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | damage_taken: Concede 2 de Escudo (CD 2t) |
| **Ashdragon** (`ashdragon`) | fire | Atacante | 2 | 6 | Causa 11 + 4 por carga | Remove 1 de Mana | 0 | 2 | n/a (instantâneo) | resource_burst | turn_start: Acumula +1 carga(s) (CD 2t) |
| **Inferabbit** (`inferabbit`) | fire | Suporte | 2 | 5 | Causa 9 de dano | Concede +4 de Mana; Gera +1 Fruta(s) | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede 1 de Escudo (CD 2t) |
| **Infernox** (`infernox`) | fire | Atacante | 2 | 6 | Causa 11 de dano | Aplica Queimadura (4 por 2 turno(s)); Aplica Corta-Cura (35 por 2 turno(s)) | 2 | 3 | 40% | — | on_combo_cascade: Acumula +1 carga(s); Concede +1 de Mana (CD 2t) |
| **Pyroclaw** (`pyroclaw`) | fire | Velocista | 2 | 5 | Causa 4 de dano × 3 golpes | Gera +2 Fruta(s) | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede +1 de Mana; Acumula +1 carga(s) (CD 2t) |
| **Solarlisk** (`solarlisk`) | fire | Manipulador | 2 | 6 | Causa 11 de dano | Converte 5 gemas; Aplica Queimadura (2 por 2 turno(s)) | 2 | 3 | 40% | — | turn_end: Concede +1 de Mana (CD 2t) |
| **Volcanor** (`volcanor`) | fire | Manipulador | 2 | 7 | Estilhaça até 4 de Escudo; Causa 12 de dano | Destrói uma região 4×4; Concede 2 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | damage_taken: Concede 3 de Escudo (CD 2t) |
| **Dreamlet** (`dreamlet`) | psychic | Controle | 1 | 7 | Causa 10 de dano | Aplica Sono (1 por 1 turno(s)) | 1 | 4 | 20% | cc_action_reduction | turn_start: Restaura 1 PV; Concede 1 de Escudo (CD 2t) |
| **Illusip** (`illusip`) | psychic | Controle | 1 | 5 | Causa 7 de dano | Aplica Confusão (2 por 2 turno(s)); Sela 3 gema(s) por 1 turno(s) | 2 | 4 | 33% | board_control | damage_taken: Concede 2 de Escudo (CD 2t) |
| **Mindle** (`mindle`) | psychic | Controle | 1 | 6 | Causa 9 de dano | Drena até 2 de Mana | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede +1 de Mana (CD 2t) |
| **Orbiton** (`orbiton`) | psychic | Manipulador | 1 | 6 | Causa 9 de dano | Permuta 4 peça(s); Converte 3 gemas | 0 | 1 | n/a (instantâneo) | board_control | on_match: Gera +1 Fruta(s) (CD 2t) |
| **Phantix** (`phantix`) | psychic | Controle | 1 | 5 | Causa 6 de dano; +0 de dano por status negativo (máx. 3) | Aplica Maldição (2 por 2 turno(s)) | 2 | 3 | 40% | — | turn_end: Causa 1 de dano (CD 1t) |
| **Voidling** (`voidling`) | psychic | Atacante | 1 | 6 | Drena 8 de dano e cura 4 | Concede 3 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_match: Restaura 1 PV (CD 2t) |
| **Astravoid** (`astravoid`) | psychic | Atacante | 2 | 6 | Drena 10 de dano e cura 5 | Concede 4 de Escudo; Drena até 1 de Mana | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_match: Restaura 1 PV; Concede 1 de Escudo (CD 2t) |
| **Cerebron** (`cerebron`) | psychic | Controle | 2 | 6 | Causa 11 de dano | Drena até 3 de Mana | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede +1 de Mana; Concede 1 de Escudo (CD 2t) |
| **Cosmoracle** (`cosmoracle`) | psychic | Manipulador | 2 | 6 | Causa 11 de dano | Permuta 5 peça(s); Converte 3 gemas; Concede 1 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_match: Gera +1 Fruta(s); Concede +1 de Mana (CD 2t) |
| **Hypnox** (`hypnox`) | psychic | Controle | 2 | 6 | Causa 11 de dano | Aplica Sono (1 por 1 turno(s)); Remove 2 de Mana | 1 | 4 | 20% | cc_action_reduction | turn_start: Restaura 1 PV; Concede 1 de Escudo (CD 2t) |
| **Miragion** (`miragion`) | psychic | Controle | 2 | 5 | Causa 9 de dano | Aplica Confusão (3 por 2 turno(s)); Sela 4 gema(s) por 1 turno(s); Concede 3 de Escudo | 2 | 3 | 40% | heavy_mitigation | damage_taken: Concede 3 de Escudo (CD 2t) |
| **Spectragon** (`spectragon`) | psychic | Controle | 2 | 5 | Causa 8 de dano; +0 de dano por status negativo (máx. 3) | Aplica Maldição (3 por 2 turno(s)); Sela 2 gema(s) por 1 turno(s) | 2 | 3 | 40% | — | turn_end: Causa 1 de dano; Concede 1 de Escudo (CD 2t) |
| **Bubblin** (`bubblin`) | water | Suporte | 1 | 6 | Causa 7 de dano; Causa 11 de dano; Alterna a postura | Restaura 6 PV; Converte 3 gemas; Converte 3 gemas para o elemento aliado; Concede 2 de Escudo | 0 | 2 | n/a (instantâneo) | heavy_mitigation | on_berry_collect: Restaura 2 PV (CD 2t) |
| **Droplet** (`droplet`) | water | Manipulador | 1 | 6 | Causa 10 de dano | Coleta uma região 2×2; Gera +1 Fruta(s) | 0 | 2 | n/a (instantâneo) | resource_burst | on_combo_cascade: Concede +1 de Mana (CD 2t) |
| **Frostip** (`frostip`) | water | Controle | 1 | 6 | Causa 11 de dano | Congela 4 gema(s) por 1 turno(s) | 1 | 2 | 33% | board_control | turn_end: Causa 1 de dano (CD 1t) |
| **Krakenit** (`krakenit`) | water | Controle | 1 | 6 | Causa 10 de dano | Remove 3 de Mana | 0 | 2 | n/a (instantâneo) | resource_burst | on_match: Concede +1 de Mana (CD 2t) |
| **Mistfin** (`mistfin`) | water | Tanque | 1 | 5 | Causa 6 de dano | Concede 4 de Escudo; Aplica Redução de Dano (20 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | turn_start: Concede 1 de Escudo (CD 2t) |
| **Shelloo** (`shelloo`) | water | Tanque | 1 | 6 | Causa 5 de dano | Concede 7 de Escudo; Aplica Espinhos (2 por 2 turno(s)) | 2 | 2 | 40% | heavy_mitigation | damage_taken: Concede 1 de Escudo (CD 2t) |
| **Abysskraken** (`abysskraken`) | water | Controle | 2 | 6 | Causa 13 de dano | Remove 4 de Mana; Congela 2 gema(s) por 1 turno(s) | 1 | 2 | 33% | resource_burst | on_match: Concede +1 de Mana; Concede 1 de Escudo (CD 2t) |
| **Aquarion** (`aquarion`) | water | Suporte | 2 | 6 | Causa 9 de dano; Causa 14 de dano; Alterna a postura | Restaura 8 PV; Purifica status negativos; Converte 3 gemas; Converte 3 gemas para o elemento aliado; Concede 2 de Escudo | 0 | 3 | n/a (instantâneo) | heavy_mitigation | on_berry_collect: Restaura 3 PV (CD 2t) |
| **Glacior** (`glacior`) | water | Controle | 2 | 6 | Causa 13 de dano | Congela 4 gema(s) por 2 turno(s) | 2 | 4 | 33% | board_control | turn_end: Causa 1 de dano (CD 1t) |
| **Oceanveil** (`oceanveil`) | water | Tanque | 2 | 5 | Causa 8 de dano | Concede 5 de Escudo; Aplica Redução de Dano (25 por 2 turno(s)) | 2 | 3 | 40% | heavy_mitigation | turn_start: Concede 1 de Escudo; Restaura 1 PV (CD 2t) |
| **Tidalguard** (`tidalguard`) | water | Tanque | 2 | 6 | Causa 6 de dano | Concede 9 de Escudo; Aplica Espinhos (3 por 2 turno(s)) | 2 | 2 | 40% | heavy_mitigation | damage_taken: Concede 2 de Escudo (CD 2t) |
| **Tsunamorph** (`tsunamorph`) | water | Manipulador | 2 | 6 | Causa 13 de dano | Coleta uma região 3×2; Gera +1 Fruta(s) | 0 | 2 | n/a (instantâneo) | resource_burst | on_combo_cascade: Concede +1 de Mana; Acumula +1 carga(s) (CD 2t) |

## Cobertura do sistema universal de cooldown

- Unidades não primárias: **118**
- Com cooldown explícito ≥ 1 turno: **118**
- Maior uptime teórico: **40.0%**
- Maior recarga: **4 turnos próprios**

