import React, { useState } from 'react';
import {
  AIDifficulty,
  DEFAULT_CLASSIC_RULES,
  GameMode,
  MatchRulesConfig,
  SelectionMode,
} from '../core/rules/types';
import { getBaseMonsters, getMonsterById } from '../content/monsters/catalog';
import {
  getMonsterFamilyId,
  validateMultiplayerConfigFeasibility,
} from '../core/rules/selectionRules';
import {
  ANOMALIES_CATALOG,
  BOSSES_CATALOG,
  STAGES_CATALOG,
} from '../content/stages/stagesCatalog';
import { RoomState } from '../multiplayer/protocol';
import {
  ELEMENT_THEME,
  GemIconSvg,
  MonsterPortraitSvg,
} from '../components/MonsterArtwork';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Play,
  Shuffle,
  Sparkles,
  Users,
  Wifi,
} from 'lucide-react';

interface LobbyAndSetupScreenProps {
  modeType: 'local_setup' | 'online_hub' | 'online_room';
  localPlayerId: string;
  localPlayerName: string;
  colorblindMode: boolean;
  wsConnected: boolean;
  publicRooms: {
    roomCode: string;
    hostName: string;
    mode: GameMode;
    playerCount: number;
    maxPlayers: number;
    status: string;
  }[];
  activeRoom: RoomState | null;
  onBack: () => void;
  onStartLocalMatch: (
    playerMonsters: string[],
    rules: MatchRulesConfig,
    botCount: number,
    botDifficulty: AIDifficulty
  ) => void;
  onCreateOnlineRoom: (
    isPrivate: boolean,
    maxPlayers: number,
    rules: Partial<MatchRulesConfig>
  ) => void;
  onJoinOnlineRoom: (roomCode: string, asSpectator?: boolean) => void;
  onUpdateOnlineMonsters: (monsterIds: string[]) => void;
  onUpdateOnlineRules: (
    rules: Partial<MatchRulesConfig>,
    maxPlayers?: number
  ) => void;
  onAddOnlineBot: (difficulty: AIDifficulty) => void;
  onStartOnlineMatch: () => void;
}

