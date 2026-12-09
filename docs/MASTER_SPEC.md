MATCH MONSTERS 2.0 — PROMPT MESTRE DE DESENVOLVIMENTO
TTApps | Claude Code | Multiplayer online para 2 a 4 pessoas
Especificação consolidada e atualizada — 08/12/2026

======================================================================
0. INSTRUÇÃO DE USO E HIERARQUIA
======================================================================

Você é o agente de desenvolvimento responsável por implementar este projeto no repositório de trabalho. Leia este documento por inteiro antes de começar. Ele consolida os requisitos do proprietário, aprendizados da versão anterior e propostas técnicas de implementação. Em caso de conflito com especificações antigas, este documento prevalece.

O produto se chama Match Monsters, integra o ecossistema TTApps e deverá ser um jogo web exclusivamente multiplayer online entre pessoas reais. O limite é de SEIS jogadores simultâneos por partida. Não implemente mais de 6 jogadores, modo solo, bots jogáveis, PvE ou campanha.

> **Emenda do proprietário (2026-12-09):** o limite original era QUATRO jogadores e proibia 5/6 jogadores e 3x3. O proprietário ampliou o limite para seis e pediu os modos FFA5, FFA6 e Equipes 3x3. Onde este documento ainda disser "quatro", "2–4" ou "3–4", leia "seis", "2–6" e "3–6". Ver [DECISIONS.md](DECISIONS.md) nº 19. A arquitetura poderá ser extensível, mas funcionalidades futuras não devem aumentar a complexidade da versão inicial.

Classifique as regras durante a implementação:
[R] requisito obrigatório do proprietário;
[REF] comportamento de referência a confirmar na documentação atual do Plato;
[D] decisão própria do projeto, explicitamente documentada;
[H] hipótese matemática ou parâmetro inicial sujeito a testes.

A ausência de uma confirmação pública sobre uma regra não autoriza inventá-la como oficial. Documente ambiguidades, decisões provisórias e testes necessários. Não substitua requisitos do proprietário por comportamentos do original quando houver conflito explícito. Todos os números apresentados como hipóteses devem ser calibrados e versionados, não convertidos silenciosamente em regras irrevogáveis.

======================================================================
PARTE I — MISSÃO, ESCOPO E PROCESSO
======================================================================

1. MISSÃO

Atue como engenheiro sênior full-stack, arquiteto de jogos multiplayer, game designer, especialista em balanceamento matemático, UX, segurança e qualidade. Crie uma nova implementação do Match Monsters, com fundação correta desde o início. Não entregue apenas um mockup, uma coleção de telas, um protótipo local ou uma lista de tarefas.

O jogo deve proporcionar decisões estratégicas sobre composição de equipe, coleta de elementos, negação de recursos do adversário, combinação de gemas, evolução, reforço, exploração de cooldowns, controle situacional, manipulação de tabuleiro, gestão de ações e oportunidades de ataque. A sorte influencia a partida, mas não pode substituir a estratégia nem ser manipulada secretamente.

2. REFERÊNCIAS E IDENTIDADE PRÓPRIA

Estude integralmente, se o acesso à internet estiver disponível:
- https://platoapp.com/pt/jogos/match-monsters
- https://platoapp.com/en/games/match-monsters
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- https://developers.cloudflare.com/durable-objects/api/alarms/
- https://gamedesignconcepts.wordpress.com/2009/08/20/level-16-game-balance/

Na referência do Plato, examine Gameplay, Monsterpedia/Monstropédia, Stages e Patch Notes. Compare versões e idiomas, priorizando descrições atuais sobre notas históricas. Analise o catálogo completo, incluindo famílias com formas alternativas, cargas, estados, efeitos por cor, penalidades, defesa retaliatória, coleta e conversão de peças. Exemplos de famílias a investigar: Pyrokun, Birchee, Nerverack, Pelijet, Turtlelisk, Elescent, Gargice, Kittea, Mirrip, Cactkid, Voltarmour, Maboobun, Ritukong, Missbrella, Neblin, MC Jiggle, Hellkid e Glowzard. Confirme nomes, parâmetros e efeitos na fonte, sem presumir que a lista seja exaustiva ou atual.

Use o original como benchmark de mecânicas e relações numéricas, não como fonte de código, arte, áudio, textos ou personagens a copiar. Crie identidade própria para a TTApps. O nome Match Monsters é requisito do proprietário; registre a necessidade de verificar disponibilidade de marca/licenciamento antes de publicação pública/comercial. Não afirme que uma verificação jurídica foi realizada se não foi.

Não importe funcionalidades de League of Legends, Diablo ou D&D. O pedido é aproveitar fundamentos MATEMÁTICOS de design: proporcionalidade, transitive balance, cost curves, power budget, stat budget, valor esperado, normalização, escalonamento controlado e retornos decrescentes quando justificáveis. Não invente uma fórmula oficial comum a esses jogos.

3. ESCOPO OBRIGATÓRIO DA PRIMEIRA VERSÃO [R]

- Web responsiva, desktop e celular, em português brasileiro.
- Multiplayer real, entre dispositivos e redes diferentes.
- 2 a 4 participantes humanos por partida; nenhum quinto participante jogável.
- Modos centrais: duelo clássico 1x1, todos contra todos de 3 pessoas, todos contra todos de 4 pessoas e equipes 2x2.
- Salas privadas por código/link, lobby, prontidão, seleção, partida, resultado e revanche.
- Salas públicas/listagem e matchmaking real como recursos adicionais após o núcleo estar comprovado; sem participantes falsos.
- Configuração de partida personalizada dentro do limite de quatro jogadores.
- Espectadores não contam como participantes jogáveis; imponha limites operacionais configuráveis.
- 30 espécies iniciais, com pelo menos uma evolução por espécie: 60 formas de combate. Todas as espécies iniciais disponíveis gratuitamente; evoluções são conquistadas dentro da partida, não desbloqueios de conta.
- Catálogo expansível por dados, sem reescrever o motor para adicionar monstros.
- Sem pay-to-win, energia de acesso, compras de poder, progressão competitiva paga ou grind para liberar criaturas.
- Sem dependência de IA, serviços de LLM ou APIs pagas no funcionamento de batalha.
- Preparado para integração na TTApps, preferencialmente infraestrutura Cloudflare.

Torneios entre humanos, replays públicos, perfis cosméticos, Battle Royale de até quatro pessoas e recursos administrativos avançados são fases posteriores. Não sacrifique a estabilidade dos quatro modos centrais para implementá-los prematuramente. Torneios poderão ter mais inscritos, mas nunca mais de quatro jogadores em cada partida desta versão. Não declare esses recursos entregues antes de realmente existirem.

4. EXCLUSÃO EXPRESSA DE IA JOGÁVEL [R]

Não implemente modo solo, jogo local offline, bot adversário, bot aliado, PvE, campanha, chefe controlado por IA, preenchimento de sala por bots, adversário de treinamento ou substituição de desconectados por bot. Todos os adversários e aliados jogáveis são humanos.

São permitidos apenas clientes automatizados de teste e estratégias algorítmicas headless em tools/tests/simulation, exclusivamente para QA, simulações Monte Carlo, teste de carga e balanceamento. Não são funcionalidades do aplicativo, não aparecem no menu, não participam do matchmaking, não são implantados como serviço público e não precisam de LLM. Use o mesmo motor autoritativo nas simulações. O laboratório de fixtures administrativas é ferramenta de desenvolvimento protegida, não modo solo para usuários.

5. APRENDIZADOS DA VERSÃO ANTERIOR

Evite os problemas relatados: dano que elimina quase toda a vida em uma cadeia, evoluções iniciais desproporcionais, possível atribuição de mana ao adversário, abundância de frutas, stalling, regeneração permanente, CC que reduz ações a cada turno, passivas repetidas por combos, cooldown que corre simultaneamente ao buff, cronômetro por turno em vez de ação, falta de indicadores de ações, gemas visualmente semelhantes, animações incompreensíveis, seleção de monstros pouco informativa, duplicatas de espécies no clássico e multiplayer adicionado tardiamente.

Os relatos são sintomas da versão anterior, não prova de bugs neste novo repositório. Converta-os em casos de regressão e invariantes desde a primeira implementação.

6. PROCEDIMENTO CLAUDE CODE

Primeiro inspecione o diretório atual, stack, scripts, arquivos, git status, convenções e eventual infraestrutura TTApps. Não sobrescreva outros jogos, não destrua arquivos ou alterações do proprietário, não faça reset/force-push e não publique produção sem autorização. Se o projeto estiver vazio, inicialize uma estrutura adequada. Se houver código aproveitável, documente o que será preservado. Não presuma acesso a repositórios, credenciais ou contas que não estejam disponíveis.

Crie no repositório:
- CLAUDE.md (curto, instruções essenciais e comandos reais);
- docs/MASTER_SPEC.md (esta especificação integral, preservada);
- docs/DECISIONS.md (ADRs e regras próprias);
- docs/RULES_REFERENCE.md (matriz de fontes/regras/testes);
- docs/ROADMAP.md, IMPLEMENTATION_STATUS.md e KNOWN_ISSUES.md;
- README.md, com execução local, testes, deploy e integração.

Se o repositório já utilizar AGENTS.md, preserve e complemente suas convenções, sem duplicação desnecessária. Mantenha um mapa requisito -> código -> teste -> status. Trabalhe em incrementos verticais testáveis, execute comandos e corrija falhas. Não pare após o planejamento. Ao atingir limites do ambiente/contexto, salve progresso, comandos, resultados e próximo passo concreto. Não faça promessas de trabalho em background. Não altere o escopo para simular conclusão.

======================================================================
PARTE II — ARQUITETURA MULTIPLAYER E INFRAESTRUTURA
======================================================================

7. STACK E DEPLOY

Preferência técnica [D]: React + TypeScript estrito + Vite para web, CSS moderno e SVG/sprites originais; Cloudflare Workers + Durable Objects + WebSocket para autoridade de sala; Durable Object Storage para estado quente e snapshots; D1 somente para dados relacionais globais quando necessário. Use validação de schemas (por exemplo Zod), Vitest, testes baseados em propriedades, Playwright e CI GitHub Actions. Verifique versões atuais e compatibilidade antes de instalar. Se a TTApps já tiver stack adequada, integre sem troca gratuita de tecnologia.

Não presuma que um processo Node convencional possa ser executado como backend no Cloudflare Pages. Pages/asset hosting é separado da autoridade de partida. Documente bindings, migrations, wrangler, variáveis públicas e segredos de servidor, origem HTTP/WS, CORS e estratégia de deploy. Mantenha .env.example e configuração de desenvolvimento sem credenciais reais. Use ambiente de preview/staging antes de produção. Não assuma gratuidade ilimitada: estime armazenamento, invocações, mensagens e limites com base na infraestrutura disponível; não prometa custo zero.

8. ORGANIZAÇÃO MODULAR

Estrutura indicativa, adaptável às convenções existentes:
apps/web, apps/server; packages/game-engine, game-content, protocol, balance, shared, ui; tools/simulation, fixtures, load-testing; tests/unit, integration, e2e, property, multiplayer; assets; docs.

Separe board/matching/gravity, RNG, turnos, economia de ações, mana, frutas, combate, habilidades, cooldowns, status, evolução, boost, targeting, seleção, regras multiplayer, cenários, antistalling, eventos e vitória. O motor puro não depende de React, DOM, áudio, animações, WebSocket, banco ou relógio de parede. Uma API equivalente a resolveAction(state, intent, rules, rng) -> nextState, events, rngState deve funcionar em servidor e testes, sem expor o RNG secreto no bundle público. Evite efeitos colaterais não controlados e use tipos discriminados, validação e regras versionadas.

9. AUTORIDADE DO SERVIDOR

Uma autoridade única por partida/sala, preferencialmente Durable Object. O servidor valida identidade, fase, turno, janela temporal, intenção, legalidade, recursos, alvos e estado. Somente ele calcula RNG, combinações, cascatas, dano, cura, status, cooldowns, mana, frutas, evolução, ações e resultado. Cliente envia intenções; nunca aceite vida, dano, recompensas, peças novas, estado completo ou prazo escolhido pelo cliente.

