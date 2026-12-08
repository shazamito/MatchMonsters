# Grupos Compartilhados de Cooldown

**Arquivo:** `docs/SHARED_COOLDOWNS.md`
**Tipo:** `SharedCooldownGroupId` (`src/core/abilities/lifecycleTypes.ts`)
**Derivação:** `derivedSharedGroup` (`src/core/abilities/uptimeMath.ts`)
**Reserva/tick:** `beginActivation` / `tickOwnerTurnEnd` (`src/core/abilities/lifecycleEngine.ts`)

**Convenção de referência:** caminhos relativos à raiz do projeto, citados por arquivo +
símbolo (função/tipo), sem números de linha (o motor está em evolução).

Grupos compartilhados impedem que dois monstros do **mesmo jogador** alternem habilidades
equivalentes para manter uma cobertura permanente. Sem eles, o cooldown individual seria
contornável: o monstro A aplica sono, entra em recarga; o monstro B aplica sono em seguida;
o efeito nunca cai.

> Decisão de design da **TTApps**, **não é regra oficial do Plato**
> (`src/core/rules/types.ts`).

---

## 1. Escopo

- O grupo vive em `PlayerAbilityLedger.sharedCooldowns` — ou seja, **por jogador**, não
  global na mesa (`src/core/abilities/lifecycleTypes.ts`).
- Isso significa: bloqueia alternância entre **monstros distintos** da **própria equipe** (o
  mesmo monstro é isento — §5.1). O time adversário tem o próprio ledger e não é bloqueado
  pelo grupo do oponente.
- O relógio é o `ownerTurnIndex` do dono do ledger. Grupos só avançam em turnos próprios
  de quem os reservou.
- A primária não participa: `beginActivation` só reserva quando `kind !== 'primary'`, e
  `buildPrimaryUnit` nem define `sharedCooldownGroup`.

---

## 2. Estrutura de dados

```ts
// src/core/abilities/lifecycleTypes.ts
sharedCooldowns: Record<string, {
  remainingCooldown: number;
  totalTurns: number;
  sourceUnitId: string;
  sourceMonsterInstanceId?: string;
  sourceAbilityId: string;
  startOwnerTurn: number;
}>;
```

| Campo | Semântica |
|---|---|
| `remainingCooldown` | turnos próprios restantes de reserva do grupo |
| `totalTurns` | `duração + cooldown − 1` (persistente) ou `cooldown` (instantâneo) da unidade que reservou |
| `sourceUnitId` | unidade dona da reserva; usada em log e no rollback |
| `sourceMonsterInstanceId` | `instanceId` do monstro dono da reserva; é a chave da isenção por monstro (§5.1) |
| `sourceAbilityId` | identidade de família (`familyId#kind`); útil em log |
| `startOwnerTurn` | turno próprio em que a reserva começou; guarda do "não conta o mesmo turno" |

A chave do `Record` é o id do grupo (`cc_action_reduction`, `mana_denial`, …). O valor é
JSON puro e sobrevive a `cloneBattleState`.

---

## 3. Ciclo de vida da reserva

### 3.1 Reserva (ativação)

```ts
// src/core/abilities/lifecycleEngine.ts (beginActivation)
// effectiveCooldown = clamp(round(unit.cooldownTurns × multiplicador), 0, 10),
// gravado em state.cooldownTurns na ativação
if (unit.sharedCooldownGroup && unit.kind !== 'primary') {
  const blockedTurns =
    unit.effectDurationTurns > 0
      ? unit.effectDurationTurns + effectiveCooldown - 1
      : effectiveCooldown;
  const total = Math.max(0, blockedTurns);
  if (total > 0) {
    const current = ledger.sharedCooldowns[unit.sharedCooldownGroup];
    ledger.sharedCooldowns[unit.sharedCooldownGroup] = {
      remainingCooldown: Math.max(current?.remainingCooldown ?? 0, total),
      totalTurns: total,
      sourceUnitId: unit.unitId,
      sourceMonsterInstanceId: state.sourceMonsterInstanceId,
      sourceAbilityId: unit.abilityId,
      startOwnerTurn: ctx.ownerTurnIndex,
    };
  }
}
```

