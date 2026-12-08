# Estado da implementação

Versão `2.0.0-alpha.1`, branch `main`, verificada em 2026-12-08 (Windows 11, Node v25.8.0). **Alfa local**: nada foi implantado em preview nem em produção.

## Critérios de aceitação (§71)

| Critério | Estado | Código | Verificação |
|---|---|---|---|
| 2 humanos criam sala e concluem partida online; FFA3/FFA4/2x2; 5º recusado | **completo (local)** | `apps/server/src/room/*`, `apps/web` | `test:multiplayer` (4 modos; duelo até eliminação pela rede), `test:e2e`, `room.test.ts` |
| Sem bots, solo, PvE, IA ou LLM; máx. 4 | completo | protocolo/autoridade limitam a 4 | `room.test.ts` "[R] quinto jogador", auditoria do legado |
| Autoridade, identidade, prazos, snapshots, RNG, reconexão | completo (local) | `authority.ts`, `session.ts`, `publicView` | integração + fuzz + rede real (idempotência, reconexão, convergência por hash, replay público) |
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
| Layout, gemas, animações, mobile | parcial (sem som) | `apps/web` | E2E (sem rolagem horizontal no celular); inspeção manual no navegador |
| Fichas 3 níveis, histórico, acessibilidade | parcial (histórico não volta na reconexão) | `MonsterSheet.tsx`, `Battle.tsx` | manual |
| Testes executados, limitações transparentes | completo | — | abaixo |
| Build, deploy documentado, sem segredos | parcial | `DEPLOYMENT.md` | build ok; preview **não** executado (exige autorização) |

Ausentes (fases posteriores): salas públicas/matchmaking, cenários além da Arena Clássica, som, contas TTApps, preview Cloudflare. Ver [ROADMAP.md](ROADMAP.md) e [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Verificação executada

Comandos efetivamente rodados nesta data, com o resultado:

| Comando | Resultado |
|---|---|
| `npm run ci` (typecheck + lint + validate:content + test) | ok em 27 s; **11 arquivos, 185 testes, 0 falhas** |
| `npm run test:multiplayer -- --base http://127.0.0.1:8788` | 4 modos ok (8 ações cada, desistência, replay público reproduzido); 43 s |
| `npm run test:multiplayer -- --modes duel --actions 1000` | duelo **até eliminação** pela rede: 68 ações, snapshots idênticos em 3 clientes, 68 entradas reproduzidas pelo replay público; 93,7 s |
| `npm run load-test -- --rooms 20` | 40 clientes, 200 ações; intent→ack P50 9 ms / P95 95 ms / P99 254 ms; 0 erros (servidor local, não a borda) |
| `npm run test:e2e` | 2/2 testes ok (executado mais cedo nesta data, Edge via canal `msedge`; **não reexecutado** após as últimas mudanças de documentação e do script de QA) |
| Simulações | smoke 1k, holdout 1k, triagem 10k (replay 200/200), frutas 5×1k, match-bonus 1k, foco Magmuru 2×1,2k: 0 rejeições/incidentes ([SIMULATION_REPORT.md](SIMULATION_REPORT.md)) |

Não verificado: preview/produção na Cloudflare, dispositivos móveis reais (só emulação), redes distintas reais (só localhost), CI do GitHub Actions (workflow escrito, não executado).
