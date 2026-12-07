# EVENT_RESOLUTION — Ordem de Resolução, Rastreabilidade e Trace de Animação

> Motor: [`src/core/combat/battleEngine.ts`](../src/core/combat/battleEngine.ts)
> (`applyBattleAction`, `resolveBoardCascades`, `processAbilityQueue`,
> `advanceTurn`). Reprodução no cliente:
> [`src/ui/useResolutionPlayback.ts`](../src/ui/useResolutionPlayback.ts).
> Versão: `3.0.0-cooldown`.

Uma **ação manual** (`SWAP_GEMS`, `EVOLVE_MONSTER`, `BOOST_MONSTER`) é resolvida
inteira de uma vez, de forma síncrona e determinística. O cliente recebe o estado
final **e** a trajetória (`resolutionTrace`) para animar.

---

## 1. Ordem canônica de uma ação

```
1. VALIDAÇÃO E IDEMPOTÊNCIA
2. CLONE + PRNG + NOVA CADEIA DE RESOLUÇÃO
3. TROCA (swap)  ─────────────────────────────► animação: swap
4. CASCATAS (loop até estabilizar) ───────────► animação: match, cascade, board
   4.1 detecção de combinações
   4.2 passivas de on_combo_cascade (cascata ≥ 2)
   4.3 jogada extra / Match Bonus
   4.4 marcadores do tabuleiro
   4.5 gravidade + reposição
   4.6 DISTRIBUIÇÃO DE RECURSOS (mana/frutas)
5. FILA DE HABILIDADES (até 40 passos) ───────► animação: cast, impact
   5.1 ativação da primária (sempre)
   5.2 ativação da secundária (se disponível)
   5.3 efeitos das unidades em ordem de declaração
   5.4 cascatas geradas por habilidade (volta ao passo 4)
6. STATUS POR JOGADA (valid_moves)
7. LIMITE DE AÇÕES MANUAIS POR TURNO
8. AVANÇO DE TURNO (se jogadas esgotadas)
   8.1 passivas de turn_end
   8.2 TICK DE COOLDOWN / EFEITOS DO DONO
   8.3 status de outros jogadores (opponent_turns)
   8.4 decoração do tabuleiro (frozen/locked/markers)
   8.5 rodada completa, desempate, pressão de arena
   8.6 novo dono do turno (beginOwnerTurn)
   8.7 decaimento de escudo, status owner_turns, eliminações
   8.8 passivas de turn_start
   8.9 modificadores de modo (tempestade, boss, anomalias)
   8.10 orçamento de jogadas + proteções anti-CC
   8.11 efeitos pendentes resolvidos → cooldown
   8.12 nova ActionWindow, moves sync, log turn_change
```

---

## 2. Passo 1 — Validação e idempotência

Na ordem, `applyBattleAction` rejeita (retornando `state` **inalterado**):

| Checagem | Motivo devolvido |
| :--- | :--- |
| `processedActionIds.includes(action.actionId)` | `Ação duplicada já processada.` |
| `state.status !== 'playing'` | `A partida não está em andamento.` |
| jogador inexistente/eliminado | `Participante inválido ou eliminado.` |
| `SURRENDER` / `SELECT_TARGET` têm fluxo próprio | (não exigem ser o turno ativo) |
| `activePlayer.id !== action.playerId` | `Não é o turno deste jogador.` |
| `nowMs` explícito > `actionWindow.deadlineAt` | `Tempo da jogada esgotado (janela expirada).` |
| `SWAP_GEMS` com `movesRemaining <= 0` | `Nenhuma jogada restante neste turno.` |
| `SWAP_GEMS` sem match válido | `Troca inválida…` |

**Nenhuma rejeição consome jogada, mana ou cooldown.** `SELECT_TARGET` não
consome jogada nem reinicia a janela de 25 s.

---

## 3. Passo 2 — Clone, PRNG e nova cadeia

