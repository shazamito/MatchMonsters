# Ciclo de Vida de Habilidades

**Arquivo:** `docs/ABILITY_LIFECYCLE.md`
**Contrato:** `src/core/abilities/lifecycleTypes.ts`
**Motor:** `src/core/abilities/lifecycleEngine.ts`
**Integração:** `src/core/combat/battleEngine.ts`

**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo), sem números de linha (o motor está em evolução).

Este documento descreve a máquina de estados por unidade de habilidade, campo a campo,
e as proteções contra reentrância e ativações vazias. Para a visão geral do sistema de
recarga, ver `docs/COOLDOWN_SYSTEM.md`; para calibração numérica, `docs/BUFF_UPTIME.md`.

> O ciclo de vida pós-efeito é uma decisão de design da **TTApps**, **não é regra oficial
> do Plato** (`src/core/rules/types.ts`).

---

## 1. Fases

| Fase | Significado | Gravada pelo motor? | Efeito sobre ativação |
|---|---|---|---|
| `available` | Pode ser ativada se a validação permitir | sim (`beginActivation`, `tickOwnerTurnEnd`, `rollbackNoOpActivation`) | liberada |
| `activating` | Reserva transiente durante a resolução da própria ativação | **não** | conceitualmente bloqueada |
| `effect_active` | Efeito durável vigente | sim (`beginActivation`, `registerPendingEffect`) | bloqueada com `reason: 'effect_active'` |
| `closing` | Encerramento em curso | **não** | bloqueada com `reason: 'effect_active'` |
| `cooldown` | Recarga integral | sim (`beginActivation`, `closeEffect`) | bloqueada com `reason: 'cooldown'` enquanto `remainingCooldown > 0` |

`activating` e `closing` fazem parte do contrato
(`src/core/abilities/lifecycleTypes.ts`) e são aceitas como entrada por
`closeEffect` (`phase !== 'effect_active' && phase !== 'closing'`), mas **a implementação
atual nunca as persiste**: `beginActivation` já grava a fase de destino e `closeEffect`
grava `cooldown`. Isso evita estado intermediário serializado e mantém o ciclo
determinístico.

---

## 2. Transições

### 2.1 Válidas

| De | Para | Função | Condição | Efeito colateral |
|---|---|---|---|---|
| `available` | `effect_active` | `beginActivation` | `effectDurationTurns > 0` | `effectRemainingTurns = min(maxEffectDuration, duração)`, `remainingCooldown = 0`, `cooldownStartOwnerTurn = undefined` |
| `available` | `cooldown` | `beginActivation` | `effectDurationTurns = 0` e a unidade tem cooldown > 0 | `remainingCooldown = recarga efetiva`, `cooldownStartOwnerTurn = turno atual` |
| `available` | `available` | `beginActivation` | `effectDurationTurns = 0` e `cooldownTurns = 0` (primária) | apenas contadores e `activationId` |
| `effect_active` | `effect_active` | `registerPendingEffect` | efeito futuro registrado | `pendingEffectIds.push`, `remainingCooldown = 0`, `effectRemainingTurns = max(1, turns)` |
| `effect_active` | `cooldown` | `closeEffect` | qualquer `EffectEndReason` | cooldown **integral**, limpa `pendingEffectIds` e `trackedStatusIds` |
| `effect_active` | `available` | `rollbackNoOpActivation` | ativação sem efeito | ver §5 |
| `cooldown` | `available` | `tickOwnerTurnEnd` | `remainingCooldown` chega a 0 | evento `cooldown_ended` |
| `cooldown` | `cooldown` | `tickOwnerTurnEnd` | `remainingCooldown > 0` | decremento de 1 |

### 2.2 Inválidas / proibidas