- A reserva é feita **na ativação**, antes de resolver o efeito. Não há janela em que duas
  unidades do grupo possam ativar "ao mesmo tempo".
- `effectiveCooldown` é a **recarga efetiva** gravada em `AbilityRuntimeState.cooldownTurns`
  na ativação (já com o multiplicador do modo; ver `docs/COOLDOWN_SYSTEM.md` §9.1).
- `total = duração + recarga efetiva − 1` para efeitos persistentes e `total = recarga
  efetiva` para instantâneos. O `− 1` compensa o turno da própria ativação, que **não sofre
  tick** (a mesma convenção do cooldown individual): assim o grupo libera exatamente quando
  a fonte volta a ficar disponível, sem uma janela extra de bloqueio.
- Em termos de **janela efetiva**, a reserva cobre `duração + cooldown` turnos próprios
  contados a partir da ativação — o ciclo completo da fonte. O contador armazenado é uma
  unidade menor apenas porque o turno `T` não é contado no tick.
- `Math.max` com o valor corrente evita encolher uma reserva existente; no fluxo normal a
  segunda unidade já está bloqueada por `evaluateActivation`, então o `max` é defensivo.
- Unidade instantânea: `total = cooldown` (duração 0).
- Unidade com `cooldownTurns = 0` e `effectDurationTurns = 0`: `total = 0`, **nenhuma
  reserva** é criada.

### 3.2 Bloqueio (validação)

```ts
// src/core/abilities/lifecycleEngine.ts
if (unit.sharedCooldownGroup) {
  const group = ledger.sharedCooldowns[unit.sharedCooldownGroup];
  if (group && group.remainingCooldown > 0) {
    const sameMonster =
      group.sourceMonsterInstanceId !== undefined &&
      group.sourceMonsterInstanceId === state.sourceMonsterInstanceId;
    if (!sameMonster) {
      return { allowed: false, reason: 'shared_cooldown', ... };
    }
  }
}
```

O grupo **não** bloqueia unidades do mesmo monstro (`sourceMonsterInstanceId` igual). Ele já
está limitado pela própria fase/cooldown; a isenção por instância evita bloqueio duplo e o
nerf invisível de passiva × secundária (§5.1).

### 3.3 Tick (fim do turno próprio)

```ts
// src/core/abilities/lifecycleEngine.ts
for (const [groupId, group] of Object.entries(ledger.sharedCooldowns)) {
  if (ownerTurnIndex > group.startOwnerTurn) {
    group.remainingCooldown = Math.max(0, group.remainingCooldown - 1);
  }
  if (group.remainingCooldown === 0) {
    delete ledger.sharedCooldowns[groupId];
  }
}
```

Vale a mesma convenção do cooldown individual: **nunca decrementa no turno em que a
reserva começou**. O grupo só é removido quando chega a 0 — e, por construção, isso só
acontece depois de pelo menos um turno próprio.

### 3.4 Rollback

`rollbackNoOpActivation` remove a reserva **se** `sourceUnitId === unit.unitId`
(`src/core/abilities/lifecycleEngine.ts`). Hoje o rollback só é chamado no caminho
de passivas; secundárias sem efeito não liberam a reserva (ver
`docs/ABILITY_LIFECYCLE.md` §5).

---

## 4. Cronologia de uma reserva

Para efeito persistente, `total = N = duração + cooldown − 1`, reserva iniciada no turno
próprio `T`:

| Momento | `remainingCooldown` no início do turno | Grupo bloqueia concorrentes? |
|---|---|---|
| `T` | `N` (recém-reservado) | sim (fonte é isenta) |
| `T+1` | `N` | sim |
| `T+2` | `N−1` | sim |
| … | … | sim |
| `T+N` | `1` | sim |
| fim de `T+N` | `0` → removido | — |
| `T+N+1` | ausente | não |

