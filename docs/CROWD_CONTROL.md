# Controle Coletivo (Crowd Control)

**Arquivo:** `docs/CROWD_CONTROL.md`
**Contrato:** `CrowdControlLedger` e `CROWD_CONTROL_LIMITS` (`src/core/abilities/lifecycleTypes.ts`)
**Motor:** `planMoveReduction`, `registerMoveReduction`, `beginOwnerTurn`, `clampDenialDuration`, `canApplyResourceDenial`, `registerResourceDenial` (`src/core/abilities/lifecycleEngine.ts`)
**Integração:** `advanceTurn` e `applyStatusToPlayer` (`src/core/combat/battleEngine.ts`)

**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo), sem números de linha (o motor está em evolução).

O subsistema de CC existe para impedir **CC lock**: perda total de agência por acúmulo de
sono, atordoamento, silêncio e bloqueio de mana vindos de várias fontes. Ele é global por
jogador — não por monstro — e compartilhado entre todas as fontes aliadas.

> Assim como o cooldown pós-efeito, estes limites são uma decisão de design da **TTApps**,
> **não são regra oficial do Plato** (`src/core/rules/types.ts`).

---

## 1. O que conta como controle

| Status | Categoria | Efeito prático | Limite aplicado |
|---|---|---|---|
| `sleep` | `cc` | remove jogadas do afetado no início do turno dele | duração forçada para 1; máx. 1 jogada removida/turno; proteção no turno seguinte |
| `stun` | `cc` | idem `sleep` | idem |
| `silence` | `cc` | impede conjuração e retém mana no custo | duração máx. 2; imunidade de 1 turno após aplicar |
| `mana_block` | `debuff` | impede ganho de mana por combinações | duração máx. 2; imunidade de 1 turno após aplicar |
| `mana_drain` | `debuff` | reduz o mana de cada combinação | sem teto próprio, sem janela de imunidade |
| `anti_heal` | `debuff` | reduz cura recebida | sem teto de duração, sem janela de imunidade |
| `confusion` | `cc` | sem efeito mecânico hoje | nenhum limite específico |

`canApplyResourceDenial` (`src/core/abilities/lifecycleEngine.ts`) só examina `mana_block` e `silence`;
`mana_drain` e `anti_heal` são aceitos na assinatura, mas sempre retornam `allowed: true`.
`registerResourceDenial` também só arma janelas para os dois primeiros.

---

## 2. Constantes

`CROWD_CONTROL_LIMITS` (`src/core/abilities/lifecycleTypes.ts`):

| Constante | Valor | Uso no motor |
|---|---|---|
| `maxMovesRemovedPerTurn` | **1** | orçamento cumulativo por turno próprio (`planMoveReduction`) e teto de reservas pendentes |
| `minMovesAfterControl` | **1** | piso absoluto de jogadas após controle |
| `maxManaBlockTurns` | **2** | `clampDenialDuration('mana_block', …)` |
| `maxSilenceTurns` | **2** | `clampDenialDuration('silence', …)` |
| `maxSevereControlUptime` | **0,2** | **declarado e não lido** pelo motor nesta versão |

`maxSevereControlUptime` coincide com o alvo de uptime da categoria `control` em
`UPTIME_TARGETS` (`src/core/abilities/uptimeMath.ts`), mas não há verificação
explícita de cobertura de controle severo em partida. A contenção vem do limite de 1
jogada/turno e da proteção do turno seguinte. Verificação em produção: **a medir**.

---

## 3. O ledger de CC

`CrowdControlLedger` fica em `PlayerAbilityLedger.crowdControl`
(`src/core/abilities/lifecycleTypes.ts`).

| Campo | Tipo | Escrito por | Semântica |
|---|---|---|---|
| `lastReductionOwnerTurn` | `number?` | `registerMoveReduction` | último turno próprio em que o jogador perdeu jogada |
| `protectedOwnerTurn` | `number?` | `registerMoveReduction` / `beginOwnerTurn` | turno em que o jogador está **protegido** contra nova redução; limpo quando `ownerTurnIndex` o ultrapassa |
| `reductionsOnCurrentOwnerTurn` | `number` | `beginOwnerTurn` (zera), `registerMoveReduction` (soma) | reduções já aplicadas no turno corrente; base do orçamento de 1 |
| `lastManaBlockOwnerTurn` | `number?` | `registerResourceDenial` | último turno com bloqueio de mana aplicado |
| `lastSilenceOwnerTurn` | `number?` | `registerResourceDenial` | último turno com silêncio aplicado |
| `manaBlockImmuneUntilOwnerTurn` | `number?` | `registerResourceDenial` | enquanto `ownerTurnIndex <=` este valor, novo bloqueio é negado |
| `silenceImmuneUntilOwnerTurn` | `number?` | `registerResourceDenial` | idem para silêncio |
| `pendingReductionReservations` | `number` | `beginOwnerTurn` (zera), `reservePendingMoveReduction` | reservas para efeitos pendentes; **API existe, sem chamada no motor** (§7) |