O frontend é uma projeção do estado público e uma fila de apresentação de eventos. Pode oferecer feedback local imediato de seleção/arraste, mas não confirmar resultados que o servidor não autorizou. Se necessário, reconcilie previsões sem duplicar efeitos. Uma falha de apresentação não altera a verdade do combate.

10. PROTOCOLO E CONCORRÊNCIA

Protocolo versionado com schemas de mensagens e limites de tamanho. Intenção contém matchId, actionId único, expectedStateVersion, turnId, actionWindowId, type e payload validado. Identidade vem da sessão autenticada, não de playerId informado sem validação.

Mensagens/eventos devem possuir sequência monotônica, stateVersion, correlação com actionId, eventId e motivo de rejeição. Implemente idempotência, deduplicação, processamento serializado/atômico, confirmação, ressincronização por snapshot público, recuperação de eventos perdidos e rejeição de versões obsoletas. Repetir ação não consome recursos nem reinicia prazo. Timeout e ação concorrente devem ter ordem determinística. Restringir replay de tokens/ações antigas. Um cliente que perdeu eventos não fica com tabuleiro divergente.

11. RNG, REPRODUÇÃO E SIGILO

Utilize fonte aleatória segura para gerar a semente secreta de cada partida e um gerador determinístico adequado para replays. Não use Math.random solto na resolução de habilidades. Não envie estado interno, semente ativa, sequência futura de peças ou escolhas secretas aos clientes/espectadores. Separe RNG de combate, sorteios de seleção e simulações quando necessário. Uma troca inválida não avança o RNG de combate. A mesma versão, semente, configuração e sequência de eventos devem reproduzir o mesmo resultado. A semente poderá ser disponibilizada após encerramento conforme política documentada; nunca durante a partida.

12. PERSISTÊNCIA E FALHAS

Persista participantes, identidade, regras e catálogo versionados, seleção, tabuleiro, RNG, recursos, turno, janela temporal, habilidades, efeitos, cooldowns, proteções, eventos e resultado. Snapshots e journal de eventos podem ser combinados; defina consistência e recuperação atômica, sem reaplicar eventos após falha.

Suporte hibernação WebSocket, reinicialização e reconexão. Utilize alarmes/tarefas autoritativas para prazos e abandono, inclusive sem clientes conectados. Ao despertar, recupere estado e processe prazos vencidos de forma idempotente, sem reiniciar relógios. Não confie em timers em memória como única garantia. Defina políticas de retenção e descarte de salas/replays/logs, evitando vazamentos e armazenamento desnecessário. Partidas iniciadas permanecem na versão original de regras e catálogo.

13. SEGURANÇA, PRIVACIDADE E ABUSO

Sessões de convidado seguras (token opaco e revogável, cookie seguro ou mecanismo adequado) ou integração com autenticação TTApps. Apelido não autentica. Código da sala é convite, não credencial de controle de outro jogador. Valide autorização de sala, ocupação, papel de espectador, mudanças de anfitrião, início, desistência e ações.

Implemente rate limit por sessão/identidade/IP quando aplicável, limites de conexões e mensagens, sanitização de texto, proteção contra XSS, CSRF quando relevante, origens WebSocket, validação de payloads e logs sem tokens/segredos. Não exponha credenciais, estado privado, endpoints de fixtures ou funções administrativas ao público. Admin autentica e autoriza no servidor. Não permita edição de vida/tabuleiro no cliente de produção. Se houver chat, inclua silenciar/denunciar/limites e sanitização; não é requisito para o MVP. Logs de diagnóstico devem evitar dados pessoais desnecessários.

14. INTEGRAÇÃO TTAPPS E OPERAÇÃO

Encapsule entrada/saída do jogo, rotas, estilos, assets, preferências, autenticação e navegação para não interferir nos outros jogos da suíte. Não presuma conhecer a estrutura exata da TTApps; documente adaptadores e parâmetros de integração. Se necessário, o jogo deve rodar standalone em desenvolvimento.

Forneça scripts reais para instalar, dev web+backend, typecheck, lint, unit, integration, e2e, build, simulate, load-test, replay e deploy de preview. Fixe lockfile. Inclua CI com falhas impeditivas para testes críticos. Não implante em produção, crie recursos faturáveis ou use segredos sem autorização explícita. Relate bloqueios de infraestrutura.

======================================================================
PARTE III — MODOS, SALAS E SELEÇÃO
======================================================================

15. MODOS CENTRAIS (LIMITE 6)

1x1 clássico: dois humanos, dois monstros por pessoa, vida compartilhada pelos monstros do próprio jogador, tabuleiro comum e regras de duelo.
FFA3 e FFA4: três ou quatro humanos, ordem rotativa, alvo explícito, eliminação individual, último sobrevivente vence.
2x2: quatro humanos em dois times; vida, mana, frutas e ações pertencem a cada participante; efeitos de suporte podem selecionar aliado conforme habilidade. Time vence ao eliminar ambos os adversários. Turnos alternam times sempre que possível; documente ordem e compensação inicial. Participantes eliminados não recebem recursos nem turnos normais.

FFA5 e FFA6 (emenda 2026-12-09): cinco ou seis humanos, mesmas regras do FFA3/FFA4.
3x3 (emenda 2026-12-09): seis humanos em dois times, assentos alternados (0+2+4 contra 1+3+5), mesmas regras do 2x2.

Todos usam o mesmo núcleo, com regras explícitas por modo. Não implemente mais de seis participantes. Valide tanto na interface como no servidor as quantidades permitidas, inclusive chamadas diretas e reconexão. Não imponha automaticamente regras de duelo a efeitos de área ou alvo múltiplo.

16. LOBBY E FLUXO

Menu: Jogar -> Criar sala / Entrar por código ou link / Salas públicas (quando implementadas). Configuração com modo, tamanho (2–4), Normal/Match Bonus, Draft/Escolha Livre, cenário, tempo, visibilidade, regras próprias e resumo. Lobby mostra assentos, conexões, equipe, prontidão, configuração e ações do anfitrião. O jogo começa apenas com número válido de jogadores e seleções aceitas pelo servidor. Mudanças críticas após prontidão exigem nova confirmação. Código/link compartilhável, feedback de entrada, sala cheia e erro. Revanche cria partida com novo identificador e estado limpo; preserve preferência de grupo quando apropriado. Jogadores reais podem sair, desistir ou retornar ao lobby. Não inicie partida incompleta com placeholders.

17. IDENTIDADE, RECONEXÃO, ABANDONO

Ofereça sessão persistente segura de convidado caso não haja login TTApps. Recarregar, trocar de aba ou perder conexão não concede recursos nem prazo adicional. Recupere estado público, jogador ativo, tabuleiro, recursos, equipe, cooldown, status, deadline e eventos relevantes. Evite reproduzir animações antigas em prejuízo do tempo restante.

Não substitua desconectados por bots. Proposta [D/H]: tolerância inicial de reconexão de 90 s, configurável e testada, com cronômetro normal e perda de ações por timeout; ao fim da tolerância, abandono/derrota individual. Não pause indefinidamente os demais. Em 2x2, aliado restante continua, com regras de vitória explícitas. Transfira anfitrião no lobby por critério determinístico entre conectados; o anfitrião não tem poder de alterar estado de combate. Se todos saírem, finalize/arquive conforme política. Defina reentrada do eliminado somente como espectador autorizado.

18. REGRAS DE SELEÇÃO CLÁSSICA

[R] Dois monstros por jogador, de elementos iniciais diferentes. Proíba a mesma espécie/família evolutiva entre adversários no clássico, independentemente de skins ou IDs de forma. Não permita selecionar diretamente evoluções. Exemplo válido: Ignix + Bubblin contra Cindrake + Pebblor (ambos podem ter fogo, mas espécies distintas). Exemplo inválido: Ignix nos dois lados.

[REF] Draft clássico: ordem A-B-B-A; quatro elementos distintos globalmente; segundo participante da seleção inicia a batalha, se confirmado na regra vigente. Sorteie prioridade de forma imparcial. Documente regras de timeout e escolha inválida. Escolha Livre: elementos distintos dentro de cada equipe; elementos podem repetir entre adversários; exclusividade de espécie entre os dois jogadores é decisão do proprietário, não afirmação de regra oficial. Em escolhas simultâneas secretas, resolva conflito no servidor com prioridade predefinida, solicite nova seleção sem trocar automaticamente a criatura, revele somente o mínimo necessário e mantenha justiça. Não confunda Draft, Escolha Livre, cenário Arena Clássica, modo clássico de duelo e regras Normal/Match Bonus.

19. SELEÇÃO PARA 3 E 4 JOGADORES

Como há cinco elementos e até oito vagas de monstros, não imponha quatro/oito elementos globalmente distintos em modos expandidos. Preserve dois elementos distintos por jogador. Para FFA e 2x2, padrão inicial [D]: espécies únicas globalmente (catálogo inicial comporta oito), permitir opção de duplicatas em sala personalizada. Draft expandido em ordem snake com política de repetição de elementos explícita, validada antes de iniciar. Não reutilize a exclusividade elemental global do duelo nesses modos. Em 2x2, mostrar aliados/adversários e regras de escolha. Alterações legítimas de elemento após evolução não invalidam retroativamente seleção inicial.

20. VIDA E ORDEM INICIAL

[REF/H] Referência inicial para duelo: 80 PV por jogador; segundo jogador recebe vantagem inicial de 5 PV; confirme se é bônus de vida máxima/inicial e qual o teto de cura no original. Se não confirmado, decisão inicial própria: segundo inicia com 85/85 PV, primeiro 80/80; documente e teste. A vida pertence ao jogador, não a cada monstro; não desconte dano duplicado por atingir ambos os monstros quando o alvo real é a vida compartilhada. Frutas também são do jogador; mana é individual por monstro.

Sorteie ordem no All Pick conforme referência verificada. No Draft, preserve regra de ordem confirmada. Cenário: verificar procedimento de seleção do Plato; proposta: se escolhas iguais, usar cenário; se diferentes, sortear entre escolhas válidas; em modos expandidos, sorteio ponderado por votos ou seleção de anfitrião explicitamente acordada. Não invente bônus de vida progressivo por posição em partidas de 3–4; medir vantagem de ordem e usar compensações específicas só se justificadas.

======================================================================
PARTE IV — MOTOR MATCH-3 E ECONOMIA DE AÇÕES
======================================================================

21. TABULEIRO E ELEMENTOS

Tabuleiro compartilhado 8x8 [D inicial; conferir dimensão do original]. Seis categorias: fogo (vermelho), água (azul), terra/natureza (verde), elétrico (amarelo), psíquico (roxo), frutas (rosa). Uma peça tem ID estável, tipo e modificadores opcionais; a célula é apenas a posição. O estado inicial deve estar sem matches prontos e ter ao menos uma troca válida. Gere por método determinístico com tentativas limitadas e fallback seguro. Se não houver movimentos, embaralhe sem consumir ação, conceder recursos ou favorecer alguém; documente tratamento de marcadores e geração. Verifique distribuição real após rejeição de tabuleiros e embaralhamento, não apenas pesos nominais.

22. MOVIMENTAÇÃO E DETECÇÃO

Troca ortogonal entre vizinhas, por arraste, swipe, dois toques/cliques e teclado. Sem diagonais. A troca normal precisa criar combinação válida. Troca inválida retorna visualmente, não consome ação, não concede recursos, não reinicia tempo, não altera RNG definitivo. Restrições de peças (congeladas, bloqueadas etc.) são avaliadas no servidor antes da alteração. Valide limites, IDs, posição, fase, turno e versão.

Detecte linhas horizontais/verticais de 3 ou mais peças iguais. Suporte T, L, cruz, grupos intersectados e grupos independentes simultâneos. Uma peça compartilhada é removida e creditada uma vez. Não some grupos independentes nem cascatas diferentes para fabricar match maior. Separe comprimento de linhas, união de peças, grupos de interseção e tamanho elegível de bônus. [D provisório] Use a maior linha/coluna válida por grupo intersectado para o nível de bônus, sem duplicar por interseção; documente se o original adota outro critério. Teste 3 a 8 em linha, ambos os eixos, interseções e frutas.

23. GRAVIDADE, CASCATAS E RESOLUÇÃO

