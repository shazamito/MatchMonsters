# MONSTER_SCHEMA — Esquema de `MonsterDefinition` e Derivação de Habilidades

> Fonte canônica dos tipos: [`src/core/rules/types.ts`](../src/core/rules/types.ts).
> Derivação de habilidades: [`src/core/abilities/abilityRegistry.ts`](../src/core/abilities/abilityRegistry.ts).
> Este documento descreve o esquema **como ele está hoje** (motor `3.0.0-cooldown`).

---

## 1. Visão geral

Nenhum monstro exige componente React, código de combate ou cooldown escrito à
mão. Toda criatura é **dado**: uma `MonsterDefinition` no catálogo. O motor
deriva, em tempo de execução:

```
MonsterDefinition
   ├─ ability.effects[]  ──► unidade PRIMÁRIA  (payload ofensivo; sem cooldown)
   │                     └─► unidade SECUNDÁRIA (restante; com cooldown pós-efeito)
   └─ passive.effects[]  ──► unidade PASSIVA   (gatilho próprio; com cooldown)
```

A separação primária/secundária é feita por **tipo de primitiva**, não por
posição no array (`PRIMARY_EFFECT_TYPES` em `uptimeMath.ts`).

---

## 2. `MonsterDefinition` — campos

| Campo | Tipo | Obrigatório | Observações |
| :--- | :--- | :---: | :--- |
| `id` | `string` | ✅ | Único e estável. É chave do catálogo, de overrides e de `unitId` (`${id}#secondary`) |
| `name` | `string` | ✅ | Nome exibido |
| `element` | `ElementType` | ✅ | `fire` · `water` · `earth` · `electric` · `psychic` |
| `species` | `string` | ✅ | Nome da espécie (compartilhado entre base e evolução) |
| `familyId` | `string?` | — | **Nenhum monstro do catálogo usa.** Quando ausente, `getMonsterFamilyId` resolve: `stage 1 → id`, `stage 2 → evolvesFrom` |
| `stage` | `1 \| 2 \| 3` | ✅ | Catálogo atual usa 1 e 2 |
| `evolvesFrom` | `string?` | — | Obrigatório em `stage 2` na prática (usado para família) |
| `role` | `StrategicRole` | ✅ | `Atacante` · `Controle` · `Suporte` · `Tanque` · `Manipulador` · `Velocista` |
| `archetype` | `string?` | — | Não usado pelo motor atual |
| `specialMechanic` | `SpecialMechanicType?` | — | `stance_toggle` altera o texto do log de conjuração; `marker_detonation`, `berry_sacrifice`, `status_punisher`, `shield_retaliation`, `cross_color_reactor` são rótulos |
| `description` | `string` | ✅ | Texto narrativo (Monstropédia) |
| `unlockedByDefault` | `boolean` | ✅ | Catálogo atual: todos `true` (zero pay-to-win) |
| `manaCost` | `number` | ✅ | **Alavanca de frequência da primária.** Entre 5 e 7 no catálogo atual |
| `maxCharges` | `number` | ✅ | Teto de cargas (`add_charge`, `damage_per_charge`) |
| `ability` | `MonsterAbilityDef` | ✅ | Ver §3 |
| `passive` | `MonsterPassiveDef?` | — | Todas as 60 formas atuais têm passiva |
| `evolution` | `MonsterEvolutionRules?` | — | Obrigatório em `stage 1` na prática |
| `balanceVersion` | `string` | ✅ | Versão de balanceamento da forma (hoje `2.0.0`) |
| `tags` | `string[]` | ✅ | Metadados de UI |
| `skins` | `{id,name,primaryHue,accentHue}[]` | ✅ | Mínimo 1 (`default`) |
| `silhouetteType` | união de 13 valores | ✅ | `drake`, `golem`, `beast`, `serpent`, `rabbit`, `aquatic`, `kraken`, `shell`, `flora`, `fungi`, `avian`, `astral`, `phantom` |

---

## 3. Estruturas aninhadas

### 3.1 `MonsterAbilityDef`

