# CHANGELOG — Histórico de Alterações

> Este changelog documenta a linha **3.x** do motor. O histórico anterior
> (v2.0.0 e criação) permanece em [`CHANGELOG.md`](../CHANGELOG.md) na raiz do
> repositório, que **não** é substituído por este arquivo.
>
> Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).
> Datas em `AAAA-MM-DD`. Onde algo não pôde ser verificado no ambiente, está
> marcado como **em andamento** — não como concluído.

---

## [3.0.0] — Sistema Universal de Cooldown Pós-Efeito

**Estado:** em desenvolvimento · **verificado em:** 2026-12-07 ·
**Motor:** `ENGINE_VERSION = '3.0.0-cooldown'` ·
**Ruleset:** `RULESET_VERSION = 'ttapps-classic-cooldown-v1'`

> ⚠️ **Decisão de produto:** este sistema é uma escolha de design da **TTApps**.
> **Não** é uma regra oficial do Plato. Desligá-lo (`cooldownSystemEnabled:
> false`) só é aceitável em modos personalizados explicitamente sinalizados.

### Adicionado

#### Núcleo do sistema de cooldown

- **Separação universal de habilidades em unidades**: cada forma passa a ter
  `primary`, `secondary` (opcional) e `passive` derivadas automaticamente de
  `ability.effects` / `passive.effects`, sem código por monstro
  (`src/core/abilities/abilityRegistry.ts`).
- **Máquina de estados central** `available → effect_active → cooldown →
  available`, com as políticas `cooldownStartsOn: 'effect_end' |
  'resolution_complete'` (`src/core/abilities/lifecycleEngine.ts`).
- **Unidade temporal = turnos próprios completos** do dono. Cascatas, evoluções,
  boosts, jogadas extras e turnos alheios **não** decrementam cooldown.
- **Uptime máximo teórico** `duração / (duração + cooldown)` e derivação de
  cooldown por categoria + duração + `powerScore`
  (`src/core/abilities/uptimeMath.ts`).
- **Grupos compartilhados de cooldown** (`cc_action_reduction`, `mana_denial`,
  `sustain_regen`, `immunity_window`, `heavy_mitigation`, `extra_actions`,
  `resource_burst`, `board_control`) derivados da categoria.
- **Proteções coletivas anti-CC** (`CROWD_CONTROL_LIMITS`): no máximo 1 jogada
  removida por turno, nunca as duas, proteção no turno próprio seguinte, duração
  máxima de 2 turnos para `mana_block`/`silence`, imunidade após negação.
- **`rollbackNoOpActivation`**: ativação de **passiva** sem efeito aplicável
  devolve a disponibilidade e **não** cobra cooldown (a secundária ainda não usa
  esse caminho — ver problemas conhecidos).
- **Overrides explícitos e auditáveis** em
  `src/content/monsters/abilityTuningOverrides.ts` (`rationale` obrigatório):
  `cindrake` e `electroo` com `omitSecondary`; `shelloo`, `tidalguard`,
  `titanrock` e `pebblor` com `cooldownTurns: 2`.

#### Tipos e estado

- `AbilityUnitDefinition`, `AbilityRuntimeState`, `PlayerAbilityLedger`,
  `CrowdControlLedger`, `LifecycleEvent`, `AbilityTelemetry`,
  `AbilityLifecyclePhase`, `AbilityBlockReason`, `EffectEndReason`,
  `SharedCooldownGroupId`, `AbilityStackingPolicy`
  (`src/core/abilities/lifecycleTypes.ts`).
- `MonsterInstance.abilityStates?: AbilityRuntimeState[]`.
- `PlayerBattleState.abilityLedger?: PlayerAbilityLedger`.
- `PlayerBattleState.stats`: `abilityBlocks`, `secondaryCasts`,
  `passiveTriggers`, `cooldownTicks`, `effectTurns`, `ccPrevented`.
- `MatchRulesConfig`: `cooldownSystemEnabled` (default `true`),
  `secondaryCooldownMultiplier`, `passiveCooldownMultiplier`,
  `maxAbilityActivationsPerChain` (default `1`). Os três últimos são
  **consumidos** pelo motor (ver "Alterado").
- `MonsterDynamicCalculations`: `secondaryCooldownTurns`,
  `secondaryDurationTurns`, `secondaryDutyCycle`, `secondaryUptime`,
  `primaryDamage`, `expectedDamagePerCycle`, `expectedHealPerCycle`,
  `turnsPerActivation`.

#### Log e auditoria

- Novos `CombatEventLog.type`: **`ability_blocked`**, **`effect_applied`**,
  **`effect_ended`**, **`cooldown_started`**, **`cooldown_ended`**,
  **`ability_ready`**, **`cc_protected`**.
- Novos campos de log: `abilityId`, `abilityUnitId`, `activationId`,
  `effectRemaining`, `cooldownRemaining`, `cooldownTotal`, `effectEndReason`.