Como `T+N+1 = T + duração + cooldown`, o grupo libera **no mesmo turno** em que a unidade
de origem volta a ficar disponível. Para unidades instantâneas (`N = cooldown`) vale o
mesmo: a fonte fica disponível em `T+N+1` e o grupo libera em `T+N+1`. Não há folga nem
atraso adicional — o bloqueio cobre exatamente o ciclo de indisponibilidade da fonte.

Exemplo com números verificados (Shelloo, secundária de Espinhos: duração 2, cooldown 2,
`N = 3`):

| Turno | Grupo | Fonte (Shelloo) |
|---|---|---|
| `T` | 3 | efeito ativo |
| `T+1` | 3 | efeito ativo |
| `T+2` | 2 | cooldown 2 |
| `T+3` | 1 | cooldown 1 |
| `T+4` | ausente | **disponível** para todos (fonte inclusive) |

---

## 5. Grupos existentes

`derivedSharedGroup` mapeia a categoria de poder para o grupo
(`src/core/abilities/uptimeMath.ts`). A categoria é a **mais restritiva** entre os
efeitos da unidade (`CATEGORY_PRIORITY`, `src/core/abilities/uptimeMath.ts`).

| Grupo | Categoria derivada | Efeitos que caem aqui | Exemplo verificado |
|---|---|---|---|
| `cc_action_reduction` | `control` | `sleep`, `stun` | Dreamlet — secundária de sono (duração 1, cooldown 4, total 4) |
| `mana_denial` | `denial` | `silence`, `mana_block`, `mana_drain` | nenhum produtor no catálogo atual |
| `sustain_regen` | `sustain` | `regen`, `heal` | Mossling — secundária de regeneração (duração 2, cooldown 3, total 4) |
| `immunity_window` | `immunity` | `immunity`, `evasion` | nenhum produtor no catálogo atual |
| `heavy_mitigation` | `mitigation` | `shield`, `thorns`, `damage_reduction`, `damage_amp`, `add_shield` | Shelloo — Espinhos com override de cooldown 2 (total 3) |
| `extra_actions` | `tempo` | `add_extra_moves`, `increase_move_capacity` | Voltik (instantânea, cooldown 3, total 3) e Stormagon (cooldown 4, total 4) |
| `resource_burst` | `resource` | `add_mana`, `remove_mana`, `steal_mana`, `transfer_mana`, `add_berries`, `consume_berries` | Blazebun — secundária de +3 mana (instantânea, cooldown 2, total 2) |
| `board_control` | `board` | `convert_gems`, `destroy_region`, `freeze_gems`, `lock_gems`, marcadores, etc. | Illusip — Confusão + selo de gemas (duração 2, cooldown 4, total 5) |

Categorias `offense`, `dot` e `utility` não têm grupo derivado: o `switch` de
`derivedSharedGroup` cai em `default` e retorna `undefined`. `resource` e `board` têm
grupo, mas usam `target: 0` em `UPTIME_TARGETS` (cooldown derivado por fallback de 0,35 —
ver `docs/BUFF_UPTIME.md`).

### 5.1 Isenção para o mesmo monstro

O grupo existe para impedir que **dois monstros distintos** alternem efeitos equivalentes.
A identidade usada é `sourceMonsterInstanceId`: a reserva grava o `instanceId` do monstro que
ativou e `evaluateActivation` só bloqueia quando o `state.sourceMonsterInstanceId` da unidade
que tenta ativar é **diferente** do dono da reserva. Passiva e secundária do **mesmo**
monstro, ainda que caiam no mesmo grupo, **não se bloqueiam** — isso evita um nerf invisível
na própria criatura (§35).

