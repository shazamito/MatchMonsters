import React from 'react';
import { Clock } from 'lucide-react';
import type { MonsterDefinition, MonsterInstance } from '../core/rules/types';
import { getMonsterAbilityUnits, summarizeUnit } from '../core/abilities/abilityRegistry';

interface AbilityLifecyclePanelProps {
  def: MonsterDefinition;
  instance: MonsterInstance;
}

/**
 * Painel de ciclo de vida das habilidades (§26/§27).
 * Para cada habilidade não-primária mostra: estado atual (disponível / efeito
 * ativo / recarga), duração restante do efeito, recarga total, uptime máximo
 * teórico, categoria de poder e grupo compartilhado.
 */
export function AbilityLifecyclePanel({ def, instance }: AbilityLifecyclePanelProps) {
  const units = getMonsterAbilityUnits(def);
  const states = instance.abilityStates ?? [];
  const rows = units.units.filter((u) => u.kind !== 'primary');

  if (rows.length === 0) {
    return (
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400">
        Esta forma não possui habilidades com recarga própria: o efeito secundário
        é resolvido dentro da própria habilidade primária.
      </div>
    );
  }

  return (
    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-sky-300" />
        Ciclo de vida das habilidades
      </div>

      {rows.map((unit) => {
        const st = states.find((s) => s.unitId === unit.unitId);
        const phase = st?.phase ?? 'available';
        const isActive = phase === 'effect_active';
        const isCooldown = phase === 'cooldown';
        const badge = isActive
          ? `EFEITO ATIVO — ${st?.effectRemainingTurns ?? 0}t`
          : isCooldown
          ? `RECARGA — ${st?.remainingCooldown ?? 0}t`
          : 'DISPONÍVEL';
        const badgeClass = isActive
          ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
          : isCooldown
          ? 'bg-slate-800 border-slate-600 text-slate-300'
          : 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200';

        return (
          <div
            key={unit.unitId}
            className="rounded-lg border border-slate-800 bg-slate-900/60 p-2 space-y-1"
            data-testid={`lifecycle-${unit.unitId}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-100 truncate">
                {unit.kind === 'passive' ? 'Passiva' : 'Secundária'} · {unit.name}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${badgeClass}`}
              >
                {badge}
              </span>
            </div>
            <p className="text-[10.5px] text-slate-300 leading-snug">
              {summarizeUnit(unit)}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[9.5px] font-mono text-slate-400">
              <span>
                Gatilho:{' '}
                <strong className="text-slate-200">{unit.trigger}</strong>
              </span>
              <span>
                Efeito:{' '}
                <strong className="text-amber-200">
                  {unit.effectDurationTurns}t
                </strong>
              </span>
              <span>
                Recarga:{' '}
                <strong className="text-sky-200">{unit.cooldownTurns}t</strong>
              </span>
              <span>
                Uptime:{' '}
                <strong className="text-emerald-200">
                  {(unit.theoreticalUptime * 100).toFixed(0)}%
                </strong>
              </span>
            </div>
            <div className="text-[9.5px] text-slate-500 font-mono">
              Categoria: {unit.category} · Poder: {unit.powerScore.toFixed(1)} UP ·{' '}
              {unit.sharedCooldownGroup
                ? `Grupo compartilhado: ${unit.sharedCooldownGroup}`
                : 'Sem grupo compartilhado'}
            </div>
            {isActive && (
              <div className="text-[9.5px] text-amber-300/90 font-mono">
                Recarga de {unit.cooldownTurns}t começa APÓS o encerramento do
                efeito.
              </div>
            )}
            {isCooldown && (
              <div className="text-[9.5px] text-sky-300/90 font-mono">
                Restam {st?.remainingCooldown ?? 0} turno(s) próprios completos.
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
