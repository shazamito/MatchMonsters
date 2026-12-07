# Documentação — Match Monsters (TTApps)

Esta pasta é a **referência canônica** do motor a partir da versão
`3.0.0-cooldown` / ruleset `ttapps-classic-cooldown-v1`.

> **Origem da decisão.** O sistema universal de cooldown pós-efeito é uma decisão
> de design da **TTApps**. **Não** é regra oficial do Plato. Nenhum documento
> daqui deve ser lido como regra oficial de torneio ou de plataforma.

---

## 1. Por onde começar

| Você vai… | Leia nesta ordem |
| :--- | :--- |
| **entender o sistema de cooldown** | [COOLDOWN_SYSTEM.md](COOLDOWN_SYSTEM.md) → [ABILITY_LIFECYCLE.md](ABILITY_LIFECYCLE.md) → [EVENT_RESOLUTION.md](EVENT_RESOLUTION.md) |
| **mexer em números / balancear** | [POWER_BUDGET.md](POWER_BUDGET.md) → [BALANCING.md](BALANCING.md) → [BUFF_UPTIME.md](BUFF_UPTIME.md) |
| **criar ou editar um monstro** | [MONSTER_SCHEMA.md](MONSTER_SCHEMA.md) → [MONSTER_CATALOG.md](MONSTER_CATALOG.md) → [POWER_BUDGET.md](POWER_BUDGET.md) §8 |
| **trabalhar em status/CC** | [STATUS_SYSTEM.md](STATUS_SYSTEM.md) → [CROWD_CONTROL.md](CROWD_CONTROL.md) → [SHARED_COOLDOWNS.md](SHARED_COOLDOWNS.md) |
| **mexer no servidor/multiplayer** | [MULTIPLAYER_PROTOCOL.md](MULTIPLAYER_PROTOCOL.md) → [EVENT_RESOLUTION.md](EVENT_RESOLUTION.md) §11-§12 |
| **rodar/estender testes** | [TESTING.md](TESTING.md) → [KNOWN_ISSUES.md](KNOWN_ISSUES.md) |
| **saber o que falta** | [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) → [KNOWN_ISSUES.md](KNOWN_ISSUES.md) → [CHANGELOG.md](CHANGELOG.md) |
| **publicar o jogo pelo GitHub** | [GITHUB_ACTIONS_DEPLOY.md](GITHUB_ACTIONS_DEPLOY.md) |
| **ver evidências medidas** | [SIMULATION_REPORT.md](SIMULATION_REPORT.md) (1000 partidas + 300 baseline) → [screenshots/](screenshots/README.md) (layout e animações em celular) |

---

## 2. Núcleo do sistema de cooldown

| Documento | Descrição em uma linha |
| :--- | :--- |
| [COOLDOWN_SYSTEM.md](COOLDOWN_SYSTEM.md) | Visão geral do subsistema de recarga pós-efeito: por que existe, o que é decisão da TTApps, quais contratos e regras ele impõe ao motor. |
| [ABILITY_LIFECYCLE.md](ABILITY_LIFECYCLE.md) | A máquina de estados por unidade de habilidade, campo a campo, com as proteções contra reentrância e ativações vazias. |
| [EVENT_RESOLUTION.md](EVENT_RESOLUTION.md) | Ordem completa de resolução de uma ação (troca → cascatas → recursos → fila de habilidades → status por jogada → turno) e o significado de cada passo da `resolutionTrace`. |
| [SHARED_COOLDOWNS.md](SHARED_COOLDOWNS.md) | Grupos compartilhados de cooldown: como impedem dois monstros de alternar habilidades equivalentes para manter cobertura permanente. |
| [BUFF_UPTIME.md](BUFF_UPTIME.md) | A matemática que calibra duração, cooldown e disponibilidade (uptime, duty cycle, derivação de cooldown). |
| [CROWD_CONTROL.md](CROWD_CONTROL.md) | Controle coletivo por jogador: limites anti-CC-lock, proteção do turno seguinte, clamps de duração e imunidades. |
| [STATUS_SYSTEM.md](STATUS_SYSTEM.md) | Status por jogador: unidades de duração, políticas de acumulação, processamento por turno e por jogada e encerramento vinculado à habilidade. |

## 3. Dados, números e conteúdo

| Documento | Descrição em uma linha |
| :--- | :--- |
| [POWER_BUDGET.md](POWER_BUDGET.md) | Como o poder é precificado: Unidade Universal de Poder, pesos por primitiva, curva de orçamento, desconto de frequência, IE, teto de burst e a lista de overrides com justificativa. |
| [BALANCING.md](BALANCING.md) | Metodologia de balanceamento: poder nominal × esperado por turno, frequência, uptime, curvas de custo, equilíbrio transitivo, procedimento de re-tuning e checklist. |
| [MONSTER_SCHEMA.md](MONSTER_SCHEMA.md) | O schema de `MonsterDefinition`, como primária/secundária/passiva são derivadas, como adicionar um monstro, regras de validação e formato de override. |
| [MONSTER_CATALOG.md](MONSTER_CATALOG.md) | Tabela **gerada por script** com todas as 60 formas: payload primário, secundário com duração/cooldown/uptime/grupo e passiva com cooldown. |
| [ANTISTALLING.md](ANTISTALLING.md) | As oito camadas que impedem partidas infinitas: janelas de cooldown, anti-CC, teto/decaimento de escudo, anti-cura, pressão de arena, teto de burst, desempate por rodadas e limite absoluto de turnos. |

## 4. Engenharia, protocolo e qualidade

