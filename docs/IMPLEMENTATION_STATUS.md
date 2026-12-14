# Estado da implementação

Versão `2.0.0-alpha.1`, branch `main`, verificada em 2026-12-08 (Windows 11, Node v25.8.0). **Publicada em produção na Cloudflare** (autorizada pelo proprietário): Worker `match-monsters` em `https://match-monsters.campus-alt.workers.dev/match-monsters/`, preparado para proxy sob `https://ttapps.pages.dev/match-monsters/`.

## Critérios de aceitação (§71)

| Critério | Estado | Código | Verificação |
|---|---|---|---|
| 2 humanos criam sala e concluem partida online; FFA3/FFA4/2x2; 5º recusado | **completo** | `apps/server/src/room/*`, `apps/web` | `test:multiplayer` local (4 modos; duelo até eliminação) + duelo real em produção, `test:e2e`, `room.test.ts` |
| Sem bots em salas com convite, PvE ou LLM; máx. 6 (ampliado de 4 em 2026-12-09); modo Treino contra IA (exceção aprovada, só duelo) | completo | protocolo/autoridade limitam a 6; IA em `authority.ts` + `strategies.ts` | `room.test.ts` "[R] sétimo jogador", auditoria do legado |
| FFA5, FFA6 e Equipes 3x3 | completo (local: `test:multiplayer` com 7 clientes por sala OK; falta produção e E2E com 6 navegadores no CI) | `config.ts`, `authority.ts`, `Battle.tsx` (classe `crowded`) | propriedades/replay/seleção do motor, `room.test.ts`, simulação `seis-jogadores`, capturas locais com 6 navegadores |
| Autoridade, identidade, prazos, snapshots, RNG, reconexão | completo | `authority.ts`, `session.ts`, `publicView`, `RoomDO.ts` | integração + fuzz + rede local + produção Cloudflare (sessão, reconexão, idempotência, convergência por hash, replay público) |
| 30 espécies / 60 formas, descrições do motor | completo (arte procedural provisória) | `packages/game-content` | `catalog.test.ts`, `validate:content` |
| Família proibida entre adversários; Draft/Livre | completo | `selection.ts` | `selection.test.ts`, `room.test.ts` |
| Tabuleiro, troca inválida sem custo, propriedade de recursos | completo | `board.ts`, `engine.ts` | `board.test.ts`, `rules.test.ts` |
| Normal × Match Bonus, ações/capacidade | completo | `engine.ts` | `rules.test.ts`, simulação `match-bonus` |
| Evolução/reforço 4 frutas + 1 ação | completo | `engine.ts` | `rules.test.ts` |
| Primárias com dano; recarga pós-efeito | completo | `engine.ts`, `abilities` | `abilities.test.ts`, propriedades |
| CC nunca remove as 2 ações; proteção | completo | `engine.ts` | `abilities.test.ts` |
| Antistalling, fim garantido | completo | pressão R13+, limite 24 | `rules.test.ts`; simulação: 0,87% no limite, `stall` 4,6% |
| Matemática documentada, simulações reproduzíveis | parcial | `packages/balance`, `tools/simulation` | [SIMULATION_REPORT.md](SIMULATION_REPORT.md); calibração 50k+ pendente |
| Cronômetro 25 s por ação | completo | `authority.ts` | `room.test.ts` (cronômetro) |
| Layout, gemas, animações, mobile | parcial; música adaptativa (MP3) e efeitos sonoros sintetizados (`apps/web/src/audio/sfx.ts`); tela de batalha com monstros em destaque (PC: monstros nas laterais do tabuleiro; celular: palco acima do tabuleiro), faixas de primária/secundária/passiva com estado e resumo ao toque, evoluir/reforço com progresso de frutas | `apps/web` | E2E (sem rolagem horizontal no celular); inspeção manual no navegador |
| Fichas 3 níveis, histórico, acessibilidade | parcial (histórico não volta na reconexão) | `MonsterSheet.tsx`, `Battle.tsx` | manual |
| Testes executados, limitações transparentes | completo | — | abaixo |
| Build, deploy documentado, sem segredos | completo | `DEPLOYMENT.md`, `wrangler.jsonc`, `apps/server/src/http.ts` | build ok; deploy em produção Cloudflare + `SESSION_SECRET` via `wrangler secret put`; validação HTTP/assets/WS/duelo em produção |