Para ação válida: consuma uma ação exatamente uma vez; resolva a troca/efeito, detecte grupos, remova peças únicas, credite recursos, processe gatilhos/habilidades de acordo com ordem determinística documentada, aplique gravidade, gere peças pelo topo e resolva cascatas até estado estável. A ordem exata de fila deve ser definida por invariantes e fixtures: não introduza prioridades acidentais pela ordem de arrays ou renderização. Toda cascata normal pertence ao responsável pela ação original. Não muda jogador ativo antes do fim da fila, nem consome novas ações, reduz cooldown ou reinicia o relógio isoladamente.

Defina fila explícita para habilidades simultâneas: prioridade de eventos, ordem de slots estável (ou outra regra declarada), momento de dano/mitigação, mortes, gatilhos e status. Não continue eventos de uma partida terminada, salvo transações simultâneas explicitamente atômicas (por exemplo efeito de área com empate). Defina tratamento de empate e eliminação no meio de ação em cada modo. Ações inválidas são transações sem alteração. Limites técnicos de profundidade, eventos e cascatas devem ser documentados e registrar incidente, nunca ocultar dano ilegítimo ou corromper estado. Defina recuperação segura, encerramento por erro técnico sem vencedor injusto e fixture reproduzível.

24. DISTRIBUIÇÃO DE MANA E FRUTAS [R CRÍTICO]

Gemas elementais coletadas por combinação normal geram mana apenas aos monstros elegíveis do jogador responsável pela ação. Inicialmente 1 mana por gema do próprio elemento [REF]. Não credite mana a adversário só porque a cor pertence a ele. Frutas são recurso do jogador responsável, não do outro lado. Combinar cores sem afinidade é válido: nega oportunidades, muda tabuleiro, gera combos/cascatas e pode acionar gatilhos declarados. Não invente vantagem elemental universal do tipo Pokémon.

Fixture obrigatória: A tem Ignix (fogo) e Bubblin (água); B tem Coilit (elétrico) e Cindrake (fogo). A combina 3 vermelhas: Ignix +3, Cindrake +0. A combina 3 azuis: Bubblin +3. A combina 3 amarelas: Coilit +0. Verde/roxo sem afinidade: zero mana normal. A combina 3 frutas: A +3, B +0. Cascatas seguem a mesma propriedade. Inverta lados e teste FFA/2x2. Exceções somente por efeito explícito com origem, alvo e razão; não remova exceções legítimas ao implementar regra geral.

Cada alteração de recurso deve registrar ação raiz, evento pai, jogador ativo, fonte (jogador/monstro/habilidade), destinatário, tipo, elemento, quantidade de peças, delta solicitado, delta efetivo, antes/depois, motivo e índice de cascata. Não itere todos os monstros sem filtrar proprietário/beneficiário. Se múltiplas afinidades forem permitidas por configuração especial, defina como o recurso é repartido/duplicado e balanceado. Na configuração padrão, dois elementos iniciais distintos.

25. MANA, ATIVAÇÃO AUTOMÁTICA E EXCESSO

A mana é individual por monstro. Cada habilidade primária tem custo positivo. Ao atingir o limiar, reserve/consuma exatamente o custo e enfileire a ativação uma vez, resolvendo efeitos e rechecando possíveis ativações subsequentes conforme regra explícita. Proposta [D inicial]: preservar mana excedente útil depois do pagamento; se a referência atual demonstrar regra diferente, documente, teste e recalibre. Não misture limite visual de barra com perda silenciosa de excedente. Não permita mana negativa, custo zero, ativação gratuita, duplicação de limiar nem mana que aparece apenas na interface. Fila de múltiplos monstros é determinística. Bloqueio de mana impede ganhos conforme descrição, não confisque recursos existentes sem regra explícita.

Se evolução alterar custo, defina transição e gatilho; [D inicial] preserve mana existente e reavalie limiar ao terminar a evolução, sem bônus gratuito nem reset de cooldown. Balanceie qualquer ativação decorrente dessa transição. Teste boost, excesso, múltiplas habilidades, bloqueio e alteração de custo. Não encerre a ação antes de todos os eventos pendentes.

26. REGRAS NORMAL E MATCH BONUS [REF]

Normal: match 3 -> coleta normal; linha/coluna de 4 ou mais -> +1 jogada, limitada a uma concessão proveniente de matches por turno. Habilidades de monstros que concedem jogadas são categoria separada. Sem cura/dano automático de match 5/6 do Match Bonus.

Match Bonus: 3 = coleta; 4 = +1 ação; 5 = +1 ação e +5 PV; 6+ = +1 ação, +5 PV e 5 de dano ao adversário. Trata-se de bônus por categoria, não soma de todos os patamares. Várias recuperações de ações no mesmo turno são possíveis, respeitando a capacidade. Bônus não depende de a cor corresponder ao próprio monstro. Verifique na documentação atual a redação exata de cada regra e registre divergências. Para 3–4 jogadores, dano de match 6+ atinge alvo adversário válido selecionado (não todos gratuitamente); cura beneficia autor da ação, não toda a equipe. Configuração explícita.

Decisões próprias iniciais para ambiguidades: frutas em matches naturais elegíveis seguem o mesmo bônus por tamanho; cascatas naturais podem gerar bônus; remoção de peças dispersas por habilidade não equivale a match natural; conversão não concede mana por si só; matches desencadeados por manipulação de habilidade usam política declarada por origem (padrão conservador: concedem coleta normal, sem bônus de ação/vida/dano, salvo exceção balanceada). Separe cada origem em regras e testes. Não atribua esse comportamento ao Plato sem confirmação.

27. CAPACIDADE E JOGADAS DISPONÍVEIS

Capacidade inicial de duas ações; disponíveis, capacidade máxima, consumidas, recuperadas, bloqueadas, capacidade temporária e modificadores do próximo turno são campos distintos. Uma troca válida, uma evolução ou um boost consome uma ação. Habilidade automática, passiva, cascata, seleção de alvo, abrir ficha, cancelamento e troca inválida não consomem ação. Uma combinação de quatro, com 2/2, consome 1 e recupera 1 -> 2/2. Se 1/2, consome última -> 0 temporário -> bônus -> 1/2; não troque turno antes da resolução. Capacidade limita ações simultaneamente disponíveis, não o total de ações legítimas executadas no turno. Ganho de capacidade, preenchimento de slot e perda de ação são efeitos distintos.

Armazene contador de concessão normal por turno e origem de bônus. Não conceda ações ocultas acima da capacidade. Registre excedentes recusados. Defina efeitos futuros separadamente. Início do turno aplica modificadores, atualiza status e ações conforme ordem documentada. Se não houver ação após resolver todos os efeitos, finalize turno. Não gere nova janela de tempo ao terminar partida. Preserve as proteções de CC e limites de turnos longos das seções seguintes.

28. EVOLUÇÃO E BOOST [R/REF]

Evolução custa 4 frutas + 1 ação; forma evoluída só é obtida em partida. Boost (interface: Reforçar) disponível apenas para monstro evoluído: 4 frutas + 1 ação -> +4 mana. Permita selecionar o monstro correto e confirmar de forma rápida; não consuma nada antes de validação. Um boost que completa mana ativa primária automaticamente sem consumir segunda ação. Se ainda houver ação após resolução, reinicie janela de 25 s.

Preserve cooldowns, efeitos existentes e identidades de família de habilidade na evolução; não reaplique buffs. Visualize comparação antes/depois. A forma evoluída deve ter aparência própria e diferenças estratégicas reais, não necessariamente só mais dano. Skins são cosméticas. Limite de frutas e política de excedente devem ser verificados; [H/D] configuração inicial testável de armazenamento máximo 8, sem conversão automática de excedente em cura, até evidência/calibração. Compare limites e frequência empiricamente; não altere custo padrão de quatro frutas sem justificar. Nunca conceda frutas, mana ou ações gratuitamente por um erro de transição.

29. OPERAÇÕES DE TABULEIRO E MODIFICADORES

Motor orientado a dados para converter peças ao próprio elemento, ao aliado, a elemento condicional ou frutas; coletar linhas/colunas, regiões 2x2, 3x2, 3x3 ou maiores limitadas, tipo específico, peças marcadas; destruir sem coleta; embaralhar região; aplicar/converter/consumir marcadores, congelar, bloquear, eletrificar, ocultar, envenenar, criar contadores e peças especiais. Não habilite indiscriminadamente coringas, explosivos ou modificadores em arena neutra; surgem de habilidade/cenário explicitamente.

Cada operação define: origem, proprietário, alvo, seleção determinística/aleatória, quantidade, condições, se credita mana/frutas, se dispara passivas e match bonus, se produz cascata e se pode disparar nova ativação. Cada modificador define propriedade, coexistência, duração, limite, propagação, remoção, consumo, gravidade, troca, combinação, conversão, destruição e feedback. Conversão != coleta != destruição != combinação natural. Não contabilize a mesma peça duas vezes. Um marcador pertence à peça/posição conforme regra, não altera necessariamente seu elemento. Defina contramedidas naturais (adversário pode consumir/remover marcadores quando previsto).

30. CENÁRIOS E ANOMALIAS

Arena Clássica neutra sem efeitos ocultos, padrão de referência para balanceamento. Arquitetura comporta vulcão, floresta, submersa, tempestade/elétrica e astral, com arte própria e efeitos distintos. Estude cenários oficiais como referência antes de criar; não copie assets/textos. Cada cenário declara momento, gatilho, alvos, modificadores, duração, exceções, probabilidade e regras de interação. Anomalias opcionais e configuráveis (não aleatórias ocultas na arena neutra). Regras ficam visíveis antes e durante partida. Implemente cenários adicionais depois de estabilizar neutra; não misture configurações experimentais no competitivo. Teste seleção e ausência de efeitos na arena neutra.

======================================================================
PARTE V — MONSTROS, HABILIDADES, STATUS E COOLDOWN
======================================================================

31. IDENTIDADE ELEMENTAL (TENDÊNCIAS, NÃO CLASSES RÍGIDAS)

Fogo: agressividade, pressão, queimadura, coleta de linhas, explosões, ataques condicionais e risco/recompensa.
Água: adaptação, conversão e manipulação de tabuleiro, alternância, sinergia, controle situacional; também pode ter ataques pesados com penalidade.
Terra/natureza: economia, frutas, cura, sustentação, defesa, sacrifício e cargas; sempre oferecer pressão ofensiva real.
Elétrico: velocidade, ações extras, coleta de regiões, ataques rápidos, evasão e cadeias; monitorar reciclagem de recursos.
Psíquico: controle, maldições, drenagem, roubo, confusão, status e condições baseadas em cores; não permitir CC permanente.

Estas são orientações de design inspiradas na diversidade do original, não afirmações de exclusividade oficial. Cada elemento deve comportar mais de um arquétipo. Não crie seis variações numéricas da mesma habilidade. Não invente sistema universal de fraquezas/vantagens elementais. Permita interações específicas com elemento próprio, aliado, adversário, último match, sequência de cores, frutas e ações de qualquer jogador. Toda exceção deve ser declarada, balanceada e inspecionável.

32. CATÁLOGO INICIAL — 30 ESPÉCIES, 60 FORMAS

Preserve a proposta de nomes abaixo como ponto de partida; valide unicidade/identidade e ajuste se necessário, registrando a razão. Os arquétipos são direções, não parâmetros finais. Crie arte original reconhecível de cada forma, não apenas mudar cor de ícone; evite emojis como sprites finais. Todos os monstros iniciais liberados. Todas as evoluções possuem arte, descrição e comportamento efetivamente implementados.

FOGO
F01 Ignix -> Infernox: ataque e queimadura com cooldown pós-efeito.
F02 Magmuru -> Volcanor: pressão e coleta/explosão de regiões, origem de recursos explícita.
F03 Emberpaw -> Pyroclaw: atacante rápido, ataques complementares limitados.
F04 Flarelisk -> Solarlisk: manipulação/conversão de gemas e dano.
F05 Cindrake -> Ashdragon: atacante pesado por cargas, preparação e limites.
F06 Blazebun -> Inferabbit: suporte ofensivo, mana do aliado com recarga.

ÁGUA
A01 Bubblin -> Aquarion: dano moderado, cura situacional com janela de vulnerabilidade.
A02 Krakenit -> Abysskraken: ataque e drenagem de recursos limitada.
A03 Mistfin -> Oceanveil: dano e mitigação adaptativa, duração/consumo definidos.
A04 Droplet -> Tsunamorph: coleta de linhas/colunas e preparação de combos.
A05 Shelloo -> Tidalguard: defesa retaliatória, escudo com consumo.
A06 Frostip -> Glacior: ataque e congelamento de peças, contramedidas de tabuleiro.

