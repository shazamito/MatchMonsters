# Sistema Universal de Cooldown Pós-Efeito

**Arquivo:** `docs/COOLDOWN_SYSTEM.md`
**Motor:** `ENGINE_VERSION = '3.0.0-cooldown'` (`src/core/combat/battleEngine.ts`)
**Ruleset:** `RULESET_VERSION = 'ttapps-classic-cooldown-v1'` (`src/core/combat/battleEngine.ts`)
**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo). Números de linha foram omitidos de propósito: o motor está em
evolução e o símbolo é o contrato estável.

> **Origem da decisão.** Todo este subsistema é uma decisão de design da **TTApps**,
> **não é regra oficial do Plato**. O próprio contrato de regras registra isso em
> `src/core/rules/types.ts` (`cooldownSystemEnabled`), e o `RULESET_VERSION`
> carrega o prefixo `ttapps-`. Nenhuma afirmação deste documento deve ser lida como
> regra oficial de torneio ou de plataforma.

---

## 1. O que o sistema faz

O motor antigo tratava habilidades como efeitos instantâneos: cumpriu o gatilho, resolveu,
acabou. O sistema universal acrescenta um **ciclo de vida** a cada unidade de habilidade
não-primária:

1. uma habilidade que produz efeito durável fica **indisponível durante todo o efeito**;
2. o **cooldown só começa quando o efeito termina**;
3. o cooldown é medido em **turnos próprios completos do dono** da habilidade;
4. dois monstros do mesmo jogador não podem alternar efeitos equivalentes (grupos compartilhados);
5. o controle coletivo (CC) tem limites cumulativos por turno e janela de proteção.

O objetivo é duplo: impedir que uma equipe mantenha cobertura permanente alternando
secundárias, e tornar o custo de cada habilidade explícito e auditável em vez de
"cast livre a cada mana cheia".

### 1.1 Unidades de habilidade

Toda forma do catálogo é convertida em até três unidades por
`getMonsterAbilityUnits` (`src/core/abilities/abilityRegistry.ts`):

| Unidade | `kind` | Gatilho típico | Cooldown | Limite por cadeia | Limite por turno |
|---|---|---|---|---|---|
| Primária | `primary` | `mana_full` | **0** (a mana é a recarga) | 99 | 99 |
| Secundária | `secondary` | `mana_full` | derivado/override | 1 | 1 |
| Passiva | `passive` | gatilho do catálogo | derivado/override | 1 | 1 |

A primária nunca é bloqueada pela secundária em recarga
(`src/core/abilities/lifecycleEngine.ts`): ela sempre resolve, desde que o dono
esteja vivo e a partida não tenha terminado. O custo da primária é a mana.

`MonsterInstance.abilityStates` guarda um `AbilityRuntimeState` por unidade derivada.
O comentário em `src/core/rules/types.ts` diz "não-primária", mas
`syncMonsterAbilityStates` (`src/core/abilities/abilityRegistry.ts`) itera
`unitDef.units`, que **inclui a primária**. Na prática existe um estado de runtime para a
primária também, sempre com `cooldownTurns = 0`.

---

## 2. Máquina de estados

```
   [available]
        │
        │ beginActivation()  ── duração > 0 ──────────────▶ [effect_active]
        │                                                        │
        │                                                        │ closeEffect()
        │                                                        │ (expiração, purificação,
        │                                                        │  consumo, remoção,
        │                                                        │  eliminação do alvo,
        │                                                        │  condição cumprida)
        │                                                        ▼
        └──────── beginActivation()  ── duração = 0 ──────▶ [cooldown]
                                                                 │
                                                                 │ tickOwnerTurnEnd()
                                                                 │ 1× por turno próprio,
                                                                 │ nunca no turno inicial
                                                                 ▼
                                            remainingCooldown == 0 ──▶ [available]
```

- `available`: pode ser ativada se a validação permitir.
- `effect_active`: efeito durável vigente; a habilidade está travada e **o cooldown não corre**.
- `cooldown`: recarga integral; o contador só cai em `tickOwnerTurnEnd`.
- `activating` e `closing` existem no tipo `AbilityLifecyclePhase`
  (`src/core/abilities/lifecycleTypes.ts`), mas **nunca são persistidas** pela
  implementação atual: `beginActivation` reserva o estado de forma síncrona
  (`effect_active` ou `cooldown`) e `closeEffect` grava `cooldown` diretamente. São fases
  transitórias do contrato, usadas como guarda conceitual contra reentrância
  (detalhes em `docs/ABILITY_LIFECYCLE.md`).

