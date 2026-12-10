# Changelog

## Não publicado

### Balanceamento (auditoria mm-audit-v1, 2026-12-10, aplicado a pedido do proprietário)
- Droplet/Tsunamorph: primária 9/12 → 8/11.
- Ignix/Infernox: primária 10/13 → 9/12 e queimadura 2/3 → 1/2.
- Fungaloo/Mycorrex: dano base 7/9 → 9/11 (bônus por esporo intacto).
- Frostip/Glacior: primária 9/12 → 10/13.
- Equipes 2x2: o primeiro turno da partida (1º jogador da equipe que abre) tem 1 ação; capacidade continua 2.

### Adicionado
- Partidas de até 6 jogadores (pedido do proprietário): modos FFA5, FFA6 e Equipes 3x3 no motor, protocolo (assentos 0–5), servidor, lobby e batalha (rivais em duas colunas no PC e três por linha no celular).

## 2.0.0-alpha.1 — 2026-12-08

Reescrita do núcleo sobre a especificação mestre (código legado preservado em `legacy/gemini-v1`) e publicação inicial na Cloudflare pronta para o portal TTApps sob `/match-monsters/`.

### Adicionado
- Prefixo `/match-monsters/` ponta a ponta (Vite `base` e `dist/match-monsters`, `_headers` na raiz de `dist/`, fallback SPA explícito no Worker para deep-links, redirecionamento relativo de `/` e `/match-monsters`, link discreto `← Tabletop Apps` na tela inicial, convites `/match-monsters/sala/:code`, cookie escopado `Path=/match-monsters; SameSite=Lax`, validação de `Origin` com suporte a `ttapps.pages.dev` e previews estritos `^https://[a-z0-9-]+\.ttapps\.pages\.dev$`).
- Testes de roteamento, `Origin` e cookie (`apps/server/test/http.test.ts`); E2E e ferramentas de QA atualizados para `/match-monsters/`.
- Publicação em produção no Cloudflare Worker `match-monsters` (`https://match-monsters.campus-alt.workers.dev/match-monsters/`) com `SESSION_SECRET` configurado via `wrangler secret put` e validado em rede real.
- Motor puro e determinístico (`@mm/engine`): tabuleiro 8x8 com IDs persistentes, cascatas, propriedade de mana/frutas, Normal e Match Bonus, evolução/reforço, 14 status, recargas após o fim dos efeitos, CC coletivo com proteção, pressão de arena, limite de rodadas, eventos explicáveis, visão pública sem RNG, resumo de jogadas legais, orçamento de apresentação e replay a partir de eventos públicos.
- Catálogo de 30 espécies / 60 formas (`@mm/content`) com validação de esquema e documentação gerada.
- Protocolo versionado com Zod (`@mm/protocol`).
- Servidor Cloudflare Worker + Durable Object por sala: sessões HMAC, verificação de origem, lobby, seleção livre secreta e draft, cronômetro de 25 s por ação com janela após apresentação, reconexão, idempotência, limite de taxa, abandono, desistência, revanche, limpeza.
- Cliente React: início, lobby, seleção, batalha (duelo lado a lado e 3–4 jogadores compactos, layout móvel), resultado com semente revelada e exportação para replay, Monstropédia, regras, ficha em 3 níveis, histórico resumido/detalhado, tabuleiro por toque/arrasto/teclado.
- Modelo analítico de balanceamento (`@mm/balance`).
- Ferramentas de QA: simulador headless com 10 estratégias, agregação com IC de Wilson, relatórios JSON/MD, `validate-content`, `balance-report`, `replay`, `catalog-doc`, participante de QA, partidas de rede reais, teste de carga.
- Testes: unitários, propriedades, integração com relógio virtual, fuzz, rede real, E2E Playwright.

### Alterado (cota de Durable Objects e balanceamento)
- Economia de cota gratuita de Durable Objects: `ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))` para keepalive a cada 28 s sem acordar o DO (mantendo 1 ping JSON na conexão/reconexão para RTT), e cache de `scheduledAlarmAt` em `RoomDO` evitando escritas SQLite redundantes de `setAlarm`/`deleteAlarm`.
- Sparkyx/Thunderix: passiva dispara em linha de 4 (antes 5), 2 golpes de 2/3.
- Magmuru/Volcanor: Erupção causa 2 de dano por gema própria destruída (antes 1).

### Corrigido
- QA de rede (`tools/qa/client.ts`): o cabeçalho `Origin` deriva agora de `new URL(opts.base).origin` (sem incluir o caminho `/match-monsters`).
- Simulador: o campo `startedAt` dos relatórios registrava o horário de término (relatórios de 2026-12-08 afetados; documentado no relatório de simulação).
- QA de rede: `--modes` e contagem real de ações; com `--actions 1000` o duelo vai até a eliminação pela rede.

### Removido do produto
- Bots jogáveis, até 6 jogadores, estado de RNG enviado ao cliente, identidade declarada pelo cliente, publicação no GitHub Pages (workflows movidos para o legado).
