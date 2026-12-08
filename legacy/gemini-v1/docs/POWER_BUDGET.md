# POWER BUDGET — Precificação de Poder, Orçamento e Overrides

> **Natureza deste documento.** O sistema universal de cooldown pós-efeito é uma
> **decisão de design da TTApps**, não uma regra oficial do Plato. Este arquivo
> documenta como o **código atual** precifica poder; onde o texto da especificação
> não está versionado no repositório, a fonte citada é o próprio código.
> Versão do motor: `3.0.0-cooldown` · Ruleset: `ttapps-classic-cooldown-v1`.

Fontes de verdade (não duplicar valores fora daqui):

| Arquivo | Responsabilidade |
| :--- | :--- |
| [`src/core/abilities/uptimeMath.ts`](../src/core/abilities/uptimeMath.ts) | Preço por primitiva (`estimateEffectPower`), categorias, derivação de cooldown, uptime, duty cycle, grupos compartilhados |
| [`src/core/balance/mathBalanceEngine.ts`](../src/core/balance/mathBalanceEngine.ts) | Auditoria de orçamento (`POWER_CONVERSION_WEIGHTS`), curva custo-benefício, índice evolutivo, teto de burst |
| [`src/core/abilities/abilityRegistry.ts`](../src/core/abilities/abilityRegistry.ts) | Derivação das unidades (primária/secundária/passiva) e `powerScore` por unidade |
| [`src/content/monsters/abilityTuningOverrides.ts`](../src/content/monsters/abilityTuningOverrides.ts) | Overrides explícitos e auditáveis |

---

## 1. Unidade Universal de Poder (UP)

```
1,00 UP  =  1 ponto de dano imediato em alvo único
         =  1,25% da vida máxima de referência (80 PV)
```

- `BASELINE_MAX_HP = 80` (`mathBalanceEngine.ts`). Logo `1 UP = 1/80 = 0,0125` de
  vida máxima.
- A vida inicial real do modo clássico é 80 PV para o 1º jogador e **85 PV** para
  o 2º (`secondPlayerHpBonus = 5`). O orçamento **sempre** usa 80 como
  denominador; a compensação de iniciativa é tratada à parte, no desempate por
  proporção `hp / maxHp`.
- Probabilidades de spawn do tabuleiro, usadas nos cálculos de economia de
  recursos: `BERRY_SPAWN_PROBABILITY = 0.13` e
  `ELEMENT_SPAWN_PROBABILITY = 0.174` (5 elementos + fruta = 100%).

### 1.1 Os dois estimadores (não são o mesmo número)

| Estimador | Onde vive | Para que serve | Entra em cooldown? |
| :--- | :--- | :--- | :--- |
| `estimateEffectPower` / `estimateTotalPower` | `uptimeMath.ts` | Calcular o `powerScore` de cada unidade → decide o **bucket de cooldown** de efeitos instantâneos | **Sim** |
| `POWER_CONVERSION_WEIGHTS` / `evaluateMonsterMathBalance` | `mathBalanceEngine.ts` | **Auditar** se a forma respeita a curva de custo-benefício, o IE e o teto de burst | Não |

Os dois usam pesos diferentes para várias primitivas. Isso é **intencional em
parte** (o `powerScore` é um índice grosseiro de frequência; a auditoria é uma
avaliação econômica mais fina), mas há divergências grandes o suficiente para
mudar o bucket de cooldown. Elas estão listadas na §7.

---

## 2. Preço por primitiva — `uptimeMath.estimateEffectPower`

Valores **exatos** do código. `stanceOnly` não aparece aqui: o fator `0,5` é
aplicado depois, em `estimateTotalPower`.