- `BattleState.engineVersion`, `BattleState.rulesetVersion`.

#### Animações e UI

- `BattleState.resolutionTrace?: ResolutionStep[]` — trajetória determinística da
  última ação (`swap`, `match`, `cascade`, `board`, `cast`, `impact`), com
  tabuleiro intermediário codificado por `encodeBoardForAnimation`
  (`src/core/combat/battleEngine.ts`).
- Hook `useResolutionPlayback` (`src/ui/useResolutionPlayback.ts`): reproduz a
  trace em quadros temporizados, com teto de ~3,2 s, cancelamento ao chegar novo
  estado e suporte a movimento reduzido.
- `toAbilityUiView` + anel de cooldown por unidade em
  `MonsterBattleCard.tsx` (`CooldownRing`, `data-cooldown-remaining`,
  `data-effect-remaining`).
- Painel de ciclo de vida das habilidades (`AbilityLifecyclePanel.tsx`), com
  estado, efeito restante, recarga, uptime teórico, categoria e grupo — inclui
  mensagem explicativa para formas com secundária integrada (`cindrake`,
  `electroo`).

#### Multiplayer e persistência

- `RoomState.schemaVersion` / `engineVersion` / `rulesetVersion` (preenchidos em
  `CREATE_ROOM`) e `ReplayRecord.engineVersion?` / `rulesetVersion?` no tipo
  (ainda não preenchidos pelos gravadores — ver problemas conhecidos).
- O snapshot `ROOM_STATE` passou a transportar `abilityStates` e
  `abilityLedger` completos (sem deltas), permitindo reconstruir a UI de cooldown
  e restaurar cooldown em reconexão.
- Estado de cooldown é **JSON puro e determinístico** (sem `Date.now()`),
  compatível com replay e simulação headless.

### Alterado

- **`computeMonsterCalculations`** (ficha de Nível 3) agora pondera todo o poder
  da secundária pelo **duty cycle** (`secondaryDutyCycle`). Exemplo: `ignix`
  passou de `periodicTotalDamage = 6` (nominal) para **2,4** (esperado, duty 0,4)
  e `maxPotentialDamage` de 16 para **12,4**.
- **`applyBattleAction`** inicia uma **cadeia de resolução** por ação
  (`beginResolutionChain`) e limpa `resolutionTrace` no início.
- **`advanceTurn`** ganhou o **tick único** de cooldown/efeitos do dono
  (`tickPlayerAbilityTurnEnd`) antes da troca de jogador, e
  `closeResolvedPendingEffects` depois do cálculo de jogadas.
- **`triggerPassiveEffects`** passou a exigir disponibilidade: cumprir o gatilho
  não basta; a passiva precisa estar fora de efeito/recarga.
- **`processAbilityQueue`** só resolve efeitos secundários se a unidade
  secundária ativou; efeitos primários sempre resolvem.
- **Evolução** não limpa cooldown nem reinicia efeito ativo: a identidade é
  preservada por `abilityId` de família (`syncMonsterAbilityStates`).
- **Encerramento antecipado** (purificação, eliminação do alvo) inicia o cooldown
  **integral** em vez de devolver a habilidade ao estado disponível.
- **Escudo**: mantido o teto global de 24 e o decaimento de 20%/turno, agora
  explicitamente acoplados à justificativa dos overrides de tanque.
- **Recarga efetiva por regra**: `buildActivationContext` resolve
  `secondaryCooldownMultiplier` / `passiveCooldownMultiplier` e entrega em
  `ctx.cooldownMultiplier`; `beginActivation` grava
  `clamp(round(cooldownTurns × multiplicador), 0, 10)` em
  `AbilityRuntimeState.cooldownTurns`, valor usado por `closeEffect` e
  `toAbilityUiView`. Com `cooldownSystemEnabled: false` o multiplicador é
  forçado a `1`.
- **Limite por cadeia configurável**: `evaluateActivation` usa
  `min(unit.maxActivationsPerAction, ctx.maxActivationsPerChain)`.
- **Grupos compartilhados** passaram a ser **isentos para o mesmo monstro**
  (`sourceMonsterInstanceId`): passiva e secundária da mesma criatura não se
  bloqueiam. A reserva do grupo virou `duração + recarga − 1` (persistente) ou
  `recarga` (instantâneo).
- **`GAME_ACTION` valida o remetente**: `server.ts` rejeita com
  `ACTION_REJECTED` se `msg.action.playerId` não for o jogador do socket.

### Corrigido / Garantido

- A habilidade **primária nunca é bloqueada** por secundária em recarga
  (cobertura no teste 22).
- Eliminação do dono encerra efeitos vinculados e não deixa habilidade
  "presa" em `effect_active` (`purgeEffectsForEliminatedPlayer`).
