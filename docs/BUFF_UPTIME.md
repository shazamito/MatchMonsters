# Uptime e Calibração de Buffs

**Arquivo:** `docs/BUFF_UPTIME.md`
**Fonte única:** `src/core/abilities/uptimeMath.ts`
**Consumo:** `src/core/abilities/abilityRegistry.ts` (derivação), `src/core/combat/battleEngine.ts` (cálculos de ficha), `src/components/AbilityLifecyclePanel.tsx` (exibição)

**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo), sem números de linha (o motor está em evolução).

Este documento define a matemática que calibra duração, cooldown e disponibilidade. Nenhuma
habilidade define cooldown "na mão": o valor é derivado da categoria de poder e da duração
do efeito, com overrides explícitos e auditáveis em
`src/content/monsters/abilityTuningOverrides.ts`.

> O sistema de cooldown pós-efeito (e, portanto, toda esta matemática) é uma decisão de
> design da **TTApps**, **não é regra oficial do Plato**
> (`src/core/rules/types.ts`).

Todos os números deste documento são **derivados das fórmulas do código**, não medições de
partida. Onde não há dado medido, está escrito **a medir**.

---

## 1. Símbolos

| Símbolo | Significado | Origem |
|---|---|---|
| `d` | duração do efeito em turnos próprios | `effectDurationTurns` da unidade, cap 4 |
| `c` | cooldown integral em turnos próprios | `cooldownTurns` da unidade |
| `u` | uptime = fração do tempo com efeito ativo | `theoreticalUptime` |
| `p` | `powerScore` (Universal Power por ativação) | `estimateTotalPower` |
| `t` | turnos próprios entre conjurações | heurística de mana para efeitos instantâneos |

---

## 2. Fórmulas

### 2.1 Uptime teórico

```ts
// src/core/abilities/uptimeMath.ts
export function theoreticalUptime(durationTurns: number, cooldownTurns: number): number {
  if (durationTurns <= 0) return 0;
  const total = durationTurns + Math.max(0, cooldownTurns);
  if (total <= 0) return 0;
  return Number((durationTurns / total).toFixed(4));
}
```

\[
u = \frac{d}{d + c}
\]

Arredondamento: 4 casas decimais. Para efeito instantâneo (`d = 0`) o uptime é **0** por
definição — disponibilidade de instantâneo é medida por duty cycle (§6), não por uptime.

### 2.2 Cooldown necessário para um uptime desejado

```ts
// src/core/abilities/uptimeMath.ts
export function requiredCooldownForUptime(durationTurns: number, desiredUptime: number): number {
  if (durationTurns <= 0) return 0;
  const clamped = Math.min(0.95, Math.max(0.01, desiredUptime));
  return Math.ceil(durationTurns * (1 / clamped - 1));
}
```

\[
c = \left\lceil d \cdot \left(\frac{1}{u} - 1\right) \right\rceil
\]

- `u` é limitado a **[0,01; 0,95]**: pedir 100% de uptime resulta em `u = 0,95`, nunca em
  cooldown zero.
- `Math.ceil` sempre **aumenta** o cooldown (e, portanto, reduz o uptime para baixo do
  alvo) — exceto quando os tetos de `resolveCooldownTurns` entram em ação (§2.3).
- `d = 0` → cooldown 0 (não há uptime a garantir).

### 2.3 Resolução do cooldown de uma unidade

```ts
// src/core/abilities/uptimeMath.ts (resumido)
if (effectDurationTurns > 0) {
  const uptimeGoal = policy.target > 0 ? policy.target : 0.35;
  const derived = requiredCooldownForUptime(effectDurationTurns, uptimeGoal);
  const cooldownTurns = Math.min(6, Math.max(policy.minPersistentCooldown, derived));
  return { cooldownTurns, theoreticalUptime: theoreticalUptime(d, cooldownTurns) };
}

const base = policy.minInstantCooldown;
const scoreBump = powerScore >= 16 ? 2 : powerScore >= 9 ? 1 : 0;
const cooldownTurns = Math.min(5, Math.max(1, base + scoreBump));
return { cooldownTurns, theoreticalUptime: 0 };
```