O ledger é **por jogador**: os dois monstros da mesma equipe escrevem no mesmo
`crowdControl`. É por isso que o limite é cumulativo entre fontes.

---

## 4. Ordem de aplicação no turno

Tudo acontece em `advanceTurn` (`src/core/combat/battleEngine.ts`), nesta ordem:

| # | Etapa | Efeito |
|---|---|---|
| 1 | `beginOwnerTurn(activeLedger)` | incrementa `ownerTurnIndex`, zera `reductionsOnCurrentOwnerTurn` e `pendingReductionReservations`, limpa proteção vencida |
| 2 | Processamento de status | `sleep`/`stun` somam `max(1, value)` em `ccBlockedMoves`; duração `owner_turns` decrementa |
| 3 | Cálculo de jogadas base | `baseCapacity + nextTurnBonusMoves` |
| 4 | `planMoveReduction` | decide `allowed` (0 ou 1) e motivo |
| 5 | Log `cc_protected` | quando a proteção coletiva impediu a perda |
| 6 | `registerMoveReduction` | contabiliza e arma `protectedOwnerTurn = turno + 1` |
| 7 | Jogadas efetivas | `max(minMovesAfterControl, rawMoves − allowed)` |
| 8 | `closeResolvedPendingEffects` | fecha efeito de bônus agendado já creditado |

Observação: a duração do status é decrementada **antes** da decisão de bloquear. Se a
proteção impedir a redução, o status é consumido do mesmo jeito — o CC é "desperdiçado".

---

## 5. `planMoveReduction` em detalhe

`src/core/abilities/lifecycleEngine.ts`.

```ts
if (requested === 0) return { allowed: 0, ... };

if (cc.protectedOwnerTurn === ownerTurnIndex) {
  return { allowed: 0, protectedByGuard: true, ... };
}

const availableBudget =
  Math.max(0, CROWD_CONTROL_LIMITS.maxMovesRemovedPerTurn - alreadyApplied);
const floorBudget =
  Math.max(0, baseMoves - CROWD_CONTROL_LIMITS.minMovesAfterControl);
const allowed = Math.min(requested, availableBudget, floorBudget);
```

| Situação | `requested` | `availableBudget` | `floorBudget` | `allowed` |
|---|---|---|---|---|
| 2 jogadas, 1ª fonte de sono (valor 1) | 1 | 1 | 1 | **1** |
| 2 jogadas, sono com `value = 3` | 3 | 1 | 1 | **1** (`clamped`) |
| 2 jogadas, segunda fonte no mesmo turno | 1 | 0 | 1 | **0** (`protectedByGuard`) |
| 1 jogada de base, sono | 1 | 1 | 0 | **0** |
| turno protegido | 1 | 1 | 1 | **0** (`protectedByGuard`) |

O resultado também informa `requested`, `protectedByGuard`, `clamped` e `reason`; o motor
usa `reason` na mensagem de `cc_protected` e incrementa `stats.ccPrevented`.

---

## 6. Ciclo de proteção — tabela trabalhada

Cenário: 2 jogadas base (`DEFAULT_CLASSIC_RULES.movesPerTurn`), sono com `duration: 1` e
`value: 1` — exatamente o que a secundária de Dreamlet aplica
(`src/content/monsters/catalog.ts`). Uma aplicação de sono chega antes de `T` e
outra antes de `T+1`; antes de `T+2` não há nova aplicação.

| Turno próprio do afetado | Proteção ativa no início? | `requested` | `allowed` | Jogadas efetivas | Estado após o turno |
|---|---|---|---|---|---|
| `T` | não | 1 | **1** | 1 | `reductions = 1`, `protectedOwnerTurn = T+1` |
| `T+1` | **sim** (`protectedOwnerTurn === T+1`) | 1 | **0** | 2 | `register(0)` não faz nada; proteção permanece `T+1` |
| `T+2` | não (limpa em `beginOwnerTurn`) | 0 | 0 | 2 | ledger limpo |

