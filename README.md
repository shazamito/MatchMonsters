# Match Monsters 2.0 (TTApps)

Match-3 tático **multiplayer online para 2 a 6 pessoas** — duelo 1x1, todos contra todos (3 a 6) e equipes 2x2 e 3x3. Sem bots, modo solo ou adversário de IA. Servidor autoritativo em Cloudflare Workers + Durable Objects; cliente React.

> Estado: **publicado em produção na Cloudflare** (`https://match-monsters.campus-alt.workers.dev/match-monsters/`, preparado para proxy sob `https://ttapps.pages.dev/match-monsters/`). Detalhes em [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) e [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Começar

Requisitos: Node ≥ 20.19 (testado com 25.8), Windows/macOS/Linux.

```
npx -y npm@11 install      # o npm 10.1 global falha com peer deps
npm run dev                # Worker http://127.0.0.1:8787/match-monsters/ + Vite http://localhost:5173/match-monsters/
```

Abra http://localhost:5173/match-monsters/ em duas janelas/navegadores (sessões diferentes), crie a sala numa e entre com o código na outra.

## Comandos

| Comando | O quê |
|---|---|
| `npm run ci` | typecheck + lint + validação do catálogo + testes (unitários e integração) |
| `npm test` / `test:unit` / `test:integration` | Vitest |
| `npm run test:e2e` | build + Worker local + Playwright com dois navegadores |
| `npm run test:multiplayer` | partidas reais via WebSocket nos 4 modos (requer `npm run dev:server`) |
| `npm run load-test -- --rooms 20` | carga local |
| `npm run simulate:smoke` | 1.000 partidas headless (QA) → `docs/simulation/smoke.md` |
| `npm run simulate -- --matches N --label X [--modes duel:1] [--config fruitWeight=0.1] [--focus magmuru]` | simulações |
| `npm run balance:report` | tabela de balanceamento por monstro |
| `npm run replay -- --export arquivo.json` | reproduz uma partida exportada com a semente revelada |
| `npm run validate:content` / `npm run docs:catalog` | valida o catálogo / gera `docs/MONSTER_CATALOG.md` |
| `npm run build` | build do cliente (servido pelo Worker) |
| `npm run deploy:preview` | **somente com autorização do proprietário** |

## Estrutura

```
apps/web            cliente React + Vite
apps/server         Worker + Durable Object RoomDO (sala autoritativa)
packages/game-engine  motor puro e determinístico
packages/game-content catálogo (30 espécies / 60 formas)
packages/protocol     mensagens (Zod, versão 1)
packages/balance      modelo analítico [H]
tools/simulation    simulador headless, relatórios, replay (somente QA)
tools/qa            clientes de rede, participante de QA, carga (somente QA)
tests/e2e           Playwright
legacy/gemini-v1    código anterior preservado (fora do build)
docs/               especificação mestre e documentação
```

## Documentação

Índice completo: [docs/README.md](docs/README.md). Especificação prevalente: [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md). Instruções para agentes: [CLAUDE.md](CLAUDE.md).