```ts
const state = cloneBattleState(currentState);      // deep clone JSON
const rng = new SeededRNG(1);
rng.setState(state.rngState);                       // retoma o PRNG

const actorLedger = ensurePlayerAbilityLedger(actor.abilityLedger);
beginResolutionChain(actorLedger, action.actionId); // nova cadeia (§13)
state.resolutionTrace = [];                         // trajetória limpa
```

- **Uma ação manual = uma cadeia de resolução** (`currentChainId = actionId`).
  O limite de `maxActivationsPerAction` (1 por padrão) é reiniciado por cadeia.
- O `resolutionTrace` é **sempre** limpo no início da ação — ele descreve apenas
  a última ação resolvida.
- `state.version` é incrementado antes de qualquer mutação relevante; é a chave
  usada pela UI para saber que há uma nova resolução para reproduzir.

---

## 4. Passo 3 — Troca (`SWAP_GEMS`)

1. Consome 1 jogada (`movesRemaining -= 1`), incrementa
   `consumedMovesThisTurn` e `totalActionsExecutedThisTurn`.
2. Log `swap` **com `movesBefore`/`movesAfter`** — o id desse log vira o
   `parentEventId` das cascatas.
3. Troca as duas peças no clone do tabuleiro.
4. `pushTrace({ kind: 'swap', cells: [from, to], durationMs: 150 })`.

---

## 5. Passo 4 — Cascatas

`resolveBoardCascades(state, activePlayer, rng, abilityQueue, isPlayerSwapInitiated, actionId, parentEventId)`

```
depth = 0
while depth < MAX_CASCADE_DEPTH (25):
    matches = findMatches(board)
    if matches.length === 0: break
    depth += 1
    origin = (isSwap && depth === 1) ? 'natural_match' : 'cascade_match'
    ...
```

Ordem **dentro** de cada iteração:

1. **Traço** `match` para cada combinação (células codificadas, tamanho, forma,
   categoria, `durationMs = 220 + min(6, len) × 45`).
2. Se `depth > 1`: `combosTriggered += 1`, traço `cascade`, log `cascade`,
   **passivas `on_combo_cascade`** (enfileiradas).
3. **Jogada extra** por combinação de 4+ (`m.grantsExtraMove`):
   - `comboBonusEnabled = false` → no máximo **1** jogada extra por turno;
   - `comboBonusEnabled = true` → até `maxExtraMovesPerTurn = 4`.
   Log `extra_move` com `movesBefore`/`movesAfter`.
4. **Match Bonus** (somente com `comboBonusEnabled = true`): 5 peças → +5 PV;
   6+ peças → +5 PV e 5 de dano. Log `match_bonus`.
5. **Marcadores** nas peças removidas:
   - marcador de **outro** jogador → desarma e concede +2 de Escudo (`marker_interaction`);
   - `blessed` → +2 PV; `cursed`/`spore`/`bomb`/`countdown` → dano ao inimigo;
     `charged` → +1 de mana ao 1º monstro.
6. **Gravidade + reposição** (`removeTilesAndApplyGravity`).
7. **Traço `board`** com `encodeBoardForAnimation` (tabuleiro já estabilizado).
8. **Distribuição de recursos** (`distributeCollectedGems`) — passo 6.
9. Ao sair do loop: se não houver nenhum movimento válido, embaralha
   (`shuffleBoardUntilPlayable`) e loga `shuffle`.

**Contadores de custo:** profundidade máxima **25**; a fila de habilidades gerada
por cascatas respeita `MAX_ABILITY_QUEUE_STEPS = 40`.

---

## 6. Passo 4.6 / 5.4 — Distribuição de recursos

`distributeCollectedGems(state, player, collectedCounts, abilityQueue, origin,
actionId, cascadeIndex, parentEventId)`:

