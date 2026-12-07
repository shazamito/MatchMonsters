# BALANCING — Metodologia de Balanceamento

> Documento canônico de **método**. Os números de preço (UP por primitiva, curva,
> IE, teto de burst) vivem em [POWER_BUDGET.md](POWER_BUDGET.md) e **não** são
> repetidos aqui, exceto quando indispensáveis.
> Motor: `3.0.0-cooldown` · Ruleset: `ttapps-classic-cooldown-v1`.
> O sistema de cooldown é decisão da TTApps, não regra oficial do Plato.

---

## 1. Princípios

1. **Nada de números "na mão".** Cooldown, duração, categoria e grupo
   compartilhado são **derivados** de `ability.effects` / `passive.effects` por
   [`abilityRegistry.ts`](../src/core/abilities/abilityRegistry.ts) +
   [`uptimeMath.ts`](../src/core/abilities/uptimeMath.ts). Exceções vivem em
   `abilityTuningOverrides.ts` com `rationale` obrigatório.
2. **Poder nominal ≠ poder esperado.** Uma habilidade que fica indisponível
   depois de resolver não pode ser orçada como se estivesse sempre pronta.
3. **Custo proporcional ao benefício real.** Se uma ativação não produz efeito
   (Escudo já no teto, alvo imune), a habilidade é **devolvida** ao estado
   disponível (`rollbackNoOpActivation`) e não é cobrada.
4. **Nenhuma decisão sem medir.** Toda mudança precisa de antes/depois com seed,
   amostra e comando reproduzível. O que não foi medido é escrito **"a medir"**.
5. **Honestidade de fonte.** Números de documentos legados sem seed/script não
   são evidência (ver §11.3).

---

## 2. Vocabulário e métricas

| Métrica | Definição | Onde é calculada |
| :--- | :--- | :--- |
| `P_nominal` | Poder de **uma ativação** somando as primitivas da unidade | `estimateTotalPower` (cooldown) e `evaluateMonsterMathBalance` (auditoria) |
| `powerScore` | `P_nominal` da unidade, usado para bucket de cooldown instantâneo | `abilityRegistry.buildUnit` |
| `duty` | Fração de tempo/turnos em que a unidade está disponível | `secondaryDutyCycle` |
| `uptime` | `duração / (duração + cooldown)` — apenas para efeito persistente | `theoreticalUptime` |
| `P_esperado` | `P_nominal × duty` para a secundária | `computeMonsterCalculations` (`scale`) |
| `turnosPorAtivação` | `max(1,5 ; manaCost / 2,75)` — ciclo médio de conjuração | `computeMonsterCalculations`, `estimatePassiveFrequencyPerCastCycle` |
| Eficiência | `poderTotal / manaNominal` | `efficiencyPerNominalMana` |
| Custo efetivo | `max(2,5 ; mana − min(mana×0,45 ; devolução))` | `effectiveManaCost` |
| Desvio de curva | `(estimado − permitido) / permitido` | `curveDeviationPct` |
| Desconto de frequência | `poderEsperadoSecundária / poderNominalSecundária` | `abilityFrequencyDiscount` |
| Orçamento esperado | `allowedTotalPowerBudget × CATALOG_MEAN_FREQUENCY_FACTOR` (0,795) | `allowedExpectedPowerBudget` |
| Desvio esperado | desvio do poder esperado contra o orçamento esperado | `expectedCurveDeviationPct` |
| Alerta de frequência | `abs(expectedCurveDeviationPct) > 30` | `frequencyOutlierFlag` |
| IE | `eficiência(estágio 2) / eficiência(estágio 1)` | `evaluateEvolutionPairMath` |
| Burst | `(dano direto + periódico nominal) / 80` | `relativeDamageToMaxHp` |
| Pressão ofensiva líquida | `dano efetivo em PV − cura efetiva` | `PlayerBattleState.stats.netOffensivePressure` |

### 2.1 Poder esperado por turno (métrica derivada — não existe função única)

O motor **não** expõe uma função "poder por turno". Ela é a composição:

