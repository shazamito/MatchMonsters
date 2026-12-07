# KNOWN_ISSUES — Problemas Conhecidos (lista honesta)

> Última verificação: execução real das **duas** suítes (**43/43**), leitura do
> código e geração do catálogo por script. Motor `3.0.0-cooldown` · Ruleset
> `ttapps-classic-cooldown-v1`.
>
> **Severidade:** 🔴 quebra/fluxo errado · 🟠 dados ou documentação mentindo ·
> 🟡 comportamento inerte/ambíguo · 🔵 cosmético/manutenção.
>
> Este documento **não** lista o que "seria bom ter"; lista o que está
> comprovadamente inconsistente no estado atual do repositório.
>
> **Nenhum teste está vermelho.** O bloqueador anterior (teste 18 esperando
> valores pré-3.0.0) foi corrigido: a expectativa agora valida o contrato com
> duty cycle (`0 < periodicTotalDamage < 6`, `secondaryUptime = 0,4`).

---

## A. Defeitos verificáveis

> **Resolvido desde a última revisão:** os três campos de calibração que eram
> declarados e nunca lidos agora são consumidos — `secondaryCooldownMultiplier` e
> `passiveCooldownMultiplier` em `buildActivationContext`
> (`battleEngine.ts`) → `beginActivation` (`lifecycleEngine.ts`), e
> `maxAbilityActivationsPerChain` em `evaluateActivation`. A recarga efetiva é
> `clamp(round(cooldownTurns × multiplicador), 0, 10)` e fica gravada em
> `AbilityRuntimeState.cooldownTurns`. O teste 18 também foi corrigido.

### A1. 🟠 Eventos de log declarados e nunca emitidos

`CombatEventLog['type']` inclui `effect_applied` e `ability_ready`
(`types.ts:546, 550`); `LifecycleEvent['kind']` inclui `effect_applied` e `ready`
(`lifecycleTypes.ts:295` e `:300`). **Nenhum ponto do motor os produz.**

- `lifecycleEngine` só devolve `activated`, `effect_ended`, `cooldown_started`,
  `cooldown_ended`.
- `logLifecycleEvents` (`battleEngine.ts:477`) não tem `case` para
  `effect_applied` nem `ready` — cairiam no `default: break` (silenciosamente
  descartados) mesmo se emitidos.

- **Impacto:** consumidores que filtram por `ability_ready` (ex.: notificações de
  "habilidade pronta") nunca recebem nada.
- **Correção sugerida:** emitir `ready` em `tickOwnerTurnEnd` quando
  `remainingCooldown` chega a 0 e `effect_applied` no momento do registro do
  status; ou remover os tipos.

### A2. 🟠 `MonsterDefinition` sem validação de schema

- `registerOrUpdateMonster(def)` (`catalog.ts:3419-3421`) aceita **qualquer**
  objeto; não há `zod`/validação em lugar nenhum (apesar de `zod` estar em
  `dependencies`).
- Não há checagem de:
  - `amount` vs `value` por primitiva;
  - presença de payload ofensivo primário;
  - faixa de cooldown por categoria;
  - unicidade de `id` (registrar o mesmo id **substitui** a definição).

- **Impacto:** um monstro malformado entra em produção e falha em runtime; a
  auditoria de balanceamento lê `powerScore` = 0 sem avisar.
- **Correção sugerida:** schema `zod` para `MonsterDefinition` + validação em
  `registerOrUpdateMonster` e no editor administrativo.

---

## B. Catálogo: descrições que não correspondem aos efeitos

Todos verificados lendo `catalog.ts` **e** a tabela gerada
([MONSTER_CATALOG.md](MONSTER_CATALOG.md)). O motor usa o **efeito**; a descrição
é o que mente.