- Credita **somente** ao jogador ativo (isolamento de mana — nunca ao adversário).
- Loga `mana_gain` / `berry_gain` / `no_mana_match` com `beforeValue`,
  `afterValue`, `actingPlayerId`, `recipientPlayerId`, `reason` (`natural_match`,
  `cascade_match`, `skill_collect`, `skill_destroy`, `passive`, `boost`,
  `steal`), `cascadeIndex`, `parentEventId`.
- Aciona passivas de `on_match` / `on_berry_collect`.
- Cada monstro que enche a mana entra na `abilityQueue` **uma vez por
  enchimento** (com `carry_over`, a mana excedente pode enfileirar mais de uma).

---

## 7. Passo 5 — Fila de habilidades

`processAbilityQueue` é um laço determinístico:

```
while queue.length > 0 && processados < 40 && status === 'playing':
    item = queue.shift()
    se jogador eliminado → descarta
    se jogador silenciado → descarta (sem ativação, sem cooldown)
    monster.timesCast += 1 ; stats.abilitiesCast += 1
    stance = monster.stance || 'support'
```

Ordem por item:

1. **Primária**: `evaluateActivation` → `beginActivation` (log de ciclo de vida) →
   os efeitos primários resolvem. A primária **sempre** resolve (não tem cooldown).
2. **Secundária** (se existir e `cooldownSystemEnabled !== false`):
   - disponível → `beginActivation` → `secondaryActivated = true`, `stats.secondaryCasts++`;
   - indisponível → `markBlocked`, `stats.abilityBlocks++`, log
     **`ability_blocked`** com `effectRemaining`, `cooldownRemaining`,
     `cooldownTotal`; a primária segue normalmente.
3. Log `ability_cast` (com `activationId` da primária) e traço `cast`.
4. **Efeitos em ordem de declaração** de `def.ability.effects`:
   - `stanceOnly` incompatível com a postura → **pulado**;
   - efeito que não pertence ao conjunto primário **e** a secundária não ativou →
     **pulado**;
   - efeito secundário que não pertence ao conjunto secundário → pulado (proteção
     contra overrides).
5. Efeitos que modificam o tabuleiro (`convert_gems`, `destroy_region`,
   `collect_*`, `freeze/lock`, `markers`, `swap_board_positions`) marcam
   `boardModifiedBySkill = true` e **geram nova cascata** ao fim do item
   (chamada recursiva de `resolveBoardCascades` com
   `isPlayerSwapInitiated = false`, `parentEventId = castLogId`).
6. Fechamento: se a unidade é persistente e nenhum status/pendência foi
   registrado → `closeEffect(reason: 'condition_met')`; senão
   `trackAppliedStatus` mantém o efeito ativo.
7. `consecutiveDefensiveCasts` é atualizado (usado pela proteção anti-foco).

Cada efeito mecânico emite seus próprios logs (`damage`, `heal`, `shield`,
`status_applied`, `mana_gain`, `skill_destroy`, `skill_collect`, …) com
`parentEventId = castLogId` quando aplicável.

---

## 8. Passo 6 — Status por jogada

`processPerMoveStatuses` roda **depois** da fila de habilidades e antes do avanço
de turno:

- status com `durationUnit: 'valid_moves'` (`burn`/`poison`/`curse` → dano;
  `regen` → cura) disparam **uma vez por jogada válida**;
- decrementa `duration` em 1 e remove ao chegar a 0;
- `checkEliminationsAndVictory` é chamado ao final.

---

## 9. Passo 7/8 — Limite de ações e avanço de turno

- `maxManualActionsPerTurn = 8`: ao atingir, `movesRemaining = 0` (força o fim).
- Se `movesRemaining <= 0` → `advanceTurn`; senão → nova `ActionWindow` de 25 s
  (`turnStartedAt` renovado).

### 9.1 `advanceTurn` — ordem detalhada