| Primitiva | Fórmula de UP | Observações |
| :--- | :--- | :--- |
| `damage` | `amount` | 1 UP por ponto |
| `multi_hit_damage` | `hits × amount + (hits−1) × 0,35` | bônus fixo por golpe extra |
| `chain_damage` | `amount × 1,07` | repique em área |
| `damage_per_charge` | `amount + 1,33 × value` | `1,33` = cargas esperadas |
| `damage_combo_scaled` | `amount + 1,15 × value` | `1,15` = combos esperados |
| `bonus_damage_if_shielded` | `amount × 0,55` | taxa de gatilho embutida |
| `shatter_shield` | `amount × 0,70` | |
| `bonus_damage_per_status` | `amount × 1,80` | ⚠️ lê `amount`, não `value` (ver §7.3) |
| `consume_markers_for_damage` | `amount × 2,20` | ⚠️ lê `amount`, não `value` |
| `sacrifice_berries_for_damage` | `amount × value × 0,50` | `amount` = frutas, `value` = dano/fruta |
| `absorb_energy` | `amount + (value ?? round(amount×0,6)) × 0,92` | dreno + cura |
| `heal` | `amount × 0,92` | sobrecura não é modelada |
| `add_shield` | `amount × 0,95` | teto global de escudo não é modelado |
| `add_mana` | `amount × 1,65` | mana própria |
| `remove_mana` / `steal_mana` | `amount × 1,20` | |
| `transfer_mana` | `amount × 1,40` | |
| `add_berries` | `amount × 1,35` | |
| `consume_berries` | `amount × 0,80` | |
| `add_extra_moves` | `amount × 5,00` (imediata) · `amount × 4,20` (próximo turno) | `immediateMove: false` |
| `increase_move_capacity` | `amount × 4,40` | |
| `cleanse_status` | `3,20` (flat) | independe de quantos status |
| `add_charge` | `amount × 2,00` | |
| `toggle_stance` | `1,50` | valor é contabilizado nas primitivas de postura |
| `convert_gems` / `convert_to_ally_element` | `count × 1,05 + count × 0,22` | `count = amount ?? 4`; o segundo termo é o retorno de mana |
| `collect_element_gems` | `count × 1,05 + count × 0,20` | `count = amount ?? 3` |
| `collect_region_2x2` | `4 × 1,25 = 5,00` | |
| `collect_region_3x2` | `6 × 1,25 = 7,50` | |
| `destroy_region` | `size² × (collectOnDestroy ? 0,78 : 0,24)` | |
| `destroy_row_col` | `rows × 8 × (collectOnDestroy ? 0,78 : 0,24)` | 8 = colunas do tabuleiro clássico |
| `shuffle_region` | `3,00` | |
| `freeze_gems` | `(amount ?? 4) × 0,80 + duration × 2,00` | |
| `lock_gems` | `(amount ?? 3) × 0,90 + duration × 2,40` | |
| `create_board_markers` | `(amount ?? 2) × 1,50 + duration × 0,60` | |
| `swap_board_positions` | `(amount ?? 4) × 0,80` | |

### 2.1 `apply_status` (o caso mais sensível)

Com `disc(d) = Σ_{t=1..d} 0,8^t` (`discountedDuration`, retornos decrescentes,
γ = 0,8):

| Status | Fórmula de UP |
| :--- | :--- |
| `burn`, `poison`, `curse` | `value × disc(duration) × 0,85` |
| `regen` | `value × disc(duration) × 0,85` |
| `sleep`, `stun` | `duration × 4,5` |
| `silence` | `duration × 4,0` |
| `mana_block` | `duration × 4,2` |
| `mana_drain` | `duration × 2,6` |
| `immunity` | `duration × 6,0` |
| `evasion` | `max(1, duration) × 4,0` |
| `thorns` | `value × disc(duration) × 0,55` |
| `damage_reduction` | `(value/100) × 9 × disc(duration)` |
| `damage_amp` | `(value/100) × 8 × disc(duration)` |
| `anti_heal` | `duration × 1,4` |
| `confusion` | `duration × 1,6` |
| `shield` (status) | `value × 0,95` |
| qualquer outro | `duration` |