---

## 3. Ordem de validação da ativação

`evaluateActivation` (`src/core/abilities/lifecycleEngine.ts`) é **pura**: não muta
nada e devolve `{ allowed, reason?, detail? }`.

| # | Verificação | Condição de bloqueio | `reason` |
|---|---|---|---|
| 1 | Partida terminou | `ctx.gameFinished` | `game_finished` |
| 2 | Dono eliminado | `ctx.ownerEliminated` | `owner_eliminated` |
| 3 | **Primária** | — (retorna `allowed: true` imediatamente) | — |
| 4 | Silêncio | `ctx.silenced` e unidade não-primária | `silenced` |
| 5 | Efeito vigente | `phase === 'effect_active'` ou `'closing'` | `effect_active` |
| 6 | Recarga | `phase === 'cooldown' && remainingCooldown > 0` | `cooldown` |
| 7 | Limite por cadeia | mesma `chainId` e `activationsThisChain >= min(maxActivationsPerAction, ctx.maxActivationsPerChain)` | `already_activated_this_chain` |
| 8 | Limite por turno próprio | mesmo `lastActivatedOwnerTurn` e `activationsThisOwnerTurn >= maxActivationsPerTurn` | `activation_cap_reached` |
| 9 | Grupo compartilhado | grupo com `remainingCooldown > 0` e `sourceMonsterInstanceId` de **outro** monstro | `shared_cooldown` |
| 10 | — | liberado | — |

Observações de implementação:

- A primária **passa pelo teste de silêncio** porque o curto-circuito do passo 3 vem antes.
  Na prática o silêncio ainda a impede: `processAbilityQueue` descarta a conjuração de
  qualquer unidade se o jogador estiver silenciado
  (`src/core/combat/battleEngine.ts`) e `addManaToMonster` retém a mana no custo
  enquanto o silêncio durar (`src/core/combat/battleEngine.ts`). A validação é
  defesa em profundidade, não a única barreira.
- `ability_blocked` com `reason: 'condition_not_met'` existe no tipo
  (`src/core/abilities/lifecycleTypes.ts`), mas `evaluateActivation` não o devolve;
  o motor usa esse valor como fallback ao marcar bloqueios de passivas
  (`src/core/combat/battleEngine.ts`).
- Bloqueios são contabilizados em `blockedActivations`, `lastBlockReason` e
  `player.stats.abilityBlocks` (`markBlocked`, `src/core/abilities/lifecycleEngine.ts`).

---

## 4. Convenções temporais

### 4.1 O relógio é o turno próprio do dono

`PlayerAbilityLedger.ownerTurnIndex` (`src/core/abilities/lifecycleTypes.ts`)
incrementa **exclusivamente** em `beginOwnerTurn`
(`src/core/abilities/lifecycleEngine.ts`), chamado em dois pontos:

- criação da partida, para o primeiro jogador (`src/core/combat/battleEngine.ts`);
- `advanceTurn`, ao abrir o turno do próximo jogador vivo
  (`src/core/combat/battleEngine.ts`).

Nada mais incrementa esse índice. Gemas, cascatas, combos, jogadas extras, boosts,
evoluções e turnos do oponente **não** são tempo de cooldown.

### 4.2 Ponto único de decremento

`tickOwnerTurnEnd` (`src/core/abilities/lifecycleEngine.ts`) é o único lugar que
decrementa `remainingCooldown` e `effectRemainingTurns`. A regra do "mesmo turno" está
explícita no código:

```ts
// src/core/abilities/lifecycleEngine.ts
if (state.phase === 'cooldown') {
  if (
    state.cooldownStartOwnerTurn !== undefined &&
    ownerTurnIndex > state.cooldownStartOwnerTurn
  ) {
    state.remainingCooldown = Math.max(0, state.remainingCooldown - 1);
    if (state.remainingCooldown === 0) state.phase = 'available';
  }
}
```

Consequências diretas:

- um cooldown **nunca** desconta o turno em que começou a correr;
- `cooldownTurns = n` significa **n turnos próprios completos** de indisponibilidade;
- efeito durável: `cooldownTurns` começa no encerramento, então o ciclo completo até a
  próxima conjuração é `duração + cooldown` turnos próprios;
