/**
 * Modelo analítico de orçamento de poder [H].
 * Todas as constantes abaixo são HIPÓTESES CALIBRÁVEIS, não medições. O simulador headless
 * (tools/simulation) produz os números observados; este modelo serve para comparar formas,
 * detectar outliers e explicar cálculos na ficha (nível 3). Unidade: "PV-equivalente" (PVe).
 */
import { primaryDamageProfile, type Catalog, type Effect, type FormDef, type TriggeredDef } from '@mm/engine';

export const MODEL = {
  /** Mana média que um monstro recebe por turno próprio do seu elemento [H] (refinar com simulação). */
  manaPerTurn: 3.2,
  /** Ações manuais médias por turno [H]. */
  actionsPerTurn: 2.2,
  /** Valor de 1 fruta em PVe (evolução custa 4 frutas) [H]. */
  fruit: 1.5,
  /** Valor de 1 mana em PVe (≈ dano médio por mana das primárias) [H]. */
  mana: 1.2,
  /** Valor de uma ação extra em PVe [H]. */
  action: 6,
  /** Dano recebido médio por turno próprio do adversário (para escudos/mitigação/espinhos) [H]. */
  incomingPerTurn: 14,
  /** Golpes recebidos por turno (para mitigação por golpe) [H]. */
  hitsPerTurn: 2,
  /** Peso de cura/escudo em relação a dano [H]. */
  sustain: 0.8,
  /** Probabilidade por turno de gatilhos passivos [H]. */
  passiveChance: {
    match3: 0.75,
    match4: 0.35,
    match5: 0.12,
    cascade2: 0.3,
    cascade3: 0.12,
    damaged: 0.7,
    turn_start: 1,
  },
} as const;

export interface EffectValue {
  /** Valor imediato estimado (PVe). */
  value: number;
  /** Duração persistente (turnos próprios) — define D na fórmula de uptime. */
  duration: number;
}

export function effectValue(e: Effect): EffectValue {
  const M = MODEL;
  switch (e.k) {
    case 'damage': {
      const lo = e.randomRange ? e.randomRange[0] : e.amount;
      const hi = e.randomRange ? e.randomRange[1] : e.amount;
      const mean = ((lo + hi) / 2) * (e.hits ?? 1);
      const bonus = (e.perCharge ?? 0) * 1.5 + (e.perMarker ? e.perMarker.amount * 2 : 0) + (e.bonusIfTarget ? e.bonusIfTarget.amount * 0.5 : 0);
      return { value: mean + bonus, duration: 0 };
    }
    case 'heal':
      return { value: e.amount * M.sustain, duration: 0 };
    case 'shield':
      return { value: Math.min(e.amount, M.incomingPerTurn * e.turns) * M.sustain, duration: e.turns };
    case 'status': {
      const t = e.turns;
      const mag = e.magnitude;
      const v = (() => {
        switch (e.status) {
          case 'regen':
            return mag * t * M.sustain;
          case 'poison':
            return mag * t;
          case 'burn':
            return mag * M.actionsPerTurn * t;
          case 'curse':
          case 'vulnerable':
            return (mag / 100) * M.incomingPerTurn * t;
          case 'anti_heal':
            return (mag / 100) * 6 * t;
          case 'mana_block':
            return M.manaPerTurn * 2 * M.mana * t;
          case 'silence':
            return 4 * t;
          case 'action_loss':
            return M.action;
          case 'amplify':
            return mag;
          case 'mitigation':
            return Math.min(mag * M.hitsPerTurn, M.incomingPerTurn) * t * M.sustain;
          case 'thorns':
            return (mag / 100) * M.incomingPerTurn * t;
          case 'evasion':
            return (e.charges ?? 1) * 8;
          case 'shield':
            return Math.min(mag, M.incomingPerTurn * t) * M.sustain;
        }
      })();
      return { value: v, duration: e.status === 'action_loss' || e.status === 'amplify' ? 1 : t };
    }
    case 'mana':
      return { value: e.amount * M.mana, duration: 0 };
    case 'drain_mana':
      return { value: e.amount * M.mana * 2, duration: 0 };
    case 'fruits':
      return { value: e.amount * M.fruit, duration: 0 };
    case 'steal_fruits':
      return { value: e.amount * M.fruit * 2, duration: 0 };
    case 'charges':
      return { value: e.amount * 4, duration: 0 };
    case 'extra_action':
      return { value: M.action, duration: 0 };
    case 'convert':
      return { value: e.count * 0.8, duration: 0 };
    case 'collect':
      return { value: (e.shape === 'region' ? e.w * e.h : 4) * 0.7, duration: 0 };
    case 'destroy_region':
      return { value: e.w * e.h * (0.5 + e.dmgPerSelfTile * 0.35), duration: 0 };
    case 'freeze':
      return { value: e.count * e.turns * 0.5, duration: e.turns };
    case 'plant':
      return { value: e.count * 1.2, duration: e.turns };
    case 'purify_target_buffs':
      return { value: e.count * 4, duration: 0 };
    case 'retaliate':
      return { value: e.amount * 0.7, duration: 0 };
    case 'chance': {
      const inner = e.then.map(effectValue);
      return { value: e.p * inner.reduce((s, x) => s + x.value, 0), duration: Math.max(0, ...inner.map((x) => x.duration)) };
    }
  }
}