| # | Monstro | Descrição diz | Efeito real | Consequência |
| ---: | :--- | :--- | :--- | :--- |
| B1 | `ashdragon` | `secondaryDescription`: "Acumula +1 Carga (máx. 5)" | **não há `add_charge`** na habilidade; a carga vem da passiva `turn_start` | jogador espera ganho duplo; a unidade secundária é só `remove_mana` |
| B2 | `ashdragon` | "queima 2 de mana dos monstros inimigos" | `{ type: 'remove_mana', amount: 1 }` | metade do valor prometido |
| B3 | `phantix`, `spectragon` | "2 de dano extra para cada status ativo" / "+N por status" | `bonus_damage_per_status` **sem `amount`** → motor usa `amount ?? 2` | efeito funciona por acidente; `powerScore` = **0**; `describeEffect` renderiza "+0 de dano" |
| B4 | `teslorex` | "detona marcadores … +3 de dano por marcador" | `consume_markers_for_damage` **sem `amount`** (`value: 2`) → motor usa `amount ?? 2` | dano real 2/marcador; `powerScore` = **0** |
| B5 | `frostip` | `evolutionBonusSummary`: "dano para 14, congela 5 gemas" | `glacior`: `damage amount: 13`, `freeze_gems amount: 4` | texto de evolução errado |
| B6 | `cindrake`, `electroo` | Têm `secondaryDescription` narrativa | **não possuem unidade secundária** (override `omitSecondary`) | a ficha descreve um payload que não existe como unidade; a UI mostra só primária + passiva |

- **Impacto:** B3/B4 subavaliam o `powerScore`, o que pode ter colocado a unidade
  no **bucket de cooldown errado** (`powerScore ≥ 9` / `≥ 16`). É o tipo de erro
  que o balanceamento não detecta sozinho.
- **Correção sugerida:** normalizar `amount` (e só usar `value` onde o motor lê
  `value`), atualizar textos e regenerar o catálogo.

---

## C. Comportamento inerte ou prometido e não implementado

### C1. 🟠 `confusion` não tem efeito mecânico

- Aplicado por `illusip` e `miragion` (`catalog.ts:3194, 3255`).
- O motor só o trata como **status negativo** para purificação
  (`battleEngine.ts:2395, 2813`) e para o ícone da UI
  (`BattleArenaScreen.tsx:225`).
- É precificado em `uptimeMath` (`duration × 1,6`) e em
  `mathBalanceEngine` (`confusionPerTurn: 1,4`) — paga-se poder por nada.
- **Impacto:** duas criaturas de Controle entregam menos do que o orçamento diz.
- **Correção sugerida:** implementar (ex.: chance de troca aleatória / −1 jogada
  com os mesmos limites anti-CC) **ou** remover o status do catálogo e do preço.

### C2. 🟡 Famílias de status implementadas e **sem nenhum usuário**

Contagem no catálogo (`status:` em `apply_status`):

| Status | Usos | Comentário |
| :--- | ---: | :--- |
| `burn` | 3 | em uso |
| `poison` | 4 | em uso |
| `curse` | 2 | em uso |
| `regen` | 2 | em uso |
| `thorns` | 6 | em uso |
| `damage_reduction` | 2 | em uso |
| `sleep` | 2 | em uso |
| `anti_heal` | 1 | em uso |
| `confusion` | 2 | ver C1 |
| **`stun`** | 0 | nunca aplicado |
| **`silence`** | 0 | toda a camada de negação (§17) é inerte |
| **`mana_block`** | 0 | idem |
| **`mana_drain`** | 0 | idem (o status; `remove_mana`/`steal_mana` são primitivas, não status) |
| **`evasion`** | 0 | faixa de uptime `immunity` só existe no papel |
| **`immunity`** | 0 | idem |
| **`damage_amp`** | 0 | |
| **`shield`** (status) | 0 | os monstros usam `add_shield`, não o status |
| **`charge`** (status) | 0 | as cargas usam `monster.charges`, não status |

- **Impacto:** as faixas de uptime `denial` (15–30%) e `immunity` (10–25%) e toda
  a proteção anti-CC de mana/silêncio existem, mas não têm conteúdo que as
  exercite. Os testes 17/25 cobrem parte disso apenas com status injetados à mão.
- **Correção sugerida:** ou dar usuários a esses status, ou marcar como
  "reservado para expansão" na documentação de conteúdo.

### C3. 🟡 Gatilhos de passiva declarados e sem ponto de chamada