| Tentativa | Por que não acontece |
|---|---|
| `effect_active` → `effect_active` por `beginActivation` | `evaluateActivation` bloqueia antes (`reason: 'effect_active'`) |
| `cooldown` → `effect_active` por `beginActivation` | bloqueado com `reason: 'cooldown'` enquanto `remainingCooldown > 0` |
| `cooldown` → `cooldown` por `beginActivation` | bloqueado; não existe "recast" que reinicie a recarga |
| `available` → `cooldown` com `cooldownTurns = 0` | `beginActivation` detecta e devolve `available` no mesmo instante |
| `closeEffect` em `available`/`cooldown` | retorna `[]`; a função é **idempotente** |
| Reentrada durante a resolução | a fase já foi reservada antes de qualquer efeito; ver §4 |
| Cooldown zerado por purificação/consumo/evolução/boost | `closeEffect` sempre aplica o cooldown **integral**; `syncMonsterAbilityStates` preserva o estado |

---

## 3. `AbilityRuntimeState` campo a campo

Definição em `src/core/abilities/lifecycleTypes.ts`. Todos os campos são
serializáveis (JSON puro).

| Campo | Tipo | Quem escreve | Significado e uso |
|---|---|---|---|
| `unitId` | `string` | `abilityRegistry`/`syncMonsterAbilityStates` | `${definitionId}#${kind}`. Muda quando a forma evolui; **não** é identidade de preservação. |
| `abilityId` | `string` | `abilityRegistry` | `${familyId}#${kind}`. **Identidade lógica preservada entre evoluções** (§23). |
| `familyId` | `string` | `abilityRegistry` | Família evolutiva (id da forma base), via `getMonsterFamilyId` (`src/core/rules/selectionRules.ts`). |
| `kind` | `'primary' \| 'secondary' \| 'passive' \| 'reaction'` | `abilityRegistry` | Separa os limites e o comportamento de UI. |
| `ownerPlayerId` | `string` | `createRuntimeState` | Dono do relógio de turnos usado no cooldown. |
| `sourceMonsterInstanceId` | `string` | `createRuntimeState` | `instanceId` do monstro; estável entre evoluções. |
| `sourceMonsterDefinitionId` | `string` | `syncMonsterAbilityStates` | `definitionId` da forma atual; atualizado na evolução. |
| `phase` | `AbilityLifecyclePhase` | `beginActivation`, `closeEffect`, `tickOwnerTurnEnd`, `rollbackNoOpActivation` | Estado corrente (ver §1). |
| `activationId` | `string?` | `beginActivation` | `${unitId}:t${ownerTurnIndex}:n${totalActivations+1}`. Auditoria e vínculo de status. Limpo no rollback. |
| `activationOwnerTurn` | `number?` | `beginActivation` | Turno próprio em que a ativação começou. Base do `nextEligibleOwnerTurn` de efeitos pendentes. |
| `effectRemainingTurns` | `number` | `beginActivation`, `registerPendingEffect`, `tickOwnerTurnEnd`, `closeEffect` | Turnos próprios restantes do efeito durável. |
| `effectStartedOwnerTurn` | `number?` | `beginActivation` | Turno próprio de início do efeito; limpo no rollback. |
| `pendingEffectIds` | `string[]` | `beginActivation` (limpa), `registerPendingEffect`, `closeEffect`, `closeResolvedPendingEffects` | Ids lógicos de efeitos que só se aplicam em turno futuro (ex.: `next_turn_moves:<activationId>`). |
| `trackedStatusIds` | `string[]` | `beginActivation` (limpa), `trackAppliedStatus`, `closeEffectsForStatusIds` | Ids de `ActiveStatus` vinculados à ativação. Quando o último é **removido explicitamente** (purificação/eliminação), o efeito encerra; expiração natural é tratada pelo contador de efeito. |
| `cooldownTurns` | `number` | `abilityRegistry` (cópia), **reescrito por `beginActivation`** | Recarga **efetiva** gravada na ativação: `clamp(round(cooldownTurns da unidade × multiplicador do modo), 0, 10)`. É esse valor que `closeEffect`, o tick, a reserva de grupo e `toAbilityUiView` usam; permite calibrar por modo sem alterar a definição estática. |
| `remainingCooldown` | `number` | `beginActivation`, `closeEffect`, `tickOwnerTurnEnd`, `rollbackNoOpActivation` | Turnos próprios completos restantes de recarga. |
| `cooldownStartOwnerTurn` | `number?` | `beginActivation` (instantâneo), `closeEffect` (persistente) | Turno em que o cooldown passou a correr. **Guarda do "não conta o mesmo turno"** (`ownerTurnIndex > cooldownStartOwnerTurn`). |
| `nextEligibleOwnerTurn` | `number?` | `beginActivation`, `registerPendingEffect`, `closeEffect`, `rollbackNoOpActivation` | Espelho para UI. `beginActivation` grava `T + d + recarga efetiva` (persistente) ou `T + recarga efetiva + 1` (instantâneo); `closeEffect` grava `T_encerramento + c + 1`; `registerPendingEffect` grava `activationOwnerTurn + effectRemainingTurns + unit.cooldownTurns + 1` (definição estática). A fonte de verdade continua sendo `phase` + `remainingCooldown`. |
| `lastActivatedOwnerTurn` | `number?` | `beginActivation` | Último turno próprio com ativação; usado no limite por turno. **Não** é desfeito pelo rollback. |
| `lastEffectEndedOwnerTurn` | `number?` | `closeEffect` | Turno próprio do último encerramento. |
| `lastEffectEndReason` | `EffectEndReason?` | `closeEffect` | Motivo do último encerramento (ver §6). |
| `activationsThisChain` | `number` | `beginActivation` (zera ao mudar `chainId`), `rollbackNoOpActivation` | Ativações dentro da cadeia de resolução corrente. |
| `activationsThisOwnerTurn` | `number?` | `beginActivation` (zera ao mudar de turno), `rollbackNoOpActivation` | Ativações dentro do turno próprio corrente. |
| `lastChainId` | `string?` | `beginActivation` | Cadeia da última ativação; base do limite por cadeia. |
| `totalActivations` | `number` | `beginActivation`, `rollbackNoOpActivation` | Total histórico; entra no `activationId` e na telemetria. |
| `blockedActivations` | `number` | `markBlocked` | Total de tentativas bloqueadas. |
| `lastBlockReason` | `AbilityBlockReason?` | `markBlocked` | Motivo do último bloqueio; exposto na UI como `blockedReason`. |
| `effectDurationTurns` | `number` | `abilityRegistry`/`syncMonsterAbilityStates` | Espelho da duração definida. Na evolução, `sync` mantém `max(existente, nova)`. |

