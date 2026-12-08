# Implantação e integração TTApps

## Alvo e URL publicada

- **Produção (Cloudflare Workers + Durable Objects SQLite `RoomDO`, migração `v1`)**: `https://match-monsters.campus-alt.workers.dev/match-monsters/` (publicado em 2026-12-08 com autorização do proprietário).
- **Portal TTApps (reverse proxy)**: `https://ttapps.pages.dev/match-monsters/` encaminha `/match-monsters` e `/match-monsters/*` com o caminho intacto para `https://match-monsters.campus-alt.workers.dev`.
- **Static Assets**: `apps/web/vite.config.ts` usa `base: '/match-monsters/'` e emite em `apps/web/dist/match-monsters` (e copia `apps/web/_headers` para `apps/web/dist/_headers`). Em `apps/server/wrangler.jsonc`, `assets.directory` é `"../web/dist"`, `not_found_handling: "none"` e `run_worker_first` é `["/match-monsters/api/*", "/match-monsters/ws/*", "/api/*", "/ws/*"]`. Assim, `/match-monsters/`, `/match-monsters/assets/*` e `/match-monsters/favicon.svg` são servidos diretamente pela borda sem invocar o Worker. Deep-links do SPA (`/match-monsters/sala/:code`, `/match-monsters/monstropedia`, `/match-monsters/regras`) caem no fallback explícito do Worker (retornando `/match-monsters/` com cabeçalhos de segurança e `Cache-Control: no-cache`), enquanto arquivos ausentes (ex.: `/match-monsters/assets/x.js`) retornam `404`. `/` e `/match-monsters` redirecionam com `Location` relativo para `/match-monsters/`.

## Local

```
npx -y npm@11 install
npm run build          # gera apps/web/dist/match-monsters + dist/_headers
npm run dev            # Worker :8787 + Vite :5173/match-monsters/ (proxy /match-monsters/api e /ws)
```