| Campo | Tipo | Obrigatório | Observações |
| :--- | :--- | :---: | :--- |
| `name` | `string` | ✅ | |
| `description` | `string` | ✅ | Texto narrativo completo |
| `primaryDescription` | `string?` | — | **Recomendado** — o teste 12 exige em todas as 60 formas |
| `secondaryDescription` | `string?` | — | **Recomendado** — idem |
| `trigger` | `EffectTrigger` | ✅ | Primária usa `mana_full` |
| `target` | `EffectTarget` | ✅ | |
| `effects` | `AbilityEffectDef[]` | ✅ | Payload completo **antes** da separação |
| `animationType` | `'projectile' \| 'aoe_wave' \| 'heal_aura' \| 'shield_barrier' \| 'mana_drain' \| 'board_manip'` | — | Usado pela UI |
| `soundCue` | `'fire' \| 'water' \| 'earth' \| 'electric' \| 'psychic' \| 'support'` | — | |

### 3.2 `MonsterPassiveDef`

| Campo | Tipo | Obrigatório | Observações |
| :--- | :--- | :---: | :--- |
| `name` | `string` | ✅ | |
| `description` | `string` | ✅ | Vai para o log `passive_triggered` |
| `trigger` | `EffectTrigger` | ✅ | `turn_start`, `turn_end`, `on_match`, `on_berry_collect`, `on_combo_cascade`, `damage_taken`, `on_evolve`, `on_boost`, … |
| `conditionElement` | `PassiveConditionElement?` | — | `ally_element`, `enemy_element`, `non_self_element` ou uma `GemCategory` |
| `effects` | `AbilityEffectDef[]` | ✅ | |

Gatilhos **executados** pelo motor hoje: `turn_start`, `turn_end`,
`on_combo_cascade`, `on_berry_collect`, `damage_taken`, `on_evolve`, `on_boost`
(ver `triggerPassiveEffects` e os pontos de chamada em `battleEngine`).
`match_start`, `heal_received`, `on_elimination`, `status_expired`,
`board_changed` existem no tipo mas **não** têm ponto de chamada — ver
KNOWN_ISSUES.md.

### 3.3 `MonsterEvolutionRules`

| Campo | Tipo | Observações |
| :--- | :--- | :--- |
| `monsterId` | `string` | id da forma evoluída (`stage 2`) |
| `berriesRequired` | `number` | Custo base é lido de `rules.evolutionBerriesCost` (4), **não** deste campo; ajustes vêm de estágio/anomalia |
| `movesRequired` | `number` | Idem (via `rules.evolutionMovesCost`, 1) |
| `evolutionBonusSummary` | `string?` | Texto exibido na Monstropédia — **deve** refletir os números reais (ver §8) |

### 3.4 `AbilityEffectDef`

Todos os campos são opcionais exceto `type`. O significado depende da primitiva:

| Campo | Uso |
| :--- | :--- |
| `type` | `EffectPrimitiveType` (37 valores) |
| `target` | `EffectTarget` — sobrepõe `ability.target` |
| `amount` | Quantidade principal (dano, gemas, frutas, jogadas…) |
| `hits` | Golpes de `multi_hit_damage` |
| `element`, `fromElement`, `toElement` | Conversões e coleta |
| `status` | `StatusType` para `apply_status` |
| `duration`, `durationUnit` | Duração do efeito e unidade (`owner_turns`, `opponent_turns`, `valid_moves`, `attacks_received`, `permanent`) |
| `value` | Intensidade (dano/turno, %, cargas) |
| `maxStacks`, `stackPolicy`, `dispellable` | Acumulação |
| `immediateMove` | `add_extra_moves`: `false` agenda para o próximo turno |
| `regionSize` | `destroy_region` |
| `collectOnDestroy` | `destroy_region` / `destroy_row_col` geram mana? |
| `markerType` | `create_board_markers` (`bomb`, `trap`, `charged`, …) |
| `stanceOnly` | `'offensive' \| 'support'` — efeito só vale na postura indicada |

---

## 4. Como a primária e a secundária são derivadas

### 4.1 Conjunto de tipos primários

`PRIMARY_EFFECT_TYPES` (`uptimeMath.ts`):