Campos que **não** existem no runtime e não devem ser inventados: contador de "turnos
restantes de proteção", timestamp de início, flag de "já castou nesta rodada". O relógio
é sempre o ledger do jogador.

---

## 4. Proteção contra reentrância

O motor é single-thread e determinístico, mas há reentrância **lógica**: aplicar dano pode
disparar `damage_taken`, que enfileira uma passiva, que aplica status, que pode encerrar
efeitos. As barreiras são:

1. **Reserva antes de resolver.** `evaluateActivation` é pura e só decide; `beginActivation`
   grava a fase de destino (`effect_active` ou `cooldown`) e os contadores **antes** de
   qualquer efeito ser aplicado (`src/core/abilities/lifecycleEngine.ts`). Uma
   segunda tentativa durante a resolução encontra a fase já ocupada.
2. **Uma ativação por cadeia e por turno.** `maxActivationsPerAction` e
   `maxActivationsPerTurn` valem 1 por padrão para secundárias e passivas; o teto efetivo
   por cadeia é `min(unit.maxActivationsPerAction, ctx.maxActivationsPerChain)`
   (`src/core/abilities/abilityRegistry.ts`, `src/core/abilities/lifecycleEngine.ts`). Como
   toda ação manual abre uma cadeia (`beginResolutionChain` com o `actionId`,
   `src/core/combat/battleEngine.ts`), gatilhos encadeados dentro da mesma ação não repetem
   a ativação.
3. **Fila limitada.** `processAbilityQueue` processa no máximo
   `MAX_ABILITY_QUEUE_STEPS = 40` itens (`src/core/combat/battleEngine.ts`),
   o que impede laço infinito de gatilhos.
4. **`closeEffect` idempotente.** Fora de `effect_active`/`closing`, retorna `[]` — chamar
   duas vezes não reinicia o cooldown duas vezes.
