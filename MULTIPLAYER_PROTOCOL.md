# Protocolo Multiplayer Autoritativo (`MULTIPLAYER_PROTOCOL.md`)

## 1. Princípio de Autoridade do Servidor

O servidor WebSocket (`/ws` na porta 3000) mantém o estado canônico de todas as salas (`RoomState`) e partidas (`BattleState`). Os clientes enviam exclusivamente **intenções de ação** (`ClientMessage`), nunca valores calculados de vida, dano ou estado do tabuleiro.

## 2. Mensagens do Cliente para o Servidor (`ClientMessage`)

- `IDENTIFY`: Associa a conexão WebSocket ao `playerId` persistente do jogador.
- `CREATE_ROOM`: Cria uma sala pública ou privada (2 a 6 jogadores) com regras customizadas.
- `JOIN_ROOM`: Entra em uma sala existente pelo código de 6 caracteres (suporta reconexão automática preservando o assento e modo espectador).
- `LEAVE_ROOM`: Sai da sala e transfere automaticamente a liderança caso o anfitrião saia.
- `UPDATE_ROOM_RULES`: Atualiza regras da sala (exclusivo do anfitrião).
- `SELECT_MONSTERS`: Atualiza os monstros e equipe escolhidos no lobby.
- `ADD_BOT`: Adiciona um bot gerenciado pelo servidor no lobby.
- `START_MATCH`: Inicia a partida com semente determinística controlada pelo servidor.
- `GAME_ACTION`: Envia uma ação de jogo (`SWAP_GEMS`, `EVOLVE_MONSTER`, `BOOST_MONSTER`, `SELECT_TARGET`, `END_TURN_TIMEOUT`, `SURRENDER`) com `actionId` único.
- `REQUEST_REMATCH`: Solicita revanche imediata mantendo os participantes da sala.

## 3. Idempotência e Segurança

- Cada `GameAction` possui um `actionId` único verificado contra `processedActionIds` no estado da partida, prevenindo execução duplicada em reconexões.
- O servidor rejeita qualquer `GAME_ACTION` enviada fora do turno do jogador com `ACTION_REJECTED`.
