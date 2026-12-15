# Match Monsters 2.0 — instruções para agentes

Jogo web match-3 tático **exclusivamente multiplayer online, 2 a 6 humanos** (TTApps). A especificação integral e prevalente está em [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md); decisões próprias em [docs/DECISIONS.md](docs/DECISIONS.md); estado real em [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Regras inegociáveis
- Máximo de 6 jogadores por partida (ampliado de 4 pelo proprietário em 2026-12-09: FFA5, FFA6 e Equipes 3x3). Nunca implementar mais de 6, PvE, preenchimento de salas por bots ou dependência de LLM no jogo.
- Exceção aprovada pelo proprietário (2026-12): **modo Treino contra IA** só no duelo, escolhido ao criar a sala (`practice: true`), fora do matchmaking; a IA usa somente a visão pública (ver docs/DECISIONS.md #26). Fora disso, nenhum bot jogável.
- Automação só em `tools/` (QA/simulação headless), nunca no matchmaking; a única exceção no app é o modo Treino acima.
- Servidor autoritativo: o cliente envia intenções; RNG, combinações, dano, recursos, prazos e resultado são calculados só no servidor. Nunca enviar `state.rng`/semente ao cliente (use `publicView`).
- Mana/frutas de combinação vão somente ao jogador responsável pela ação.
- Primária = somente dano (custo por mana). Toda secundária/passiva tem recarga > 0 que **começa somente após o fim de todos os efeitos vinculados**.
- CC convencional nunca remove as duas ações; proteção no turno seguinte do alvo.
- Cronômetro: 25 s por AÇÃO, prazo do servidor; inválidas/reconexão não reiniciam prazo.
- Conteúdo é dado (`packages/game-content`); descrições são geradas dos mesmos parâmetros (`describe.ts`). Não criar switch por nome de monstro.
- Classifique regras como [R] requisito, [REF] referência a confirmar, [D] decisão própria, [H] hipótese calibrável. Não invente métricas, prints ou deploy.

## Estrutura
- `packages/game-engine` — motor puro (`createMatch`, `resolveAction`, `resolveSystem`, `publicView`, seleção, descrições, validação). Sem DOM/rede/relógio.
- `packages/game-content` — catálogo 30 espécies / 60 formas.
- `packages/protocol` — schemas Zod das mensagens (versão do protocolo).
- `packages/balance` — orçamento de poder, uptime, índice evolutivo.
- `apps/server` — Cloudflare Worker + Durable Object `RoomDO` (WebSocket com hibernação, alarmes, storage).
- `apps/web` — React + Vite (projeção do estado público + fila de apresentação).
- `tools/simulation`, `tools/qa` — simulação Monte Carlo e clientes de teste de rede (somente QA).
- `legacy/gemini-v1` — código anterior preservado para referência; fora do build. Tag git `legacy-gemini-v1`.

## Comandos (rodar na raiz)
- Instalar: `npx -y npm@11 install` (o npm 10.1 global falha com peer deps)
- Testes: `npm test` (Vitest; projetos `unit` e `integration`)
- Typecheck: `npm run typecheck` · Lint: `npm run lint`
- Dev (servidor + web): `npm run dev` → web em http://localhost:5173, Worker em :8787
- Multiplayer real (requer `npm run dev:server` ativo): `npm run test:multiplayer` (7 modos + auditoria de replay público) · Carga local: `npm run load-test -- --rooms 20`
- E2E com dois navegadores: `npm run test:e2e` (build + Worker local + Playwright; no Windows usa o Edge instalado via canal `msedge`, em CI o Chromium do Playwright; `PW_CHANNEL` força outro)
- Simulação: `npm run simulate -- --matches 1000 [--modes duel:1] [--config chave=valor] [--focus especie] [--seed s] [--verify-replay n]` · Tabela por monstro: `npm run balance:report -- --sim docs/simulation/triagem-10k.json`
- Replay de partida exportada (semente revelada no fim): `npm run replay -- --export arquivo.json` · Validar catálogo: `npm run validate:content` · Regerar `docs/MONSTER_CATALOG.md`: `npm run docs:catalog`
- Windows: `npm run dev:server` usa `apps/server/scripts/dev.mjs` (TMP/TEMP próprios para o workerd; executa o wrangler via node, sem shell).
- Ao mudar o catálogo: rode antes/depois com a mesma semente (`--seed`) e confirme numa semente de holdout; registre em `docs/SIMULATION_REPORT.md` e `docs/BALANCING.md`. Uma mudança por vez.
- Deploy de preview: somente com autorização explícita do proprietário (`npm run deploy:preview`).

## Deploy de produção (GitHub Actions)
- `.github/workflows/deploy-match-monsters.yml` publica o Worker `match-monsters` (https://match-monsters.campus-alt.workers.dev, também em ttapps.pages.dev/match-monsters) a cada push em `main` que mude código (ignora `*.md`, `docs/`, `legacy/`, `.github/`), **depois de o CI completo do mesmo commit terminar verde** (checks + E2E + multiplayer real; sem run de CI para o SHA — deploy manual de emergência — o gate é pulado). Roda `npm run ci`, `npm run build`, `wrangler deploy` em `apps/server` e confere `/api/health`.
- Publicar = fazer merge em `main` (só com autorização do proprietário). Disparo manual: `gh workflow run deploy-match-monsters.yml -R shazamito/MatchMonsters --ref main`.
- Sessões na nuvem não têm credenciais Cloudflare e não devem rodar `wrangler deploy`. O Actions usa os secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` do repositório.
- Nunca diga que publicou sem conferir o run: `gh run list -R shazamito/MatchMonsters --workflow deploy-match-monsters.yml --limit 1` (status `completed`/`success`). Se falhar, relate o erro do log (`gh run view <id> --log-failed`).
- Emergência no PC do proprietário (com `wrangler login`): `npm run build` na raiz, depois `npx wrangler deploy` em `apps/server`.
- Os outros apps da suíte têm repositório próprio com o mesmo padrão (`deploy-<app>.yml`): portal em `shazamito/TTApps` (que liga todos os jogos como submódulos em `jogos/`), `shazamito/ScotlandYard`, `shazamito/NaoPode`, `shazamito/ImagemEAcao`, `shazamito/Perfil8`.

## Fluxo
Trabalhe em incrementos verticais testáveis; rode `npm run ci` antes de commitar. Atualize `docs/IMPLEMENTATION_STATUS.md` e `docs/KNOWN_ISSUES.md` ao concluir etapas. Não faça force-push nem publique produção sem autorização.

## Convite da sala (padrão TTApps)
`apps/web/src/ui/ConviteSala.tsx` é cópia do padrão da suíte (`shazamito/TTApps`, `padroes/convite-sala/`): QR, código, copiar link, compartilhar, WhatsApp/Telegram/e-mail/SMS e baixar QR. Não edite a cópia; mude a fonte no TTApps e sincronize todos os jogos.