| Caminho | Regra | Piso | Teto |
|---|---|---|---|
| Persistente (`d > 0`) | alvo de uptime da categoria; `target = 0` usa fallback **0,35** | `minPersistentCooldown` | **6** |
| Instantâneo (`d = 0`) | `minInstantCooldown + scoreBump` | **1** | **5** |

`scoreBump`: `p ≥ 16` → +2; `p ≥ 9` → +1; caso contrário 0. O teto de 6 para persistentes e
de 5 para instantâneos é o que impede cooldowns "punitivos" em partidas de 25 s por ação —
e é também a causa de estouros de alvo documentados em §8.

---

## 3. `UPTIME_TARGETS` (valores reais do código)

`src/core/abilities/uptimeMath.ts`.

| Categoria | `target` | `band` | `minPersistentCooldown` | `minInstantCooldown` | Rótulo |
|---|---|---|---|---|---|
| `control` | **0,20** | 0,10 – 0,20 | 4 | 3 | Controle severo (sono/atordoamento) |
| `immunity` | **0,25** | 0,10 – 0,25 | 3 | 3 | Imunidade e evasão |
| `denial` | **0,30** | 0,15 – 0,30 | 3 | 3 | Negação de recurso (bloqueio de mana/silêncio/dreno) |
| `mitigation` | **0,40** | 0,25 – 0,40 | 2 | 2 | Escudos e mitigação forte |
| `sustain` | **0,40** | 0,25 – 0,40 | 2 | 2 | Regeneração e cura periódica |
| `dot` | **0,40** | 0,20 – 0,40 | 2 | 2 | Dano periódico (queimadura/veneno/maldição) |
| `tempo` | **0,40** | 0,20 – 0,40 | 2 | 3 | Tempo/ações (jogadas adicionais) |
| `resource` | **0** | 0 – 0 | 2 | 2 | Geração de recursos (mana/frutas) |
| `board` | **0** | 0 – 0 | 1 | 1 | Manipulação de tabuleiro |
| `offense` | **0,50** | 0,40 – 0,60 | 1 | 1 | Bônus ofensivo |
| `utility` | **0,30** | 0,20 – 0,40 | 2 | 2 | Utilidade (purificação, cargas, postura) |

Observações:

- `resource` e `board` têm `target: 0` por decisão explícita: não se aplica modelo de
  uptime a geração de recurso/manipulação de tabuleiro. O cooldown persistente ainda é
  calculado com fallback **0,35**; o instantâneo usa `minInstantCooldown`.
- O cooldown é calculado mirando o **topo** da faixa: o limite superior mantém janela real
  de contrajogabilidade, enquanto o piso tornaria as habilidades burocráticas demais.
- A categoria da unidade é a **mais restritiva** entre os efeitos
  (`CATEGORY_PRIORITY`: control → immunity → denial → mitigation → sustain → dot → tempo →
  resource → board → offense → utility), em `src/core/abilities/uptimeMath.ts`.

---

## 4. Cooldowns derivados por categoria (persistente)

Calculado com `resolveCooldownTurns` para `d = 1..4`. Todos os valores são **derivados**,
não medidos. `¹` marca uptime acima do topo da faixa documentada, causado pelo teto de 6
turnos.