`disc(1) = 0,8` · `disc(2) = 1,44` · `disc(3) = 1,952` · `disc(4) = 2,362`.

### 2.2 Função de total

```
estimateTotalPower(effects) = Σ estimateEffectPower(e) × (e.stanceOnly ? 0,5 : 1)
```

Arredondado a 2 casas. É esse número que vira `powerScore` da unidade em
`abilityRegistry.buildUnit`.

---

## 3. Pesos de auditoria — `POWER_CONVERSION_WEIGHTS`

Tabela literal de `mathBalanceEngine.ts` (usada por `evaluateEffectPrimitive`,
que **também** decompõe o poder em vetores ofensivo/defensivo/utilidade/economia):

```ts
directDamagePerPoint: 1.0
multiHitBonusPerExtraHit: 0.35
chainSecondaryMultiplier: 0.35
expectedChargesForScaling: 1.33
expectedCombosForScaling: 1.15
dotTemporalDiscountGamma: 0.8
curseVulnerabilityBonusPerTurn: 0.9

directHealPerPoint: 0.92
regenDiscountFactor: 0.85
shieldPerPoint: 0.95
cleanseFlatValue: 2.6
thornsPerPointTurn: 0.95
damageReductionPerPctTurn: 0.095
damageAmpPerPctTurn: 0.105
evasionPerStack: 3.4
immunityPerTurn: 4.2

selfManaRefundPerPoint: 1.65
allyManaGrantPerPoint: 1.5
enemyManaRemovePerPoint: 1.25
manaStealTotalPerPoint: 2.05
berryPerUnit: 1.35
extraMoveImmediate: 5.0
extraMoveNextTurn: 4.2
moveCapacityIncrease: 4.8
chargeAddedFlat: 1.1

hardCcSleepStunPerTurn: 4.5
softCcSilenceManaBlockPerTurn: 3.2
confusionPerTurn: 1.4
freezeGemPerTileTurn: 0.5
lockGemPerTileTurn: 0.5
convertGemPerTile: 1.05
collectElementGemPerTile: 1.05
destroyRegionPerTileNoCollect: 0.24
destroyRegionPerTileWithCollect: 0.78
boardMarkerPerTile: 0.75
swapBoardPerPair: 0.3
```

### 3.1 Taxas esperadas embutidas no avaliador

O avaliador **não** usa 100% do efeito nominal; ele assume taxas de acerto:

| Primitiva | Taxa usada | UP resultante |
| :--- | :--- | :--- |
| `bonus_damage_if_shielded` | 0,45 | `amount × 0,45` |
| `shatter_shield` | 0,35 | `amount × 0,35` |
| `bonus_damage_per_status` | 1,1 status | `amount × 1,1` |
| `consume_markers_for_damage` | 0,55 | `amount × 0,55` |
| `sacrifice_berries_for_damage` | `min(2, amount) × 0,6` frutas | `max(0,5; dano − frutas × 0,7)` |
| `damage` com `target: 'all_enemies'` | ×1,15 | `amount × 1,15` |
| qualquer efeito `stanceOnly` | ×0,5 | metade do valor |

### 3.2 Frequência de passivas por ciclo de conjuração

`estimatePassiveFrequencyPerCastCycle(trigger, manaCost)`, com
`expectedTurnsPerCast = max(1,5; manaCost / 2,75)`:

| Gatilho | Multiplicador de frequência |
| :--- | :--- |
| `turn_start`, `turn_end` | `expectedTurnsPerCast × 0,85` |
| `on_match` | `max(1,2; manaCost / 3,2)` |
| `on_combo_cascade` | `1,15` |
| `on_berry_collect` | `0,95` |
| `damage_taken` | `1,10` |
| `on_evolve` | `0,45` |
| demais | `1,00` |

Na devolução de mana própria (`selfManaRefundPerCast`), a contribuição da passiva
entra com peso **0,5**.

---

## 4. Curva de orçamento permitido