| # | Ação | Detalhe |
| ---: | :--- | :--- |
| 1 | `temporaryMoveCapacityBonus = 0` | reseta bônus do dono que sai |
| 2 | Passivas `turn_end` | enfileiradas e resolvidas **antes** do tick |
| 3 | **`tickPlayerAbilityTurnEnd`** | único ponto de decremento de cooldown do motor: encerra efeitos que chegaram a 0 e decrementa recargas (nunca no turno em que começaram); grupos compartilhados idem |
| 4 | Status `opponent_turns` de outros jogadores | decrementa duração |
| 5 | Decoração do tabuleiro | `frozenTurns`, `lockedTurns`, `markerDuration` |
| 6 | Próximo jogador vivo | varre a `turnOrder` |
| 7 | `completedRounds += 1` | somente quando o ciclo dá a volta (`nextIdx <= prevIdx`) |
| 8 | Desempate por rodadas | se `completedRounds >= maxCompletedRounds` (24) |
| 9 | Pressão de arena | recalcula `arenaHealShieldEffectivenessPct`; log `arena_fatigue` |
| 10 | Troca de turno | `activePlayerIndex`, `turnNumber += 1`, contadores por turno zerados |
| 11 | **`beginOwnerTurn`** | `ownerTurnIndex += 1` → **relógio do cooldown** |
| 12 | Decaimento de escudo | 20% (`max(1, floor(escudo × 0,2))`) a partir da 1ª rodada |
| 13 | Status `owner_turns` | DoT/regen/sleep aplicam; duração decrementa; `sleep`/`stun` geram `ccBlockedMoves` |
| 14 | Eliminações | `checkEliminationsAndVictory` (e recursão se o ativo morreu) |
| 15 | Passivas `turn_start` | enfileiradas e resolvidas |
| 16 | Battle Royale | dano de tempestade a partir do turno 16 |
| 17 | Ataque de Boss | se o ativo for boss cooperativo |
| 18 | Anomalias | embaralhamento periódico |
| 19 | Limite absoluto | `turnNumber > maxTurnsLimit` (48) → desempate |
| 20 | Orçamento de jogadas | `base + bônus − CC`, com `planMoveReduction` (máx. 1 removida, piso 1) e `registerMoveReduction` (arma proteção do turno seguinte) |
| 21 | **Efeitos pendentes resolvidos** | `closeResolvedPendingEffects` → **só agora** o cooldown de uma jogada agendada pode começar |
| 22 | Nova `ActionWindow` | 25 s para a primeira ação do novo turno |
| 23 | `syncPlayerMoveAttributes`, `resolveEnemyTarget`, log `turn_change` | |

> **Ponto crítico para o sistema de cooldown:** o decremento acontece **apenas**
> no passo 3, uma vez por turno próprio, e o `ownerTurnIndex` só avança no passo
> 11. Cascatas, evoluções, boosts, turnos alheios e ações extras **não** mexem no
> relógio de cooldown.

---

## 10. Tetos e limites (todos verificados no código)

| Constante | Valor | Onde |
| :--- | ---: | :--- |
| `MAX_CASCADE_DEPTH` | 25 | `battleEngine.ts` |
| `MAX_ABILITY_QUEUE_STEPS` | 40 | `battleEngine.ts` |
| `TRACE_MAX_STEPS` | 160 | `battleEngine.ts` |
| `maxManualActionsPerTurn` | 8 | `MatchRulesConfig` |
| Jogadas extras por turno (normal) | 1 | `resolveBoardCascades` |
| Jogadas extras por turno (Match Bonus) | 4 (`maxExtraMovesPerTurn`) | `MatchRulesConfig` |
| `maxTurnsLimit` | 48 | `MatchRulesConfig` |
| `maxCompletedRounds` | 24 | `MatchRulesConfig` |
| `maxEffectDuration` | 4 turnos próprios | `abilityRegistry` |
| `maxShieldCap` | 24 | `MatchRulesConfig` |
| `maxBerriesCap` | 20 | `MatchRulesConfig` |

---

## 11. Rastreabilidade de eventos (`CombatEventLog`)