`EffectTrigger` inclui `match_start`, `heal_received`, `on_elimination`,
`status_expired`, `board_changed`. O motor só dispara
`turn_start`, `turn_end`, `on_match`, `on_berry_collect`, `on_combo_cascade`,
`damage_taken`, `on_evolve`, `on_boost`.

- **Boa notícia:** o catálogo atual usa **apenas** os gatilhos executados
  (10 + 10 + 15 + 4 + 9 + 10 + 2 = 60 passivas). Nenhum monstro está quebrado.
- **Risco:** um novo monstro pode usar um gatilho morto e nunca disparar.

### C4. 🟡 §22 do sistema de cooldown é um no-op no código

- `abilityRegistry.ts:135-138`:
  ```ts
  const categoryForCooldown =
    kind === 'passive' && category === 'offense' && effectDurationTurns === 0
      ? 'offense'
      : category;
  ```
  As duas expressões retornam o **mesmo** valor. O comentário promete "passivas
  que geram recursos a cada turno não podem virar permanentes", mas não há
  tratamento.
- **Impacto:** o requisito §22 está **parcialmente** implementado (a duração é
  limitada a 4 e passivas ganham cooldown ≥ 1), mas a regra específica declarada
  no comentário não existe.
- **Correção sugerida:** implementar a regra (ex.: forçar cooldown mínimo para
  passivas de `resource` com duração 0) ou remover o comentário enganoso.

### C5. 🟡 `maxSevereControlUptime` nunca é consultado

`CROWD_CONTROL_LIMITS.maxSevereControlUptime = 0,20` (`lifecycleTypes.ts:266`) não
é lido por nenhum módulo. O controle severo é limitado **na prática** por
1 turno de `sleep`/`stun` + orçamento de 1 jogada + proteção no turno seguinte,
mas não há verificação de cobertura ao longo da partida.

### C6. 🟡 `stackingPolicy` é sempre `no_stack`

`abilityRegistry.ts:165-169`:

```ts
const stackingPolicy =
  ... ?? (effectDurationTurns > 0 ? 'no_stack' : 'no_stack');
```

Os dois ramos são idênticos. A política de acumulação só muda por override, e
**nenhuma entrada de override usa `stackingPolicy` hoje**. Ou seja: o campo
`AbilityStackingPolicy` existe, é tipado, é serializado — e é sempre `'no_stack'`.

### C7. 🟡 Pendências de implementação dentro do subsistema (§8, §9, §17)

Três caminhos existem como API e **não são chamados** pelo motor:

| Item | Situação | Efeito |
| :--- | :--- | :--- |
| `reservePendingMoveReduction` / `consumePendingMoveReduction` | exportados em `lifecycleEngine.ts` e **importados** em `battleEngine.ts`, mas sem nenhuma chamada | efeitos de CC **pendentes** (aplicados no próximo turno do alvo) não reservam o orçamento de 1 jogada do turno afetado |
| `CROWD_CONTROL_LIMITS.maxSevereControlUptime` | constante declarada, sem leitura | não há verificação de cobertura de controle severo ao longo da partida (ver C5) |
| `rollbackNoOpActivation` | chamado **apenas** para passivas (`battleEngine`, ao final de `triggerPassiveEffects`) | uma **secundária** que não produz efeito (ex.: Escudo já no teto) é cobrada com cooldown integral, ao contrário do princípio "custo proporcional ao benefício real" |

- **Impacto:** CC pendente pode furar o limite de 1 jogada/turno; secundária
  "vazia" paga recarga sem entregar efeito.
- **Correção sugerida:** chamar `reservePendingMoveReduction` ao agendar o efeito e
  `consumePendingMoveReduction` ao aplicá-lo; adicionar
  `rollbackNoOpActivation(secondaryRuntime, secondaryUnit, ledger)` quando nenhum
  efeito secundário aplicável tiver sido aplicado; verificar
  `maxSevereControlUptime` no registro de `sleep`/`stun`.

---

## D. Multiplayer e segurança

### D1. 🟡 `schemaVersion` existe mas ninguém valida

`RoomState` **tem** `schemaVersion`, `engineVersion` e `rulesetVersion`
(`protocol.ts:35-38`), preenchidos em `CREATE_ROOM` (`server.ts:399-401`). Porém:

- o **envelope** de `ClientMessage`/`ServerMessage` não tem versão;
- **nenhum cliente lê** `schemaVersion` (não há checagem no handshake nem
  rejeição de cliente antigo).

Ou seja: a base existe, a validação não. Detalhado em
[MULTIPLAYER_PROTOCOL.md](MULTIPLAYER_PROTOCOL.md) §6-§7.

### D2. 🟠 Replay sem versionamento **efetivo**

`ReplayRecord` (`protocol.ts:41-64`) **declara** `engineVersion?` e
`rulesetVersion?`, mas **nenhum dos dois gravadores os preenche**:
`server.ts:144` e `App.tsx:276` montam o objeto sem esses campos. Replays ficam em
`localStorage` sob `match_monsters_replays_v1` (`storageAdapter.ts:47`), com no
máximo **25** registros e **sem migração**. Reexecutar um replay após mudança de
cooldown pode divergir silenciosamente.

### D3. 🟡 Bot sem fallback no servidor

Em `scheduleBotMovesIfNeeded` (`server.ts:211-215`), se `chooseBotAction`
retornar `null`, a função apenas `return` — não reagenda nem aplica
`END_TURN_TIMEOUT`. Como o loop de timeout **ignora bots**
(`server.ts:249`), a sala ficaria travada. Na prática `chooseBotAction` devolve
fallback `END_TURN_TIMEOUT` quando não há swaps válidos e `null` apenas com
estado não jogável, então o risco é baixo — mas é um `return` silencioso sem rede
de proteção.

### D4. 🟡 `cooldownSystemEnabled: false` liberado por regra de sala

`UPDATE_ROOM_RULES` aceita `Partial<MatchRulesConfig>`, incluindo
`cooldownSystemEnabled: false`, sem exigir `mode: 'custom'`. A decisão de produto
diz "desligar só em modos personalizados explicitamente sinalizados".

### D5. 🟡 Sem rate limit por socket

Não há limite de mensagens por conexão (`server.ts`). Um cliente pode inundar o
servidor com `GAME_ACTION`/`LIST_PUBLIC_ROOMS`; as ações inválidas são rejeitadas,
mas o custo de parse/broadcast é pago. Status: **pendente**.

> **Resolvido desde a última revisão:** o handler `GAME_ACTION`
> (`server.ts`) passou a validar que `msg.action.playerId` corresponde ao
> `playerId` do socket (`clientRoomMap`), rejeitando com `ACTION_REJECTED`
> quando não corresponde.

---

## E. Medição e balanceamento

### E1. 🟠 Dois estimadores de poder com divergências grandes

`estimateEffectPower` (cooldown) × `POWER_CONVERSION_WEIGHTS` (auditoria).
Tabela completa em [POWER_BUDGET.md](POWER_BUDGET.md) §7.3. Os casos mais graves:

- `consume_markers_for_damage`: `×2,2` vs `×0,55` (**4×**);
- `lock_gems`: `5,1` vs `1,5` (3,4×);
- `thorns`: `1,58` vs `3,8` (2,4×, invertido);
- `steal_mana`: `1,2` vs `2,05` (invertido);
- `transfer_mana`, `consume_berries`, `shuffle_region`: **0** na auditoria.

### E2. 🟠 Comentário de cabeçalho desatualizado em `mathBalanceEngine.ts`

`mathBalanceEngine.ts:19-22` declara:

```
Faixa de equilíbrio estrutural: [1.22, 1.45] (alvo central: ~1.32x)
Limite de Dano Explosivo por Ativação (Burst Cap): <= 30% de HP_max (24 UP)
```

As constantes executáveis (`:86-88`) são **`[1,18; 1,48]`** e **`28%`**
(`22,4 UP`). Vale a constante; o comentário mente.

### E3. 🟠 Formas com `toggle_stance` somam as duas posturas

`computeMonsterCalculations` → `accumulateAbilityPower` **não** filtra
`stanceOnly`, então `bubblin` exibe `immediateDamage = 18` (7 + 11) e `aquarion`
23 (9 + 14). A auditoria de orçamento aplica fator `0,5` nesses efeitos — logo os
dois números não são comparáveis.

