import type { Category, Element, GameEvent, StatusKind } from '@mm/engine';

/** Efeitos sonoros da batalha (todos sintetizados em tempo real com Web Audio; nenhum arquivo de som). */
export type SfxId =
  | 'swap'
  | 'match'
  | 'pop'
  | 'mana'
  | 'fruitGain'
  | 'primary'
  | 'secondary'
  | 'passive'
  | 'hit'
  | 'block'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'tick'
  | 'evolve'
  | 'extra'
  | 'control'
  | 'bonus'
  | 'timeout'
  | 'shuffle'
  | 'myTurn'
  | 'ready'
  | 'eliminated'
  | 'boost'
  | 'reject';

export interface SfxCall {
  id: SfxId;
  /** Categoria da gema (elemento ou fruta) ou elemento do monstro que agiu. */
  cat?: Category;
  /** Nível da cascata (sobe o tom a cada queda). */
  cascade?: number;
  /** Tamanho da maior linha da combinação (4+ ganha brilho extra). */
  line?: number;
  /** Intensidade 0..1 (dano, cura). */
  power?: number;
  /** Tipo de efeito de estado, para o som do tique. */
  status?: StatusKind;
  /** Lance de quem está nesta tela (os do adversário tocam um pouco mais baixo). */
  mine?: boolean;
  /** Som de detalhe: some quando a fila acelera para alcançar o servidor. */
  minor?: boolean;
}

export interface SfxContext {
  me: number | null;
  formElement: (formId: string) => Element | undefined;
  abilityKind: (formId: string, key: string) => 'secondary' | 'passive' | undefined;
  /** Elemento do monstro no assento/slot (para a mana). */
  slotElement: (seat: number, slot: number) => Element | undefined;
}

const BUFFS = new Set<StatusKind>(['shield', 'regen', 'amplify', 'mitigation', 'thorns', 'evasion']);

const powerOf = (amount: number): number => Math.max(0.25, Math.min(1, amount / 12));

/** Som que acompanha um evento da partida, no instante em que a fila de apresentação o mostra. */
export function sfxFor(e: GameEvent, ctx: SfxContext): SfxCall | null {
  const mineSeat = (seat: number) => ctx.me !== null && seat === ctx.me;
  switch (e.type) {
    case 'SWAP':
      return { id: 'swap', mine: mineSeat(e.seat) };
    case 'MATCH_FOUND':
      return { id: 'match', cat: e.cat, cascade: e.source === 'natural' ? e.cascade : 0, line: e.maxLine, mine: mineSeat(e.seat) };
    case 'TILES_REMOVED':
      return e.reason === 'match' ? { id: 'pop', minor: true } : { id: 'pop', power: 0.8, minor: true };
    case 'RESOURCE': {
      const d = e.delta;
      if (d.effective <= 0) return null;
      if (d.resource === 'mana' && d.slot !== null) return { id: 'mana', cat: ctx.slotElement(d.seat, d.slot), mine: mineSeat(d.seat), minor: true };
      if (d.resource === 'fruits') return { id: 'fruitGain', cat: 'fruit', mine: mineSeat(d.seat), minor: true };
      return null;
    }
    case 'PRIMARY':
      return { id: 'primary', cat: ctx.formElement(e.formId), power: powerOf(e.manaSpent), mine: mineSeat(e.seat) };
    case 'ABILITY': {
      const kind = ctx.abilityKind(e.formId, e.key);
      return { id: kind === 'passive' ? 'passive' : 'secondary', cat: ctx.formElement(e.formId), mine: mineSeat(e.seat) };
    }
    case 'DAMAGE':
      if (e.applied > 0) return { id: 'hit', power: powerOf(e.applied), mine: mineSeat(e.source) };
      return { id: 'block', mine: mineSeat(e.source) };
    case 'HEAL':
      return e.effective > 0 ? { id: 'heal', power: powerOf(e.effective), mine: mineSeat(e.seat) } : null;
    case 'STATUS_APPLIED':
      return { id: BUFFS.has(e.status.kind) ? 'buff' : 'debuff', status: e.status.kind, mine: mineSeat(e.status.sourceSeat) };
    case 'STATUS_TICK':
      return { id: 'tick', status: e.kind, minor: true };
    case 'EVOLVED':
      return { id: 'evolve', cat: ctx.formElement(e.to), mine: mineSeat(e.seat) };
    case 'BOOSTED':
      return { id: 'boost', mine: mineSeat(e.seat) };
    case 'EXTRA_ACTION':
      return e.granted ? { id: 'extra', mine: mineSeat(e.seat) } : null;
    case 'CONTROL_APPLIED':
      return { id: 'control', mine: mineSeat(e.seat) };
    case 'MATCH_BONUS':
      return { id: 'bonus', line: e.tier, mine: mineSeat(e.seat) };
    case 'TIMEOUT':
      return { id: 'timeout', mine: mineSeat(e.seat) };
    case 'SHUFFLE':
      return { id: 'shuffle' };
    case 'TURN_STARTED':
      return mineSeat(e.seat) ? { id: 'myTurn', mine: true } : null;
    case 'LIFECYCLE':
      return mineSeat(e.seat) && e.from === 'COOLDOWN' && e.to === 'READY' ? { id: 'ready', mine: true, minor: true } : null;
    case 'PLAYER_ELIMINATED':
      return { id: 'eliminated', mine: mineSeat(e.seat) };
    default:
      return null;
  }
}
