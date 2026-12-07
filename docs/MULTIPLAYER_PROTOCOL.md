# MULTIPLAYER_PROTOCOL — Protocolo Autoritativo, Snapshot e Cooldown no Fio

> Implementação: [`server.ts`](../server.ts) (servidor) e
> [`src/multiplayer/protocol.ts`](../src/multiplayer/protocol.ts) (tipos).
> Transporte: WebSocket nativo (`ws`) em `/ws`, mesmo processo do Express/Vite.
> Motor: `3.0.0-cooldown` · Ruleset: `ttapps-classic-cooldown-v1`.

---

## 1. Princípio de autoridade

- O servidor mantém **todo** o estado canônico: `rooms: Map<string, RoomState>` e,
  dentro de cada sala, `room.battleState: BattleState`.
- O cliente envia **intenções** (`GameAction`), nunca valores calculados de vida,
  dano, mana, tabuleiro ou cooldown.
- Toda mutação de estado passa por `applyBattleAction` no servidor
  ([`battleEngine.ts`](../src/core/combat/battleEngine.ts)) — a mesma função pura
  usada pelo cliente em partidas locais, pelo simulador e pelos testes.
- O servidor **também** aplica o timeout (loop `setInterval`, §5.2) e as jogadas
  dos bots (`setTimeout` de 600 ms), para que a partida não dependa de um cliente
  estar online para avançar.
- **`GAME_ACTION` valida o remetente**: o handler compara
  `msg.action.playerId` com o `playerId` associado ao socket (`clientRoomMap`) e
  responde `ACTION_REJECTED` quando diverge. O motor continua validando
  separadamente "é o turno deste jogador".

---

## 2. Mensagens

### 2.1 Cliente → Servidor (`ClientMessage`)

| Tipo | Campos principais | Efeito |
| :--- | :--- | :--- |
| `IDENTIFY` | `playerId`, `playerName`, `avatarId` | Associa a conexão ao jogador persistente (perfil local) |
| `CREATE_ROOM` | `playerId`, `playerName`, `avatarId`, `isPrivate`, `maxPlayers`, `rules: Partial<MatchRulesConfig>` | Cria sala; `maxPlayers` é limitado a `[2, 6]` |
| `JOIN_ROOM` | `roomCode`, `playerId`, `playerName`, `avatarId`, `asSpectator?` | Entra/reconecta; se a partida já começou ou a sala está cheia → espectador |
| `LEAVE_ROOM` | `roomCode`, `playerId` | Sai; host transfere liderança |
| `UPDATE_ROOM_RULES` | `roomCode`, `playerId`, `rules`, `maxPlayers?` | Só o host |
| `SELECT_MONSTERS` | `roomCode`, `playerId`, `monsterIds`, `teamId?` | Escolha no lobby |
| `SET_READY` | `roomCode`, `playerId`, `isReady` | Prontidão no lobby |
| `ADD_BOT` | `roomCode`, `playerId`, `difficulty`, `teamId?` | Adiciona bot servidor-side |
| `REMOVE_PARTICIPANT` | `roomCode`, `playerId`, `targetId` | Host remove |
| `START_MATCH` | `roomCode`, `playerId` | Só o host; valida seleções e viabilidade |
| `GAME_ACTION` | `roomCode`, `action: GameAction` | **A única mensagem que muda o estado da partida** |
| `REQUEST_REMATCH` | `roomCode`, `playerId` | Recria `BattleState` com os mesmos participantes |
| `LIST_PUBLIC_ROOMS` | — | Pede a lista de salas públicas |

`GameAction` válidos: `SWAP_GEMS`, `EVOLVE_MONSTER`, `BOOST_MONSTER`,
`SELECT_TARGET`, `END_TURN_TIMEOUT`, `SURRENDER` — todos com `actionId` único.

### 2.2 Servidor → Cliente (`ServerMessage`)

| Tipo | Payload | Quando |
| :--- | :--- | :--- |
| `WELCOME` | `serverTime`, `publicRooms[]` | No `IDENTIFY` |
| `PUBLIC_ROOMS_UPDATE` | `publicRooms[]` | A cada mudança de lobby público |
| `ROOM_STATE` | `room: RoomState` **completo** | Após **toda** mutação (§3) |
| `ACTION_REJECTED` | `reason`, `actionId?` | Ação inválida/fora de turno |
| `NOTIFICATION` | `level`, `message` | Avisos pontuais |

`RoomState` = `{ roomCode, hostId, isPrivate, status, maxPlayers, rules,
participants[], draftTurnPlayerId?, draftStepIndex?, battleState?, createdAt,
schemaVersion?, engineVersion?, rulesetVersion? }`.
`status`: `lobby` → `drafting` → `playing` → `finished`.

