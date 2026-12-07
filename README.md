# Match Monsters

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

Consulte os demais documentos técnicos na raiz do projeto (`ARCHITECTURE.md`, `GAME_RULES.md`, `MONSTER_SCHEMA.md`, `MULTIPLAYER_PROTOCOL.md`, `BALANCING.md`, `TESTING.md`, `DEPLOYMENT.md`, `ROADMAP.md`, `IMPLEMENTATION_STATUS.md`, `CHANGELOG.md`).
