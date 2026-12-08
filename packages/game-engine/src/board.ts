import type { Board, BoardTileView, Category, Coord, Tile } from './types.ts';
import { ELEMENTS } from './types.ts';
import type { Rng } from './rng.ts';

export interface MatchGroup {
  cat: Category;
  /** Índices únicos de células (linha-maior), ordenados. */
  cells: number[];
  /** Maior linha/coluna contígua do grupo — base do nível de bônus [D provisório]. */
  maxLine: number;
  shape: 'line' | 'L' | 'T' | 'cross' | 'complex';
}

export const cellIndex = (b: Board, r: number, c: number) => r * b.cols + c;
export const inBounds = (b: Board, p: Coord) => p.r >= 0 && p.r < b.rows && p.c >= 0 && p.c < b.cols;
export const tileAt = (b: Board, r: number, c: number): Tile | null => b.cells[r * b.cols + c] ?? null;

export function areAdjacent(a: Coord, b: Coord): boolean {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return dr + dc === 1;
}

/** Sorteio de categoria: frutas com peso `fruitWeight`, restante igual entre os 5 elementos. */
export function rollCategory(rng: Rng, fruitWeight: number): Category {
  if (rng.next() < fruitWeight) return 'fruit';
  return ELEMENTS[rng.int(0, ELEMENTS.length - 1)]!;
}

function wouldMatchAt(cells: (Tile | null)[], cols: number, r: number, c: number, cat: Category): boolean {
  const at = (rr: number, cc: number) => cells[rr * cols + cc]?.cat;
  if (c >= 2 && at(r, c - 1) === cat && at(r, c - 2) === cat) return true;
  if (r >= 2 && at(r - 1, c) === cat && at(r - 2, c) === cat) return true;
  return false;
}

/**
 * Gera tabuleiro inicial sem combinações prontas e com pelo menos uma troca válida.
 * Tentativas limitadas; fallback determinístico documentado em docs/BOARD_INTERACTIONS.md.
 */
export function generateBoard(
  rng: Rng,
  rows: number,
  cols: number,
  fruitWeight: number,
  firstId: number,
): { board: Board; nextId: number } {
  for (let attempt = 0; attempt < 64; attempt++) {
    let id = firstId;
    const cells: (Tile | null)[] = new Array(rows * cols).fill(null);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let cat = rollCategory(rng, fruitWeight);
        let tries = 0;
        while (wouldMatchAt(cells, cols, r, c, cat) && tries < 16) {
          cat = rollCategory(rng, fruitWeight);
          tries++;
        }
        if (wouldMatchAt(cells, cols, r, c, cat)) {
          // Fallback determinístico: primeira categoria que não forma combinação.
          const all: Category[] = [...ELEMENTS, 'fruit'];
          cat = all.find((k) => !wouldMatchAt(cells, cols, r, c, k)) ?? cat;
        }
        cells[r * cols + c] = { id: id++, cat };
      }
    }
    const board: Board = { rows, cols, cells };
    if (findMatches(board).length === 0 && hasValidMove(board)) {
      return { board, nextId: id };
    }
  }
  // Fallback final: padrão diagonal sem combinações e com troca garantida.
  const cells: (Tile | null)[] = [];
  let id = firstId;
  const cyc: Category[] = ['fire', 'water', 'earth', 'electric', 'psychic', 'fruit'];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ id: id++, cat: cyc[(r * 2 + c) % 6]! });
  const board: Board = { rows, cols, cells };
  return { board, nextId: id };
}

/**
 * Detecta grupos de combinação: linhas H/V de 3+ da mesma categoria; linhas que
 * compartilham células são unidas em um grupo (T, L, cruz). Peça compartilhada conta uma vez.
 * Grupos independentes (sem célula em comum) permanecem separados.
 */
