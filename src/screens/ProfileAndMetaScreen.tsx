import React, { useEffect, useState } from 'react';
import {
  applyBattleAction,
  createInitialBattleState,
} from '../core/combat/battleEngine';
import { ReplayRecord } from '../multiplayer/protocol';
import {
  PlayerProfile,
  UserSettings,
} from '../persistence/storageAdapter';
import { MatchBoard } from '../components/MatchBoard';
import { MonsterPortraitSvg } from '../components/MonsterArtwork';
import {
  ArrowLeft,
  Award,
  FastForward,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trophy,
  User,
  Volume2,
} from 'lucide-react';

interface ProfileAndMetaScreenProps {
  initialSection:
    | 'profile'
    | 'leaderboard'
    | 'replays'
    | 'tournaments'
    | 'settings'
    | 'tutorial';
  profile: PlayerProfile;
  settings: UserSettings;
  savedReplays: ReplayRecord[];
  onUpdateProfileName: (newName: string) => void;
  onUpdateSettings: (next: UserSettings) => void;
  onStartTournamentMatch: (roundName: string, botDifficulty: 'normal' | 'hard' | 'expert') => void;
  onStartInteractiveTutorialMatch: () => void;
  onBack: () => void;
}

export function ProfileAndMetaScreen({
  initialSection,
  profile,
  settings,
  savedReplays,
  onUpdateProfileName,
  onUpdateSettings,
  onStartTournamentMatch,
  onStartInteractiveTutorialMatch,
  onBack,
}: ProfileAndMetaScreenProps) {
  const [section, setSection] = useState(initialSection);
  const [editingName, setEditingName] = useState(profile.name);
  const [leaderboard, setLeaderboard] = useState<
    { id: string; name: string; wins: number; matches: number; rating: number }[]
  >([]);

  // Estado do Visualizador de Replays Determinístico
  const [selectedReplay, setSelectedReplay] = useState<ReplayRecord | null>(
    savedReplays[0] || null
  );
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  // Estado do Torneio Eliminatório (8 participantes)
  const [tournamentRound, setTournamentRound] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((data) => {
        if (data?.leaderboard) {
          setLeaderboard(data.leaderboard);
        }
      })
      .catch(() => {});
  }, []);

  // Reconstruir o estado exato do replay no passo `replayStep` a partir da semente original
  const reconstructedReplayState = React.useMemo(() => {
    if (!selectedReplay) return null;
    let st = createInitialBattleState(
      selectedReplay.matchId,
      selectedReplay.initialPlayers,
      selectedReplay.rules,
      selectedReplay.seed
    );
    const limit = Math.min(replayStep, selectedReplay.actions.length);
    for (let i = 0; i < limit; i++) {
      const res = applyBattleAction(st, selectedReplay.actions[i]);
      st = res.state;
    }
    return st;
  }, [selectedReplay, replayStep]);

  useEffect(() => {
    if (!replayPlaying || !selectedReplay) return;
    if (replayStep >= selectedReplay.actions.length) {
      setReplayPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setReplayStep((s) => Math.min(selectedReplay.actions.length, s + 1));
    }, 650);
    return () => clearTimeout(timer);
  }, [replayPlaying, replayStep, selectedReplay]);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu Principal</span>
          </button>
          <h1 className="text-xl font-bold font-display text-white">
            Central do Invocador
          </h1>
        </div>

        {/* Navegação de Seções */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          {[
            { id: 'profile', label: 'Perfil & Conquistas', icon: User },
            { id: 'leaderboard', label: 'Ranking', icon: Trophy },
            { id: 'replays', label: 'Replays & Histórico', icon: History },
            { id: 'tournaments', label: 'Torneios', icon: Award },
            { id: 'tutorial', label: 'Tutorial', icon: Play },
            { id: 'settings', label: 'Configurações', icon: Volume2 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  section === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6">
        {/* SEÇÃO 1: PERFIL E CONQUISTAS */}
        {section === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center">
                  <MonsterPortraitSvg
                    monsterId={profile.favoriteMonsters[0] || 'ignix'}
                    size={64}
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-semibold text-amber-300">
                    Nível {profile.level} · {profile.title}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      aria-label="Nome do Jogador"
                      className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateProfileName(editingName)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Vitórias</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                    {profile.wins}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Derrotas</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-rose-400">
                    {profile.losses}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Melhor Série</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-300">
                    {profile.bestWinStreak}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white">
                Conquistas & Títulos Cosméticos
              </h2>
              <div className="space-y-2.5">
                {profile.achievements.map((ach) => {
                  const pct = Math.min(
                    100,
                    Math.round((ach.progress / ach.target) * 100)
                  );
                  return (
                    <div
                      key={ach.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <span>{ach.title}</span>
                          <span className="text-amber-300 font-normal">
                            · Título: {ach.rewardTitle}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {ach.description}
                        </p>
                        <div className="mt-2 h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-xs font-mono tabular-nums font-bold text-slate-300">
                        {ach.progress}/{ach.target}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SEÇÃO 2: RANKING COMPETITIVO */}
        {section === 'leaderboard' && (
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="text-lg font-bold font-display text-white">
              Placar Global de Invocadores
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2">Posição</th>
                  <th className="py-2">Jogador</th>
                  <th className="py-2">Vitórias</th>
                  <th className="py-2">Partidas</th>
                  <th className="py-2">Pontuação (Rating)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {leaderboard.map((entry, idx) => (
                  <tr key={entry.id}>
                    <td className="py-3 font-bold text-amber-400">#{idx + 1}</td>
                    <td className="py-3 font-sans font-bold text-white">
                      {entry.name}
                    </td>
                    <td className="py-3 text-emerald-400">{entry.wins}</td>
                    <td className="py-3 text-slate-300">{entry.matches}</td>
                    <td className="py-3 font-bold text-sky-300">
                      {entry.rating}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SEÇÃO 3: REPLAYS DETERMINÍSTICOS E HISTÓRICO */}
        {section === 'replays' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <aside className="lg:col-span-4 p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <h2 className="text-xs font-bold uppercase text-slate-400">
                Partidas Gravadas ({savedReplays.length})
              </h2>
              {savedReplays.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Conclua uma partida para gravar o replay determinístico automaticamente.
                </p>
              ) : (
                savedReplays.map((rep) => (
                  <button
                    key={rep.matchId}
                    type="button"
                    onClick={() => {
                      setSelectedReplay(rep);
                      setReplayStep(0);
                      setReplayPlaying(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-left text-xs cursor-pointer ${
                      selectedReplay?.matchId === rep.matchId
                        ? 'bg-slate-800 border-amber-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">
                      {rep.initialPlayers.map((p) => p.name).join(' vs ')}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {rep.actions.length} ações · Semente #{rep.seed}
                    </div>
                  </button>
                ))
              )}
            </aside>

            <section className="lg:col-span-8 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              {selectedReplay && reconstructedReplayState ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Inspeção de Replay · Ação {replayStep}/
                        {selectedReplay.actions.length}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Semente PRNG: {selectedReplay.seed} · Turno{' '}
                        {reconstructedReplayState.turnNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep(0);
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                        title="Reiniciar Replay"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep((s) => Math.max(0, s - 1));
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                        title="Ação Anterior"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplayPlaying((p) => !p)}
                        className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        {replayPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pausar</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Reproduzir</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep((s) =>
                            Math.min(selectedReplay.actions.length, s + 1)
                          );
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                        title="Próxima Ação"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {reconstructedReplayState.players.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                      >
                        <span className="font-bold">{p.name}</span>
                        <span className="font-mono text-emerald-400">
                          {p.hp}/{p.maxHp} PV · {p.berries} Frutas
                        </span>
                      </div>
                    ))}
                  </div>

                  <MatchBoard
                    board={reconstructedReplayState.board}
                    isInteractive={false}
                    colorblindMode={settings.colorblindMode}
                    invalidSwapPair={null}
                    hintPair={null}
                    onSwapAttempt={() => {}}
                  />
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-slate-400">
                  Selecione um replay à esquerda para inspecionar passo a passo.
                </div>
              )}
            </section>
          </div>
        )}

        {/* SEÇÃO 4: TORNEIOS ELIMINATÓRIOS */}
        {section === 'tournaments' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
            <div>
              <h2 className="text-xl font-bold font-display text-white">
                Copa Elemental Match Monsters (Chave Eliminatória)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Vença as 3 rodadas sucessivas contra desafiantes de dificuldade crescente para conquistar o troféu.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  round: 1 as const,
                  title: 'Quartas de Final',
                  opponent: 'Guardião das Brasas (IA Normal)',
                  diff: 'normal' as const,
                },
                {
                  round: 2 as const,
                  title: 'Semifinal',
                  opponent: 'Oráculo das Marés (IA Difícil)',
                  diff: 'hard' as const,
                },
                {
                  round: 3 as const,
                  title: 'Grande Final',
                  opponent: 'Arquiteto Astral (IA Especialista)',
                  diff: 'expert' as const,
                },
              ].map((r) => (
                <div
                  key={r.round}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    tournamentRound === r.round
                      ? 'bg-slate-800/90 border-amber-400'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold uppercase text-amber-300">
                    Rodada {r.round} · {r.title}
                  </div>
                  <div className="text-sm font-bold text-white">
                    {profile.name} vs {r.opponent}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTournamentRound(
                        Math.min(3, r.round + 1) as 1 | 2 | 3
                      );
                      onStartTournamentMatch(r.title, r.diff);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Iniciar Partida da {r.title}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SEÇÃO 5: TUTORIAL INTERATIVO E REGRAS */}
        {section === 'tutorial' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 max-w-3xl mx-auto">
            <h2 className="text-xl font-bold font-display text-white">
              Como Jogar Match Monsters
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-bold text-amber-300">
                  1. Duas Jogadas e Combos Extras
                </div>
                <p>
                  Você começa seu turno com 2 jogadas. Alinhar 4 peças concede +1 jogada extra; 5 peças também cura +5 PV; 6+ peças cura +5 PV e causa 5 de dano!
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-bold text-sky-300">
                  2. Mana, Efeitos Secundários e Passivas
                </div>
                <p>
                  Combinar gemas do elemento dos seus monstros carrega a barra de mana deles. Ao encher, a habilidade primária e o efeito secundário disparam automaticamente!
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-bold text-pink-300">
                  3. Frutas, Evolução e Boost
                </div>
                <p>
                  Combine Frutas rosas. Com 4 frutas e 1 jogada, você evolui seu monstro para uma forma superior ou aplica Boost (+4 Mana).
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-bold text-emerald-300">
                  4. Reserva de Vida Compartilhada
                </div>
                <p>
                  No modo clássico cada jogador começa com 80 PV (+5 PV para quem joga em segundo). Reduza a vida adversária a 0 para vencer!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartInteractiveTutorialMatch}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Jogar Partida Guiada de Tutorial</span>
            </button>
          </div>
        )}

        {/* SEÇÃO 6: CONFIGURAÇÕES E ACESSIBILIDADE */}
        {section === 'settings' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 max-w-2xl mx-auto">
            <h2 className="text-lg font-bold font-display text-white">
              Acessibilidade, Áudio e Preferências
            </h2>

            <div className="space-y-4 text-xs">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <div>
                  <div className="font-bold text-white">
                    Modo para Daltonismo (Símbolos Geométricos nas Gemas)
                  </div>
                  <div className="text-slate-400">
                    Exibe indicadores ▲ ◆ ■ ★ ◉ ♥ em todas as gemas e elementos.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.colorblindMode}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      colorblindMode: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <div>
                  <div className="font-bold text-white">Alto Contraste</div>
                  <div className="text-slate-400">
                    Aumenta o contraste visual das peças e barras de vida.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      highContrast: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <div>
                  <div className="font-bold text-white">
                    Redução de Movimento
                  </div>
                  <div className="text-slate-400">
                    Simplifica animações de evolução, partículas e transições.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      reducedMotion: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-amber-500"
                />
              </label>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between font-bold text-white">
                  <span>Volume Geral dos Efeitos Sonoros</span>
                  <span className="font-mono">{settings.sfxVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.sfxVolume}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      sfxVolume: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