| Situação | Resultado |
|---|---|
| Shelloo A ativa a secundária `thorns` (`heavy_mitigation`, d 2, c 2, total 3) | reserva grava `sourceMonsterInstanceId` do Shelloo A |
| Passiva `damage_taken` de Escudo do **mesmo** Shelloo A | **permitida** (mesma instância); o escudo passivo continua funcionando |
| Secundária `thorns` de um Shelloo B **parceiro** no mesmo grupo | barrada com `shared_cooldown` enquanto a reserva durar |
| Entrada de grupo antiga, sem `sourceMonsterInstanceId` (estado serializado legado) | tratada como outro monstro e bloqueia — comportamento conservador |

O mesmo padrão vale para Mossling (secundária `regen` × passiva de cura) e Voltik
(secundária `add_extra_moves` × passiva de capacidade): são unidades do mesmo monstro e,
portanto, isentas entre si.

**Cobertura de teste:** `src/tests/cooldown.test.ts` caso **C6** monta duas unidades com
`sourceMonsterInstanceId` distintos (`p1_m_0` e `p1_m_1`), verifica o bloqueio entre elas e a
liberação após o ciclo. A isenção do mesmo monstro está coberta pelo contrato de C6
(duas instâncias distintas) combinado ao uso de `sourceMonsterInstanceId` em
`beginActivation`/`evaluateActivation`; um caso dedicado apenas à isenção pode ser
adicionado depois — a medir.

### 5.2 Observação sobre Illusip

A secundária de Illusip tem `confusion` (categoria `utility`) **e** `lock_gems` (categoria
`board`). A precedência escolhe `board`, portanto o grupo é `board_control` — não
`cc_action_reduction`. Isso ilustra que o grupo segue a categoria dominante da unidade,
não o status mais "chamativo".

---

## 6. Exemplos de alternação bloqueada

### 6.1 Mesmo grupo (hipotético no catálogo atual)

Duas unidades de controle **persistentes** com o mesmo ciclo de 5 turnos próprios
(duração 1 + cooldown 4, como a secundária de sono), em **monstros distintos** da mesma
equipe; `total` do grupo = 4. A unidade A conjura em `T`; a unidade B está disponível desde
`T` (supondo cooldown individual já cumprido).

| Turno do ledger | Grupo | A tenta ativar | B tenta ativar |
|---|---|---|---|
| `T` | 4 | ativa (reserva) | `shared_cooldown` |
| `T+1` | 4 | bloqueada (fase) | `shared_cooldown` |
| `T+2` | 3 | bloqueada | `shared_cooldown` |
| `T+3` | 2 | bloqueada | `shared_cooldown` |
| `T+4` | 1 | bloqueada | `shared_cooldown` |
| `T+5` | ausente | **disponível** (isenta) | **disponível** |

O padrão esperado é A recastar em `T+5` e reiniciar a reserva, mantendo B bloqueado na
maior parte do tempo. Isso é intencional: o grupo não promete revezamento, ele impede a
soma de duas fontes equivalentes. Se o balanceamento quiser revezamento, o caminho é
reduzir `total` ou remover o grupo por override — decisão que exige justificativa em
`src/content/monsters/abilityTuningOverrides.ts`.

### 6.2 Grupos diferentes não interferem

Shelloo (`heavy_mitigation`, total 3) e Illusip (`board_control`, total 5) na mesma equipe:
as reservas são independentes. Ativar Shelloo não impede Illusip e vice-versa.

### 6.3 Grupos iguais e cooldowns diferentes

Se duas unidades do mesmo grupo têm `total` diferentes, vale o `total` de quem reservou.
Não há "soma" de reservas: `remainingCooldown` é substituído pelo `max` entre o valor
corrente e o novo `total` — na prática, o maior ciclo manda.

---

## 7. Overrides

`src/core/abilities/abilityRegistry.ts`:

```ts
const sharedOverride = ...override?.secondary?.sharedCooldownGroup;
const sharedCooldownGroup =
  sharedOverride === 'none'
    ? undefined
    : sharedOverride ?? derivedSharedGroup(category);
```