`RoomParticipant` = `{ id, name, avatarId, isHost, isReady, isBot,
botDifficulty?, isSpectator, isConnected, teamId, selectedMonsters[] }`.

---

## 3. Sincronização autoritativa por snapshot

**Não existem deltas.** O servidor serializa a sala inteira e faz broadcast para
todos os sockets conectados àquela sala (`broadcastRoomState`):

```ts
const payload = JSON.stringify({ type: 'ROOM_STATE', room } satisfies ServerMessage);
for (const client of wss.clients) {
  const meta = clientRoomMap.get(client);
  if (client.readyState === WebSocket.OPEN && meta?.roomCode === room.roomCode) {
    client.send(payload);
  }
}
```

Características e consequências:

1. **Idempotente por natureza.** O cliente substitui o estado local pelo snapshot;
   não há merge, nem risco de divergência por delta perdido.
2. **`battleState` viaja completo**, incluindo `board`, `players[].monsters[]`,
   `combatLog` (últimas ~180 entradas), `statuses`, `stats`, `actionWindow`,
   `turnNumber`, `version`, `seed`, `rngState`, **`abilityStates`**,
   **`abilityLedger`**, `engineVersion`, `rulesetVersion` e `resolutionTrace`.
3. **Custo medido** (`JSON.stringify(state)` em bytes UTF-8, bot vs bot, 24 ações):

   | Jogadores | Snapshot inicial | Após 24 ações | Só `combatLog` | Só `resolutionTrace` |
   | ---: | ---: | ---: | ---: | ---: |
   | 2 | 13,0 KB | 84,8 KB | 65,2 KB | ~0 KB |
   | 4 | 20,8 KB | 97,4 KB | 64,6 KB | 1,1 KB |
   | 6 | 28,5 KB | 80,2 KB | 42,9 KB | 0,7 KB |

   O **`combatLog`** (truncado em 180 entradas) domina o payload; a
   `resolutionTrace` é desprezível porque guarda apenas a última ação. Não há
   compressão, delta, throttling nem `debounce`.
4. **Sem confirmação.** O cliente não envia ACK de `stateVersion`; se um socket
   perder um frame, o próximo snapshot (de qualquer ação) reconcilia o estado.
5. **Ordem garantida pelo transporte.** WebSocket entrega em ordem; não há
   reordenação explícita por `version` no cliente.

---

## 4. Estado de cooldown no fio

O sistema universal de cooldown é **100% serializável** — nada é derivado de
`Date.now()` nem de estruturas não-JSON. O snapshot carrega dois blocos:

### 4.1 Por monstro — `MonsterInstance.abilityStates`

```ts
abilityStates?: AbilityRuntimeState[]   // uma por unidade derivada
```

Campos relevantes para o cliente:

| Campo | Significado na UI |
| :--- | :--- |
| `unitId` | `${monsterId}#secondary` / `#passive` / `#primary` |
| `phase` | `available` · `effect_active` · `cooldown` (`closing`/`activating` são transientes) |
| `effectRemainingTurns` | turnos próprios restantes de efeito |
| `remainingCooldown` | turnos próprios restantes de recarga |
| `cooldownTurns` | cooldown integral configurado |
| `activationId` | id único da última ativação (auditoria) |
| `nextEligibleOwnerTurn` | turno próprio em que volta a ficar elegível |
| `totalActivations`, `blockedActivations`, `lastBlockReason` | telemetria/auditoria |

O componente [`MonsterBattleCard.tsx`](../src/components/MonsterBattleCard.tsx)
consome isso via `toAbilityUiView` e desenha o anel de cooldown
(`CooldownRing`, `data-cooldown-remaining`, `data-effect-remaining`).

### 4.2 Por jogador — `PlayerBattleState.abilityLedger`

```ts
abilityLedger?: PlayerAbilityLedger
// { ownerTurnIndex, currentChainId, sharedCooldowns, crowdControl }
```

- `ownerTurnIndex` é o **relógio autoritativo** do cooldown. Ele só avança quando
  aquele jogador inicia um turno próprio (`beginOwnerTurn`).
- `sharedCooldowns` é um `Record<string, {remainingCooldown, totalTurns,
  sourceUnitId, sourceAbilityId, startOwnerTurn}>` — necessário para a UI mostrar
  por que uma habilidade está bloqueada por grupo (`shared_cooldown`).
- `crowdControl` carrega `protectedOwnerTurn`, `reductionsOnCurrentOwnerTurn`,
  imunidades de mana/silêncio e reservas pendentes.