TERRA
T01 Mossling -> Elderroot: ataque e regeneração temporária, sem renovação abusiva.
T02 Pebblor -> Titanrock: proteção e ataque pesado condicionado.
T03 Thornip -> Briarhorn: retaliação/reflexão limitada e dano.
T04 Sproutle -> Arborion: geração de frutas com custo e cooldown proporcionais.
T05 Mudmunch -> Terragolem: manipulação de tabuleiro e conversões condicionais.
T06 Fungaloo -> Mycorrex: veneno/dano periódico e marcadores consumíveis.

ELÉTRICO
E01 Sparkyx -> Thunderix: ataques em cadeia limitados.
E02 Voltik -> Stormagon: economia de ações; ganhos restritos e sem autossustentação.
E03 Zappit -> Boltrabbit: coleta de regiões e pressão rápida.
E04 Electroo -> Ampstrike: bônus ofensivo por combos, com recarga independente.
E05 Nimbus -> Tempestral: ataques aleatórios controlados, RNG verificável.
E06 Coilit -> Teslorex: cargas e contra-ataques limitados.

PSÍQUICO
P01 Mindle -> Cerebron: roubo/drenagem de mana com dano e recarga.
P02 Phantix -> Spectragon: maldição e pressão condicional.
P03 Dreamlet -> Hypnox: controle temporário de ações, sujeito a proteção coletiva.
P04 Orbiton -> Cosmoracle: rearranjo/manipulação de tabuleiro e adaptação.
P05 Illusip -> Miragion: ilusões/confusão situacional e dano.
P06 Voidling -> Astravoid: absorção/conversão de recursos com limites.

Não implemente descrições sem código correspondente. Para cada uma das 60 formas, defina pelo menos habilidade primária funcional, custo e dano, estratégia particular, secundária/passiva se relevante, evolução, condições, contramedidas e testes. Não force todas a terem todos os tipos de habilidade; qualidade e diversidade são mais importantes que quantidade de efeitos. Inclua arquétipos rápido/pesado, curandeiro ofensivo, defensor retaliatório, controlador, manipulador, combador, suporte, acumulador, especialista em frutas/mana, inibidor, adaptativo, marcador, finalizador e risco. Evite que uma dupla obrigatória seja a única resposta a defensivos.

33. SCHEMA DE CONTEÚDO E FONTE ÚNICA DE VERDADE

Definições versionadas: speciesId, familyId, formId, element, name, artAsset, tags/roles, evolutionId, manaCost, abilities, parameters, targeting, trigger, conditions, effect primitives, durations, cooldown, charges, stacking, probabilities, descriptions/templates, animations/audio IDs e balance metadata. Valide schemas no build e servidor; rejeite IDs duplicados, referências ausentes, custos <=0, probabilidades fora de 0..1, durações/recargas inválidas, efeitos desconhecidos e parâmetros incompatíveis. Evite código de batalha com switch gigante por nome de monstro. Primitivas e extensões especializadas tipadas quando necessárias, com testes. Não permita scripts arbitrários vindos de usuários.

Gere fichas, Monstropédia, comparação, tooltip, fórmulas, UI de batalha e tutorial diretamente dos mesmos parâmetros usados pelo motor. Descrição não pode anunciar 15 se motor causa 30. Diferencie valores garantidos, potenciais e esperados; declare condições. Não invente notas de força ou win rate; se usar heurísticas, rotule-as. Catálogo futuro deve ser acrescentado sem tocar no núcleo, salvo nova primitiva devidamente projetada.

34. PRIMÁRIA, SECUNDÁRIA, PASSIVA E EXCEÇÕES [R]

Primária: ativação automática por mana, custo positivo, componente ofensivo. Regra de design: toda primária convencional causa dano direto positivo, ainda que mínimo. Não deixe suportes convencionais com ataque zero e sustentação sem custo. Exceções raras inspiradas no original (alternância obrigatória de forma curativa/ofensiva, preparação por cargas/munição, retaliação ou dano condicionado) só com progressão ofensiva garantida sob condições definidas, prazo/limite e teste de que não existe ciclo exclusivamente defensivo indefinido. Registre-as. O usuário quer a profundidade de secundárias/passivas, não uma cópia literal de toda criatura do Plato.

Secundária: efeito estratégico associado à primária ou gatilho próprio, com disponibilidade independente; cura, regeneração, escudo, CC, manipulação, recursos etc. Passiva: reação independente a eventos. Mecânicas especiais: marcadores, formas, cargas e reações. Qualquer vantagem recorrente não primária tem cooldown positivo e proporcional. Não esconda buff, controle, cura ou geração de recursos dentro da primária para ignorar recarga. Se primária for ativada enquanto secundária/passiva estiver bloqueada, aplique o ataque normalmente, sem reaplicar efeito complementar. Característica estática como afinidade não requer ativação, mas integra orçamento de poder se vantajosa. Contadores de preparação podem ser atualizados conforme regra explícita, sem acumular recompensas/ativações represadas durante bloqueio.

35. SISTEMA DE STATUS

Cada instância: statusId, activationId, abilityFamilyId, origem, proprietário, alvo (jogador/monstro/time/peça/tabuleiro), categoria, intensidade, cargas/limite, duração/unidade, gatilhos de aplicação/tick/consumo/expiração, prioridade, stackingPolicy, refreshPolicy, purificável/imunidade e ícone. Unidades distintas: ações manuais, combinações, turnos próprios, turnos do alvo, rodadas, ataques recebidos, cargas. Nunca use contador genérico para todos. Defina se tick ocorre início/fim e se aplicação conta como primeira ocorrência. Exemplo: queimadura de 5 PV por ação durante dois turnos do alvo depende de ações reais, não significa automaticamente 10 PV.

Primitivas: dano instantâneo/periódico, cura, regeneração, escudo por PV/carga, bloqueio de ataque, mitigação fixa/percentual, reflexão, evasão, imunidade, purificação, veneno, queimadura, maldição, amplificação, silenciamento, bloqueio de mana, alteração de custo, drenagem, perda/ganho de ações/capacidade, congelamento, confusão, marcador e forma. Defina ordem exata de modificadores, mitigação, escudo, vida, retaliação e morte. Não aplique dano à vida compartilhada duas vezes. Reflexão não deve refletir indefinidamente; cadeia com origem e elegibilidade explícitas. Cura limitada à vida máxima. Escudo não é cura; registre concessão, consumo, desperdício e expiração. Status semelhantes têm política de não acumular, maior valor, substituir sob condição ou limite explícito; nunca renove mesma instância indefinidamente.

36. REGRA UNIVERSAL DE COOLDOWN PÓS-EFEITO [R CRÍTICO]

Toda habilidade secundária, passiva, reação ou mecânica especial com benefício recorrente tem recarga independente. Primária convencional continua recarregando por mana; não necessita cooldown extra. Esta regra própria da TTApps prevalece sobre todas as orientações anteriores: a recarga NUNCA corre junto à duração de um efeito persistente. Uma habilidade fica indisponível enquanto seu efeito estiver pendente, ativo ou em resolução. SOMENTE depois de todos os efeitos persistentes daquela ativação encerrarem é que começa o cooldown integral.

Máquina de estados: READY (disponível) -> RESOLVING (bloqueio atômico antes de emitir efeitos) -> ACTIVE/PENDING (efeitos persistentes ou futuros) -> COOLDOWN -> READY. Para efeito instantâneo, RESOLVING -> COOLDOWN após terminar a cadeia pertinente. Gatilho satisfeito não é autorização sem READY, condições, custos, restrições coletivas e alvos válidos. Durante ACTIVE/PENDING/COOLDOWN, rejeite nova ativação, renovação, substituição, restauração indevida de cargas, duplicação e acúmulo de gatilhos pendentes. Ticks/consumos da instância original continuam normais. A conclusão do cooldown não ativa automaticamente: novo gatilho elegível é necessário.

Exemplo obrigatório: regeneração aplicada no início do turno próprio 1 dura turnos 1 e 2, termina ao fim do 2. Cooldown de 3 turnos completos: turnos 3, 4 e 5 integralmente indisponíveis; só no turno 6 volta READY. Se durar 3 e recarregar 3, não fica permanentemente ativa. Efeito instantâneo durante turno próprio 1 com cooldown 1: termina a ação, turno 2 completo em recarga, disponível após fim do 2 (a partir do turno 3 ou evento fora do turno posterior a esse limite). Não conte a fração restante do turno de encerramento como turno completo. Se efeito terminar durante turno de outro participante, o próximo turno completo do proprietário pode contar. Padronize com índices de início/fim de turno próprios e phase; não improvise off-by-one. Em reações a eventos fora do turno, aplique a mesma definição de disponibilidade após o último turno completo. Documente casos de borda e teste.

37. ENCERRAMENTO DE EFEITO E VÍNCULOS

Cada ativação possui ID, lista de activeEffectIds/pendingEffectIds e estado, associado à habilidade/família. Cooldown começa uma vez quando não há efeito vinculado ativo ou pendente e a resolução terminou. Se houver múltiplos alvos/efeitos, aguarde o último encerramento. CC destinado ao próximo turno do alvo mantém habilidade bloqueada até a penalidade ser aplicada e integralmente consumida/expirada conforme definição. Uma redução de ações que afeta o turno inteiro deve manter vínculo até fim daquele turno, não apenas até o anúncio. Escudo termina quando consumido/expira; purificação, destruição, remoção, eliminação de alvo e cancelamento legítimo iniciam a recarga integral quando último vínculo termina. Nunca devolva disponibilidade instantânea. Limite duração de pendências/marcadores para não travar estado indefinidamente.

Defina quem pode purificar, como remover e política contra cancelamento voluntário abusivo. Uma transição de forma/evolução não pode eliminar vínculo para liberar habilidade. Preservar efeitos válidos já aplicados; não os duplicar. Trate encerramento de partida sem criar novas ativações. Persista e reconcilie IDs em reconexão. Eventos de término idempotentes. Bloqueie reativação dentro da mesma cadeia, inclusive eventos recursivos entre aliados. Uma habilidade não primária ativa no máximo uma vez por cadeia e, por padrão, por turno; limites positivos independentes para qualquer exceção não recorrente explicitamente justificada.

38. CONTAGEM DE COOLDOWN E EVOLUÇÃO

Recarga medida em turnos próprios COMPLETOS do proprietário, não combos, gemas, ações, cascatas, jogadas extras, habilidades primárias, boosts, evolução, turnos de aliados/adversários, tempo real ou troca de fase. O número de jogadores (2–4) não acelera contagem. Estado equivalente a cooldownTurns, remainingCooldown, startedAtOwnerTurn/phase, lastCountedCompletedOwnerTurn, nextEligibleBoundary, lifecycleState, activationId, familyId, sharedCooldownGroup, triggerScope e maxActivations. Use uma autoridade central, não lógica dispersa nas criaturas. Evolução mantém indisponibilidade, duração e recarga da família equivalente; nunca encurta retroativamente. Nova habilidade realmente distinta pode ter disponibilidade própria explicitamente balanceada, sem substituir efeito equivalente bloqueado. Boost não reduz cooldown. Primária continua ofensiva durante bloqueio da secundária.

39. RECARGAS E UPTIME — HIPÓTESES DE CALIBRAÇÃO [H]

Valores iniciais em turnos próprios completos APÓS o efeito: pequeno bônus ofensivo 1; manipulação moderada 1–2; geração de mana/frutas e cura instantânea 2; regeneração/escudo/drenagem/jogada extra por habilidade 2–3; bloqueio de mana 3; redução de ações 3–4; imunidade 3–4; controle severo 3–5+. Não atribua a tabela cegamente. Intensidade, duração, gatilho, frequência, custo, condições, sinergias e economia compõem o orçamento. Todos os efeitos recorrentes respeitam cooldown >0; se hipótese de uptime exigir recarga maior, recalibre intensidade/duração/recarga, sem suprimir regra fundamental.