```
P_permitido(C, estágio) = K_estágio × C^α
K_1 = 2,05      K_2 = 2,70      α = 1,06
Passiva: 2,00 UP (estágio 1) · 2,80 UP (estágio 2+)
Orçamento total = P_permitido + orçamento de passiva
```

Parâmetros literais em `COST_BENEFIT_CURVE_PARAMS`:

| Constante | Valor |
| :--- | :--- |
| `stage1CoefficientK` | 2,05 |
| `stage2CoefficientK` | 2,70 |
| `exponentAlpha` | 1,06 |
| `passiveBudgetStage1` | 2,00 |
| `passiveBudgetStage2` | 2,80 |
| `targetEfficiencyStage1` | 2,45 UP por unidade de custo efetivo |
| `targetEfficiencyStage2` | 3,22 UP por unidade de custo efetivo |
| `maxAcceptableCurveDeviationPct` | 18 |
| `minEvolutionaryIndex` | 1,18 |
| `maxEvolutionaryIndex` | 1,48 |
| `burstDamageRatioThreshold` | 0,28 |

### 4.1 Tabela de orçamento (UP)

| Mana nominal | Est.1: habilidade | Est.1: passiva | **Est.1: total** | Est.2: habilidade | Est.2: passiva | **Est.2: total** |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 | 8,91 | 2,00 | **10,91** | 11,74 | 2,80 | **14,54** |
| 5 | 11,29 | 2,00 | **13,29** | 14,87 | 2,80 | **17,67** |
| 6 | 13,70 | 2,00 | **15,70** | 18,04 | 2,80 | **20,84** |
| 7 | 16,13 | 2,00 | **18,13** | 21,24 | 2,80 | **24,04** |
| 8 | 18,58 | 2,00 | **20,58** | 24,47 | 2,80 | **27,27** |

Valores gerados por `computeAllowedPowerBudget(manaCost, stage)`.

### 4.2 Custo efetivo (devolução de mana própria)

```
custoEfetivo = max(2,5 ; manaCost − min(manaCost × 0,45 ; devoluçãoEsperadaPorConjuração))
```

A devolução soma: `add_mana` próprio, `convert_gems` (0,22 por gema),
`collect_element_gems` (0,20 por gema), `collect_region_2x2` (0,35),
`collect_region_3x2` (0,50) e **50%** do valor da passiva. O piso de 2,5 impede
que uma forma vire "mana infinita" no papel. Formas com esse mecanismo são
marcadas por `resourceLoopRiskFlag` quando a devolução ≥ 45% do custo nominal.

---

## 5. Desconto de frequência (duty cycle)

Uma habilidade secundária/passiva **não** está sempre disponível. O módulo de
balanceamento (`computeMonsterCalculations`, ficha de Nível 3) pondera o poder da
secundária por `secondaryDutyCycle`:

```
turnosPorAtivação = max(1,5 ; manaCost / 2,75)

se effectDurationTurns > 0:      duty = duração / (duração + cooldown)
se effectDurationTurns == 0:     duty = turnosPorAtivação / (turnosPorAtivação + cooldown)
cooldown == 0 → duty = 1
```

O resultado é multiplicado por **todos** os componentes da secundária
(dano, cura, escudo) em `accumulateAbilityPower(..., scale = duty)`.

Exemplos medidos (script de geração, ver §8):

| Forma | Mana | CD sec. | Duração | Componente | Duty |
| :--- | ---: | ---: | ---: | :--- | ---: |
| `ignix` | 6 | 3 | 2 | dano periódico (Queimadura) | 0,400 |
| `shelloo` | 6 | 2 | 2 | Escudo/Espinhos | 0,500 |
| `titanrock` | 6 | 2 | 0 | Escudo 11 (instantâneo) | 0,522 |
| `bubblin` | 6 | 2 | 0 | cura/escudo (instantâneo) | 0,522 |
| `oceanveil` | 5 | 3 | 2 | Escudo/Redução de Dano | 0,400 |