- efeito instantâneo: como o cooldown começa na própria resolução, a próxima conjuração
  possível é `cooldown + 1` turnos próprios depois.

### 4.3 Exemplo trabalhado — efeito persistente, duração 2, cooldown 3

Conjuração no turno próprio 1. Resultado: ativo nos turnos 1-2, recarga nos turnos 3-4-5,
disponível no turno 6.

| Turno próprio | Fase no início | `effectRemainingTurns` | `remainingCooldown` | Evento no fim do turno |
|---|---|---|---|---|
| 1 | `available` → `effect_active` (após conjurar) | 2 | 0 | efeito 2 → 1 |
| 2 | `effect_active` | 1 | 0 | efeito 1 → 0: `closeEffect('expiration')`, cooldown 3 inicia com `cooldownStartOwnerTurn = 2` |
| 3 | `cooldown` | 0 | 3 | 3 → 2 |
| 4 | `cooldown` | 0 | 2 | 2 → 1 |
| 5 | `cooldown` | 0 | 1 | 1 → 0: `available` + evento `cooldown_ended` |
| 6 | `available` | 0 | 0 | (pode conjurar novamente) |

`nextEligibleOwnerTurn` é gravado por `closeEffect` como `2 + 3 + 1 = 6`
(`src/core/abilities/lifecycleEngine.ts`).

### 4.4 Exemplo trabalhado — efeito instantâneo, cooldown 1

| Turno próprio | Fase no início | `remainingCooldown` | Evento no fim do turno |
|---|---|---|---|
| 1 | `available` → `cooldown` (após resolver) | 1 | sem decremento (turno inicial do cooldown) |
| 2 | `cooldown` | 1 | 1 → 0: `available` |
| 3 | `available` | 0 | (pode conjurar) |

Ou seja: cooldown 1 = **um turno próprio inteiro indisponível**, disponível no turno
seguinte — não no mesmo turno e não "meio turno depois".

### 4.5 Efeitos pendentes

Efeitos que só se aplicam em turno futuro (por exemplo
`add_extra_moves` com `immediateMove: false`) usam `registerPendingEffect`
(`src/core/abilities/lifecycleEngine.ts`): a unidade permanece em
`effect_active`, o cooldown é zerado e o encerramento acontece quando a penalidade/bônus
é efetivamente aplicado, em `closeResolvedPendingEffects`
(`src/core/combat/battleEngine.ts`). Isso é o que impede "agendar e já
recarregar".

---

## 5. Primária, secundária e passiva no fluxo real

`processAbilityQueue` (`src/core/combat/battleEngine.ts`) separa os payloads com base em
`PRIMARY_EFFECT_TYPES` (`src/core/abilities/uptimeMath.ts`):

1. avalia e ativa a **primária** (sempre permitida);
2. avalia a **secundária**; se bloqueada, registra log `ability_blocked` e **a primária
   segue normalmente**;
3. resolve os efeitos; efeitos da secundária só executam se `secondaryActivated` for
   verdadeiro (`src/core/combat/battleEngine.ts`);
4. ao final, se a secundária tem duração > 0, rastreia os status aplicados
   (`trackAppliedStatus`) e, se não houver status nem efeito pendente, encerra o efeito
   com `reason: 'condition_met'` (`src/core/combat/battleEngine.ts`).

Passivas seguem o mesmo desenho em `triggerPassiveEffects`
(`src/core/combat/battleEngine.ts`): cumprir o gatilho não basta; a unidade
precisa estar disponível, e a ativação é reservada antes de resolver os efeitos.

### 5.1 Uma cadeia de resolução = uma ação manual

`beginResolutionChain` (`src/core/abilities/lifecycleEngine.ts`) é chamado no início
de `applyBattleAction` com o `actionId` da ação (`src/core/combat/battleEngine.ts`).
É esse `chainId` que limita as ativações por cadeia para secundárias e passivas (padrão 1,
calibrável por `rules.maxAbilityActivationsPerChain`, sempre limitado pelo
`maxActivationsPerAction` da unidade); uma cascata ou um efeito disparado dentro da mesma
ação continua na mesma cadeia.

---

## 6. O que NÃO reduz cooldown