### 4.3 Por partida — `engineVersion` / `rulesetVersion`

```ts
BattleState.engineVersion  = '3.0.0-cooldown'
BattleState.rulesetVersion = 'ttapps-classic-cooldown-v1'
```

São gravados na criação do estado (`createInitialBattleState`) e viajam em todo
`ROOM_STATE`. Servem para o cliente decidir se sabe renderizar o snapshot.

### 4.4 O que **não** está no fio

- `RoomState` **tem** `schemaVersion`/`engineVersion`/`rulesetVersion` (gravados em `CREATE_ROOM`), mas **nenhum cliente os valida** e o envelope das mensagens não tem versão — ver §7.
- `ReplayRecord` **declara** `engineVersion?`/`rulesetVersion?`, mas **nenhum gravador os preenche** (nem `server.ts`, nem `App.tsx`) — ver §7.
- Não há mensagem dedicada a "cooldown mudou": o cliente descobre pelo snapshot.

---

## 5. Determinismo e reconexão

### 5.1 Determinismo

- PRNG `SeededRNG` (Mulberry32) com estado serializado em `BattleState.rngState`.
- `applyBattleAction(currentState, action, nowMs?)` recebe `nowMs` **opcional**:
  quando omitido usa `Date.now()`, e esse valor entra apenas em `timestamp` de log
  e em `actionWindow` — **não** no resultado mecânico (dano, mana, cooldown).
- Cooldown é contado em **turnos próprios**, nunca em tempo real. Isso é o que
  torna o estado de cooldown determinístico e reexecutável.
- `seed` é sorteada no servidor (`Math.random` em `createInitialBattleState`
  quando não recebida), mas **fica gravada** em `BattleState.seed` e em
  `ReplayRecord.seed`. O replay reproduz a partida a partir da seed + lista de
  ações.

### 5.2 Temporizador autoritativo

- Cada ação abre uma `ActionWindow` de `turnTimeSeconds` (25 s) com `deadlineAt`.
- O servidor tem um loop (`setInterval`) que, ao passar o `deadlineAt` do jogador
  ativo **não-bot**, aplica `END_TURN_TIMEOUT`. Se ainda houver jogadas, abre nova
  janela; se não, avança o turno.
- `SELECT_TARGET` **não** consome jogada e **não** reinicia a janela.
- Jogadores bots são movidos por `scheduleBotMovesIfNeeded` (600 ms de atraso),
  encadeado após cada ação.

### 5.3 Reconexão

1. O cliente reenvia `JOIN_ROOM` com o **mesmo `playerId`**.
2. O servidor encontra o `RoomParticipant` existente, marca `isConnected = true`
   (no participante **e** em `battleState.players[]`) e faz broadcast.
3. O cliente recebe `ROOM_STATE` completo e substitui o estado local — **o estado
   de cooldown é restaurado automaticamente**, porque faz parte do snapshot.
4. Nenhuma ação é reexecutada: `processedActionIds` no `BattleState` garante
   idempotência contra reenvios com o mesmo `actionId`.
5. No `close`, o servidor marca `isConnected = false` (jogador e batalha) e faz
   broadcast. Não há grace period, nem pausa da partida, nem remoção automática.

---

## 6. Versionamento

| Camada | Versão | Onde |
| :--- | :--- | :--- |
| Motor | `ENGINE_VERSION = '3.0.0-cooldown'` (`battleEngine.ts`) | `BattleState.engineVersion` (criação da partida) e `RoomState.engineVersion` (`CREATE_ROOM`) |
| Regras | `RULESET_VERSION = 'ttapps-classic-cooldown-v1'` (`battleEngine.ts`) | `BattleState.rulesetVersion` (criação da partida) e `RoomState.rulesetVersion` (`CREATE_ROOM`) |
| Schema da sala | `RoomState.schemaVersion` (preenchido com `ENGINE_VERSION` em `CREATE_ROOM`) | `server.ts` |
| Conteúdo | `MonsterDefinition.balanceVersion` (por forma) | catálogo |
| Envelope de mensagem | **ausente** (`ClientMessage`/`ServerMessage` não têm versão) | — |
| Persistência de replay | **campos existem, mas não são preenchidos** | `ReplayRecord.engineVersion?` / `rulesetVersion?` |

Regras práticas:

- Um cliente **deve** recusar renderizar animações de resolução se
  `engineVersion` for desconhecido (o formato de `resolutionTrace` pode mudar).
- Um cliente **pode** aceitar `rulesetVersion` desconhecido e apenas exibir os
  números do snapshot (a UI de cooldown só lê campos estáveis).