| Documento | Descrição em uma linha |
| :--- | :--- |
| [MULTIPLAYER_PROTOCOL.md](MULTIPLAYER_PROTOCOL.md) | Lista de mensagens, sincronização por snapshot autoritativo, estado de cooldown no fio, determinismo/reconexão, versionamento e lacunas pendentes. |
| [TESTING.md](TESTING.md) | Como rodar as suítes, o que cada um dos 27 grupos do motor e dos 16 testes de cooldown cobre de fato, o estado atual (43/43) e as lacunas que restam. |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md) | Lista honesta e classificada por severidade dos problemas verificados no código (descrições divergentes, configurações mortas, lacunas de protocolo). |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Checklist das seções §2–§35 da especificação de cooldown com status implementado/parcial/pendente e ponteiros de arquivo. |
| [SIMULATION_REPORT.md](SIMULATION_REPORT.md) | **Gerado** por `scripts/run-simulations.ts`: duração (p50–p99), pressão, simetria 1º/2º, comparação com baseline sem cooldown, benchmark de stalling, uptime/duty cycle por secundária e desempenho por monstro. |
| [CHANGELOG.md](CHANGELOG.md) | Entrada 3.0.0: sistema de cooldown, mudanças de motor, novos eventos de log, novos estados de UI, trabalho de mobile/animação **em andamento** e notas de migração. |

---

## 5. Convenções destes documentos

1. **Idioma:** português do Brasil, técnico e direto.
2. **Fonte única:** todo número tem origem em código ou em script citado. Quando
   não há medição, o texto diz **"a medir"** ou **"a verificar"** — nunca um valor
   inventado.
3. **Sem duplicação de preço:** as constantes de poder vivem em
   [POWER_BUDGET.md](POWER_BUDGET.md); os demais documentos referenciam, não
   repetem.
4. **Tabela gerada:** [MONSTER_CATALOG.md](MONSTER_CATALOG.md) é produzida por
   `scripts/generate-monster-catalog.ts` importando as definições reais. Não
   edite as linhas à mão.
5. **Versões:** `ENGINE_VERSION = '3.0.0-cooldown'` e
   `RULESET_VERSION = 'ttapps-classic-cooldown-v1'` aparecem em todo `BattleState`.
6. **Escopo de verificação:** o que dependia de execução de UI/mobile ou de dois
   processos de servidor está marcado como não verificado.
7. **Artefatos gerados** (não versionados como fonte): `docs/SIMULATION_REPORT.md`
   e `simulation-report.json` saem de
   `npx tsx scripts/run-simulations.ts`; a tabela de
   [MONSTER_CATALOG.md](MONSTER_CATALOG.md) sai de
   `npx tsx scripts/generate-monster-catalog.ts`. Regenerar
   sempre que o motor ou o catálogo mudarem.

## 6. Documentos na raiz (legado)

Continuam válidos como histórico, mas **não** são a referência canônica do
sistema de cooldown:

- [`README.md`](../README.md) — visão geral do produto;
- [`ARCHITECTURE.md`](../ARCHITECTURE.md) — arquitetura e `ActionWindow` (o
  `ActionWindow` descrito lá tem `phase` com nomes antigos; o código usa
  `awaiting_action`/`resolving_action`/`transitioning`/`expired`/`finished`);
- [`GAME_RULES.md`](../GAME_RULES.md), [`DEPLOYMENT.md`](../DEPLOYMENT.md),
  [`ROADMAP.md`](../ROADMAP.md);
- [`CHANGELOG.md`](../CHANGELOG.md) — histórico até a 2.0.0;
- relatórios de auditoria/balanceamento (`MATH_BALANCE_REPORT.md`,
  `PAIRWISE_DOMINANCE_MATRIX.md`, `MATCH_DURATION_DISTRIBUTION_REPORT.md`,
  `SENSITIVITY_ANALYSIS_REPORT.md`, `FINAL_STRATEGIC_BALANCE_VERDICT.md`, …).

> ⚠️ Vários desses relatórios declaram percentuais **sem seed, amostra ou
> script**. Não são reproduzíveis a partir do repositório e não devem ser
> citados como evidência. Ver [KNOWN_ISSUES.md](KNOWN_ISSUES.md) §E6.

## 7. Mapa rápido do código

| Caminho | Papel |
| :--- | :--- |
| `src/core/rules/types.ts` | Contratos: `BattleState`, `MonsterDefinition`, `CombatEventLog`, `ResolutionStep`, `MatchRulesConfig` |
| `src/core/abilities/lifecycleTypes.ts` | Tipos do ciclo de vida, limites de CC, telemetria |
| `src/core/abilities/lifecycleEngine.ts` | Máquina de estados, tick, grupos, anti-CC, `toAbilityUiView` |
| `src/core/abilities/uptimeMath.ts` | Preço de poder, categorias, cooldown, uptime, duty cycle |
| `src/core/abilities/abilityRegistry.ts` | Derivação primária/secundária/passiva e `syncMonsterAbilityStates` |
| `src/core/combat/battleEngine.ts` | Motor autoritativo, logs, trace, turnos, versões |
| `src/core/balance/mathBalanceEngine.ts` | Auditoria de orçamento, curva, IE, burst |
| `src/content/monsters/catalog.ts` | 60 formas |
| `src/content/monsters/abilityTuningOverrides.ts` | Exceções explícitas |
| `src/multiplayer/protocol.ts` / `server.ts` | Protocolo e servidor autoritativo |
| `src/persistence/storageAdapter.ts` | Perfil, settings e replays (`localStorage`) |
| `src/ui/useResolutionPlayback.ts` | Reprodução da `resolutionTrace` |
| `src/tests/engine.test.ts` + `src/tests/cooldown.test.ts` | Suítes: 27 testes de motor + 16 de cooldown |