Leitura: sofrer controle **arma** um turno de proteção; a proteção não se renova sozinha e
não acumula. Um novo CC no turno protegido é registrado como `cc_protected` e o status é
removido normalmente.

### 6.1 Duas fontes no mesmo turno

Se duas fontes de sono chegarem ao mesmo turno do afetado — por exemplo, dois oponentes
distintos em FFA, que têm ledgers de grupo separados — as duas tentativas passam pelo
ledger **do afetado**:

1. a primeira é resolvida: `allowed = 1`;
2. a segunda encontra `availableBudget = 0` → `allowed = 0`, `protectedByGuard = true`;
3. `registerMoveReduction(0)` não altera o ledger.

O limite é **cumulativo no turno**, não por fonte.

---

## 7. Reservas pendentes

`reservePendingMoveReduction` / `consumePendingMoveReduction`
(`src/core/abilities/lifecycleEngine.ts`) existem para o caso de um efeito
agendado que só vai remover jogadas no turno seguinte — a reserva impediria que outra
fonte consumisse o orçamento antes.

Estado atual:

- são **exportadas e importadas** por `src/core/combat/battleEngine.ts,61`, mas **não há chamada** em
  nenhum caminho do motor (grep em `src/` encontra apenas definição, reset em
  `beginOwnerTurn` e o import);
- `beginOwnerTurn` **zera** `pendingReductionReservations` no início de cada turno
  (`src/core/abilities/lifecycleEngine.ts`), o que esvaziaria reservas feitas para um turno futuro;
- `reservePendingMoveReduction` limita a reserva a `maxMovesRemovedPerTurn` (1).

Portanto: a infraestrutura está pronta, mas a integração com efeitos pendentes está
**pendente de implementação**. Comportamento em partidas: **a medir** após a fiação.

---

## 8. Bloqueio de mana e silêncio

### 8.1 Tetos

`clampDenialDuration` (`src/core/abilities/lifecycleEngine.ts`):

```ts
cap = status === 'mana_block'
  ? CROWD_CONTROL_LIMITS.maxManaBlockTurns   // 2
  : CROWD_CONTROL_LIMITS.maxSilenceTurns;    // 2
return Math.max(1, Math.min(cap, requestedTurns));
```

Pedido 0 vira 1; pedido 5 vira 2. Não existe `mana_block`/`silence` de 3+ turnos.

### 8.2 Janela de imunidade

`registerResourceDenial` grava `...ImmuneUntilOwnerTurn = ownerTurnIndex + 1` no ledger do
**afetado**; `canApplyResourceDenial` nega quando `ownerTurnIndex <= immuneUntil`.

| Índice do afetado na nova tentativa | `ownerTurnIndex <= immuneUntil`? | Resultado |
|---|---|---|
| `T` (mesmo turno da aplicação) | sim | negado (`cc_protected`) |
| `T+1` | sim | negado |
| `T+2` | não | permitido |

Na prática: depois de um bloqueio de mana ou silêncio, a fonte seguinte precisa esperar o
afetado passar por **dois** inícios de turno próprio. Combinado ao teto de 2 turnos, isso
impede cobertura contínua por reaplicação.

### 8.3 Efeitos no motor

- `mana_block`: `distributeCollectedGems` descarta o ganho de mana de cada elemento e loga
  `no_mana_match` com a mensagem de bloqueio (`src/core/combat/battleEngine.ts`).
- `silence`: `processAbilityQueue` ignora a conjuração e `addManaToMonster` retém a mana no
  custo sem disparar habilidade (ambos em `src/core/combat/battleEngine.ts`).
- Ambos são aplicados por `applyStatusToPlayer`, que também incrementa `stats.ccPrevented`
  quando a proteção barra a aplicação.

---

## 9. Grupo compartilhado `cc_action_reduction`

Toda unidade de categoria `control` recebe automaticamente o grupo
`cc_action_reduction` (`derivedSharedGroup`, `src/core/abilities/uptimeMath.ts`).
A reserva é feita no início da ativação e dura **duração + cooldown − 1** no caso
persistente (ou **cooldown**, no instantâneo), liberando no mesmo turno em que a fonte
volta a ficar disponível (`src/core/abilities/lifecycleEngine.ts`).