5. **Tick único.** Só `tickPlayerAbilityTurnEnd` chama `tickOwnerTurnEnd`
   (`src/core/combat/battleEngine.ts`), uma vez por turno próprio, sempre no fim.
6. **Fase transiente documentada.** `activating` existe como rótulo do contrato; a
   implementação prefere reservar direto para não persistir estado intermediário.

A ordem de resolução é determinística: monstros na ordem do array
`player.monsters`; fila de habilidades FIFO; sem `Math.random` no ciclo de vida.

---

## 5. Rollback de ativação sem efeito (no-op)

`rollbackNoOpActivation` (`src/core/abilities/lifecycleEngine.ts`) existe para não
cobrar recarga por uma ativação que não produziu nada (por exemplo, Escudo já no teto).

**O que restaura:**

- `phase = 'available'`, `remainingCooldown = 0`, `cooldownStartOwnerTurn = undefined`;
- `effectRemainingTurns = 0`, `effectStartedOwnerTurn = undefined`;
- `pendingEffectIds = []`, `trackedStatusIds = []`;
- `activationId = undefined`, `activationOwnerTurn = undefined`;
- `activationsThisChain` e `activationsThisOwnerTurn` decrementados (piso 0);
- `totalActivations` decrementado (piso 0);
- `nextEligibleOwnerTurn = undefined`;
- remove a reserva do grupo compartilhado **se** `sourceUnitId` for a própria unidade
  (`ledger.sharedCooldowns[grupo]`).

**O que não restaura:** `lastActivatedOwnerTurn`, `lastChainId`, `lastBlockReason`,
`blockedActivations`, `lastEffectEndedOwnerTurn`, `lastEffectEndReason`, `cooldownTurns`.
Consequência observável: como os contadores de cadeia/turno voltam a zero, a mesma passiva
pode ser reavaliada na mesma cadeia se o gatilho ocorrer de novo; o custo dessa
reavaliação é o limite da fila (§4, item 3).

**Onde é chamado hoje:** apenas no caminho de passivas
(`src/core/combat/battleEngine.ts`, quando `triggeredAny` é falso).

**Lacuna conhecida:** uma **secundária** cujo efeito não produz nada (Escudo no teto,
status imune, alvo já morto) **não** passa por rollback — o cooldown é cobrado normalmente.
O gancho existe e é exportado, mas não há chamada no caminho de
`processAbilityQueue`. Comportamento atual: custo integral; correção: **a medir**.

---

## 6. Encerramento de efeito (`closeEffect`)

`closeEffect` (`src/core/abilities/lifecycleEngine.ts`) faz, nesta ordem:

1. valida a fase (só `effect_active`/`closing`);
2. grava `phase = 'cooldown'`, zera `effectRemainingTurns`, limpa pendências e status rastreados;
3. registra `lastEffectEndedOwnerTurn` e `lastEffectEndReason`;
4. **inicia o cooldown integral**: `cooldownStartOwnerTurn = ownerTurnIndex`,
   `remainingCooldown = max(0, state.cooldownTurns || unit.cooldownTurns)` — usa a **recarga
   efetiva** gravada na ativação, com fallback para a definição estática; permite calibrar
   por modo sem alterar a definição;
5. recalcula `nextEligibleOwnerTurn = ownerTurnIndex + remainingCooldown + 1`;
6. emite `effect_ended` e, conforme o caso, `cooldown_started` ou `cooldown_ended`.

| `EffectEndReason` | Produzido por | Situação |
|---|---|---|
| `expiration` | `tickOwnerTurnEnd` | contador de efeito chegou a 0 no fim do turno próprio |
| `condition_met` | `processAbilityQueue`, `triggerPassiveEffects`, `closeResolvedPendingEffects` | efeito sem status rastreados, passiva sem efeito aplicável, ou bônus pendente já aplicado |
| `purified` | `closeEffectsForStatusIds` via `cleanse_status` | status removido por purificação |
| `target_eliminated` | `purgeEffectsForEliminatedPlayer` | alvo eliminado |
| `consumed`, `removed`, `destroyed`, `cancelled`, `replaced` | — | previstos no tipo; **sem produtor no motor nesta versão** |

