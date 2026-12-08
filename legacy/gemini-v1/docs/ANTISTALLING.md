# ANTISTALLING — Mecanismos Contra Partidas Travadas

> Objetivo: **nenhuma partida pode durar para sempre**, e nenhuma composição pode
> vencer apenas "não morrendo". Todo mecanismo aqui é determinístico, auditável no
> `combatLog` e verificável por simulação.
> Motor: `3.0.0-cooldown`. O sistema de cooldown é decisão da TTApps, não regra
> oficial do Plato.

---

## 1. Camadas de defesa (visão geral)

Há **oito** camadas independentes. Elas são redundantes de propósito: nenhuma
depende de outra para encerrar a partida.

| # | Camada | Alavanca | Onde |
| ---: | :--- | :--- | :--- |
| 1 | Janelas de cooldown | uptime máximo por categoria | `uptimeMath.ts` / `lifecycleEngine.ts` |
| 2 | Limites de controle coletivo (anti-CC-lock) | 1 jogada/turno, nunca as duas, duração ≤ 2 | `lifecycleTypes.ts` / `lifecycleEngine.ts` |
| 3 | Teto e decaimento de Escudo | `maxShieldCap = 24`, −20%/turno | `battleEngine.applyShieldToPlayer` / `advanceTurn` |
| 4 | Anti-cura | `anti_heal` −35% (20–70%) | `battleEngine.applyHealToPlayer` |
| 5 | Pressão de Arena | curas/novos Escudos caem de 100% até 20% | `computeArenaHealShieldEffectivenessPct` |
| 6 | Desempate por rodadas | `maxCompletedRounds = 24` por proporção `hp/maxHp` | `resolveMaxRoundsTiebreaker` |
| 7 | Limite absoluto de turnos | `maxTurnsLimit = 48` | `advanceTurn` |
| 8 | Teto de burst | `≤ 28%` da vida máxima (22,4 UP) por conjuração | `mathBalanceEngine` + teste 21 |

---

## 2. Camada 1 — Janelas de cooldown

Antes do sistema de cooldown, uma secundária persistente podia ser reaplicada a
cada conjuração e manter uptime ~100% (renovação infinita). Agora:

- **Durante o efeito a habilidade está indisponível** — não há renovação (§2).
- O cooldown **só começa no encerramento** do efeito; depois corre por
  `cooldownTurns` turnos próprios completos.
- O uptime máximo teórico é limitado pela faixa da categoria: `control` 10–20%,
  `denial` 15–30%, `immunity` 10–25%, `mitigation`/`sustain`/`dot`/`tempo`
  25–40%.
- `maxEffectDuration ≤ 4` turnos: nenhuma habilidade fica ativa indefinidamente.
- **Grupos compartilhados** (`heavy_mitigation`, `sustain_regen`,
  `cc_action_reduction`, `mana_denial`, `immunity_window`, `extra_actions`,
  `resource_burst`, `board_control`) impedem que dois monstros alternem
  habilidades equivalentes para manter disponibilidade permanente. A isenção é
  para o **mesmo** monstro (`sourceMonsterInstanceId`): passiva e secundária da
  mesma criatura não se bloqueiam.
- Encerramento precoce (purificação, consumo, remoção, eliminação do dono)
  **não devolve** a habilidade: inicia o cooldown **integral** (`closeEffect`).

Resultado medido no catálogo atual: a maior secundária tem `cooldownTurns = 4`
(5 formas: `glacior`, `stormagon`, `dreamlet`, `hypnox`, `illusip`) e nenhuma
secundária instantânea tem cooldown abaixo de 1.

---

## 3. Camada 2 — Controle coletivo (anti-CC-lock)

`CROWD_CONTROL_LIMITS` (valores oficiais da TTApps, em `lifecycleTypes.ts`):

| Limite | Valor |
| :--- | :--- |
| Jogadas básicas removidas **cumulativamente** por turno | `maxMovesRemovedPerTurn = 1` |
| Piso de jogadas após controle | `minMovesAfterControl = 1` (nunca zera as duas) |
| Duração máxima de `mana_block` | `maxManaBlockTurns = 2` |
| Duração máxima de `silence` | `maxSilenceTurns = 2` |
| Cobertura máxima de controle severo no tempo | `maxSevereControlUptime = 0,20` |

