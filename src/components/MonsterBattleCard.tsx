import React from 'react';
import {
  MonsterDefinition,
  MonsterInstance,
} from '../core/rules/types';
import { getMonsterById } from '../content/monsters/catalog';
import { getMonsterAbilityUnits } from '../core/abilities/abilityRegistry';
import { toAbilityUiView } from '../core/abilities/lifecycleEngine';
import type { AbilityRuntimeState } from '../core/abilities/lifecycleTypes';
import {
  ELEMENT_THEME,
  GemIconSvg,
  MonsterPortraitSvg,
} from './MonsterArtwork';
import { Sparkles, Zap } from 'lucide-react';

interface MonsterBattleCardProps {
  monster: MonsterInstance;
  monsterIndex: number;
  isOwner: boolean;
  isMyTurn: boolean;
  playerBerries: number;
  evolutionCost: number;
  boostCost: number;
  movesRemaining: number;
  colorblindMode: boolean;
  isCastingHighlight?: boolean;
  isPassiveHighlight?: boolean;
  isActiveSideTurn?: boolean;
  onEvolve?: (index: number) => void;
  onBoost?: (index: number) => void;
  onInspect: (
    def: MonsterDefinition,
    instance: MonsterInstance,
    isOwner: boolean
  ) => void;
}

interface CooldownVisual {
  unitId: string;
  kind: 'secondary' | 'passive';
  name: string;
  state: 'available' | 'effect_active' | 'cooldown';
  remainingCooldown: number;
  cooldownTurns: number;
  effectRemainingTurns: number;
  effectDurationTurns: number;
  detail: string;
  category: string;
}

/**
 * Deriva os indicadores visuais de disponibilidade das habilidades
 * secundária/passiva do monstro (§26): disponível, efeito ativo ou recarga.
 */
export function buildCooldownVisuals(
  def: MonsterDefinition,
  monster: MonsterInstance
): CooldownVisual[] {
  const units = getMonsterAbilityUnits(def);
  const states = monster.abilityStates ?? [];
  const out: CooldownVisual[] = [];
  for (const unit of units.units) {
    if (unit.kind === 'primary') continue;
    const st = states.find((s) => s.unitId === unit.unitId);
    if (!st) continue;
    const view = toAbilityUiView({ unit, state: st });
    out.push({
      unitId: unit.unitId,
      kind: unit.kind === 'passive' ? 'passive' : 'secondary',
      name: unit.name,
      state:
        view.state === 'effect_active'
          ? 'effect_active'
          : view.state === 'cooldown'
          ? 'cooldown'
          : 'available',
      remainingCooldown: view.remainingCooldown,
      cooldownTurns: view.cooldownTurns,
      effectRemainingTurns: view.effectRemainingTurns,
      effectDurationTurns: view.effectDurationTurns,
      detail: view.detail,
      category: view.category,
    });
  }
  return out;
}

function CooldownRing({
  progress,
  tone,
  size = 18,
}: {
  /** 0 = recém entrou em recarga, 1 = disponível. */
  progress: number;
  tone: 'ready' | 'waiting' | 'active';
  size?: number;
}) {
  const radius = (size - 3) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const stroke =
    tone === 'ready'
      ? '#34D399'
      : tone === 'active'
      ? '#FBBF24'
      : '#64748B';
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={2.4}
        className="cooldown-ring-track"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={2.4}
        stroke={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
        className="cooldown-ring-fill"
      />
    </svg>
  );
}

