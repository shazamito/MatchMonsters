# Esquema de monstros

Tipos em `packages/game-engine/src/types.ts`; validação em `validate.ts` (`validateCatalog`, executada em testes, no `npm run validate:content` e no CI). Catálogo em `packages/game-content/src/catalog.ts`; documentação gerada em [MONSTER_CATALOG.md](MONSTER_CATALOG.md).

## FormDef

| Campo | Tipo | Regra |
|---|---|---|
| `id`, `speciesId`, `familyId` | string | exclusividade de seleção usa a **família** |
| `name`, `flavor` | string | nome único; texto curto original |
| `element` | `fire \| water \| earth \| electric \| psychic` | 6 espécies por elemento [R] |
| `stage` | 1 \| 2 | só estágio 1 é selecionável; estágio 1 sempre tem `evolvesTo` |
| `roles` | `Role[]` | atacante, pesado, rápido, suporte, curandeiro, defensor, controlador, manipulador, acumulador, economia, combador, marcador, inibidor, risco |
| `art` | `ArtSpec` | arte procedural SVG (corpo, cores, traços, olhos) |
| `primary` | `{ name, manaCost, effects: DamageEffect[] }` | **somente dano** [R]; custo inteiro > 0 |
| `abilities` | `TriggeredDef[]` | secundárias/passivas; a evolução preserva as chaves (mesma família de habilidade e estado de recarga) |

## TriggeredDef

`{ key, name, kind: 'secondary' | 'passive', trigger, cooldown ≥ 1, effects }`

Gatilhos: `primary` (após a primária) · `turn_start` · `match { element | 'self', minLine }` (combinação natural) · `cascade { minDepth }` · `damaged { minAmount }`.

## Efeitos

| `k` | Parâmetros | Observação |
|---|---|---|
| `damage` | `amount`, `randomRange?`, `hits?`, `target`, `perCharge?`, `bonusIfTarget?`, `perMarker?` | golpes múltiplos encadeiam entre inimigos vivos em FFA/2x2 |
| `heal` | `amount` | sujeito a Corta-cura e pressão |
| `shield` | `amount`, `turns` | novos escudos sujeitos à pressão |
| `status` | `status`, `target`, `magnitude`, `turns`, `charges?` | ver STATUS em [GAME_RULES.md](GAME_RULES.md#5-status-status_cooldown_cc) |
| `mana` | `amount`, `to: self_monster \| ally_monster` | |
| `drain_mana` | `amount` | |
| `fruits` / `steal_fruits` | `amount` | limite de 8 |
| `charges` | `amount`, `max` | consumidas por `perCharge` |
| `extra_action` | `amount: 1` | limitada à capacidade |
| `convert` | `count`, `to`, `from` | marca peças tocadas (combinações resultantes são “por habilidade”) |
| `collect` | `region {w,h}` (≤ 12 células) ou `best_line` | credita ao conjurador sem bônus |
| `destroy_region` | `w`, `h` (≤ 12), `select`, `dmgPerSelfTile` | sem crédito |
| `freeze` | `count`, `turns` | peça não trocável |
| `plant` | `marker: spore`, `count`, `turns` | marcadores do dono |
| `purify_target_buffs` | `count` | |
| `retaliate` | `amount` | dano ao atacante |
| `chance` | `p ∈ (0,1]`, `then` | sorteio no RNG de combate, registrado em `RNG_ROLL` |

## Validações obrigatórias (`validateCatalog`)

Efeito conhecido e parâmetros inteiros positivos; primária só com dano; recarga ≥ 1; chaves de habilidade únicas; evolução existente, de estágio 2, mesma família, apontando de volta e preservando as chaves; arte definida; nomes únicos; `baseFormIds` só com estágio 1. `validate-content.ts` acrescenta: 30 espécies, 6 por elemento, textos sem lacunas e avisos [H] (faixas de dano, dano/mana, índice evolutivo, outliers de orçamento).