Cenários (2026-12-09, [D] do proprietário): o duelo usa a tela em "palco" (`apps/web/src/ui/Arena.tsx`) com placar grande, TEMPO central, jogadas e monstros de pé no cenário; 6 locais originais em SVG (`apps/web/src/ui/Scene.tsx`: Rio das Pedras, Floresta Antiga, Cratera Ardente, Pico Gelado, Cânion Seco, Gruta de Cristal) × Dia/Entardecer/Noite × clima (chuva, tempestade, nevasca, cinzas, vaga-lumes, névoa, folhas, areia). Sorteio determinístico pelo `matchId`, com peso pelos elementos em campo; puramente cosmético. `?cena=rio-noite-chuva` força um cenário para conferência. Testes: `apps/web/test/scene.test.ts`.

Ausentes (fases posteriores): salas públicas/matchmaking, contas TTApps. Ver [ROADMAP.md](ROADMAP.md) e [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Verificação executada

Comandos efetivamente rodados nesta data, com o resultado:

| Comando | Resultado |
|---|---|
| `npm run ci` (typecheck + lint + validate:content + test) | ok em ~9 s; **12 arquivos, 189 testes, 0 falhas** (inclui `http.test.ts` para prefixo `/match-monsters/`, origens e cookies) |
| `npm run test:e2e` | ok em 25,3 s; **2/2 testes** (Edge via canal `msedge`), cobrindo `/match-monsters/`, redirecionamento `/`, link `← Tabletop Apps`, `/match-monsters/sala/:code`, `/match-monsters/regras`, `/match-monsters/monstropedia`, replay exportado |
| `npm run test:multiplayer -- --base http://127.0.0.1:8792/match-monsters` | 4 modos ok (`duel` 8,9 s, `ffa3` 9,6 s, `ffa4` 10,3 s, `team2v2` 10,8 s; 8 ações cada, desistência, replay público reproduzido) |
| `npm run test:multiplayer -- --base https://match-monsters.campus-alt.workers.dev/match-monsters --modes duel --actions 4` | **produção Cloudflare** ok em 8,4 s: 4 ações com snapshots idênticos em 3 clientes, reconexão mantendo assento/prazo, `actionId` duplicado idempotente, forfeit, semente revelada e replay público reproduzindo 5 entradas |
| Verificação HTTP/assets/WS em produção (`https://match-monsters.campus-alt.workers.dev`) | `/match-monsters/api/health` 200 `{ ok: true }`; `/match-monsters/` 200 HTML com CSP; assets JS/CSS 200 com MIME corretos e `Cache-Control: immutable`; `/match-monsters/sala/K7M2QX` 200 fallback SPA com CSP; asset inexistente 404; `Origin: https://ttapps.pages.dev` e `https://preview-abc1.ttapps.pages.dev` aceitos com `Set-Cookie` (`Path=/match-monsters; HttpOnly; SameSite=Lax; Secure`); `Origin: https://evil.example` 403; keepalive WS `'ping'`→`'pong'` via hibernação ok |
| `npm run test:multiplayer -- --modes duel --actions 1000` (local, antes do prefixo) | duelo **até eliminação** pela rede: 68 ações, snapshots idênticos em 3 clientes, 68 entradas reproduzidas pelo replay público; 93,7 s |
| `npm run load-test -- --rooms 20` (local) | 40 clientes, 200 ações; intent→ack P50 9 ms / P95 95 ms / P99 254 ms; 0 erros (servidor local, não a borda) |
| Simulações | smoke 1k, holdout 1k, triagem 10k (replay 200/200), frutas 5×1k, match-bonus 1k, foco Magmuru 2×1,2k: 0 rejeições/incidentes ([SIMULATION_REPORT.md](SIMULATION_REPORT.md)) |

Não verificado: proxy final no domínio `https://ttapps.pages.dev/match-monsters/` (depende da rota em `pages-proxy/_worker.js` no portal TTApps), dispositivos móveis reais (só emulação), CI do GitHub Actions (workflow escrito, não executado).

## Desempenho da batalha (2026-12-14)
Auditoria de "travadas" com trace do Chrome (Playwright, celular 412×915, CPU 4x mais lenta, 3 partidas de 45 s antes/depois):
- Causas: (1) o relógio re-renderizava a 10 Hz e a barra de tempo usava transição reiniciada a cada 100 ms, o que repintava e rasterizava a camada da tela inteira (com o cenário pintado) ~50x/s; (2) as gemas só viravam camada durante cada animação (criar/destruir camada + rasterizar de novo a cada jogada); (3) o alerta de prazo animava box-shadow/borda do tabuleiro (repintura a cada quadro nos últimos 10 s); (4) `animation: drop` fixa nas 64 gemas deixava cada recálculo de estilo do tabuleiro ~10x mais caro (2,8 ms → 0,25 ms medido); (5) cada passo da apresentação re-renderizava tabuleiro e monstros inteiros.
- Correções: barra de tempo em Web Animations (compositor) e relógio que só re-renderiza quando o número/faixa muda (`useServerNow`, `TimeBarFill` em TurnBar.tsx); `.tile`, cenário e relógio em camadas próprias; alerta com cor fixa e pulso só em opacidade; queda de gema nova via Web Animations no mount (Board.tsx); `Board`/`Figure` memo com callbacks estáveis; `--speed` não é mais removido/recolocado a cada jogada.
- Resultado (média de 3): rasterização 6,7 s → 1,6 s (−77%); tempo bloqueado em tarefas >50 ms 646 → 297 ms (−54%); quadros perdidos que afetam a fluidez 25 → 13 (−48%). Parado no próprio turno: rasterização de 705 ms → 2 ms em 5 s.

## Efeitos sonoros (2026-12-11)
- Todos sintetizados na hora com Web Audio (`audio/sfx.ts`): osciladores, ruído filtrado e compressor; nenhum arquivo de som, nada de terceiros.
- `audio/sfxMap.ts` traduz cada `GameEvent` num som; `net/room.ts` toca no mesmo passo da fila de apresentação (som junto com a animação). Fila acelerada (atraso) toca só os sons principais.
- Combinação com timbre por categoria (fogo, água, terra, elétrico, psíquico, fruta), tom subindo em escala pentatônica a cada cascata e brilho extra em linha 4+/5+; estouro das gemas; mana por elemento; frutas; primária (investida + explosão do elemento); secundária e passiva com sons distintos; dano proporcional, escudo/bloqueio, cura, buff/debuff, tiques de veneno/queimadura/regeneração, evolução, reforço, +1 jogada, bloqueio de jogada, match bonus, tempo esgotado, embaralhar, "sua vez", recarga concluída, eliminação e jogada recusada.
- Preferências `sfx`/`sfxVolume` (ligado, 60%), independentes da música: botão 🔊 na barra da batalha e controle "Efeitos" nas opções.

## Visual de app de jogo (2026-12-10, em andamento)

- Arte de interface pintada (Gemini, do proprietário) em `apps/web/src/assets/ui/*.webp`, tratada por `tools/art/prepare-ui.py` (rembg). Já usadas: 6 gemas (`Gem.tsx` usa a imagem se existir, senão o SVG antigo), `vitoria` e `derrota` na tela de resultado.
- Fonte Fredoka (`@fontsource-variable/fredoka`), botões com volume, painéis, tela inicial reorganizada (Treinar / Jogar com amigos com "Opções da sala" recolhidas / Entrar com código).
- Cenários pintados em `apps/web/src/assets/cenas/` (`prepare-ui.py --fundo`, WebP até 1920 px): 14 cenas de batalha × PC/celular (`cena-<bioma>-<dia|tarde|noite>-<pc|celular>`, vulcão e gruta únicos), `menu-pc`, `menu-celular`, `inicio-celular`. `ui/Backdrop.tsx` (`<picture>` escolhe PC ou celular por proporção, só baixa uma); `Scene.tsx` usa a pintura se existir, senão o SVG. Gemas substituídas pela segunda versão (mais escuras).
- Logo 3D (`assets/ui/logo.webp`, `ui/HeroLogo.tsx`): respira (escala 1 → 1,03 em 3,5 s, sombra cresce) e se desloca até 9 px no sentido oposto ao mouse ou à inclinação do celular; parado com `prefers-reduced-motion`.
- Pendentes: ícone do app, `inicio-pc` (PC usa `menu-pc`).