function AbilityStateChip({
  visual,
  isPassive,
}: {
  visual: CooldownVisual;
  isPassive: boolean;
}) {
  const isActive = visual.state === 'effect_active';
  const isReady = visual.state === 'available';
  const total = Math.max(
    1,
    isActive ? visual.effectDurationTurns : visual.cooldownTurns
  );
  const remaining = isActive
    ? visual.effectRemainingTurns
    : visual.remainingCooldown;
  const progress = isReady
    ? 1
    : isActive
    ? 1 - remaining / total
    : 1 - remaining / total;

  const label = isActive
    ? `${remaining}t`
    : isReady
    ? 'OK'
    : `${remaining}t`;

  const toneClass = isActive
    ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
    : isReady
    ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-200'
    : 'bg-slate-950 border-slate-700 text-slate-400';

  return (
    <span
      data-testid={`ability-chip-${visual.unitId}`}
      data-ability-state={visual.state}
      data-cooldown-remaining={visual.remainingCooldown}
      data-effect-remaining={visual.effectRemainingTurns}
      title={`${isPassive ? 'Passiva' : 'Secundária'} [${visual.name}] — ${
        visual.detail
      } (cooldown ${visual.cooldownTurns}t${
        visual.effectDurationTurns > 0
          ? `, efeito ${visual.effectDurationTurns}t`
          : ''
      })`}
      className={`px-1 py-[1px] rounded border text-[8.5px] font-black flex items-center gap-0.5 leading-none whitespace-nowrap tabular-nums ${toneClass} ${
        isActive ? 'animate-pulse' : ''
      }`}
    >
      <CooldownRing
        progress={progress}
        tone={isReady ? 'ready' : isActive ? 'active' : 'waiting'}
        size={12}
      />
      {isPassive ? (
        <Sparkles className="w-2.5 h-2.5 shrink-0" />
      ) : (
        <Zap className="w-2.5 h-2.5 shrink-0" />
      )}
      <span>{label}</span>
    </span>
  );
}