> Consequência prática: o **poder nominal** da secundária continua disponível
> aos designers (catálogo, ficha de Nível 2), mas o número que entra em
> comparação de eficiência é o **poder esperado** = nominal × duty.

### 5.1 Camada de poder esperado na auditoria (§25)

`evaluateMonsterMathBalance` passou a devolver **dois eixos**:

| Campo | O que é |
| :--- | :--- |
| `estimatedAbilityPower` / `estimatedTotalPower` | poder **nominal** do kit (comparado com a curva de custo) |
| `expectedAbilityPower` | poder da secundária ponderado por `duty` (calculado por `secondaryDutyCycle` com `turnsPerActivation = max(1,5; manaCost / 2,75)`) |
| `expectedTotalPowerExpected` | `expectedAbilityPower + estimatedPassivePowerPerCycle` |
| `abilityFrequencyDiscount` | `expectedAbilityPower / estimatedAbilityPower` — o "desconto de frequência" da forma |
| `allowedExpectedPowerBudget` | `allowedTotalPowerBudget × CATALOG_MEAN_FREQUENCY_FACTOR` |
| `expectedCurveDeviationPct` | desvio do poder esperado contra o orçamento esperado |
| `frequencyOutlierFlag` | `abs(expectedCurveDeviationPct) > 30` |

`CATALOG_MEAN_FREQUENCY_FACTOR = 0,795` (`mathBalanceEngine.ts`): fator médio de
disponibilidade medido sobre as 60 formas, usado para converter o orçamento
**nominal** em orçamento **esperado**. Recalibrar sempre que o catálogo ou
`UPTIME_TARGETS` mudarem.

> ⚠️ O relatório gerado (`docs/SIMULATION_REPORT.md`) imprime a média **medida**
> de `abilityFrequencyDiscount` (**81,3%** na última execução) e diz que ela é
> "usada como `CATALOG_MEAN_FREQUENCY_FACTOR`". A constante no código é
> **0,795**. Os dois números devem ser reconciliados (ver KNOWN_ISSUES.md §E8).

### 5.2 Dano por turno ponderado

`expectedTotalDamageWeighted` (usado em `expectedDamagePerAction` e
`expectedDamagePerTurn`) pondera o dano **direto** e o **periódico** da
secundária pelo mesmo `duty`. Já `relativeDamageToMaxHp` (teto de burst) usa o
dano **nominal** — de propósito, para ser conservador.

---

## 6. Uptime e derivação de cooldown

```
uptimeTeórico = duração / (duração + cooldown)
cooldownMínimoParaUptime = ceil(duração × (1/uptime − 1))
```

Faixas por categoria (`UPTIME_TARGETS`). O cooldown é calculado para atingir o
**topo** da faixa:

| Categoria | Rótulo | Faixa | Alvo | CD mín. persistente | CD mín. instantâneo |
| :--- | :--- | :---: | ---: | ---: | ---: |
| `control` | Controle severo (sono/atordoamento) | 0,10–0,20 | 0,20 | 4 | 3 |
| `immunity` | Imunidade e evasão | 0,10–0,25 | 0,25 | 3 | 3 |
| `denial` | Negação de recurso (mana_block/silence/dreno) | 0,15–0,30 | 0,30 | 3 | 3 |
| `mitigation` | Escudos e mitigação forte | 0,25–0,40 | 0,40 | 2 | 2 |
| `sustain` | Regeneração e cura periódica | 0,25–0,40 | 0,40 | 2 | 2 |
| `dot` | Dano periódico | 0,20–0,40 | 0,40 | 2 | 2 |
| `tempo` | Jogadas adicionais | 0,20–0,40 | 0,40 | 2 | 3 |
| `resource` | Geração de recursos | 0–0 | 0 | 2 | 2 |
| `board` | Manipulação de tabuleiro | 0–0 | 0 | 1 | 1 |
| `offense` | Bônus ofensivo | 0,40–0,60 | 0,50 | 1 | 1 |
| `utility` | Utilidade | 0,20–0,40 | 0,30 | 2 | 2 |

