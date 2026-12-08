# Sistema de Status

**Arquivo:** `docs/STATUS_SYSTEM.md`
**Contrato:** `src/core/rules/types.ts` (`StatusType`, `ActiveStatus`, `StatusDurationUnit`, `StatusStackPolicy`)
**Aplicação:** `applyStatusToPlayer` (`src/core/combat/battleEngine.ts`)
**Processamento:** `advanceTurn` e `processPerMoveStatuses` (`src/core/combat/battleEngine.ts`)

**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo), sem números de linha (o motor está em evolução).

Status são efeitos **por jogador**, não por monstro: vivem em
`PlayerBattleState.statuses` (`src/core/rules/types.ts`). A mesma lista alimenta dano
periódico, mitigação, controle e negação. Habilidades rastreiam os status que aplicaram
para encerrar o próprio efeito quando eles são removidos (ver §7).

> O sistema de cooldown que consome esses status é uma decisão da **TTApps**, **não é
> regra oficial do Plato** (`src/core/rules/types.ts`).

---

## 1. `ActiveStatus`

`src/core/rules/types.ts`.

| Campo | Tipo | Semântica |
|---|---|---|
| `id` | `string` | Gerado na aplicação (§5). Estável enquanto o status existir. |
| `type` | `StatusType` | Um dos 18 tipos (§2). |
| `category` | `StatusCategory?` | Derivada por `getStatusCategory` (`src/core/combat/battleEngine.ts`); não é escolhida pelo conteúdo. |
| `duration` | `number` | Unidades restantes; `-1` representa permanente na prática. Removido quando chega a `0`. |
| `durationUnit` | `StatusDurationUnit?` | Relógio da duração (§4). Default `owner_turns`. |
| `stackPolicy` | `StatusStackPolicy?` | Política de reaplicação (§3). Default `stack_up_to_cap`. |
| `dispellable` | `boolean?` | Default `true`; `false` protege da purificação. |
| `value` | `number` | Intensidade: dano/cura por tick, % de redução, cargas, etc. Default `3`. |
| `stacks` | `number` | Acúmulos atuais (começa em 1). |
| `maxStacks` | `number` | Teto de acúmulos; default `3` (`effect.maxStacks ?? 3`). |
| `sourcePlayerId` | `string` | Quem aplicou; usado para crédito de dano/cura. |
| `sourceMonsterId` | `string?` | `definitionId` do monstro de origem; sobrescrito em reaplicações. |

---

## 2. Tipos de status

`StatusType` (`src/core/rules/types.ts`). A categoria vem de
`getStatusCategory`; o "efeito no motor" indica o ponto que lê o status.

| `StatusType` | Categoria | Efeito no motor | Leitor principal |
|---|---|---|---|
| `burn` | `dot` | `value × stacks` de dano no início do turno do afetado | `src/core/combat/battleEngine.ts` |
| `poison` | `dot` | idem | idem |
| `curse` | `dot` | dano periódico idem **+20% fixos** no pool aditivo de dano recebido | `src/core/combat/battleEngine.ts` |
| `regen` | `hot` | `value × stacks` de cura no início do turno do afetado | `src/core/combat/battleEngine.ts` |
| `shield` | `buff` | tipo existe, mas **não é lido**: o escudo real é a reserva `PlayerBattleState.shield` | `applyShieldToPlayer`, `src/core/combat/battleEngine.ts` |
| `thorns` | `buff` | reflete `value × max(1, stacks)` ao atacante | `src/core/combat/battleEngine.ts` |
| `damage_reduction` | `buff` | reduz dano em `clamp(value, 0, 75)%`; decrementa se `durationUnit = attacks_received` | `src/core/combat/battleEngine.ts` |
| `damage_amp` | `buff` | no atacante, soma `clamp(value, 0, 100)%` ao pool aditivo (retornos decrescentes acima de +25%) | `src/core/combat/battleEngine.ts` |
| `sleep` | `cc` | no início do turno do afetado, pede `max(1, value)` jogadas removidas; duração forçada para 1 | `src/core/combat/battleEngine.ts` |
| `stun` | `cc` | idem `sleep` | idem |
| `silence` | `cc` | impede conjuração (fila de habilidades) e retém mana no custo; duração máx. 2 | `src/core/combat/battleEngine.ts` |
| `mana_block` | `debuff` | bloqueia ganho de mana por combinações; duração máx. 2 | `src/core/combat/battleEngine.ts` |
| `mana_drain` | `debuff` | subtrai `value` do mana de cada combinação; sem teto próprio nem imunidade | `src/core/combat/battleEngine.ts` |
| `evasion` | `buff` | evita o próximo ataque direto; consome 1 acúmulo por ataque e remove ao chegar a 0 | `src/core/combat/battleEngine.ts` |
| `confusion` | `cc` | **sem efeito mecânico próprio** hoje; conta como status negativo para `bonus_damage_per_status` | `src/core/combat/battleEngine.ts` |
| `immunity` | `buff` | anula completamente o dano recebido | `src/core/combat/battleEngine.ts` |
| `charge` | `buff` | tipo existe, mas **não é lido**: cargas reais ficam em `MonsterInstance.charges` via `add_charge` | `src/core/combat/battleEngine.ts` |
| `anti_heal` | `debuff` | reduz cura recebida em `clamp(value, 20, 70)%` (default 35) | `src/core/combat/battleEngine.ts` |

