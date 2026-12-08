# Match Monsters

[![Deploy (GitHub Pages)](https://github.com/shazamito/MatchMonsters/actions/workflows/deploy-github-pages.yml/badge.svg)](https://github.com/shazamito/MatchMonsters/actions/workflows/deploy-github-pages.yml)
[![Deploy (Cloudflare Pages)](https://github.com/shazamito/MatchMonsters/actions/workflows/deploy-cloudflare-pages.yml/badge.svg)](https://github.com/shazamito/MatchMonsters/actions/workflows/deploy-cloudflare-pages.yml)

**Jogue agora:** https://shazamito.github.io/MatchMonsters/

**Match Monsters** é um jogo web completo de batalha estratégica Match-3 multiplayer em tempo real, projetado para integração com a suíte **TTApps** e inspirado na dinâmica competitiva clássica de batalhas de monstros por combinações de gemas.

## Destaques Principais

- **100% Gratuito & Zero Pay-to-Win**: Todas as **30 espécies originais** e suas **30 evoluções** (60 formas jogáveis) estão liberadas desde o início, sem sistemas de energia ou bloqueios por pagamento.
- **Motor Match-3 & Combate Determinístico**: Tabuleiro 8×8 (configurável), detecção de linhas, colunas, formatos T, L e Cruz, cascatas encadeadas, jogadas extras para combinações de 4+ peças, geração de mana elemental, evolução e boost por bagas.
- **Servidor Multiplayer Autoritativo (2 a 6 Jogadores)**: WebSockets em tempo real (`/ws`) onde o cliente envia apenas intenções (`SWAP_GEMS`, `EVOLVE_MONSTER`, `BOOST_MONSTER`, `SELECT_TARGET`) e o servidor valida turnos, PRNG e resolução de habilidades.
- **Modos de Jogo**: Duelo Clássico (1v1), Todos contra Todos (3 a 6 jogadores), Equipes (2v2 e 3v3), Battle Royale, Cooperativo contra Chefes (3 Raid Bosses com 3 fases cada), Contra IA (4 níveis de dificuldade), Treinamento e Torneios.
- **Ferramentas Integradas**: Monstropédia interativa, Replays determinísticos passo a passo, Simulador de Balanceamento headless e Editor Administrativo (CMS JSON).

## Comandos Principais

```bash
# Iniciar servidor autoritativo + frontend em desenvolvimento (Porta 3000)
npm run dev

# Executar suíte de testes automatizados do motor
npx --yes tsx --test src/tests/engine.test.ts

# Verificar tipagem TypeScript
npm run lint

# Gerar build de produção
npm run build
```

## Sistema Universal de Cooldown Pós-Efeito (v3.0)

> **Decisão própria da TTApps.** Este sistema **não** é regra oficial do Plato;
> é uma camada de contrajogabilidade adicionada ao motor do Match Monsters.

Toda habilidade **não primária** (secundária, passiva, reação ou mecânica
especial) possui ciclo de vida completo e cooldown em **turnos próprios
completos** do dono:

```
DISPONÍVEL → ATIVAÇÃO → EFEITO ATIVO → ENCERRAMENTO → COOLDOWN → DISPONÍVEL
```

- O cooldown de um efeito **persistente só começa depois do encerramento** do efeito.
- A habilidade **primária continua funcionando** (recarga por mana) mesmo com a secundária bloqueada.
- Cascatas, jogadas extras, boosts, evoluções e turnos alheios **nunca** reduzem cooldown.
- Grupos compartilhados impedem alternância abusiva entre dois monstros.
- Proteções coletivas impedem CC lock (máx. 1 jogada removida por turno e proteção no turno seguinte).
- Toda criatura futura herda o comportamento automaticamente (derivação em `src/core/abilities/`).

Documentação completa em [docs/](./docs/README.md), com destaque para
[docs/COOLDOWN_SYSTEM.md](./docs/COOLDOWN_SYSTEM.md),
[docs/ABILITY_LIFECYCLE.md](./docs/ABILITY_LIFECYCLE.md) e
[docs/BUFF_UPTIME.md](./docs/BUFF_UPTIME.md).

### Interface e animações

- Layout de batalha reorganizado para **celular** (tabuleiro sempre inteiro na tela,
  barra de ações fixa, ticker de eventos e ficha de habilidades com estado de recarga).
- Combinações têm leitura visual distinta por tamanho (3, 4, 5 e 6+), com faixa de
  combo, contador de cascata e destaque de conjuração.

## Simulações e testes

```bash
npm test              # suíte completa (motor + sistema de cooldown)
npm run test:cooldown # apenas o sistema de cooldown
npm run simulate -- --matches=1000 --baseline=300
```

O relatório é gerado em [docs/SIMULATION_REPORT.md](./docs/SIMULATION_REPORT.md)
com os números efetivamente executados.

Consulte os demais documentos técnicos na raiz do projeto (`ARCHITECTURE.md`, `GAME_RULES.md`, `MONSTER_SCHEMA.md`, `MULTIPLAYER_PROTOCOL.md`, `BALANCING.md`, `TESTING.md`, `DEPLOYMENT.md`, `ROADMAP.md`, `IMPLEMENTATION_STATUS.md`, `CHANGELOG.md`).