### 6.1 Algoritmo de `resolveCooldownTurns`

```
se duração > 0:                        # efeito persistente
    alvo = (policy.target > 0) ? policy.target : 0,35
    derivado = ceil(duração × (1/alvo − 1))
    cooldown = clamp(derivado, minPersistente, 6)
    uptime   = duração / (duração + cooldown)
senão:                                 # efeito instantâneo
    base = minInstantâneo
    bump = powerScore ≥ 16 ? 2 : powerScore ≥ 9 ? 1 : 0
    cooldown = clamp(base + bump, 1, 5)
    uptime   = 0
```

Observações que precisam estar explícitas:

1. **`powerScore` só afeta cooldown instantâneo.** Em efeito persistente, o
   cooldown depende apenas de duração + categoria.
2. **A duração é limitada a `[0, 4]`** turnos próprios por unidade
   (`abilityRegistry.buildUnit`), e `maxEffectDuration = clamp(duração, 1, 4)`.
3. **`minTurnsBetweenActivations = cooldown + duração`.**
4. `cooldownStartsOn = 'effect_end'` quando `duração > 0`; caso contrário
   `'resolution_complete'`.
5. A categoria da unidade é a **mais restritiva** entre os efeitos, na ordem
   `control → immunity → denial → mitigation → sustain → dot → tempo →
   resource → board → offense → utility` (`CATEGORY_PRIORITY`).
6. **Calibração por regra (modos personalizados):** o cooldown derivado pode ser
   escalado por `secondaryCooldownMultiplier` / `passiveCooldownMultiplier`
   (default `1`). A recarga efetiva é
   `clamp(round(cooldownTurns × multiplicador), 0, 10)` e é gravada em
   `AbilityRuntimeState.cooldownTurns` por `beginActivation`; `closeEffect` e
   `toAbilityUiView` usam **esse** valor. Com `cooldownSystemEnabled: false` o
   multiplicador é forçado a `1` (o sistema inteiro fica inerte).
   Consequência de orçamento: multiplicadores > 1 **reduzem** a frequência sem
   alterar `powerScore`; se forem usados em um modo, o duty cycle efetivo
   (`secondaryDutyCycle`) precisa ser recalculado com o cooldown escalado.

### 6.2 Distribuição real no catálogo (60 formas)

Gerado por script a partir de `getMonsterAbilityUnits`:

| Cooldown da secundária | Formas |
| :--- | ---: |
| 1 turno | 6 |
| 2 turnos | 28 |
| 3 turnos | 19 |
| 4 turnos | 5 |
| **total com secundária** | **58** |

| Duração da secundária | Formas |
| :--- | ---: |
| 0 (instantânea) | 30 |
| 1 turno | 8 |
| 2 turnos | 20 |

| Categoria da secundária | Formas |
| :--- | ---: |
| `mitigation` | 19 |
| `resource` | 13 |
| `board` | 13 |
| `dot` | 7 |
| `sustain` | 2 |
| `tempo` | 2 |
| `control` | 2 |

Nenhuma secundária é `offense`, `denial`, `immunity` ou `utility`: esses
payloads são classificados como primários (ver MONSTER_SCHEMA.md §4) ou não são
usados pelo catálogo atual.

Cooldowns de passiva: 1 turno (7 formas), 2 turnos (50), 3 turnos (3).

---

## 7. Teto de burst e índice evolutivo

### 7.1 Teto de burst

```
razãoBurst = (danoDiretoEsperado + danoPeriódicoNominal) / 80
alerta     = razãoBurst > 0,28      # 22,4 UP em uma única conjuração
```

O dano periódico entra **nominal** (`value × duration`), sem o desconto γ —
portanto o teto é conservador para DoTs. Verificação atual: **nenhuma das 60
formas** dispara `burstRiskFlag`; a maior razão observada é `infernox = 0,237`
(23,7% de 80 PV).