Categorias possíveis (`StatusCategory`): `dot`, `hot`, `buff`, `debuff`, `cc`, `special`
(`src/core/rules/types.ts`). `special` é o fallback de `getStatusCategory` e **não é
produzido** pelos 18 tipos atuais.

### 2.1 Uso real no catálogo

O catálogo atual aplica apenas: `burn`, `poison`, `curse`, `regen`, `thorns`,
`damage_reduction`, `anti_heal`, `sleep` e `confusion`
(grep de `status:` em `src/content/monsters/catalog.ts`).

Os tipos `silence`, `mana_block`, `mana_drain`, `stun`, `immunity`, `evasion`, `shield` e
`charge` têm suporte no motor e nos limites de CC, mas **nenhuma forma os aplica hoje**.
Cobertura de balanceamento para eles: **a medir**.

---

## 3. Políticas de acúmulo

Há duas noções distintas — não confundir:

- `AbilityStackingPolicy` (por unidade, `src/core/abilities/lifecycleTypes.ts`): metadado de auditoria
  (`no_stack`, `ignore_if_present`, `replace_if_stronger`, `max_value`,
  `stack_up_to_cap`). O registry grava `'no_stack'` por padrão
  (`src/core/abilities/abilityRegistry.ts`) e **o motor de combate não a lê**.
- `StatusStackPolicy` (por efeito, `src/core/rules/types.ts`): é a política
  **efetivamente aplicada** em `applyStatusToPlayer`.

Comportamento implementado (`src/core/combat/battleEngine.ts`), considerando que já existe um
status do mesmo `type` no alvo:

| `stackPolicy` | Duração | `stacks` | `value` | Retorno |
|---|---|---|---|---|
| `ignore_if_present` | inalterada | inalterado | inalterado | `null` (nada aplicado) |
| `replace` | `= requestedDuration` | `= 1` | `= effect.value ?? 3` | id existente |
| `extend_duration` | `min(max(requested, atual), requested + 2)` | inalterado | inalterado | id existente |
| `stack_up_to_cap` / `stack_intensity` / ausente | `min(max(atual, requested), requested + 2)` | `min(maxStacks, atual + 1)` | `max(atual, effect.value ?? 3)` | id existente |

Notas de precisão:

- O `maxStacks` usado no cap é o **da aplicação nova**, não o `maxStacks` já gravado no
  status. Reaplicações com `maxStacks` diferente podem reduzir o teto efetivo.
- `extend_duration` pode **encurtar** um status muito longo: com `atual = 5` e
  `requested = 1`, o resultado é `min(5, 3) = 3`. Só é alcançável quando a duração
  original supera `requested + 2`.
- Status novo (sem existente) sempre nasce com `stacks = 1`, `maxStacks = effect.maxStacks ?? 3`,
  `value = effect.value ?? 3`, `dispellable = effect.dispellable ?? true`.
- A busca por existente é **por `type`**, não por id nem por fonte. Logo existe no máximo
  **um status de cada tipo por jogador**; uma segunda fonte reaplica sobre o mesmo objeto e
  sobrescreve `sourcePlayerId`/`sourceMonsterId`.

---

## 4. Unidades de duração

`StatusDurationUnit` (`src/core/rules/types.ts`).

| Unidade | Quando decrementa | Onde | Observações |
|---|---|---|---|
| `owner_turns` (default) | início do turno do jogador afetado | `src/core/combat/battleEngine.ts` | remove quando `duration` chega a 0; `-1` permanece |
| `opponent_turns` | fim do turno de **qualquer outro** jogador | `src/core/combat/battleEngine.ts` | em duelo, decrementa uma vez por rodada; não afeta o jogador que encerrou o turno |
| `valid_moves` | a cada jogada válida do afetado | `processPerMoveStatuses`, `src/core/combat/battleEngine.ts` | só `burn`/`poison`/`curse` causam dano e `regen` cura; os demais tipos apenas decrementam |
| `attacks_received` | a cada ataque recebido | `src/core/combat/battleEngine.ts` | **apenas `damage_reduction` implementa**; outros tipos com essa unidade não decrementam |
| `permanent` | nunca | filtro `duration !== 0` | convenção: `duration = -1` |