### 11.1 Id

```ts
id = `log_${state.version}_seq${N}`
```

`N` é derivado do último id (`_seq(\d+)$`) ou de `combatLog.length + 1`. O log é
truncado em **180** entradas (`combatLog.shift()`), então ids antigos somem.

### 11.2 Campos de correlação

| Campo | Papel |
| :--- | :--- |
| `actionId` | id da `GameAction` que originou o evento (cadeia de resolução) |
| `cascadeIndex` | profundidade da cascata (1 = combinação da troca) |
| `parentEventId` | id do evento pai: log `swap` para cascatas; log `ability_cast` para efeitos de habilidade |
| `sourcePlayerId` / `actingPlayerId` / `recipientPlayerId` | autoria e destino |
| `sourceMonsterId` / `recipientMonsterId` / `monsterId` | criatura envolvida (`definitionId`) |
| `beforeValue` / `afterValue` | deltas de PV, mana, frutas, escudo |
| `movesBefore` / `movesAfter` | deltas de jogadas |
| `tileCount`, `resourceType`, `reason` | contexto de recurso/tabuleiro |
| `abilityId`, `abilityUnitId`, `activationId` | identidade da unidade e da ativação |
| `effectRemaining`, `cooldownRemaining`, `cooldownTotal` | estado de cooldown no momento |
| `effectEndReason` | `expiration`, `consumed`, `purified`, `destroyed`, `removed`, `cancelled`, `target_eliminated`, `condition_met`, `replaced` |

### 11.3 Tipos de evento

Já existentes antes da 3.0.0: `swap`, `match`, `cascade`, `extra_move`,
`match_bonus`, `mana_gain`, `berry_gain`, `no_mana_match`, `skill_destroy`,
`skill_collect`, `ability_cast`, `passive_triggered`, `damage`, `heal`, `shield`,
`status_applied`, `evolve`, `boost`, `shuffle`, `turn_change`, `timer_expired`,
`boss_phase`, `anomaly`, `arena_fatigue`, `marker_interaction`, `elimination`,
`game_over`.

Adicionados na 3.0.0: **`ability_blocked`, `effect_applied`, `effect_ended`,
`cooldown_started`, `cooldown_ended`, `ability_ready`, `cc_protected`**.

> ⚠️ `effect_applied` e `ability_ready` existem no tipo, mas **nenhum ponto do
> motor os emite** hoje; `logLifecycleEvents` só trata `activated`, `effect_ended`,
> `cooldown_started`, `cooldown_ended` e `blocked` (este último vindo de outro
> caminho). Ver KNOWN_ISSUES.md.

---

## 12. `resolutionTrace` — passos de animação

### 12.1 Estrutura

```ts
interface ResolutionStep {
  index: number;              // monotônico dentro da ação (0..n)
  kind: 'swap' | 'match' | 'cascade' | 'board' | 'cast' | 'impact' | 'status' | 'banner';
  cascadeIndex?: number;
  cells?: number[];           // row * cols + col
  length?: number;            // tamanho da combinação
  shape?: MatchShape;
  category?: GemCategory;
  boardEncoding?: string;     // "categorias|decoração"
  label?: string;
  actorId?: string;
  targetId?: string;
  amount?: number;
  element?: GemCategory;
  durationMs?: number;        // duração sugerida da etapa
}
```

`boardEncoding`: 1 caractere por célula para categoria (`f` fogo, `w` água,
`t` natureza, `e` elétrico, `p` psíquico, `b` fruta) + `|` + 1 caractere por
célula de decoração (`0` livre, `F` congelada, `L` selada, `M` marcador).
Prioridade de decoração: `L > F > M`.

### 12.2 Significado de cada `kind`

