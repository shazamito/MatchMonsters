# Arquitetura

```
apps/web  (React 19 + Vite)              apps/server (Cloudflare Worker)
  └─ RoomClient (WebSocket, relógio,        ├─ index.ts  rotas /api/*, /ws/:code, assets SPA
     fila de apresentação)  ── intenções ──▶ ├─ session.ts  sessão de convidado (HMAC, cookie)
  ◀── eventos + visão pública + timing ───── └─ RoomDO (Durable Object, 1 por sala)
                                                  └─ RoomAuthority (pura: relógio/aleatoriedade injetados)
                                                        └─ @mm/engine (motor puro)  +  @mm/content (catálogo)
packages/protocol (Zod, versão do protocolo) — compartilhado por cliente, servidor e ferramentas
packages/balance (modelo analítico [H])     — ficha nível 3, validação de conteúdo, relatórios
tools/simulation, tools/qa                   — QA headless (nunca no app)
```

## Princípios

- **Servidor autoritativo**: o cliente só envia intenções (`intent`); o servidor valida (fase, assento, turno, janela, versão de estado, prazo, idempotência) e resolve com o motor. RNG, combinações, dano, recursos, prazos e resultado só existem no servidor.
- **Motor puro e determinístico** (`packages/game-engine`): sem DOM/rede/relógio. `createMatch`, `resolveAction`, `resolveSystem` (timeout/abandono), `publicView` (remove `rng`), `legalSummary`, `presentationBudgetMs`, `replayMatch`. RNG xoshiro128** semeado com 128 bits de `crypto.getRandomValues` no servidor; a semente é revelada somente após o fim.
- **Conteúdo é dado** (`packages/game-content`): 30 espécies/60 formas descritas por efeitos tipados; textos de ficha gerados pelas mesmas estruturas (`describe.ts`). Sem `switch` por nome de monstro.
- **Eventos explicáveis**: toda resolução emite eventos com `root` (entrada) e `cascade`; o cliente anima e escreve o histórico a partir deles; `RESOURCE` traz solicitado/efetivo/antes/depois/motivo.

## Servidor

- `RoomAuthority` (`apps/server/src/room/authority.ts`): máquina de estados da sala (lobby → seleção → batalha → fim), sem E/S. Recebe `AuthorityEnv { now(), randomWords(n) }` e devolve `Effects { out, persist, close, destroy }`. Testada com relógio virtual (`apps/server/test/harness.ts`).
- `RoomDO` (`RoomDO.ts`): aplica efeitos (**persiste antes de notificar**), WebSocket com hibernação (`acceptWebSocket`, anexos serializados), um único alarme agendado por `nextAlarmAt()` (prazos de ação/seleção, carência de desconexão, transferência de anfitrião, limpeza por inatividade). `processDue` é idempotente.
- Políticas (`POLICY`): carência de desconexão 90 s; transferência de anfitrião 20 s; introdução 2 s; seleção livre 90 s; escolha de draft 30 s; inatividade “sem limite” 5 min; limpeza da sala 30 min; idempotência das últimas 64 ações por sessão; limite 30 mensagens de rajada / 12 por s.
- Worker (`index.ts`): `GET /api/health`, `POST /api/session`, `POST /api/rooms` (10/min por sessão; código de 6 caracteres sem ambíguos), `GET /api/rooms/:code`, `GET /ws/:code` (upgrade; encaminha somente cabeçalhos de WebSocket + sessão interna). Verificação de `Origin` em métodos não-GET e no WebSocket.

## Cliente

- `RoomClient` (`apps/web/src/net/room.ts`): conexão com backoff, ping a cada 20 s (deslocamento de relógio pela menor RTT), store via `useSyncExternalStore`, intenções com `actionId` e timeout de 6 s, **fila de apresentação** que percorre os eventos (troca, destaque, remoção, gravidade com IDs persistentes, recursos, habilidades, dano/cura, status, evolução, faixas) e acelera para caber em `timing.openedAt`.
- Telas: início, lobby, seleção, batalha (duelo lado a lado; 3–4 jogadores com cartões compactos), resultado, Monstropédia, regras. Ficha com 3 níveis (Resumo/Detalhes/Cálculos). Tabuleiro com toque-toque, arrasto e teclado.
- Replay público: o cliente reconstrói as entradas a partir dos eventos e as inclui na exportação do histórico.

## Fluxo de uma ação

1. Cliente envia `intent {actionId, matchId, expectedStateVersion, windowId, turnId, intent}`.
2. Autoridade: limite de taxa → idempotência → `processDue` (prazo vencido?) → validações → `resolveAction`.
3. Persiste o registro, envia `ack` ao autor e `events` (eventos + `publicView` + `timing`) a todos.
4. Clientes animam; a janela seguinte abre após a apresentação calculada pelo servidor.

## Decisões

Ver [DECISIONS.md](DECISIONS.md). Protocolo: [MULTIPLAYER_PROTOCOL.md](MULTIPLAYER_PROTOCOL.md). Segurança: [SECURITY.md](SECURITY.md). Implantação/TTApps: [DEPLOYMENT.md](DEPLOYMENT.md).