O status `sleep`/`stun` tem a duração **forçada para 1** na aplicação
(`Math.max(1, Math.min(1, requestedDuration))`, `src/core/combat/battleEngine.ts`). Em termos
práticos: bloqueia a próxima janela de jogadas do afetado e desaparece.

---

## 5. Geração e rastreamento de ids

### 5.1 Id do status

```ts
// src/core/combat/battleEngine.ts
const occurrence = target.statuses.filter((s) => s.type === statusType).length;
const newStatus: ActiveStatus = {
  id: `st_${target.id}_${statusType}_${activationId ?? 'na'}_${occurrence}`,
  ...
};
```

- `target.id` → jogador afetado;
- `statusType` → tipo;
- `activationId` → `${unitId}:t${ownerTurnIndex}:n${totalActivations+1}`
  (`src/core/abilities/lifecycleEngine.ts`), ou `'na'` como fallback quando não há
  ativação associada (hoje os dois chamadores sempre passam um `activationId`);
- `occurrence` → quantos status do mesmo tipo já existiam (normalmente `0`, porque a
  criação só ocorre quando não há existente).

O id é determinístico e entra no `combatLog`; não há UUID nem `Date.now`.

### 5.2 Rastreamento por ativação

1. `beginActivation` limpa `trackedStatusIds` (`src/core/abilities/lifecycleEngine.ts`).
2. Cada `apply_status` bem-sucedido devolve o id (novo ou existente); o chamador acumula em
   `appliedStatusIds` (`src/core/combat/battleEngine.ts`, nos caminhos de habilidade e de passiva).
3. No fim da resolução, `trackAppliedStatus` copia os ids para `trackedStatusIds`
   (`src/core/abilities/lifecycleEngine.ts`).
4. `closeEffectsForStatusIds` (`src/core/combat/battleEngine.ts`) remove ids do conjunto quando o
   status correspondente é purificado ou o jogador é eliminado; se o conjunto esvaziar, o
   efeito encerra com o motivo recebido.

Consequências:

- Se dois efeitos rastreiam o **mesmo id** (reaplicação sobre o mesmo status), a remoção
  encerra os dois. O vínculo é por id, não por dono.
- Expiração natural do status **não** chama `closeEffectsForStatusIds`; o efeito da
  habilidade termina pelo próprio contador `effectRemainingTurns` no fim do turno do dono.
  Ou seja, a duração do status no alvo e a duração do efeito no dono são relógios
  diferentes (alvo × dono) e podem divergir.

---

## 6. Pipeline de aplicação

`applyStatusToPlayer` (`src/core/combat/battleEngine.ts`), em ordem:

1. **Guarda:** sem `effect.status` ou alvo eliminado → `null`.
2. **Negação de recurso:** para `mana_block`/`silence`, aplica `clampDenialDuration`
   (máx. 2) e consulta `canApplyResourceDenial`; se barrado, registra `cc_protected`,
   incrementa `stats.ccPrevented` e retorna `null`.
3. **Controle severo:** `sleep`/`stun` têm duração forçada para 1.
4. **Acúmulo:** localiza status do mesmo tipo e aplica a `stackPolicy` (§3).
5. **Criação:** monta `ActiveStatus` com id determinístico, categoria derivada e defaults.
6. **Ledger:** para `mana_block`/`silence`, chama `registerResourceDenial`, armando a
   imunidade do turno seguinte no ledger do **afetado**.
7. **Log:** `status_applied` com `effectRemaining`, origem e mensagem.

Antes disso, o alvo é escolhido pelo chamador: `effTarget === 'self' ? conjurador : alvo
primário` (habilidades, `src/core/combat/battleEngine.ts`) ou `effect.target === 'self' ? dono :
alvo primário` (passivas). Status nunca são aplicados a um `MonsterInstance`
individual.

### 6.1 Purificação

`cleanse_status` remove os tipos negativos com `dispellable !== false`
(`src/core/combat/battleEngine.ts`):

```ts
const negativeTypes = new Set([
  'burn', 'poison', 'curse', 'sleep', 'stun', 'silence',
  'mana_block', 'mana_drain', 'confusion', 'anti_heal',
]);
```

Depois chama `closeEffectsForStatusIds(..., 'purified')`, que cobra o cooldown integral de
quem aplicou. Buffs (`regen`, `thorns`, `damage_reduction`, `damage_amp`, `immunity`,
`evasion`, `charge`, `shield`) não são purificáveis por esse caminho.

---

## 7. Encerramento antecipado de efeito por remoção de status

