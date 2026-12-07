# IMPLEMENTATION STATUS — Sistema Universal de Cooldown (§2–§35)

> **Como ler este documento.** O texto da especificação do sistema de cooldown
> **não está versionado neste repositório**. As "seções" abaixo são reconstruídas
> a partir dos comentários `§N` que o próprio código cita — ou seja, a coluna
> *Tema (inferido)* é uma inferência, não uma citação. Onde o código não cita a
> seção, ela aparece como **não verificável**.
>
> Verificação: leitura integral de `src/core/abilities/*`,
> `src/core/combat/battleEngine.ts`, `src/core/rules/types.ts`, `server.ts`,
> `src/components/*` + execução das duas suítes (`43/43`) + geração do catálogo por
> script. Motor `3.0.0-cooldown` · Ruleset `ttapps-classic-cooldown-v1`.
>
> **Legenda:** ✅ Implementado · 🟡 Parcial · ⛔ Pendente / não verificável ·
> ➖ Fora do escopo do sistema de cooldown

---

## 1. Checklist §2–§35

| § | Tema (inferido dos comentários do código) | Status | Evidência / arquivo | Nota honesta |
| ---: | :--- | :---: | :--- | :--- |
| **2** | Regra fundamental: cooldown de efeito persistente só começa **após o encerramento**; efeito bloqueado não resolve | ✅ | `lifecycleEngine.closeEffect`, `battleEngine:2171-2176` | Efeito secundário é pulado quando a unidade não ativou |
| **3** | Separação de unidades: primária / secundária / passiva (`reaction` no tipo) e payload ofensivo primário | 🟡 | `abilityRegistry.applyOverride`, `uptimeMath.PRIMARY_EFFECT_TYPES` | `AbilityUnitKind` inclui `'reaction'`, mas **nenhuma unidade `reaction` é criada** em lugar nenhum |
| **4** | Máquina de estados `available → activating → effect_active → closing → cooldown` e elegibilidade | 🟡 | `lifecycleEngine.evaluateActivation / beginActivation / closeEffect` | `activating` é transiente e **nunca persistido** (por design, documentado); `closing` **nunca é atribuído** por nenhum caminho — só é lido |
| **5** | (código cita §5.2 para regra de tabuleiro: peça destruída só gera mana com `collectOnDestroy`) | ➖ | `battleEngine:2952`, teste 15 | Regra de tabuleiro do spec mestre, não do cooldown |
| **6** | Unidade temporal = turnos próprios completos; tick único; cooldown não conta o turno em que começou | ✅ | `lifecycleEngine.tickOwnerTurnEnd`, `battleEngine.tickPlayerAbilityTurnEnd`, `beginOwnerTurn` | Coberto diretamente por C1, C2 e C12 (cascatas/jogadas extras não reduzem recarga) |
| **7** | Cooldown de efeito **instantâneo** começa na resolução completa | ✅ | `lifecycleEngine.beginActivation:205-214` | O valor é gravado em `beginActivation` (antes dos efeitos rodarem), mas nada pode consumi-lo durante a resolução — comportamento equivalente |
| **8** | Efeitos pendentes (próximo turno) mantêm indisponibilidade; teto de duração; sem auto-financiamento infinito | 🟡 | `registerPendingEffect`, `closeResolvedPendingEffects`, `maxEffectDuration`, amortecimento de 50% em `collect_*` | Só `add_extra_moves` com `immediateMove:false` cria pendência; `removed/destroyed/cancelled` não são usados |
| **9** | Encerramento antecipado (purificação, consumo, remoção, eliminação) inicia cooldown **integral** | 🟡 | `closeEffectsForStatusIds`, `purgeEffectsForEliminatedPlayer` | `purified`, `target_eliminated`, `expiration`, `condition_met` são emitidos; `consumed`, `destroyed`, `removed`, `cancelled`, `replaced` existem no tipo e **nunca ocorrem** |
| **10** | Primária sempre resolve; nunca é bloqueada por secundária em recarga | ✅ | `battleEngine.processAbilityQueue:2059-2075`, `lifecycleEngine:94-96`, teste 22 | — |
| **11** | Quando o cooldown começa (`cooldownStartsOn`), estado serializável, log de rastreabilidade | ✅ | `AbilityRuntimeState`, `CooldownStartPolicy`, `types.ts:575-583` | — |
| **12** | (código cita §12 para *stat tiles* de UI e absorção por escudo) | ⛔ | `BattleArenaScreen.tsx` | Não é possível atribuir com segurança ao spec de cooldown |
| **13** | Limite de ativações por **cadeia de resolução**; uma ação manual = uma cadeia | ✅ | `beginResolutionChain`, `evaluateActivation:116-127` | Testado em C5. O limite efetivo é `min(unit.maxActivationsPerAction, ctx.maxActivationsPerChain)` — `MatchRulesConfig.maxAbilityActivationsPerChain` (default 1) é consumido em `evaluateActivation` |
| **14** | Cooldown proporcional ao poder para efeitos **instantâneos** | ✅ | `uptimeMath.resolveCooldownTurns` (`base + bump por powerScore`, clamp 1–5) | — |
| **15** | Uptime alvo para efeitos **persistentes** (`duração / (duração + cooldown)`) | ✅ | `theoreticalUptime`, `requiredCooldownForUptime`, `resolveCooldownTurns` | — |
| **16** | Faixas de uptime por categoria | ✅ | `UPTIME_TARGETS` (11 categorias) | As faixas `denial` e `immunity` não têm conteúdo que as exercite (nenhum monstro aplica `silence`/`mana_block`/`immunity`/`evasion`) |
| **17** | Proteções coletivas anti-CC: 1 jogada/turno, nunca as duas, proteção no turno seguinte, duração máx. 2 | ✅ | `CROWD_CONTROL_LIMITS`, `planMoveReduction`, `registerMoveReduction`, `clampDenialDuration`, `canApplyResourceDenial` | Testado em C7 e C8. Pendências: `maxSevereControlUptime = 0,20` não é consultado e `reservePendingMoveReduction`/`consumePendingMoveReduction` não são chamados |
| **18** | Grupos compartilhados de cooldown | ✅ | `derivedSharedGroup`, `PlayerAbilityLedger.sharedCooldowns` | Testado em C6 (bloqueio cruzado + liberação após o ciclo). Isenção para o **mesmo monstro** (`sourceMonsterInstanceId`) implementada, **sem teste**. O grupo libera 1 turno antes da unidade em efeito persistente (F11) |
| **19** | Política de acumulação explícita; a mesma habilidade não renova a própria duração; campos de auditoria | 🟡 | `AbilityStackingPolicy`, `applyStatusToPlayer:1437-1452` | `stackingPolicy` é **sempre `'no_stack'`** (`abilityRegistry:169`, ternário com dois ramos iguais) e nenhum override o altera |
| **20** | (código cita §20 para o modal de status e sinergia no lobby) | ⛔ | `BattleArenaScreen.tsx`, `LobbyAndSetupScreen.tsx` | Não atribuível ao spec de cooldown |
| **21** | Teto global de Escudo + decaimento de 20%/turno | ✅ | `applyShieldToPlayer`, `advanceTurn:3575-3580`, `maxShieldCap = 24` | Citado como razão dos overrides de tanque |
| **22** | Passivas que geram recurso a cada turno não podem virar "permanentes" | 🟡 | `abilityRegistry:134-138` | **No-op**: o ternário retorna a mesma categoria nos dois ramos. O que existe de fato é `maxEffectDuration ≤ 4` e cooldown mínimo 1 |
| **23** | Evolução preserva indisponibilidade por identidade de família | ✅ | `syncMonsterAbilityStates` (busca por `abilityId` de família), `battleEngine:4055-4057` | Testado em C10 (abilityId de família) e C13 (evolução preserva recarga 2 e não reinicia efeito) |
| **24** | (código cita §24 para KPIs do simulador e sinergia de dupla) | ➖ | `balanceSimulator.ts`, `LobbyAndSetupScreen.tsx` | Fora do escopo do cooldown |
| **25** | Duty cycle no poder estimado + telemetria | ✅ | `secondaryDutyCycle`, `computeMonsterCalculations` (`scale`), `stats.secondaryCasts` | Duty cycle na ficha (teste 18), camada de **poder esperado** em `evaluateMonsterMathBalance` (`expectedAbilityPower`, `allowedExpectedPowerBudget`, `frequencyOutlierFlag` ±30) e telemetria agregada no `SimulationReport` (`avgSecondaryCastsPerMatch`, `avgCooldownBlockedPerMatch`, `avgPassiveTriggersPerMatch`, `secondaryCastRatePct`, `avgCooldownTicksPerMatch`). `AbilityTelemetry` (por unidade) segue sem uso |
| **26** | Estado legível para a interface | ✅ | `toAbilityUiView`, `AbilityUiState`, `MonsterBattleCard.tsx`, `AbilityLifecyclePanel.tsx` | — |
| **27** | Painel de ciclo de vida na interface (estado, efeito restante, recarga, uptime, categoria, grupo) | ✅ | `AbilityLifecyclePanel.tsx` (comentário "§26/§27"), `BattleArenaScreen.tsx:2095`, `data-testid="lifecycle-<unitId>"` | Cobre todas as unidades não-primárias; formas com `omitSecondary` mostram mensagem explicativa |
| **28** | Log auditável de ciclo de vida + trace de resolução | 🟡 | `logLifecycleEvents`, `pushLog` (campos `abilityId`, `abilityUnitId`, `activationId`, `cooldown*`), `resolutionTrace` | `effect_applied` e `ability_ready` são tipos **nunca emitidos**; `logLifecycleEvents` não trata `ready`/`effect_applied` |
| **29** | Consciência de cooldown na IA (valorizar ativação da secundária, não punir bloqueio por recarga) | 🟡 | `botEngine.ts:376-394` — `secondaryCastDelta × 26`, `abilityBlockedDelta × (−0,5)` | Implementado **via pesos** sobre a simulação de 1 ação. A IA é single-ply e **não planeja** em torno da janela de cooldown |
| **30** | Versão para replays/multiplayer (`engineVersion`/`rulesetVersion`) — **e** timer de 25 s no spec mestre | 🟡 | `ENGINE_VERSION`, `RULESET_VERSION`, `BattleState.engineVersion/rulesetVersion`, `ActionWindow` | Ambíguo: o código usa §30 para os dois assuntos. `RoomState` tem `schemaVersion`/`engineVersion`/`rulesetVersion` (gravados em `CREATE_ROOM`), mas **nenhum cliente valida**; `ReplayRecord` declara as versões e os gravadores não as preenchem |
| **31** | Telemetria por unidade | 🟡 | `collectRuntimeTelemetry`, `stats.abilityBlocks/secondaryCasts/passiveTriggers/cooldownTicks/effectTurns/ccPrevented` | Agregado por partida é exportado no relatório; a telemetria **por unidade** (`collectRuntimeTelemetry`, `AbilityTelemetry`) não tem consumidor |
| **32** | Testes determinísticos (relógio simulado, `nowMs`) | ✅ | `applyBattleAction(state, action, nowMs?)`, teste 20, `cooldown.test.ts` (C1–C16) | 43/43 verdes. Lacunas restantes em TESTING.md §4.2 |
| **33** | — | ⛔ | — | **Pendente / não verificável** |
| **34** | — | ⛔ | — | **Pendente / não verificável** |
| **35** | — | ⛔ | — | **Pendente / não verificável** |

