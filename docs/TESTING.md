# Testes

Contagens e resultados da última execução: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md#verificação-executada).

| Camada | Comando | O que cobre |
|---|---|---|
| Unitários (motor, conteúdo, balanceamento, simulador) | `npm run test:unit` | propriedade de mana/frutas, troca inválida sem RNG, Normal × Match Bonus, evolução/reforço, recargas após efeitos, CC coletivo, status e ordem de dano, pressão, teto de ações, limite de rodadas, seleção (família, draft, conflitos, 3–4 jogadores), geração/embaralhamento do tabuleiro, catálogo (cada forma resolve e respeita o esquema), replay a partir de eventos públicos em todos os modos, estratégias de QA sem intenções rejeitadas |
| Propriedades (fast-check) | incluso em `test:unit` (`property.test.ts`) | invariantes em sequências aleatórias de ações legais nos 4 modos; determinismo; término sem incidente |
| Integração do servidor | `npm run test:integration` | `RoomAuthority` com relógio virtual: lobby, ocupação, 5º participante, espectadores, anfitrião, sanitização, mensagens malformadas, limite de taxa, segredo da seleção, conflitos, timeouts de seleção, draft, cronômetro (25 s, introdução, `WINDOW_NOT_OPEN`, prazo exato, timeout único e idempotente), reconexão mantendo prazo, `actionId` duplicado, versão obsoleta, persistência/recarga, abandono, desistência, revanche, limpeza; fuzz de 24 cenários × 700 passos |
| Multiplayer real (rede) | `npm run dev:server` + `npm run test:multiplayer` | clientes WebSocket independentes contra o Worker local nos 4 modos: 5º participante, espectador sem ação, reconexão, idempotência, convergência por hash, desistência, origem externa recusada, **replay público com a semente revelada** |
| E2E navegador | `npm run test:e2e` | build + Worker local + dois contextos de navegador: criar sala, entrar por código, pronto, seleção, troca pela dica, histórico nos dois lados, batalha no celular sem rolagem horizontal, desistência, vitória/derrota, semente revelada, exportação do histórico e replay fora do navegador |
| Carga local | `npm run load-test -- --rooms 20` | salas simultâneas com clientes reais; latência intent→ack e conexão |
| Conteúdo | `npm run validate:content` | esquema, 30 espécies/6 por elemento, textos, avisos [H] |
| Simulação | `npm run simulate:smoke` | 1.000 partidas headless com o motor real; falha se houver intenção rejeitada, limite de passos, incidente ou replay divergente |

## Navegador do E2E

`playwright.config.ts` usa o Edge instalado no Windows quando o navegador do Playwright não foi baixado (`PW_CHANNEL` sobrescreve). No CI: `npx playwright install --with-deps chromium`.

## Regras para novos testes

- Teste de regra crítica cita a regra no nome (`[R]`, `[R CRÍTICO]`).
- Nunca compensar bug de motor com ajuste de números; corrigir e cobrir com teste.
- Simulação não substitui teste de rede/navegador: os três são executados.
