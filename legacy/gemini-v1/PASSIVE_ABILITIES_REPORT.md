# PASSIVE ABILITIES REPORT (§6, §9 & §12)

## 1. Arquitetura e Isolamento de Habilidades Passivas
Todas as 60 formas do catálogo possuem uma habilidade passiva estruturada (`MonsterDefinition.passive`) com gatilho determinístico, limite de 1 ativação por turno em cascatas (`lastPassiveTriggeredTurn`) e isolamento total por dono do turno:

| Gatilho Passivo (`PassiveTriggerType`) | Condição Elemental (`conditionElement`) | Quantidade de Formas | Exemplos de Famílias |
| :--- | :--- | :---: | :--- |
| `on_match` | Próprio Elemento (`fire`, `electric`, `psychic`) | 8 | `Ignix` → `Infernox`, `Sparkyx` → `Thunderix`, `Mindle` → `Psykron`, `Phantix` → `Spectragon` |
| `on_match` | Cor do Aliado (`ally_element`) | 2 | `Emberpaw` → `Pyroclaw` |
| `on_match` | Cor de Monstro Inimigo (`enemy_element`) | 2 | `Krakenit` → `Abysskraken` |
| `on_match` | Qualquer Cor Diferente da Própria (`non_self_element`) | 2 | `Orbiton` → `Cosmoracle` |
| `on_berry_collect` | `berry` | 8 | `Bubblin` → `Aquarion`, `Terrapod` → `Gaiasaur`, `Sproutle` → `Floravine`, `Zappit` → `Boltrabbit` |
| `on_combo_cascade` | Qualquer cascata >= 2 | 6 | `Droplet` → `Tsunamorph`, `Quakeling` → `Seismorex`, `Electroo` → `Ampstrike`, `Stormagon` |
| `turn_start` | Início do turno do dono | 10 | `Cindrake` → `Ashdragon`, `Mistfin` → `Oceanveil`, `Mossling` → `Elderroot`, `Nimbus` → `Tempestral`, `Vortexia` → `Singularix` |
| `turn_end` | Fim do turno do dono | 6 | `Flarelisk` → `Solarlisk`, `Frostip` → `Glacior`, `Noctul` → `Dreamweaver` |
| `damage_taken` | Ao sofrer dano direto | 14 | `Magmuru` → `Volcanor`, `Shelloo` → `Tidalguard`, `Pebblor` → `Titanrock`, `Thornix` → `Bramblelord`, `Coilit` → `Teslorex`, `Gloomoth` → `Eclipsia` |
| `on_evolve` | Ao evoluir monstro da equipe | 2 | `Blazebun`, `Voltik` |

## 2. Garantias de Segurança e Balanceamento Passivo
1. **Isolamento de Turno**: Combinações do jogador ativo **nunca** disparam passivas `on_match` ou `on_berry_collect` dos monstros do adversário.
2. **Prevenção de Loop Infinito**: Passivas que concedem `+1 Mana` ao próprio monstro ou ao aliado passam pela fila `abilityQueue` com limite de segurança (`MAX_ABILITY_QUEUE_STEPS = 24`) e teto de 1 disparo por cascata de turno.