### 1.1 Placar

| Status | Quantidade | Seções |
| :--- | ---: | :--- |
| ✅ Implementado | **17** | 2, 6, 7, 10, 11, 13, 14, 15, 16, 17, 18, 21, 23, 25, 26, 27, 32 |
| 🟡 Parcial | **10** | 3, 4, 8, 9, 19, 22, 28, 29, 30, 31 |
| ⛔ Pendente / não verificável | **5** | 12, 20, 33, 34, 35 |
| ➖ Fora de escopo | **2** | 5, 24 |
| **Total §2–§35** | **34** | — |

> §30 está em 🟡 por ser **ambíguo**: o mesmo número é citado no código para
> versionamento de motor/ruleset e para o timer de 25 s do spec mestre.

---

## 2. Arquivos-chave do sistema

| Arquivo | Papel | Estado |
| :--- | :--- | :--- |
| [`src/core/abilities/lifecycleTypes.ts`](../src/core/abilities/lifecycleTypes.ts) | Tipos canônicos, `CROWD_CONTROL_LIMITS`, telemetria, `AbilityTelemetry` | ✅ |
| [`src/core/abilities/lifecycleEngine.ts`](../src/core/abilities/lifecycleEngine.ts) | Máquina de estados, avaliação de ativação, tick, grupos, anti-CC, `toAbilityUiView` | ✅ |
| [`src/core/abilities/uptimeMath.ts`](../src/core/abilities/uptimeMath.ts) | Preço de poder, categorias, cooldown, uptime, duty, grupos derivados | ✅ |
| [`src/core/abilities/abilityRegistry.ts`](../src/core/abilities/abilityRegistry.ts) | Derivação primária/secundária/passiva + `syncMonsterAbilityStates` | ✅ |
| [`src/content/monsters/abilityTuningOverrides.ts`](../src/content/monsters/abilityTuningOverrides.ts) | 6 overrides explícitos | ✅ (1 redundante) |
| [`src/core/combat/battleEngine.ts`](../src/core/combat/battleEngine.ts) | Integração, logs, trace, tick de turno, snapshot | ✅ |
| [`src/core/rules/types.ts`](../src/core/rules/types.ts) | `BattleState`, `CombatEventLog`, `ResolutionStep`, `MatchRulesConfig` | ✅ (campos de calibração agora consumidos) |
| [`src/components/MonsterBattleCard.tsx`](../src/components/MonsterBattleCard.tsx) | Anel de cooldown / estado por unidade | ✅ |
| [`src/components/AbilityLifecyclePanel.tsx`](../src/components/AbilityLifecyclePanel.tsx) | Painel de ciclo de vida | ✅ (a verificar em mobile) |
| [`src/ui/useResolutionPlayback.ts`](../src/ui/useResolutionPlayback.ts) | Reprodução da `resolutionTrace` | ✅ |
| [`src/multiplayer/protocol.ts`](../src/multiplayer/protocol.ts) / [`server.ts`](../server.ts) | Snapshot autoritativo com cooldown, `schemaVersion` no `RoomState` e validação de remetente | 🟡 (`schemaVersion` não validado; replay sem versão preenchida) |
| [`src/persistence/storageAdapter.ts`](../src/persistence/storageAdapter.ts) | Replays em `localStorage` | 🟡 (sem versão de motor) |
| [`src/ai/balanceSimulator.ts`](../src/ai/balanceSimulator.ts) / [`scripts/run-simulations.ts`](../scripts/run-simulations.ts) | Simulação headless + relatório com telemetria de cooldown | ✅ |