Encerramento antecipado **nunca** devolve a habilidade a `available`: sempre cobra o
cooldown integral, mesmo com um turno de efeito.

---

## 7. Efeitos pendentes

O padrão "agenda agora, aplica depois" (`add_extra_moves` com `immediateMove: false`)
usa duas peças:

- `registerPendingEffect` (`src/core/abilities/lifecycleEngine.ts`) grava o id em
  `pendingEffectIds`, mantém `phase = 'effect_active'` e zera o cooldown;
- `closeResolvedPendingEffects` (`src/core/combat/battleEngine.ts`), no início do
  próximo turno do dono (que é o destinatário do bônus), remove os ids `next_turn_moves:`
  e encerra o efeito **somente** quando não restam status rastreados nem pendências.

Efeito prático: a habilidade fica indisponível durante o intervalo e o cooldown só começa
depois que o bônus é efetivamente creditado. Exemplo derivado do catálogo: a secundária de
Stormagon (`src/content/monsters/catalog.ts`) tem jogada imediata e jogada
agendada; a unidade é instantânea, mas o agendamento a mantém em `effect_active` até o
início do próximo turno do dono.

---

## 8. Evolução e identidade

`syncMonsterAbilityStates` (`src/core/abilities/abilityRegistry.ts`) é chamado em
`ensureMonsterAbilityStates` (`src/core/combat/battleEngine.ts`) e na evolução com
`previousDefinitionId` (`src/core/combat/battleEngine.ts`).

Ordem de busca do estado anterior:

1. por `unitId` exato (mesma forma);
2. por `familyId` + `kind` + `abilityId` quando houve evolução;
3. caso não encontre, cria estado novo `available`.

No reuso por família, o objeto é copiado (`...byFamily`) com `unitId` e
`sourceMonsterDefinitionId` atualizados e
`effectDurationTurns = max(anterior, novo)`. **Nada mais é reiniciado**: `phase`,
`remainingCooldown`, `effectRemainingTurns`, `cooldownStartOwnerTurn`, `activationId` e
contadores são preservados. Evoluir não cura recarga; Boost também não (só mana).

---

## 9. Serialização e auditoria

- `activationId` é determinístico (unit + turno + contador) e é gravado nos status
  aplicados e no `combatLog`, permitindo reconstruir a relação ativação → status.
- `LifecycleEvent` (`src/core/abilities/lifecycleTypes.ts`) é convertido em
  `CombatEventLog` por `logLifecycleEvents`
  (`src/core/combat/battleEngine.ts`): `ability_cast`, `effect_ended`,
  `cooldown_started`, `cooldown_ended`, `ability_blocked`.
- `toAbilityUiView` (`src/core/abilities/lifecycleEngine.ts`) é a projeção oficial
  para interface (`available`, `effect_active`, `cooldown`, `blocked`).
  `src/components/AbilityLifecyclePanel.tsx` lê `instance.abilityStates` diretamente e
  mostra fase, restante de efeito, recarga, uptime teórico, categoria e grupo. Atenção:
  `unit.theoreticalUptime` é calculado **antes** de overrides de cooldown (ver
  `docs/BUFF_UPTIME.md` §7.1).

---

## 10. Status de implementação

- **Implementado:** fases `available`/`effect_active`/`cooldown` persistidas, validação
  ordenada, reserva síncrona, tick único, `closeEffect` idempotente, rollback de passiva,
  efeitos pendentes, preservação por família na evolução, visão de UI.
- **Parcial:** `activating`/`closing` existem no tipo e não são gravadas; rollback não é
  aplicado a secundárias; `consumed`/`removed`/`destroyed`/`cancelled`/`replaced` não têm
  produtor.
- **Cobertura de teste:** `src/tests/cooldown.test.ts` cobre fases e transições (C1–C4),
  limite por cadeia (C5), bloqueio da secundária com primária seguindo (C11), evolução e
  boost preservando recarga (C13) e sistema desligado (C15). A suíte de cooldown tem 16
  testes, todos passando na verificação local.
- **A medir:** taxa real de ativações no-op de secundárias, frequência de `condition_met`
  em unidades de tabuleiro e efeito do rollback de passivas no ritmo de combate.