Fluxo no motor (`planMoveReduction` → `registerMoveReduction`):

1. No início do turno do jogador, `sleep`/`stun` acumulam `ccBlockedMoves`.
2. `planMoveReduction` aplica: proteção do turno → orçamento de 1 jogada/turno →
   piso de 1 jogada.
3. Se a proteção coletiva impediu a redução, o log emite `cc_protected` e o
   jogador ganha `stats.ccPrevented`.
4. `registerMoveReduction` arma `protectedOwnerTurn = turno + 1`: **o turno
   seguinte é imune a nova redução**.
5. `sleep`/`stun` são forçados a **1 turno** (`applyStatusToPlayer`).
6. `mana_block`/`silence` são limitados a 2 turnos e armam imunidade de 1 turno
   (`registerResourceDenial`); novas tentativas geram `cc_protected`.

A proteção é **compartilhada entre todas as fontes** — não adianta dois monstros
aplicarem controle no mesmo turno.

---

## 4. Camada 3 — Escudo: teto e decaimento

```
maxShieldCap = 24                       # 30% da vida de referência (80)
decaimento  = max(1, floor(escudo × 0,20))  # no início do turno do dono, a partir da 1ª rodada
```

- O teto é aplicado **por jogador** no momento da concessão
  (`applyShieldToPlayer`), não no dano.
- O decaimento é contabilizado em `stats.shieldsDecayed` e ocorre **antes** dos
  efeitos periódicos do turno.
- Consequência antistalling: empilhar escudo não acumula indefinidamente; mesmo
  com cooldown curto (2 turnos nos tanques), o Escudo efetivo médio é limitado.

---

## 5. Camada 4 — Anti-cura

`anti_heal` reduz a cura recebida em `clamp(value, 20, 70)%` (padrão 35%).
Aplicado em `applyHealToPlayer` **antes** da Pressão de Arena, portanto os efeitos
se multiplicam (não se somam).

---

## 6. Camada 5 — Pressão Antistalling da Arena

```
rodadaAtual = completedRounds + 1
se rodadaAtual < 13:        eficácia = 100%
senão:                      eficácia = max(20% ; 100% − (rodadaAtual − 13 + 1) × 10%)
```

`arenaFatigueStartRound = 13`, `arenaFatigueStepPct = 10`,
`arenaFatigueFloorPct = 20` (`DEFAULT_CLASSIC_RULES`).

| Rodada | `completedRounds` | Eficácia de curas e **novos** Escudos |
| ---: | ---: | ---: |
| 1–12 | 0–11 | 100% |
| 13 | 12 | 90% |
| 14 | 13 | 80% |
| 15 | 14 | 70% |
| 16 | 15 | 60% |
| 17 | 16 | 50% |
| 18 | 17 | 40% |
| 19 | 18 | 30% |
| 20–24 | 19–23 | **20% (piso)** |

Detalhes que importam:

- A eficácia é recalculada **ao fim de cada rodada completa** (quando o último
  jogador da ordem encerra o turno) e gravada em
  `BattleState.arenaHealShieldEffectivenessPct`.
- Ela afeta **cura** (`applyHealToPlayer`, incluindo `regen`) e **novos Escudos**
  (`applyShieldToPlayer`). **Não** reduz Escudo já existente (esse é reduzido pelo
  decaimento de 20%).
- Emite log `arena_fatigue` com `amount` = eficácia atual.
- A contagem usa **rodadas completas**, não turnos: em partidas de 4 jogadores
  todos passam pelo mesmo número de turnos antes de qualquer corte. Isso é
  simetria, não generosidade.

### 6.1 Battle Royale — tempestade

A partir do turno 16, no modo `battle_royale`:

```
danoTempestade = min(12, floor((turnNumber − 12) / 2))   # aplicado ao jogador ativo
```

Log `anomaly`. É uma camada **adicional** e exclusiva do modo; não substitui a
pressão de arena.

---

## 7. Camada 6 — Desempate por rodadas completas