```
damage · multi_hit_damage · chain_damage · damage_per_charge ·
damage_combo_scaled · bonus_damage_if_shielded · shatter_shield ·
bonus_damage_per_status · consume_markers_for_damage ·
sacrifice_berries_for_damage · absorb_energy · toggle_stance · add_charge
```

**Tudo o mais** — status, escudos, curas, recursos (mana/fruta), manipulação de
tabuleiro, jogadas extras, `cleanse_status`, `transfer_mana`, `consume_berries`,
`convert_*` — vai para a **secundária**.

### 4.2 Algoritmo

```ts
// abilityRegistry.applyOverride + getMonsterAbilityUnits
primários   = effects.filter(e => PRIMARY_EFFECT_TYPES.has(e.type))
secundários = effects.filter(e => !PRIMARY_EFFECT_TYPES.has(e.type))

# overrides opcionais:
forcePrimaryStatuses[]      → move apply_status desses status para a primária
forceSecondaryEffectTypes[] → move essas primitivas para a secundária
omitSecondary               → primária = todos os efeitos; secundária = inexistente
```

- **Primária** (`buildPrimaryUnit`): categoria fixa `offense`, `cooldownTurns = 0`,
  `effectDurationTurns = 0`, `maxActivationsPerAction/Turn = 99`,
  `theoreticalUptime = 0`. **Sempre resolve** quando a mana enche (nunca é
  bloqueada por secundária em recarga).
- **Secundária** (`buildUnit`, `kindKey='secondary'`): só existe se
  `secundários.length > 0`. Resolve **apenas** se estiver disponível; se não
  estiver, é registrada em log como `ability_blocked` e a primária segue normal.
- **Passiva** (`buildUnit`, `kindKey='passive'`): só executa se estiver
  disponível **e** o gatilho ocorrer. Ativação sem nenhum efeito aplicável é
  revertida (`rollbackNoOpActivation`) e não cobra cooldown.

### 4.3 Campos derivados de cada unidade

| Campo | Como é calculado |
| :--- | :--- |
| `unitId` | `${def.id}#${kind}` |
| `abilityId` | `${familyId}#${kind}` — preservado entre evoluções |
| `familyId` | `getMonsterFamilyId(def)` |
| `category` | `classifyUnitCategory(effects)` — categoria **mais restritiva** entre os efeitos |
| `powerScore` | `estimateTotalPower(effects)` (ver POWER_BUDGET.md) |
| `effectDurationTurns` | `clamp(computeEffectDurationTurns(effects), 0, 4)` (override pode substituir) |
| `effectDurationUnit` | unidade do primeiro `apply_status` com `durationUnit`; senão `owner_turns` |
| `cooldownTurns` | `resolveCooldownTurns({category, effectDurationTurns, powerScore})` (override pode substituir) |
| `cooldownStartsOn` | `'effect_end'` se `duração > 0`; senão `'resolution_complete'` |
| `sharedCooldownGroup` | `derivedSharedGroup(category)` (override pode substituir ou desligar com `'none'`) |
| `stackingPolicy` | `'no_stack'` por padrão |
| `maxActivationsPerAction` / `PerTurn` | `1` / `1` por padrão |
| `maxEffectDuration` | `clamp(duração, 1, 4)` |
| `appliedStatusTypes` | união de `status` dos `apply_status` |
| `theoreticalUptime` | `duração / (duração + cooldown)` se persistente; senão `0` |
| `minTurnsBetweenActivations` | `cooldown + duração` |

> O `cooldownTurns` acima é o valor **de definição**. Em runtime, `beginActivation`
> grava em `AbilityRuntimeState.cooldownTurns` a recarga **efetiva**:
> `clamp(round(definição × secondaryCooldownMultiplier|passiveCooldownMultiplier), 0, 10)`.
> `closeEffect` e a UI usam o valor efetivo.

Cache: `WeakMap` por **identidade do objeto** de definição (o editor
administrativo pode substituir a definição em runtime) + cache por id com
`invalidateAbilityRegistryCache()`.

---

## 5. Adicionar um novo monstro — passo a passo

1. **Escolha o par** (base + evolução) e a espécie. O `id` da evolução vai em
   `evolution.monsterId`.