| Categoria | `d = 1` | `d = 2` | `d = 3` | `d = 4` |
|---|---|---|---|---|
| `control` | c 4 · u 0,20 | c 6 · u **0,25¹** | c 6 · u **0,3333¹** | c 6 · u **0,40¹** |
| `immunity` | c 3 · u 0,25 | c 6 · u 0,25 | c 6 · u **0,3333¹** | c 6 · u **0,40¹** |
| `denial` | c 3 · u 0,25 | c 5 · u 0,2857 | c 6 · u **0,3333¹** | c 6 · u **0,40¹** |
| `mitigation` | c 2 · u 0,3333 | c 3 · u 0,40 | c 5 · u 0,375 | c 6 · u 0,40 |
| `sustain` | c 2 · u 0,3333 | c 3 · u 0,40 | c 5 · u 0,375 | c 6 · u 0,40 |
| `dot` | c 2 · u 0,3333 | c 3 · u 0,40 | c 5 · u 0,375 | c 6 · u 0,40 |
| `tempo` | c 2 · u 0,3333 | c 3 · u 0,40 | c 5 · u 0,375 | c 6 · u 0,40 |
| `resource` | c 2 · u 0,3333 | c 4 · u 0,3333 | c 6 · u 0,3333 | c 6 · u 0,40 |
| `board` | c 2 · u 0,3333 | c 4 · u 0,3333 | c 6 · u 0,3333 | c 6 · u 0,40 |
| `offense` | c 1 · u 0,50 | c 2 · u 0,50 | c 3 · u 0,50 | c 4 · u 0,50 |
| `utility` | c 3 · u 0,25 | c 5 · u 0,2857 | c 6 · u 0,3333 | c 6 · u 0,40 |

Leitura prática:

- **Controle severo** só atinge 20% com `d = 1`. Qualquer sono/atordoamento de 2+ turnos
  estoura o alvo por causa do teto de 6 — por isso a implementação força sono/stun para
  **1 turno** na aplicação (ver `docs/STATUS_SYSTEM.md` §4).
- **Imunidade** só atinge 25% com `d = 1` ou `d = 2`.
- **Negação** atinge 30% com `d ≤ 2`; com `d = 3` já estoura.
- **Mitigação/sustain/dot/tempo** são as categorias mais estáveis: 40% com `d = 2`.
- **Offense** tem a maior cobertura permitida (50%) em qualquer duração.

### 4.1 Exemplos reais derivados

| Unidade | Categoria | `d` | `c` | `u` | Conta |
|---|---|---|---|---|---|
| Dreamlet — secundária (sono) | `control` | 1 | 4 | 0,20 | derivado puro |
| Mossling — secundária (regeneração) | `sustain` | 2 | 3 | 0,40 | derivado puro |
| Illusip — secundária (confusão + selo) | `board` | 2 | 4 | 0,3333 | fallback 0,35 |
| Shelloo — secundária (espinhos) | `mitigation` | 2 | 2 | **0,50 efetivo** (campo `theoreticalUptime` = 0,40) | **override** (derivado seria 3) |
| Voltik — secundária (jogada extra) | `tempo` | 0 | 3 | — | instantânea |

Fontes: `src/content/monsters/catalog.ts` (definições) e
`src/content/monsters/abilityTuningOverrides.ts` (override de Shelloo). Os valores foram
conferidos executando `getMonsterAbilityUnits` sobre o catálogo; note que
`theoreticalUptime` é calculado **antes** da aplicação do override (ver §7.1).

---

## 5. Cooldowns instantâneos

| Categoria | Base (`minInstantCooldown`) | `p < 9` | `9 ≤ p < 16` | `p ≥ 16` |
|---|---|---|---|---|
| `control` | 3 | 3 | 4 | 5 |
| `immunity` | 3 | 3 | 4 | 5 |
| `denial` | 3 | 3 | 4 | 5 |
| `tempo` | 3 | 3 | 4 | 5 |
| `mitigation` | 2 | 2 | 3 | 4 |
| `sustain` | 2 | 2 | 3 | 4 |
| `dot` | 2 | 2 | 3 | 4 |
| `resource` | 2 | 2 | 3 | 4 |
| `utility` | 2 | 2 | 3 | 4 |
| `board` | 1 | 1 | 2 | 3 |
| `offense` | 1 | 1 | 2 | 3 |