---

## 3. O que está claramente **pronto**

1. Derivação automática de unidades para **todas as 60 formas**, sem código por
   monstro (`getMonsterAbilityUnits`).
2. Separação primária/secundária com payload primário explícito e **13**
   primitivas ofensivas reconhecidas.
3. Cooldown pós-efeito com duas políticas (`effect_end` / `resolution_complete`),
   derivado por categoria + duração + `powerScore`.
4. Tick de cooldown em **turno próprio**, nunca por cascata/evolução/boost.
5. Grupos compartilhados e ledger por jogador.
6. Proteções anti-CC (1 jogada/turno, piso 1, proteção no turno seguinte,
   duração máx. 2 para mana/silêncio).
7. UI de cooldown (anel + estados) e painel de ciclo de vida.
8. Snapshot multiplayer completo com `abilityStates` e `abilityLedger`.
9. Logs de ciclo de vida com `abilityId`/`abilityUnitId`/`activationId`.
10. Trace de resolução para animação determinística.
11. **Suíte de testes de cooldown** (`cooldown.test.ts`, C1–C16) + teste 18
    atualizado para o contrato com duty cycle: **43/43** verdes.
12. **Telemetria agregada de cooldown** no relatório de simulação
    (`avgSecondaryCastsPerMatch`, `avgCooldownBlockedPerMatch`,
    `avgPassiveTriggersPerMatch`, `secondaryCastRatePct`,
    `avgCooldownTicksPerMatch`).