`apps/server/wrangler.jsonc` aponta por padrão para produção (`ENVIRONMENT: "production"`). Para desenvolvimento local, `apps/server/scripts/dev.mjs` injeta `--var ENVIRONMENT:development` e `--var ALLOWED_ORIGINS:http://localhost:5173,http://127.0.0.1:5173`, além de definir `TMP/TEMP/TMPDIR` em `apps/server/.wrangler/tmp-runtime` (contorno do “Acesso negado” do workerd no Windows — ver [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

## Produção e Preview

1. Autenticação na conta Cloudflare do proprietário (`npx wrangler login`).
2. Configurar segredo HMAC (≥ 32 bytes aleatórios, nunca em repositório nem logado):
   - Produção: `npx wrangler secret put SESSION_SECRET` (a partir de `apps/server`)
   - Preview: `npx wrangler secret put SESSION_SECRET --env preview`
3. Build e publicação:
   - Produção: `npm run build` na raiz e `npx wrangler deploy` dentro de `apps/server`
   - Preview: `npm run deploy:preview` (somente com autorização)
4. Validação mínima em produção (poupando cota gratuita):
   - `GET https://match-monsters.campus-alt.workers.dev/match-monsters/api/health` → `200 { "ok": true }`
   - `npm run test:multiplayer -- --base https://match-monsters.campus-alt.workers.dev/match-monsters --modes duel --actions 4`

## Auditoria de cota de Durable Objects (plano gratuito)

A conta Cloudflare compartilha a cota gratuita de Durable Objects com outros aplicativos do portal (como Baker Street e Não Pode): **100.000 requisições DO/dia** e **100.000 linhas escritas SQLite/dia** (leituras: 25 milhões/dia).

### Medidas de economia implementadas
- **Keepalive sem acordar o DO**: `RoomDO` registra `ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))`. O cliente (`apps/web/src/net/room.ts`) envia apenas **1** `ping` JSON na conexão/reconexão para calibrar o relógio (RTT) e usa o frame de texto `'ping'` a cada 28 s como keepalive — atendido na borda pela hibernação com **0 requisições DO e 0 escritas SQLite** (antes, pings JSON a cada 20 s acordavam o DO continuamente, mesmo com a sala ociosa).
- **Zero `setInterval` no servidor**: todos os prazos usam um único alarme SQLite agendado apenas para eventos reais (janela de 25 s em batalha, seleção, 20 s transferência de anfitrião, 90 s desconexão, 30 min limpeza de sala ociosa).
- **Sem escritas redundantes no SQLite**: `RoomDO.apply()` só chama `storage.put('room', ...)` quando `e.persist === true` (estado da sala inteiro em 1 única chave = 1 linha escrita por mutação), e `RoomDO.schedule()` mantém `scheduledAlarmAt` em memória (carregado de `getAlarm()` no construtor e zerado em `alarm()`/`destroy`), evitando chamadas redundantes a `setAlarm()`/`deleteAlarm()` em `hello`, `ping`, `resync`, `syncConnections` sem mudança e mensagens rejeitadas.
- **Limpeza automática de armazenamento**: salas ociosas sem conexões por 30 minutos (`POLICY.idleCleanupMs`) executam `deleteAlarm()` + `deleteAll()` (mesmo se todos desconectarem durante uma batalha, após 90 s o abandono encerra a partida e inicia o contador de 30 min).

### Estimativa por partida típica (baseada nas simulações `triagem-10k`)

Na `triagem-10k` ([SIMULATION_REPORT.md](SIMULATION_REPORT.md)), a duração mediana/P95 é de **9 / 13 rodadas no Duelo 1x1** (~40 / ~60 ações) e **11 / 16 rodadas no FFA4** (~80 / ~120 ações). Contando conservadoramente 1 requisição DO por `webSocketMessage` (no plano pago WebSocket Hibernation aplica fator 20:1, mas para o free tier a contagem 1:1 é mais segura) e 1 linha SQLite escrita por `put` ou mudança de alarme (`setAlarm`/`deleteAlarm`):

| Perfil de partida | Requisições DO | Linhas escritas SQLite | Observações |
|---|---|---|---|
| **Duelo 1x1** (mediana: 9 rodadas, ~40 ações) | **~58** | **~98** | Setup/lobby/seleção (~15 reqs, ~14 escritas) + 40 ações (~40 reqs, ~80 escritas) + encerramento/limpeza (~3 reqs, ~4 escritas); keepalive = 0 |
| **Duelo 1x1** (P95: 13 rodadas, ~60 ações) | **~80** | **~140** | — |
| **FFA4** (mediana: 11 rodadas, ~80 ações + ~12 trocas de alvo) | **~126** | **~200** | Setup/lobby/seleção livre (~29 reqs, ~22 escritas; draft +4 reqs/+8 escritas) + batalha (~92 reqs, ~172 escritas; `set_target` não reagenda alarme) + limpeza (~5 reqs, ~6 escritas) |
| **FFA4** (P95: 16 rodadas, ~120 ações + ~18 trocas de alvo) | **~170** | **~285** | — |

- **Gargalo no plano gratuito**: as **100.000 linhas escritas SQLite/dia** são atingidas antes das 100.000 requisições.
- **Capacidade diária (100% da cota gratuita)**: cerca de **700–1.000 duelos 1x1/dia** (P95–P50) ou **350–500 partidas FFA4/dia**.
- **Capacidade diária compartilhada na conta** (reservando ~30–50% da cota para o Match Monsters junto com Baker Street e Não Pode): cerca de **250–500 duelos/dia** ou **120–250 partidas FFA4/dia**.

## Integração TTApps (contrato de proxy `pages-proxy/_worker.js`)

- **Rotas encaminhadas intactas**: `/match-monsters` e `/match-monsters/*` (HTTP e WebSocket) para `https://match-monsters.campus-alt.workers.dev` mantendo o prefixo `/match-monsters` na URL.
- **Redirecionamentos**: o Worker responde `Location: /match-monsters/` (relativo) para `/` e `/match-monsters`, mantendo o navegador em `https://ttapps.pages.dev`.
- **Origens aceitas (`Origin`)**: a própria origem do Worker, `ALLOWED_ORIGINS` (`https://ttapps.pages.dev,https://match-monsters.campus-alt.workers.dev`) e previews do Pages com regex estrita `^https:\/\/[a-z0-9-]+\.ttapps\.pages\.dev$`. O proxy deve preservar o cabeçalho `Origin` original do navegador em `POST` e no upgrade WebSocket.
- **Cookies**: `mm_session` emitido com `Path=/match-monsters; HttpOnly; SameSite=Lax; Max-Age=2592000; Secure` (em HTTPS), sem atributo `Domain` (escopado automaticamente ao host `ttapps.pages.dev`). O proxy deve repassar `Cookie` na ida e `Set-Cookie` na volta sem reescrever o caminho.
- **WebSocket**: upgrade em `wss://ttapps.pages.dev/match-monsters/ws/<CÓDIGO>` com repasse dos cabeçalhos `Upgrade`, `Connection`, `Origin`, `Cookie` e `Sec-WebSocket-*`.
- **Convites e retorno ao portal**: convites geram `${location.origin}/match-monsters/sala/<CÓDIGO>`; a tela inicial inclui o link `<a href="/">← Tabletop Apps</a>` (navegação normal fora do SPA).
- **Privacidade**: não há telemetria externa nem coleta de dados pessoais além do apelido escolhido; identidade por sessão de convidado (integração com contas TTApps exigiria troca de token assinada servidor-a-servidor — ver [ROADMAP.md](ROADMAP.md)).

## GitHub Pages

O código legado publicava um site estático no GitHub Pages. Os workflows antigos foram movidos para `legacy/gemini-v1/.github` (não executam mais). O site estático não suporta o servidor autoritativo; a publicação deve ser **desativada** nas configurações do repositório (Settings → Pages → desativar).