O `powerScore` é calculado por `estimateTotalPower`
(`src/core/abilities/uptimeMath.ts`), somando `estimateEffectPower` por efeito e
aplicando `× 0,5` a efeitos com `stanceOnly`.

---

## 6. Duty cycle para o módulo de balanceamento

Habilidades instantâneas não têm uptime; o módulo de cálculo de ficha usa **duty cycle**
para não contar o poder da secundária como se ela pudesse ser usada a cada conjuração.

```ts
// src/core/abilities/uptimeMath.ts
export function secondaryDutyCycle(params: {
  effectDurationTurns: number;
  cooldownTurns: number;
  turnsPerActivation: number;
}): number {
  const turns = Math.max(1, turnsPerActivation);
  const cooldown = Math.max(0, cooldownTurns);
  if (effectDurationTurns > 0) {
    const cycle = effectDurationTurns + cooldown;
    return cycle <= 0 ? 1 : Number(Math.min(1, effectDurationTurns / cycle).toFixed(4));
  }
  if (cooldown <= 0) return 1;
  return Number(Math.min(1, turns / (turns + cooldown)).toFixed(4));
}
```

| Tipo | Fórmula |
|---|---|
| Persistente | `duty = d / (d + c)` (idêntico ao uptime teórico) |
| Instantâneo | `duty = t / (t + c)`, com `t = max(1, turnsPerActivation)` |
| `c = 0` | `duty = 1` |

`turnsPerActivation` é estimado por heurística de mana em `computeMonsterCalculations`
(`src/core/combat/battleEngine.ts`):

```ts
const turnsPerActivation = Math.max(1.5, def.manaCost / 2.75);
```

| Unidade | `d` | `c` | `t` | `duty` |
|---|---|---|---|---|
| Dreamlet | 1 | 4 | — | 0,20 |
| Mossling | 2 | 3 | — | 0,40 |
| Shelloo | 2 | 2 | — | 0,50 |
| Illusip | 2 | 4 | — | 0,3333 |
| Voltik (mana 7) | 0 | 3 | 2,5455 | 0,459 |
| Stormagon (mana 7) | 0 | 4 | 2,5455 | 0,3889 |

O resultado entra em `accumulateAbilityPower(..., secondaryDuty)` e na string de fórmula
como `(×N de disponibilidade da secundária)`; os campos `secondaryCooldownTurns`,
`secondaryDurationTurns`, `secondaryDutyCycle` e `secondaryUptime` são expostos em
`MonsterDynamicCalculations` (`src/core/rules/types.ts`).

---

## 7. Overrides e o efeito no uptime

`src/content/monsters/abilityTuningOverrides.ts` existe para decisões deliberadas. O caso
dos tanques não é uniforme — a composição da secundária muda entre as formas:

| Monstro | Secundária (payload) | Tipo | `d` | `c` derivado | `c` override | Efeito do override |
|---|---|---|---|---|---|---|
| `shelloo` | Escudo 7 + Espinhos 2 | persistente | 2 | 3 | **2** | `u` efetivo 0,40 → **0,50** |
| `tidalguard` | Escudo 9 + Espinhos 3 | persistente | 2 | 3 | **2** | `u` efetivo 0,40 → **0,50** |
| `pebblor` | Escudo 8 | instantâneo | 0 | 2 | **2** | **nenhum** (2 → 2) |
| `titanrock` | Escudo 11 | instantâneo | 0 | 3 | **2** | duty 0,4211 → **0,5217** |

Justificativa registrada no arquivo: o Escudo é a defesa de identidade do tanque, limitado
pelo teto global de Escudo (`maxShieldCap = 24`, `src/core/rules/types.ts`) e pelo
decaimento de 20% por turno. Para Shelloo e Tidalguard o override eleva o uptime efetivo 10
pontos percentuais acima do alvo da categoria; é uma exceção **documentada**, não um erro de
calibração. Para Pebblor o valor coincide com o derivado; para Titanrock reduz o
instantâneo em 1 turno.