```
P_ciclo  = P_primário
         + duty_secundária × P_secundário
         + freq_passiva    × P_passiva          (freq = estimatePassiveFrequencyPerCastCycle)
P_turno  = P_ciclo / turnosPorAtivação
P_rodada = P_turno × (número de turnos do dono por rodada = 1)
```

Consequências que a fórmula precisa deixar visíveis:

- **Ação por turno não entra no denominador.** O dono joga `movesPerTurn = 2`
  jogadas por turno, mas o ciclo de conjuração é medido em **turnos próprios**
  (unidade temporal §6). Dobrar jogadas acelera o *carregamento* de mana (mais
  gemas coletadas), não o relógio de cooldown.
- **Cascatas não contam.** Cooldown nunca decrementa por cascata, evolução,
  boost ou turno alheio.
- Portanto, `P_turno` é uma **estimativa analítica** de ritmo; o número
  autoritativo é o que sai da simulação (dano/rodada medido).

---

## 3. Frequência

### 3.1 Frequência da primária (mana)

A primária não tem cooldown: ela dispara **sempre** que a mana enche. Logo sua
frequência é função direta de `manaCost` e da taxa de coleta (~2,4–2,75 de mana
por turno, conforme a constante usada em cada módulo — ver §11.4). Por isso:

- **`manaCost` é a alavanca de frequência da primária.** Aumentar 1 ponto de mana
  reduz a frequência e deve ser compensado por +poder (a curva é `K·C^1,06`).
- A mana "estoura" conforme `manaOverflowPolicy` (`carry_over` no clássico), então
  sobra é transportada para o próximo disparo.

### 3.2 Frequência da secundária/passiva

Governada por `cooldownTurns` + `effectDurationTurns`:

```
disponível → [efeito ativo: duração] → [cooldown integral] → disponível
```

- O cooldown **só começa no encerramento** do efeito (§2). Durante o efeito a
  habilidade já está indisponível.
- O turno em que o cooldown **começou** não é contado (§6).
- Logo, o intervalo mínimo real entre ativações é `duração + cooldown + 1`
  turnos próprios (`minTurnsBetweenActivations` representa `duração + cooldown`;
  o `+1` vem da convenção de não contar o turno inicial).

### 3.3 Onde a frequência "morde"

| Sintoma | Métrica a olhar | Ação típica |
| :--- | :--- | :--- |
| Forma domina por pressão constante | `duty` alto + `P_esperado/turno` acima da banda do estágio | subir `cooldownTurns` via override **ou** reduzir `amount` |
| Forma "não faz nada" | `duty` baixo + `P_nominal` baixo | reduzir cooldown, aumentar duração ou mover efeito para o payload primário |
| Forma só funciona com uma dupla específica | frequência de passiva `on_match`/`on_combo_cascade` | revisar `trigger` antes de mexer em número |
| Explosão de cura/escudo em late game | `netOffensivePressure` por rodada caindo | ver [ANTISTALLING.md](ANTISTALLING.md) (pressão de arena) |

---

## 4. Uptime

```
uptimeTeórico = duração / (duração + cooldown)
```

- `uptimeTeórico` é **teto**: presença de efeito no tempo se a habilidade for
  usada no primeiro turno elegível, sem contar purificação/consumo/eliminação.
- O alvo de calibração é o **topo** da faixa da categoria (ver
  POWER_BUDGET.md §6). O piso absoluto do motor é `maxEffectDuration ≤ 4`.
- **Uptime observado** exigiria contadores por unidade
  (`collectRuntimeTelemetry`: `turnsWithEffectActive`, `turnsInCooldown`,
  `observedOwnerTurns`). O `SimulationReport` já exporta contadores **agregados**
  (`avgCooldownTicksPerMatch`, `avgSecondaryCastsPerMatch`,
  `secondaryCastRatePct`, …), mas **não** o uptime por unidade; e
  `collectRuntimeTelemetry` segue sem consumidor. Logo, "uptime observado por
  unidade" é **a medir**.

### 4.1 Overrides que saem da faixa

