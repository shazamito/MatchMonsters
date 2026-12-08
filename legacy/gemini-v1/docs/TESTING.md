# TESTING — Como Testar, o que Existe e o que Falta

> Suítes: [`src/tests/engine.test.ts`](../src/tests/engine.test.ts) (27 testes) e
> [`src/tests/cooldown.test.ts`](../src/tests/cooldown.test.ts) (16 testes de
> cooldown). Framework: `node:test` + `node:assert/strict`, executado por `tsx`.
> Runtime verificado: **Node v25.8.0** · **tsx v4.23.15**.
> Motor: `3.0.0-cooldown`.

---

## 1. Como executar

```bash
# forma canônica (script do package.json) — roda TODOS os arquivos *.test.ts
npm test

# equivalente explícito
npx --yes tsx --test src/tests/engine.test.ts
npx --yes tsx --test src/tests/cooldown.test.ts

# filtrar por nome de teste (node:test ≥ 18.17)
npx --yes tsx --test --test-name-pattern="C1" src/tests/cooldown.test.ts

# verificar tipagem antes de rodar
npm run lint
```

Observações práticas:

- **Não há watch mode, coverage, mocks, fixtures externas nem CI.** Não existe
  `.github/`, nenhum pipeline, nenhum relatório de cobertura.
- Os arquivos rodam **em sequência**, cada um com seus testes em ordem. Total
  medido: **~53 s** (dominado pelo teste 27, ~36 s, e pelo teste 11, ~17 s).
- Nenhum teste usa rede, DOM ou `localStorage`; tudo é motor puro — exceto
  `cooldown.test.ts`, que importa helpers puros de `src/ui/useResolutionPlayback`
  (`decodeBoardEncoding`, `matchTierFor`), sem montar React.
- Testes que dependem de tempo passam `nowMs` explícito (relógio simulado) em vez
  de esperar — ver teste 20.
- Determinismo: todos usam `createInitialBattleState(..., seed)` com seed fixa.

---

## 2. Estado atual — **43 de 43 passam**

Execução verificada neste checkout:

```
engine.test.ts    27 testes  ✔
cooldown.test.ts  16 testes  ✔
────────────────────────────────
ℹ tests 43   ℹ pass 43   ℹ fail 0   ℹ duration_ms 52666
```

> O teste 18, que estava vermelho por esperar valores **pré-3.0.0** de
> `computeMonsterCalculations`, foi atualizado: agora valida o contrato novo
> (`0 < periodicTotalDamage < 6`, `secondaryCooldownTurns = 3`,
> `secondaryDurationTurns = 2`, `secondaryUptime = 0,4` e
> `damagePerMana = maxPotentialDamage / 6`).

---

## 3. `engine.test.ts` — os 27 grupos do motor

