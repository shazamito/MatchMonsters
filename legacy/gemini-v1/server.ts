import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_CLASSIC_RULES,
  MatchRulesConfig,
  MonsterDefinition,
} from './src/core/rules/types';
import {
  ENGINE_VERSION,
  RULESET_VERSION,
  applyBattleAction,
  createInitialBattleState,
  getActivePlayer,
} from './src/core/combat/battleEngine';
import { chooseBotAction, selectBotMonsters } from './src/ai/botEngine';
import {
  ClientMessage,
  ReplayRecord,
  RoomParticipant,
  RoomState,
  ServerMessage,
} from './src/multiplayer/protocol';
import {
  getAllMonsters,
  getBaseMonsters,
  getMonsterById,
  registerOrUpdateMonster,
} from './src/content/monsters/catalog';
import {
  resolveSimultaneousPickConflict,
  validateMatchSelections,
} from './src/core/rules/selectionRules';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rooms = new Map<string, RoomState>();
const clientRoomMap = new Map<WebSocket, { playerId: string; roomCode?: string }>();
const serverReplays: ReplayRecord[] = [];
const leaderboardMap = new Map<
  string,
  { id: string; name: string; avatarId: string; wins: number; matches: number; rating: number }
>();

// Seed inicial de ranking competitivo no servidor para comparação no Placar
[
  { id: 'champ_1', name: 'MestreIgnix', avatarId: 'avatar_1', wins: 28, matches: 34, rating: 1640 },
  { id: 'champ_2', name: 'LadyAquarion', avatarId: 'avatar_2', wins: 24, matches: 31, rating: 1585 },
  { id: 'champ_3', name: 'TrovãoAstral', avatarId: 'avatar_4', wins: 19, matches: 27, rating: 1490 },
  { id: 'champ_4', name: 'RaizAnciã', avatarId: 'avatar_3', wins: 15, matches: 23, rating: 1410 },
].forEach((entry) => leaderboardMap.set(entry.id, entry));