Uptime máximo teórico = D/(D+C) para duração D e cooldown C na mesma unidade e ciclos alinhados. C mínimo = ceil(D*(1/U-1)). Exemplo D=2, C=3 -> 40%; D=2, C=6 -> 25%. Para efeitos instantâneos use frequência por turno/ação, não uptime. Durações por cargas, ações do adversário e turnos de outros participantes exigem conversão/simulação, não divisão de unidades incompatíveis. Meça uptime real individual e coletivo, duração efetiva, intervalos, chance de gatilho e desperdícios. Hipóteses iniciais: pequenos buffs 40–60%; buffs fortes/regeneração/escudos fortes 20–40% (regeneração/escudos preferencialmente 25–40%); bloqueio de mana 15–30%; redução de ações 15–25%; imunidade 10–25%; CC severo 10–20%. Não afirme que são regras do Plato. Não use uptime como garantia de balanceamento.

40. CC COLETIVO E CONTRAJOGABILIDADE [R]

No clássico, efeitos adversários convencionais não podem remover cumulativamente mais de UMA das duas ações básicas no mesmo turno do alvo. Ao sofrer redução em um turno, o jogador fica protegido contra nova redução de ações no turno próprio imediatamente seguinte. A proteção pertence ao alvo, atravessa fontes, monstros, times e evoluções. Reserve limites para CC pendente no turno a que se destina, evitando duas aplicações antes do início. Não confunda perda por CC com ação voluntária ou timeout. Garanta pelo menos uma ação básica disponível após o controle convencional; não prometa que ela será usada se o jogador deixar prazo expirar. Use as mesmas proteções contra múltiplos atacantes em FFA/2x2. Exceções severas não entram nos modos padrão; variantes próprias exigem consentimento explícito e validação.

Bloqueio de mana/silenciamento e controle de tabuleiro também têm duração limitada e janela real de reação; defina proteções coletivas para efeitos equivalentes, evitando alternância de dois monstros. Implemente grupos compartilhados por equipe/fonte/alvo/categoria quando necessário (regeneração forte, imunidade, escudo, controle, geração extraordinária de ações). Não imponha recarga compartilhada global a todo efeito: sinergias legítimas continuam interessantes. Valide composição que alterna fontes, proteção cruzada e multijogador. Ao bloquear um efeito, registre razão; se a tentativa não produziu efeito persistente, política inicial de recarga por resolução para habilidade que de fato foi acionada, mas não gaste recursos por gatilho que nunca foi aceito. Documente sem permitir tentativas infinitas.

41. EVENTOS, HISTÓRICO E INVARIANTES

Eventos tipados: TURN_STARTED, ACTION_VALIDATED, ACTION_SPENT, MATCH_FOUND, TILES_REMOVED, RESOURCE_CHANGED, PRIMARY_QUEUED, ABILITY_TRIGGERED, EFFECT_APPLIED/TICK/ENDED, DAMAGE, HEAL, SHIELD, GRAVITY, CASCADE, EXTRA_ACTION, CAPACITY_CHANGED, CONTROL_BLOCKED, COOLDOWN_STARTED/TICK/READY, ACTION_RESOLVED, WINDOW_OPENED, TIMEOUT, TURN_ENDED, PLAYER_ELIMINATED, MATCH_ENDED. Nomes adaptáveis. Cada evento deriva de estado real, IDs causais e ordem estável. Invariantes: PV entre 0 e máximo, recursos válidos, ações <= capacidade, status/cooldown consistentes, nenhuma habilidade bloqueada reativa, nenhuma ação do jogador errado, nenhum evento duplicado, nenhum resultado diferente entre replay e servidor. Registro de depuração detalhado e projeção resumida para UX.

======================================================================
PARTE VI — CRONÔMETRO, TURNOS E ANTISTALLING
======================================================================

42. CRONÔMETRO INDIVIDUAL POR AÇÃO [R]

Clássico/multiplayer padrão: 25 segundos de decisão para CADA ação manual disponível, não 25 s para o turno inteiro. Confirme a referência atual do Plato (notas de atualização mencionam tempo por jogada); a política própria da TTApps é iniciar novo prazo completo após ação válida resolvida, se o jogador ainda puder agir. Troca, evolução, boost: consomem uma ação e, após resolução completa, geram uma nova janela se houver ações. Última ação com match de 4 que devolve jogada: mantenha jogador e novo prazo. Cascata, habilidade automática, passiva e ganho de recurso não reiniciam isoladamente o relógio. Seleção de gema/alvo, abrir ficha/menu, troca inválida, cancelamento, alteração de animação, aba, reload, reconexão e mensagens repetidas não reiniciam nem pausam prazo.

Estados: awaiting_turn, awaiting_action, received/validating, resolving, presenting/transitioning, expired, finished. O servidor mantém actionWindowId, turnId, owner, openedAt, deadlineAt, durationMs e stateVersion. Tempo real não entra nos cálculos puros de combate; eventos de prazo são entradas explícitas. Ações válidas recebidas dentro do prazo não são canceladas só porque sua resolução terminou depois. Defina relógio de recebimento autoritativo e regra no limite exato (exemplo: receivedAt < deadlineAt). Serialização e idempotência para corrida entre ação e timeout. Ação inválida não concede pausa ou extensão, mesmo que passe pela validação. Se latência/reconexão prejudicar apresentação, ressincronize sem criar prazo fictício. Não confie no relógio do cliente.

43. JANELA DE APRESENTAÇÃO E SINCRONIZAÇÃO

Separe resolução do motor, apresentação obrigatória e tempo de decisão. O servidor define instante de abertura da próxima janela e orçamento limitado de apresentação compatível com a cadeia. Todos os clientes recebem o mesmo prazo; o início da próxima janela não depende de confirmação individual de término de animação, evitando abuso. Clientes devem acelerar/pular animações decorativas atrasadas para recuperar controle sem consumir indevidamente tempo. O servidor não aceita ação antes da abertura. UI indica "Resolvendo jogada...", "Cascata..." ou "Ativando habilidade..." e bloqueia entradas inválidas; não mostra timer parado como erro. Use sincronização estimada de offset/latência e relógio monotônico local para interpolação visual, mas prazo é do servidor. Após retorno de aba ou reload, recalcule pelo prazo recebido; não reinicie do valor exibido anterior. Teste dois navegadores com velocidades de animação e relógios diferentes.

44. TIMEOUT E INATIVIDADE

[D] Política inicial, pois o comportamento exato do original precisa ser confirmado: timeout consome uma ação disponível, sem recompensa; se ainda houver ação, abre nova janela de 25 s; se não, termina turno. Exiba "TEMPO ESGOTADO", registre evento e atualize joias. Não jogue automaticamente pelo usuário. Após inatividade continuada, aplique regra explícita de abandono (ver reconexão); tolerância não impede demais jogadores de jogar. Configurações de sala podem escolher encerrar turno no timeout. Tempo padrão 25 s; opções customizadas 10/15/40/60 s, e sem limite somente em sala privada explicitamente configurada, se houver política de abandono/encerramento adequada. Separar tempo de seleção/draft do tempo de batalha. Evite que sala sem limite deixe sessão abandonada eterna. Nenhuma IA de substituição.

45. ANÁLISE DE STALLING: TRÊS TIPOS DE PROBLEMA

Loop técnico: fila de resolução não termina (recursão, cascatas, status, reflexão). Corrija a causa e use guardas técnicas com diagnóstico, não truncamento silencioso.
Loop econômico: mana -> habilidade -> mana/frutas -> boost -> habilidade; ações que devolvem a própria ação, alternância de habilidades, recursos líquidos não negativos. Corrija custos/gatilhos/recargas/limites e prove com fixtures.
Stalling estratégico: partidas avançam em turnos, mas cura/escudo/CC anulam pressão indefinidamente. Rebalanceie ataque, sustentação, frequência, contramedidas, economia, uptime e composições, antes de impor morte súbita.

Meça dano efetivamente descontado da vida menos cura efetiva por janela de rodadas. Não subtraia escudo novamente se dano efetivo já foi mitigado. Pressão líquida próxima de zero por longos períodos exige investigação, embora estratégias de preparação possam ter baixa pressão inicialmente. Não force todo curandeiro a causar mais dano do que cura isoladamente; a equipe e as contramedidas precisam produzir progresso. Preserve curandeiros, defensores, controladores e suportes competitivos. Distribua respostas naturais: dano periódico, punição de status, ataque condicional contra proteção, purificação de buffs, interferência temporária na cura, cargas ofensivas, negação limitada de recursos e marcadores. Não crie um único monstro obrigatório nem dano universal que ignora escudos.

46. GARANTIA EXPLÍCITA DE ENCERRAMENTO [D/H]

Além do equilíbrio estrutural, implemente política de pressão de arena conhecida antes da partida e visível durante o jogo. Parâmetros experimentais: rodadas completas 1–12 normais; a partir de 13, reduzir efetividade de cura e novos escudos em 10 pontos percentuais por rodada, de forma simétrica, com piso 0% (não permita valores negativos). Até 24 rodadas completas como limite inicial. Compare alternativas de calibração antes de fixar default; não acumule morte súbita, redução de vida e redução de cura indiscriminadamente. Não altere RNG nem conceda bônus ocultos ao perdedor.

Rodada é uma passagem pela ordem dos participantes vivos, com conjunto de participantes e fronteiras explícitas; eliminação não deve impedir fechamento. Se limite final atingido, finalize rodada e compare proporção de vida remanescente em relação à vida máxima inicial de cada participante (teste justiça 80/85). No duelo, maior proporção vence; igualdade empata. No FFA, participantes eliminados têm zero; maior proporção entre sobreviventes vence, empate compartilhado conforme regra. Em 2x2, use média das proporções dos dois membros originais, com eliminados = 0; empate de times = empate. Documente, teste e reavalie se favorece stalling. Vitória normal por eliminação tem prioridade e não espera limite de rodadas.

Um limite de rodadas não resolve turno com ações infinitas. Implemente teto de ações manuais por turno, alto o suficiente para não prejudicar combos normais e calibrado por simulação (hipótese 30). Exiba regra e avise proximidade; ao atingir teto, termine a ação e seus efeitos, então encerre turno, sem consumir artificialmente recursos. Não conte cascatas/habilidades automáticas como ações manuais. Toda ocorrência do teto é métrica de investigação. Guarde limites técnicos adicionais para eventos e cascatas. Morte súbita não serve para mascarar bugs. Partidas privadas podem ajustar políticas dentro de limites seguros.

======================================================================
PARTE VII — BALANCEAMENTO MATEMÁTICO E SIMULAÇÃO
======================================================================

47. METODOLOGIA CENTRAL (MATEMÁTICA, NÃO FEATURES DE OUTROS JOGOS)

Crie módulo independente de balanceamento com relações proporcionais consistentes. Use Transitive Balance, curvas de custo-benefício, orçamento de atributos/poder, normalização e valor esperado. Compare curva linear, potencial e retornos decrescentes, calibrados por dados do benchmark e do próprio motor. Nenhuma fórmula única garante equilíbrio; não transplante mecânicas de RPG/MOBA, atributos de nível ou multiplicadores de outros jogos. O jogo mantém mana, frutas, ações, vida compartilhada e tabuleiro como recursos próprios.

Primeiro verifique correção de motor: dano/recursos duplicados, consumo, status, prioridades, loops, propriedade e descrições. Não compense bug com nerf. Estabeleça baseline inicial reproduzível. Extraia uma tabela de parâmetros vigentes da Monsterpedia (custo, dano, efeitos, penalidades, condições, evolução) com fonte e data de consulta; respeite versões históricas. Não copie textos completos. Use arquétipos comparáveis, não números arbitrários. Se internet indisponível, registre a lacuna e trabalhe com hipóteses identificadas, sem alegar benchmark realizado.

48. ORÇAMENTO DE PODER E CUSTO EFETIVO

Defina unidade normalizada de poder equivalente. Modelo heurístico:
P = D + H + S + M + F + A + C + B + U - R
D=dano efetivo; H=cura efetiva; S=escudo/mitigação útil; M=mana gerada/drenada útil; F=frutas; A=ações/capacidade; C=controle; B=manipulação de tabuleiro; U=outra utilidade; R=penalidades/custos extras. Calibre coeficientes e dependência de estado por simulações e impacto marginal. Evite dupla contagem: se mana gerada já está precificada pelo dano futuro, não conte o mesmo dano futuro novamente como benefício independente. Cura desperdiçada, escudo não utilizado, mana excedente e ação que ultrapassa capacidade não têm valor nominal integral.