13. **Calibração por regra**: `secondaryCooldownMultiplier` /
    `passiveCooldownMultiplier` são aplicados em
    `buildActivationContext` → `beginActivation`, com recarga efetiva
    `clamp(round(cooldownTurns × multiplicador), 0, 10)` gravada em
    `AbilityRuntimeState.cooldownTurns`; `maxAbilityActivationsPerChain` limita
    `evaluateActivation`.
14. **Grupos compartilhados com isenção de mesmo monstro**
    (`sourceMonsterInstanceId`): passiva e secundária da mesma criatura não se
    bloqueiam.
15. **Identidade de `GAME_ACTION` validada no servidor**: a ação precisa vir do
    jogador do socket (`clientRoomMap`), senão é rejeitada com `ACTION_REJECTED`.
16. **Versionamento no fio**: `RoomState.schemaVersion`/`engineVersion`/
    `rulesetVersion` preenchidos em `CREATE_ROOM`.

---

## 4. O que está **parcial** (e por quê)

| Item | Falta |
| :--- | :--- |
| `reaction` | Nenhuma unidade de reação é criada; o tipo existe |
| fase `closing` | Nunca atribuída |
| §8 pendências | Só jogadas agendadas geram pendência; consumo/destruição não |
| §9 motivos de encerramento | 5 de 9 motivos nunca ocorrem |
| §19 | `stackingPolicy` sempre `no_stack` |
| §22 | Regra declarada é no-op |
| §31 | Telemetria **por unidade** (`collectRuntimeTelemetry`, `AbilityTelemetry`) sem consumidor |
| §18 | Grupo libera 1 turno antes da unidade em efeito persistente (F11, sem teste); isenção "mesmo monstro" implementada e **sem teste** |
| §17 | `maxSevereControlUptime` segue sem leitura; `reservePendingMoveReduction`/`consumePendingMoveReduction` existem e não são chamados (CC pendente) |
| §28 | 2 dos 7 eventos novos nunca são emitidos; `status`/`banner` da trace também não |
| §30 | `RoomState.schemaVersion` existe e não é validado por nenhum cliente; `ReplayRecord` declara `engineVersion`/`rulesetVersion` mas os gravadores não preenchem |