```
maxRounds = rules.maxCompletedRounds ?? max(12, floor(maxTurnsLimit / max(2, jogadores)))
```

Com os padrões clássicos, `maxCompletedRounds = 24`.

Quando o último jogador da ordem encerra a rodada 24 (`completedRounds >= 24`),
`resolveMaxRoundsTiebreaker`:

1. Ordena os vivos por **`hp / maxHp`** (não por PV bruto). Isso neutraliza a
   compensação de iniciativa (1º jogador 80 PV, 2º 85 PV).
2. Se a diferença entre o 1º e o 2º for `< 0,0001` → **empate técnico explícito**
   (`isDraw = true`, `winnerIds = []`), com log `game_over` explicando.
3. Caso contrário, vence o maior percentual de vitalidade (`winnerIds`,
   `winnerTeamId`), com log citando o percentual.

Observações:

- A partida **nunca** termina por "quem tem mais jogadores vivos" no limite; o
  critério é sempre proporcional.
- Em modos de time (2v2/3v3), a ordenação é **individual** — o vencedor declarado
  é o jogador líder, e `winnerTeamId` acompanha. Isso é uma aproximação conhecida
  (ver KNOWN_ISSUES.md).

---

## 8. Camada 7 — Limite absoluto de turnos

```
se turnNumber > maxTurnsLimit (= 48) → resolveMaxRoundsTiebreaker()
```

É a rede de segurança caso a rodada completa não seja detectada (jogadores
eliminados no meio de um ciclo, por exemplo). Nunca dispara em partidas normais
de 2 jogadores (48 turnos = 24 rodadas).

Modo `training` **nunca** encerra por morte, arena ou limite: o dummy é curado ao
morrer. É o único modo isento.

---

## 9. Camada 8 — Teto de burst

```
razãoBurst = (danoDiretoEsperado + danoPeriódicoNominal) / 80
limite     = 0,28   → 22,4 UP em uma única conjuração
```

Esta camada **não é um clamp em runtime**: o motor não corta dano em 22,4. É uma
**restrição de conteúdo**, verificada por auditoria (`evaluateMonsterMathBalance`,
`burstRiskFlag`) e pelo teste 21 (`≤ 28%` da vida máxima): o dano de **uma**
conjuração precisa ficar abaixo de 22,4 UP.

Por que entra no antistalling:

- Se uma única conjuração pudesse tirar > 28% da vida, a partida passaria a ser
  decidida por quem carrega a mana primeiro, não por gestão de recursos, escudo e
  janelas — o que incentiva composições de "segurar até o burst" em vez de jogar.
- Combinado com a Pressão de Arena (curas/escudos caindo) e o desempate por
  proporção de vida, o teto garante que o **late game** seja jogável: ninguém
  perde de 100 a 0 em um turno, e a partida caminha para o limite de rodadas em
  vez de terminar por acidente.
- O dano periódico entra **nominal** (`value × duration`, sem desconto γ), o que
  torna o teto conservador para DoTs.

Estado atual medido: **nenhuma das 60 formas** dispara `burstRiskFlag`; a maior
razão é `infernox = 0,237` (23,7% de 80 PV).

> Para o preço do poder e a fórmula completa, ver
> [POWER_BUDGET.md](POWER_BUDGET.md) §7.1.

---

## 10. Interação com o sistema de cooldown (o que mudou na 3.0.0)

| Antes | Depois |
| :--- | :--- |
| Secundária persistente podia ser renovada a cada conjuração | Não há renovação durante o efeito; cooldown só começa no encerramento |
| Uptime podia chegar a 100% | Uptime máximo por categoria (10%–50%) |
| Dois monstros podiam alternar habilidades equivalentes | Grupos compartilhados bloqueiam a alternância |
| Stun/sleep podiam remover as duas jogadas | Máx. 1 jogada removida/turno + proteção no turno seguinte |
| Escudo sem teto efetivo de renovação | Teto 24 + decaimento 20% + cooldown pós-efeito |
| Purificar um DoT "resetava" a ameaça | Purificação **inicia o cooldown integral** da fonte — o efeito não volta logo |
| Pressão de arena afetava cura/escudo | Igual, mas agora a fonte também tem janela de vulnerabilidade contabilizável |