### 7.2 Índice Evolutivo (IE)

```
IE = eficiência(estágio 2) / eficiência(estágio 1)
eficiência = poderTotalEstimado / manaNominal
faixa aceita: [1,18 ; 1,48]
custo da evolução = 9,2 UP  (4 frutas × 1,35 + 1 jogada ≈ 3,8)
payback = 9,2 / (poderEvoluído − poderBase)
```

Pares medidos:

| Par | Eficiência base | Eficiência evoluída | IE | Dentro da faixa? |
| :--- | ---: | ---: | ---: | :---: |
| `ignix → infernox` | 2,60 | 3,69 | **1,42** | sim |
| `bubblin → aquarion` | 2,94 | 3,87 | **1,32** | sim |
| `shelloo → tidalguard` | 2,75 | 3,72 | **1,35** | sim |

> ⚠️ O comentário de cabeçalho de `mathBalanceEngine.ts` ainda declara a faixa
> `[1,22 ; 1,45]` e burst de `30%`. As constantes executáveis são **1,18–1,48** e
> **28%**. Vale a constante; o comentário está desatualizado (ver
> [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

### 7.3 Desvios relevantes entre `estimateEffectPower` e a auditoria

Divergências verificadas lendo as duas implementações. Algumas são propositais
(índice grosseiro × auditoria fina); outras mudam o bucket de cooldown:

| Primitiva | `estimateEffectPower` (cooldown) | `POWER_CONVERSION_WEIGHTS` (auditoria) | Impacto |
| :--- | ---: | ---: | :--- |
| `consume_markers_for_damage` | `amount × 2,2` | `amount × 0,55` | 4× — muda bucket |
| `bonus_damage_per_status` | `amount × 1,8` | `amount × 1,1` | muda bucket |
| `shatter_shield` | `amount × 0,7` | `amount × 0,35` | 2× |
| `freeze_gems` (4 gemas, 1 turno) | `4×0,8 + 1×2 = 5,2` | `4×1×0,5 = 2,0` | 2,6× |
| `lock_gems` (3 gemas, 1 turno) | `3×0,9 + 1×2,4 = 5,1` | `3×1×0,5 = 1,5` | 3,4× |
| `create_board_markers` (2 marcadores) | `2×1,5 + dur×0,6` | `2×0,75 = 1,5` | 2× |
| `swap_board_positions` (4) | `4×0,8 = 3,2` | `4×0,3 = 1,2` | 2,7× |
| `collect_region_2x2` | `5,00` | `3,12` | 1,6× |
| `add_charge` | `amount × 2,0` | `amount × 1,1` | 1,8× |
| `cleanse_status` | `3,2` | `2,6` | 23% |
| `thorns` (valor 2, 2 turnos) | `2×1,44×0,55 = 1,58` | `2×2×0,95 = 3,8` | 2,4× (inverso) |
| `immunity` | `dur × 6,0` | `dur × 4,2` | 1,4× |
| `silence` / `mana_block` | `4,0 / 4,2` por turno | `3,2` por turno | ~30% |
| `mana_drain` | `2,6` | `3,2` | 23% (inverso) |
| `evasion` | `dur × 4,0` | `value × 3,4` | usa campos diferentes |
| `burn`/`poison`/`curse` | `value × disc × 0,85` | `value × disc` | 15% |
| `steal_mana` | `amount × 1,2` | `amount × 2,05` | 70% (inverso) |
| `increase_move_capacity` | `amount × 4,4` | `amount × 4,8` | 9% |
| `transfer_mana` | `amount × 1,4` | **0** (não tratado) | subavalia |
| `consume_berries` | `amount × 0,8` | **0** (não tratado) | subavalia |
| `shuffle_region` | `3,0` | **0** (não tratado) | subavalia |
| `toggle_stance` | `1,5` | **0** (intencional) | — |

**Regra de ouro:** se você mudar o preço de uma primitiva, mude **as duas**
tabelas e registre a justificativa aqui. Caso contrário o cooldown e a curva
passam a discordar.

---

## 8. Overrides explícitos

Formato e regras em [`abilityTuningOverrides.ts`](../src/content/monsters/abilityTuningOverrides.ts):
toda entrada exige `rationale`; `cooldownTurns` só pode ser reduzido com
justificativa de orçamento; `omitSecondary` remove a unidade secundária.

| id | Efeito do override | Justificativa (resumo) |
| :--- | :--- | :--- |
| `cindrake` | `omitSecondary` | A carga térmica é gerada pela passiva `turn_start` e **consumida** pela primária `damage_per_charge`. Criar uma unidade secundária duplicaria o ganho de carga (violaria §8 e §13). |
| `electroo` | `omitSecondary` | O escalonamento `+3 por combinação` é resolvido dentro da própria primária `damage_combo_scaled`; a "secundária" do catálogo é explicação da fórmula, não efeito autônomo. |
| `shelloo` | secundária: `cooldownTurns: 2` | Escudo 7 é a defesa de identidade. Derivado seria **3t** (uptime 0,40); com 2t o uptime sobe a **0,50**, acima da faixa 0,25–0,40 de `mitigation`. Aceito porque o Escudo tem teto global de 24 e decai 20%/turno. |
| `tidalguard` | secundária: `cooldownTurns: 2` | Idem: Escudo 9. Derivado 3t → 2t (uptime 0,50). |
| `titanrock` | secundária: `cooldownTurns: 2` | Idem: Escudo 11 (instantâneo). Derivado **3t** (base 2 + bump de `powerScore ≥ 16`) → 2t, duty 0,522. |
| `pebblor` | secundária: `cooldownTurns: 2` | Idem: Escudo 8. ⚠️ **O override é redundante**: o valor derivado já é 2t (`powerScore ≈ 7,6 < 9`, sem bump). Mantido como documentação de intenção. |

Nada além disso está sobrescrito: **nenhuma outra forma** tem cooldown,
duração, grupo compartilhado ou política de stacking definidos à mão.

### 8.1 Grupos compartilhados derivados

| Grupo | Formas com secundária nesse grupo |
| :--- | ---: |
| `heavy_mitigation` | 19 |
| `resource_burst` | 13 |
| `board_control` | 13 |
| `sustain_regen` | 2 |
| `extra_actions` | 2 |
| `cc_action_reduction` | 2 |
| *(sem grupo: `offense`, `dot`, `utility`)* | 7 |

---

## 9. Como auditar

```bash
# 1. Tipagem
npm run lint

# 2. Curva, IE, teto de burst e distribuição de frutas (teste 21)
npx --yes tsx --test src/tests/engine.test.ts

# 3. Valores por forma (ficha de Nível 3, com duty cycle)
#    computeMonsterCalculations(def) → secondaryCooldownTurns / secondaryDutyCycle / secondaryUptime
```

Os geradores canônicos ficam **no repositório**:
`scripts/generate-monster-catalog.ts` (tabela do catálogo) e
`scripts/run-simulations.ts` (relatório de simulações). As tabelas de preço e
orçamento deste documento foram extraídas com scripts temporários **fora** do
repo (`_mm_docs/gen.ts`, `_mm_docs/calc.ts`, `_mm_docs/measure.ts`), sempre
importando as definições reais do motor — nenhum número foi digitado à mão.

Checklist antes de considerar um orçamento "fechado":

- [ ] `abs(curveDeviationPct) ≤ 18`
- [ ] `1,18 ≤ IE ≤ 1,48` para cada par base→evolução
- [ ] `razãoBurst ≤ 0,28`
- [ ] `resourceLoopRiskFlag === false`
- [ ] cooldown derivado coerente com a categoria (sem override não justificado)
- [ ] `powerScore` e categoria conferidos após qualquer mudança de efeito