| `kind` | Emitido quando | O que o cliente faz |
| :--- | :--- | :--- |
| `swap` | troca aplicada | consome tempo (`durationMs`), sem efeito visual próprio hoje |
| `match` | cada combinação detectada | destaca `cells`, mostra banner pela `length` (3, 4, 5, 6+) |
| `cascade` | a partir da 2ª profundidade | banner `CASCATA ×(n−1)` |
| `board` | após gravidade/reposição | substitui o tabuleiro exibido pelo snapshot codificado |
| `cast` | conjuração de habilidade | banner de conjuração no lado do `actorId` |
| `impact` | dano/cura pontual | texto flutuante no lado do `targetId` |
| `status` | **nunca emitido** | — |
| `banner` | **nunca emitido** | — |

### 12.3 Consumo pelo cliente

`useResolutionPlayback(state, localPlayerId, speed)`:

- Chave de reprodução: `${state.version}:${state.actionHistory.length}` — uma
  reprodução por ação resolvida.
- `speed`: `1` normal, `1.6` rápido, `0` = movimento reduzido (vai direto ao
  estado final, com flash curto).
- Cada etapa dura `durationMs × (1 / max(0,5; speed))`.
- **Teto de 3.200 ms** para o total; etapas cujo início passaria do teto são
  descartadas.
- Um novo estado **cancela** a reprodução anterior e salta para o fim.
- `decodeBoardEncoding` usa **apenas** a parte de categorias (a decoração
  `F/L/M` é ignorada na animação hoje).

### 12.4 O que a trace garante (e o que não garante)

**Garante:** determinismo visual (mesma trace ⇒ mesma animação), ordem causal
(`index`), agrupamento por cascata (`cascadeIndex`), e o tabuleiro intermediário
após cada queda.

**Não garante:** posições de queda individuais (não há animação por peça), dano
por etapa (apenas `impact` agregado), estados de cooldown (esses vêm do snapshot
de `abilityStates`, não da trace) e eventos `status`/`banner`.

---

## 13. Exemplo de sequência (trace)

Ação: `SWAP_GEMS` que forma uma combinação de 4 e gera 1 cascata, enchendo a mana
de `ignix`:

```
index 0  swap     cells:[r1c2, r2c2]                      150 ms
index 1  match    cascadeIndex 1, length 4, cells:[...]    400 ms   (220 + 4×45)
index 2  board    boardEncoding "fwetp...|0000F..."        260 ms
index 3  match    cascadeIndex 2, length 3, cells:[...]    355 ms   (220 + 3×45)
index 4  cascade  cascadeIndex 2                           340 ms
index 5  board    boardEncoding ...                        260 ms
index 6  cast     label "Ignix · Chama Ardente"            520 ms
index 7  impact   target "inimigo", amount 10              240 ms   (cura usa 220)
```

Logs correspondentes: `swap` (id `log_v_seq1`) → `match`/`extra_move` →
`cascade` (`parentEventId = swap`) → `ability_cast` (`actionId`) →
`cooldown_started` / efeitos.

---

## 14. Lacunas conhecidas

1. **`status` e `banner` nunca são emitidos** — a UI tem os dois `kind` mapeados no
   tipo, mas o motor não os produz.
2. **A trace é sobrescrita a cada ação** (`state.resolutionTrace = []`). Não há
   histórico de traces; replays dependem de reexecução.
3. **`actorId`/`targetId` são `playerId`**, não `monsterId` — a animação não
   distingue qual monstro do time conjurou.
4. **Sem animação de queda por peça**; o cliente troca o tabuleiro inteiro no
   passo `board`.
5. **`decodeBoardEncoding` ignora decoração** (`F`/`L`/`M`): peças congeladas,
   seladas e marcadores não são diferenciadas durante a animação.
6. **Cobertura de teste parcial**: o teste **C14** valida que a trace contém
   `swap`, `match` e `board`, que a combinação tem ≥ 3 células e que
   `boardEncoding` é decodificável. **Não** há teste para `cast`, `impact`,
   `cascadeIndex` encadeado, nem para o limite `TRACE_MAX_STEPS`.
