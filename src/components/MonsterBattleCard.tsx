import React from 'react';
import {
  MonsterDefinition,
  MonsterInstance,
} from '../core/rules/types';
import { getMonsterById } from '../content/monsters/catalog';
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
    return isBoostAction
      ? 'Pronto para Reforçar (+4 Mana)'
      : 'Pronto para Evoluir';
  };

  const evolveTooltip = canEvolve
    ? `Evoluir ${def.name} (${evolutionCost} frutas + 1 jogada)`
    : `Indisponível: ${getDisabledReason(evolutionCost, false)}`;

  const boostTooltip = canBoost
    ? `Reforçar ${def.name} (${boostCost} frutas + 1 jogada → +4 mana)`
    : `Indisponível: ${getDisabledReason(boostCost, true)}`;

  return (
    <div
      data-testid={`monster-card-${isOwner ? 'player' : 'enemy'}-${monsterIndex}`}
      className={`relative flex items-center gap-2 p-1.5 sm:p-2 rounded-xl bg-slate-900/95 border transition-all duration-200 ${
        isCastingHighlight
          ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-500/15 scale-[1.02] shadow-[0_0_24px_rgba(245,158,11,0.45)] z-20'
          : manaPct >= 80
          ? `${theme.borderColor} shadow-[0_0_12px_rgba(251,191,36,0.18)]`
          : isActiveSideTurn
          ? isOwner
            ? 'border-emerald-500/45 shadow-[0_0_10px_rgba(16,185,129,0.12)]'
            : 'border-amber-500/50 shadow-[0_0_10px_rgba(245,158,11,0.16)]'
          : 'border-slate-800/80'
      } ${isActiveSideTurn ? 'brightness-100' : 'brightness-[0.86]'}`}
    >
      {/* Retrato maior e expressivo clicável para abrir a Ficha de 3 Níveis (§16, §22) */}
      <button
        type="button"
        onClick={() => onInspect(def, monster, isOwner)}
        aria-label={`Inspecionar ficha completa de ${def.name}`}
        className="relative shrink-0 w-12 h-12 sm:w-13 sm:h-13 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
      >
        <MonsterPortraitSvg
          monsterId={def.id}
          skinId={monster.skinId}
          size={46}
          className="animate-float"
        />
        <span
          className="absolute -top-1 -left-1"
          title={`Elemento: ${theme.name} (${theme.shapeName})`}
        >
          <GemIconSvg
            category={def.element}
            size={16}
            colorblindMode={colorblindMode}
          />
        </span>
        {monster.isEvolved && (
          <span
            title="Forma Evoluída"
            className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 text-[8px] font-extrabold px-1 rounded shadow"
          >
            EVO
          </span>
        )}
      </button>

      {/* Nome, Papel, Barra de Mana Individual, Habilidade Primária, Passiva, Cargas e Evoluir/Reforçar */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => onInspect(def, monster, isOwner)}
              className="text-xs sm:text-[13px] font-bold text-slate-100 truncate hover:text-amber-300 text-left cursor-pointer"
            >
              {def.name}
            </button>
            <span className="hidden sm:inline-block px-1 py-0.2 rounded bg-slate-800/90 border border-slate-700/70 text-[8px] font-semibold text-slate-300 shrink-0">
              {def.role}
            </span>
            {def.specialMechanic === 'stance_toggle' && (
              <span
                title={
                  monster.stance === 'offensive'
                    ? 'Postura Ofensiva ativa: próximo disparo causa dano elevado e converte gemas para o aliado'
                    : 'Postura Suporte ativa: próximo disparo cura PV, causa dano e gera Água'
                }
                className={`px-1 py-0.2 rounded border text-[8px] font-bold shrink-0 ${
                  monster.stance === 'offensive'
                    ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                    : 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                }`}
              >
                {monster.stance === 'offensive' ? '⚔️ OFENSIVA' : '💚 SUPORTE'}
              </span>
            )}
          </div>
          <span
            className={`text-[11px] font-mono tabular-nums font-extrabold shrink-0 ${
              manaPct >= 80 ? 'text-amber-300' : 'text-slate-200'
            }`}
          >
            {monster.currentMana}/{def.manaCost}M
          </span>
        </div>

        {/* Barra de Mana Individual */}
        <div className="mt-1 h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${theme.bgGradient} transition-all duration-300`}
            style={{ width: `${manaPct}%` }}
          />
        </div>

        {/* Habilidade Primária + Passiva / Cargas / Evoluir ou Reforçar */}
        <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-slate-300">
          <div className="flex items-center gap-1 min-w-0 truncate">
            <button
              type="button"
              onClick={() => onInspect(def, monster, isOwner)}
              className="truncate hover:text-amber-300 text-left flex items-center gap-0.5 cursor-pointer min-w-0"
              title={`Habilidade Primária [${def.ability.name}]: ${def.ability.description}`}
            >
              <Zap className="w-2.5 h-2.5 text-amber-400 shrink-0" />
              <span className="truncate font-semibold">{def.ability.name}</span>
            </button>
            {def.passive && (
              <button
                type="button"
                onClick={() => onInspect(def, monster, isOwner)}
                title={`Passiva [${def.passive.name}]: ${def.passive.description}`}
                className={`px-1 py-0.2 rounded border text-[9px] font-semibold flex items-center gap-0.5 cursor-pointer shrink-0 ${
                  isPassiveHighlight
                    ? 'bg-emerald-500/30 border-emerald-300 text-emerald-200 animate-pulse'
                    : 'bg-slate-950 border-slate-700/80 text-sky-300 hover:border-sky-400'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate max-w-[68px]">{def.passive.name}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {monster.charges > 0 && (
              <span
                title={`Cargas acumuladas: ${monster.charges}/${def.maxCharges}`}
                className="px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono tabular-nums text-[9px] font-bold"
              >
                ⚡{monster.charges}/{def.maxCharges}
              </span>
            )}

            {/* Botão Contextual de Evoluir (4 Frutas + 1 Jogada) com motivo explícito quando indisponível (§7.5) */}
            {isOwner && def.evolution && (
              <button
                type="button"
                disabled={!canEvolve}
                onClick={() => onEvolve?.(monsterIndex)}
                title={evolveTooltip}
                aria-label={evolveTooltip}
                className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold transition-all flex items-center gap-0.5 leading-tight ${
                  canEvolve
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow hover:brightness-110 cursor-pointer ring-1 ring-pink-300/60'
                    : 'bg-slate-800/85 text-slate-400 border border-slate-700/80 cursor-not-allowed'
                }`}
              >
                <span>Evoluir</span>
                <span className="font-mono tabular-nums">
                  {playerBerries}/{evolutionCost}F·1J
                </span>
              </button>
            )}

            {/* Botão Contextual de Reforçar / Boost (4 Frutas + 1 Jogada → +4 Mana) */}
            {isOwner && !def.evolution && monster.isEvolved && (
              <button
                type="button"
                disabled={!canBoost}
                onClick={() => onBoost?.(monsterIndex)}
                title={boostTooltip}
                aria-label={boostTooltip}
                className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold transition-all flex items-center gap-0.5 leading-tight ${
                  canBoost
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow hover:brightness-110 cursor-pointer ring-1 ring-amber-300/70'
                    : 'bg-slate-800/85 text-slate-400 border border-slate-700/80 cursor-not-allowed'
                }`}
              >
                <Zap className="w-2.5 h-2.5" />
                <span>Reforçar</span>
                <span className="font-mono tabular-nums">
                  {playerBerries}/{boostCost}F·1J
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