- **Nenhum cliente lê `schemaVersion` hoje** — o campo é gravado no `RoomState`,
  mas não há validação/comparação no handshake. É a base para uma checagem de
  compatibilidade, ainda não ligada.
- `rules.cooldownSystemEnabled` viaja em `MatchRulesConfig`: quando `false`, o
  motor não bloqueia secundárias/passivas por cooldown nem decrementa recargas —
  mas **isso não é permitido fora de modos personalizados** (ver §7).

---

## 7. Lacunas conhecidas (documentadas como pendentes)

| # | Lacuna | Impacto | Status |
| ---: | :--- | :--- | :--- |
| 1 | **`schemaVersion` existe no `RoomState` mas não é validado** e não há versão no envelope das mensagens | Servidor e cliente não conseguem rejeitar handshake incompatível automaticamente | **Parcial** |
| 2 | **`ReplayRecord` declara `engineVersion`/`rulesetVersion`, mas nem `server.ts` nem `App.tsx` os preenchem** | Replay gravado hoje não carrega a versão do motor; reexecução após mudança de cooldown pode divergir silenciosamente | **Parcial** |
| 3 | ~~Sem binding de identidade em `GAME_ACTION`~~ | **Resolvido**: `server.ts` compara `msg.action.playerId` com `clientRoomMap.get(ws).playerId` e rejeita com `ACTION_REJECTED` quando diverge | **Implementado** |
| 4 | Sem rate limit / limite de mensagens por socket | Griefing por flood (o campo `roomCode` é validado, a taxa não) | **Pendente** |
| 5 | Snapshot completo a cada ação | Custo O(estado) por mutação, sem delta/compressão. Medido: **13–29 KB** no início e **80–98 KB** após 24 ações, dominado pelo `combatLog` (180 entradas) | **Por design** |
| 6 | Sem ACK/`stateVersion` no protocolo | Não há como detectar perda de frame; depende do próximo snapshot | **Por design** |
| 7 | `ROOM_STATE` sem timestamp de envio | Cliente não distingue snapshot velho de novo (`room.createdAt` não serve) | **Pendente** |
| 8 | `cooldownSystemEnabled: false` aceito em `UPDATE_ROOM_RULES` sem sinalização de "modo personalizado" | Viola a decisão de produto (desligar só em modo custom explicitamente sinalizado) | **Pendente** |
| 9 | Sem testes automatizados de protocolo/reconexão | Nenhum teste cobre `server.ts` | **Pendente** |

---

## 8. Sequência típica (2 jogadores, com bots opcionais)

```
C→S  IDENTIFY { playerId }
S→C  WELCOME  { serverTime, publicRooms }

C→S  CREATE_ROOM { rules, maxPlayers: 2 }
S→C  ROOM_STATE { status: 'lobby', participants: [host] }

C→S  JOIN_ROOM { roomCode }
S→C  ROOM_STATE { participants: [host, guest] }

C→S  SELECT_MONSTERS / SET_READY / ADD_BOT …
S→C  ROOM_STATE (a cada mudança)

C→S  START_MATCH
S→C  ROOM_STATE { status: 'playing', battleState: { engineVersion, rulesetVersion, seed, ... } }
     ↳ scheduleBotMovesIfNeeded se o 1º jogador for bot

C→S  GAME_ACTION { SWAP_GEMS, actionId }
S→C  ROOM_STATE { battleState com resolutionTrace, abilityStates, abilityLedger, combatLog }

     (o servidor aplica END_TURN_TIMEOUT sozinho se a janela de 25 s expirar)

S→C  ROOM_STATE { status: 'finished', winnerIds }
C→S  REQUEST_REMATCH
S→C  ROOM_STATE { status: 'playing', battleState novo }
```

---

## 9. Checklist para evoluir o protocolo

- [ ] Validar `schemaVersion` no handshake e adicionar versão ao envelope de `ServerMessage`
- [ ] Preencher `engineVersion`/`rulesetVersion` nos dois gravadores de `ReplayRecord` (`server.ts` e `App.tsx`) e migrar os replays existentes
- [x] Verificar `action.playerId === clientRoomMap.get(ws).playerId` em `GAME_ACTION` (implementado)
- [ ] Rejeitar `cooldownSystemEnabled: false` fora de `mode: 'custom'`
- [ ] Rate limit por socket
- [ ] Testes de reconexão: snapshot restaura `abilityStates` e `abilityLedger`
- [ ] Documentar o custo do snapshot e, se necessário, um modo delta com
      `stateVersion` + ACK