export interface TriggeredAnalysis {
  key: string;
  name: string;
  kind: 'secondary' | 'passive';
  valuePerActivation: number;
  /** D: turnos próprios com efeito persistente ativo. */
  duration: number;
  /** C: recarga pós-efeito. */
  cooldown: number;
  /** Ciclo mínimo em turnos próprios entre ativações = max(gatilho, D + C) (+1 se D = 0, turno da ativação). */
  cycle: number;
  /** Uptime = D / (D + C) quando há efeito persistente. */
  uptime: number | null;
  valuePerTurn: number;
}

function triggerRate(def: TriggeredDef, primaryTurns: number): number {
  const t = def.trigger;
  const P = MODEL.passiveChance;
  switch (t.on) {
    case 'primary':
      return 1 / primaryTurns;
    case 'turn_start':
      return P.turn_start;
    case 'match':
      return t.minLine >= 5 ? P.match5 : t.minLine === 4 ? P.match4 : P.match3;
    case 'cascade':
      return t.minDepth >= 3 ? P.cascade3 : P.cascade2;
    case 'damaged':
      return P.damaged;
  }
}

export function analyzeTriggered(def: TriggeredDef, form: FormDef): TriggeredAnalysis {
  const vals = def.effects.map(effectValue);
  const value = vals.reduce((s, v) => s + v.value, 0);
  const duration = Math.max(0, ...vals.map((v) => v.duration));
  const primaryTurns = Math.max(1, form.primary.manaCost / MODEL.manaPerTurn);
  const rate = triggerRate(def, primaryTurns);
  const minCycle = (duration > 0 ? duration : 1) + def.cooldown;
  const cycle = Math.max(1 / rate, minCycle);
  return {
    key: def.key,
    name: def.name,
    kind: def.kind,
    valuePerActivation: round(value),
    duration,
    cooldown: def.cooldown,
    cycle: round(cycle),
    uptime: duration > 0 ? round(duration / (duration + def.cooldown)) : null,
    valuePerTurn: round(value / cycle),
  };
}

export interface FormAnalysis {
  formId: string;
  name: string;
  stage: 1 | 2;
  manaCost: number;
  primary: { guaranteed: number; expected: number; potential: number; expectedPerMana: number; perTurn: number };
  triggered: TriggeredAnalysis[];
  /** Orçamento por turno próprio (PVe/turno) [H]. */
  budgetPerTurn: number;
}

export function analyzeForm(form: FormDef): FormAnalysis {
  const prof = primaryDamageProfile(form);
  const primaryTurns = Math.max(1, form.primary.manaCost / MODEL.manaPerTurn);
  const triggered = form.abilities.map((a) => analyzeTriggered(a, form));
  const perTurn = prof.expected / primaryTurns;
  return {
    formId: form.id,
    name: form.name,
    stage: form.stage,
    manaCost: form.primary.manaCost,
    primary: {
      guaranteed: prof.guaranteed,
      expected: round(prof.expected),
      potential: prof.potential,
      expectedPerMana: round(prof.expected / form.primary.manaCost),
      perTurn: round(perTurn),
    },
    triggered,
    budgetPerTurn: round(perTurn + triggered.reduce((s, t) => s + t.valuePerTurn, 0)),
  };
}

export interface SpeciesReport {
  speciesId: string;
  base: FormAnalysis;
  evolved: FormAnalysis | null;
  /** Índice evolutivo = orçamento evoluído / orçamento base [H]. */
  evolutionIndex: number | null;
}

export function analyzeCatalog(catalog: Catalog): SpeciesReport[] {
  return catalog.baseFormIds.map((id) => {
    const base = catalog.forms[id]!;
    const evoDef = base.evolvesTo ? catalog.forms[base.evolvesTo] : undefined;
    const a = analyzeForm(base);
    const b = evoDef ? analyzeForm(evoDef) : null;
    return { speciesId: base.speciesId, base: a, evolved: b, evolutionIndex: b ? round(b.budgetPerTurn / a.budgetPerTurn) : null };
  });
}

/** Estatística descritiva simples para detectar outliers (|z| > limite). */
export function outliers(values: { id: string; v: number }[], zLimit = 2): { id: string; v: number; z: number }[] {
  const mean = values.reduce((s, x) => s + x.v, 0) / values.length;
  const sd = Math.sqrt(values.reduce((s, x) => s + (x.v - mean) ** 2, 0) / values.length) || 1;
  return values.map((x) => ({ ...x, z: round((x.v - mean) / sd) })).filter((x) => Math.abs(x.z) > zLimit);
}

/** Intervalo de confiança de Wilson (95%) para taxas de vitória observadas no simulador. */
export function wilson(wins: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 1];
  const p = wins / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [round((c - m) / d, 4), round((c + m) / d, 4)];
}

export function round(x: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
