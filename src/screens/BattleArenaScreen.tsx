import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveStatus,
  BattleState,
  BoardCoord,
  ElementType,
  GameAction,
  MonsterDefinition,
  MonsterInstance,
  StatusType,
} from '../core/rules/types';
import {
  findAllValidSwaps,
  isValidSwap,
} from '../core/board/boardEngine';
import {
  computeMonsterCalculations,
  getActivePlayer,
  getEffectiveBoostCost,
  getEffectiveEvolutionCost,
} from '../core/combat/battleEngine';
import { getStageById } from '../content/stages/stagesCatalog';
import { getMonsterById } from '../content/monsters/catalog';
import {
  evaluateEvolutionPairMath,
  evaluateMonsterMathBalance,
} from '../core/balance/mathBalanceEngine';
import { MatchBoard } from '../components/MatchBoard';
import { MonsterBattleCard } from '../components/MonsterBattleCard';
import { AbilityLifecyclePanel } from '../components/AbilityLifecyclePanel';
import { useResolutionPlayback } from '../ui/useResolutionPlayback';
import { actionSecondsRemaining } from '../ui/actionClock';
import {
  ActionJewelSvg,
  ELEMENT_THEME,
  GemIconSvg,
  MonsterPortraitSvg,
} from '../components/MonsterArtwork';
import { soundEngine } from '../audio/soundEngine';
import {
  ArrowLeft,
  Calculator,
  Clock,
  Download,
  FastForward,
  Flame,
  History,
  Info,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

interface BattleArenaScreenProps {
  battleState: BattleState;
  serverClock?: boolean;
  localPlayerId: string;
  colorblindMode: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onDispatchAction: (action: GameAction) => void;
  onLeaveMatch: () => void;
  onRematch: () => void;
  onConfigureTraining?: (patch: {
    fillMana?: boolean;
    addBerries?: boolean;
    healAll?: boolean;
  }) => void;
}

interface StatusMetadata {
  label: string;
  shortLabel: string;
  categoryLabel: string;
  icon: string;
  badgeClass: string;
  explain: (value: number, duration: number, unit?: string) => string;
}

const STATUS_META: Record<StatusType, StatusMetadata> = {
  burn: {
    label: 'Queimadura',
    shortLabel: 'QUEIM',
    categoryLabel: 'Dano Periódico (DoT)',
    icon: '🔥',
    badgeClass: 'bg-orange-950/90 border-orange-500/70 text-orange-200',
    explain: (val, dur, unit) =>
      `Causa ${val} de dano de Fogo por ${
        unit === 'valid_moves' ? 'jogada realizada' : 'início de turno'
      } durante mais ${dur} ${unit === 'valid_moves' ? 'jogada(s)' : 'turno(s)'}.`,
  },
  poison: {
    label: 'Veneno',
    shortLabel: 'VEN',
    categoryLabel: 'Dano Periódico (DoT)',
    icon: '☠️',
    badgeClass: 'bg-purple-950/90 border-purple-500/70 text-purple-200',
    explain: (val, dur) =>
      `Drena ${val} PV diretamente no início de cada turno do alvo por mais ${dur} turno(s).`,
  },
  regen: {
    label: 'Regeneração',
    shortLabel: 'REGEN',
    categoryLabel: 'Cura Periódica (HoT)',
    icon: '💚',
    badgeClass: 'bg-emerald-950/90 border-emerald-500/70 text-emerald-200',
    explain: (val, dur) =>
      `Restaura ${val} PV automaticamente no início de cada turno por mais ${dur} turno(s).`,
  },
  shield: {
    label: 'Escudo',
    shortLabel: 'ESC',
    categoryLabel: 'Proteção (Buff)',
    icon: '🛡️',
    badgeClass: 'bg-sky-950/90 border-sky-500/70 text-sky-200',
    explain: (val) =>
      `Absorve os próximos ${val} pontos de dano direto antes de afetar a barra de vida.`,
  },
  thorns: {
    label: 'Espinhos',
    shortLabel: 'ESP',
    categoryLabel: 'Contra-Ataque (Buff)',
    icon: '🌵',
    badgeClass: 'bg-teal-950/90 border-teal-500/70 text-teal-200',
    explain: (val, dur) =>
      `Reflete ${val} de dano de volta ao atacante sempre que receber dano direto (${dur}t restantes).`,
  },
  damage_reduction: {
    label: 'Redução de Dano',
    shortLabel: 'PROT',
    categoryLabel: 'Mitigação (Buff)',
    icon: '🔰',
    badgeClass: 'bg-cyan-950/90 border-cyan-500/70 text-cyan-200',
    explain: (val, dur) =>
      `Reduz o dano direto recebido em ${val}% durante ${dur} turno(s).`,
  },
  damage_amp: {
    label: 'Amplificação de Dano',
    shortLabel: 'AMP',
    categoryLabel: 'Fortalecimento (Buff)',
    icon: '⚔️',
    badgeClass: 'bg-amber-950/90 border-amber-500/70 text-amber-200',
    explain: (val, dur) =>
      `Aumenta o dano causado por habilidades em +${val}% durante ${dur} turno(s).`,
  },
  curse: {
    label: 'Maldição',
    shortLabel: 'MALD',
    categoryLabel: 'Vulnerabilidade (Debuff/DoT)',
    icon: '👁️',
    badgeClass: 'bg-fuchsia-950/90 border-fuchsia-500/70 text-fuchsia-200',
    explain: (val, dur) =>
      `Aumenta o dano recebido em +25% e causa ${val} de dano psíquico por ${dur} turno(s).`,
  },
  anti_heal: {
    label: 'Corta-Cura',
    shortLabel: 'CURA-',
    categoryLabel: 'Redução de Cura (Debuff)',
    icon: '🩸',
    badgeClass: 'bg-rose-950/90 border-rose-500/70 text-rose-200',
    explain: (val, dur) =>
      `Reduz toda cura recebida pelo alvo em -${val}% durante ${dur} turno(s).`,
  },
  sleep: {
    label: 'Sono',
    shortLabel: 'SONO',
    categoryLabel: 'Controle de Grupo (CC)',
    icon: '💤',
    badgeClass: 'bg-indigo-950/90 border-indigo-500/70 text-indigo-200',
    explain: (val, dur) =>
      `Bloqueia ${val} pedra(s) de ação no início do turno por ${dur} turno(s) (mínimo de 1 jogada garantida).`,
  },
  stun: {
    label: 'Atordoamento',
    shortLabel: 'STUN',
    categoryLabel: 'Controle de Grupo (CC)',
    icon: '💫',
    badgeClass: 'bg-rose-950/90 border-rose-500/70 text-rose-200',
    explain: (val, dur) =>
      `Bloqueia ${val} pedra(s) de ação do alvo por ${dur} turno(s).`,
  },
  silence: {
    label: 'Silêncio',
    shortLabel: 'SIL',
    categoryLabel: 'Controle de Grupo (CC)',
    icon: '🔇',
    badgeClass: 'bg-slate-900 border-rose-400/70 text-rose-200',
    explain: (_val, dur) =>
      `Impede a conjuração automática de habilidades quando a mana enche durante ${dur} turno(s).`,
  },
  mana_block: {
    label: 'Bloqueio de Mana',
    shortLabel: 'BLQ-M',
    categoryLabel: 'Negação de Recurso (Debuff)',
    icon: '🚫',
    badgeClass: 'bg-rose-950/90 border-rose-500/70 text-rose-200',
    explain: (_val, dur) =>
      `Impede que os monstros recebam mana de combinações no tabuleiro por ${dur} turno(s).`,
  },
  mana_drain: {
    label: 'Dreno de Mana',
    shortLabel: 'DRN-M',
    categoryLabel: 'Enfraquecimento (Debuff)',
    icon: '🌀',
    badgeClass: 'bg-purple-950/90 border-purple-500/70 text-purple-200',
    explain: (val, dur) =>
      `Reduz cada ganho de mana elemental em -${val} durante ${dur} turno(s).`,
  },
  evasion: {
    label: 'Evasão',
    shortLabel: 'EVA',
    categoryLabel: 'Esquiva (Buff)',
    icon: '💨',
    badgeClass: 'bg-sky-950/90 border-sky-400/70 text-sky-200',
    explain: (_val, dur) =>
      `Esquiva completamente do próximo ataque direto recebido (${dur}t restantes).`,
  },
  confusion: {
    label: 'Confusão',
    shortLabel: 'CONF',
    categoryLabel: 'Controle de Grupo (CC)',
    icon: '🌀',
    badgeClass: 'bg-pink-950/90 border-pink-500/70 text-pink-200',
    explain: (val, dur) =>
      `Perturba a canalização elemental (${val}) por ${dur} turno(s).`,
  },
  immunity: {
    label: 'Imunidade',
    shortLabel: 'IMUNE',
    categoryLabel: 'Proteção Absoluta (Buff)',
    icon: '✨',
    badgeClass: 'bg-amber-950/90 border-amber-500/70 text-amber-200',
    explain: (_val, dur) =>
      `Ignora dano direto recebido durante ${dur} turno(s).`,
  },
  charge: {
    label: 'Carga Elemental',
    shortLabel: 'CARGA',
    categoryLabel: 'Acúmulo (Especial)',
    icon: '⚡',
    badgeClass: 'bg-amber-950/90 border-amber-500/70 text-amber-200',
    explain: (val) =>
      `Acumula ${val} carga(s) que amplificam o próximo disparo da habilidade.`,
  },
};

export function BattleArenaScreen({
  battleState,
  serverClock = false,
  localPlayerId,
  colorblindMode,
  muted,
  onToggleMute,
  onDispatchAction,
  onLeaveMatch,
  onRematch,
  onConfigureTraining,
}: BattleArenaScreenProps) {
  const [inspectedSheet, setInspectedSheet] = useState<{
    def: MonsterDefinition;
    instance: MonsterInstance;
    isOwner: boolean;
  } | null>(null);
  const [sheetLevelTab, setSheetLevelTab] = useState<1 | 2 | 3>(1);

  const [inspectedStatus, setInspectedStatus] = useState<{
    status: ActiveStatus;
    ownerName: string;
  } | null>(null);
  const [isPausedModalOpen, setIsPausedModalOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [logFilter, setLogFilter] = useState<
    'all' | 'mana' | 'abilities' | 'combat' | 'turns'
  >('all');
  const [detailedAuditLog, setDetailedAuditLog] = useState(true);
  const [animSpeed, setAnimSpeed] = useState<'normal' | 'fast' | 'reduced'>(
    'normal'
  );

  const [invalidSwapPair, setInvalidSwapPair] = useState<
    [BoardCoord, BoardCoord] | null
  >(null);
  const [hintPair, setHintPair] = useState<[BoardCoord, BoardCoord] | null>(
    null
  );
  const [clock, setClock] = useState<{ id: string; seconds: number }>();
  const timeoutSent = useRef<string | undefined>(undefined);

  // Estados visuais para animações explicativas (§18)
  const [floatingFeedback, setFloatingFeedback] = useState<{
    id: string;
    text: string;
    subtext?: string;
    colorClass: string;
  } | null>(null);
  const [manaParticle, setManaParticle] = useState<{
    id: string;
    side: 'left' | 'right';
    label: string;
    element: ElementType | 'berry';
  } | null>(null);
  const [activeProjectile, setActiveProjectile] = useState<{
    id: string;
    direction: 'ltr' | 'rtl';
    color: string;
  } | null>(null);
  const [castingMonsterId, setCastingMonsterId] = useState<string | null>(null);
  const [passiveMonsterId, setPassiveMonsterId] = useState<string | null>(null);
  const [hitSide, setHitSide] = useState<'left' | 'right' | null>(null);

  const activePlayer = getActivePlayer(battleState);
  const localPlayer =
    battleState.players.find((p) => p.id === localPlayerId) ||
    battleState.players[0];
  const isMyTurn =
    battleState.status === 'playing' && activePlayer.id === localPlayer.id;

  // Reprodução temporizada da resolução (combinações, cascatas, habilidades)
  const playbackSpeed =
    animSpeed === 'reduced' ? 0 : animSpeed === 'fast' ? 1.6 : 1;
  const playback = useResolutionPlayback(
    battleState,
    localPlayer.id,
    playbackSpeed,
    battleState.rules.comboBonusEnabled
  );

  const opponents = battleState.players.filter((p) => p.id !== localPlayer.id);
  const primaryOpponent =
    opponents.find((o) => o.id === localPlayer.selectedTargetId) ||
    opponents[0];

  const stage = getStageById(battleState.rules.stageId);
  const evoCost = getEffectiveEvolutionCost(battleState);
  const boostCost = getEffectiveBoostCost(battleState);

  // Sincronizar dataset.state para testes e acessibilidade
  useEffect(() => {
    if (battleState.status === 'finished') {
      document.body.dataset.state = 'gameover';
    } else if (isPausedModalOpen) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [battleState.status, isPausedModalOpen]);

  // Atalho de teclado Escape ou P para fechar modais ou pausar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (inspectedSheet) {
          setInspectedSheet(null);
        } else if (inspectedStatus) {
          setInspectedStatus(null);
        } else if (isHistoryDrawerOpen) {
          setIsHistoryDrawerOpen(false);
        } else if (battleState.status === 'playing' && e.key !== 'Escape') {
          setIsPausedModalOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    inspectedSheet,
    inspectedStatus,
    isHistoryDrawerOpen,
    battleState.status,
  ]);

  // Cronômetro autoritativo de 25 segundos POR JOGADA (ActionWindow — §30)
  // Só reinicia quando actionWindowId muda (início de turno ou após uma ação manual válida concluir)
  const currentActionWindowId =
    battleState.actionWindow?.actionWindowId ||
    `t${battleState.turnNumber}_m${battleState.movesRemaining}`;

  useEffect(() => {
    setHintPair(null);
  }, [currentActionWindowId]);

  const turnSeconds = battleState.rules.turnTimeSeconds;
  const serverDeadline = battleState.actionWindow?.deadlineAt;
  const timeLeft = clock?.id === currentActionWindowId
    ? clock.seconds
    : serverClock && serverDeadline !== undefined
      ? actionSecondsRemaining(serverDeadline, Date.now(), turnSeconds)
      : turnSeconds;

  useEffect(() => {
    if (
      battleState.status !== 'playing' ||
      (!serverClock && isPausedModalOpen) ||
      battleState.rules.mode === 'training' ||
      turnSeconds <= 0
    ) return;

    if (serverClock && serverDeadline !== undefined) {
      // The server consumes expired actions. The client only displays its deadline.
      const tick = () => setClock({
        id: currentActionWindowId,
        seconds: actionSecondsRemaining(serverDeadline, Date.now(), turnSeconds),
      });
      tick();
      const timer = setInterval(tick, 200);
      return () => clearInterval(timer);
    }

    // A new action window gets its own full interval. Pause keeps the local clock value.
    const timer = setInterval(() => {
      setClock(prev => ({
        id: currentActionWindowId,
        seconds: Math.max(0, (prev?.id === currentActionWindowId ? prev.seconds : turnSeconds) - 1),
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [
    battleState.status, battleState.rules.mode, turnSeconds, isPausedModalOpen,
    currentActionWindowId, serverClock, serverDeadline,
  ]);

  useEffect(() => {
    if (
      serverClock || !isMyTurn || timeLeft > 0 || isPausedModalOpen ||
      battleState.rules.mode === 'training' || turnSeconds <= 0 ||
      timeoutSent.current === currentActionWindowId
    ) return;
    timeoutSent.current = currentActionWindowId;
    onDispatchAction({
      type: 'END_TURN_TIMEOUT',
      actionId: `timeout_${localPlayer.id}_${currentActionWindowId}`,
      playerId: localPlayer.id,
    });
  }, [
    serverClock, isMyTurn, timeLeft, isPausedModalOpen, battleState.rules.mode,
    turnSeconds, currentActionWindowId, localPlayer.id, onDispatchAction,
  ]);

  // Animações explicativas de gameplay (§18) baseadas nos eventos mais recentes do turno
  useEffect(() => {
    const logs = battleState.combatLog;
    if (logs.length === 0) return;

    const recentLogs = logs.slice(-5);
    const lastLog = logs[logs.length - 1];

    // Verificar ganho de mana ou frutas para lançar partículas do tabuleiro até o monstro destinatário real
    const manaOrBerryLog = [...recentLogs]
      .reverse()
      .find((l) => l.type === 'mana_gain' || l.type === 'berry_gain');
    if (manaOrBerryLog) {
      const recipientId =
        manaOrBerryLog.recipientPlayerId || manaOrBerryLog.actorId;
      const isLocalRecipient = recipientId === localPlayer.id;
      const isBerry = manaOrBerryLog.type === 'berry_gain';
      setManaParticle({
        id: manaOrBerryLog.id,
        side: isLocalRecipient ? 'left' : 'right',
        label: isBerry
          ? `+${manaOrBerryLog.amount || 1} Fruta(s)`
          : `+${manaOrBerryLog.amount || 3} Mana`,
        element: (manaOrBerryLog.element as ElementType | 'berry') || 'fire',
      });
      const t = setTimeout(() => setManaParticle(null), 650);
      return () => clearTimeout(t);
    }

    // Verificar ativação de habilidade para destacar o monstro lançador e disparar projétil
    const castLog = [...recentLogs]
      .reverse()
      .find((l) => l.type === 'ability_cast');
    if (castLog) {
      const isLocalCaster = castLog.actorId === localPlayer.id;
      const casterPlayer = isLocalCaster ? localPlayer : primaryOpponent;
      if (casterPlayer) {
        const matchedMonster = casterPlayer.monsters.find((m) => {
          const d = getMonsterById(m.definitionId);
          return d && castLog.message.includes(d.name);
        });
        if (matchedMonster) {
          setCastingMonsterId(matchedMonster.instanceId);
          setTimeout(() => setCastingMonsterId(null), 700);
        }
      }
      setActiveProjectile({
        id: castLog.id,
        direction: isLocalCaster ? 'ltr' : 'rtl',
        color: isLocalCaster ? '#F59E0B' : '#F43F5E',
      });
      setTimeout(() => setActiveProjectile(null), 550);
    }

    // Verificar passiva acionada
    const passiveLog = [...recentLogs]
      .reverse()
      .find((l) => l.type === 'passive_triggered');
    if (passiveLog) {
      const owner =
        passiveLog.actorId === localPlayer.id ? localPlayer : primaryOpponent;
      const matched = owner?.monsters.find((m) => {
        const d = getMonsterById(m.definitionId);
        return d?.passive && passiveLog.message.includes(d.passive.name);
      });
      if (matched) {
        setPassiveMonsterId(matched.instanceId);
        setTimeout(() => setPassiveMonsterId(null), 700);
      }
    }

    if (lastLog.type === 'damage' && lastLog.amount) {
      soundEngine.playDamage();
      const targetIsLocal = lastLog.targetId === localPlayer.id;
      setHitSide(targetIsLocal ? 'left' : 'right');
      setTimeout(() => setHitSide(null), 450);
      setFloatingFeedback({
        id: lastLog.id,
        text: `-${lastLog.amount} PV`,
        subtext: lastLog.message,
        colorClass: 'text-rose-400 border-rose-500/60',
      });
    } else if (lastLog.type === 'heal' && lastLog.amount) {
      soundEngine.playHeal();
      setFloatingFeedback({
        id: lastLog.id,
        text: `+${lastLog.amount} PV`,
        subtext: lastLog.message,
        colorClass: 'text-emerald-400 border-emerald-500/60',
      });
    } else if (lastLog.type === 'ability_cast') {
      soundEngine.playAbilityCast();
      setFloatingFeedback({
        id: lastLog.id,
        text: lastLog.message,
        colorClass: 'text-amber-300 border-amber-400/60',
      });
    } else if (
      lastLog.type === 'extra_move' ||
      lastLog.type === 'match_bonus'
    ) {
      soundEngine.playExtraMove();
      setFloatingFeedback({
        id: lastLog.id,
        text:
          lastLog.type === 'match_bonus'
            ? 'MATCH BONUS ATIVADO!'
            : '+1 JOGADA EXTRA!',
        subtext: lastLog.message,
        colorClass: 'text-sky-300 border-sky-400/60',
      });
    } else if (lastLog.type === 'evolve') {
      soundEngine.playEvolve();
      setFloatingFeedback({
        id: lastLog.id,
        text: 'EVOLUÇÃO COMPLETA!',
        subtext: lastLog.message,
        colorClass: 'text-pink-400 border-pink-400/60',
      });
    } else if (lastLog.type === 'timer_expired') {
      setFloatingFeedback({
        id: lastLog.id,
        text: 'TEMPO ESGOTADO!',
        subtext: lastLog.message,
        colorClass: 'text-rose-400 border-rose-500/70',
      });
    } else if (lastLog.type === 'game_over') {
      if (battleState.winnerIds.includes(localPlayer.id)) {
        soundEngine.playVictory();
      } else {
        soundEngine.playDefeat();
      }
    }
  }, [battleState.version]);

  const handleSwapAttempt = (from: BoardCoord, to: BoardCoord) => {
    if (!isMyTurn) return;
    setHintPair(null);

    if (!isValidSwap(battleState.board, from, to)) {
      soundEngine.playInvalidSwap();
      setInvalidSwapPair([from, to]);
      setTimeout(() => setInvalidSwapPair(null), 360);
      return;
    }

    soundEngine.playSwap();
    onDispatchAction({
      type: 'SWAP_GEMS',
      actionId: `swap_${localPlayer.id}_v${battleState.version}_${Date.now()}`,
      playerId: localPlayer.id,
      from,
      to,
    });
  };

  const handleEvolve = (monsterIndex: number) => {
    if (!isMyTurn) return;
    onDispatchAction({
      type: 'EVOLVE_MONSTER',
      actionId: `evo_${localPlayer.id}_m${monsterIndex}_v${battleState.version}`,
      playerId: localPlayer.id,
      monsterIndex,
    });
  };

  const handleBoost = (monsterIndex: number) => {
    if (!isMyTurn) return;
    onDispatchAction({
      type: 'BOOST_MONSTER',
      actionId: `boost_${localPlayer.id}_m${monsterIndex}_v${battleState.version}`,
      playerId: localPlayer.id,
      monsterIndex,
    });
  };

  const handleSelectTarget = (targetPlayerId: string) => {
    onDispatchAction({
      type: 'SELECT_TARGET',
      actionId: `target_${localPlayer.id}_${targetPlayerId}_v${battleState.version}`,
      playerId: localPlayer.id,
      targetPlayerId,
    });
  };

  const handleShowHint = () => {
    const valid = findAllValidSwaps(battleState.board);
    if (valid.length > 0) {
      soundEngine.playUiClick();
      setHintPair([valid[0].from, valid[0].to]);
    }
  };

  const handleInspectMonster = (
    def: MonsterDefinition,
    instance: MonsterInstance,
    isOwner: boolean
  ) => {
    soundEngine.playUiClick();
    setSheetLevelTab(1);
    setInspectedSheet({ def, instance, isOwner });
  };

  const cycleAnimSpeed = () => {
    setAnimSpeed((prev) =>
      prev === 'normal' ? 'fast' : prev === 'fast' ? 'reduced' : 'normal'
    );
  };

  const handleExportCombatLogJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(
        JSON.stringify(
          {
            matchId: battleState.matchId,
            seed: battleState.seed,
            turnNumber: battleState.turnNumber,
            rules: battleState.rules,
            combatLog: battleState.combatLog,
          },
          null,
          2
        )
      );
    const a = document.createElement('a');
    a.setAttribute('href', dataStr);
    a.setAttribute('download', `match-monsters-log-${battleState.matchId}.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const localWon = battleState.winnerIds.includes(localPlayer.id);
  const totalTurnSeconds = Math.max(1, battleState.rules.turnTimeSeconds || 25);
  const timerPercent =
    battleState.rules.mode === 'training' ||
    battleState.rules.turnTimeSeconds <= 0
      ? 100
      : Math.max(0, Math.min(100, Math.round((timeLeft / totalTurnSeconds) * 100)));

  const urgencyTier: 'normal' | 'warning' | 'critical' | 'expired' =
    battleState.rules.mode === 'training' ||
    battleState.rules.turnTimeSeconds <= 0
      ? 'normal'
      : timeLeft <= 0
      ? 'expired'
      : timeLeft <= 5
      ? 'critical'
      : timeLeft <= 10
      ? 'warning'
      : 'normal';

  const formattedTimer =
    battleState.rules.mode === 'training' ||
    battleState.rules.turnTimeSeconds <= 0
      ? '∞'
      : `${timeLeft}s`;

  const speedClass =
    animSpeed === 'fast'
      ? 'anim-speed-fast'
      : animSpeed === 'reduced'
      ? 'anim-speed-reduced'
      : '';

  // Construção visual das Pedras / Joias de Ação (§7.2 e §7.3)
  const baseCapacity =
    activePlayer.maxMoveCapacity ||
    activePlayer.maxMovesPerTurn ||
    battleState.rules.movesPerTurn;
  const blockedCount = activePlayer.blockedMovesThisTurn || 0;
  const availableCount = battleState.movesRemaining;
  const hasBonusExtraMove =
    battleState.extraMovesFromMatchesThisTurn > 0 ||
    battleState.extraMovesFromAbilitiesThisTurn > 0;
  const totalJewelSlots = Math.max(
    baseCapacity,
    availableCount + (activePlayer.consumedMovesThisTurn || 0)
  );

  const actionJewelStates: (
    | 'filled'
    | 'empty'
    | 'glowing'
    | 'blocked'
    | 'temporary'
  )[] = [];
  for (let i = 0; i < totalJewelSlots; i++) {
    if (i < availableCount) {
      if (hasBonusExtraMove && i === availableCount - 1) {
        actionJewelStates.push('glowing');
      } else if (i >= baseCapacity) {
        actionJewelStates.push('temporary');
      } else {
        actionJewelStates.push('filled');
      }
    } else if (i >= totalJewelSlots - blockedCount && blockedCount > 0) {
      actionJewelStates.push('blocked');
    } else {
      actionJewelStates.push('empty');
    }
  }

  // Filtragem do histórico de combate explicável (§19)
  const filteredCombatLogs = [...battleState.combatLog]
    .reverse()
    .filter((entry) => {
      if (logFilter === 'all') return true;
      if (logFilter === 'mana') {
        return (
          entry.type === 'mana_gain' ||
          entry.type === 'berry_gain' ||
          entry.type === 'no_mana_match'
        );
      }
      if (logFilter === 'abilities') {
        return (
          entry.type === 'ability_cast' ||
          entry.type === 'passive_triggered' ||
          entry.type === 'evolve' ||
          entry.type === 'boost' ||
          entry.type === 'skill_destroy' ||
          entry.type === 'skill_collect'
        );
      }
      if (logFilter === 'combat') {
        return (
          entry.type === 'damage' ||
          entry.type === 'heal' ||
          entry.type === 'shield' ||
          entry.type === 'status_applied' ||
          entry.type === 'match_bonus'
        );
      }
      if (logFilter === 'turns') {
        return (
          entry.type === 'swap' ||
          entry.type === 'extra_move' ||
          entry.type === 'turn_change' ||
          entry.type === 'timer_expired' ||
          entry.type === 'cascade'
        );
      }
      return true;
    });

  return (
    <div
      className={`battle-shell relative w-full bg-[#090D16] text-slate-100 select-none ${speedClass}`}
    >
      {/* Fundo Ilustrado do Cenário com Scrim de Contraste */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={stage.backgroundImage}
          alt={stage.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090D16]/95 via-[#090D16]/80 to-[#090D16]/95" />
      </div>

      {/* 1. CABEÇALHO COMPACTO (Arena · Modo Normal/Match Bonus · Turno · Controles — §15) */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-1.5 sm:px-4 py-1 flex items-center justify-between gap-1.5 border-b border-slate-800/80 bg-slate-950/85 shrink-0">
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onLeaveMatch}
            aria-label="Sair da Partida"
            className="px-1.5 sm:px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Sair</span>
          </button>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] text-slate-300 whitespace-nowrap min-w-0">
            <span className="hidden sm:inline font-semibold text-white truncate max-w-[120px]">
              {stage.name}
            </span>
            <span
              className={`px-1 sm:px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold border shrink-0 ${
                battleState.rules.comboBonusEnabled
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
              }`}
              title={
                battleState.rules.comboBonusEnabled
                  ? 'Modo Match Bonus: 4 peças = +1 Jogada | 5 peças = +1 Jogada +5 PV | 6+ peças = +1 Jogada +5 PV +5 Dano'
                  : 'Modo Normal: 4+ peças = +1 Jogada Extra (máx 1 por turno de combinações)'
              }
            >
              {battleState.rules.comboBonusEnabled ? 'Match Bonus' : 'Normal'}
            </span>
            <span
              className="font-mono font-bold text-slate-200 shrink-0"
              title={`Turno individual #${battleState.turnNumber} · Rodada completa ${(battleState.completedRounds ?? 0) + 1}/${battleState.rules.maxCompletedRounds ?? 24}`}
            >
              R{(battleState.completedRounds ?? 0) + 1}/
              {battleState.rules.maxCompletedRounds ?? 24}
            </span>
            {(battleState.arenaHealShieldEffectivenessPct ?? 100) < 100 && (
              <span
                className="px-1 py-0.5 rounded bg-rose-950/90 border border-rose-500/70 text-[9px] font-bold text-rose-200 shrink-0"
                title="Pressão da Arena Antistalling: eficácia de cura e escudo reduzida após a rodada 12"
              >
                Pressão {battleState.arenaHealShieldEffectivenessPct}%
              </span>
            )}
          </div>
        </div>

        {/* Seleção de Alvo quando houver 3 a 6 jogadores */}
        {opponents.length > 1 && (
          <div className="flex items-center gap-1 overflow-x-auto max-w-[42vw] sm:max-w-none shrink min-w-0">
            {opponents.map((opp) => {
              const isSelected = primaryOpponent?.id === opp.id;
              const isAlly = opp.teamId === localPlayer.teamId;
              return (
                <button
                  key={opp.id}
                  type="button"
                  disabled={opp.isEliminated || isAlly}
                  onClick={() => handleSelectTarget(opp.id)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                    opp.isEliminated
                      ? 'bg-slate-950 border-slate-900 text-slate-600'
                      : isSelected
                      ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                      : isAlly
                      ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  <span className="truncate max-w-[70px]">{opp.name}</span>
                  <span className="font-mono tabular-nums">{opp.hp}PV</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Utilitários Direitos (Velocidade, Histórico, Dica, Som, Pausa) — desktop */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={cycleAnimSpeed}
            title="Velocidade das Animações"
            aria-label="Alternar Velocidade das Animações"
            className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
          >
            <FastForward className="w-3 h-3" />
            <span className="hidden md:inline">
              {animSpeed === 'normal'
                ? '1x'
                : animSpeed === 'fast'
                ? '1.5x'
                : 'Reduz.'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIsHistoryDrawerOpen((prev) => !prev)}
            title="Histórico de Combate Auditável"
            aria-label="Abrir Histórico de Combate"
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
              isHistoryDrawerOpen
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Log</span>
          </button>
          <button
            type="button"
            onClick={handleShowHint}
            disabled={!isMyTurn}
            title="Sugerir Movimento"
            aria-label="Sugerir Movimento"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-300 disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Ativar Som' : 'Silenciar Som'}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsPausedModalOpen(true)}
            aria-label="Pausar Partida"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* CORPO PRINCIPAL DA ARENA (Equipes Lado a Lado ACIMA do Tabuleiro — §15) */}
      <main className="battle-main relative z-10 w-full max-w-6xl mx-auto px-1.5 sm:px-4 py-1">
        <div className="w-full flex flex-col xl:grid xl:grid-cols-12 gap-1.5 xl:gap-3 items-stretch h-full min-h-0">
          {/* Painel Lateral Esquerdo (Telas XL: Regras Ativas + Legenda das 6 Formas Geométricas) */}
          <aside className="hidden xl:flex xl:col-span-3 flex-col gap-2.5 self-center">
            <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs space-y-1.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {battleState.rules.comboBonusEnabled
                    ? 'Regras: Modo Match Bonus'
                    : 'Regras: Modo Normal'}
                </span>
              </div>
              {battleState.rules.comboBonusEnabled ? (
                <ul className="text-[11px] text-slate-300 space-y-1">
                  <li>
                    • <strong>3 peças:</strong> Coleta normal para seus aliados.
                  </li>
                  <li>
                    • <strong>4 peças:</strong> Concede{' '}
                    <strong className="text-sky-300">+1 Jogada Extra</strong>.
                  </li>
                  <li>
                    • <strong>5 peças:</strong> +1 Jogada Extra e{' '}
                    <strong className="text-emerald-300">+5 PV</strong>.
                  </li>
                  <li>
                    • <strong>6+ peças:</strong> +1 Jogada Extra,{' '}
                    <strong className="text-emerald-300">+5 PV</strong> e{' '}
                    <strong className="text-rose-300">5 de dano</strong>.
                  </li>
                </ul>
              ) : (
                <ul className="text-[11px] text-slate-300 space-y-1">
                  <li>
                    • <strong>3 peças:</strong> Coleta normal para seus aliados.
                  </li>
                  <li>
                    • <strong>4+ peças:</strong> Concede{' '}
                    <strong className="text-sky-300">+1 Jogada Extra</strong>{' '}
                    (máx. 1 jogada extra por turno via combinação).
                  </li>
                  <li>
                    • <strong>Propriedade:</strong> Suas combinações alimentam{' '}
                    <strong>apenas seus próprios monstros</strong>.
                  </li>
                </ul>
              )}
            </div>

            {/* Legenda das 6 Silhuetas Geométricas (§13) */}
            <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs space-y-1.5">
              <div className="font-bold text-white">
                Silhuetas Geométricas das Peças
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-300">
                {(
                  [
                    'fire',
                    'water',
                    'earth',
                    'electric',
                    'psychic',
                    'berry',
                  ] as const
                ).map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-950/80 border border-slate-800/80"
                  >
                    <GemIconSvg category={cat} size={18} />
                    <div className="leading-tight truncate">
                      <div className="font-bold text-slate-100">
                        {ELEMENT_THEME[cat].name}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {ELEMENT_THEME[cat].shapeName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* COLUNA CENTRAL DA BATALHA: EQUIPES LADO A LADO NO TOPO + JOIAS DE AÇÃO & BARRA DE TEMPO + TABULEIRO 8x8 ABAIXO */}
          <section className="xl:col-span-6 flex flex-col gap-1 sm:gap-1.5 w-full max-w-[560px] md:max-w-[640px] mx-auto flex-1 min-h-0">
            {/* 2. ÁREA SUPERIOR: DUAS EQUIPES LADO A LADO (VOCÊ À ESQUERDA | ADVERSÁRIO À DIREITA) */}
            <div className="relative grid grid-cols-2 gap-1 sm:gap-2 shrink-0">
              {/* Projétil Visual entre Equipes quando uma habilidade é ativada */}
              {activeProjectile && (
                <div
                  key={activeProjectile.id}
                  className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex items-center justify-center ${
                    activeProjectile.direction === 'ltr'
                      ? 'animate-proj-ltr'
                      : 'animate-proj-rtl'
                  }`}
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.95)] border-2 border-white"
                    style={{ backgroundColor: activeProjectile.color }}
                  >
                    <Flame className="w-4 h-4 text-white" />
                  </div>
                </div>
              )}

              {/* COLUNA ESQUERDA: SUA EQUIPE (VOCÊ) */}
              <div
                data-testid="team-panel-player"
                data-turn-active={isMyTurn ? 'true' : 'false'}
                className={`p-1.5 sm:p-2 rounded-2xl bg-slate-900/95 border transition-all duration-300 flex flex-col gap-1.5 ${
                  hitSide === 'left'
                    ? 'border-rose-500 animate-shake-hit'
                    : isMyTurn
                    ? 'border-emerald-400/90 ring-1 ring-emerald-400/35 shadow-[0_0_20px_rgba(16,185,129,0.28)] brightness-100 opacity-100'
                    : 'border-slate-800/80 brightness-[0.84] opacity-85'
                }`}
              >
                {/* Nome + Indicador VOCÊ + Frutas/Escudo */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase shrink-0 ${
                        isMyTurn
                          ? 'bg-emerald-500/30 border-emerald-400/70 text-emerald-200'
                          : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300/80'
                      }`}
                    >
                      {isMyTurn ? 'VOCÊ' : 'VOCÊ'}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                      {localPlayer.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono tabular-nums shrink-0">
                    <span
                      className="flex items-center gap-0.5 text-pink-300 font-bold"
                      title={`Frutas acumuladas: ${localPlayer.berries}/${
                        localPlayer.maxBerriesCap ?? 20
                      } (${evoCost} Frutas + 1 Jogada = Evoluir ou Reforçar)`}
                    >
                      <GemIconSvg category="berry" size={14} />
                      <span>{localPlayer.berries}</span>
                    </span>
                    {localPlayer.shield > 0 && (
                      <span
                        className="flex items-center gap-0.5 text-sky-300 font-bold"
                        title={`Escudo ativo: absorve ${localPlayer.shield} de dano`}
                      >
                        <Shield className="w-3 h-3" />
                        <span>{localPlayer.shield}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Barra de Vida Grande e Visível da Sua Equipe ACIMA dos Monstros (§15) */}
                <div className="relative h-4 sm:h-4.5 w-full bg-slate-950 rounded-lg overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-400 transition-all duration-500"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          (localPlayer.hp / localPlayer.maxHp) * 100
                        )
                      )}%`,
                    }}
                  />
                  <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono tabular-nums font-extrabold text-white drop-shadow">
                    <span>VIDA</span>
                    <span>
                      {localPlayer.hp}/{localPlayer.maxHp} PV
                    </span>
                  </div>
                </div>

                {/* Status Ativos Clicáveis (§20) */}
                {localPlayer.statuses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {localPlayer.statuses.map((st) => {
                      const meta = STATUS_META[st.type] || STATUS_META.burn;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setInspectedStatus({
                              status: st,
                              ownerName: `${localPlayer.name} (Você)`,
                            })
                          }
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold flex items-center gap-0.5 cursor-pointer ${meta.badgeClass}`}
                        >
                          <span>{meta.icon}</span>
                          <span>{meta.shortLabel}</span>
                          <span>
                            {st.value}({st.duration}
                            {st.durationUnit === 'valid_moves' ? 'j' : 't'})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Os 2 Monstros da Sua Equipe */}
                <div className="grid grid-cols-1 gap-1.5">
                  {localPlayer.monsters.map((m, idx) => (
                    <MonsterBattleCard
                      key={m.instanceId}
                      monster={m}
                      monsterIndex={idx}
                      isOwner={true}
                      isMyTurn={isMyTurn}
                      playerBerries={localPlayer.berries}
                      evolutionCost={evoCost}
                      boostCost={boostCost}
                      movesRemaining={battleState.movesRemaining}
                      colorblindMode={colorblindMode}
                      isCastingHighlight={castingMonsterId === m.instanceId}
                      isPassiveHighlight={passiveMonsterId === m.instanceId}
                      isActiveSideTurn={isMyTurn}
                      onEvolve={handleEvolve}
                      onBoost={handleBoost}
                      onInspect={handleInspectMonster}
                    />
                  ))}
                </div>
              </div>

              {/* COLUNA DIREITA: EQUIPE ADVERSÁRIA (ADVERSÁRIO) */}
              {primaryOpponent && (
                <div
                  data-testid="team-panel-opponent"
                  data-turn-active={!isMyTurn ? 'true' : 'false'}
                  className={`p-1.5 sm:p-2 rounded-2xl bg-slate-900/95 border transition-all duration-300 flex flex-col gap-1.5 ${
                    hitSide === 'right'
                      ? 'border-rose-500 animate-shake-hit'
                      : !isMyTurn
                      ? 'border-amber-400/95 ring-1 ring-amber-400/40 shadow-[0_0_22px_rgba(245,158,11,0.32)] brightness-100 opacity-100'
                      : 'border-slate-800/80 brightness-[0.84] opacity-85'
                  }`}
                >
                  {/* Nome + Indicador ADVERSÁRIO + Frutas/Escudo */}
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase shrink-0 ${
                          !isMyTurn
                            ? 'bg-amber-500/30 border-amber-400/80 text-amber-200 animate-pulse'
                            : 'bg-rose-500/20 border-rose-500/40 text-rose-300/80'
                        }`}
                      >
                        {!isMyTurn ? 'ADVERSÁRIO · EM TURNO' : 'ADVERSÁRIO'}
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                        {primaryOpponent.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono tabular-nums shrink-0">
                      <span
                        className="flex items-center gap-0.5 text-pink-300 font-bold"
                        title="Frutas do adversário"
                      >
                        <GemIconSvg category="berry" size={14} />
                        <span>{primaryOpponent.berries}</span>
                      </span>
                      {primaryOpponent.shield > 0 && (
                        <span
                          className="flex items-center gap-0.5 text-sky-300 font-bold"
                          title={`Escudo adversário: ${primaryOpponent.shield}`}
                        >
                          <Shield className="w-3 h-3" />
                          <span>{primaryOpponent.shield}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Barra de Vida Grande e Visível do Adversário ACIMA dos Monstros (§15) */}
                  <div className="relative h-4 sm:h-4.5 w-full bg-slate-950 rounded-lg overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 via-rose-500 to-orange-500 transition-all duration-500"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(
                            100,
                            (primaryOpponent.hp / primaryOpponent.maxHp) * 100
                          )
                        )}%`,
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono tabular-nums font-extrabold text-white drop-shadow">
                      <span>VIDA</span>
                      <span>
                        {primaryOpponent.hp}/{primaryOpponent.maxHp} PV
                      </span>
                    </div>
                  </div>

                  {/* Status Ativos Clicáveis do Adversário (§20) */}
                  {primaryOpponent.statuses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {primaryOpponent.statuses.map((st) => {
                        const meta = STATUS_META[st.type] || STATUS_META.burn;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              setInspectedStatus({
                                status: st,
                                ownerName: primaryOpponent.name,
                              })
                            }
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold flex items-center gap-0.5 cursor-pointer ${meta.badgeClass}`}
                          >
                            <span>{meta.icon}</span>
                            <span>{meta.shortLabel}</span>
                            <span>
                              {st.value}({st.duration}
                              {st.durationUnit === 'valid_moves' ? 'j' : 't'})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Os 2 Monstros do Adversário */}
                  <div className="grid grid-cols-1 gap-1.5">
                    {primaryOpponent.monsters.map((m, idx) => (
                      <MonsterBattleCard
                        key={m.instanceId}
                        monster={m}
                        monsterIndex={idx}
                        isOwner={false}
                        isMyTurn={false}
                        playerBerries={primaryOpponent.berries}
                        evolutionCost={evoCost}
                        boostCost={boostCost}
                        movesRemaining={battleState.movesRemaining}
                        colorblindMode={colorblindMode}
                        isCastingHighlight={castingMonsterId === m.instanceId}
                        isPassiveHighlight={passiveMonsterId === m.instanceId}
                        isActiveSideTurn={!isMyTurn}
                        onInspect={handleInspectMonster}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. FAIXA CENTRAL DE TURNO + JOIAS DE AÇÃO (◆ ◆ 2/2 JOGADAS) + BARRA REGRESSIVA DE 25s POR AÇÃO (§7.2, §15, §30.5) */}
            <div
              data-testid="turn-status-strip"
              className={`flex flex-col gap-1 px-3 py-1.5 rounded-xl bg-slate-900/95 border transition-colors shrink-0 ${
                urgencyTier === 'critical'
                  ? 'border-rose-500/90 shadow-[0_0_16px_rgba(244,63,94,0.3)]'
                  : urgencyTier === 'warning'
                  ? 'border-amber-500/70'
                  : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {/* Indicador de Turno + Joias de Ação SVG */}
                <div className="flex items-center gap-2 text-[11px] sm:text-xs font-extrabold tracking-wide">
                  <Swords
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isMyTurn ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <span
                    className={
                      isMyTurn ? 'text-emerald-300' : 'text-amber-300'
                    }
                  >
                    {isMyTurn
                      ? 'SEU TURNO'
                      : `TURNO DE ${activePlayer.name.toUpperCase()}`}
                  </span>

                  <span className="text-slate-600">·</span>

                  {/* Pedras / Joias de Ação Visuais (§7.2) */}
                  <div
                    data-testid="action-jewels-strip"
                    className="flex items-center gap-1"
                  >
                    {actionJewelStates.map((jState, jIdx) => (
                      <ActionJewelSvg
                        key={jIdx}
                        state={jState}
                        size={18}
                        label={
                          jState === 'glowing'
                            ? 'Jogada Extra conquistada!'
                            : jState === 'filled'
                            ? 'Jogada disponível'
                            : jState === 'blocked'
                            ? 'Jogada bloqueada por controle de grupo (Sono/Stun)'
                            : jState === 'temporary'
                            ? 'Capacidade extra temporária'
                            : 'Jogada já utilizada neste turno'
                        }
                      />
                    ))}
                    <span className="ml-0.5 font-mono tabular-nums text-sky-300 font-extrabold">
                      {battleState.movesRemaining}/{baseCapacity}{' '}
                      {battleState.movesRemaining === 1 ? 'JOGADA' : 'JOGADAS'}
                    </span>
                  </div>
                </div>

                {/* Cronômetro de 25s por Ação + Ferramentas de Treinamento */}
                <div className="flex items-center gap-2">
                  {battleState.rules.mode === 'training' &&
                  onConfigureTraining ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onConfigureTraining({ fillMana: true })}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300 cursor-pointer"
                      >
                        +Mana
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onConfigureTraining({ addBerries: true })
                        }
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-pink-300 cursor-pointer"
                      >
                        +4 Frutas
                      </button>
                      <button
                        type="button"
                        onClick={() => onConfigureTraining({ healAll: true })}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-emerald-300 cursor-pointer"
                      >
                        +PV
                      </button>
                    </div>
                  ) : null}

                  <div
                    data-testid="action-timer-counter"
                    className={`font-mono tabular-nums text-xs font-extrabold flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                      urgencyTier === 'critical'
                        ? 'bg-rose-950/90 border-rose-500 text-rose-300 animate-pulse'
                        : urgencyTier === 'warning'
                        ? 'bg-amber-950/80 border-amber-500/70 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-emerald-300'
                    }`}
                    title="Cronômetro de 25 segundos por ação (reinicia a cada jogada válida concluída)"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{formattedTimer}</span>
                  </div>
                </div>
              </div>

              {/* Barra Regressiva Visual do Cronômetro logo acima do Tabuleiro (§30.5 e §30.6) */}
              <div
                data-testid="action-timer-bar"
                className="relative h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800/90"
              >
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    urgencyTier === 'critical'
                      ? 'bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 animate-pulse'
                      : urgencyTier === 'warning'
                      ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-400'
                      : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400'
                  }`}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            </div>

            {/* 4. ÁREA INFERIOR: TABULEIRO 8×8 DE MATCH-3 + PARTÍCULAS DE MANA + FEEDBACK FLUTUANTE */}
            <div className="battle-board-area relative">
              <div className="battle-board-frame relative mx-auto">
                <MatchBoard
                  board={battleState.board}
                  isInteractive={isMyTurn && !playback.isPlaying}
                  colorblindMode={colorblindMode}
                  invalidSwapPair={invalidSwapPair}
                  hintPair={hintPair}
                  urgencyTier={urgencyTier}
                  snapshot={playback.frame.snapshot}
                  matchedCells={playback.frame.matchedCells}
                  matchTier={playback.frame.matchTier}
                  flashKey={playback.frame.flashKey}
                  onSwapAttempt={handleSwapAttempt}
                />

                {/* 4.1 Faixa de combinação: tamanho + cascata, sempre legível */}
                {playback.frame.banner && (
                  <div
                    key={playback.frame.banner.id}
                    data-testid="combo-banner"
                    className="pointer-events-none absolute left-1/2 top-2 z-40 -translate-x-1/2 anim-cascade-banner"
                  >
                    <div
                      className={`px-2.5 py-1 rounded-lg border-2 font-display font-extrabold tracking-wide shadow-2xl whitespace-nowrap ${
                        playback.frame.banner.tone === 'epic'
                          ? 'bg-fuchsia-600/95 border-white text-white text-sm shadow-[0_0_28px_rgba(217,70,239,0.9)]'
                          : playback.frame.banner.tone === 'combo'
                          ? 'bg-sky-500/95 border-sky-100 text-slate-950 text-xs shadow-[0_0_22px_rgba(56,189,248,0.8)]'
                          : 'bg-white/95 border-slate-200 text-slate-900 text-xs'
                      }`}
                    >
                      {playback.frame.banner.text}
                    </div>
                  </div>
                )}

                {/* 4.2 Contador de cascata persistente durante a resolução */}
                {playback.frame.cascadeIndex && playback.frame.cascadeIndex > 1 && (
                  <div
                    data-testid="cascade-counter"
                    className="pointer-events-none absolute left-1.5 top-1.5 z-40 px-1.5 py-0.5 rounded-md bg-amber-500/95 text-slate-950 text-[10px] font-black shadow-lg"
                  >
                    CASCATA ×{playback.frame.cascadeIndex - 1}
                  </div>
                )}

                {/* 4.3 Destaque de conjuração de habilidade */}
                {playback.frame.cast && (
                  <div
                    key={playback.frame.cast.id}
                    data-testid="cast-banner"
                    className={`pointer-events-none absolute inset-x-0 z-40 flex justify-center ${
                      playback.frame.cast.side === 'left'
                        ? 'bottom-2'
                        : 'bottom-2'
                    }`}
                  >
                    <div className="px-2 py-0.5 rounded-md bg-amber-400/95 text-slate-950 text-[10px] font-black shadow-lg anim-cast-aura max-w-[92%] truncate">
                      ⚡ {playback.frame.cast.label}
                    </div>
                  </div>
                )}

                {/* 4.4 Números de impacto por alvo */}
                {playback.frame.impacts.map((impact) => (
                  <div
                    key={impact.id}
                    className={`pointer-events-none absolute top-1/2 z-40 anim-damage-float font-mono font-black text-sm sm:text-base drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] ${
                      impact.side === 'left'
                        ? 'left-3 text-rose-300'
                        : 'right-3 text-amber-300'
                    }`}
                  >
                    {impact.text}
                  </div>
                ))}
              </div>

              {/* Partículas de Mana / Frutas voando do tabuleiro para a equipe proprietária (§18) */}
              {manaParticle && (
                <div
                  key={manaParticle.id}
                  className={`pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/95 border border-amber-400/80 shadow-2xl ${
                    manaParticle.side === 'left'
                      ? 'animate-mana-left'
                      : 'animate-mana-right'
                  }`}
                >
                  <GemIconSvg category={manaParticle.element} size={16} />
                  <span className="text-xs font-extrabold font-mono text-amber-200">
                    {manaParticle.label}
                  </span>
                </div>
              )}

              {/* Banner / Número Flutuante de Combate */}
              {floatingFeedback && !playback.isPlaying && (
                <div
                  key={floatingFeedback.id}
                  className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center z-30 animate-damage-float"
                >
                  <div
                    className={`px-3.5 py-1.5 rounded-xl bg-slate-950/95 border shadow-2xl text-center ${floatingFeedback.colorClass}`}
                  >
                    <div className="font-display text-base sm:text-lg font-bold">
                      {floatingFeedback.text}
                    </div>
                    {floatingFeedback.subtext &&
                      floatingFeedback.subtext !== floatingFeedback.text && (
                        <div className="text-[10px] text-slate-300 font-sans max-w-[260px] truncate">
                          {floatingFeedback.subtext}
                        </div>
                      )}
                  </div>
                </div>
              )}
            </div>

            {/* 5. TICKER DE EVENTOS (celular): última ação legível sem abrir o log */}
            <div
              data-testid="battle-ticker"
              className="lg:hidden shrink-0 h-6 px-2 rounded-lg bg-slate-950/85 border border-slate-800/80 flex items-center gap-1.5 overflow-hidden"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  battleState.combatLog[battleState.combatLog.length - 1]
                    ?.type === 'damage'
                    ? 'bg-rose-400'
                    : battleState.combatLog[battleState.combatLog.length - 1]
                        ?.type === 'heal'
                    ? 'bg-emerald-400'
                    : battleState.combatLog[battleState.combatLog.length - 1]
                        ?.type === 'ability_cast'
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
                }`}
              />
              <span className="text-[10px] text-slate-300 truncate leading-none">
                {battleState.combatLog[battleState.combatLog.length - 1]
                  ?.message ?? 'Aguardando a primeira ação…'}
              </span>
            </div>
          </section>

          {/* Painel Lateral Direito (Telas XL: Histórico de Combate Explicável & Auditável em Tempo Real — §19) */}
          <aside className="hidden xl:flex xl:col-span-3 flex-col self-center">
            <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col h-[470px]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Log Auditável
                </h2>
                <button
                  type="button"
                  onClick={handleExportCombatLogJson}
                  title="Exportar Log Completo em JSON"
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>JSON</span>
                </button>
              </div>

              {/* Filtros rápidos de categoria (§19.2) */}
              <div className="flex flex-wrap gap-1 mb-2">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'mana', label: 'Mana/Frutas' },
                    { id: 'abilities', label: 'Skills' },
                    { id: 'combat', label: 'Dano/Cura' },
                    { id: 'turns', label: 'Jogadas' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLogFilter(tab.id)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                      logFilter === tab.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs">
                {filteredCombatLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2 rounded-lg bg-slate-950/90 border border-slate-800/80 text-slate-300 leading-snug space-y-0.5"
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-500">
                      <span>
                        [T{entry.turn}] {entry.type.toUpperCase()}
                      </span>
                      {entry.cascadeIndex && entry.cascadeIndex > 1 && (
                        <span className="text-amber-400">
                          Cascata #{entry.cascadeIndex - 1}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-200">
                      {entry.message}
                    </div>
                    {detailedAuditLog &&
                      (entry.beforeValue !== undefined ||
                        entry.movesBefore !== undefined ||
                        entry.recipientMonsterId) && (
                        <div className="text-[9px] font-mono text-sky-400/90 flex flex-wrap gap-x-2 pt-0.5 border-t border-slate-900">
                          {entry.actingPlayerId && entry.recipientPlayerId && (
                            <span>
                              {entry.actingPlayerId} → {entry.recipientPlayerId}
                            </span>
                          )}
                          {entry.beforeValue !== undefined &&
                            entry.afterValue !== undefined && (
                              <span>
                                Valor: {entry.beforeValue} → {entry.afterValue}
                              </span>
                            )}
                          {entry.movesBefore !== undefined &&
                            entry.movesAfter !== undefined && (
                              <span>
                                Jogadas: {entry.movesBefore} →{' '}
                                {entry.movesAfter}
                              </span>
                            )}
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* BARRA INFERIOR DE AÇÕES (celular) — botões grandes, sempre visíveis e
          fora do tabuleiro para não roubar área de jogo. */}
      <footer className="relative z-20 w-full max-w-6xl mx-auto px-1.5 pb-1 pt-0.5 flex items-center gap-1 shrink-0 lg:hidden">
        <button
          type="button"
          onClick={handleShowHint}
          disabled={!isMyTurn}
          className="flex-1 min-w-0 h-9 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 disabled:opacity-40"
          aria-label="Sugerir movimento"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          Dica
        </button>
        <button
          type="button"
          onClick={() => setIsHistoryDrawerOpen((prev) => !prev)}
          className={`flex-1 min-w-0 h-9 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 ${
            isHistoryDrawerOpen
              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
              : 'bg-slate-900 border-slate-700 text-slate-200'
          }`}
          aria-label="Abrir histórico de combate"
        >
          <History className="w-3.5 h-3.5" />
          Log
        </button>
        <button
          type="button"
          onClick={cycleAnimSpeed}
          className="h-9 px-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sky-300 text-[11px] font-bold flex items-center gap-1 active:scale-95"
          aria-label="Velocidade das animações"
          title="Velocidade das animações (1x → 1.5x → reduzido)"
        >
          <FastForward className="w-3.5 h-3.5" />
          {animSpeed === 'normal' ? '1x' : animSpeed === 'fast' ? '1.5x' : 'Off'}
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="h-9 w-9 shrink-0 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center active:scale-95"
          aria-label={muted ? 'Ativar som' : 'Silenciar som'}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setIsPausedModalOpen(true)}
          className="h-9 w-9 shrink-0 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center active:scale-95"
          aria-label="Pausar partida"
        >
          <Pause className="w-4 h-4 text-slate-200" />
        </button>
      </footer>

      {/* DRAWER EXPANSÍVEL DE HISTÓRICO DE COMBATE EXPLICÁVEL (§19) */}
      {isHistoryDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Histórico de Combate"
          className="fixed inset-0 z-40 bg-black/75 flex justify-end"
          onClick={() => setIsHistoryDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-slate-900 border-l border-slate-700 p-4 flex flex-col gap-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <History className="w-4 h-4 text-amber-400" />
                <span>Histórico de Combate Explicável</span>
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDetailedAuditLog((prev) => !prev)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                    detailedAuditLog
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {detailedAuditLog ? 'Modo Detalhado' : 'Modo Resumido'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCombatLogJson}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'mana', label: 'Mana & Frutas' },
                  { id: 'abilities', label: 'Habilidades' },
                  { id: 'combat', label: 'Dano & Cura' },
                  { id: 'turns', label: 'Jogadas & Tempo' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLogFilter(tab.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    logFilter === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 text-xs">
              {filteredCombatLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 leading-snug space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-amber-400">
                    <span>
                      [Turno {entry.turn}] · {entry.type.toUpperCase()}
                    </span>
                    {entry.reason && (
                      <span className="text-slate-400">
                        Origem: {entry.reason}
                      </span>
                    )}
                  </div>
                  <div>{entry.message}</div>
                  {detailedAuditLog &&
                    (entry.beforeValue !== undefined ||
                      entry.movesBefore !== undefined ||
                      entry.recipientPlayerId) && (
                      <div className="text-[10px] font-mono text-sky-300 bg-slate-900/90 px-2 py-1 rounded flex flex-wrap gap-x-3 gap-y-0.5">
                        {entry.actingPlayerId && entry.recipientPlayerId && (
                          <span>
                            Ator: {entry.actingPlayerId} → Destino:{' '}
                            {entry.recipientPlayerId}
                          </span>
                        )}
                        {entry.recipientMonsterId && (
                          <span>Monstro: {entry.recipientMonsterId}</span>
                        )}
                        {entry.beforeValue !== undefined &&
                          entry.afterValue !== undefined && (
                            <span>
                              Recurso: {entry.beforeValue} → {entry.afterValue}
                            </span>
                          )}
                        {entry.movesBefore !== undefined &&
                          entry.movesAfter !== undefined && (
                            <span>
                              Jogadas: {entry.movesBefore} → {entry.movesAfter}
                            </span>
                          )}
                      </div>
                    )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL EXPLICATIVO DE EFEITO DE STATUS (§20 — Ao clicar num ícone de status ativo) */}
      {inspectedStatus && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do Status"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setInspectedStatus(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">
                  {(
                    STATUS_META[inspectedStatus.status.type] || STATUS_META.burn
                  ).icon}
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {
                      (
                        STATUS_META[inspectedStatus.status.type] ||
                        STATUS_META.burn
                      ).label
                    }
                  </h3>
                  <div className="text-[11px] text-amber-300 font-semibold">
                    {
                      (
                        STATUS_META[inspectedStatus.status.type] ||
                        STATUS_META.burn
                      ).categoryLabel
                    }
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono font-bold text-sky-300">
                {inspectedStatus.status.duration}{' '}
                {inspectedStatus.status.durationUnit === 'valid_moves'
                  ? 'jogada(s)'
                  : 'turno(s)'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Alvo</span>
                <span className="font-bold text-white">
                  {inspectedStatus.ownerName}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Acúmulos (Stacks)</span>
                <span className="font-mono font-bold text-amber-300">
                  {inspectedStatus.status.stacks} /{' '}
                  {inspectedStatus.status.maxStacks}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed p-3 rounded-xl bg-slate-950 border border-slate-800">
              {(
                STATUS_META[inspectedStatus.status.type] || STATUS_META.burn
              ).explain(
                inspectedStatus.status.value,
                inspectedStatus.status.duration,
                inspectedStatus.status.durationUnit
              )}
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedStatus(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FICHA DO MONSTRO EM 3 NÍVEIS DE INFORMAÇÃO (§22 e §23 — Fonte Única de Verdade) */}
      {inspectedSheet &&
        (() => {
          const calc = computeMonsterCalculations(
            inspectedSheet.def,
            inspectedSheet.instance.charges,
            localPlayer.stats.combosTriggered
          );
          const evolvedForm = inspectedSheet.def.evolution
            ? getMonsterById(inspectedSheet.def.evolution.monsterId)
            : undefined;
          const baseForm = inspectedSheet.def.evolvesFrom
            ? getMonsterById(inspectedSheet.def.evolvesFrom)
            : undefined;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Ficha de ${inspectedSheet.def.name}`}
              className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
              onClick={() => setInspectedSheet(null)}
            >
              <div
                className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-4 sm:p-5 shadow-2xl space-y-3.5"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Cabeçalho: Arte, Nome, Elemento + Silhueta Geométrica, Papel e Estágio */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-20 h-20 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                      <MonsterPortraitSvg
                        monsterId={inspectedSheet.def.id}
                        skinId={inspectedSheet.instance.skinId}
                        size={68}
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xl font-bold font-display text-white">
                          {inspectedSheet.def.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] font-bold text-amber-300">
                          Estágio {inspectedSheet.def.stage} (
                          {inspectedSheet.def.stage > 1 ? 'Evoluído' : 'Base'})
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-[10px] font-bold text-sky-300">
                          {inspectedSheet.def.role}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                        <GemIconSvg
                          category={inspectedSheet.def.element}
                          size={16}
                          colorblindMode={colorblindMode}
                        />
                        <span>
                          {ELEMENT_THEME[inspectedSheet.def.element].name} (
                          {ELEMENT_THEME[inspectedSheet.def.element].shapeName})
                          ·{' '}
                          {inspectedSheet.isOwner
                            ? 'Seu Aliado'
                            : 'Monstro Adversário'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {inspectedSheet.def.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar Ficha"
                    onClick={() => setInspectedSheet(null)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Abas dos 3 Níveis de Informação (§22) */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSheetLevelTab(1)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      sheetLevelTab === 1
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Nível 1: Resumo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetLevelTab(2)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      sheetLevelTab === 2
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Nível 2: Detalhes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetLevelTab(3)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      sheetLevelTab === 3
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Nível 3: Cálculos</span>
                  </button>
                </div>

                {/* NÍVEL 1: RESUMO RÁPIDO (§22) */}
                {sheetLevelTab === 1 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Mana Atual / Custo
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-sky-300 mt-0.5">
                          {inspectedSheet.instance.currentMana} /{' '}
                          {inspectedSheet.def.manaCost} Mana
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Cargas Atuais
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-amber-300 mt-0.5">
                          ⚡ {inspectedSheet.instance.charges} /{' '}
                          {inspectedSheet.def.maxCharges}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Eficiência Dano/Mana
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
                          {calc.damagePerMana} D/M
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-amber-300 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          <span>
                            Habilidade Primária:{' '}
                            {inspectedSheet.def.ability.name}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-sky-300">
                          Custo: {inspectedSheet.def.manaCost} Mana
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {inspectedSheet.def.ability.primaryDescription ||
                          inspectedSheet.def.ability.description}
                      </p>
                      {inspectedSheet.def.ability.secondaryDescription && (
                        <p className="text-xs text-sky-200 leading-relaxed pt-1 border-t border-slate-800/80">
                          <strong className="text-sky-300">
                            Efeito Secundário:
                          </strong>{' '}
                          {inspectedSheet.def.ability.secondaryDescription}
                        </p>
                      )}
                    </div>

                    {/* Painel de ciclo de vida das habilidades (§26/§27) */}
                    <AbilityLifecyclePanel
                      def={inspectedSheet.def}
                      instance={inspectedSheet.instance}
                    />

                    {inspectedSheet.def.passive && (
                      <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/40 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>
                              Passiva: {inspectedSheet.def.passive.name}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono uppercase text-emerald-400">
                            Gatilho: {inspectedSheet.def.passive.trigger}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {inspectedSheet.def.passive.description}
                        </p>
                      </div>
                    )}

                    {evolvedForm ? (
                      <div className="p-3 rounded-xl bg-pink-950/25 border border-pink-500/40 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-pink-300 block">
                            Evolui para: {evolvedForm.name}
                          </span>
                          <span className="text-[11px] text-slate-300">
                            {inspectedSheet.def.evolution
                              ?.evolutionBonusSummary ||
                              'Aprimora habilidade primária, secundária e passiva.'}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-pink-200 shrink-0 ml-2">
                          {evoCost} Frutas + 1J
                        </span>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/40 flex items-center justify-between text-xs">
                        <span className="text-amber-200 font-semibold">
                          Forma Evoluída Máxima — Habilita{' '}
                          <strong>Reforçar (+4 Mana)</strong>
                        </span>
                        <span className="font-mono text-amber-300 font-bold">
                          {boostCost} Frutas + 1J
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* NÍVEL 2: DETALHES COMPLETOS, SINERGIAS, CONTRAMEDIDAS E COMPARAÇÃO EVOLUTIVA (§22) */}
                {sheetLevelTab === 2 && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Gatilho Primário
                        </span>
                        <span className="font-mono text-amber-300 font-bold">
                          {inspectedSheet.def.ability.trigger} (Automático ao
                          completar {inspectedSheet.def.manaCost}M)
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Alvo Principal
                        </span>
                        <span className="font-mono text-sky-300 font-bold">
                          {inspectedSheet.def.ability.target}
                        </span>
                      </div>
                    </div>

                    {/* Comparação lado a lado Base vs Evoluído */}
                    {(evolvedForm || baseForm) && (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                        <div className="font-bold text-pink-300">
                          Comparação Evolutiva (Base vs. Evoluído)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {(() => {
                            const formA = baseForm || inspectedSheet.def;
                            const formB = evolvedForm || inspectedSheet.def;
                            return (
                              <>
                                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                                  <div className="font-bold text-white">
                                    Estágio 1: {formA.name} ({formA.manaCost}M)
                                  </div>
                                  <div className="text-[11px] text-slate-300">
                                    {formA.ability.description}
                                  </div>
                                  {formA.passive && (
                                    <div className="text-[10px] text-emerald-300">
                                      Passiva: {formA.passive.description}
                                    </div>
                                  )}
                                </div>
                                <div className="p-2.5 rounded-lg bg-pink-950/20 border border-pink-500/40 space-y-1">
                                  <div className="font-bold text-pink-200">
                                    Estágio 2: {formB.name} ({formB.manaCost}M)
                                  </div>
                                  <div className="text-[11px] text-slate-200">
                                    {formB.ability.description}
                                  </div>
                                  {formB.passive && (
                                    <div className="text-[10px] text-emerald-300">
                                      Passiva: {formB.passive.description}
                                    </div>
                                  )}
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                    {/* Sinergias e Contramedidas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-1">
                        <div className="font-bold text-emerald-300">
                          Sinergias Recomendadas
                        </div>
                        <ul className="text-[11px] text-slate-300 space-y-1">
                          {calc.synergies.map((syn, i) => (
                            <li key={i}>• {syn}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-1">
                        <div className="font-bold text-rose-300">
                          Contramedidas Táticas
                        </div>
                        <ul className="text-[11px] text-slate-300 space-y-1">
                          {calc.countermeasures.map((cm, i) => (
                            <li key={i}>• {cm}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* NÍVEL 3: FÓRMULAS E CÁLCULOS DINÂMICOS (§22 e §23 — Gerados a partir da definição única) */}
                {sheetLevelTab === 3 && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Dano Imediato
                        </div>
                        <div className="text-base font-bold font-mono text-rose-400 mt-0.5">
                          {calc.immediateDamage} PV
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Dano Periódico Total
                        </div>
                        <div className="text-base font-bold font-mono text-orange-300 mt-0.5">
                          {calc.periodicTotalDamage} PV
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">
                          Dano Total Potencial
                        </div>
                        <div className="text-base font-bold font-mono text-amber-300 mt-0.5">
                          {calc.maxPotentialDamage} PV
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 font-mono text-[11px]">
                      <div>
                        <span className="text-slate-400">
                          Fórmula de Potencial Máximo:{' '}
                        </span>
                        <span className="text-amber-300 font-bold">
                          {calc.maxPotentialFormula}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">
                          Fórmula Periódica (DoT):{' '}
                        </span>
                        <span className="text-orange-300">
                          {calc.periodicFormula}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">
                          Escalonamento de Cargas:{' '}
                        </span>
                        <span className="text-sky-300">
                          {calc.chargesFormula}
                        </span>
                      </div>
                      <div className="pt-1 border-t border-slate-800 flex flex-wrap gap-4">
                        <span>
                          <strong className="text-slate-300">Dano/Mana:</strong>{' '}
                          <span className="text-emerald-300">
                            {calc.damagePerMana}
                          </span>
                        </span>
                        <span>
                          <strong className="text-slate-300">
                            Cura+Escudo/Mana:
                          </strong>{' '}
                          <span className="text-sky-300">
                            {calc.healPerMana}
                          </span>
                        </span>
                        <span>
                          <strong className="text-slate-300">
                            Valor Total/Mana:
                          </strong>{' '}
                          <span className="text-amber-300">
                            {calc.effectiveManaValue}
                          </span>
                        </span>
                      </div>
                    </div>

                    {(() => {
                      const mathEval = evaluateMonsterMathBalance(
                        inspectedSheet.def
                      );
                      const pairEval =
                        baseForm && inspectedSheet.def.stage === 2
                          ? evaluateEvolutionPairMath(
                              baseForm,
                              inspectedSheet.def
                            )
                          : evolvedForm && inspectedSheet.def.stage === 1
                          ? evaluateEvolutionPairMath(
                              inspectedSheet.def,
                              evolvedForm
                            )
                          : null;
                      const relDmgPct = Number(
                        (mathEval.relativeDamageToMaxHp * 100).toFixed(1)
                      );
                      const relSustainPct = Number(
                        (
                          (mathEval.relativeHealToMaxHp +
                            mathEval.relativeShieldToMaxHp) *
                          100
                        ).toFixed(1)
                      );
                      return (
                        <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-2 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-300">
                              Escala Universal de Poder (UP) & Curva Custo-Benefício
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                mathEval.outlierFlag
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {mathEval.outlierFlag
                                ? 'Fora da Curva'
                                : 'Calibrado (±18%)'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 font-mono">
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[9px] text-slate-400">
                                Poder Total / Orçamento
                              </div>
                              <div className="font-bold text-white">
                                {mathEval.estimatedTotalPower} /{' '}
                                {mathEval.allowedTotalPowerBudget} UP
                              </div>
                              <div className="text-[9px] text-emerald-400">
                                Desvio:{' '}
                                {mathEval.curveDeviationPct > 0 ? '+' : ''}
                                {mathEval.curveDeviationPct}%
                              </div>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[9px] text-slate-400">
                                Eficiência (UP/Mana)
                              </div>
                              <div className="font-bold text-sky-300">
                                {mathEval.efficiencyPerNominalMana} UP/M
                              </div>
                              <div className="text-[9px] text-slate-400">
                                Passiva: {mathEval.estimatedPassivePowerPerCycle} UP/ciclo
                              </div>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[9px] text-slate-400">
                                Impacto Relativo (80 PV)
                              </div>
                              <div className="font-bold text-rose-300">
                                Dano: {relDmgPct}% PV
                              </div>
                              <div className="text-[9px] text-sky-300">
                                Cura/Esc: {relSustainPct}% PV
                              </div>
                            </div>
                          </div>
                          {pairEval && (
                            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between font-mono text-[10px]">
                              <span className="text-slate-300">
                                Índice Evolutivo (IE = Eff₂ / Eff₁):{' '}
                                <strong className="text-pink-300">
                                  {pairEval.evolutionaryIndex}x
                                </strong>{' '}
                                (Crescimento {pairEval.powerGrowthRatio}x)
                              </span>
                              <span className="text-emerald-300">
                                Faixa Alvo: [1.18x – 1.48x]
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
                      <div className="font-bold text-slate-300">
                        Premissas e Limitações do Cálculo:
                      </div>
                      {calc.assumptions.map((a, idx) => (
                        <div key={idx}>• {a}</div>
                      ))}
                      {calc.limitations.map((l, idx) => (
                        <div key={idx}>• {l}</div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectedSheet(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                  >
                    Fechar Ficha
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* MODAL DE PAUSA */}
      {isPausedModalOpen && battleState.status === 'playing' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={serverClock ? "Menu da partida" : "Partida Pausada"}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 text-center space-y-5 shadow-2xl">
            <h2 className="text-2xl font-bold font-display text-white">
              {serverClock ? "Menu da partida" : "Partida Pausada"}
            </h2>
            {serverClock && <p className="text-sm text-slate-300">O tempo da partida online continua correndo.</p>}
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Turno Atual</div>
                <div className="text-lg font-bold font-mono tabular-nums">
                  #{battleState.turnNumber}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Seu Dano Total</div>
                <div className="text-lg font-bold font-mono tabular-nums text-amber-400">
                  {localPlayer.stats.damageDealt}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setIsPausedModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Continuar Batalha</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPausedModalOpen(false);
                  onRematch();
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar Partida</span>
              </button>
              <button
                type="button"
                onClick={onLeaveMatch}
                className="w-full py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900/80 border border-rose-700 text-rose-200 font-semibold text-sm cursor-pointer"
              >
                Voltar ao Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RESULTADO (Vitória / Derrota / Revanche) */}
      {battleState.status === 'finished' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Resultado da Partida"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 text-center space-y-5 shadow-2xl">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/50 text-amber-300 mx-auto">
              <Sparkles className="w-7 h-7" />
            </div>

            <div>
              <h2
                className={`text-3xl font-bold font-display ${
                  battleState.isDraw
                    ? 'text-amber-300'
                    : localWon
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {battleState.isDraw
                  ? 'EMPATE SIMÉTRICO'
                  : localWon
                  ? 'VITÓRIA!'
                  : 'DERROTA'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {
                  battleState.combatLog[battleState.combatLog.length - 1]
                    ?.message
                }
              </p>
            </div>

            {/* 4 Stat Tiles Tabulares (Separando Dano Efetivo em PV, Dano em Escudo, Cura Efetiva e Rodadas — §12) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Dano em PV</div>
                <div className="text-base font-bold font-mono tabular-nums text-rose-400">
                  {localPlayer.stats.effectiveHpDamageDealt}
                </div>
                <div className="text-[9px] font-mono text-sky-400">
                  Escudo: {localPlayer.stats.shieldDamageDealt}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Cura Efetiva</div>
                <div className="text-base font-bold font-mono tabular-nums text-emerald-400">
                  {localPlayer.stats.effectiveHealingDone}
                </div>
                <div className="text-[9px] font-mono text-slate-400">
                  Overheal: {localPlayer.stats.overhealDone}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Pressão Líquida</div>
                <div className="text-base font-bold font-mono tabular-nums text-amber-300">
                  {localPlayer.stats.netOffensivePressure}
                </div>
                <div className="text-[9px] font-mono text-slate-400">
                  Skills: {localPlayer.stats.abilitiesCast}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Rodadas / Turnos</div>
                <div className="text-base font-bold font-mono tabular-nums text-sky-300">
                  {battleState.completedRounds}R · {battleState.turnNumber}T
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onRematch}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-sm hover:brightness-110 cursor-pointer"
              >
                Jogar Revanche
              </button>
              <button
                type="button"
                onClick={onLeaveMatch}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
              >
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