- **Impacto:** a ficha de Nível 3 superestima o dano por conjuração dessas duas
  formas (e só delas).
- **Correção sugerida:** parametrizar `accumulateAbilityPower` com a postura.

### E4. 🟡 Três "turnos até conjurar" com dois valores

| Módulo | Fórmula | Resultado p/ mana 6 |
| :--- | :--- | ---: |
| `mathBalanceEngine.expectedActionsToActivate` | `max(1,2; custoEfetivo / 2,4)` | 2,26 (custo 5,42) |
| `computeMonsterCalculations.turnsPerActivation` | `max(1,5; mana / 2,75)` | 2,18 |
| `estimatePassiveFrequencyPerCastCycle` | `max(1,5; mana / 2,75)` | 2,18 |

- **Impacto:** desloca `duty`, `P_turno` e `expectedDamagePerAction` entre a ficha
  e a auditoria.

### E5. 🟡 `pebblor` tem override de cooldown redundante

`abilityTuningOverrides.ts:88-92` fixa `cooldownTurns: 2` com `rationale`
"Idem Shelloo…" (a justificativa de `shelloo` afirma "cooldown 2 em vez de 3").
O valor **derivado de `pebblor` já é 2**: `add_shield 8` → `powerScore ≈ 7,6 < 9`
(nenhum bump de `powerScore`), logo o override não muda nada. É documentação de
intenção, não uma exceção real.

### E6. 🟡 Documentos legados com números não reproduzíveis

`PAIRWISE_DOMINANCE_MATRIX.md`, `MATCH_DURATION_DISTRIBUTION_REPORT.md`,
`SENSITIVITY_ANALYSIS_REPORT.md`, `FINAL_STRATEGIC_BALANCE_VERDICT.md`,
`BEFORE_AFTER_GAMEPLAY_COMPARISON.md`, `EFFECTIVE_DAMAGE_VS_HEALING_REPORT.md`
declaram percentuais/ganhos **sem seed, amostra ou script**. Não são
reproduzíveis a partir do repositório. Risco: serem citados como prova.

### E8. 🔵 Fator médio de frequência — métricas distintas (resolvido na documentação)

- Constante no motor: `CATALOG_MEAN_FREQUENCY_FACTOR = 0,795`
  (`mathBalanceEngine.ts`), usada para converter o orçamento nominal em
  orçamento esperado.
- O relatório (`docs/SIMULATION_REPORT.md` §6) imprime **duas** médias, com
  rótulos explícitos: a composta (habilidade + passiva) = **79,5%**, que é a
  métrica da constante, e a exclusiva da camada de habilidade = **81,3%**.
- **Status:** a divergência apontada anteriormente era de rótulo, não de
  cálculo. O texto do relatório foi corrigido e agora nomeia as duas métricas.
  Nenhuma recalibração é necessária; se a tabela `UPTIME_TARGETS` mudar,
  recalcular a constante e registrar a data.

### E7. 🟠 IA é single-ply e só "enxerga" cooldown por pesos

- `chooseBotAction` simula **uma** ação (`applyBattleAction` em um clone com
  `rngState` "cego") e pontua os deltas de estatística dessa única ação —
  ver `botEngine.ts:338-425`.
- A consciência de cooldown é **indireta**: `secondaryCastDelta × 26` e
  `abilityBlockedDelta × (−0,5)` (`botEngine.ts:376-394`), calculados dentro da
  simulação de 1 passo.
- Dificuldade `expert` / arquétipo `tactical_search` adicionam apenas uma
  heurística de ameaça do oponente (inspeção de até 12 / 18 swaps, sem
  simulação completa), não uma árvore de profundidade 2.