Exemplo derivado (Dreamlet, secundária de sono: duração 1, cooldown 4, total 4):

| Momento | `remainingCooldown` do grupo no início do turno | Quem pode ativar |
|---|---|---|
| `T` (ativação) | 4 | a fonte (já reservou) |
| `T+1` | 4 | ninguém: fonte em recarga (4t), concorrentes no grupo |
| `T+2` | 3 | ninguém: fonte em recarga (3t) |
| `T+3` | 2 | ninguém: fonte em recarga (2t) |
| `T+4` | 1 | ninguém: fonte em recarga (1t) |
| `T+5` | grupo removido | todos (a fonte também fica disponível aqui) |

A fonte é isenta da própria reserva porque a comparação é por `sourceMonsterInstanceId`
(unidades do mesmo monstro não se bloqueiam; ver `docs/SHARED_COOLDOWNS.md` §5.1). Com a
fórmula atual (`duração + cooldown − 1`), grupo e fonte liberam no mesmo turno; a isenção
serve para evitar bloqueio duplo, não para antecipar recast. Detalhes e tabela completa em
`docs/SHARED_COOLDOWNS.md`.

No catálogo atual, `sleep` só é produzido pela família Dreamlet (Dreamlet e Hypnox — ambas
com duração 1 e valor 1); `stun` não é usado. Um exemplo de duas fontes de controle
alternando é, portanto, **hipotético** até entrarem novas formas com sono, atordoamento ou
redução de jogadas.

---

## 10. Racional anti-CC-lock

Quatro camadas independentes:

1. **Orçamento por turno** — no máximo 1 jogada básica removida, cumulativamente, entre
   todas as fontes (`maxMovesRemovedPerTurn`).
2. **Piso de jogadas** — nunca menos de 1 jogada após controle (`minMovesAfterControl`),
   garantido tanto em `planMoveReduction` quanto em `effectiveMoves`.
3. **Proteção no turno seguinte** — depois de sofrer redução, o próximo turno próprio é
   imune; a proteção não se renova sem nova redução efetiva.
4. **Grupo compartilhado** — duas fontes equivalentes não podem se alternar; a reserva
   cobre o ciclo da fonte (efeito + recarga, descontado o turno da própria ativação).

Some-se a isso o teto de 2 turnos para negação de recurso e a janela de imunidade de 1
turno. O resultado é que "stunlock" por alternância é estruturalmente contido, mesmo com
uma equipe inteira dedicada a controle.

---

## 11. Casos de borda e pendências

| Caso | Comportamento atual |
|---|---|
| `sleep`/`stun` com `value = 0` | pede `max(1, 0) = 1` jogada |
| `sleep`/`stun` com duração > 1 | forçada para 1 na aplicação |
| CC no turno protegido | status é aplicado e removido; redução vira 0 e `cc_protected` é logado |
| Duas fontes no mesmo turno | só a primeira consome o orçamento |
| `maxSevereControlUptime` | declarado, não verificado |
| Reservas pendentes | API pronta, sem chamada no motor |
| `confusion` | sem efeito mecânico; não entra no ledger |
| `anti_heal` / `mana_drain` | sem teto próprio nem imunidade |

---

## 12. Status de implementação

- **Implementado:** limite cumulativo de 1 jogada/turno, piso de 1 jogada, proteção do
  turno seguinte, teto de 2 turnos para `mana_block`/`silence`, janela de imunidade de 1
  turno, ledger por jogador, grupo `cc_action_reduction` com reserva de `duração + cooldown − 1`
  (persistente) ou `cooldown` (instantâneo).
- **Cobertura de teste:** `src/tests/cooldown.test.ts` casos **C7** (1 jogada por turno,
  piso 1, proteção no turno seguinte) e **C8** (clamps de `mana_block`/`silence`);
  `src/tests/engine.test.ts` teste 17 verifica sono bloqueando 1 jogada com piso 1 e
  `mana_block` impedindo ganho de mana.
- **Pendente:** fiação de `reservePendingMoveReduction`/`consumePendingMoveReduction`;
  verificação de `maxSevereControlUptime`; fontes de `stun`/`silence`/`mana_block` no
  catálogo.
- **A medir:** taxa de `cc_protected`, tempo médio com jogadas reduzidas por partida e
  impacto do sono no ritmo de jogo.
