# Auditoria do código legado (Gemini v1)

O código anterior foi preservado em `legacy/gemini-v1/` (via `git mv`, histórico intacto; tag `legacy-gemini-v1`) e fica **fora** do build, dos testes e do lint. Nada foi apagado.

## Achados críticos (motivo da reescrita do núcleo)

| # | Achado no legado | Evidência | Correção na 2.0 |
|---|---|---|---|
| 1 | **Personificação**: o servidor aceitava o `playerId` enviado pelo próprio cliente (`IDENTIFY`) e depois conferia ações contra ele | `legacy/gemini-v1/server.ts` (`case 'IDENTIFY'` grava `msg.playerId`) | identidade derivada da sessão HMAC no servidor (`apps/server/src/session.ts`); o cliente nunca declara quem é |
| 2 | **Vazamento de RNG**: `ROOM_STATE` transmitia a sala inteira, incluindo `battleState` com `seed` e `rngState`, a todos (inclusive espectadores) durante a partida — peças futuras previsíveis | `broadcastRoomState` em `server.ts`; `seed`/`rngState` em `src/core/rules/types.ts` | `publicView` remove o RNG; semente revelada só após o fim; teste dedicado |
| 3 | **Bots jogáveis e até 6 jogadores** (`ADD_BOT`, `botEngine`, dificuldade de IA; `maxPlayers` até 6) — proibidos pela especificação | `server.ts` (`ADD_BOT`, `Math.min(6, …)`), `src/ai/botEngine.ts` | sem bots no app; máximo 4 assentos (validado no servidor e no protocolo) |
| 4 | Salas em memória de um processo Express (`Map`), sem persistência — reinício perde partidas; incompatível com Workers | `server.ts` (`const rooms = new Map`) | Durable Object por sala com storage, alarmes e hibernação; recarga do estado testada |
| 5 | Aleatoriedade fraca/enviesada: semente com `Math.random`, embaralhamento `sort(() => Math.random() - 0.5)` na seleção | `battleEngine.ts:141`, `LobbyAndSetupScreen.tsx:138` | 128 bits de `crypto.getRandomValues`; xoshiro128**; Fisher–Yates sem viés de módulo |
| 6 | Cronômetro por varredura `setInterval` sem janela de apresentação; risco de prazo consumido durante animações | `server.ts` (laço de prazo) | `openedAt` após apresentação calculada pelo servidor; alarme único idempotente; aceitação por `recebidoEm < deadlineAt` |
| 7 | Motor monolítico (~4.750 linhas em `battleEngine.ts`) com recarga/duração derivadas automaticamente e uma camada separada de sobrescritas de calibração por monstro, longe dos dados que a interface descreve | `src/core/combat/battleEngine.ts`, `src/content/monsters/abilityTuningOverrides.ts` | efeitos, recargas e números declarados no próprio dado; descrições geradas dos mesmos parâmetros |

## O que foi aproveitado

- **Identidade de conteúdo**: nomes e conceitos das 30 espécies/60 formas (ex.: Ignix, Bubblin, Coilit, Mindle) — mecânicas e números refeitos sob o novo esquema e validação.
- **Conceitos de regra** já documentados no legado e coerentes com a especificação: distinção de origens de remoção (natural/cascata/coleta/destruição), propriedade de mana do jogador ativo, 25 s por ação, recarga após o fim dos efeitos, matemática de uptime D/(D+C). Foram reimplementados com testes.
- Documentos do legado (relatórios de balanceamento etc.) permanecem para consulta; **as métricas deles não foram reaproveitadas** (não reproduzíveis com o motor atual).

## Falhas corrigidas em partes aproveitáveis durante esta implementação

- Sparkyx: passiva com gatilho de linha de 5 praticamente nunca disparava (0,02 vez por assento/partida) → linha de 4 com 2 golpes (0,71 vez por assento/partida após o ajuste). Ver [BALANCING.md](BALANCING.md).
- Magmuru: a Erupção destrói o próprio combustível sem compensação → 2 de dano por gema própria (vitória em duelo focado 44,1% → 49,1%).