export function findMatches(board: Board): MatchGroup[] {
  const { rows, cols, cells } = board;
  interface Run {
    cat: Category;
    cells: number[];
    dir: 'h' | 'v';
  }
  const runs: Run[] = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const t = cells[r * cols + c];
      if (!t) {
        c++;
        continue;
      }
      let k = c + 1;
      while (k < cols && cells[r * cols + k]?.cat === t.cat) k++;
      if (k - c >= 3) {
        const run: number[] = [];
        for (let x = c; x < k; x++) run.push(r * cols + x);
        runs.push({ cat: t.cat, cells: run, dir: 'h' });
      }
      c = k;
    }
  }
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const t = cells[r * cols + c];
      if (!t) {
        r++;
        continue;
      }
      let k = r + 1;
      while (k < rows && cells[k * cols + c]?.cat === t.cat) k++;
      if (k - r >= 3) {
        const run: number[] = [];
        for (let y = r; y < k; y++) run.push(y * cols + c);
        runs.push({ cat: t.cat, cells: run, dir: 'v' });
      }
      r = k;
    }
  }
  if (runs.length === 0) return [];

  // União por células compartilhadas (union-find sobre runs).
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const owner = new Map<number, number>();
  runs.forEach((run, i) => {
    for (const cell of run.cells) {
      const prev = owner.get(cell);
      if (prev !== undefined) parent[find(i)] = find(prev);
      else owner.set(cell, i);
    }
  });
  const groupsByRoot = new Map<number, Run[]>();
  runs.forEach((run, i) => {
    const root = find(i);
    const list = groupsByRoot.get(root) ?? [];
    list.push(run);
    groupsByRoot.set(root, list);
  });

  const groups: MatchGroup[] = [];
  for (const list of groupsByRoot.values()) {
    const set = new Set<number>();
    for (const run of list) for (const cell of run.cells) set.add(cell);
    const unique = [...set].sort((a, b) => a - b);
    const maxLine = Math.max(...list.map((run) => run.cells.length));
    let shape: MatchGroup['shape'] = 'line';
    const hs = list.filter((x) => x.dir === 'h');
    const vs = list.filter((x) => x.dir === 'v');
    if (hs.length > 0 && vs.length > 0) {
      if (list.length > 2) shape = 'complex';
      else {
        const h = hs[0]!;
        const v = vs[0]!;
        const shared = h.cells.find((x) => v.cells.includes(x))!;
        const hEnd = shared === h.cells[0] || shared === h.cells[h.cells.length - 1];
        const vEnd = shared === v.cells[0] || shared === v.cells[v.cells.length - 1];
        shape = hEnd && vEnd ? 'L' : hEnd || vEnd ? 'T' : 'cross';
      }
    } else if (list.length > 1) shape = 'complex';
    groups.push({ cat: list[0]!.cat, cells: unique, maxLine, shape });
  }
  groups.sort((a, b) => a.cells[0]! - b.cells[0]!);
  return groups;
}

export function swapCells(board: Board, a: Coord, b: Coord): void {
  const ia = cellIndex(board, a.r, a.c);
  const ib = cellIndex(board, b.r, b.c);
  const tmp = board.cells[ia]!;
  board.cells[ia] = board.cells[ib]!;
  board.cells[ib] = tmp;
}

export type SwapCheck = 'OK' | 'OUT_OF_BOUNDS' | 'NOT_ADJACENT' | 'TILE_FROZEN' | 'NO_MATCH';

/** Verifica legalidade sem mutar o tabuleiro recebido nem consumir RNG. */
export function checkSwap(board: Board, a: Coord, b: Coord): SwapCheck {
  if (!inBounds(board, a) || !inBounds(board, b)) return 'OUT_OF_BOUNDS';
  if (!areAdjacent(a, b)) return 'NOT_ADJACENT';
  const ta = tileAt(board, a.r, a.c);
  const tb = tileAt(board, b.r, b.c);
  if (!ta || !tb) return 'OUT_OF_BOUNDS';
  if (ta.frozen || tb.frozen) return 'TILE_FROZEN';
  if (ta.cat === tb.cat) return 'NO_MATCH';
  const test: Board = { rows: board.rows, cols: board.cols, cells: board.cells.slice() };
  swapCells(test, a, b);
  return createsMatchAround(test, a) || createsMatchAround(test, b) ? 'OK' : 'NO_MATCH';
}