| # | Grupo / título resumido | O que realmente valida | Status |
| ---: | :--- | :--- | :---: |
| 1 | Catálogo 30 + 30 | 30 espécies base, 60 formas, toda base tem `evolution` apontando para uma `stage 2` | ✅ |
| 2 | Tabuleiro inicial 8×8 | 25 seeds: sem combinações prontas e com ≥ 1 jogada válida | ✅ |
| 3 | Detecção de combinações | Horizontal, vertical, T, L, cruz, sem duplicar células | ✅ |
| 4 | Troca inválida/válida | Inválida não consome jogada; válida consome 1 | ✅ |
| 5 | Gravidade e cascatas | Sem buracos, reposição pelo topo, embaralhamento quando travado | ✅ |
| 6 | Jogada extra 4+ | Bônus por combinação de 4+ e limite por turno | ✅ |
| 7 | Mana → habilidade automática | Mana carrega, dispara sozinha, causa dano e aplica status | ✅ |
| 8 | Evolução e Boost | 4 frutas + 1 jogada, mana preservada, dispara se completar | ✅ |
| 9 | Idempotência e timeout | `actionId` duplicado, fora de turno, `END_TURN_TIMEOUT`, desistência | ✅ |
| 10 | 3–6 jogadores | Anti-foco, equipes, coop com boss | ✅ |
| 11 | Replays e import dinâmico | Duas execuções com mesma seed/ações ⇒ mesmo estado; `registerOrUpdateMonster` sem regressão | ✅ (~17 s) |
| 12 | 60 formas com primária/secundária/passiva | Existência dos textos (`primaryDescription`, `secondaryDescription`, `passive.name/description`, `evolutionBonusSummary`) + 1 passiva real (`bubblin` `on_berry_collect`) | ✅ (cobertura de texto, não de mecânica) |
| 13 | Match Bonus 5/6 peças | +5 PV e +5 PV & 5 de dano | ✅ |
| 14 | Grupo A — isolamento de mana | Combinação do ativo nunca dá mana ao adversário | ✅ |
| 15 | Grupo B — `skill_destroy` vs `skill_collect` | Destruir não coleta mana nem dá jogada extra; coletar não dá bônus 4/5/6 | ✅ |
| 16 | Grupo C — Match Bonus on/off | Comportamento difere entre modos | ✅ |
| 17 | Grupos D & E — CC e mana block | `sleep`/`stun` bloqueiam slot mantendo 1; `mana_block` impede ganho | ✅ |
| 18 | Grupos F & G — `valid_moves` e cálculos N3 | Status por jogada válida + contrato de `computeMonsterCalculations` **com duty cycle** | ✅ (atualizado na 3.0.0) |
| 19 | Grupo H — IA sem oráculo | Difícil/Especialista decidem igual com `rngState` diferente | ✅ |
| 20 | Grupo I — timer de 25 s | Renovação por jogada, +1 jogada, rejeição pós-deadline, timeout parcial/total | ✅ |
| 21 | Grupo J — matemática | UP, curva ±18%, IE `[1,18; 1,48]`, burst ≤ 28%, spawn de fruta 13% | ✅ |
| 22 | Antistalling da primária | Primária ofensiva sempre resolve; alternância de postura (`bubblin`/`aquarion`) | ✅ |
| 23 | Escudo/heal | Teto 24, decaimento 20%, quebra de escudo, anti-cura −35%, métricas efetivas vs brutas | ✅ |
| 24 | Coleta regional e passivas de cor | 2×2 / 3×2, passiva de outra cor, contramedida de marcadores | ✅ |
| 25 | Pressão de arena e desempate | Rodadas 13–24, desempate por `hp/maxHp`, empate técnico | ✅ |
| 26 | Seleção clássica | Exclusividade de espécie, draft de 4 elementos, viabilidade 2–6 jogadores | ✅ |
| 27 | Benchmark stalling | 12 partidas stalling + 16 partidas pareadas; P50 e taxa de longas | ✅ (~39 s) |

---

## 4. `cooldown.test.ts` — os 16 testes do sistema de cooldown

Arquivo novo da 3.0.0. Mistura **testes unitários** (helpers puros de
`lifecycleEngine`) com **testes de integração** (via `applyBattleAction`).

