# Implantação e integração TTApps

> **Nenhuma implantação de produção ou preview foi feita** neste ciclo. Nenhum recurso faturável foi criado e nenhum segredo real foi usado. Os passos abaixo exigem autorização explícita do proprietário.

## Alvo

Cloudflare Workers + Durable Objects (classe SQLite `RoomDO`, migração `v1`) + Workers Static Assets (SPA, `run_worker_first` para `/api/*` e `/ws/*`). Configuração: `apps/server/wrangler.jsonc` (ambiente padrão de desenvolvimento e `env.preview` com binding próprio).

## Local

```
npx -y npm@11 install
npm run build          # gera apps/web/dist (servido pelo Worker)
npm run dev            # Worker :8787 + Vite :5173 (proxy /api e /ws)
```

O Worker local usa `apps/server/scripts/dev.mjs`, que define `TMP/TEMP` dentro de `apps/server/.wrangler/tmp-runtime` (contorno do “Acesso negado” do workerd no Windows — ver [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

## Preview (somente com autorização)

1. Conta Cloudflare do proprietário; `npx wrangler login`.
2. Segredo: `npx wrangler secret put SESSION_SECRET --env preview` (valor aleatório ≥ 32 bytes; nunca no repositório).
3. `ALLOWED_ORIGINS` do `env.preview` (vazio = somente a própria origem).
4. `npm run deploy:preview` (build do cliente + `wrangler deploy --env preview`).
5. Validar: `npm run test:multiplayer -- --base https://<preview>` e `npm run load-test -- --base https://<preview> --allow-remote --rooms 5`.

Custos: Durable Objects e Workers têm cobrança por requisição/duração/armazenamento acima das cotas gratuitas; uma sala ativa mantém um DO com WebSockets hibernáveis. Estimar com o proprietário antes de abrir ao público.

## GitHub Pages

O código legado publicava um site estático no GitHub Pages. Os workflows antigos foram movidos para `legacy/gemini-v1/.github` (não executam mais). O site estático não suporta o servidor autoritativo; a publicação deve ser **desativada** nas configurações do repositório (Settings → Pages → desativar) — ver o estado em [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Integração TTApps (TTAPPS_INTEGRATION)

- O jogo é um app independente servido na própria origem do Worker; incorporação no portal TTApps pode ser por link direto ou `iframe` na mesma origem (`frame-ancestors 'self'` hoje; liberar a origem do portal exige ajustar `_headers` e `ALLOWED_ORIGINS`).
- Identidade: sessões de convidado (cookie do jogo). Integração com contas TTApps exigiria troca de token assinada servidor-a-servidor — não implementada (ver [ROADMAP.md](ROADMAP.md)).
- Convites: `https://<origem>/sala/<CÓDIGO>`.
- Não há telemetria externa nem coleta de dados pessoais além do apelido escolhido.
