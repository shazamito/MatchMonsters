# Changelog

## 2.0.0-alpha.1 — 2026-12-08

Reescrita do núcleo sobre a especificação mestre (código legado preservado em `legacy/gemini-v1`).

### Adicionado
- Motor puro e determinístico (`@mm/engine`): tabuleiro 8x8 com IDs persistentes, cascatas, propriedade de mana/frutas, Normal e Match Bonus, evolução/reforço, 14 status, recargas após o fim dos efeitos, CC coletivo com proteção, pressão de arena, limite de rodadas, eventos explicáveis, visão pública sem RNG, resumo de jogadas legais, orçamento de apresentação e replay a partir de eventos públicos.
- Catálogo de 30 espécies / 60 formas (`@mm/content`) com validação de esquema e documentação gerada.
- Protocolo versionado com Zod (`@mm/protocol`).
- Servidor Cloudflare Worker + Durable Object por sala: sessões HMAC, verificação de origem, lobby, seleção livre secreta e draft, cronômetro de 25 s por ação com janela após apresentação, reconexão, idempotência, limite de taxa, abandono, desistência, revanche, limpeza.
- Cliente React: início, lobby, seleção, batalha (duelo lado a lado e 3–4 jogadores compactos, layout móvel), resultado com semente revelada e exportação para replay, Monstropédia, regras, ficha em 3 níveis, histórico resumido/detalhado, tabuleiro por toque/arrasto/teclado.
- Modelo analítico de balanceamento (`@mm/balance`).
- Ferramentas de QA: simulador headless com 10 estratégias, agregação com IC de Wilson, relatórios JSON/MD, `validate-content`, `balance-report`, `replay`, `catalog-doc`, participante de QA, partidas de rede reais, teste de carga.
- Testes: unitários, propriedades, integração com relógio virtual, fuzz, rede real, E2E Playwright.

### Alterado (balanceamento, com evidência)
- Sparkyx/Thunderix: passiva dispara em linha de 4 (antes 5), 2 golpes de 2/3.
- Magmuru/Volcanor: Erupção causa 2 de dano por gema própria destruída (antes 1).

### Corrigido
- Simulador: o campo `startedAt` dos relatórios registrava o horário de término (relatórios de 2026-12-08 afetados; documentado no relatório de simulação).
- QA de rede: `--modes` e contagem real de ações; com `--actions 1000` o duelo vai até a eliminação pela rede.

### Removido do produto
- Bots jogáveis, até 6 jogadores, estado de RNG enviado ao cliente, identidade declarada pelo cliente, publicação no GitHub Pages (workflows movidos para o legado).