| Teste | Categoria | O que valida |
| :--- | :--- | :--- |
| **C1** | `persistent` | Tabela temporal: duração 2 + cooldown 3 ⇒ efeito nos turnos 1–2, recarga 3–4–5, disponível no 6 (estado lido no **início** de cada turno) |
| **C2** | `instant` | Cooldown 1 **não** conta o turno de ativação ⇒ disponível no turno 3 |
| **C3** | `lifecycle` | Efeito ativo bloqueia reativação (`reason: 'effect_active'`) e a recarga permanece zerada |
| **C4** | `closure` | `closeEffect('purified')` inicia recarga **integral** (3, não parcial) e bloqueia com `reason: 'cooldown'` |
| **C5** | `combos/limites` | Máx. 1 ativação por cadeia (`already_activated_this_chain`) e por turno (`activation_cap_reached`) |
| **C6** | `shared` | Grupo compartilhado bloqueia o 2º monstro (`shared_cooldown`) e libera após o ciclo completo (efeito + recarga) |
| **C7** | `collective control` | Máx. 1 jogada removida por turno, nunca as duas, proteção no turno seguinte, liberação no turno 3 |
| **C8** | `collective control` | `clampDenialDuration` limita `mana_block`/`silence` a 2 turnos |
| **C9** | `catalog invariants` | 60 formas: primária com ≥ 1 primitiva ofensiva e cooldown 0; secundária/passiva com cooldown ≥ 1, uptime ≤ 0,6, duração ≤ `maxEffectDuration`, `maxActivationsPerAction = 1` |
| **C10** | `evolução` | `abilityId` de primária e secundária preservado entre base e evolução (mesma família) |
| **C11** | `integração` | 2ª conjuração com efeito ativo: primária causa dano normalmente, secundária registra `ability_blocked` com `#secondary` |
| **C12** | `combos` | Cascatas e jogadas extras **não** reduzem cooldown |
| **C13** | `evolução/boost` | Evolução **não** limpa recarga (preserva 2) nem reinicia efeito; Boost não reduz recarga |
| **C14** | `trace` | `resolutionTrace` contém `swap`, `match` e `board`, com ≥ 3 células na combinação e `boardEncoding` decodificável |
| **C15** | `legado` | `cooldownSystemEnabled: false` mantém a unidade `available` e ainda aplica o efeito secundário (Queimadura) |
| **C16** | `contratos` | `ignix` com secundária `dot`/CD 3/duração 2; exatamente **2** formas sem secundária; helpers de tier |

### 4.1 Categorias do plano × cobertura real

| Categoria planejada | Status | Testes |
| :--- | :---: | :--- |
| `lifecycle` | ✅ implementado | C1, C3 |
| `instant` | ✅ implementado | C2 |
| `persistent` | ✅ implementado | C1, C3 |
| `closure` (encerramento precoce) | 🟡 parcial | C4 cobre **purificação**; faltam `consumed`, `target_eliminated`, eliminação do dono e `rollbackNoOpActivation` |
| `combos` | ✅ implementado | C5, C12 |
| `evolution/boost` | ✅ implementado | C10, C13 |
| `collective control` | ✅ implementado | C7, C8 |
| `sustain` | 🟡 parcial | C9 valida uptime ≤ 0,6 e C16 valida `ignix`; falta validar overrides de tanque (`shelloo`/`tidalguard`/`titanrock`) e o caso redundante de `pebblor` |
| `multiplayer` | ⛔ pendente | Nenhum teste de `server.ts`, snapshot, reconexão ou replay com cooldown |

### 4.2 Lacunas explícitas que continuam abertas

1. **`rollbackNoOpActivation`** — não há teste de ativação sem efeito (ex.: Escudo
   já no teto) devolvendo a disponibilidade sem cobrar cooldown.
2. **Efeitos pendentes (§8)** — `add_extra_moves` com `immediateMove: false`
   seguido de `closeResolvedPendingEffects` não é testado.
3. **Eliminação como encerramento** — `purgeEffectsForEliminatedPlayer` e
   `closeEffect('target_eliminated')` não são exercitados.
4. **Silêncio** — `evaluateActivation` com `silenced: true` não é testado
   (C8 valida apenas o clamp de duração).
5. **Telemetria** — `collectRuntimeTelemetry` e os contadores
   `stats.abilityBlocks/secondaryCasts/passiveTriggers/cooldownTicks` não são
   assertados.
6. **Multiplayer** — sem teste de servidor, `ROOM_STATE`, reconexão ou replay
   versionado.
7. **Descrição × efeito** — nenhum teste compara `describeEffect`/descrições do
   catálogo com os efeitos (origem dos drifts de `ashdragon`, `phantix`,
   `teslorex`, `frostip`).
8. **`cooldownSystemEnabled=false`** — C15 cobre 1 caminho; não cobre evolução,
   passivas nem grupos compartilhados no modo legado.
9. **Calibração por regra** — `secondaryCooldownMultiplier`,
   `passiveCooldownMultiplier` e `maxAbilityActivationsPerChain` são consumidos
   pelo motor, mas **nenhum teste** os exercita (nem o clamp `0..10` da recarga
   efetiva).