2. **Defina o payload primário.** Precisa de pelo menos **uma** primitiva
   ofensiva de `PRIMARY_EFFECT_TYPES` (§4.1). Sem isso a unidade primária não
   causa dano e a forma quebra a fantasia de "habilidade que sempre resolve".
3. **Defina o payload secundário.** É o que sobra. Prefira **1–2 efeitos**:
   você não escolhe o cooldown, ele é derivado (a §6 mostra o efeito de cada
   acréscimo).
4. **Defina a passiva.** Precisa ser **distinguível** do payload da habilidade:
   - gatilho diferente de `mana_full`;
   - efeito que não seja redundante com o da secundária;
   - `trigger` dentre os que o motor executa (§3.2).
5. **Escreva as descrições** (`description`, `primaryDescription`,
   `secondaryDescription`, `passive.description`, `evolutionBonusSummary`)
   **com os mesmos números** dos efeitos. Descrição divergente é bug (§8).
6. **Registre** no array `INITIAL_MONSTER_CATALOG`
   ([`catalog.ts`](../src/content/monsters/catalog.ts)). Em runtime, o editor usa
   `registerOrUpdateMonster(def)` / `resetCustomMonsters()`.
7. **Verifique a derivação**:

   ```ts
   import { getMonsterAbilityUnits } from './src/core/abilities/abilityRegistry';
   console.log(getMonsterAbilityUnits('seu_id'));
   ```

   Confira `category`, `powerScore`, `cooldownTurns`, `effectDurationTurns`,
   `sharedCooldownGroup`.
8. **Rode a auditoria matemática** (`evaluateMonsterMathBalance`,
   `evaluateEvolutionPairMath`) e a suíte (`npm test` — ver TESTING.md).
9. **Se precisar de exceção**, crie uma entrada em `abilityTuningOverrides.ts`
   com `rationale` (§7) e documente em POWER_BUDGET.md §8.
10. **Regenere** [MONSTER_CATALOG.md](MONSTER_CATALOG.md).

---

## 6. Regras de validação (o que é exigido hoje)

### 6.1 Regras garantidas por teste

Em `engine.test.ts`:

| Regra | Teste |
| :--- | :--- |
| Exatamente 60 formas: 30 `stage 1` + 30 `stage 2` | 1 |
| Toda `stage 1` tem `evolution.monsterId` apontando para uma `stage 2` existente | 1 |
| Toda forma tem `primaryDescription` | 12 |
| Toda forma tem `secondaryDescription` (inclusive `cindrake`/`electroo`) | 12 |
| Toda forma tem `passive` com `name` e `description` | 12 |
| Toda `stage 1` tem `evolutionBonusSummary` | 12 |
| Curva ±18%, IE `[1,18; 1,48]`, burst ≤ 28% para as 60 formas | 21 |
| Toda primária é ofensiva o suficiente para o teste antistalling | 22 |

Em `cooldown.test.ts` (derivação e invariantes):

| Regra | Teste |
| :--- | :--- |
| Toda forma tem ≥ 1 primitiva ofensiva na primária e `cooldownTurns = 0` | C9 |
| Toda secundária/passiva tem `cooldownTurns ≥ 1`, `theoreticalUptime ≤ 0,6`, `effectDurationTurns ≤ maxEffectDuration` e `maxActivationsPerAction = 1` | C9 |
| `cooldownStartsOn = 'effect_end'` sempre que há duração > 0 | C9 |
| `abilityId` de família preservado entre base e evolução | C10 |
| Exatamente 2 formas sem secundária (`cindrake`, `electroo`) | C16 |

### 6.2 Regras **não** automatizadas

> C9 cobre **invariantes estruturais** (existe payload ofensivo, cooldown ≥ 1,
> uptime ≤ 0,6). Ele **não** valida conteúdo: números, descrições, faixa de
> cooldown por categoria ou coerência de `amount`/`value`.
- **Não existe schema validator** para `MonsterDefinition`. `registerOrUpdateMonster`
  aceita qualquer objeto (`catalog.ts`), e `zod` está instalado mas **não é
  usado** em lugar nenhum. Um monstro malformado só falha quando alguém tenta
  jogar com ele.
- **Não há validação de `amount` vs `value`** por primitiva — é exatamente a
  origem das divergências de `phantix`/`spectragon`/`teslorex` (§8).