| Evento | Efeito no cooldown | Referência |
|---|---|---|
| Combinação / cascata / combo | nenhum | `advanceTurn` é o único chamador do tick |
| Jogada extra (`add_extra_moves`) | nenhum (não abre turno próprio) | `src/core/combat/battleEngine.ts` |
| Boost | nenhum; só concede mana | `src/core/combat/battleEngine.ts` |
| Evolução | nenhum; estado preservado por `abilityId` | `src/core/abilities/abilityRegistry.ts` |
| Turno do oponente | nenhum | tick usa o ledger do jogador que encerra o próprio turno |
| Purificação / consumo / remoção antecipada | **inicia o cooldown integral naquele momento** | `closeEffect`, `src/core/abilities/lifecycleEngine.ts` |
| Ação manual extra dentro do mesmo turno | nenhum | `beginOwnerTurn` não é chamado |

A única forma de reduzir cooldown é completar um turno próprio. `Date.now()` aparece
apenas em timestamps de log (`pushLog`), nunca na lógica de recarga.

**Desligamento explícito:** com `rules.cooldownSystemEnabled === false`, validação, tick,
reserva de grupo e rastreamento são pulados nos pontos de integração
(`src/core/combat/battleEngine.ts`). Esse caminho existe para
modos personalizados e não deve ser usado em partidas ranqueadas.

---

## 7. Integração no `battleEngine`

| Função | Papel no sistema |
|---|---|
| `createInitialBattleState` | cria/garante `abilityLedger` e entra no turno próprio 1 |
| `buildActivationContext` | monta `ActivationContext` (turno, cadeia, silêncio, eliminado, fim de jogo, multiplicador de recarga e teto por cadeia) |
| `logLifecycleEvents` | converte `LifecycleEvent` em `CombatEventLog` |
| `closeEffectsForStatusIds` | encerra efeito quando o status rastreado é removido |
| `triggerPassiveEffects` | porta de disponibilidade + rollback de passiva sem efeito |
| `applyStatusToPlayer` | limites de negação, imunidade e políticas de acúmulo |
| `processAbilityQueue` | separação primária × secundária e reserva imediata |
| `closeResolvedPendingEffects` | fecha efeito pendente após aplicar o bônus |
| `tickPlayerAbilityTurnEnd` | **único** ponto de tick por turno próprio |
| `purgeEffectsForEliminatedPlayer` | encerra efeitos vinculados a alvo eliminado |
| `advanceTurn` | tick de fim, troca de jogador, `beginOwnerTurn`, orçamento de jogadas |
| `computeMonsterCalculations` | pondera a secundária pelo duty cycle |

Todas as funções estão em `src/core/combat/battleEngine.ts`.

---

## 8. Determinismo e persistência

- Todo o estado é JSON puro: `AbilityRuntimeState`, `PlayerAbilityLedger`,
  `CrowdControlLedger` (`src/core/abilities/lifecycleTypes.ts`), armazenados em
  `MonsterInstance.abilityStates` e `PlayerBattleState.abilityLedger`
  (`src/core/rules/types.ts`).
- `cloneBattleState` usa `JSON.parse(JSON.stringify(state))`
  (`src/core/combat/battleEngine.ts`); nada no ciclo de vida depende de relógio
  de parede, ordem de propriedades ou `Math.random`.
- A aleatoriedade continua isolada no `SeededRNG`; o cooldown é puramente aritmético.
- `engineVersion` e `rulesetVersion` ficam no `BattleState`
  (`src/core/rules/types.ts`) para invalidar replays incompatíveis.

---

## 9. Pontos de extensão

| Necessidade | Onde mexer | Cuidado |
|---|---|---|
| Ajustar uma habilidade específica | `src/content/monsters/abilityTuningOverrides.ts` | exige `rationale`; nunca desligar o sistema |
| Mover efeito entre primária e secundária | `forcePrimaryStatuses` / `forceSecondaryEffectTypes` / `omitSecondary` no override | muda a identidade da forma; documentar |
| Nova categoria de poder | `AbilityPowerCategory` + `UPTIME_TARGETS` + `classifyEffect` + `classifyUnitCategory` + `derivedSharedGroup` | a categoria mais restritiva vence (`CATEGORY_PRIORITY`, `src/core/abilities/uptimeMath.ts`) |
| Novo grupo compartilhado | `SharedCooldownGroupId` + `derivedSharedGroup` | ver `docs/SHARED_COOLDOWNS.md` |
| Nova política de acúmulo por unidade | `AbilityUnitTuning.stackingPolicy` | a política efetiva de status é a do `AbilityEffectDef` |
| Expor estado na UI | `toAbilityUiView` (`src/core/abilities/lifecycleEngine.ts`) | `src/components/AbilityLifecyclePanel.tsx` lê `abilityStates` diretamente hoje |
| Telemetria | `collectRuntimeTelemetry` (`src/core/abilities/lifecycleEngine.ts`) | agregação histórica ainda não existe |

