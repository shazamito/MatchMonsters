# Match Monsters 2.0 — instruções para agentes

Jogo web match-3 tático **exclusivamente multiplayer online, 2 a 4 humanos** (TTApps). A especificação integral e prevalente está em [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md); decisões próprias em [docs/DECISIONS.md](docs/DECISIONS.md); estado real em [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Regras inegociáveis
- Máximo de 4 jogadores por partida. Nunca implementar 5/6 jogadores, 3x3, modo solo, bots jogáveis, PvE, preenchimento por bots ou dependência de LLM no jogo.
- Automação só em `tools/` (QA/simulação headless), nunca no app, menu ou matchmaking.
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
- Multiplayer real (requer `npm run dev:server` ativo): `npm run test:multiplayer`
- Simulação: `npm run simulate -- --matches 1000` · Validar catálogo: `npm run validate:content`
- Deploy de preview: somente com autorização explícita do proprietário (`npm run deploy:preview`).

## Fluxo
Trabalhe em incrementos verticais testáveis; rode `npm run ci` antes de commitar. Atualize `docs/IMPLEMENTATION_STATUS.md` e `docs/KNOWN_ISSUES.md` ao concluir etapas. Não faça force-push nem publique produção sem autorização.
