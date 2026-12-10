# Decisões próprias [D]

Cada decisão é provisória, reversível e ligada a código/teste. Formato: decisão — motivo — alternativa considerada.

## Plataforma e arquitetura

1. **Cloudflare Workers + Durable Objects (um DO por sala)** — estado serializado por sala, WebSocket com hibernação, alarmes e storage transacional sem servidor dedicado; latência de borda. — Node/Express com estado em memória (legado): perde partidas em reinício e não escala.
2. **Motor puro + autoridade pura com relógio/aleatoriedade injetados** — testes determinísticos com relógio virtual, replay e simulação usando exatamente o mesmo código. — Lógica dentro do DO: impossível testar prazos sem esperar tempo real.
3. **Persistir antes de notificar** — um reinício nunca mostra ao cliente um estado que não foi gravado.
4. **Um único alarme por sala** (`nextAlarmAt`) e `processDue` idempotente — alarmes repetidos ou atrasados não aplicam timeout duas vezes.
5. **Sessões de convidado HMAC em cookie HttpOnly** — identidade sem conta; o cliente nunca declara quem é. `publicId` derivado por hash para exibição.
6. **Zod `.strict()` no protocolo** — mensagens extras/malformadas são rejeitadas na borda.
7. **npm workspaces + TypeScript estrito + Vitest** — um repositório, tipos compartilhados entre motor, servidor, cliente e ferramentas.

## Regras

8. **Nível de bônus pelo maior segmento reto** (L/T/cruz não somam segmentos) — evita fabricar “combinação de 5” com duas trincas.
9. **Combinação causada por peça tocada por habilidade não dá bônus nem gatilhos de combinação**, mas credita ao responsável — preserva a regra de propriedade e evita laços de ação extra.
10. **Máximo 2 primárias por monstro por ação raiz** — impede laços infinitos de mana devolvida sem apagar combos legítimos.
11. **Mana armazenável = 2× custo** — guarda econômica; excedente registrado.
12. **Timeout consome 1 ação** (sala pode escolher encerrar o turno) — penaliza sem encerrar abruptamente.
13. **Pressão da arena a partir da rodada 13 (−10 p.p./rodada) e limite de 24 rodadas** com desempate por proporção de vida — fim garantido sem morte súbita mascarando bugs; o simulador mostra P95 de 12–16 rodadas e ≤ 1,2% das partidas no limite (ver [SIMULATION_REPORT.md](SIMULATION_REPORT.md)).
14. **2x2 com assentos alternados** (0+2 vs 1+3) — ordem de turno intercalada entre equipes.
15. **FFA/2x2: espécies únicas por padrão**; duplicatas só por opção da sala; aliados nunca repetem.
16. **Seleção livre secreta com prioridade sorteada no servidor**; espécie perdida em conflito fica bloqueada para aquele assento até o fim da seleção (evita ciclos de conflito).
17. **Apresentação obrigatória antes de abrir a janela** (250–4500 ms, 2 s de introdução) — ninguém perde prazo assistindo animações; o cliente acelera para caber.
18. **Abandono após 90 s desconectado**; partida continua em FFA se restarem dois lados; transferência de anfitrião após 20 s se outro membro estiver conectado; limpeza de sala ociosa em 30 min.
19. **Até 6 jogadores: FFA5, FFA6 e Equipes 3x3** (pedido do proprietário em 2026-12-09, substitui o limite [R] de 4) — 3x3 reaproveita a alternância do 2x2 (pares contra ímpares) e o desempate por média de vida do time; FFA5/FFA6 usam as regras do FFA3/FFA4 sem compensação por posição. Nenhum parâmetro de equilíbrio mudou: 3.000 partidas simuladas (`docs/simulation/seis-jogadores.md`) terminam com P95 de 13–17 rodadas, ≤ 0,5% no limite de 24 e vantagem do primeiro a jogar dentro do observado no 2x2. — Alternativa: limite de rodadas maior para 5–6 jogadores; desnecessário pelos dados.