### 7.1 O campo `theoreticalUptime` não reflete overrides

`buildUnit` grava `theoreticalUptime` a partir de `resolveCooldownTurns`, **antes** de
aplicar `cooldownOverride` (`src/core/abilities/abilityRegistry.ts`).
Resultado observado ao executar `getMonsterAbilityUnits`:

| Unidade | `cooldownTurns` | `theoreticalUptime` gravado | `u` real do ciclo |
|---|---|---|---|
| Shelloo secundária | 2 (override) | **0,4000** | 0,5000 |
| Tidalguard secundária | 2 (override) | **0,4000** | 0,5000 |

Ou seja: a UI (`AbilityLifecyclePanel.tsx`) exibe 40% para essas unidades, embora o ciclo
efetivo seja de 50%. Em contraste, `secondaryDutyCycle` usa o **cooldown final** — o duty
de Shelloo é 0,50 e o de Titanrock é 0,5217 (valores conferidos executando
`computeMonsterCalculations`). Os dois indicadores discordam justamente para unidades com
override. Quem for auditar uptime deve recalcular `d / (d + cooldownTurns)` a partir da
unidade final, não confiar cegamente no campo. Correção do campo: **a medir** (é um espelho
derivado, não a fonte de verdade).

Outro uso de override é `effectDurationTurns`, que pode encurtar ou alongar a duração
derivada (sempre capada em 4 pelo registry) e, com isso, mudar o cooldown derivado.

Além do override estático, modos personalizados podem aplicar
`secondaryCooldownMultiplier`/`passiveCooldownMultiplier`: nesse caso `beginActivation`
grava a **recarga efetiva** em `AbilityRuntimeState.cooldownTurns`
(`clamp(round(cooldownTurns × multiplicador), 0, 10)`), que é o valor usado por
`closeEffect` e pela UI. A tabela desta seção trata da **unidade/definição estática**, que
é a base de `theoreticalUptime` e do duty cycle.

---

## 8. Tetos, arredondamento e *clamping*

| Regra | Valor | Onde |
|---|---|---|
| `u` desejado | limitado a `[0,01; 0,95]` | `requiredCooldownForUptime` |
| Cooldown persistente | `[minPersistentCooldown; 6]` | `resolveCooldownTurns` |
| Cooldown instantâneo | `[1; 5]` | `resolveCooldownTurns` |
| Duração de efeito | `[0; 4]` | `src/core/abilities/abilityRegistry.ts` |
| Arredondamento de uptime | `toFixed(4)` | `theoreticalUptime` |
| Arredondamento de duty cycle | `toFixed(4)` | `secondaryDutyCycle` |
| Arredondamento de poder | `toFixed(2)` | `estimateTotalPower` |
| Arredondamento de cooldown | inteiro por `Math.ceil` | `requiredCooldownForUptime` |

### 8.1 Consequência dos tetos

| Situação | Efeito |
|---|---|
| `control` com `d = 2` | derivado 8 → teto 6 → `u = 0,25` (acima do alvo 0,20) |
| `control` com `d = 4` | derivado 16 → teto 6 → `u = 0,40` (dobro do alvo) |
| `immunity` com `d = 3` | derivado 9 → teto 6 → `u = 0,3333` (acima de 0,25) |
| `denial` com `d = 3` | derivado 7 → teto 6 → `u = 0,3333` (acima de 0,30) |
| `u = 0,99` | clamp 0,95; `d = 2` → `c = ceil(0,105) = 1` |
| `u = 0,001` | clamp 0,01; `d = 1` → `c = 99` (o resolver depois limita a 6) |

Regra de leitura: o **teto de cooldown** domina a política de uptime em durações longas.
Se uma forma precisa de controle de 2+ turnos com 20% de cobertura, o sistema atual **não
consegue** representar isso sem encurtar a duração.