- **Não há validação de cooldown** por faixa de categoria: um override com
  cooldown 1 em `control` passaria silenciosamente.
- **Não há validação de unicidade de `id`**: registrar um id existente substitui
  a definição em runtime.

### 6.3 Regras de seleção (fora do schema, em `selectionRules.ts`)

- `allowDuplicateMonsters: false` — duas cópias do mesmo id não entram na mesma partida;
- `allySpeciesExclusivity` — duas formas da mesma família não na mesma equipe;
- `allowSameElementInTeam: false` — dupla com 2 elementos distintos;
- `allowDuplicateSpeciesAcrossPlayers: false` — mesma família entre jogadores;
- `classicDraftElementExclusivity` — Draft Clássico exige 4 elementos distintos
  no duelo;
- `validateMultiplayerConfigFeasibility` garante que há espécies/elementos
  suficientes para 2 a 6 jogadores.

---

## 7. Formato de override de tuning

[`abilityTuningOverrides.ts`](../src/content/monsters/abilityTuningOverrides.ts):

```ts
export interface AbilityTuningOverride {
  rationale: string;                       // OBRIGATÓRIO — aparece na auditoria
  secondary?: AbilityUnitTuning;
  passive?: AbilityUnitTuning;
  omitSecondary?: boolean;                 // remove a unidade secundária
  forcePrimaryStatuses?: StatusType[];     // exceção de identidade
  forceSecondaryEffectTypes?: string[];    // exceção de identidade
}

export interface AbilityUnitTuning {
  cooldownTurns?: number;
  effectDurationTurns?: number;
  sharedCooldownGroup?: SharedCooldownGroupId | 'none';
  stackingPolicy?: AbilityStackingPolicy;
  maxActivationsPerAction?: number;
  maxActivationsPerTurn?: number;
}
```

Exemplo real (tanque):

```ts
shelloo: {
  rationale:
    'Tanque de identidade: Escudo 7 é a defesa central. Cooldown 2 (em vez de 3) mantém a fantasia de muralha sem permitir renovação durante o efeito, pois o Escudo decai 20% por turno e é limitado pelo teto de 24.',
  secondary: { cooldownTurns: 2 },
},
```

Regras do arquivo (do cabeçalho do próprio módulo):

- Toda entrada precisa de justificativa **matemática** e deve aparecer em
  POWER_BUDGET.md §8.
- **Nunca** usar o arquivo para "desligar" o sistema de cooldown.
- `cooldownTurns` menor que o derivado exige justificativa de orçamento.

Estado atual: **4 overrides** de cooldown (3 efetivos + 1 redundante) e
**2 `omitSecondary`**.

---

## 8. Armadilhas (todas verificadas no código)

| Armadilha | Exemplo real | Efeito |
| :--- | :--- | :--- |
| Usar `value` onde o motor lê `amount` | `phantix.bonus_damage_per_status` (`value: 2`), `teslorex.consume_markers_for_damage` (`value: 2`) | Efeito usa o **default** (`amount ?? 2`); `powerScore` calcula **0**; `describeEffect` renderiza `0` |
| Descrição prometendo número que o efeito não tem | `ashdragon`: "remove 2 de mana" vs `remove_mana amount: 1`; "gera +1 Carga" sem `add_charge` | Jogador e balanceamento leem errado |
| `evolutionBonusSummary` copiado da forma antiga | `frostip` promete dano 14 e 5 gemas; `glacior` tem 13 e 4 | Documentação mente |
| Status sem implementação no motor | `confusion` (`illusip`, `miragion`) | Custa poder, não faz nada |
| Passiva com gatilho não executado | `match_start`, `heal_received`, `board_changed`… | Nunca dispara |
| Somar as duas posturas | `bubblin` (7 + 11) na ficha de Nível 3 | Poder exibido ≠ poder por conjuração |
| Adicionar efeito ofensivo "sem querer" na secundária | qualquer `damage` fora de `PRIMARY_EFFECT_TYPES`… | Muda categoria/grupo/cooldown e cria dependência de janela |
| `id` duplicado em runtime | `registerOrUpdateMonster` | Substitui silenciosamente |