Hipótese de partida [H]: orçamento por ativação comum = 3 x custo nominal de mana, 1 PV de dano = 1, cura potencial ~0,8 (ponderar uso efetivo), escudo usado ~0,8–1, mana útil ~2–3, fruta útil ~2–4, ação efetivamente utilizada ~6–12. Estes valores são exemplos de calibração, NÃO fatos oficiais nem pesos finais. Não trate todos os recursos como constantes se seu valor marginal depende do contexto (quarta fruta vs primeira, mana que completa habilidade vs excedente). Compare modelos com dados, normalize por PV inicial, ação, turno e rodada.

Exemplo ilustrativo: custo 6, dano 12, gera 3 mana úteis, +1 ação; orçamento 18, poder estimado 12 + 3*2,5 + 8 = 27,5 (+52,8% sobre hipótese). Investigue ajuste de custo, dano, geração, condição ou cooldown; não aplique todos os nerfs juntos. Eficiência = benefício efetivo/custo efetivo, com unidade e horizonte definidos. Mana devolvida reduz custo líquido e aumenta frequência; evite contar esse ganho duas vezes. Para secundárias/passivas sem mana direta, distribua orçamento total por turno/rodada considerando probabilidade de gatilho, recarga pós-efeito, risco, duração, uptime e sinergia. Toda vantagem precisa ter custo, condição, limitação e contrajogabilidade. Não concentre todos os atributos excelentes numa única criatura pelo mesmo custo.

49. EVOLUÇÃO E MULTIPLICADORES

Índice evolutivo = eficiência/poder esperado evoluído dividido pelo da forma inicial sob condições comparáveis. Exemplo: 12 dano/6 mana = 2, evoluído 24/4 = 6, triplica eficiência (+200%) antes de efeitos extras. Não aprove automaticamente. Hipótese inicial de crescimento comum ~1,25–1,60, não limite rígido; calibre com referências e custos de oportunidade. Se uma evolução aumenta dano, reduz custo, gera mana, frutas e ações simultaneamente, avalie crescimento conjunto e possíveis ciclos.

Normalize dano/cura/escudo por PV máxima/inicial; calcule frequência por ação e rodada. Defina grupos de modificadores e ordem de aplicação: base * (1 + soma dos bônus aditivos) * multiplicadores especiais autorizados, seguido de mitigação/escudos conforme regra. Não converta todo buff em multiplicador independente. 20*1,5*1,5*2 = 90 exemplifica risco de burst; não é fórmula obrigatória. Use limites de cargas, substituição, maior valor e retornos decrescentes somente quando necessários e documentados. Não aplique teto secreto de dano nem imunidade invisível para impedir vitória legítima.

50. BURST, TEMPO PARA ELIMINAR E REAÇÃO

Meça dano bruto e efetivo por habilidade, ação raiz/cadeia, turno, rodada, mana e recurso; P50/P90/P95/P99 e máximo observado. Hipóteses de triagem para 80 PV: primária comum inicial 8–18, evoluída 12–25, ataques pesados 25–40 com custo, preparação, condição ou penalidade. Suportes podem ter dano menor positivo, considerando utilidade. Não force estas faixas como regra rígida. Morte de vida cheia nas duas primeiras rodadas deve ser excepcionalmente rara, preferencialmente inexistente; investigue cadeias >40 PV nas rodadas iniciais e oportunidades reais de resposta. Não proíba combos letais legitimamente preparados após investimento suficiente.

Meça rodada até primeira ativação, evolução, 25%/50% de perda de vida, derrota, ações antes de ataque letal e frequência de morte sem reação. Mediana experimental de duelo 5–9 rodadas, P95 preferencialmente <15, partidas >20 raras. Balanceie ambos os extremos: não retorne ao burst ao corrigir stalling, nem reduza dano sem recalibrar cura/escudo. Não aumente vida global para esconder desequilíbrio; qualquer alteração deve ter evidência.

51. ECONOMIA DE FRUTAS E SNOWBALL

Verifique pesos naturais das seis categorias. A documentação pública pode não informar frequência exata; não declare como oficial. Compare hipóteses de spawn de frutas 8%, 10%, 12%, 14%, 16,67%, distribuindo restante entre cinco elementos conforme regras. Teste inicial, reposição, prevenção de matches prontos, embaralhamento e vieses de geração. Compare frutos por ação/rodada, distribuição, frequência de matches, cascatas, geração de habilidades/passivas, roubo, conversão, desperdício, consumo e cap. Compare diferentes caps e pesos sem mudar simultaneamente tudo.

Métricas: frequência de evolução na primeira/segunda rodada, mediana da primeira/segunda evolução, boosts, relação entre evolução inicial e vitória, desempenho de especialistas em frutas, possibilidade de recuperação. Não proíba evolução inicial automaticamente: pode ser legítima por estratégia/sorte/especialização; o problema é vantagem irreversível ou ocorrência inevitável. Preserve preferencialmente 4 frutas + 1 ação para evolução/boost. Investigue causalidade com estados pareados/contrafactuais, não confunda correlação com força prévia da equipe ou sorte. Examine ciclo boost -> primária -> 4 frutas + ação -> boost. Remova autossustentação sem costo líquido, sem apagar arquétipo.

52. ECONOMIA DE MANA, AÇÕES E CONTROLE

Calcule custo nominal/líquido, mana natural, adicional, aliado, boost, devolução, frequência de ativação, desperdício e custo de oportunidade. Ação extra tem valor indireto (mana/frutas/dano/novas ações), mas não contabilize benefício duas vezes. Distinguir capacidade ampliada e preenchimento. CC que retira ação impede também coleta, evolução, dano, cura etc.; valorize pelo efeito real, não somente dano declarado. Meça turnos sob CC, mana bloqueada, imunidade, escudo, cura e uptime coletivo. Defina grafo de dependência de recursos e habilidades; investigue componentes fortemente conectados e ciclos de custo líquido nulo/positivo. Taxa de reprodução próxima ou >=1 exige investigação, média <1 não garante ausência de ciclos extremos. Teste estados adversariais construídos. Avalie separadamente lucro de Normal e Match Bonus; preserve bônus legítimos.

53. SIMULADOR HEADLESS E AGENTES EXCLUSIVOS DE QA

Use exatamente o motor e catálogo usados pelo servidor. Não crie motor simplificado que diverge da batalha. Clientes/agentes programáticos exclusivamente para desenvolvimento, nunca adversários no jogo público. Estratégias: aleatória válida, ataque, defesa, stalling deliberado, mana, frutas/evolução precoce, combos, CC, negação de recursos e busca tática equilibrada. Informação disponível deve ser a mesma de um humano; se explorar cenários futuros, use RNG hipotético separado, não a sequência autoritativa. Use sementes reproduzíveis, pares invertidos de lados/ordem, estratégias variadas, arena neutra e regras versionadas.

Fases de teste, se recursos permitirem: 1.000 smoke, 10.000 triagem, 50.000+ calibração, conjunto independente de sementes e equipes para validação. Execute o que for viável; nunca invente contagens/resultados. Relate duração computacional, cobertura, limitações e comandos. Não deixe o usuário obrigado a testar manualmente para detectar bugs básicos. Não confunda simulação com teste real de rede/browser; execute ambos.

54. COBERTURA DE EQUIPES E MODOS

30 espécies igualmente distribuídas em 5 elementos (6 por elemento) -> C(5,2)*6*6=360 duplas iniciais válidas sem considerar ordem dos slots. Confrontos clássicos devem respeitar exclusividade de família entre adversários; mirrors de teste podem ser fixtures internas para simetria, nunca seleção pública inválida. Recalcule combinações se catálogo mudar. Crie matriz de sinergias/confrontos, dano, cura, controle, recursos, evolução, duração. Teste cura+escudo, cura+frutas, mana+ações, CC+CC, reflexão+escudo, conversão+coleta, marcadores+cargas, ataques condicionados a status. Use amostragem estratificada para confrontos demais, priorize extremos; relate cobertura real. Teste 1x1, FFA3, FFA4, 2x2 separadamente. Em multiplayer, não dê dano/curas/controle integral a todos os participantes pelo custo de um alvo. Defina orçamento por alvo, área, suporte, ordem de turnos, foco e alianças; efeitos de foco/anti-focus somente variantes explícitas, sem manipulação oculta.

55. MÉTRICAS E OTIMIZAÇÃO

Relatório estruturado (JSON/CSV + Markdown): taxa de vitória por espécie/dupla/arquétipo/modo, amostra e intervalos (Wilson ou reamostragem pareada adequada), média/mediana/desvio/percentis, dano por ação/rodada/mana, cura/escudo úteis, ações extras/bloqueadas, uptime, evolução, boost, recursos, duração, vantagens de ordem, morte precoce, empate, teto de ações, antistalling e incidentes de loop. Para referência inicial de duelo contra campo representativo: 45–55% alvo, >55/<45 investigar, >60/<40 prioridade, considerando incerteza. Não force todos confrontos a 50%, não use essas faixas binárias para FFA (baseline depende de 3 ou 4), não declare domínio com amostra pequena. Analise times e posição separadamente. Diversidade de estratégias e qualidade da partida importam tanto quanto win rate.

Ajuste parâmetros por busca em grade/aleatória/local e análise de sensibilidade; otimização mais complexa somente se justificar. Função objetivo penaliza burst, stalling, CC permanente, loops, snowball irreversível, extremos de taxa de vitória, vantagem de ordem e perda de diversidade. Não otimize exclusivamente vitória média. Faça mudanças isoladas quando possível, compare baseline e candidatos com sementes pareadas, reserve holdout independente. Registre coeficientes, hipóteses e resultados. Aplique configurações versionadas no catálogo, não correções ad hoc no motor. Forneça comando para avaliar nova espécie e evolução antes de publicar (desvio de curva, índice evolutivo, risco de burst, uptime e recursos). Painel de administração de balanceamento é opcional após scripts e relatórios funcionarem; sem dados fictícios.

======================================================================
PARTE VIII — UX, IDENTIDADE VISUAL E ANIMAÇÕES
======================================================================

56. DIREÇÃO DE ARTE E GEMAS

Visual original cartoon premium, dark/vibrante com contraste, clareza e consistência. Arte própria de monstros, evoluções, cenários, ícones, gemas e efeitos. Evite seis quadrados arredondados apenas com símbolos. A célula permanece quadrada, a SILHUETA EXTERNA da gema deve ser diferente. Proposta de identidade:
- Fogo: hexágono vermelho facetado, chama.
- Água: gota azul, símbolo de gota/ondas.
- Terra: quadrado verde facetado, folha.
- Elétrico: octógono amarelo/dourado, raio.
- Psíquico: losango roxo, olho/espiral.
- Frutas: cacho rosa com folhas verdes.

Use SVG/sprites originais, facetas/contornos, brilho moderado, alto contraste, símbolos grandes, escala consistente e fundo discreto. Teste reconhecimento por silhueta e escala de cinza, não só cor. Use mesmos ícones nos menus, mana, fichas e batalha. Evite emojis como arte definitiva e placeholders apresentados como final. Diferencie status de peças por sobreposição clara sem esconder elemento. Se não houver meios para arte final profissional no ambiente, produza assets próprios funcionais, registre limitações e não use assets proprietários sem licença.

57. LAYOUT DE BATALHA OBRIGATÓRIO [R]

No 1x1, equipes lado a lado ACIMA do tabuleiro. Jogador local sempre à esquerda, adversário à direita, independentemente de turno. Barra de vida grande acima de cada equipe; dois monstros visíveis abaixo da vida, mana individual, frutas, ícones de habilidades/status e ações contextuais. Indicador de turno, joias de ações e barra de tempo logo acima do tabuleiro. Tabuleiro abaixo de AMBAS as equipes; nunca uma equipe em cima e outra embaixo. Monstros legíveis e arte reconhecível. Evite grandes margens vazias, nomes truncados sem acesso à descrição e histórico ocupando espaço exagerado.