**Não faça:** iniciar cooldown no site de conjuração, decrementar fora de
`tickOwnerTurnEnd`, reiniciar `abilityStates` em evolução/boost, ou criar uma segunda
fonte de verdade para disponibilidade na UI.

### 9.1 Calibração por modo e pontas soltas

`MatchRulesConfig` (`src/core/rules/types.ts`) expõe três chaves de calibração, todas
consumidas pelo motor:

- **`secondaryCooldownMultiplier` / `passiveCooldownMultiplier`** — `buildActivationContext`
  (`src/core/combat/battleEngine.ts`) escolhe o multiplicador conforme o tipo da unidade
  (secundária × passiva) e o injeta em `ActivationContext.cooldownMultiplier`.
  `beginActivation` grava a recarga efetiva no runtime:

  ```
  recargaEfetiva = clamp(round(cooldownTurns × multiplicador), 0, 10)
  ```

  Em código: `Math.max(0, Math.min(10, Math.round(unit.cooldownTurns * multiplier)))`.
  Multiplicador ausente ou `≤ 0` cai para `1`. O valor é gravado em
  `AbilityRuntimeState.cooldownTurns` e usado no encerramento (`closeEffect`), no tick, na
  reserva de grupo e na UI (`toAbilityUiView`). Com `cooldownSystemEnabled: false`, o
  contexto força multiplicador `1`.
- **`maxAbilityActivationsPerChain`** — `evaluateActivation` aplica
  `min(unit.maxActivationsPerAction, ctx.maxActivationsPerChain ?? 99)`; o contexto recebe
  `rules.maxAbilityActivationsPerChain ?? 1`. O limite efetivo por cadeia nunca excede o da
  definição da unidade.

Continuam **pendentes**:

- `reservePendingMoveReduction` / `consumePendingMoveReduction` — API pronta, sem chamada no
  motor (ver `docs/CROWD_CONTROL.md`).
- `maxSevereControlUptime` — declarado em `CROWD_CONTROL_LIMITS`, sem verificação em
  runtime.

### 9.2 Documentos relacionados

- `docs/ABILITY_LIFECYCLE.md` — estado campo a campo, transições, reentrância e rollback.
- `docs/SHARED_COOLDOWNS.md` — grupos, reserva e tick.
- `docs/CROWD_CONTROL.md` — limites de CC e proteção.
- `docs/STATUS_SYSTEM.md` — status, durações e acúmulo.
- `docs/BUFF_UPTIME.md` — fórmulas, alvos e duty cycle.
- `docs/POWER_BUDGET.md` e `docs/ANTISTALLING.md` — orçamento de poder e camadas de
  combate ao stalling, que consomem as mesmas constantes.

---

## 10. Status de implementação

- **Implementado:** máquina de estados `available → effect_active → cooldown`, cooldown
  pós-efeito, tick único por turno próprio, validação ordenada, rollback de passiva sem
  efeito, grupos compartilhados e ledger de CC.
- **Reservado no contrato, não persistido:** `activating` e `closing`.
- **Consumido para calibração por modo:** `secondaryCooldownMultiplier` e
  `passiveCooldownMultiplier` (recarga efetiva gravada no runtime) e
  `maxAbilityActivationsPerChain` (teto por cadeia).
- **Pendente:** `reservePendingMoveReduction` / `consumePendingMoveReduction` (ver
  `docs/CROWD_CONTROL.md`) e `maxSevereControlUptime` (sem verificação em runtime).
- **Cobertura de teste:** `src/tests/cooldown.test.ts` cobre o ciclo completo (C1–C16):
  tabela temporal, instantâneo, efeito ativo, purificação, cadeia, grupo compartilhado,
  CC, clamps de negação, invariantes das 60 formas, identidade de família, integração com
  o motor, evolução/boost, `cooldownSystemEnabled=false` e helpers. A suíte de cooldown tem
  16 testes, todos passando na verificação local. `src/tests/engine.test.ts` cobre sono e
  `mana_block` (teste 17) e `valid_moves` (teste 18).
- **A medir:** uptime observado em partidas reais, taxa de bloqueio por grupo, impacto dos
  overrides de tanque no tempo de partida.