export function MonsterBattleCard({
  monster,
  monsterIndex,
  isOwner,
  isMyTurn,
  playerBerries,
  evolutionCost,
  boostCost,
  movesRemaining,
  colorblindMode,
  isCastingHighlight = false,
  isPassiveHighlight = false,
  isActiveSideTurn = true,
  onEvolve,
  onBoost,
  onInspect,
}: MonsterBattleCardProps) {
  const def = getMonsterById(monster.definitionId);
  if (!def) return null;

  const theme = ELEMENT_THEME[def.element];
  const manaPct = Math.min(
    100,
    Math.round((monster.currentMana / def.manaCost) * 100)
  );
  const cooldownVisuals = buildCooldownVisuals(def, monster);

  const canEvolve =
    isOwner &&
    isMyTurn &&
    Boolean(def.evolution) &&
    playerBerries >= evolutionCost &&
    movesRemaining >= 1;

  const canBoost =
    isOwner &&
    isMyTurn &&
    monster.isEvolved &&
    !def.evolution &&
    playerBerries >= boostCost &&
    movesRemaining >= 1;

  const getDisabledReason = (cost: number, isBoostAction: boolean): string => {
    if (!isMyTurn) return 'Aguardando seu turno';
    if (movesRemaining < 1) return 'Sem jogadas disponíveis';
    if (playerBerries < cost) {
      return `Frutas insuficientes (${playerBerries}/${cost})`;
    }
    return isBoostAction ? 'Pronto para Reforçar (+4 Mana)' : 'Pronto para Evoluir';
  };

  const evolveTooltip = canEvolve
    ? `Evoluir ${def.name} (${evolutionCost} frutas + 1 jogada)`
    : `Indisponível: ${getDisabledReason(evolutionCost, false)}`;

  const boostTooltip = canBoost
    ? `Reforçar ${def.name} (${boostCost} frutas + 1 jogada → +4 mana)`
    : `Indisponível: ${getDisabledReason(boostCost, true)}`;

  const showAction = isOwner && (def.evolution || monster.isEvolved);
  const actionEnabled = def.evolution ? canEvolve : canBoost;
  const actionTooltip = def.evolution ? evolveTooltip : boostTooltip;

  return (
    <div
      data-testid={`monster-card-${isOwner ? 'player' : 'enemy'}-${monsterIndex}`}
      className={`relative flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-xl bg-slate-900/95 border transition-all duration-200 ${
        isCastingHighlight
          ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.45)] z-20 anim-cast-aura'
          : manaPct >= 100
          ? `${theme.borderColor} shadow-[0_0_12px_rgba(251,191,36,0.22)]`
          : isActiveSideTurn
          ? isOwner
            ? 'border-emerald-500/45'
            : 'border-amber-500/50'
          : 'border-slate-800/80'
      } ${isActiveSideTurn ? 'brightness-100' : 'brightness-[0.88]'}`}
    >
      {/* Retrato clicável para abrir a Ficha de 3 Níveis */}
      <button
        type="button"
        onClick={() => onInspect(def, monster, isOwner)}
        aria-label={`Inspecionar ficha completa de ${def.name}`}
        className="relative shrink-0 w-9 h-9 xs:w-10 xs:h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
      >
        <MonsterPortraitSvg
          monsterId={def.id}
          skinId={monster.skinId}
          size={38}
          className="animate-float"
        />
        <span
          className="absolute -top-1 -left-1"
          title={`Elemento: ${theme.name} (${theme.shapeName})`}
        >
          <GemIconSvg
            category={def.element}
            size={13}
            colorblindMode={colorblindMode}
          />
        </span>
        {monster.isEvolved && (
          <span
            title="Forma Evoluída"
            className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 text-[7px] font-extrabold px-0.5 rounded shadow leading-tight"
          >
            EVO
          </span>
        )}
        {monster.charges > 0 && (
          <span
            title={`Cargas acumuladas: ${monster.charges}/${def.maxCharges}`}
            className="absolute -bottom-1 left-0 px-0.5 rounded bg-amber-500/90 text-slate-950 font-mono text-[7px] font-black leading-tight"
          >
            ⚡{monster.charges}
          </span>
        )}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => onInspect(def, monster, isOwner)}
              className="text-[11px] sm:text-[13px] font-bold text-slate-100 truncate hover:text-amber-300 text-left cursor-pointer"
            >
              {def.name}
            </button>
            <span className="hidden sm:inline-block px-1 rounded bg-slate-800/90 border border-slate-700/70 text-[8px] font-semibold text-slate-300 shrink-0">
              {def.role}
            </span>
            {def.specialMechanic === 'stance_toggle' && (
              <span
                title={
                  monster.stance === 'offensive'
                    ? 'Postura Ofensiva ativa'
                    : 'Postura Suporte ativa'
                }
                className={`px-1 rounded border text-[8px] font-bold shrink-0 ${
                  monster.stance === 'offensive'
                    ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                    : 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                }`}
              >
                {monster.stance === 'offensive' ? '⚔️' : '💚'}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] sm:text-[11px] font-mono tabular-nums font-extrabold shrink-0 ${
              manaPct >= 80 ? 'text-amber-300' : 'text-slate-200'
            }`}
            title={`Mana: ${monster.currentMana}/${def.manaCost} — a habilidade primária dispara automaticamente ao completar`}
          >
            {monster.currentMana}/{def.manaCost}M
          </span>
        </div>

        {/* Barra de Mana Individual */}
        <div className="mt-0.5 h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${theme.bgGradient} transition-all duration-300 ${
              manaPct >= 100 ? 'animate-pulse' : ''
            }`}
            style={{ width: `${manaPct}%` }}
          />
        </div>

        {/* Estados de disponibilidade das habilidades (§26) + ação Evoluir/Reforçar */}
        <div className="mt-0.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            {cooldownVisuals.map((visual) => (
              <AbilityStateChip
                key={visual.unitId}
                visual={visual}
                isPassive={visual.kind === 'passive'}
              />
            ))}
            {cooldownVisuals.length === 0 && (
              <span className="text-[9px] text-slate-500 truncate">
                Sem recarga
              </span>
            )}
          </div>

          {showAction && (
            <button
              type="button"
              disabled={!actionEnabled}
              onClick={() =>
                def.evolution
                  ? onEvolve?.(monsterIndex)
                  : onBoost?.(monsterIndex)
              }
              title={actionTooltip}
              aria-label={actionTooltip}
              className={`shrink-0 h-5 min-w-5 px-1 rounded-md text-[8px] font-black transition-all flex items-center justify-center gap-0.5 leading-none ${
                actionEnabled
                  ? def.evolution
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow ring-1 ring-pink-300/60 hover:brightness-110 cursor-pointer'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow ring-1 ring-amber-300/70 hover:brightness-110 cursor-pointer'
                  : 'bg-slate-800/85 text-slate-500 border border-slate-700/80 cursor-not-allowed'
              }`}
            >
              {def.evolution ? (
                <>
                  <span className="opacity-80">EVO</span>
                  <span className="font-mono tabular-nums">
                    {playerBerries}/{evolutionCost}
                  </span>
                </>
              ) : (
                <>
                  <Zap className="w-2.5 h-2.5" />
                  <span className="font-mono tabular-nums">
                    {playerBerries}/{boostCost}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