Esboço:
+------------------------------------------------------+
| Arena / Normal ou Match Bonus / Rodada / Config.     |
+--------------------------+---------------------------+
| VOCÊ    PV 72/80         | ADVERSÁRIO    PV 48/85    |
| [barra de vida]          | [barra de vida]           |
| Monstro A | Monstro B    | Monstro C | Monstro D     |
| Mana / habilidades       | Mana / habilidades       |
| Frutas / ações / status  | Frutas / status          |
+--------------------------+---------------------------+
| SEU TURNO   [joia][joia]  2/2                 00:25   |
| [=================== barra regressiva ============] |
+------------------------------------------------------+
|                    TABULEIRO 8x8                     |
+------------------------------------------------------+

No FFA3/FFA4, local à esquerda e cartões compactos dos 2/3 rivais à direita/acima, com PV, turno, alvo, status e inspeção de equipe. No 2x2, agrupamento de aliados à esquerda/adversários à direita, local destacado, demais compactos, expanda/inspecione sem perder núcleo. Indique jogador ativo, alvo selecionado e aliado/inimigo. Todos os PV essenciais visíveis, mesmo se monstros não estiverem sempre expandidos. Não reduza tabuleiro a tamanho impraticável; use painel lateral no desktop e drawers/painéis compactos no mobile.

58. PAINEL DE AÇÕES E URGÊNCIA [R]

Acima do tabuleiro, mostre joias/slots de ações disponíveis e capacidade, com quantidade numérica. Estados: preenchida (disponível), vazia (consumida), brilho breve (recuperada), bloqueada (CC), temporária (capacidade extra), em resolução (ação consumida, efeitos pendentes). Anime consumo e ganho, +1 JOGADA, capacidade extra, bloqueio e origem. Distinga slots temporários, limites futuros e modificadores do próximo turno. Não mostre ação fictícia. Indique quando bônus de match do Normal já foi utilizado; no Match Bonus, possibilidade de novas recuperações. Exiba disponibilidade da troca, evolução/boost com custos e motivo de indisponibilidade: frutas insuficientes, forma incorreta, zero ações, turno adversário, efeito bloqueador, resolução, prazo. Não use barra de botões enorme; ações contextuais junto aos monstros. Não confunda escolher alvo com ação consumida.

Cronômetro em texto grande MM:SS e barra horizontal regressiva visível pela visão periférica, não apenas texto pequeno estático. 25–11 s verde/azul-esverdeado; 10–6 âmbar e alerta discreto; 5–1 vermelho, destaque, pulsação suave de borda opcional, som/vibração opcional; 0 vazio, tempo esgotado e política aplicada. Ajuste proporcional para tempos customizados. Nunca cubra tabuleiro nos últimos segundos. Não use flash agressivo ou dependa só de cor. Mostre turno do adversário com identidade distinta, sem alertas sonoros locais de urgência. Barra e joias vêm do estado autoritativo, com interpolação visual e correção de sincronização. Durante resolução, explique estado. Quando nova ação abrir, anime reset de prazo.

59. UI DE HABILIDADES, STATUS E ALVOS

Mostre junto a cada monstro mana atual/custo, primária, secundárias/passivas relevantes, cooldown e status. READY: ícone iluminado; ACTIVE/PENDING: ícone destacado e duração restante/efeito pendente, texto "Recarga após o efeito: X turnos"; COOLDOWN: ícone escurecido e contador de turnos completos restantes; feedback quando volta a READY. Distinga status aplicado ao jogador vs monstro vs peça. Permita consultar aliados/adversários e seus cooldowns públicos. Tooltip/ficha indica origem, gatilho, intensidade, duração/unidade, cargas, remoção, cooldown pós-efeito, próximo limite elegível, stacking e proteções. Não confunda duração com recarga. Não exiba passiva inexistente. CC futuro aparece como previsão identificada, não ação já perdida. Alvos válidos claramente indicados (FFA/2x2); inimigos/aliados/eliminados diferenciados.

60. SELEÇÃO DE MONSTROS E MONSTROPÉDIA

Fluxo rápido: dois espaços de equipe, seleção/substituição, catálogo por elemento, pesquisa/filtros por função, favoritos locais, comparação, escolha aleatória válida quando desejada, restrições do modo e conflitos explicados. Todos desbloqueados. Mostre arte, elemento, nome, mana, função, resumo de primária/efeito, indicador de evolução. Um toque seleciona; botão visível de info abre detalhes; toque prolongado/duplo toque podem ser atalhos opcionais, não único acesso. Evite conflito de gestos que seleciona involuntariamente. Monstropédia completa com comparação forma base/evoluída, demonstração visual ou descrição de mecânicas, não modo solo.

Três níveis de informação: (1) resumo simples e claro; (2) detalhes: primária, secundária/passiva, gatilhos, condições, duração, cooldown, cargas, alvo, probabilidades, interações, contramedidas e sinergias; (3) cálculos: dano imediato/periódico, cura, escudo, valores máximos/potenciais, valor esperado quando probabilidade definida, mana, eficiência por mana/ação, uptime, limites, multiplicadores, custo de evolução, hipóteses e diferenças. Exemplo ilustrativo 12 + 3*2 = 18 PV potenciais e 18/6=3 PV/mana sob duração integral sem mitigação; não prometa resultado. Fichas usam fonte única do motor. Não invente barras de força com dados inexistentes. Descrições simples não ocultam condições importantes. Sinergia baseada em regras reais, não recomendação aleatória.

61. ANIMAÇÕES DE TABULEIRO

Objetivo fluidez e compreensão, 60 FPS como meta a medir, não promessa. IDs persistentes de gemas, renderização por posição/transform, não desmontar board inteiro a cada atualização. Toque/arraste responsivo, swipe com limiar, seleção destacada, retorno suave de inválidas; evitar scroll acidental, texto selecionado, clique duplo e ações duplicadas. Animações: troca 100–150 ms, destaque 80–120, remoção 100–160, gravidade 100–250 proporcional à distância, novas gemas entram pelo topo, cascatas legíveis. Parâmetros iniciais adaptáveis; respeite orçamento autoritativo de apresentação. Animação não altera motor. Permita velocidade normal/rápida/reduzida e prefers-reduced-motion. Em estado perdido, ressincronize sem reexecutar recompensas.

62. ANIMAÇÕES DE COMBATE E FEEDBACK

Sequência por ação: destaque peças exatas, consume joia, remove, mostra recursos, partículas viajam AO DESTINATÁRIO CORRETO, atualiza mana/frutas, informa bônus, resolve habilidades/cascatas, disponibiliza próxima ação. Cor neutra não manda partículas ao adversário salvo efeito especial legítimo com origem clara. Ataque: destaca monstro, nome da habilidade, origem->alvo, impacto/escudo/imunidade, valor efetivo, barra de vida, efeitos/status. Cura: valor e preenchimento; drenagem/roubo: origem e destino; conversão: mostra peças afetadas e mudança real; marcadores: criação/propagação/consumo/expiração; cargas: ganho/consumo; evolução: transformação visual e atualização de ficha. Cooldown: estado ativo, término e recarga. Sugestões de duração de habilidade 300–650 ms, impacto 200–400, evolução 500–900; adapte por testes e orçamento de tempo. Não use partículas genéricas desconectadas, não interrompa partida com animações longas.

Feedback em pt-BR: COMBINAÇÃO x3/x4/x5/x6+, CASCATA, +1 JOGADA, +5 PV, DANO, MANA COMPLETA, HABILIDADE ATIVADA, PASSIVA ATIVADA, JOGADA BLOQUEADA, EVOLUÇÃO/REFORÇO DISPONÍVEL, TEMPO ESGOTADO, RECARGA CONCLUÍDA. Som opcional distinto para seleção, match, habilidade, dano, cura, evolução, ação extra, turno e urgência; volume e mute. Respeite autoplay restrictions e acessibilidade. Vibração opcional, nunca requisito. Preferências persistentes sem impacto competitivo.

63. HISTÓRICO EXPLICÁVEL E ASSISTÊNCIA

Histórico compacto e expansível por ação/turno, filtro por categoria, cálculo detalhado e exportação segura após partida (não inclua segredos ativos). Mostre origem, alvo, antes/depois, dano solicitado/mitigado/aplicado, mana/frutas, bônus, ação consumida/recuperada, status, duração, cooldown, proteção CC, razão de bloqueio. Exemplo: A match 4 fogo, ações 2->1, Ignix mana 1->5, adversário sem ganho normal, +1 ação ->2, cascata água, habilidade, dano/cura, próxima janela 25 s. Interface derivada de eventos reais. Modo resumido não repete cada gatilho rejeitado; detalhes para depuração.

Assistência opcional: destaque seleção, sugestão de troca válida após inatividade, preview do match imediatamente visível, ganho previsível, ameaça de mana adversária, status prestes a expirar e disponibilidade de evolução/boost. Não revele gemas futuras, sementes, RNG ou escolhas secretas, nem prometa cascatas desconhecidas. Permita desativar dicas em competição. Informações essenciais de ações, prazo e habilidades sempre disponíveis. Tutorial interativo em interface e explicações de regras (sem adversário IA, pode ser guia estático ou tutorial guiado entre humanos). Guia de modos e glossário; use "frutas", não "bagas".

64. RESPONSIVIDADE, ACESSIBILIDADE E PERFORMANCE

Teste 360x640, 375x667, 390x844, 412x915, 768x1024, 1366x768 e 1920x1080, orientação vertical/horizontal, viewport dinâmico, barras móveis, safe areas e PWA se aplicável. Em celular, núcleo da arena (PV, equipes essenciais, ações, tempo, board) visível sem rolagem sempre que viável; detalhes em painéis, nunca esconder cronômetro para ler. No desktop, board proporcional e painéis laterais auxiliares. Layout 4 participantes não vira quatro cartões enormes. Teclado, foco visível, ARIA e rótulos de posição/elemento, cores + símbolos, contraste, targets confortáveis, redução de movimento, mensagens acessíveis sem flood. Não dependa de hover. Teste em touch real ou emulação identificada; não alegue teste em hardware que não ocorreu. Meça FPS/latência/tamanho de bundle quando possível. Carregue catálogo/assets de forma eficiente, evite dependências pesadas e re-render de todo tabuleiro. Sem layout shift durante batalha.

======================================================================
PARTE IX — QUALIDADE, FASES E ENTREGA
======================================================================

65. TESTES UNITÁRIOS E DE PROPRIEDADES

Implemente suites determinísticas cobrindo:
A. Board: geração sem match pronto, sempre movimento válido ou shuffle, swap legal/inválido, RNG inalterado em rejeição, 3/4/5/6/7/8, T/L/cruz, interseção sem duplicação, grupos independentes, cascatas, conversão/coleta/destruição, modificadores, peças marcadas e ausência de efeitos na arena neutra.
B. Recursos: fixture Ignix/Bubblin vs Coilit/Cindrake, cores próprias/neutras/adversárias, frutas, cascatas, efeitos legítimos de exceção, mana excedente, consumo exato, simultaneidade, duplicação, evolução/boost, falta de recurso, cap e reversão de erro.
C. Ações: Normal um bônus, Match Bonus múltiplos, 5/6+ recompensas, limite de capacidade, última ação recuperada, evolução/boost custam uma, passivas/cascatas não custam, alteração de capacidade, CC pendente, expiração, turno encerrado corretamente e teto de ações.
D. Todas as 60 formas: cada habilidade, descrição vs cálculo, evolução, gatilho, condição não satisfeita, alvo, cooldown, efeitos secundários, passiva, interação de board, probabilidades, carga e limites. Snapshot isolado por efeito e cadeia real.
E. Status: ticks nas unidades corretas, cura máxima, escudo consumível, purificação, imunidade, sobreposição, reflexão, dano periódico, controle, drenagem, marcador e morte. Dano aplicado uma vez à vida compartilhada. Sem reativação após término.
F. Cooldown: READY->RESOLVING->ACTIVE/PENDING->COOLDOWN->READY; exemplo 2+3=disponível T6; instantâneo CD1 bloqueia T2 completo; fim no meio do turno; fim fora do turno; múltiplos alvos; efeito pendente; último vínculo; purificação, consumo e eliminação; ticks não reativam; cascatas/combo/ações extras/boost/evolução não diminuem; primária continua; efeito não renovado; sem fila represada; recarga inicia uma vez. 2/3/4 pessoas não aceleram tempo. Alternância de dois monstros, proteção CC, grupos compartilhados, reserva de penalidade futura e janelas vulneráveis reais.
G. Seleção: família duplicada, skin, evolução inicial, elementos próprios, Draft clássico A-B-B-A, All Pick conflito simultâneo, FFA/2x2 válidos, rejeitar quinto participante, modos incompatíveis e ordem inicial.
H. Finalização: vitória por eliminação, múltiplas eliminações, empate, abandono, 2x2, FFA, limite de rodada, redução de cura/escudo, teto de ações e loop técnico controlado.