---

## 9. Como calcular o cooldown para um uptime desejado

Receita:

1. **Classifique a unidade** com `classifyUnitCategory(effects)`
   (`src/core/abilities/uptimeMath.ts`). A categoria mais restritiva vence.
2. **Confirme a duração** `d = computeEffectDurationTurns(effects)` — a maior duração
   entre `apply_status` e efeitos de tabuleiro (`freeze_gems`, `lock_gems`,
   `create_board_markers`); `apply_status` sem `duration` vale 2. O registry capa o
   resultado em 4.
3. **Escolha o alvo** `u`: em regra, `UPTIME_TARGETS[categoria].target`; para
   `resource`/`board` o fallback é 0,35.
4. **Aplique** `c = ceil(d × (1/u − 1))`.
5. **Aplique os limites**: `minPersistentCooldown ≤ c ≤ 6`.
6. **Verifique** `u_resultante = d / (d + c)` contra a faixa documentada.
7. **Se o teto dominar**, as opções são: encurtar `d`, aceitar o estouro documentado em
   `docs/BUFF_UPTIME.md` §8 ou registrar um override com `rationale` — nunca "ajustar no
   olho" no site de conjuração.

Exemplos de cálculo de `requiredCooldownForUptime`:

| `d` | `u` desejado | Conta | `c` |
|---|---|---|---|
| 1 | 0,50 | `ceil(1 × (2 − 1))` | **1** |
| 2 | 0,40 | `ceil(2 × (2,5 − 1)) = ceil(3)` | **3** |
| 2 | 0,30 | `ceil(2 × 2,3333) = ceil(4,6667)` | **5** |
| 2 | 0,25 | `ceil(2 × 3)` | **6** |
| 3 | 0,20 | `ceil(3 × 4)` | **12** → teto 6 |
| 2 | 0,33 | `ceil(2 × 2,0303) = ceil(4,0606)` | **5** → `u = 0,2857` |
| 2 | 1,00 | clamp 0,95 → `ceil(2 × 0,0526)` | **1** |
| 1 | 0,00 | clamp 0,01 → `ceil(1 × 99)` | **99** → teto 6 |

Chamada em código:

```ts
import { requiredCooldownForUptime, theoreticalUptime } from './core/abilities/uptimeMath';

const d = 2;
const c = Math.min(6, Math.max(2, requiredCooldownForUptime(d, 0.3)));
// c = 5
theoreticalUptime(d, c); // 0.2857
```

---

## 10. Limitações do modelo (uptime teórico × medido)

1. **Não há uptime medido no repositório.** `AbilityTelemetry`
   (`src/core/abilities/lifecycleTypes.ts`) define os campos de observação, mas o
   motor expõe apenas `collectRuntimeTelemetry` (snapshot por unidade). O simulador de
   balanceamento agrega **contagens** — `cooldownBlockedCount`, `secondaryCastsCount`,
   `passiveTriggersCount` por monstro (`src/ai/balanceSimulator.ts`) — e não
   calcula uptime por unidade. Todos os números de §4–§7 são **derivados**, não observados.
   Medição de uptime em partidas reais: **a medir**.
2. **O modelo ignora o custo de oportunidade.** O uptime assume recast imediato no
   primeiro turno elegível. Jogadores atrasam a conjuração, gastam mana em outra coisa e
   podem estar sob silêncio/CC. O uptime observado tende a ser **menor** que o teórico.
3. **O modelo ignora grupos compartilhados.** Para efeitos persistentes, a reserva de
   grupo cobre `d + c − 1` turnos e libera no mesmo turno em que a fonte volta a ficar
   disponível (ver `docs/SHARED_COOLDOWNS.md` §4). O uptime da unidade não muda, mas a
   cobertura da **equipe** cai.