Quatro tanques (`shelloo`, `tidalguard`, `titanrock`, `pebblor`) têm secundária de
Escudo com `cooldownTurns: 2`. Em `shelloo`/`tidalguard` o uptime resultante é
**0,50**, acima da faixa 0,25–0,40 de `mitigation`. É uma exceção **consciente**
e documentada, ancorada em três freios externos ao cooldown:

1. teto global de Escudo (`maxShieldCap = 24`);
2. decaimento de 20% do Escudo residual no início do turno do dono;
3. duração do Escudo ser curta (2 turnos) — o efeito não se renova enquanto vigora.

---

## 5. Curvas de custo

```
P_permitido(C, estágio) = K_estágio × C^α
```

O desvio aceitável é **±18%** na curva **nominal**. Existe uma segunda camada,
**esperada** (§25): o orçamento nominal é descontado por
`CATALOG_MEAN_FREQUENCY_FACTOR = 0,795` e comparado ao poder com a secundária
ponderada pelo `duty`. Essa camada usa um limite mais frouxo (**±30%**,
`frequencyOutlierFlag`) porque o desconto por frequência é uma média do catálogo,
não um valor por criatura.

A leitura correta:

- Desvio **positivo** = a forma entrega mais do que o custo paga → candidata a
  nerf de número **ou** a aumento de custo.
- Desvio **negativo** = a forma entrega menos → candidata a buff.
- Desvio dentro da banda **não** significa "balanceado": significa "dentro do
  orçamento". A comparação **entre** formas na mesma banda é feita por IE e por
  matchup (§6).

### 5.1 Estado atual (medido)

Nenhuma das 60 formas excede ±18%. As maiores magnitudes observadas:

| Forma | Custo efetivo | Orçamento permitido | Estimado | Desvio |
| :--- | ---: | ---: | ---: | ---: |
| `oceanveil` | 5,00 | 17,67 | 20,39 | **+15,4%** |
| `bubblin` | 5,67 | 15,70 | 17,61 | **+12,2%** |
| `tidalguard` | 6,00 | 20,84 | 22,34 | +7,2% |
| `infernox` | 5,42 | 20,84 | 22,12 | +6,1% |
| `shelloo` | 6,00 | 15,70 | 16,49 | +5,0% |
| `ignix` | 6,00 | 15,70 | 15,59 | −0,7% |
| `teslorex` | 6,00 | 20,84 | 20,61 | −1,1% |

`oceanveil` e `bubblin` são as duas formas mais próximas do limite; qualquer
buff futuro nelas deve ser acompanhado de reavaliação do desvio.

> **Atenção metodológica:** nas formas com `toggle_stance`
> (`bubblin`, `aquarion`) a ficha de Nível 3 **soma as duas posturas** no dano
> imediato (ex.: `bubblin` = 7 + 11 = 18), enquanto a auditoria de orçamento
> aplica fator 0,5 nos efeitos `stanceOnly`. São números diferentes para a mesma
> criatura — não compare os dois diretamente (ver KNOWN_ISSUES.md).

---

## 6. Balanceamento transitivo

O jogo **não** usa vantagem elemental numérica. O ciclo é feito por **respostas
mecânicas**:

| Arquétipo | Responde a | É respondido por |
| :--- | :--- | :--- |
| Atacante / burst | Tanques de Escudo (`shatter_shield`) | Controle de mana, cura sustentada |
| Tanque / Escudo | Dano direto puro | `shatter_shield`, anti-cura, dano periódico ignorando escudo |
| Sustentação | Dano não letal | Anti-cura (`anti_heal`), burst acima do teto de cura |
| Controle de mana/status | Setup lento | Purificação (`cleanse_status`), pressão que mata antes do combo |
| Velocista / combo | Tabuleiro travado | Controle de tabuleiro (`lock_gems`, `freeze_gems`) |

Procedimento de verificação transitiva:

1. Escolha o arquétipo A e o counter declarado B.
2. Rode `runBalanceSimulation` **pareado** (`pairedFairnessMode: true`) com
   `fixedMonsterPool` contendo A e B, mesma seed, invertendo lados.