---

## 5. O que está **pendente / não verificável**

1. **§12, §20** — o número é usado no código para assuntos do spec mestre
   (stat tiles e modal de status), não para cooldown. Colisão de numeração entre
   dois documentos.
2. **§33, §34, §35** — nenhuma referência no código. Não é possível afirmar se
   estão implementados ou pendentes sem o texto da especificação.
3. Fora do escopo verificado: **mobile e animações em dispositivo real**
   (não foi possível executar UI neste ambiente) — **a verificar**.
4. **Multiplayer em runtime** (dois processos, reconexão real) — **a verificar**;
   não há teste automatizado de servidor.
5. **§27 verificado por leitura de componente**, não por execução de UI.
6. **CC pendente sem reserva** — `reservePendingMoveReduction` /
   `consumePendingMoveReduction` sem chamada (KNOWN_ISSUES §C7).
7. **Rollback de secundária no-op** — `rollbackNoOpActivation` só é chamado para
   passivas.
8. **`maxSevereControlUptime`** declarado e não verificado em runtime.
9. **`RoomState.schemaVersion` sem validação** no handshake; **`ReplayRecord`**
   declara `engineVersion`/`rulesetVersion` e nenhum gravador preenche.

---

## 6. Riscos para a próxima entrega

| Risco | Mitigação sugerida |
| :--- | :--- |
| Lacunas de teste (`multiplayer`, `rollbackNoOpActivation`, pendências, eliminação, silêncio, overrides de tanque) | Implementar os casos de TESTING.md §4.2 — o núcleo já está coberto por C1–C16 |
| Pendências internas do subsistema (CC pendente sem reserva, `maxSevereControlUptime` sem verificação, rollback de secundária no-op ausente) | Ver KNOWN_ISSUES §C7: ligar `reservePendingMoveReduction`/`consumePendingMoveReduction`, verificar uptime de CC severo e aplicar `rollbackNoOpActivation` na secundária |
| `powerScore` = 0 por `value` vs `amount` coloca unidades no bucket errado | Normalizar os efeitos e adicionar validação de schema |
| `schemaVersion` não validado e replays sem versão preenchida podem quebrar partidas antigas silenciosamente | Validar `schemaVersion` no handshake e preencher `engineVersion`/`rulesetVersion` nos dois gravadores de replay |
| Telemetria por unidade sem consumidor | Expor `collectRuntimeTelemetry` na UI/relatório ou remover |
| Decisões de balanceamento com amostras pequenas | Rodar `scripts/run-simulations.ts` com `--matches` ≥ 200 antes de concluir |

---

## 7. Documentos relacionados

- [POWER_BUDGET.md](POWER_BUDGET.md) — preço de poder e overrides
- [BALANCING.md](BALANCING.md) — método de balanceamento
- [MONSTER_SCHEMA.md](MONSTER_SCHEMA.md) — schema e derivação
- [EVENT_RESOLUTION.md](EVENT_RESOLUTION.md) — ordem de resolução e trace
- [TESTING.md](TESTING.md) — suíte e plano de testes
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — lista de problemas verificados
- [CHANGELOG.md](CHANGELOG.md) — versão 3.0.0
