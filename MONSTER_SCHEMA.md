# Esquema Estruturado de Monstros (`MONSTER_SCHEMA.md`)

Nenhum monstro exige a criação de componentes React específicos. Todas as criaturas são definidas por configuração JSON compatível com a interface `MonsterDefinition` (`src/core/rules/types.ts`).

## Estrutura de Definição

```json
{
  "id": "ignix",
  "name": "Ignix",
  "element": "fire",
  "species": "Salamandra Brasas",
  "stage": 1,
  "role": "Atacante",
  "description": "Pequena salamandra ígnea cuja cauda incandescente queima o inimigo continuamente.",
  "unlockedByDefault": true,
  "manaCost": 6,
  "maxCharges": 3,
  "ability": {
    "name": "Chama Ardente",
    "description": "Causa 12 de dano direto ao alvo e aplica Queimadura (3 de dano por 2 turnos).",
    "trigger": "mana_full",
    "target": "selected_enemy",
    "effects": [
      { "type": "damage", "amount": 12 },
      { "type": "apply_status", "status": "burn", "duration": 2, "value": 3, "maxStacks": 3 }
    ]
  },
  "evolution": {
    "monsterId": "infernox",
    "berriesRequired": 4,
    "movesRequired": 1
  },
  "balanceVersion": "1.0.0",
  "tags": ["Dano Direto", "Queimadura", "Agressivo"],
  "skins": [
    { "id": "default", "name": "Chama Rubi", "primaryHue": "#EF4444", "accentHue": "#F59E0B" }
  ],
  "silhouetteType": "drake"
}
```

## Primitivas de Efeitos Combináveis (`EffectPrimitiveType`)

- `damage`: Dano direto ao alvo ou a todos os inimigos (`all_enemies`).
- `multi_hit_damage`: Golpes consecutivos (`hits` × `amount`).
- `chain_damage`: Dano ao alvo principal com salto para inimigos secundários.
- `damage_per_charge`: Acumula +1 carga e causa dano escalonado pelas cargas.
- `damage_combo_scaled`: Escala o dano com base nas cascatas realizadas.
- `absorb_energy`: Causa dano e converte parte em cura própria.
- `heal`: Restaura PV do jogador ou equipe aliada.
- `add_shield`: Adiciona pontos de escudo absorvedor.
- `add_mana`, `remove_mana`, `steal_mana`: Manipulação das barras de mana aliadas e adversárias.
- `add_berries`: Gera bagas diretamente no inventário.
- `add_extra_moves`: Concede movimentos imediatos (`immediateMove: true`) ou para o próximo turno (`immediateMove: false`).
- `apply_status` & `cleanse_status`: Aplica ou purifica `burn`, `poison`, `regen`, `thorns`, `damage_reduction`, `curse`, `sleep`, `confusion`, `immunity`.
- `convert_gems`, `destroy_region`, `destroy_row_col`, `collect_element_gems`, `freeze_gems`, `lock_gems`, `create_board_markers`, `swap_board_positions`: Manipulação direta do tabuleiro Match-3.