3. Compare `netOffensivePressure` por rodada e a taxa de vitória de A.
4. A é saudável se **perde** para o counter e **ganha** do arquétipo que ele
   countera, ambos fora da margem de ruído da amostra.
5. Registre seed, `matchCount`, dificuldade e arquétipos de bot no PR.

**A definir:** o repositório **não** tem teste automatizado de dominância
transitiva. A matriz em [`PAIRWISE_DOMINANCE_MATRIX.md`](../PAIRWISE_DOMINANCE_MATRIX.md)
(raiz) declara percentuais, mas **não cita seed, amostra nem script** — não é
reproduzível e não deve ser citada como evidência. Status: **a medir**.

---

## 7. Re-tuning de um monstro — procedimento

> Regra: **uma alavanca por vez**, na ordem abaixo. Alterar efeito e cooldown
> juntos impede atribuir a causa do resultado.

1. **Reproduza o problema.** Colha o sintoma com número: dano/rodada, win rate,
   `netOffensivePressure`, tempo de partida.
2. **Classifique a unidade.** `getMonsterAbilityUnits('id')` → veja `category`,
   `powerScore`, `cooldownTurns`, `effectDurationTurns`, `sharedCooldownGroup`.
3. **Diagnostique a causa provável:**
   - payload errado (efeito ofensivo caindo na secundária) → ver MONSTER_SCHEMA.md §4;
   - categoria errada (ex.: um status de controle classificado como `utility`);
   - `powerScore` cruzando um bucket (9 ou 16) sem intenção;
   - duty/uptime fora da faixa;
   - efeito inócuo no motor (ex.: status sem implementação).
4. **Escolha a alavanca:**
   | Ordem | Alavanca | Efeito colateral |
   | ---: | :--- | :--- |
   | 1 | `amount` / `value` da primitiva | muda `powerScore` → pode mudar cooldown |
   | 2 | `duration` | muda duração do efeito **e** o cooldown derivado |
   | 3 | `manaCost` | muda frequência e o orçamento permitido (curva) |
   | 4 | override de `cooldownTurns` | **só** com justificativa de orçamento |
   | 5 | mover efeito para o outro payload | muda categoria, grupo e cooldown de uma vez — usar com parcimônia |
5. **Recalcule.** `computeMonsterCalculations`, `evaluateMonsterMathBalance`,
   `evaluateEvolutionPairMath`.
6. **Rode a suíte.** `npx --yes tsx --test src/tests/engine.test.ts`.
7. **Rode simulação pareada.** Antes/depois com a mesma seed e amostra.
8. **Documente.** Atualize [POWER_BUDGET.md](POWER_BUDGET.md) (se o preço mudou),
   este arquivo (se o método mudou) e [CHANGELOG.md](CHANGELOG.md).

### 7.1 Checklist de aceitação

- [ ] `|curveDeviationPct| ≤ 18` para a forma e para sua evolução
- [ ] `1,18 ≤ IE ≤ 1,48` no par
- [ ] `razãoBurst ≤ 0,28`
- [ ] `duty`/`uptime` coerentes com a faixa da categoria (ou override justificado)
- [ ] `powerScore` não cruzou bucket 9/16 por acidente
- [ ] nenhuma primitiva do payload foi classificada no lado errado
- [ ] suíte verde (hoje: **43/43**, ver [TESTING.md](TESTING.md))
- [ ] simulação pareada antes/depois anexada ao PR
- [ ] catálogo (`description`, `primaryDescription`, `secondaryDescription`)
      atualizado **junto** com os efeitos — descrição que não bate com o efeito é
      bug (ver KNOWN_ISSUES.md)

---

## 8. O que o sistema de cooldown mudou no balanceamento

1. **Poder da secundária deixou de ser contado integralmente.** A ficha de
   Nível 3 passou a multiplicar a secundária pelo `duty`
   (`computeMonsterCalculations`, parâmetro `scale`). Exemplo: `ignix` deixou de
   exibir 6 de dano periódico nominal e passou a exibir **2,4** esperados
   (6 × 0,4).
2. **Uma nova alavanca de calibração por frequência** (cooldown) foi criada, sem
   tocar em dano/cura. Isso permite nerfar "opressão contínua" sem matar o burst.