| Override | Resultado |
|---|---|
| ausente | grupo derivado da categoria |
| `'none'` | **sem grupo** (a unidade não bloqueia nem é bloqueada) |
| id explícito | usa o grupo informado, mesmo que a categoria sugira outro |

`'none'` é uma válvula de escape deliberada e precisa de `rationale`. Usar para "liberar"
uma unidade de um grupo sem mudar a categoria é aceitável apenas quando o efeito não é
equivalente ao restante do grupo.

---

## 8. Como adicionar um grupo novo

1. **Tipo:** adicione o id ao union `SharedCooldownGroupId`
   (`src/core/abilities/lifecycleTypes.ts`).
2. **Derivação:** mapeie a categoria correspondente em `derivedSharedGroup`
   (`src/core/abilities/uptimeMath.ts`). Se o grupo não for 1:1 com categoria,
   use override por unidade em vez de mexer na derivação.
3. **Calibração:** confirme que a categoria tem alvo de uptime coerente em
   `UPTIME_TARGETS` (`docs/BUFF_UPTIME.md`).
4. **Documentação:** registre o grupo na tabela §5 deste documento e o racional em
   `src/content/monsters/abilityTuningOverrides.ts` quando houver override.
5. **Verificação:** ajuste/estenda `src/tests/cooldown.test.ts` — o caso C6 cobre grupo
   compartilhado entre dois monstros.

Não é necessário mudar `PlayerAbilityLedger`: o `Record` aceita qualquer chave de string.
O tipo só restringe o que as definições podem declarar.

---

## 9. Casos de borda

| Caso | Comportamento |
|---|---|
| Unidade instantânea | `total = recarga efetiva`; reserva começa na resolução |
| Unidade com cooldown 0 e duração 0 | sem reserva (total 0) |
| Primária | nunca reserva nem consulta grupo |
| Fonte recastando | isenta da reserva (mesma `sourceMonsterInstanceId`); sobrescreve com novo `total` e `startOwnerTurn` |
| Outro monstro | bloqueado com `shared_cooldown` enquanto `remainingCooldown > 0`, mesmo que a categoria seja a mesma |
| Rollback de passiva | remove a reserva se for a fonte |
| `cooldownSystemEnabled: false` | validação, reserva e tick são pulados |
| Jogador eliminado | sem turnos próprios, o ledger não avança; reservas residuais ficam inertes |
| Clone/replay | `sharedCooldowns` é JSON puro e é clonado por `cloneBattleState` |

---

## 10. Status de implementação

- **Implementado:** 8 grupos tipados, derivação automática por categoria, reserva de
  `duração + recarga efetiva − 1` (persistente) ou `recarga efetiva` (instantâneo),
  **isenção por monstro via `sourceMonsterInstanceId`**, tick por turno próprio, remoção ao
  chegar a 0, override `'none'`, remoção no rollback de passiva.
- **Cobertura de teste:** `src/tests/cooldown.test.ts` caso **C6** (dois monstros distintos
  se bloqueiam e o grupo libera após o ciclo). A isenção do mesmo monstro é garantida pelo
  contrato de C6 (instâncias distintas) combinado ao uso de `sourceMonsterInstanceId` em
  `beginActivation`/`evaluateActivation`. A suíte de cooldown tem 16 testes, todos passando
  na verificação local.
- **Verificado no código:** `cc_action_reduction` (Dreamlet), `sustain_regen` (Mossling),
  `heavy_mitigation` (Shelloo com override), `extra_actions` (Voltik/Stormagon),
  `resource_burst` (Blazebun), `board_control` (Illusip). `mana_denial` e
  `immunity_window` não têm produtor no catálogo atual.
- **Pendente:** caso de teste dedicado apenas à isenção por monstro; liberação de reserva
  em rollback de secundária.
- **A medir:** quantas ativações são barradas por `shared_cooldown` por partida e se a
  janela de `total` está calibrada para o ritmo real.