- **Não há planejamento em torno da janela de cooldown** (ex.: "guardar a
  secundária para o turno em que o inimigo não tem Escudo"), nem escolha de
  postura (`stance`) pela IA, nem avaliação de quando o efeito do oponente
  expira.
- **Impacto:** bots subutilizam a camada de contrajogo; benchmarks de stalling e
  de matchup ficam mais otimistas/pessimistas do que um jogador humano.
- **Correção sugerida:** avaliação de 2 passos com amostragem dos swaps do
  oponente via simulação real, e feature de "estado de cooldown do oponente" no
  vetor de score.

---

## F. Menores, cosméticos e manutenção

| # | Item | Evidência | Nota |
| ---: | :--- | :--- | :--- |
| F1 | `effectDurationTurns > 0 ? 'no_stack' : 'no_stack'` | `abilityRegistry.ts:169` | expressão morta (ver C6) |
| F2 | `void unit;` após parâmetro não usado | `lifecycleEngine.ts:474` | resquício |
| F3 | `buildActivationContext(state, owner, ledgerOwner = owner, kind)` | `battleEngine.ts:461` | o 3º argumento (`ledgerOwner`) é sempre igual a `owner` nas chamadas atuais — parâmetro redundante |
| F4 | Comentário colado na declaração (`*/function …`) | `battleEngine.ts:606` | formatação |
| F5 | `ResolutionStepKind` inclui `status` e `banner` | `types.ts:591-599` | nunca emitidos (ver EVENT_RESOLUTION.md §14) |
| F6 | `decodeBoardEncoding` ignora a parte de decoração | `useResolutionPlayback.ts:78-91` | `F`/`L`/`M` não animam |
| F7 | `MonsterDefinition.familyId` nunca é usado no catálogo | `types.ts:282` | família vem de `stage`/`evolvesFrom` |
| F8 | `MonsterEvolutionRules.berriesRequired` / `movesRequired` não são lidos pelo motor | `types.ts:254-259` | custo vem de `rules.evolution*Cost`; os campos são decorativos |
| F9 | `zod` em `dependencies` e nunca importado | `package.json` | ver A2 |
| F10 | `dist/` presente no workspace (gitignored) | `.gitignore` | não versionado; irrelevante para o repo |
| F11 | ~~Grupo compartilhado libera 1 turno antes da unidade~~ | `lifecycleEngine.beginActivation` reserva `duração + recarga − 1` (persistente) ou `recarga` (instantâneo); `tickOwnerTurnEnd` decrementa a partir do turno seguinte | **Verificado em runtime:** para (d=2,c=3), (d=2,c=2), (d=1,c=4) e (d=0,c=3) a unidade e o grupo liberam **no mesmo turno** (delta 0). Não há fresta de alternância. Script: comparação direta `nextEligibleOwnerTurn` × primeira avaliação permitida de outro monstro |
| F12 | `combatLog` truncado em 180 entradas | `battleEngine.pushLog` | Replays longos perdem eventos (o replay usa `actionHistory`, não o log). **Medido:** o log é ~65 KB de um snapshot de ~85 KB em 2 jogadores |
| F13 | Recarga efetiva `0` cai no fallback da definição | `lifecycleEngine.ts:327` e `:715` usam `state.cooldownTurns \|\| unit.cooldownTurns` | com multiplicador `0` (modo custom), UI e encerramento mostram/usam o cooldown da definição em vez de 0 |

---

## G. Resumo por severidade

| Severidade | Itens |
| :--- | :--- |
| 🔴 | — (nenhum bloqueador aberto) |
| 🟠 | A1 (eventos nunca emitidos), A2 (sem schema de monstro), B1–B6 (descrições), C1 (`confusion`), D2 (replay sem versão efetiva), E1 (estimadores divergentes), E2 (comentário desatualizado), E3 (posturas somadas), E7 (IA single-ply) |
| 🟡 | C2 (status sem uso), C3 (gatilhos mortos), C4 (§22 no-op), C5 (`maxSevereControlUptime`), C6 (`no_stack`), C7 (CC pendente/rollback de secundária), D1 (`schemaVersion` não validado), D3 (bot sem fallback), D4 (`cooldownSystemEnabled` em sala), D5 (sem rate limit), E4 (constantes de mana), E5 (`pebblor`), E6 (docs legados) |
| 🔵 | E8 (métricas de frequência documentadas), F1–F13 (F11 verificado sem fresta) |

> **Nota de escopo:** este documento foi produzido por leitura de código e
> execução de scripts. Onde não foi possível verificar (ex.: comportamento em
> mobile, animações em dispositivo real), o texto diz **"a verificar"** em vez de
> afirmar. Nenhum arquivo `.ts`/`.tsx` foi alterado.