3. **Overrides passaram a ser obrigatórios para exceções** (nada de cooldown
   hardcoded no conteúdo).
4. **Custo de oportunidade explícito:** durante o efeito a habilidade está
   indisponível, e o grupo compartilhado impede alternar dois monstros com
   habilidades equivalentes.
5. **Risco novo:** se `amount`/`value` de uma primitiva for editado, o
   `powerScore` muda e o cooldown instantâneo pode mudar de bucket
   (9 / 16). Sempre recalcule após editar efeito.

---

## 9. Ferramentas

| Ferramenta | Uso |
| :--- | :--- |
| `getMonsterAbilityUnits(id)` | inspecionar unidades derivadas (categoria, cooldown, duração, grupo) |
| `computeMonsterCalculations(def, cargas, combos)` | ficha de Nível 3 com duty cycle |
| `evaluateMonsterMathBalance(def)` | curva, eficiência, burst, risco de loop de recurso |
| `evaluateEvolutionPairMath(base, evo)` | IE e payback da evolução |
| `runBalanceSimulation(config)` | partidas automatizadas headless (win rate, percentis, pressão, telemetria de cooldown) |
| `runStallingSpecialistBenchmark(n, seed)` | prova antistalling dedicada |
| `scripts/run-simulations.ts` | CLI oficial: roda as duas baterias, imprime KPIs + telemetria de cooldown e gera `docs/SIMULATION_REPORT.md` + `simulation-report.json` |
| Monstropédia → Ficha Nível 3 | leitura humana dos mesmos números |

### 9.1 Medição de referência

O caminho **oficial** é o relatório gerado:

```bash
npx tsx scripts/run-simulations.ts --matches=400 --baseline=120 --seed=20261207
# saída: docs/SIMULATION_REPORT.md + simulation-report.json
```

O último relatório commitado (`docs/SIMULATION_REPORT.md`, 20 partidas com
cooldown + 8 baseline + 6 de stalling; seed `20261207`, modo `vs_ai`, `hard`)
registra:

| Métrica | Valor |
| :--- | ---: |
| Rodadas completas médias | 7,0 |
| P50 / P90 / P95 / P99 | 6 / 10 / 10 / 11 |
| Partidas longas / prematuras / empates | 0% / 0% / 0% |
| Pressão ofensiva líquida por rodada | 20,86 |
| Vitória do 1º / 2º jogador | 40,0% / 60,0% |
| Assimetria pareada | 20,0 p.p. |
| Secundárias por partida | 3,50 |
| Ativações bloqueadas por recarga por partida | 34,80 |
| Taxa de sucesso da secundária (cast/tentativa) | 9,1% |
| Benchmark de stalling (6 partidas) | 10,3 rodadas · P50 10 · pressão 14,11 |

**Comparação com a baseline sem cooldown** (mesmo relatório, §3):

| Métrica | Sem cooldown | Com cooldown |
| :--- | ---: | ---: |
| Rodadas completas médias | 5,9 | 7,0 |
| P50 rodadas | 5 | 6 |
| P90 rodadas | 15 | 10 |
| Pressão por rodada | 30,86 | 20,86 |
| Empates | 0% | 0% |

**Leitura honesta destes números:**

- A amostra é **pequena** (20 partidas): os rótulos `overpowered`/`underpowered`
  por monstro do relatório são **ruído** nesse tamanho. Não usar como veredito.
- A taxa de sucesso da secundária (9,1%) é baixa por desenho: a secundária só
  resolve quando disponível, e a maior parte das conjurações ocorre com ela em
  efeito/recarga. **Não** é uma medida de força.
- A assimetria 40%/60% (Δ 20 p.p.) pede amostra maior — **a medir** com ≥ 200
  partidas pareadas.
- O baseline roda com `cooldownSystemEnabled: false` e a **mesma IA**; a
  diferença de duração reflete o efeito agregado, não só o cooldown.
## 10. Anti-padrões