**A janela de cooldown é o contrajogo.** Depois que um efeito encerra, o dono fica
previsivelmente vulnerável por `cooldownTurns` turnos próprios. A ficha de Nível 3
expõe isso em `countermeasures`:

> "A janela de vulnerabilidade de N turno(s) próprios após o efeito é o melhor
> momento para atacar."

---

## 11. Evidência medida

### 11.1 Benchmark dedicado a stalling

Relatório oficial (`docs/SIMULATION_REPORT.md` §4, gerado por
`scripts/run-simulations.ts`) — confronto `stalling_specialist` ×
`stalling_specialist` em duelo clássico:

| Métrica | Valor |
| :--- | ---: |
| Partidas | 16 |
| Rodadas completas médias | **10,0** |
| P50 / P90 / P95 | 10 / 12 / 14 |
| Partidas longas (> 20 rodadas) | **0%** |
| Pressão ofensiva líquida por rodada | **13,54** (> 0) |

Interpretação: mesmo o confronto mais propenso a empate (cura × cura) encerra em
~10 rodadas e mantém pressão positiva. O teste 27 da suíte falha se a pressão for
≤ 0, se `P50` sair de `[4, 22]` ou se a taxa de partidas longas passar de 25%.

### 11.2 Simulação geral

Relatório oficial (`docs/SIMULATION_REPORT.md` §2) — **1000 partidas** com
cooldown ativo, seed `20261207`, modo `vs_ai`, `hard`:

| Métrica | Valor |
| :--- | ---: |
| Turnos médios por partida | 14,9 |
| Rodadas completas médias | 6,7 |
| P50 / P90 / P95 / P99 | 7 / 9 / 10 / 13 |
| Partidas longas / prematuras / empates | 0,0% / 0,4% / 0,1% |
| Pressão ofensiva líquida por rodada | 22,10 |

Baseline do mesmo relatório (`cooldownSystemEnabled: false`, **300 partidas**):
5,9 rodadas médias, P50 5, P90 11, pressão 28,54. Sem cooldown a partida é mais
curta na mediana, mas a pressão por rodada é maior porque efeitos recorrentes
são reaplicados a cada mana cheia.

> A amostra de 1000 partidas é suficiente para as métricas agregadas
> (p50/p90/p95/p99 e taxa de partidas longas), mas **não** para veredito por
> monstro: cada forma é sorteada em ~33 partidas (2 vagas × 1000 / 60 formas),
> acima do mínimo de 4 usado pelo flag `low_sample`, porém com intervalo de
> confiança largo. Para decisões por criatura use ≥ 2000 partidas pareadas
> (ver [BALANCING.md](BALANCING.md) §9). Regenere o relatório após qualquer
> alteração em `botEngine.ts`/motor.
## 12. Riscos conhecidos / pendências

1. **`confusion` não tem efeito mecânico.** Aplicado por `illusip`/`miragion`,
   classificado como status negativo, precificado em UP — mas o motor não o
   aplica em lugar nenhum. Um efeito "anti-stall" (embaralhar jogadas) foi
   descrito e **não** implementado.
2. **`silence`, `mana_block` e `mana_drain` não são aplicados por nenhum
   monstro** do catálogo. Toda a camada de negação (2 turnos + imunidade) está
   implementada, mas inerte no conteúdo atual.
3. **Não há teste automatizado de partidas longas em partidas de 3–6 jogadores.**
   O teste 27 cobre duelos. Status: **a medir**.
4. **A Pressão de Arena não afeta `regen` de forma diferente de cura direta** —
   ambas passam por `applyHealToPlayer`. É intencional, mas significa que um DoT
   de cura (`regen`) escala pior em late game do que um Escudo (que não decai por
   pressão, só por 20%/turno).
5. **`maxSevereControlUptime = 0,20` é uma constante declarada e não consultada
   pelo motor.** O controle severo é limitado na prática por 1 turno de
   `sleep`/`stun` + orçamento de 1 jogada + proteção no turno seguinte, mas não há
   verificação de uptime de CC ao longo da partida. Ver KNOWN_ISSUES.md.