10. **Isenção de grupo para o mesmo monstro** (`sourceMonsterInstanceId`) — sem
    teste: C6 cobre dois monstros distintos.
11. **Servidor** — a validação de identidade em `GAME_ACTION` e o
    `RoomState.schemaVersion` não têm teste automatizado.

### 4.3 Prioridade sugerida

1. `rollbackNoOpActivation` + efeitos pendentes (2 testes baratos, caminhos
   fáceis de quebrar).
2. Eliminação e silêncio (fecham a categoria `closure`).
3. Overrides de tanque + `pebblor` (fecham `sustain`).
4. Testes de servidor/reconexão (categoria `multiplayer`).
5. Teste de contrato descrição × efeito (evita regressão dos drifts).

---

## 5. Ferramentas de verificação além da suíte

| Comando | O que faz |
| :--- | :--- |
| `npm run lint` | `tsc --noEmit` |
| `npx tsx scripts/run-simulations.ts [--matches=400] [--baseline=120] [--seed=20261207]` | Simulação headless com percentis de duração, win rate por elemento/monstro, **telemetria de cooldown** (casts de secundária, bloqueios por recarga, ticks) e comparação com baseline sem cooldown; gera `docs/SIMULATION_REPORT.md` + `simulation-report.json` |
| `npx tsx scripts/generate-monster-catalog.ts` | Regenera a tabela de [MONSTER_CATALOG.md](MONSTER_CATALOG.md) |

---

## 6. Como escrever um teste de cooldown (receita)

O padrão de `cooldown.test.ts` já resolve os dois níveis:

**Unitário (rápido, determinístico):** use `unitFixture`/`runtimeFixture` +
`beginActivation` + `tickOwnerTurnEnd` e leia `phase`,
`effectRemainingTurns`, `remainingCooldown`.

```ts
const unit = unitFixture({ effectDurationTurns: 2, cooldownTurns: 3 });
const rt = runtimeFixture(unit);
const ledger = createPlayerAbilityLedger();
ledger.ownerTurnIndex = 1;

beginActivation({ unit, state: rt, ledger, ctx: ctx(1) });
assert.equal(rt.phase, 'effect_active');
assert.equal(rt.remainingCooldown, 0);       // recarga não corre no efeito
for (let turn = 1; turn <= 2; turn++) tick(rt, unit, ledger, turn);
assert.equal(rt.phase, 'cooldown');
assert.equal(rt.remainingCooldown, 3);
```

**Integração:** use `createInitialBattleState` + `forceTurn` +
`craftFireMatchBoard` e `applyBattleAction`, lendo
`monster.abilityStates` e `combatLog`.

Dicas:

- Prefira monstros com secundária **instantânea** (`titanrock`, `pebblor`,
  `blazebun`) para cooldown puro e **persistentes** (`ignix`, `shelloo`,
  `mistfin`) para efeito + janela.
- Sempre valide `actorLedger.ownerTurnIndex`, não `state.turnNumber`.
- Nomeie os testes como `C<n>.` para manter a ordem e o agrupamento.

---

## 7. Checklist de PR

- [ ] `npm run lint` sem erros
- [ ] `npm test` — hoje **43/43**
- [ ] Se mexeu em `catalog.ts`: regenerar [MONSTER_CATALOG.md](MONSTER_CATALOG.md)
- [ ] Se mexeu em preço de efeito: atualizar [POWER_BUDGET.md](POWER_BUDGET.md)
- [ ] Se mexeu em cooldown/estado: adicionar caso em `cooldown.test.ts` na
      categoria correspondente (§4.1)
- [ ] Se mexeu em `BattleState`: verificar serialização JSON e snapshot multiplayer
- [ ] Se mexeu em `resolutionTrace`: verificar `TRACE_MAX_STEPS` e o teto de
      3.200 ms da reprodução
- [ ] Se mexeu em `botEngine`/`balanceSimulator`: rodar
      `scripts/run-simulations.ts` com amostra ≥ 200 para não decidir com ruído