Testes de propriedade: conservação/atribuição de recursos, limites, sem NaN/negativos, IDs únicos, estado válido após sequência aleatória de ações, determinismo de replay, ações rejeitadas sem mutação, habilidade bloqueada não ativa, efeitos encerrados não continuam, nenhuma cadeia interminável. Fixtures de todos os bugs encontrados. Não aceite ausência de exceção como prova de correção.

66. TESTES DE CRONÔMETRO E CONCORRÊNCIA

Use relógio virtual e testes de integração autoritativa. Casos obrigatórios: turno começa 25; ação válida após 12 s reinicia em 25 se resta ação; 3 s finais e match 4 na última ação; evolução/boost; habilidade automática e cascata sem reinício separado; inválida não reinicia; abrir ficha/configurações/alvo/aba não reinicia; reload e reconexão preservam deadline; ação antes do prazo resolvida depois; ação após prazo rejeitada; igualdade no deadline conforme regra; timeout consome uma e reabre se resta; última expira e troca turno; clock skew; duplicação; mensagens fora de ordem; rate limit; corrida timeout/ação; dois clientes mesmo prazo; apresentação lenta/rápida; estado durante resolução; servidor hiberna sem clientes; alarmes repetidos; reinício de autoridade; partida termina durante resolução; tempo customizado/sem limite; urgência visual em 10 e 5 s; som/vibração desligados. Verifique que alteração de relógio local não cria tempo. Não dependa de testes que esperam 25 s reais para cada caso.

67. TESTES DE MULTIPLAYER REAL E SEGURANÇA

Use navegador/contextos independentes com sessões distintas, conexão ao backend real de teste, e testes de protocolo com clientes automatizados exclusivos de QA. Execute partida completa 1x1, FFA3, FFA4 e 2x2. Teste criar/entrar por código/link, sala cheia, quinto rejeitado, identidade, host, prontidão, escolhas concorrentes, ação fora do turno, alvo inválido, duplicação, consumo de recursos, latência, perda de conexão, reload, retorno, abandono, espectador sem poder de ação, lobby/revanche, persistência após reinício, token inválido/revogado, tentativa de injetar mana/dano/vida, adulteração de prazo, acesso privado e exposição de RNG. Teste times/alvos e eliminação. Teste carga com número explícito de salas/conexões e reporte latência p50/p95, falhas e limites; não invente escala. Não considere duas abas sincronizadas por localStorage/BroadcastChannel prova de multiplayer. Se dispositivos/redes físicas não estiverem disponíveis, indique que testes são contextos separados em ambiente de teste e o que resta para validação externa.

68. TESTES E2E VISUAIS E DE USABILIDADE

Playwright/fixtures em resoluções da seção 64: layout completo, equipes acima, vida acima, board embaixo, seleção, fichas simples/detalhes/cálculos, símbolo/silhueta, movimentos válidos/inválidos, touch/swipe, animação de queda, mana ao destinatário, dano/cura, cooldown ativo vs recarga, joias e CC, cronômetro, evolução/boost, alvo em FFA/2x2, histórico, reconexão e resultados. Capture screenshots em estados críticos (não só menu bonito). Verifique console, requests, overflow, truncamento, scroll, teclado, contraste e reduced motion. Testes de interação validam estado, não apenas existência de botão. Se testes visuais/hardware não puderem ser executados, marque como pendentes e indique comando.

69. ROTEIRO DE IMPLEMENTAÇÃO EM ETAPAS COM GATES

Fase 0 — inspeção, versões, especificação persistente, decisões, scripts, schemas, fixtures e regras de referência. Não iniciar por 30 ilustrações ou menu decorativo.
Fase 1 — slice multiplayer vertical: servidor autoritativo, duas sessões humanas, lobby privado, entrada por código, board determinístico, swap e estado sincronizado, ações, deadline e reconexão básica. Testar rede e persistência antes de expandir.
Fase 2 — motor completo de duelo: mana/frutas, Normal/Match Bonus, dano, cura, fila, status, primária/secundária, cooldown pós-efeito, CC coletivo, evolução/boost, vitória, antistalling e fixtures. Usar pequeno catálogo inicial representativo para provar cada primitiva.
Fase 3 — expandir para FFA3/FFA4/2x2, seleção/draft, alvos, time, abandono e sincronização. Testes completos em 2–4; nenhum modo fora do escopo. Valide limite no servidor.
Fase 4 — catálogo completo 30 espécies/60 formas, conteúdo validado e arte original, primárias e secundárias/passivas diversas, Monstropédia, sinergias e descrições geradas. Não declarar completo com habilidades de placeholder.
Fase 5 — balanceamento: benchmark, curvas, baseline, simulações, calibração de frutas/evoluções/uptime/CC/burst/stalling e holdout independente. Corrija bugs antes de números. Relatório por espécie/dupla/modo.
Fase 6 — refinamento UX: layout, gemas, joias, tempo, animações, fichas, acessibilidade, som, responsividade, histórico, feedback de efeitos; valide com screenshots e e2e. UI funcional básica deve existir nas fases anteriores.
Fase 7 — salas públicas/matchmaking, espectadores, melhorias de perfis, replays, cenários extras e opções personalizadas quando o núcleo estiver verde. Torneios e Battle Royale somente após gates fundamentais; nunca mais de 4 por partida.
Fase 8 — hardening, carga, segurança, CI, integração TTApps, build, preview autorizado e documentação de auditoria. Não publique produção sem autorização.

Em cada gate, rode testes relevantes e registre o que passou/falhou. Se ambiente não suporta algo, explique e entregue incremento verificável sem fingir conclusão. Priorize núcleo funcional sobre adicionar dezenas de menus/recursos periféricos. Não reduza escopo obrigatório silenciosamente. Mantenha roadmap de tarefas explícito. Evite reescrever parte estável sem motivo.

70. DOCUMENTAÇÃO E ARTEFATOS PARA AUDITORIA INDEPENDENTE

Organize em docs/ sem multiplicar arquivos vazios. Pode agrupar documentos logicamente, desde que conteúdo e links estejam presentes. Entregáveis mínimos: MASTER_SPEC, ARCHITECTURE, RULES_REFERENCE, DECISIONS, GAME_RULES, MULTIPLAYER_PROTOCOL, SECURITY, TURN_TIMER_SYSTEM, EVENT_RESOLUTION, MONSTER_SCHEMA, MONSTER_CATALOG, ELEMENT_IDENTITIES, BOARD_INTERACTIONS, STATUS_COOLDOWN_CC, POWER_BUDGET, BALANCING, BERRY_MANA_ACTION_ECONOMY, ANTISTALLING, SIMULATION_REPORT, TESTING, DEPLOYMENT, TTAPPS_INTEGRATION, ROADMAP, IMPLEMENTATION_STATUS, KNOWN_ISSUES, CHANGELOG. README e CLAUDE.md apontam para locais corretos. Inclua fixtures e resultados estruturados, sementes e versões, comandos, decisões provisórias e fonte. Não grave segredos. RULES_REFERENCE identifica [R]/[REF]/[D]/[H], link, data, discrepâncias, código e teste. Não confunda benchmark oficial com decisão própria de cooldown, duplicatas, 4 jogadores ou antistalling.

Relatório final: versão/commit testado; requisitos completos/parciais/ausentes/bloqueados; arquivos modificados; arquitetura; comandos efetivamente executados; contagens de testes e falhas; simulações e métricas reais antes/depois; tabela de balanceamento por monstro (forma, custo, dano, utilidades, cooldown, uptime, índice evolutivo, justificativa); cobertura de modos e equipes; screenshots disponíveis; problemas pendentes; riscos e custo/infra; roteiro reproduzível para auditor independente (DeepSeek ou outro agente). Não invente métricas, prints, logs ou deploy. Não declare pronto para produção apenas por build verde. Se algo não foi verificado, diga expressamente.

71. CRITÉRIOS DE ACEITAÇÃO INEGOCIÁVEIS

[ ] Dois humanos em dispositivos/sessões independentes podem criar sala e concluir partida online; FFA3, FFA4 e 2x2 também funcionam, quinto jogador é rejeitado.
[ ] Não existem adversários artificiais, modo solo, PvE, IA de substituição, 5/6 jogadores ou dependência de LLM no jogo público.
[ ] Autoridade, identidade, validação, prazos, snapshots, RNG e reconexão resistem a duplicatas, latência e manipulação de cliente.
[ ] 30 espécies e 60 formas realmente implementadas, todas espécies livres, sem pay-to-win; conteúdo expansível e descrições correspondentes ao motor.
[ ] Clássico sem família duplicada entre adversários; seleção de elementos e Draft/Escolha Livre validados.
[ ] Tabuleiro correto, troca inválida não custa ação nem reseta relógio; recursos de match/cascata atribuídos ao proprietário; exceções declaradas.
[ ] Normal e Match Bonus separados, bônus 4/5/6+ corretos, última ação recuperável, ações/capacidade distintas.
[ ] Evolução e boost 4 frutas+1 ação, boost +4 mana, sem recursos gratuitos, cooldown preservado.
[ ] Primárias convencionais causam dano positivo e dependem de mana; exceções ofensivas condicionais testadas; secundárias/passivas têm cooldown pós-efeito, sem renovação, duplicação ou fila represada.
[ ] Nenhum CC convencional elimina as duas ações básicas; proteção contra controle no turno seguinte; sem alternância abusiva de regeneração/escudos/CC; janelas reais de reação.
[ ] Não há loop técnico/econômico; sustentação não perpetua partida; antistalling explícito, simétrico e testado; sem retorno ao burst desproporcional.
[ ] Relações matemáticas proporcionais documentadas, frutas/evolução/uptime analisados, simulações reais reproduzíveis e parâmetros versionados; hipóteses não vendidas como regras oficiais.
[ ] Cronômetro 25 s por ação, autoridade única, não reduzido por apresentação obrigatória nem resetado por ações inválidas/reconexão; urgência visual e joias claras.
[ ] Times acima do board e vida acima dos times; seis silhuetas/cores/símbolos distintos; animações de swap/gravidade/habilidade comunicam origem e destino; layout mobile/desktop funcional.
[ ] Fichas em níveis simples/detalhes/cálculos, acesso visível a informações e cooldowns, histórico compreensível, acessibilidade, feedback de ações possíveis.
[ ] Testes unitários, propriedades, integração, e2e, multiplayer e balanceamento executados conforme ambiente; falhas e limitações transparentes.
[ ] Build e documentação de deploy/integração funcionais, sem segredos e sem sobrescrever outros jogos; versão reproduzível para auditoria.

72. INSTRUÇÃO FINAL AO CLAUDE CODE

Comece pela inspeção e arquitetura multiplayer autoritativa. Execute a implementação real em etapas, não apenas explique o que faria. Mantenha o foco em até quatro humanos e não implemente IA jogável. Não use mock multiplayer, localStorage como servidor, telas decorativas ou números fictícios. Não importe features de outros jogos ao aplicar matemática de proporcionalidade. Não elimine a profundidade dos monstros para conseguir equilíbrio superficial, nem permita buffs sempre disponíveis. Não corrija stalling com burst arbitrário ou burst com sustentação infinita. Não inicie cooldown antes do fim do efeito.

O jogador deve entender naturalmente: o que aconteceu, por que aconteceu, o que ainda pode fazer e quanto tempo tem. O combate deve premiar composição, leitura do tabuleiro, gestão de recursos, uso de janelas de vulnerabilidade e estratégia entre amigos. Cada vantagem recorrente precisa de custo, condição, limite e oportunidade de reação.

Registre esta especificação no repositório, implemente, teste, corrija, documente e entregue resultados verificáveis. Se houver limitação de ambiente, informe-a com precisão, sem afirmar que executou aquilo que não executou. Prepare a base para auditoria independente e futuras expansões de monstros sem reescrever o motor.

FIM DA ESPECIFICAÇÃO MESTRE.