export function LobbyAndSetupScreen({
  modeType,
  localPlayerId,
  colorblindMode,
  wsConnected,
  publicRooms,
  activeRoom,
  onBack,
  onStartLocalMatch,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onUpdateOnlineMonsters,
  onUpdateOnlineRules,
  onAddOnlineBot,
  onStartOnlineMatch,
}: LobbyAndSetupScreenProps) {
  const baseMonsters = getBaseMonsters();
  const [selectedMonsters, setSelectedMonsters] = useState<string[]>([
    'ignix',
    'bubblin',
  ]);
  const [rules, setRules] = useState<MatchRulesConfig>({
    ...DEFAULT_CLASSIC_RULES,
  });
  const [botCount, setBotCount] = useState(1);
  const [botDifficulty, setBotDifficulty] = useState<AIDifficulty>('normal');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const toggleSelectMonster = (mId: string) => {
    const def = getMonsterById(mId);
    if (!def) return;

    let next: string[];
    if (selectedMonsters.includes(mId)) {
      if (selectedMonsters.length <= 1) return;
      next = selectedMonsters.filter((id) => id !== mId);
    } else {
      // Regra clássica All Pick: 2 monstros de elementos diferentes (salvo se liberado nas regras personalizadas)
      if (!rules.allowSameElementInTeam) {
        const conflict = selectedMonsters.find(
          (id) => getMonsterById(id)?.element === def.element
        );
        if (conflict) {
          next = [
            ...selectedMonsters.filter((id) => id !== conflict),
            mId,
          ].slice(-rules.monstersPerPlayer);
          setSelectedMonsters(next);
          if (activeRoom) onUpdateOnlineMonsters(next);
          return;
        }
      }
      next = [...selectedMonsters, mId].slice(-rules.monstersPerPlayer);
    }

    setSelectedMonsters(next);
    if (activeRoom) {
      onUpdateOnlineMonsters(next);
    }
  };

  const handleRandomSelect = () => {
    const shuffled = [...baseMonsters].sort(() => Math.random() - 0.5);
    const chosen: string[] = [];
    const usedEl = new Set<string>();
    for (const m of shuffled) {
      if (!usedEl.has(m.element)) {
        chosen.push(m.id);
        usedEl.add(m.element);
        if (chosen.length >= rules.monstersPerPlayer) break;
      }
    }
    setSelectedMonsters(chosen);
    if (activeRoom) onUpdateOnlineMonsters(chosen);
  };

  const applyPreset = (
    preset: 'classic' | 'fast' | 'ffa' | 'coop' | 'chaos'
  ) => {
    let nextRules = { ...DEFAULT_CLASSIC_RULES };
    if (preset === 'fast') {
      nextRules = {
        ...DEFAULT_CLASSIC_RULES,
        initialHp: 55,
        turnTimeSeconds: 18,
        evolutionBerriesCost: 3,
      };
      setBotCount(1);
    } else if (preset === 'ffa') {
      nextRules = {
        ...DEFAULT_CLASSIC_RULES,
        mode: 'free_for_all',
        antiFocusProtectionEnabled: true,
      };
      setBotCount(3);
    } else if (preset === 'coop') {
      nextRules = {
        ...DEFAULT_CLASSIC_RULES,
        mode: 'coop_boss',
        bossId: 'boss_pyrothar',
      };
      setBotCount(1);
    } else if (preset === 'chaos') {
      nextRules = {
        ...DEFAULT_CLASSIC_RULES,
        mode: 'battle_royale',
        comboBonusEnabled: true,
        stageId: 'volcanic_caverns',
        anomalyIds: ['mana_surge', 'rapid_evolution'],
      };
      setBotCount(2);
    } else {
      setBotCount(1);
    }
    setRules(nextRules);
    if (activeRoom) {
      onUpdateOnlineRules(nextRules);
    }
  };

  const [filterElement, setFilterElement] = useState<string>('all');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBaseMonsters = baseMonsters.filter((m) => {
    if (filterElement !== 'all' && m.element !== filterElement) return false;
    if (filterRole !== 'all' && m.role !== filterRole) return false;
    if (
      searchQuery.trim() &&
      !m.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !m.ability.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // Análise automática de sinergia entre os 2 monstros selecionados (§24)
  const synergyNotes: string[] = [];
  if (selectedMonsters.length === 2) {
    const mA = getMonsterById(selectedMonsters[0]);
    const mB = getMonsterById(selectedMonsters[1]);
    if (mA && mB) {
      if (mA.element !== mB.element) {
        synergyNotes.push(
          `Cobertura Dual (${ELEMENT_THEME[mA.element].name} + ${ELEMENT_THEME[mB.element].name}): 2 cores do tabuleiro carregam sua equipe sem disputar a mesma mana.`
        );
      }
      const hasBerryGen = [mA, mB].some(
        (m) =>
          m.ability.effects.some((e) => e.type === 'add_berries') ||
          m.passive?.effects.some((e) => e.type === 'add_berries')
      );
      if (hasBerryGen) {
        synergyNotes.push(
          'Aceleração Evolutiva: Geração extra de Frutas permite evoluir ambos os aliados e habilitar Reforço (+4 Mana) mais cedo.'
        );
      }
      const hasManaTransfer = [mA, mB].some(
        (m) =>
          m.ability.effects.some(
            (e) => e.type === 'add_mana' && e.target === 'other_monster'
          ) ||
          m.passive?.effects.some(
            (e) => e.type === 'add_mana' && e.target === 'other_monster'
          )
      );
      if (hasManaTransfer) {
        synergyNotes.push(
          'Bateria de Mana Cruzada: Um aliado transfere mana diretamente para carregar a habilidade do parceiro.'
        );
      }
      if (synergyNotes.length < 2) {
        synergyNotes.push(
          `Combinação Tática (${mA.role} + ${mB.role}): equilibra pressão ofensiva e controle de ritmo de turno.`
        );
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-4 py-4 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>
          <div>
            <h1 className="text-xl font-bold font-display text-white">
              {modeType === 'online_room' && activeRoom
                ? `Lobby da Sala #${activeRoom.roomCode}`
                : modeType === 'online_hub'
                ? 'Multiplayer Online em Tempo Real'
                : 'Configurar Batalha & Selecionar Equipe'}
            </h1>
            <p className="text-xs text-slate-400">
              Escolha seus 2 monstros de elementos distintos, analise sinergias e configure as regras da arena
            </p>
          </div>
        </div>

        {modeType !== 'local_setup' && (
          <div className="flex items-center gap-2 text-xs">
            <Wifi
              className={`w-4 h-4 ${
                wsConnected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            />
            <span className="text-slate-300">
              {wsConnected
                ? 'Servidor Autoritativo Conectado'
                : 'Reconectando...'}
            </span>
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5 space-y-6">
        {/* SE ESTIVER NO HUB ONLINE (Criar Sala ou Entrar por Código) */}
        {modeType === 'online_hub' && !activeRoom && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h2 className="text-lg font-bold font-display text-white">
                Criar Nova Sala Autoritativa
              </h2>
              <p className="text-xs text-slate-400">
                Crie uma sala para 2 a 6 jogadores, compartilhe o código de convite com seus amigos ou adicione Bots.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onCreateOnlineRoom(false, 6, rules)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Criar Sala Pública (Até 6 Jogadores)
                </button>
                <button
                  type="button"
                  onClick={() => onCreateOnlineRoom(true, 2, rules)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                >
                  Criar Duelo Privado (Código)
                </button>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h2 className="text-lg font-bold font-display text-white">
                Entrar com Código de Convite
              </h2>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(e.target.value.toUpperCase())
                  }
                  placeholder="Ex: AB12CD"
                  maxLength={6}
                  aria-label="Código da Sala"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-sm uppercase text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (joinCodeInput.trim()) {
                      onJoinOnlineRoom(joinCodeInput.trim(), false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Entrar na Sala
                </button>
              </div>

              {publicRooms.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-bold text-slate-400">
                    Salas Públicas Abertas:
                  </div>
                  {publicRooms.map((r) => (
                    <div
                      key={r.roomCode}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-amber-300">
                          #{r.roomCode}
                        </span>{' '}
                        · Sala de {r.hostName} ({r.playerCount}/{r.maxPlayers})
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinOnlineRoom(r.roomCode, false)}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 font-bold text-white cursor-pointer"
                      >
                        Conectar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SE ESTIVER EM UMA SALA ONLINE ATIVA: Mostrar Participantes, Código e Bots */}
        {activeRoom && (
          <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase text-slate-400">
                  Código de Convite:
                </span>
                <span className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-700 font-mono text-base font-bold text-amber-300">
                  {activeRoom.roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `${window.location.origin}?room=${activeRoom.roomCode}`
                    );
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Link Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Link de Convite</span>
                    </>
                  )}
                </button>
              </div>

              {activeRoom.hostId === localPlayerId && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddOnlineBot('normal')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-sky-400" />
                    <span>+Adicionar Bot</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartOnlineMatch}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Iniciar Batalha Online</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {activeRoom.participants.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate">{p.name}</span>
                    {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <div className="flex items-center gap-1">
                    {p.selectedMonsters.map((mId) => (
                      <MonsterPortraitSvg key={mId} monsterId={mId} size={28} />
                    ))}
                  </div>
                  <div className="text-[10px] text-emerald-400">
                    {p.isBot ? 'Bot Pronto' : p.isConnected ? 'Online · Pronto' : 'Reconectando'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SELEÇÃO DE EQUIPE (2 MONSTROS) + REGRAS DA PARTIDA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Grade de 30 Monstros Base para Seleção */}
          <section className="lg:col-span-8 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold font-display text-white">
                  Sua Equipe Elemental ({selectedMonsters.length}/
                  {rules.monstersPerPlayer})
                </h2>
                <p className="text-xs text-slate-400">
                  Todos os 30 monstros iniciais estão liberados. No modo clássico, escolha 2 elementos diferentes.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRandomSelect}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-amber-300" />
                <span>Equipe Aleatória</span>
              </button>
            </div>

            {/* Slots da Equipe Selecionada (2 Slots Claramente Identificados — §24.1) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedMonsters.map((mId, idx) => {
                const def = getMonsterById(mId);
                if (!def) return null;
                const evo = def.evolution
                  ? getMonsterById(def.evolution.monsterId)
                  : null;
                return (
                  <div
                    key={mId}
                    className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center gap-3"
                  >
                    <MonsterPortraitSvg monsterId={def.id} size={54} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <span>
                          Slot #{idx + 1}: {def.name}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[9px] text-sky-300">
                          {def.role}
                        </span>
                        {evo && (
                          <span className="text-pink-400 font-normal truncate">
                            → {evo.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-amber-300 mt-0.5 flex items-center gap-1">
                        <GemIconSvg category={def.element} size={13} />
                        <span>
                          {def.ability.name} ({def.manaCost} Mana)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {def.ability.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Painel de Análise de Sinergia da Dupla (§24.2) */}
            {synergyNotes.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/40 text-xs space-y-1">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sinergia da Dupla Selecionada</span>
                </div>
                {synergyNotes.map((note, idx) => (
                  <div key={idx} className="text-[11px] text-slate-200">
                    • {note}
                  </div>
                ))}
              </div>
            )}

            {/* Filtros por Elemento, Função Estratégica e Busca (§24.1) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {(['all', 'fire', 'water', 'earth', 'electric', 'psychic'] as const).map(
                  (el) => (
                    <button
                      key={el}
                      type="button"
                      onClick={() => setFilterElement(el)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        filterElement === el
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300'
                      }`}
                    >
                      {el !== 'all' && <GemIconSvg category={el} size={13} />}
                      <span>
                        {el === 'all' ? 'Todos' : ELEMENT_THEME[el].name}
                      </span>
                    </button>
                  )
                )}
              </div>

              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                aria-label="Filtrar por Função"
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
              >
                <option value="all">Todas as Funções</option>
                <option value="Atacante">Atacante</option>
                <option value="Controle">Controle</option>
                <option value="Suporte">Suporte</option>
                <option value="Tanque">Tanque</option>
                <option value="Manipulador">Manipulador</option>
                <option value="Velocista">Velocista</option>
              </select>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar monstro ou habilidade..."
                className="flex-1 min-w-[160px] px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>

            {/* Grade Completa de 30 Espécies Iniciais (Estágio 1 — §19) */}
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {filteredBaseMonsters.map((m) => {
                const isPicked = selectedMonsters.includes(m.id);
                const theme = ELEMENT_THEME[m.element];
                const otherPlayersPicks = activeRoom
                  ? activeRoom.participants
                      .filter((p) => p.id !== localPlayerId && !p.isSpectator)
                      .flatMap((p) => p.selectedMonsters)
                  : [];
                const isTakenByOpponent =
                  !rules.allowMirrorMatches &&
                  otherPlayersPicks.some(
                    (oppId) =>
                      getMonsterFamilyId(oppId) === getMonsterFamilyId(m.id)
                  );
                const isElementLockedByDraft =
                  (rules.mode === 'classic_draft' ||
                    rules.selectionMode === 'classic_draft') &&
                  otherPlayersPicks.some(
                    (oppId) => getMonsterById(oppId)?.element === m.element
                  );
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isTakenByOpponent || isElementLockedByDraft}
                    onClick={() => toggleSelectMonster(m.id)}
                    title={
                      isTakenByOpponent
                        ? 'Espécie já escolhida por outro jogador na sala (sem espelhamento)'
                        : isElementLockedByDraft
                        ? 'Elemento já reservado pelo oponente no Draft 4 Elementos'
                        : `${m.name} (${theme.name})`
                    }
                    className={`p-2 rounded-xl border flex flex-col items-center text-center transition-all ${
                      isPicked
                        ? `${theme.borderColor} bg-amber-500/15 ring-2 ring-amber-400 cursor-pointer`
                        : isTakenByOpponent || isElementLockedByDraft
                        ? 'bg-slate-950/50 border-slate-900 opacity-40 cursor-not-allowed'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="w-full flex justify-between items-center">
                      <GemIconSvg
                        category={m.element}
                        size={14}
                        colorblindMode={colorblindMode}
                      />
                      <span className="text-[10px] font-mono text-slate-400">
                        {m.manaCost}M
                      </span>
                    </div>
                    <MonsterPortraitSvg monsterId={m.id} size={46} />
                    <span className="text-xs font-bold text-white mt-1 truncate w-full">
                      {m.name}
                    </span>
                    <span className="text-[9px] text-slate-400 truncate w-full">
                      {isTakenByOpponent
                        ? 'Em uso'
                        : isElementLockedByDraft
                        ? 'Cor bloqueada'
                        : m.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Painel Direito: Presets, Modo Normal vs Match Bonus, Cenário, IA e Botão Iniciar */}
          <aside className="lg:col-span-4 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold font-display text-white">
              Regras, Modo & Cenário
            </h2>

            {/* Predefinições Rápidas */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-400">
                Predefinições Rápidas:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'classic', label: 'Clássico 1v1' },
                  { id: 'fast', label: 'Rápida' },
                  { id: 'ffa', label: 'Todos contra Todos (4J)' },
                  { id: 'coop', label: 'Chefe Cooperativo' },
                  { id: 'chaos', label: 'Battle Royale Match Bonus' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id as any)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Separação Explícita: Modo Normal vs. Modo Match Bonus (§6) */}
            <div className="space-y-1.5 text-xs">
              <label className="block text-slate-400 font-semibold">
                Regra de Combinação (Normal vs. Match Bonus)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...rules, comboBonusEnabled: false };
                    setRules(next);
                    if (activeRoom) onUpdateOnlineRules(next);
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    !rules.comboBonusEnabled
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="font-bold text-white">Modo Normal</div>
                  <div className="text-[10px] mt-0.5 leading-snug">
                    4+ peças = +1 Jogada Extra (máx 1/turno). Sem cura/dano automático.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...rules, comboBonusEnabled: true };
                    setRules(next);
                    if (activeRoom) onUpdateOnlineRules(next);
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    rules.comboBonusEnabled
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="font-bold text-white">Modo Match Bonus</div>
                  <div className="text-[10px] mt-0.5 leading-snug">
                    4 = +1J · 5 = +1J e +5 PV · 6+ = +1J, +5 PV e 5 de dano.
                  </div>
                </button>
              </div>
            </div>

            {/* Seleção de Modo */}
            <div className="space-y-1 text-xs">
              <label className="block text-slate-400 font-semibold">
                Formato da Partida
              </label>
              <select
                value={rules.mode}
                onChange={(e) => {
                  const nextMode = e.target.value as GameMode;
                  setRules({
                    ...rules,
                    mode: nextMode,
                    selectionMode:
                      nextMode === 'classic_draft'
                        ? 'classic_draft'
                        : 'all_pick',
                    requireFourDistinctElementsInDuel:
                      nextMode === 'classic_draft',
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                <option value="classic_duel">
                  Duelo Clássico (1v1 · Sem Espécies Repetidas)
                </option>
                <option value="classic_draft">
                  Duelo Draft Clássico (1v1 · 4 Elementos Distintos)
                </option>
                <option value="free_for_all">
                  Todos contra Todos (3 a 6 Jogadores)
                </option>
                <option value="teams_2v2">Equipes 2 contra 2</option>
                <option value="teams_3v3">Equipes 3 contra 3</option>
                <option value="battle_royale">
                  Battle Royale (Pressão Progressiva)
                </option>
                <option value="coop_boss">
                  Cooperativo vs Chefe (Raid Boss)
                </option>
                <option value="training">Modo Treinamento Livre</option>
              </select>
              {(() => {
                const totalPlayers =
                  modeType === 'local_setup'
                    ? 1 + botCount
                    : activeRoom?.participants.filter((p) => !p.isSpectator)
                        .length || 2;
                const feasibility = validateMultiplayerConfigFeasibility(
                  totalPlayers,
                  rules
                );
                return (
                  <p
                    className={`text-[10px] pt-0.5 ${
                      feasibility.feasible
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {feasibility.feasible
                      ? `Regra de Seleção: ${
                          rules.mode === 'classic_draft'
                            ? '4 elementos distintos entre os 2 jogadores + sem espécies repetidas.'
                            : '2 elementos distintos por equipe + sem espécies repetidas entre jogadores.'
                        }`
                      : feasibility.reason}
                  </p>
                );
              })()}
            </div>

            {/* Seleção de Chefe se Modo Cooperativo */}
            {rules.mode === 'coop_boss' && (
              <div className="space-y-1 text-xs">
                <label className="block text-amber-300 font-semibold">
                  Chefe Cooperativo
                </label>
                <select
                  value={rules.bossId || 'boss_pyrothar'}
                  onChange={(e) =>
                    setRules({ ...rules, bossId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/50 text-white"
                >
                  {BOSSES_CATALOG.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.maxHp} PV)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Seleção de Cenário */}
            <div className="space-y-1 text-xs">
              <label className="block text-slate-400 font-semibold">
                Cenário da Arena
              </label>
              <select
                value={rules.stageId}
                onChange={(e) =>
                  setRules({ ...rules, stageId: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                {STAGES_CATALOG.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 pt-0.5">
                {
                  STAGES_CATALOG.find((s) => s.id === rules.stageId)
                    ?.ruleSummary
                }
              </p>
            </div>

            {/* Configurações de IA e Regras Extras */}
            {modeType === 'local_setup' && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">
                    Adversários IA
                  </label>
                  <select
                    value={botCount}
                    onChange={(e) => setBotCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value={1}>1 Adversário (Duelo)</option>
                    <option value={2}>2 Adversários (3J)</option>
                    <option value={3}>3 Adversários (4J)</option>
                    <option value={4}>4 Adversários (5J)</option>
                    <option value={5}>5 Adversários (6J)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Dificuldade da IA
                  </label>
                  <select
                    value={botDifficulty}
                    onChange={(e) =>
                      setBotDifficulty(e.target.value as AIDifficulty)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="easy">Fácil</option>
                    <option value="normal">Normal</option>
                    <option value="hard">Difícil</option>
                    <option value="expert">Especialista</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">
                  Vida Inicial (PV)
                </label>
                <input
                  type="number"
                  min={30}
                  max={250}
                  value={rules.initialHp}
                  onChange={(e) =>
                    setRules({ ...rules, initialHp: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Tempo por Ação (Padrão 25s)
                </label>
                <select
                  value={rules.turnTimeSeconds}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      turnTimeSeconds: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-white"
                >
                  <option value={10}>10s por ação (Blitz)</option>
                  <option value={15}>15s por ação (Rápido)</option>
                  <option value={25}>25s por ação (Oficial)</option>
                  <option value={40}>40s por ação (Tático)</option>
                  <option value={60}>60s por ação (Longo)</option>
                </select>
              </div>
            </div>

            {/* Botão Principal de Iniciar */}
            {modeType === 'local_setup' && (
              <button
                type="button"
                data-start="true"
                onClick={() =>
                  onStartLocalMatch(
                    selectedMonsters,
                    rules,
                    botCount,
                    botDifficulty
                  )
                }
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:brightness-110 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Iniciar Batalha Agora</span>
              </button>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
