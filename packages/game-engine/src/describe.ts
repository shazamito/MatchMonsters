import type { Category, DamageEffect, Effect, Element, FormDef, Role, StatusKind, Trigger, TriggeredDef } from './types.ts';

/** Textos pt-BR gerados a partir dos MESMOS parâmetros usados pelo motor (fonte única). */

export const ELEMENT_LABEL: Record<Category, string> = {
  fire: 'Fogo',
  water: 'Água',
  earth: 'Terra',
  electric: 'Elétrico',
  psychic: 'Psíquico',
  fruit: 'Frutas',
};

export const ROLE_LABEL: Record<Role, string> = {
  atacante: 'Atacante',
  pesado: 'Pesado',
  rapido: 'Rápido',
  suporte: 'Suporte',
  curandeiro: 'Curandeiro ofensivo',
  defensor: 'Defensor',
  controlador: 'Controlador',
  manipulador: 'Manipulador',
  acumulador: 'Acumulador',
  economia: 'Economia',
  combador: 'Combador',
  marcador: 'Marcador',
  inibidor: 'Inibidor',
  risco: 'Risco',
};

export const STATUS_INFO: Record<StatusKind, { label: string; buff: boolean; text: (mag: number, charges: number | null) => string }> = {
  shield: { label: 'Escudo', buff: true, text: (m) => `absorve até ${m} de dano` },
  regen: { label: 'Regeneração', buff: true, text: (m) => `cura ${m} PV no início de cada turno próprio coberto` },
  poison: { label: 'Veneno', buff: false, text: (m) => `causa ${m} de dano no início de cada turno do portador` },
  burn: { label: 'Queimadura', buff: false, text: (m) => `causa ${m} de dano por ação manual realizada pelo portador` },
  curse: { label: 'Maldição', buff: false, text: (m) => `dano direto recebido +${m}%` },
  vulnerable: { label: 'Vulnerável', buff: false, text: (m) => `dano direto recebido +${m}% (penalidade própria)` },
  anti_heal: { label: 'Corta-cura', buff: false, text: (m) => `cura recebida −${m}%` },
  mana_block: { label: 'Bloqueio de mana', buff: false, text: () => 'monstros não ganham mana do tabuleiro' },
  silence: { label: 'Silêncio', buff: false, text: () => 'secundárias e passivas não ativam' },
  action_loss: { label: 'Sono', buff: false, text: () => 'perde 1 ação no início do turno afetado (mínimo de 1 ação garantida)' },
  amplify: { label: 'Amplificação', buff: true, text: (m) => `próxima primária causa +${m} de dano` },
  mitigation: { label: 'Mitigação', buff: true, text: (m, c) => `reduz ${m} de dano direto por golpe${c ? ` (${c} golpes)` : ''}` },
  thorns: { label: 'Espinhos', buff: true, text: (m, c) => `reflete ${m}% do dano de habilidade recebido${c ? ` (${c} golpes)` : ''}` },
  evasion: { label: 'Ilusão', buff: true, text: (_m, c) => `anula ${c ?? 1} golpe(s) de habilidade` },
};

/** Cobertura: aplicado durante a ação cobre os N turnos seguintes; aplicado no início do turno próprio conta o turno atual. */
const turnsText = (n: number, who: 'self' | 'target', atTurnStart = false) => {
  if (who === 'self' && atTurnStart) return n <= 1 ? 'até o fim deste turno' : n === 2 ? 'até o fim do próximo turno próprio' : `até o fim do ${n - 1}º turno próprio seguinte`;
  return who === 'self'
    ? `até o fim do ${n === 1 ? 'próximo turno próprio' : `${n}º turno próprio seguinte`}`
    : `até o fim do ${n === 1 ? 'próximo turno do alvo' : `${n}º turno seguinte do alvo`}`;
};

export function describeDamage(e: DamageEffect, ownElement?: Element): string {
  void ownElement;
  const base = e.randomRange ? `${e.randomRange[0]}–${e.randomRange[1]} (sorteio verificável)` : `${e.amount}`;
  let s = e.hits && e.hits > 1 ? `${e.hits} golpes de ${base} de dano` : `${base} de dano`;
  s += e.target === 'attacker' ? ' ao atacante' : ' ao alvo';
  if (e.perCharge) s += `; +${e.perCharge} por carga (consome todas as cargas)`;
  if (e.perMarker) s += `; +${e.perMarker.amount} por esporo próprio no tabuleiro (consome os esporos)`;
  if (e.bonusIfTarget) {
    const what = e.bonusIfTarget.status === 'any_buff' ? 'qualquer efeito positivo' : STATUS_INFO[e.bonusIfTarget.status].label;
    s += `; +${e.bonusIfTarget.amount} se o alvo tiver ${what}`;
  }
  if (e.hits && e.hits > 1) s += ' (em FFA/2x2 os golpes encadeiam entre inimigos vivos)';
  return s;
}