| Gatilho | Motivo | Fluxo |
|---|---|---|
| `cleanse_status` do afetado | `purified` | remove status → `closeEffectsForStatusIds` → `closeEffect` |
| Eliminação do jogador afetado | `target_eliminated` | `purgeEffectsForEliminatedPlayer` limpa `statuses` e fecha efeitos |
| Efeito sem status rastreados ao fim da resolução | `condition_met` | `processAbilityQueue`/`triggerPassiveEffects` chamam `closeEffect` direto |
| Bônus pendente aplicado | `condition_met` | `closeResolvedPendingEffects` |

`consumed`, `removed`, `destroyed`, `cancelled` e `replaced` estão previstos no tipo
`EffectEndReason`, mas não têm produtor nesta versão.

---

## 8. Tetos e limites

| Limite | Valor | Onde |
|---|---|---|
| Escudo (reserva do jogador) | `rules.maxShieldCap`, default **24** | `src/core/combat/battleEngine.ts` |
| Decaimento de Escudo | **20%** (mínimo 1) no início do turno do dono, a partir da 1ª rodada completa | `src/core/combat/battleEngine.ts` |
| Eficácia de cura/escudo da Arena | 100% → piso 20% a partir da rodada 13 | `computeArenaHealShieldEffectivenessPct`, `src/core/combat/battleEngine.ts` |
| Duração de efeito por unidade | máximo **4** turnos próprios | `src/core/abilities/abilityRegistry.ts` |
| `maxEffectDuration` | `min(4, max(duração, 1))` | `src/core/abilities/abilityRegistry.ts` |
| Extensão de status por reaplicação | `requestedDuration + 2` | `src/core/combat/battleEngine.ts` |
| `maxStacks` default | **3** | `src/core/combat/battleEngine.ts` |
| `sleep` / `stun` | duração **1** | `src/core/combat/battleEngine.ts` |
| `mana_block` / `silence` | duração **2** | `CROWD_CONTROL_LIMITS`, `src/core/abilities/lifecycleTypes.ts` |
| `damage_reduction` | teto **75%** | `src/core/combat/battleEngine.ts` |
| `damage_amp` | teto **100%** | `src/core/combat/battleEngine.ts` |
| `anti_heal` | faixa **20–70%** | `src/core/combat/battleEngine.ts` |
| `curse` | **+20%** fixos no dano recebido (ignora `value`) | `src/core/combat/battleEngine.ts` |
| Status por tipo por jogador | **1** (busca por `type`) | `src/core/combat/battleEngine.ts` |

---

## 9. Interação com o ciclo de vida

- O status **não** é dono do cooldown: quem controla é `AbilityRuntimeState`.
- `effectDurationTurns` da unidade vem da **maior** duração entre os `apply_status`
  (`computeEffectDurationTurns`, `src/core/abilities/uptimeMath.ts`), inclusive
  quando a duração real do status no alvo é menor ou o status é purificado.
- `trackedStatusIds` é o elo para encerramento antecipado; sem ele, uma purificação não
  teria como iniciar o cooldown de quem aplicou.
- Efeito cujo único payload é de tabuleiro (`freeze_gems`, `lock_gems`,
  `create_board_markers`) conta duração em `computeEffectDurationTurns`, mas não gera
  status: a unidade encerra no fim da resolução com `condition_met`. Ver
  `docs/BUFF_UPTIME.md` §10, item 7.

---

## 10. Status de implementação

- **Implementado:** 18 tipos no contrato, 9 efetivamente usados pelo catálogo; categorias
  derivadas; 5 unidades de duração (com cobertura parcial de `attacks_received`); 5
  políticas de acúmulo de status; ids determinísticos; rastreamento por ativação;
  purificação com cooldown integral; tetos de escudo, duração, acúmulos e negação.
- **Parcial / cosmético:** `shield` e `charge` como `StatusType` não têm leitor (o escudo
  real é `PlayerBattleState.shield`; cargas ficam em `MonsterInstance.charges`);
  `confusion` não tem efeito mecânico; `attacks_received` só funciona em
  `damage_reduction`; `AbilityStackingPolicy` não é lida pelo combate.
- **Cobertura de teste:** `src/tests/cooldown.test.ts` C7 (controle coletivo e proteção),
  C8 (clamps de negação) e C16 (categorias de status); `src/tests/engine.test.ts` teste 17
  (sono bloqueando 1 jogada com piso 1 e `mana_block`) e teste 18
  (`durationUnit: 'valid_moves'`).
- **A medir:** duração média efetiva de status por partida, taxa de purificação, impacto
  de `curse`/`anti_heal` no dano e na cura, e comportamento de `confusion` quando receber
  efeito mecânico.