## Balanceamento

19. **Sparkyx — passiva com linha de 4 (antes 5) e 2 golpes de 2/3** — a linha de 5 disparava 0,02 vez por assento/partida (passiva morta) no smoke de 1.000 partidas; após o ajuste: 0,71.
20. **Magmuru — Erupção com 2 de dano por gema própria destruída (antes 1)** — a habilidade destrói o próprio combustível; em simulação focada (1.200 duelos, mesmas sementes) a vitória foi de 44,1% (IC95 41,3–46,9%) para 49,1% (46,3–51,9%). Uma mudança por vez.
21. **Peso de frutas mantido em 12%** — a comparação 8%–16,67% não mostrou efeito claro na duração (P50 8–9, P95 13); ver [SIMULATION_REPORT.md](SIMULATION_REPORT.md#economia-de-frutas).

## Interface

22. **Arte procedural SVG** (corpos, traços, olhos por espécie) — identidade visual consistente sem ativos licenciados; arte final é pendência.
23. **Gemas com silhuetas distintas por elemento** (hexágono, gota, quadrado facetado, octógono, losango, cacho) — legível para daltonismo.
24. **Histórico explicável gerado dos eventos** (resumido/detalhado) e ficha em três níveis (Resumo/Detalhes/Cálculos com o modelo [H]).
25. **Tela de batalha com monstros em destaque** (2026-12, pedido do proprietário) — no PC os monstros ficam nas laterais de um tabuleiro menor; no celular, num palco acima dele; habilidades com estado sempre visível. — Inspiração de layout apenas (sem arte, nomes ou ativos de terceiros).
30. **Trilha sonora adaptativa em Web Audio** (2026-12, pedido do proprietário: "estilo RPG de monstros portátil") — chiptune sintetizado no cliente, composições originais (sem citar nem imitar melodias de terceiros), sem arquivos de áudio. A faixa de batalha nunca para nem recomeça: o humor da partida (`apps/web/src/audio/mood.ts`, só visão pública) abre/fecha camadas e brilho de forma suave e ajusta o andamento no início do compasso — tensão (vida mais baixa em campo, evoluções, rodada, pressão), vez (lead × contramelodia), placar (sinos quando você lidera, mixagem mais escura quando perde), relógio da sua ação (tic-tac nos últimos 10 s), vida crítica (batimento) e destaques de lance encaixados no próximo tempo (cascata, golpe, evolução/Match Bonus/eliminação). Puramente cosmético; liga/desliga e volume persistem em `mm.prefs.v1`.

## Exceções aprovadas pelo proprietário

26. **Modo Treino contra IA** (2026-12, decisão do proprietário, revoga em parte a proibição de bots/solo da MASTER_SPEC) — sala de duelo com `practice: true`: a IA do servidor (`BOT_SESSION` em `authority.ts`) ocupa o outro assento, escolhe equipe válida e joga com a estratégia `tactical` de `packages/game-engine/src/strategies.ts`, que só usa a visão pública e um RNG hipotético próprio (não vê a sequência autoritativa). Fica fora do matchmaking e das salas com convite; o diário registra as jogadas da IA e o replay confere (`apps/server/test/practice.test.ts`). — Oponente de QA externo (`tools/qa/peer.ts`): continua disponível, mas exige terminal.
27. **Dificuldade do Treino: Fácil / Normal / Difícil** (2026-12-09, pedido do proprietário: a IA estava forte demais) — `practiceLevel` na sala; a IA troca a jogada tática por uma jogada aleatória válida com chance de 70% / 35% / 0% (`PRACTICE_BLUNDER` em `strategies.ts`). Difícil é a IA anterior. Calibração (`duelo`, 300 partidas por nível contra as heurísticas attack/combo/mana/fruits/denial): 18% / 37% / 60% de vitórias. Padrão: Normal. A IA continua sujeita às mesmas ações, prazos e visão pública que um humano (conferido: no máximo 3 ações por turno, 2 + 1 bônus). — Alternativa: limitar a busca a menos candidatas; menos previsível de calibrar.
28. **Regra Normal mantém as recompensas de 5 e 6+** (2026-12-09, decisão do proprietário; substitui a [REF] da MASTER_SPEC §26 "sem cura/dano no Normal") — nas duas regras, linha de 5 cura +5 PV e 6+ cura +5 PV e causa 5 de dano. A única diferença: no Normal a jogada extra por combinação de 4+ vem no máximo uma vez por turno; no Match Bonus, toda combinação de 4+ devolve uma jogada. Testes em `packages/game-engine/test/rules.test.ts`.
29. **Cenários com efeito de regra** (2026-12-09, pedido do proprietário) — `config.arena: 'scenario'` (padrão das salas; `'classic'` deixa o cenário só visual e é o padrão do motor/simulação). O cenário é sorteado pelo motor a partir do matchId (sem consumir o RNG; peso pelos elementos em campo), fica público em `state.scene` e os modificadores estão em `packages/game-engine/src/scene.ts` (`sceneRules`): mana ±1 por combinação do tabuleiro para monstros do elemento favorecido/desfavorecido (faixa −1..+2, mínimo 1), cura/escudo/queimadura extras e peso de frutas ±2 pp. [H] calibrável: valores iniciais, sem simulação de equilíbrio por cenário ainda.
30. **Ajustes da auditoria de balanceamento mm-audit-v1** (2026-12-10, aplicados a pedido do proprietário) — Droplet 9/12 → 8/11; Ignix 10/13 → 9/12 + queimadura 2/3 → 1/2; Fungaloo base 7/9 → 9/11; Frostip 9/12 → 10/13; no 2x2 o turno global inicial tem 1 ação (`startTurn`, só `team2v2`). Medição em arena `scenario` (padrão das salas), blocos pareados com rotação do primeiro jogador, holdout com sementes novas. Duelo com cenário: Droplet 57,1% → 52,6%; Ignix 57,3% → 51,1%; Fungaloo 43,2% → 49,2%; Frostip 41,1% → 44,9%; abertura 2x2 55,2% → 51,0%. Sem regressão de duração, limite de rodadas, dano por ação ou travamento. Illusip, Sproutle e Voltik não mudaram (ver relatório da auditoria nos arquivos do projeto, `mm-auditoria-balanceamento/`). Abertura 3x3 (53,2%) ainda pendente de teste confirmatório.
31. **Mana guardada só dispara na vez do próprio lado** (2026-12-10, relato do proprietário) — antes, quando um monstro batia o teto de 2 primárias por ação (#10) com mana ainda ≥ custo (até 2× o custo, #11), a sobra disparava na primeira cascata da jogada seguinte, que costumava ser a do adversário. Agora `enqueueReadyPrimaries` só enfileira monstros do time que está agindo e `startTurn` confere a mana no início do turno do dono: a sobra dispara logo no começo do próximo turno dele. Teste em `packages/game-engine/test/rules.test.ts`; duelo 300 partidas (semente `sync-30`) sem mudança de duração, incidentes ou replay.
32. **Tudo o que se vê e ouve segue a animação** (2026-12-10) — o servidor resolve na hora; o cliente só mostra fim de partida (tela, música de vitória/derrota), troca de turno, cronômetro novo, histórico, botões de evoluir/reforçar e o clima da música quando a jogada termina de animar (`apps/web/src/net/room.ts`, `Battle.tsx`). O cronômetro congela durante a animação; a vez passa depois que as gemas assentam; as transições CSS do tabuleiro aceleram junto com a fila. Orçamento do servidor ganhou folga `PRESENTATION.settle` (300 ms) e teto 4,5 s → 7 s para cascatas longas não serem espremidas. [H] calibrável.