- Estados antigos sem `abilityStates`/`abilityLedger` são migrados em memória por
  `ensurePlayerAbilityLedger` e `syncMonsterAbilityStates` (compatibilidade de
  snapshot/replay).

### Testes

- Nova suíte **`src/tests/cooldown.test.ts`** com **16 testes** (C1–C16):
  tabela temporal, efeito instantâneo, bloqueio por efeito ativo, encerramento
  antecipado, limites por cadeia/turno, grupos compartilhados, proteções de CC,
  invariantes das 60 formas, identidade de família, integração com o motor
  (primária continua / secundária bloqueada), cascatas e jogadas extras, evolução
  e boost, `resolutionTrace`, modo legado com `cooldownSystemEnabled: false` e
  contratos públicos.
- Teste **18** de `engine.test.ts` atualizado para o contrato com duty cycle.
- Resultado: **43/43** testes verdes (`~53 s`).
- Novo script **`scripts/run-simulations.ts`**: simulação headless com percentis de
  duração, win rate por elemento/monstro, telemetria de cooldown
  (`avgSecondaryCastsPerMatch`, `avgCooldownBlockedPerMatch`,
  `avgPassiveTriggersPerMatch`, `secondaryCastRatePct`,
  `avgCooldownTicksPerMatch`) e comparação com baseline sem cooldown; gera
  `docs/SIMULATION_REPORT.md`.

### Em andamento (não verificável neste ambiente)

- **Trabalho de mobile e animações em dispositivo real**: a reprodução da
  `resolutionTrace` e os anéis de cooldown foram implementados no código, mas
  **não** foi possível validar fluidez, toque e performance em dispositivo
  físico ou emulador nesta entrega. Status: **em andamento**.
- **Telemetria por unidade**: os contadores agregados já saem no
  `SimulationReport`, mas `AbilityTelemetry` e `collectRuntimeTelemetry`
  continuam sem consumidor (a telemetria por unidade não chega à UI).
  Status: **em andamento**.
- **Cobertura de testes ainda ausente**: `multiplayer/reconexão`,
  `rollbackNoOpActivation`, efeitos pendentes, encerramento por eliminação e
  overrides de tanque. Ver [TESTING.md](TESTING.md) §4.2.

### Problemas conhecidos desta versão

- ~~Campos de regra mortos~~ **resolvido**: os três campos de calibração
  (`secondaryCooldownMultiplier`, `passiveCooldownMultiplier`,
  `maxAbilityActivationsPerChain`) agora são consumidos (ver "Alterado").
- **CC pendente sem reserva**: `reservePendingMoveReduction` /
  `consumePendingMoveReduction` existem e não são chamados pelo motor.
- **Rollback de secundária no-op ausente**: `rollbackNoOpActivation` só é usado
  para passivas.
- **`maxSevereControlUptime`** declarado e não verificado em runtime.
- Os eventos `effect_applied` e `ability_ready` existem no tipo e **não são
  emitidos**.
- `RoomState` tem `schemaVersion`/`engineVersion`/`rulesetVersion`, mas **nenhum
  cliente os valida** e o envelope das mensagens não tem versão; `ReplayRecord`
  declara `engineVersion`/`rulesetVersion`, mas **nenhum gravador os preenche**.
- `confusion` não tem efeito mecânico; 9 famílias de status não são usadas por
  nenhum monstro.
- Descrições divergentes dos efeitos em `ashdragon`, `phantix`, `spectragon`,
  `teslorex` e `frostip`.

### Migração

| Situação | Ação |
| :--- | :--- |
| `BattleState` salvo antes da 3.0.0 | Abrir normalmente: `ensurePlayerAbilityLedger` / `syncMonsterAbilityStates` criam o estado que falta |
| Replay gravado antes da 3.0.0 | Pode divergir: o tipo `ReplayRecord` já declara `engineVersion`/`rulesetVersion`, mas os gravadores ainda não os preenchem. Reexecutar é **melhor esforço** |
| Cliente antigo recebendo `ROOM_STATE` novo | Vai ignorar `abilityStates`/`abilityLedger`/`resolutionTrace` (campos opcionais), mas perde a UI de cooldown |
| Novo monstro | Apenas dados no catálogo; nenhuma unidade precisa ser registrada manualmente |

---

## [2.0.0] — Revisão do Motor, Game Design e UX

Ver [`CHANGELOG.md`](../CHANGELOG.md) na raiz do repositório. Resumo do que a
3.0.0 assume como base:

- isolamento de mana por jogador ativo;
- `TileRemovalOrigin` (`natural_match`, `cascade_match`, `skill_collect`,
  `skill_destroy`, `passive`, `boost`, `steal`);
- `ActionWindow` autoritativa de 25 s por ação;
- ficha de monstro em 3 níveis;
- IA sem oráculo de PRNG e simulador pareado.
