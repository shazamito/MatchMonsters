# Protocolo multiplayer (versão 1)

Definição executável: `packages/protocol/src/index.ts` (schemas Zod `.strict()`; mensagens desconhecidas ou com campos extras são rejeitadas). Transporte: WebSocket em `/ws/:code`, JSON, uma mensagem por quadro.

## Sessão e conexão

1. `POST /api/session` → cookie `mm_session` (HttpOnly, SameSite=Strict, Secure em HTTPS) com token `v1.<sessionId>.<emitidoEm>.<HMAC>` (validade 30 dias). O `publicId` exibido a outros é derivado por SHA-256 e não permite reconstruir a sessão.
2. `POST /api/rooms` (corpo: `RoomConfig`) → `{ code }`.
3. WebSocket `GET /ws/:code` com o cookie; o Worker valida a sessão e a origem e encaminha ao Durable Object da sala.
4. Cliente envia `hello {v}`; versão diferente → `error PROTOCOL_MISMATCH` e fechamento.
5. Uma conexão por sessão: nova conexão substitui a antiga (fechamento 4001 `replaced`).

## Cliente → servidor

| `t` | Campos | Notas |
|---|---|---|
| `hello` | `v`, `lastSeq?` | obrigatório após conectar |
| `ping` | `id`, `clientTime` | sincronização de relógio |
| `set_name` | `name` (≤ 20, sanitizado) | |
| `set_config` | `config` | anfitrião, somente no lobby; desfaz “pronto” |
| `take_seat` | `seat` 0–3 ou `null` (espectador) | máximo 4 assentos |
| `ready` / `start` | | início exige todos os assentos ocupados, conectados e prontos |
| `pick` | `formIds` (≤ 2), `confirm` | seleção livre secreta |
| `draft_pick` | `formId` | draft |
| `intent` | `actionId`, `matchId`, `expectedStateVersion`, `windowId`, `turnId`, `intent` | `swap {a,b}`, `evolve {slot}`, `boost {slot}`, `set_target {seat}`, `forfeit` |
| `rematch` / `leave` / `resync` | | `leave` em batalha = desistência |

## Servidor → cliente

| `t` | Conteúdo |
|---|---|
| `welcome` | `v`, `you`, `serverNow` |
| `pong` | `id`, `clientTime`, `serverNow` |
| `room` | snapshot completo: `room` (fase, assentos, seleção visível, resultado, semente revelada só após o fim), `you`, `match` (**visão pública**, sem RNG), `timing`, `seq` |
| `events` | `events` da resolução, `match`, `timing`, `actionId` de origem, `seq` |
| `ack` | `actionId`, `stateVersion` |
| `rejected` | `actionId`, `reason` (ver tabela) |
| `error` | `code`, `message` (`ROOM_FULL`, `ROOM_CLOSED`, `PROTOCOL_MISMATCH`, …) |

`timing = { windowId, seat, openedAt, deadlineAt, durationMs, unlimited }` — instantes no relógio do servidor.

## Rejeições (`REJECT_TEXT`)

`NOT_YOUR_TURN`, `NO_ACTIONS`, `NO_MATCH`, `NOT_ADJACENT`, `TILE_FROZEN`, `OUT_OF_BOUNDS`, `NOT_ENOUGH_FRUITS`, `ALREADY_EVOLVED`, `NOT_EVOLVED`, `NO_EVOLUTION`, `INVALID_TARGET`, `STALE_STATE` (+ snapshot), `STALE_WINDOW` (+ snapshot), `WINDOW_NOT_OPEN`, `DEADLINE_PASSED`, `NOT_A_PLAYER`, `WRONG_PHASE`, `RATE_LIMITED`, `ROOM_FULL`, `SEAT_TAKEN`, `NOT_HOST`, `INVALID_CONFIG`, `NOT_READY`, `INVALID_PICK`, `MATCH_FINISHED`.

## Garantias

- **Idempotência**: o mesmo `actionId` (últimos 64 por sessão) recebe a mesma resposta sem reaplicar.
- **Ordem**: o DO processa mensagens em série; `seq` cresce por mensagem de sala/eventos.
- **Convergência**: todos os clientes recebem a mesma visão pública após cada resolução (verificado por hash em `npm run test:multiplayer`).
- **Reconexão**: mantém assento e prazo; carência de 90 s antes de abandono na batalha.
- **Segredo**: escolhas de seleção livre ficam ocultas até todos confirmarem; `state.rng` nunca sai do servidor; a semente (hex de 32 dígitos) só é revelada com a partida encerrada.
- **Auditoria**: após o fim, `eventos públicos + semente revelada` reproduzem a partida (`inputsFromEvents` + `replayMatch`; `npm run replay -- --export arquivo.json`).

## Códigos de fechamento

`4000` sala encerrada pelo servidor · `4001` substituída por nova conexão · `4004` sala inexistente/encerrada.
