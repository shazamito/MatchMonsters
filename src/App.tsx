import React, { useEffect, useRef, useState } from 'react';
import {
  AIDifficulty,
  BattleState,
  DEFAULT_CLASSIC_RULES,
  GameAction,
  MatchRulesConfig,
} from './core/rules/types';
import {
  applyBattleAction,
  createInitialBattleState,
  getActivePlayer,
} from './core/combat/battleEngine';
import { chooseBotAction, selectBotMonsters } from './ai/botEngine';
import { getMonsterById } from './content/monsters/catalog';
import {
  ClientMessage,
  ReplayRecord,
  RoomState,
  ServerMessage,
} from './multiplayer/protocol';
import {
  loadPlayerProfile,
  loadSavedReplays,
  loadUserSettings,
  PlayerProfile,
  recordMatchOutcomeOnProfile,
  savePlayerProfile,
  saveReplayRecord,
  saveUserSettings,
  UserSettings,
} from './persistence/storageAdapter';
import { BattleArenaScreen } from './screens/BattleArenaScreen';
import { LobbyAndSetupScreen } from './screens/LobbyAndSetupScreen';
import { MonstropediaScreen } from './screens/MonstropediaScreen';
import { AdminAndSimulatorScreen } from './screens/AdminAndSimulatorScreen';
import { ProfileAndMetaScreen } from './screens/ProfileAndMetaScreen';
import { MonsterPortraitSvg, GemIconSvg } from './components/MonsterArtwork';
import { soundEngine } from './audio/soundEngine';
import { assetUrl } from './core/assets/assetUrl';
import {
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Compass,
  Play,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';

type ActiveScreen =
  | 'title'
  | 'setup_local'
  | 'online_hub'
  | 'online_room'
  | 'battle'
  | 'monstropedia'
  | 'admin'
  | 'meta';

const localOnlyBuild = import.meta.env.VITE_LOCAL_ONLY === 'true';

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    loadPlayerProfile()
  );
  const [settings, setSettings] = useState<UserSettings>(() =>
    loadUserSettings()
  );
  const [savedReplays, setSavedReplays] = useState<ReplayRecord[]>(() =>
    loadSavedReplays()
  );

  const [screen, setScreen] = useState<ActiveScreen>('title');
  const [metaSection, setMetaSection] = useState<
    | 'profile'
    | 'leaderboard'
    | 'replays'
    | 'tournaments'
    | 'settings'
    | 'tutorial'
  >('profile');

  // Estado de Batalha Local (Contra IA / Cooperativo Local / Treinamento / Torneio)
  const [localBattleState, setLocalBattleState] =
    useState<BattleState | null>(null);
  const [lastLocalSetup, setLastLocalSetup] = useState<{
    playerMonsters: string[];
    rules: MatchRulesConfig;
    botCount: number;
    botDifficulty: AIDifficulty;
  }>({
    playerMonsters: ['ignix', 'bubblin'],
    rules: DEFAULT_CLASSIC_RULES,
    botCount: 1,
    botDifficulty: 'normal',
  });

  // Estado Multiplayer WebSocket Autoritativo
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [publicRooms, setPublicRooms] = useState<
    {
      roomCode: string;
      hostName: string;
      mode: MatchRulesConfig['mode'];
      playerCount: number;
      maxPlayers: number;
      status: string;
    }[]
  >([]);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sincronizar dataset.state no body para testes e acessibilidade
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (screen !== 'battle') {
      document.body.dataset.state = 'menu';
    }
  }, [screen]);

  // Suporte a ?autostart=1 e ?room=CODE na URL, além de Enter/Space na tela inicial
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startQuickBattle();
    }
  }, []);

  useEffect(() => {
    if (screen !== 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startQuickBattle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  // Conexão WebSocket Autoritativa com reconexão automática
  useEffect(() => {
    if (localOnlyBuild) return;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isUnmounted = false;

    const connectWs = () => {
      if (isUnmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isUnmounted) return;
          setWsConnected(true);
          ws.send(
            JSON.stringify({
              type: 'IDENTIFY',
              playerId: profile.id,
              playerName: profile.name,
              avatarId: profile.avatarId,
            } satisfies ClientMessage)
          );

          // Se houver ?room=XXXX na URL, reconectar automaticamente
          const params = new URLSearchParams(window.location.search);
          const roomParam = params.get('room');
          if (roomParam) {
            ws.send(
              JSON.stringify({
                type: 'JOIN_ROOM',
                roomCode: roomParam,
                playerId: profile.id,
                playerName: profile.name,
                avatarId: profile.avatarId,
              } satisfies ClientMessage)
            );
          }
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data) as ServerMessage;
            if (msg.type === 'WELCOME' || msg.type === 'PUBLIC_ROOMS_UPDATE') {
              setPublicRooms(msg.publicRooms);
            } else if (msg.type === 'ROOM_STATE') {
              setActiveRoom(msg.room);
              if (
                msg.room.status === 'playing' ||
                msg.room.status === 'finished'
              ) {
                setScreen('battle');
              } else {
                setScreen('online_room');
              }
            } else if (msg.type === 'ACTION_REJECTED') {
              setToastMessage(msg.reason);
              setTimeout(() => setToastMessage(null), 3500);
            }
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          if (isUnmounted) return;
          setWsConnected(false);
          reconnectTimer = setTimeout(connectWs, 2500);
        };
      } catch {
        reconnectTimer = setTimeout(connectWs, 3000);
      }
    };

    connectWs();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [profile.id]);

  const sendWsMessage = (msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  };

  // Loop automático de IA para partidas locais
  useEffect(() => {
    if (!localBattleState || localBattleState.status !== 'playing') return;
    const active = getActivePlayer(localBattleState);
    if (!active || !active.isBot) return;

    const timer = setTimeout(() => {
      const botAction = chooseBotAction(
        localBattleState,
        active.botDifficulty || 'normal'
      );
      if (!botAction) return;
      const res = applyBattleAction(localBattleState, botAction);
      if (res.valid) {
        setLocalBattleState(res.state);
        if (res.state.status === 'finished') {
          finalizeLocalMatch(res.state);
        }
      }
    }, 520);

    return () => clearTimeout(timer);
  }, [localBattleState]);

  const finalizeLocalMatch = (finalState: BattleState) => {
    const localPlayer = finalState.players.find((p) => p.id === profile.id);
    if (!localPlayer) return;

    const won = finalState.winnerIds.includes(profile.id);
    const updatedProfile = recordMatchOutcomeOnProfile(
      profile,
      finalState.rules.mode,
      won,
      localPlayer.stats.evolutionsPerformed,
      localPlayer.stats.extraMovesEarned
    );
    setProfile(updatedProfile);

    const replay: ReplayRecord = {
      matchId: finalState.matchId,
      timestamp: Date.now(),
      mode: finalState.rules.mode,
      stageId: finalState.rules.stageId,
      seed: finalState.seed,
      rules: finalState.rules,
      initialPlayers: finalState.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        teamId: p.teamId,
        monsterIds: p.monsters.map((m) => m.definitionId),
      })),
      actions: finalState.actionHistory,
      winnerIds: finalState.winnerIds,
      totalTurns: finalState.turnNumber,
    };
    const updatedReplays = saveReplayRecord(replay);
    setSavedReplays(updatedReplays);
  };

  const startLocalMatchWithConfig = (
    playerMonsters: string[],
    rules: MatchRulesConfig,
    botCount: number,
    botDifficulty: AIDifficulty
  ) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveRoom(null);
    setLastLocalSetup({ playerMonsters, rules, botCount, botDifficulty });

    const participants = [
      {
        id: profile.id,
        name: profile.name,
        avatarId: profile.avatarId,
        isBot: false,
        teamId: rules.mode === 'coop_boss' ? 1 : 0,
        monsterIds: playerMonsters,
      },
    ];

    const effectiveBots =
      rules.mode === 'coop_boss' ? Math.max(1, botCount) : Math.max(1, botCount);

    const usedMonsterOrFamilyIds = [...playerMonsters];
    const usedElements =
      rules.mode === 'classic_draft' || rules.selectionMode === 'classic_draft'
        ? (playerMonsters
            .map((id) => getMonsterById(id)?.element)
            .filter(Boolean) as string[])
        : [];

    for (let b = 1; b <= effectiveBots; b++) {
      const botMonsters = selectBotMonsters(
        botDifficulty,
        rules.monstersPerPlayer,
        Date.now() + b * 41,
        usedElements,
        usedMonsterOrFamilyIds
      );
      usedMonsterOrFamilyIds.push(...botMonsters);
      if (
        rules.mode === 'classic_draft' ||
        rules.selectionMode === 'classic_draft'
      ) {
        botMonsters.forEach((id) => {
          const el = getMonsterById(id)?.element;
          if (el && !usedElements.includes(el)) usedElements.push(el);
        });
      }
      participants.push({
        id: `bot_local_${b}`,
        name:
          rules.mode === 'training'
            ? 'Boneco de Treino'
            : `Guardião IA #${b}`,
        avatarId: `avatar_${(b % 6) + 1}`,
        isBot: rules.mode !== 'training',
        botDifficulty,
        teamId:
          rules.mode === 'coop_boss'
            ? 1
            : rules.mode === 'teams_2v2' || rules.mode === 'teams_3v3'
            ? b % 2
            : b,
        monsterIds: botMonsters,
      } as any);
    }

    const battle = createInitialBattleState(
      `local_${Date.now()}`,
      participants,
      rules
    );
    setLocalBattleState(battle);
    setScreen('battle');
    document.body.dataset.state = 'playing';
  };

  const startQuickBattle = () => {
    soundEngine.playUiClick();
    startLocalMatchWithConfig(
      ['ignix', 'bubblin'],
      DEFAULT_CLASSIC_RULES,
      1,
      'normal'
    );
  };

  const handleDispatchBattleAction = (action: GameAction) => {
    if (activeRoom && activeRoom.battleState) {
      sendWsMessage({
        type: 'GAME_ACTION',
        roomCode: activeRoom.roomCode,
        action,
      });
      return;
    }

    if (localBattleState) {
      const res = applyBattleAction(localBattleState, action);
      if (res.valid) {
        setLocalBattleState(res.state);
        if (res.state.status === 'finished') {
          finalizeLocalMatch(res.state);
        }
      } else if (res.reason) {
        setToastMessage(res.reason);
        setTimeout(() => setToastMessage(null), 2500);
      }
    }
  };

  const handleConfigureTraining = (patch: {
    fillMana?: boolean;
    addBerries?: boolean;
    healAll?: boolean;
  }) => {
    if (!localBattleState) return;
    const copy: BattleState = JSON.parse(JSON.stringify(localBattleState));
    const p = copy.players.find((pl) => pl.id === profile.id) || copy.players[0];
    if (patch.fillMana) {
      p.monsters.forEach((m) => {
        m.currentMana = 5;
      });
    }
    if (patch.addBerries) {
      p.berries += 4;
    }
    if (patch.healAll) {
      copy.players.forEach((pl) => {
        pl.hp = pl.maxHp;
      });
    }
    copy.version += 1;
    setLocalBattleState(copy);
  };

  const rootClasses = `${settings.reducedMotion ? 'reduced-motion' : ''} ${
    settings.highContrast ? 'high-contrast' : ''
  }`;

  const currentBattleState = activeRoom?.battleState || localBattleState;

  return (
    <div className={rootClasses}>
      {/* Notificação Flutuante para Erros/Avisos */}
      {toastMessage && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-rose-950 border border-rose-500 text-xs font-bold text-rose-100 shadow-2xl"
        >
          {toastMessage}
        </div>
      )}

      {/* TELA 1: TITLE SCREEN / MENU PRINCIPAL (Game Shell Architecture) */}
      {screen === 'title' && (
        <div className="relative min-h-screen w-full bg-[#070A12] text-slate-100 flex flex-col justify-between overflow-hidden">
          {/* Key Art Ilustrada com 40% de espaço negativo escuro à esquerda */}
          <div className="fixed inset-0 pointer-events-none z-0">
            <img
              src={assetUrl("/src/assets/images/title_key_art_1796607822040.jpg")}
              alt="Match Monsters Arena Key Art"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#070A12] via-[#070A12]/85 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070A12] via-transparent to-[#070A12]/70" />
          </div>

          {/* Barra Superior Discreta do Game Shell (Perfil e Acessibilidade) */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setMetaSection('profile');
                setScreen('meta');
              }}
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 cursor-pointer"
            >
              <MonsterPortraitSvg
                monsterId={profile.favoriteMonsters[0] || 'ignix'}
                size={36}
              />
              <div className="text-left">
                <div className="text-xs font-bold text-white">
                  {profile.name}
                </div>
                <div className="text-[11px] text-amber-300">
                  Nível {profile.level} · {profile.wins} Vitórias
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMetaSection('tutorial');
                  setScreen('meta');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Como Jogar
              </button>
              <button
                type="button"
                aria-label="Configurações"
                onClick={() => {
                  setMetaSection('settings');
                  setScreen('meta');
                }}
                className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Conteúdo Central: Emblema SVG Bespoke + CTAs Principais sobre espaço negativo */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              {/* Custom Inline SVG Title Lockup */}
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2">
                  <GemIconSvg category="fire" size={22} />
                  <GemIconSvg category="water" size={22} />
                  <GemIconSvg category="earth" size={22} />
                  <GemIconSvg category="electric" size={22} />
                  <GemIconSvg category="psychic" size={22} />
                  <GemIconSvg category="berry" size={22} />
                </div>

                <svg
                  viewBox="0 0 540 115"
                  className="w-full max-w-[500px] drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)]"
                  role="img"
                  aria-label="Match Monsters"
                >
                  <defs>
                    <linearGradient
                      id="mmGold"
                      x1="0%"
                      y1="0%"
                      x2="0%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="55%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#EA580C" />
                    </linearGradient>
                  </defs>
                  <text
                    x="4"
                    y="54"
                    fontFamily="Fredoka, sans-serif"
                    fontWeight="700"
                    fontSize="56"
                    fill="url(#mmGold)"
                    stroke="#090D16"
                    strokeWidth="8"
                    paintOrder="stroke fill"
                  >
                    MATCH
                  </text>
                  <text
                    x="4"
                    y="104"
                    fontFamily="Fredoka, sans-serif"
                    fontWeight="700"
                    fontSize="58"
                    fill="#F8FAFC"
                    stroke="#090D16"
                    strokeWidth="8"
                    paintOrder="stroke fill"
                  >
                    MONSTERS
                  </text>
                </svg>

                <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                  Duelos táticos Match-3 em tempo real. Combine gemas para carregar a mana dos seus monstros, colha frutas para evoluir suas criaturas e enfrente amigos ou chefes cooperativos.
                </p>
              </div>

              {/* Ações Principais de Jogo (<= 3 CTAs primários de partida) */}
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  data-start="true"
                  onClick={startQuickBattle}
                  className="px-7 py-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base flex items-center gap-2.5 shadow-[0_0_30px_rgba(245,158,11,0.35)] transition-transform hover:scale-[1.02] cursor-pointer"
                >
                  <Swords className="w-5 h-5" />
                  <span>Batalha Rápida (Duelo Clássico)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    if (localOnlyBuild) {
                      setToastMessage('Esta prévia é local: jogue contra a IA. Salas online precisam de um servidor.');
                      setTimeout(() => setToastMessage(null), 4500);
                      return;
                    }
                    setScreen('online_hub');
                  }}
                  className="px-6 py-4 rounded-2xl bg-slate-900/95 hover:bg-slate-800 border-2 border-sky-500/60 text-white font-display font-bold text-base flex items-center gap-2.5 cursor-pointer"
                >
                  <Users className="w-5 h-5 text-sky-400" />
                  <span>{localOnlyBuild ? 'Online indisponível nesta prévia' : 'Multiplayer Online (2–6 Jogadores)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setScreen('setup_local');
                  }}
                  className="px-5 py-4 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-emerald-400" />
                  <span>Modos, Equipes & Chefes</span>
                </button>
              </div>

              {/* Dock Secundário de Navegação Completa (Monstropédia, Torneios, Replays, Treino, Laboratório) */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen('monstropedia')}
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-amber-400" />
                  <span>Monstropédia (60 Formas)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMetaSection('tournaments');
                    setScreen('meta');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-emerald-400" />
                  <span>Torneios</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMetaSection('replays');
                    setScreen('meta');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-sky-400" />
                  <span>Replays & Ranking</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    startLocalMatchWithConfig(
                      ['ignix', 'bubblin'],
                      { ...DEFAULT_CLASSIC_RULES, mode: 'training' },
                      1,
                      'easy'
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-pink-400" />
                  <span>Treinamento</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('admin')}
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-purple-400" />
                  <span>Simulador & Editor</span>
                </button>
              </div>
            </div>

            {/* Vitrine Interativa dos Mascotes Elementais à Direita */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              <div className="p-5 rounded-3xl bg-slate-900/85 border border-slate-800 shadow-2xl space-y-4 w-full max-w-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>Sua Dupla Titular</span>
                  <span className="text-emerald-400">100% Gratuito</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {['ignix', 'infernox', 'bubblin', 'aquarion'].map((mId) => (
                    <div
                      key={mId}
                      className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col items-center"
                    >
                      <MonsterPortraitSvg
                        monsterId={mId}
                        size={60}
                        className="animate-float"
                      />
                      <span className="text-xs font-bold font-display text-white mt-1.5">
                        {mId.charAt(0).toUpperCase() + mId.slice(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Linha de Dica de Controles na margem inferior segura */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-5 text-xs text-slate-400">
            Toque ou Arraste Gemas Adjacentes · 4+ Peças = Jogada Extra · 4 Frutas = Evoluir ou Boost · Enter Inicia · Esc Pausa
          </div>
        </div>
      )}

      {/* TELA 2: CONFIGURAÇÃO LOCAL / LOBBY ONLINE */}
      {(screen === 'setup_local' ||
        screen === 'online_hub' ||
        screen === 'online_room') && (
        <LobbyAndSetupScreen
          modeType={
            screen === 'setup_local'
              ? 'local_setup'
              : screen === 'online_room'
              ? 'online_room'
              : 'online_hub'
          }
          localPlayerId={profile.id}
          localPlayerName={profile.name}
          colorblindMode={settings.colorblindMode}
          wsConnected={wsConnected}
          publicRooms={publicRooms}
          activeRoom={activeRoom}
          onBack={() => {
            if (activeRoom) {
              sendWsMessage({
                type: 'LEAVE_ROOM',
                roomCode: activeRoom.roomCode,
                playerId: profile.id,
              });
              setActiveRoom(null);
            }
            setScreen('title');
          }}
          onStartLocalMatch={startLocalMatchWithConfig}
          onCreateOnlineRoom={(isPrivate, maxPlayers, rules) => {
            sendWsMessage({
              type: 'CREATE_ROOM',
              playerId: profile.id,
              playerName: profile.name,
              avatarId: profile.avatarId,
              isPrivate,
              maxPlayers,
              rules,
            });
          }}
          onJoinOnlineRoom={(roomCode, asSpectator) => {
            sendWsMessage({
              type: 'JOIN_ROOM',
              roomCode,
              playerId: profile.id,
              playerName: profile.name,
              avatarId: profile.avatarId,
              asSpectator,
            });
          }}
          onUpdateOnlineMonsters={(monsterIds) => {
            if (!activeRoom) return;
            sendWsMessage({
              type: 'SELECT_MONSTERS',
              roomCode: activeRoom.roomCode,
              playerId: profile.id,
              monsterIds,
            });
          }}
          onUpdateOnlineRules={(rules, maxPlayers) => {
            if (!activeRoom) return;
            sendWsMessage({
              type: 'UPDATE_ROOM_RULES',
              roomCode: activeRoom.roomCode,
              playerId: profile.id,
              rules,
              maxPlayers,
            });
          }}
          onAddOnlineBot={(difficulty) => {
            if (!activeRoom) return;
            sendWsMessage({
              type: 'ADD_BOT',
              roomCode: activeRoom.roomCode,
              playerId: profile.id,
              difficulty,
            });
          }}
          onStartOnlineMatch={() => {
            if (!activeRoom) return;
            sendWsMessage({
              type: 'START_MATCH',
              roomCode: activeRoom.roomCode,
              playerId: profile.id,
            });
          }}
        />
      )}

      {/* TELA 3: ARENA DE BATALHA PRINCIPAL */}
      {screen === 'battle' && currentBattleState && (
        <BattleArenaScreen
          battleState={currentBattleState}
          serverClock={Boolean(activeRoom)}
          localPlayerId={profile.id}
          colorblindMode={settings.colorblindMode}
          muted={settings.muted}
          onToggleMute={() => {
            const next = { ...settings, muted: !settings.muted };
            setSettings(next);
            saveUserSettings(next);
          }}
          onDispatchAction={handleDispatchBattleAction}
          onLeaveMatch={() => {
            if (activeRoom) {
              sendWsMessage({
                type: 'LEAVE_ROOM',
                roomCode: activeRoom.roomCode,
                playerId: profile.id,
              });
              setActiveRoom(null);
            }
            setLocalBattleState(null);
            setScreen('title');
          }}
          onRematch={() => {
            if (activeRoom) {
              sendWsMessage({
                type: 'REQUEST_REMATCH',
                roomCode: activeRoom.roomCode,
                playerId: profile.id,
              });
            } else {
              startLocalMatchWithConfig(
                lastLocalSetup.playerMonsters,
                lastLocalSetup.rules,
                lastLocalSetup.botCount,
                lastLocalSetup.botDifficulty
              );
            }
          }}
          onConfigureTraining={handleConfigureTraining}
        />
      )}

      {/* TELA 4: MONSTROPÉDIA */}
      {screen === 'monstropedia' && (
        <MonstropediaScreen
          favoriteIds={profile.favoriteMonsters}
          colorblindMode={settings.colorblindMode}
          onToggleFavorite={(monsterId) => {
            const exists = profile.favoriteMonsters.includes(monsterId);
            const nextFavs = exists
              ? profile.favoriteMonsters.filter((id) => id !== monsterId)
              : [...profile.favoriteMonsters, monsterId];
            const nextProfile = { ...profile, favoriteMonsters: nextFavs };
            setProfile(nextProfile);
            savePlayerProfile(nextProfile);
          }}
          onQuickTestMonster={(monsterId) => {
            const second = monsterId === 'bubblin' ? 'ignix' : 'bubblin';
            startLocalMatchWithConfig(
              [monsterId, second],
              { ...DEFAULT_CLASSIC_RULES, mode: 'training' },
              1,
              'easy'
            );
          }}
          onBack={() => setScreen('title')}
        />
      )}

      {/* TELA 5: SIMULADOR DE BALANCEAMENTO & EDITOR ADMINISTRATIVO */}
      {screen === 'admin' && (
        <AdminAndSimulatorScreen
          onBack={() => setScreen('title')}
          onTestMonsterInTraining={(monsterId) => {
            const second = monsterId === 'bubblin' ? 'ignix' : 'bubblin';
            startLocalMatchWithConfig(
              [monsterId, second],
              { ...DEFAULT_CLASSIC_RULES, mode: 'training' },
              1,
              'easy'
            );
          }}
        />
      )}

      {/* TELA 6: CENTRAL DO INVOCADOR (PERFIL, RANKING, REPLAYS, TORNEIOS, TUTORIAL, CONFIGS) */}
      {screen === 'meta' && (
        <ProfileAndMetaScreen
          initialSection={metaSection}
          profile={profile}
          settings={settings}
          savedReplays={savedReplays}
          onUpdateProfileName={(newName) => {
            const cleaned = newName.trim().slice(0, 24) || profile.name;
            const next = { ...profile, name: cleaned };
            setProfile(next);
            savePlayerProfile(next);
          }}
          onUpdateSettings={(nextSettings) => {
            setSettings(nextSettings);
            saveUserSettings(nextSettings);
          }}
          onStartTournamentMatch={(_roundName, diff) => {
            startLocalMatchWithConfig(
              ['ignix', 'bubblin'],
              { ...DEFAULT_CLASSIC_RULES, mode: 'tournament' },
              1,
              diff
            );
          }}
          onStartInteractiveTutorialMatch={() => {
            startLocalMatchWithConfig(
              ['ignix', 'bubblin'],
              { ...DEFAULT_CLASSIC_RULES, mode: 'classic_duel' },
              1,
              'easy'
            );
          }}
          onBack={() => setScreen('title')}
        />
      )}
    </div>
  );
}