function createsMatchAround(board: Board, p: Coord): boolean {
  const t = tileAt(board, p.r, p.c);
  if (!t) return false;
  const same = (r: number, c: number) => r >= 0 && r < board.rows && c >= 0 && c < board.cols && tileAt(board, r, c)?.cat === t.cat;
  let h = 1;
  for (let c = p.c - 1; same(p.r, c); c--) h++;
  for (let c = p.c + 1; same(p.r, c); c++) h++;
  if (h >= 3) return true;
  let v = 1;
  for (let r = p.r - 1; same(r, p.c); r--) v++;
  for (let r = p.r + 1; same(r, p.c); r++) v++;
  return v >= 3;
}

export function listValidMoves(board: Board, limit = Infinity): [Coord, Coord][] {
  const out: [Coord, Coord][] = [];
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const a = { r, c };
      for (const b of [
        { r, c: c + 1 },
        { r: r + 1, c },
      ]) {
        if (inBounds(board, b) && checkSwap(board, a, b) === 'OK') {
          out.push([a, b]);
          if (out.length >= limit) return out;
        }
      }
    }
  }
  return out;
}

export const hasValidMove = (board: Board) => listValidMoves(board, 1).length > 0;

/** Gravidade: compacta cada coluna para baixo preservando IDs. */
export function applyGravity(board: Board): void {
  const { rows, cols, cells } = board;
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const t = cells[r * cols + c];
      if (t) {
        if (write !== r) {
          cells[write * cols + c] = t;
          cells[r * cols + c] = null;
        }
        write--;
      }
    }
  }
}

/** Repõe células vazias pelo topo, com novos IDs. Retorna o próximo ID livre. */
export function refill(board: Board, rng: Rng, fruitWeight: number, nextId: number): number {
  let id = nextId;
  // Ordem estável: coluna por coluna, de baixo para cima nas vagas (independe de renderização).
  for (let c = 0; c < board.cols; c++) {
    for (let r = board.rows - 1; r >= 0; r--) {
      const i = r * board.cols + c;
      if (!board.cells[i]) board.cells[i] = { id: id++, cat: rollCategory(rng, fruitWeight) };
    }
  }
  return id;
}

/**
 * Embaralha posições das peças existentes até não haver combinação pronta e existir troca válida.
 * Modificadores acompanham a peça. Não consome ação nem concede recursos.
 */
export function shuffleBoard(board: Board, rng: Rng): boolean {
  const tiles = board.cells.filter((t): t is Tile => t !== null);
  for (let attempt = 0; attempt < 200; attempt++) {
    rng.shuffle(tiles);
    tiles.forEach((t, i) => (board.cells[i] = t));
    if (findMatches(board).length === 0 && hasValidMove(board)) return true;
  }
  return false;
}

export function boardView(board: Board): BoardTileView[] {
  return board.cells.map((t) => {
    if (!t) return [-1, 'fruit', 0, -1] as BoardTileView;
    const mod = ((t.frozen ? 1 : 0) | (t.marker ? 2 : 0)) as 0 | 1 | 2 | 3;
    return [t.id, t.cat, mod, t.marker?.ownerSeat ?? t.frozen?.sourceSeat ?? -1] as BoardTileView;
  });
}

export function countCategory(board: Board): Record<Category, number> {
  const out: Record<Category, number> = { fire: 0, water: 0, earth: 0, electric: 0, psychic: 0, fruit: 0 };
  for (const t of board.cells) if (t) out[t.cat]++;
  return out;
}
