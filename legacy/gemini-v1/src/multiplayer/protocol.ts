import {
  AIDifficulty,
  BattleState,
  GameAction,
  GameMode,
  MatchRulesConfig,
} from '../core/rules/types';

export interface RoomParticipant {
  id: string;
  name: string;
  avatarId: string;
  isHost: boolean;
  isReady: boolean;
  isBot: boolean;
  botDifficulty?: AIDifficulty;
  isSpectator: boolean;
  isConnected: boolean;
  teamId: number;
  selectedMonsters: string[];
}

export interface RoomState {
  roomCode: string;
  hostId: string;
  isPrivate: boolean;
  status: 'lobby' | 'drafting' | 'playing' | 'finished';
  maxPlayers: number;
  rules: MatchRulesConfig;
  participants: RoomParticipant[];
  draftTurnPlayerId?: string;
  draftStepIndex?: number;
  battleState?: BattleState;
  createdAt: number;
  /** Versão do schema da sala/motor para detectar clientes desatualizados. */
  schemaVersion?: string;
  engineVersion?: string;
  rulesetVersion?: string;
}

export interface ReplayRecord {
  matchId: string;
  roomCode?: string;
  timestamp: number;
  mode: GameMode;
  stageId: string;
  seed: number;
  /** Versão do motor e do conjunto de regras usado na gravação. */
  engineVersion?: string;
  rulesetVersion?: string;
  rules: MatchRulesConfig;
  initialPlayers: {
    id: string;
    name: string;
    avatarId?: string;
    isBot?: boolean;
    botDifficulty?: AIDifficulty;
    teamId?: number;
    monsterIds: string[];
  }[];
  actions: GameAction[];
  winnerIds: string[];
  totalTurns: number;
}

export type ClientMessage =
  | {
      type: 'IDENTIFY';
      playerId: string;
      playerName: string;
      avatarId: string;
    }
  | {
      type: 'CREATE_ROOM';
      playerId: string;
      playerName: string;
      avatarId: string;
      isPrivate: boolean;
      maxPlayers: number;
      rules: Partial<MatchRulesConfig>;
    }
  | {
      type: 'JOIN_ROOM';
      roomCode: string;
      playerId: string;
      playerName: string;
      avatarId: string;
      asSpectator?: boolean;
    }
  | {
      type: 'LEAVE_ROOM';
      roomCode: string;
      playerId: string;
    }
  | {
      type: 'UPDATE_ROOM_RULES';
      roomCode: string;
      playerId: string;
      rules: Partial<MatchRulesConfig>;
      maxPlayers?: number;
    }
  | {
      type: 'SELECT_MONSTERS';
      roomCode: string;
      playerId: string;
      monsterIds: string[];
      teamId?: number;
    }
  | {
      type: 'SET_READY';
      roomCode: string;
      playerId: string;
      isReady: boolean;
    }
  | {
      type: 'ADD_BOT';
      roomCode: string;
      playerId: string;
      difficulty: AIDifficulty;
      teamId?: number;
    }
  | {
      type: 'REMOVE_PARTICIPANT';
      roomCode: string;
      playerId: string;
      targetId: string;
    }
  | {
      type: 'START_MATCH';
      roomCode: string;
      playerId: string;
    }
  | {
      type: 'GAME_ACTION';
      roomCode: string;
      action: GameAction;
    }
  | {
      type: 'REQUEST_REMATCH';
      roomCode: string;
      playerId: string;
    }
  | {
      type: 'LIST_PUBLIC_ROOMS';
    };

export type ServerMessage =
  | {
      type: 'WELCOME';
      serverTime: number;
      publicRooms: {
        roomCode: string;
        hostName: string;
        mode: GameMode;
        playerCount: number;
        maxPlayers: number;
        status: RoomState['status'];
      }[];
    }
  | {
      type: 'PUBLIC_ROOMS_UPDATE';
      publicRooms: {
        roomCode: string;
        hostName: string;
        mode: GameMode;
        playerCount: number;
        maxPlayers: number;
        status: RoomState['status'];
      }[];
    }
  | {
      type: 'ROOM_STATE';
      room: RoomState;
    }
  | {
      type: 'ACTION_REJECTED';
      reason: string;
      actionId?: string;
    }
  | {
      type: 'NOTIFICATION';
      level: 'info' | 'warning' | 'error' | 'success';
      message: string;
    };