function sanitizeName(raw: string): string {
  const cleaned = (raw || 'Jogador')
    .replace(/[<>'"&]/g, '')
    .trim()
    .slice(0, 24);
  return cleaned || 'Jogador';
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getPublicRoomsList() {
  const list: {
    roomCode: string;
    hostName: string;
    mode: MatchRulesConfig['mode'];
    playerCount: number;
    maxPlayers: number;
    status: RoomState['status'];
  }[] = [];

  for (const room of rooms.values()) {
    if (!room.isPrivate && room.status !== 'finished') {
      const host = room.participants.find((p) => p.id === room.hostId);
      const activePlayers = room.participants.filter((p) => !p.isSpectator);
      list.push({
        roomCode: room.roomCode,
        hostName: host?.name || 'Anfitrião',
        mode: room.rules.mode,
        playerCount: activePlayers.length,
        maxPlayers: room.maxPlayers,
        status: room.status,
      });
    }
  }
  return list;
}

function sendToSocket(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(wss: WebSocketServer, room: RoomState): void {
  const payload = JSON.stringify({
    type: 'ROOM_STATE',
    room,
  } satisfies ServerMessage);

  for (const client of wss.clients) {
    const meta = clientRoomMap.get(client);
    if (
      client.readyState === WebSocket.OPEN &&
      meta?.roomCode === room.roomCode
    ) {
      client.send(payload);
    }
  }
}

function broadcastPublicRooms(wss: WebSocketServer): void {
  const payload = JSON.stringify({
    type: 'PUBLIC_ROOMS_UPDATE',
    publicRooms: getPublicRoomsList(),
  } satisfies ServerMessage);

  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function recordMatchCompletionOnServer(room: RoomState): void {
  const bState = room.battleState;
  if (!bState || bState.status !== 'finished') return;

  // Evitar gravação duplicada
  if (serverReplays.some((r) => r.matchId === bState.matchId)) return;

  const replay: ReplayRecord = {
    matchId: bState.matchId,
    roomCode: room.roomCode,
    timestamp: Date.now(),
    mode: bState.rules.mode,
    stageId: bState.rules.stageId,
    seed: bState.seed,
    rules: bState.rules,
    initialPlayers: room.participants
      .filter((p) => !p.isSpectator)
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        teamId: p.teamId,
        monsterIds: p.selectedMonsters,
      })),
    actions: bState.actionHistory,
    winnerIds: bState.winnerIds,
    totalTurns: bState.turnNumber,
  };

  serverReplays.unshift(replay);
  if (serverReplays.length > 50) {
    serverReplays.pop();
  }

  for (const p of bState.players) {
    if (p.isBot) continue;
    const won = bState.winnerIds.includes(p.id);
    const current = leaderboardMap.get(p.id) || {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      wins: 0,
      matches: 0,
      rating: 1200,
    };
    current.name = p.name;
    current.matches += 1;
    if (won) {
      current.wins += 1;
      current.rating += 25;
    } else {
      current.rating = Math.max(800, current.rating - 15);
    }
    leaderboardMap.set(p.id, current);
  }
}

function scheduleBotMovesIfNeeded(wss: WebSocketServer, room: RoomState): void {
  const bState = room.battleState;
  if (!bState || bState.status !== 'playing') return;

  const activePlayer = getActivePlayer(bState);
  if (!activePlayer || !activePlayer.isBot) return;

  setTimeout(() => {
    const currentRoom = rooms.get(room.roomCode);
    if (!currentRoom || !currentRoom.battleState) return;
    if (currentRoom.battleState.status !== 'playing') return;

    const currentActive = getActivePlayer(currentRoom.battleState);
    if (!currentActive || currentActive.id !== activePlayer.id) return;

    const botAction = chooseBotAction(
      currentRoom.battleState,
      currentActive.botDifficulty || 'normal'
    );
    if (!botAction) return;

    const res = applyBattleAction(currentRoom.battleState, botAction);
    if (res.valid) {
      currentRoom.battleState = res.state;
      if (currentRoom.battleState.status === 'finished') {
        currentRoom.status = 'finished';
        recordMatchCompletionOnServer(currentRoom);
      }
      broadcastRoomState(wss, currentRoom);
      scheduleBotMovesIfNeeded(wss, currentRoom);
    }
  }, 600);
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Loop autoritativo de verificação de prazo de jogada (25s por ação — §30.10)
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      const bState = room.battleState;
      if (
        !bState ||
        bState.status !== 'playing' ||
        bState.rules.turnTimeSeconds <= 0 ||
        bState.rules.mode === 'training'
      ) {
        continue;
      }
      const activePlayer = getActivePlayer(bState);
      if (activePlayer.isBot) continue;

      const aw = bState.actionWindow;
      if (aw && now >= aw.deadlineAt) {
        const res = applyBattleAction(
          bState,
          {
            type: 'END_TURN_TIMEOUT',
            actionId: `srv_timeout_${aw.actionWindowId}_${now}`,
            playerId: activePlayer.id,
          },
          now
        );
        if (res.valid) {
          room.battleState = res.state;
          if (room.battleState.status === 'finished') {
            room.status = 'finished';
            recordMatchCompletionOnServer(room);
          }
          broadcastRoomState(wss, room);
          scheduleBotMovesIfNeeded(wss, room);
        }
      }
    }
  }, 500);

  app.use(express.json({ limit: '2mb' }));

  // ============================================================================
  // API REST AUTORITATIVA (Catálogo, Ranking, Replays, Admin)
  // ============================================================================
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      activeRooms: rooms.size,
      totalMonsters: getAllMonsters().length,
    });
  });

  app.get('/api/monsters', (_req, res) => {
    res.json({ monsters: getAllMonsters() });
  });

  app.post('/api/admin/monsters', (req, res) => {
    const adminToken = req.headers['x-admin-token'];
    if (adminToken !== 'match-monsters-admin-2026') {
      res.status(403).json({ error: 'Acesso administrativo não autorizado.' });
      return;
    }
    const monster = req.body as MonsterDefinition;
    if (!monster || !monster.id || !monster.name || !monster.element) {
      res.status(400).json({ error: 'Definição de monstro inválida.' });
      return;
    }
    registerOrUpdateMonster(monster);
    res.json({ ok: true, monster, totalMonsters: getAllMonsters().length });
  });

  app.get('/api/leaderboard', (_req, res) => {
    const sorted = Array.from(leaderboardMap.values()).sort(
      (a, b) => b.rating - a.rating || b.wins - a.wins
    );
    res.json({ leaderboard: sorted });
  });

  app.get('/api/replays', (_req, res) => {
    res.json({ replays: serverReplays.slice(0, 20) });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ publicRooms: getPublicRoomsList() });
  });

  // ============================================================================
  // SERVIDOR MULTIPLAYER WEBSOCKET AUTORITATIVO
  // ============================================================================
  wss.on('connection', (ws) => {
    clientRoomMap.set(ws, { playerId: '' });

    sendToSocket(ws, {
      type: 'WELCOME',
      serverTime: Date.now(),
      publicRooms: getPublicRoomsList(),
    });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        sendToSocket(ws, {
          type: 'ACTION_REJECTED',
          reason: 'Mensagem JSON malformada.',
        });
        return;
      }

      switch (msg.type) {
        case 'IDENTIFY': {
          const prev = clientRoomMap.get(ws);
          clientRoomMap.set(ws, {
            playerId: msg.playerId,
            roomCode: prev?.roomCode,
          });
          break;
        }

        case 'LIST_PUBLIC_ROOMS': {
          sendToSocket(ws, {
            type: 'PUBLIC_ROOMS_UPDATE',
            publicRooms: getPublicRoomsList(),
          });
          break;
        }

        case 'CREATE_ROOM': {
          const roomCode = generateRoomCode();
          const baseMonsters = getBaseMonsters();
          const defaultTeam = [
            baseMonsters[0]?.id || 'ignix',
            baseMonsters[6]?.id || 'bubblin',
          ];

          const mergedRules: MatchRulesConfig = {
            ...DEFAULT_CLASSIC_RULES,
            ...msg.rules,
          };

          const hostParticipant: RoomParticipant = {
            id: msg.playerId,
            name: sanitizeName(msg.playerName),
            avatarId: msg.avatarId || 'avatar_1',
            isHost: true,
            isReady: true,
            isBot: false,
            isSpectator: false,
            isConnected: true,
            teamId: 0,
            selectedMonsters: defaultTeam,
          };

          const newRoom: RoomState = {
            roomCode,
            hostId: msg.playerId,
            isPrivate: Boolean(msg.isPrivate),
            status: 'lobby',
            maxPlayers: Math.min(6, Math.max(2, msg.maxPlayers || 2)),
            rules: mergedRules,
            participants: [hostParticipant],
            createdAt: Date.now(),
            schemaVersion: ENGINE_VERSION,
            engineVersion: ENGINE_VERSION,
            rulesetVersion: RULESET_VERSION,
          };

          rooms.set(roomCode, newRoom);
          clientRoomMap.set(ws, { playerId: msg.playerId, roomCode });

          sendToSocket(ws, { type: 'ROOM_STATE', room: newRoom });
          broadcastPublicRooms(wss);
          break;
        }

        case 'JOIN_ROOM': {
          const code = (msg.roomCode || '').toUpperCase().trim();
          const room = rooms.get(code);
          if (!room) {
            sendToSocket(ws, {
              type: 'ACTION_REJECTED',
              reason: `Sala ${code} não encontrada.`,
            });
            return;
          }

          clientRoomMap.set(ws, { playerId: msg.playerId, roomCode: code });

          // Verificar reconexão de participante existente
          const existing = room.participants.find(
            (p) => p.id === msg.playerId
          );
          if (existing) {
            existing.isConnected = true;
            existing.name = sanitizeName(msg.playerName);
            if (room.battleState) {
              const bp = room.battleState.players.find(
                (p) => p.id === msg.playerId
              );
              if (bp) bp.isConnected = true;
            }
            broadcastRoomState(wss, room);
            return;
          }

          const activePlayers = room.participants.filter(
            (p) => !p.isSpectator
          );
          const shouldSpectate =
            Boolean(msg.asSpectator) ||
            room.status !== 'lobby' ||
            activePlayers.length >= room.maxPlayers;

          const existingPicked = activePlayers.flatMap(
            (p) => p.selectedMonsters
          );
          const existingElements =
            room.rules.mode === 'classic_draft' ||
            room.rules.selectionMode === 'classic_draft'
              ? (existingPicked
                  .map((id) => getMonsterById(id)?.element)
                  .filter(Boolean) as string[])
              : [];
          const defaultTeam = selectBotMonsters(
            'normal',
            room.rules.monstersPerPlayer,
            Date.now() + activePlayers.length * 29,
            existingElements,
            existingPicked
          );

          const newParticipant: RoomParticipant = {
            id: msg.playerId,
            name: sanitizeName(msg.playerName),
            avatarId: msg.avatarId || 'avatar_2',
            isHost: false,
            isReady: shouldSpectate,
            isBot: false,
            isSpectator: shouldSpectate,
            isConnected: true,
            teamId: activePlayers.length,
            selectedMonsters: defaultTeam,
          };

          room.participants.push(newParticipant);
          broadcastRoomState(wss, room);
          broadcastPublicRooms(wss);
          break;
        }

        case 'LEAVE_ROOM': {
          const room = rooms.get(msg.roomCode);
          if (!room) return;
          room.participants = room.participants.filter(
            (p) => p.id !== msg.playerId
          );
          clientRoomMap.set(ws, { playerId: msg.playerId, roomCode: undefined });

          if (room.participants.filter((p) => !p.isBot).length === 0) {
            rooms.delete(room.roomCode);
          } else {
            if (room.hostId === msg.playerId) {
              const nextHost =
                room.participants.find((p) => !p.isBot) || room.participants[0];
              if (nextHost) {
                room.hostId = nextHost.id;
                nextHost.isHost = true;
              }
            }
            broadcastRoomState(wss, room);
          }
          broadcastPublicRooms(wss);
          break;
        }

        case 'UPDATE_ROOM_RULES': {
          const room = rooms.get(msg.roomCode);
          if (!room || room.hostId !== msg.playerId) return;
          room.rules = { ...room.rules, ...msg.rules };
          if (msg.maxPlayers) {
            room.maxPlayers = Math.min(6, Math.max(2, msg.maxPlayers));
          }
          broadcastRoomState(wss, room);
          broadcastPublicRooms(wss);
          break;
        }

        case 'SELECT_MONSTERS': {
          const room = rooms.get(msg.roomCode);
          if (!room) return;
          const part = room.participants.find((p) => p.id === msg.playerId);
          if (!part) return;
          part.selectedMonsters = msg.monsterIds.slice(
            0,
            room.rules.monstersPerPlayer
          );
          if (typeof msg.teamId === 'number') {
            part.teamId = msg.teamId;
          }
          broadcastRoomState(wss, room);
          break;
        }

        case 'SET_READY': {
          const room = rooms.get(msg.roomCode);
          if (!room) return;
          const part = room.participants.find((p) => p.id === msg.playerId);
          if (!part) return;
          part.isReady = msg.isReady;
          broadcastRoomState(wss, room);
          break;
        }

        case 'ADD_BOT': {
          const room = rooms.get(msg.roomCode);
          if (!room || room.hostId !== msg.playerId) return;
          const activePlayers = room.participants.filter(
            (p) => !p.isSpectator
          );
          if (activePlayers.length >= room.maxPlayers) {
            sendToSocket(ws, {
              type: 'ACTION_REJECTED',
              reason: 'A sala já atingiu o limite máximo de jogadores.',
            });
            return;
          }

          const botIndex =
            room.participants.filter((p) => p.isBot).length + 1;
          const botId = `bot_${room.roomCode}_${Date.now()}_${botIndex}`;
          const existingPicked = activePlayers.flatMap(
            (p) => p.selectedMonsters
          );
          const existingElements =
            room.rules.mode === 'classic_draft' ||
            room.rules.selectionMode === 'classic_draft'
              ? (existingPicked
                  .map((id) => getMonsterById(id)?.element)
                  .filter(Boolean) as string[])
              : [];
          const botMonsters = selectBotMonsters(
            msg.difficulty,
            room.rules.monstersPerPlayer,
            Date.now() + botIndex * 19,
            existingElements,
            existingPicked
          );

          room.participants.push({
            id: botId,
            name: `Bot ${
              msg.difficulty === 'expert'
                ? 'Especialista'
                : msg.difficulty === 'hard'
                ? 'Difícil'
                : msg.difficulty === 'easy'
                ? 'Fácil'
                : 'Normal'
            } #${botIndex}`,
            avatarId: `avatar_${((botIndex + 1) % 6) + 1}`,
            isHost: false,
            isReady: true,
            isBot: true,
            botDifficulty: msg.difficulty,
            isSpectator: false,
            isConnected: true,
            teamId:
              typeof msg.teamId === 'number'
                ? msg.teamId
                : activePlayers.length,
            selectedMonsters: botMonsters,
          });

          broadcastRoomState(wss, room);
          broadcastPublicRooms(wss);
          break;
        }

        case 'REMOVE_PARTICIPANT': {
          const room = rooms.get(msg.roomCode);
          if (!room || room.hostId !== msg.playerId) return;
          room.participants = room.participants.filter(
            (p) => p.id !== msg.targetId
          );
          broadcastRoomState(wss, room);
          broadcastPublicRooms(wss);
          break;
        }

        case 'START_MATCH': {
          const room = rooms.get(msg.roomCode);
          if (!room || room.hostId !== msg.playerId) return;

          const activePlayers = room.participants.filter(
            (p) => !p.isSpectator
          );
          if (
            activePlayers.length < 2 &&
            room.rules.mode !== 'coop_boss' &&
            room.rules.mode !== 'training'
          ) {
            sendToSocket(ws, {
              type: 'ACTION_REJECTED',
              reason:
                'São necessários pelo menos 2 participantes (adicione um Bot ou aguarde outro jogador).',
            });
            return;
          }

          // Atribuir equipes corretas caso o modo seja 2v2 ou 3v3
          activePlayers.forEach((p, idx) => {
            if (room.rules.mode === 'teams_2v2' || room.rules.mode === 'teams_3v3') {
              p.teamId = idx % 2;
            } else if (room.rules.mode === 'coop_boss') {
              p.teamId = 1;
            } else {
              p.teamId = idx;
            }
          });

          // Resolver colisões simultâneas no All Pick ou validar seleções antes de iniciar (§19, §20)
          if (
            activePlayers.length === 2 &&
            !room.rules.allowMirrorMatches &&
            room.rules.mode !== 'training'
          ) {
            const p0 = activePlayers[0];
            const p1 = activePlayers[1];
            const validation = validateMatchSelections(
              [
                { playerId: p0.id, monsterIds: p0.selectedMonsters },
                { playerId: p1.id, monsterIds: p1.selectedMonsters },
              ],
              room.rules
            );
            if (!validation.valid) {
              const resolved = resolveSimultaneousPickConflict(
                [
                  { playerId: p0.id, monsterIds: p0.selectedMonsters },
                  { playerId: p1.id, monsterIds: p1.selectedMonsters },
                ],
                Date.now(),
                room.rules
              );
              const recheck = validateMatchSelections(
                resolved.resolvedSelections,
                room.rules
              );
              if (recheck.valid) {
                p0.selectedMonsters = resolved.resolvedSelections[0].monsterIds;
                p1.selectedMonsters = resolved.resolvedSelections[1].monsterIds;
              } else {
                sendToSocket(ws, {
                  type: 'ACTION_REJECTED',
                  reason: validation.reason || 'Seleção de equipe inválida.',
                });
                return;
              }
            }
          }

          const battleState = createInitialBattleState(
            `match_${room.roomCode}_${Date.now()}`,
            activePlayers.map((p) => ({
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              botDifficulty: p.botDifficulty,
              teamId: p.teamId,
              monsterIds:
                p.selectedMonsters.length > 0
                  ? p.selectedMonsters
                  : selectBotMonsters('normal', 2),
            })),
            room.rules
          );

          room.status = 'playing';
          room.battleState = battleState;

          broadcastRoomState(wss, room);
          broadcastPublicRooms(wss);
          scheduleBotMovesIfNeeded(wss, room);
          break;
        }

        case 'GAME_ACTION': {
          const room = rooms.get(msg.roomCode);
          if (!room || !room.battleState) return;

          // §30: o servidor é autoritativo — a ação precisa vir do jogador do socket.
          const sender = clientRoomMap.get(ws);
          if (!sender || sender.playerId !== msg.action.playerId) {
            sendToSocket(ws, {
              type: 'ACTION_REJECTED',
              reason: 'Ação rejeitada: jogador do socket não corresponde ao autor da ação.',
              actionId: msg.action.actionId,
            });
            return;
          }

          const res = applyBattleAction(room.battleState, msg.action);
          if (!res.valid) {
            sendToSocket(ws, {
              type: 'ACTION_REJECTED',
              reason: res.reason || 'Ação inválida.',
              actionId: msg.action.actionId,
            });
            return;
          }

          room.battleState = res.state;
          if (room.battleState.status === 'finished') {
            room.status = 'finished';
            recordMatchCompletionOnServer(room);
          }

          broadcastRoomState(wss, room);
          scheduleBotMovesIfNeeded(wss, room);
          break;
        }

        case 'REQUEST_REMATCH': {
          const room = rooms.get(msg.roomCode);
          if (!room) return;
          const activePlayers = room.participants.filter(
            (p) => !p.isSpectator
          );
          const battleState = createInitialBattleState(
            `match_${room.roomCode}_${Date.now()}`,
            activePlayers.map((p) => ({
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              isBot: p.isBot,
              botDifficulty: p.botDifficulty,
              teamId: p.teamId,
              monsterIds: p.selectedMonsters,
            })),
            room.rules
          );
          room.status = 'playing';
          room.battleState = battleState;
          broadcastRoomState(wss, room);
          scheduleBotMovesIfNeeded(wss, room);
          break;
        }
      }
    });

    ws.on('close', () => {
      const meta = clientRoomMap.get(ws);
      clientRoomMap.delete(ws);
      if (meta?.roomCode && meta.playerId) {
        const room = rooms.get(meta.roomCode);
        if (room) {
          const part = room.participants.find((p) => p.id === meta.playerId);
          if (part) {
            part.isConnected = false;
          }
          if (room.battleState) {
            const bp = room.battleState.players.find(
              (p) => p.id === meta.playerId
            );
            if (bp) bp.isConnected = false;
          }
          broadcastRoomState(wss, room);
        }
      }
    });
  });

  // ============================================================================
  // INTEGRAÇÃO VITE (DEV) OU BUILD ESTÁTICO (PRODUÇÃO)
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Match Monsters Authoritative Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Match Monsters server:', err);
});
