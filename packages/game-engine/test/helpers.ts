import { CATALOG } from '@mm/content';
import {
  DEFAULT_CONFIG,
  createMatch,
  resolveAction,
  resolveSystem,
  seedFromString,
  type Board,
  type Catalog,
  type Category,
  type GameEvent,
  type Intent,
  type MatchConfig,
  type MatchState,
  type Mode,
  type ResolveResult,
} from '@mm/engine';

export const CH: Record<string, Category> = { F: 'fire', W: 'water', E: 'earth', L: 'electric', P: 'psychic', B: 'fruit' };

/** Constrói tabuleiro a partir de linhas de letras (F,W,E,L,P,B). */
export function boardFrom(rows: string[], startId = 5000): Board {
  const cells = [];
  let id = startId;
  for (const row of rows) for (const ch of row) cells.push({ id: id++, cat: CH[ch]! });
  return { rows: rows.length, cols: rows[0]!.length, cells };
}

/** Preenchimento xadrez Terra/Psíquico sem combinações prontas (para testes de outras cores). */
export function checker(a = 'E', b = 'P'): string[] {
  return Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => ((r + c) % 2 === 0 ? a : b)).join(''));
}

export function setRow(rows: string[], r: number, c: number, text: string): string[] {
  const out = rows.slice();
  const row = out[r]!.split('');
  for (let i = 0; i < text.length; i++) row[c + i] = text[i]!;
  out[r] = row.join('');
  return out;
}

export function setCell(rows: string[], r: number, c: number, ch: string): string[] {
  return setRow(rows, r, c, ch);
}

export interface MatchOpts {
  mode?: Mode;
  teams?: string[][];
  config?: Partial<MatchConfig>;
  seed?: string;
  firstSeat?: number;
  catalog?: Catalog;
}

export function makeMatch(opts: MatchOpts = {}): MatchState {
  const mode = opts.mode ?? 'duel';
  const teams = opts.teams ?? [
    ['ignix', 'bubblin'],
    ['coilit', 'cindrake'],
  ];
  const cfg: MatchConfig = { ...DEFAULT_CONFIG, mode, ...opts.config };
  const { state } = createMatch(
    { matchId: 'm-test', config: cfg, seats: teams.map((formIds, seat) => ({ seat, formIds })), firstSeat: opts.firstSeat ?? 0 },
    opts.catalog ?? CATALOG,
    seedFromString(opts.seed ?? 'seed-1'),
  );
  return state;
}

let rootCounter = 0;
export function act(s: MatchState, seat: number, intent: Intent, catalog: Catalog = CATALOG): ResolveResult {
  rootCounter++;
  return resolveAction(s, seat, intent, catalog, `t${rootCounter}`);
}

export function mustAct(s: MatchState, seat: number, intent: Intent, catalog: Catalog = CATALOG): ResolveResult {
  const r = act(s, seat, intent, catalog);
  if (!r.ok) throw new Error(`ação rejeitada: ${r.reason}`);
  return r;
}

export function timeout(s: MatchState, catalog: Catalog = CATALOG): ResolveResult {
  rootCounter++;
  return resolveSystem(s, { kind: 'timeout', windowId: s.window.id }, catalog, `sys${rootCounter}`);
}

export const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

export function withBoard(s: MatchState, rows: string[]): MatchState {
  const c = structuredClone(s);
  c.board = boardFrom(rows);
  c.nextTileId = 9000;
  return c;
}

/** Soma de mana creditada por assento/slot em eventos com índice de cascata específico. */
export function manaDeltas(events: GameEvent[], cascade?: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of ofType(events, 'RESOURCE')) {
    if (e.delta.resource !== 'mana' || e.delta.effective <= 0) continue;
    if (cascade !== undefined && e.cascade !== cascade) continue;
    const k = `${e.delta.seat}:${e.delta.slot}`;
    out.set(k, (out.get(k) ?? 0) + e.delta.effective);
  }
  return out;
}