| Anti-padrão | Por que é ruim |
| :--- | :--- |
| Editar cooldown no catálogo | Não existe campo de cooldown por monstro; só override com justificativa |
| Ajustar `amount` sem reavaliar `powerScore` | Pode mudar o bucket de cooldown (9 / 16) silenciosamente |
| Contar dano das duas posturas como se fossem simultâneas | Ficha de stance soma; a conjuração real usa uma postura |
| Usar `value` em primitivas que o motor lê como `amount` | O efeito é **ignorado** e a descrição mente (ver §11.2) |
| Balancear por win rate de 16 partidas | Ruído; exige amostra e pareamento |
| Declarar equilíbrio transitivo sem matriz reproduzível | Não é evidência |

---

## 11. Divergências conhecidas que afetam o balanceamento

### 11.1 Contrato de `computeMonsterCalculations` (resolvido na 3.0.0)

A ficha de Nível 3 mudou de **poder nominal** para **poder esperado** (duty
cycle). O teste 18 de `engine.test.ts` foi atualizado junto: hoje ele valida
`0 < periodicTotalDamage < 6`, `secondaryCooldownTurns = 3`,
`secondaryDurationTurns = 2`, `secondaryUptime = 0,4` e
`damagePerMana = maxPotentialDamage / 6`.

Consequência para o balanceamento: **não compare** um valor antigo (nominal) com
um novo (esperado). `ignix` tinha `periodicTotalDamage = 6` e hoje tem **2,4**;
`maxPotentialDamage` caiu de 16 para **12,4**; `damagePerMana` de 2,67 para
**2,07**. O `powerScore` do cooldown, por outro lado, **continua nominal** — são
três números diferentes para a mesma criatura. Ver [TESTING.md](TESTING.md).

### 11.2 Descrições que não correspondem aos efeitos

Casos verificados no catálogo (detalhes em KNOWN_ISSUES.md):

- `ashdragon`: descrição promete "remove 2 de mana" e "gera +1 Carga"; o efeito é
  `remove_mana amount: 1` e **não** há `add_charge` na habilidade.
- `phantix` / `spectragon`: `bonus_damage_per_status` declara `value: 2` sem
  `amount`. O motor lê `amount ?? 2` → funciona por acidente (2), mas o
  `powerScore` calcula **0** e o texto renderiza "+0 de dano por status".
- `teslorex`: `consume_markers_for_damage` declara `value: 2` (texto promete +3);
  motor usa `amount ?? 2`; `powerScore` = 0.
- `frostip`: `evolutionBonusSummary` promete dano 14 e 5 gemas congeladas;
  `glacior` tem `amount: 13` e `freeze_gems amount: 4`.

Nenhum desses casos quebra o motor, mas todos **subavaliam o `powerScore`** —
e, portanto, podem ter colocado a unidade no bucket de cooldown errado.

### 11.3 Documentos legados com números não reproduzíveis

`PAIRWISE_DOMINANCE_MATRIX.md`, `MATCH_DURATION_DISTRIBUTION_REPORT.md`,
`SENSITIVITY_ANALYSIS_REPORT.md`, `FINAL_STRATEGIC_BALANCE_VERDICT.md` e afins
declaram percentuais sem seed/script. Não são usados como evidência neste
documento. Se forem reaproveitados, devem ser **regenerados** por
`runBalanceSimulation` com parâmetros citados.

### 11.4 Constantes de economia de mana inconsistentes entre módulos

| Módulo | Constante | Uso |
| :--- | :--- | :--- |
| `mathBalanceEngine` | `expectedActionsToActivate = max(1,2 ; custoEfetivo / 2,4)` | ação focada rende ~2,4 de mana |
| `battleEngine.computeMonsterCalculations` | `turnosPorAtivação = max(1,5 ; manaCost / 2,75)` | ~2,75 de mana por turno |
| `mathBalanceEngine` (frequência de passiva) | `expectedTurnsPerCast = max(1,5 ; manaCost / 2,75)` | ~2,75 |

São **três** estimativas de "quanto tempo até conjurar" com dois valores
diferentes. Isso desloca levemente `P_turno`, `duty` e `expectedDamagePerAction`.
Status: **a unificar** (ver KNOWN_ISSUES.md).