4. **Efeitos instantâneos têm `theoreticalUptime = 0`.** A disponibilidade deles é
   estimada por duty cycle, que usa a heurística `manaCost / 2.75` — uma aproximação de
   ritmo, não uma medição. O próprio código admite a limitação em
   `computeMonsterCalculations` (`src/core/combat/battleEngine.ts`).
5. **Tetos dominam durações longas.** Com `d ≥ 3`, o teto de 6 turnos faz o uptime
   ultrapassar o alvo em `control`, `immunity` e `denial` (§8.1).
6. **Duração é capada em 4.** `effectDurationTurns` nunca passa de 4
   (`src/core/abilities/abilityRegistry.ts`), o que limita o espaço de calibração.
7. **Efeitos de tabuleiro sem status.** `freeze_gems`, `lock_gems` e
   `create_board_markers` entram em `computeEffectDurationTurns`
   (`src/core/abilities/uptimeMath.ts`), mas a unidade encerra no fim da resolução com
   `condition_met` (não há status rastreado). Nesses casos o uptime teórico usa a duração
   declarada e **superestima** a janela real de efeito — a medir quando houver unidade
   desse tipo isolada no catálogo.
8. **Relógios diferentes.** `effectRemainingTurns` conta turnos do **dono**; `duration` do
   status conta turnos do **afetado**. O uptime é sempre do dono. Divergência entre os
   dois relógios não é modelada.
9. **`maxSevereControlUptime` não é verificado** pelo motor
   (`src/core/abilities/lifecycleTypes.ts`); o alvo de 20% de `control` é a única
   contenção numérica.
10. **Overrides mudam o alvo por decisão de design** (tanques: 0,50 vs. 0,40). O modelo
    não sinaliza isso automaticamente; a auditoria é manual, via `rationale`.
11. **`theoreticalUptime` é calculado antes do override** (§7.1): para Shelloo/Tidalguard o
    campo mostra 0,40 enquanto o ciclo efetivo é 0,50. O campo é espelho, não fonte de
    verdade.
12. **Multiplicadores de modo mudam a recarga efetiva, não a derivação.** Com
    `secondaryCooldownMultiplier`/`passiveCooldownMultiplier` ≠ 1, `beginActivation` grava a
    recarga efetiva em `AbilityRuntimeState.cooldownTurns`, mas `theoreticalUptime` e o duty
    cycle continuam calculados sobre a definição estática — logo o uptime real diverge do
    campo. A medir por valor de multiplicador.

Documentos relacionados: `docs/POWER_BUDGET.md` (precificação e overrides),
`docs/BALANCING.md` (metodologia), `docs/COOLDOWN_SYSTEM.md` (regras de recarga) e
`docs/SHARED_COOLDOWNS.md` (cobertura de equipe).

---

## 11. Status de implementação

- **Implementado:** `UPTIME_TARGETS` com 11 categorias, derivação de cooldown persistente
  e instantânea, uptime teórico, cooldown requerido, duty cycle, classificação de efeito
  e de unidade, fallback 0,35 para `resource`/`board`, tetos e arredondamentos.
- **Sem medição de uptime:** existem contagens de bloqueio/casts no simulador
  (`cooldownBlockedCount`, `secondaryCastsCount`, `passiveTriggersCount`), mas nenhum
  uptime observado por unidade. Todos os valores deste documento são derivados do código.
- **Cobertura de teste:** `src/tests/cooldown.test.ts` caso **C9** verifica, para as 60
  formas, que a primária tem cooldown 0 e que toda unidade não-primária tem cooldown ≥ 1 e
  `theoreticalUptime ≤ 0,6`; o caso **C16** confere a derivação de uma secundária. A suíte
  de cooldown tem 16 testes, todos passando na verificação local.
- **A medir:** uptime real por categoria, desvio entre teórico e observado, impacto dos
  overrides de tanque no tempo de partida e a calibração do fallback 0,35.