export function describeEffect(e: Effect, atTurnStart = false): string {
  switch (e.k) {
    case 'damage':
      return describeDamage(e);
    case 'heal':
      return `cura ${e.amount} PV do jogador`;
    case 'shield':
      return `escudo de ${e.amount} ${turnsText(e.turns, 'self', atTurnStart)}`;
    case 'status': {
      const info = STATUS_INFO[e.status];
      const who = e.target === 'self' ? 'self' : 'target';
      return `${info.label} ${e.target === 'self' ? 'em si' : 'no alvo'}: ${info.text(e.magnitude, e.charges ?? null)}, ${turnsText(e.turns, who, atTurnStart)}`;
    }
    case 'mana':
      return e.to === 'self_monster' ? `+${e.amount} mana para si` : `+${e.amount} mana para o monstro aliado`;
    case 'drain_mana':
      return `drena até ${e.amount} mana do monstro inimigo com mais mana para si`;
    case 'fruits':
      return `+${e.amount} frutas`;
    case 'steal_fruits':
      return `rouba até ${e.amount} fruta(s) do alvo`;
    case 'charges':
      return `+${e.amount} carga (máx. ${e.max})`;
    case 'extra_action':
      return '+1 ação (limitada pela capacidade)';
    case 'convert': {
      const to = e.to === 'self_element' ? 'o próprio elemento' : 'o elemento do aliado';
      const from = e.from === 'target_elements' ? 'dos elementos do alvo' : 'elementais de outra cor';
      return `converte ${e.count} gemas ${from} em ${to} (aleatórias; conversão não concede mana)`;
    }
    case 'collect':
      return e.shape === 'region'
        ? `coleta a região ${e.w}x${e.h} com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus de combinação)`
        : 'coleta a linha ou coluna com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus)';
    case 'destroy_region':
      return `destrói uma região ${e.w}x${e.h} ${e.select === 'random' ? 'aleatória' : 'mais densa do próprio elemento'} sem coletar; +${e.dmgPerSelfTile} de dano por gema do próprio elemento destruída`;
    case 'freeze':
      return `congela ${e.count} gemas aleatórias ${turnsText(e.turns, 'self')} (não podem ser trocadas; combinar remove)`;
    case 'plant':
      return `planta ${e.count} esporos ${turnsText(e.turns, 'self')} (adversários removem ao combinar as gemas marcadas)`;
    case 'purify_target_buffs':
      return `remove ${e.count} efeito(s) positivo(s) do alvo`;
    case 'retaliate':
      return `causa ${e.amount} de dano de retaliação ao atacante`;
    case 'chance':
      return `${Math.round(e.p * 100)}% de chance (sorteio verificável): ${e.then.map((x) => describeEffect(x, atTurnStart)).join('; ')}`;
  }
}

export function describeTrigger(t: Trigger): string {
  switch (t.on) {
    case 'primary':
      return 'Após a primária';
    case 'turn_start':
      return 'No início do turno próprio';
    case 'match': {
      const el = t.element === 'self' ? 'seu elemento' : t.element === 'any' ? 'qualquer elemento' : ELEMENT_LABEL[t.element];
      return `Ao combinar ${t.minLine}+ em linha de ${el} (combinação natural)`;
    }
    case 'cascade':
      return `Ao atingir ${t.minDepth} cascatas na própria ação`;
    case 'damaged':
      return `Ao receber ${t.minAmount}+ de dano direto de inimigo`;
  }
}

export function describeTriggered(def: TriggeredDef): string {
  return `${describeTrigger(def.trigger)}: ${def.effects.map((e) => describeEffect(e, def.trigger.on === 'turn_start')).join('; ')}. Recarga após o efeito: ${def.cooldown} turno(s) próprio(s) completo(s).`;
}

export function describePrimary(f: FormDef): string {
  return `Custa ${f.primary.manaCost} mana (ativa automaticamente): ${f.primary.effects.map((e) => describeDamage(e)).join('; ')}.`;
}

/** Dano garantido, potencial máximo e esperado da primária (sem mitigação), para fichas de cálculo. */
export function primaryDamageProfile(f: FormDef, maxCharges = 3, maxMarkers = 4): { guaranteed: number; expected: number; potential: number } {
  let g = 0;
  let ex = 0;
  let pot = 0;
  for (const e of f.primary.effects) {
    const hits = e.hits ?? 1;
    const lo = e.randomRange ? e.randomRange[0] : e.amount;
    const hi = e.randomRange ? e.randomRange[1] : e.amount;
    const mean = (lo + hi) / 2;
    const bonus = (e.perCharge ?? 0) * maxCharges + (e.perMarker ? e.perMarker.amount * maxMarkers : 0) + (e.bonusIfTarget?.amount ?? 0);
    g += lo * hits;
    ex += mean * hits;
    pot += hi * hits + bonus;
  }
  return { guaranteed: g, expected: ex, potential: pot };
}
