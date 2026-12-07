import {
  ALL_GEM_CATEGORIES,
  BoardCoord,
  GemCategory,
  GemTile,
  MatchGroup,
  MatchShape,
} from '../rules/types';
import { SeededRNG } from '../random/prng';

/**
 * Detecta todas as combinações horizontais, verticais e compostas (T, L, cruz)
 * no tabuleiro sem contar a mesma peça duas vezes dentro do mesmo grupo.
 */
export function findMatches(board: GemTile[][]): MatchGroup[] {
  const rows = board.length;
  const cols = board[0]?.length || 0;

  interface Run {
    category: GemCategory;
    orientation: 'h' | 'v';
    coords: BoardCoord[];
  }

  const runs: Run[] = [];

  // Horizontais
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const cat = board[r][c].category;
      const runCoords: BoardCoord[] = [{ row: r, col: c }];
      let k = c + 1;
      while (k < cols && board[r][k].category === cat) {
        runCoords.push({ row: r, col: k });
        k++;
      }
      if (runCoords.length >= 3) {
        runs.push({ category: cat, orientation: 'h', coords: runCoords });
      }
      c = k;
    }
  }

  // Verticais
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const cat = board[r][c].category;
      const runCoords: BoardCoord[] = [{ row: r, col: c }];
      let k = r + 1;
      while (k < rows && board[k][c].category === cat) {
        runCoords.push({ row: k, col: c });
        k++;
      }
      if (runCoords.length >= 3) {
        runs.push({ category: cat, orientation: 'v', coords: runCoords });
      }
      r = k;
    }
  }

  if (runs.length === 0) return [];

  // Unir runs da mesma categoria que compartilham ou se tocam nas coordenadas sobrepostas
  const used = new Array(runs.length).fill(false);
  const groups: MatchGroup[] = [];

  const coordKey = (p: BoardCoord) => `${p.row},${p.col}`;

  for (let i = 0; i < runs.length; i++) {
    if (used[i]) continue;
    used[i] = true;

    const category = runs[i].category;
    const queue = [runs[i]];
    const mergedRuns: Run[] = [runs[i]];
    const coordMap = new Map<string, BoardCoord>();

    for (const pt of runs[i].coords) {
      coordMap.set(coordKey(pt), pt);
    }

    while (queue.length > 0) {
      queue.shift()!;
      for (let j = 0; j < runs.length; j++) {
        if (used[j] || runs[j].category !== category) continue;
        const overlaps = runs[j].coords.some((pt) => coordMap.has(coordKey(pt)));
        if (overlaps) {
          used[j] = true;
          mergedRuns.push(runs[j]);
          queue.push(runs[j]);
          for (const pt of runs[j].coords) {
            coordMap.set(coordKey(pt), pt);
          }
        }
      }
    }

    const uniqueTiles = Array.from(coordMap.values());
    const hasH = mergedRuns.some((r) => r.orientation === 'h');
    const hasV = mergedRuns.some((r) => r.orientation === 'v');
    const maxLineLength = Math.max(...mergedRuns.map((r) => r.coords.length));

    let shape: MatchShape = hasH ? 'horizontal' : 'vertical';
    if (hasH && hasV) {
      // Determinar se é L, T ou Cruz
      const hRun = mergedRuns.find((r) => r.orientation === 'h')!;
      const vRun = mergedRuns.find((r) => r.orientation === 'v')!;
      const intersection = hRun.coords.find((hp) =>
        vRun.coords.some((vp) => vp.row === hp.row && vp.col === hp.col)
      );
      if (intersection) {
        const isHEnd =
          (intersection.row === hRun.coords[0].row &&
            intersection.col === hRun.coords[0].col) ||
          (intersection.row === hRun.coords[hRun.coords.length - 1].row &&
            intersection.col === hRun.coords[hRun.coords.length - 1].col);
        const isVEnd =
          (intersection.row === vRun.coords[0].row &&
            intersection.col === vRun.coords[0].col) ||
          (intersection.row === vRun.coords[vRun.coords.length - 1].row &&
            intersection.col === vRun.coords[vRun.coords.length - 1].col);

        if (isHEnd && isVEnd) {
          shape = 'L';
        } else if (isHEnd || isVEnd) {
          shape = 'T';
        } else {
          shape = 'cross';
        }
      } else {
        shape = 'T';
      }
    }

    // Regra: combinação de 4 ou mais peças (em linha/coluna ou formas T/L/Cruz que têm >=5 peças) concede jogada extra
    const grantsExtraMove = maxLineLength >= 4 || uniqueTiles.length >= 4;

    groups.push({
      category,
      tiles: uniqueTiles,
      length: uniqueTiles.length,
      shape,
      grantsExtraMove,
    });
  }

  return groups;
}

export function areOrthogonallyAdjacent(a: BoardCoord, b: BoardCoord): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

export function cloneBoard(board: GemTile[][]): GemTile[][] {
  return board.map((row) => row.map((tile) => ({ ...tile })));
}

export function canTileMove(tile: GemTile): boolean {
  return !tile.frozenTurns && !tile.lockedTurns;
}

/**
 * Testa se trocar `from` e `to` é válido e gera pelo menos uma combinação.
 */
export function isValidSwap(
  board: GemTile[][],
  from: BoardCoord,
  to: BoardCoord
): boolean {
  const rows = board.length;
  const cols = board[0]?.length || 0;
  if (
    from.row < 0 ||
    from.row >= rows ||
    from.col < 0 ||
    from.col >= cols ||
    to.row < 0 ||
    to.row >= rows ||
    to.col < 0 ||
    to.col >= cols
  ) {
    return false;
  }

  if (!areOrthogonallyAdjacent(from, to)) return false;

  const tileA = board[from.row][from.col];
  const tileB = board[to.row][to.col];
  if (!canTileMove(tileA) || !canTileMove(tileB)) return false;

  const testBoard = cloneBoard(board);
  testBoard[from.row][from.col] = { ...tileB, row: from.row, col: from.col };
  testBoard[to.row][to.col] = { ...tileA, row: to.row, col: to.col };

  const matches = findMatches(testBoard);
  return matches.length > 0;
}

/**
 * Retorna todos os movimentos válidos possíveis no tabuleiro atual.
 */
export function findAllValidSwaps(
  board: GemTile[][]
): { from: BoardCoord; to: BoardCoord }[] {
  const rows = board.length;
  const cols = board[0]?.length || 0;
  const validSwaps: { from: BoardCoord; to: BoardCoord }[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const from = { row: r, col: c };
      if (c + 1 < cols) {
        const to = { row: r, col: c + 1 };
        if (isValidSwap(board, from, to)) {
          validSwaps.push({ from, to });
        }
      }
      if (r + 1 < rows) {
        const to = { row: r + 1, col: c };
        if (isValidSwap(board, from, to)) {
          validSwaps.push({ from, to });
        }
      }
    }
  }

  return validSwaps;
}

/**
 * Seleciona uma categoria de peça respeitando a distribuição probabilística calibrada (§7):
 * - Elementos (Fogo, Água, Terra, Elétrico, Psíquico): 17,4% cada (87,0% total)
 * - Fruta (Berry): 13,0% (evita inflação de evoluções no 1º/2º turno mantendo o custo clássico de 4 frutas)
 */
export function pickWeightedGemCategory(
  rng: SeededRNG,
  allowed: readonly GemCategory[] = ALL_GEM_CATEGORIES
): GemCategory {
  const pool = allowed.length > 0 ? allowed : ALL_GEM_CATEGORIES;
  let totalWeight = 0;
  const weights = pool.map((cat) => {
    const w = cat === 'berry' ? 130 : 174;
    totalWeight += w;
    return w;
  });
  let roll = rng.nextInt(0, totalWeight - 1);
  for (let i = 0; i < pool.length; i++) {
    if (roll < weights[i]) {
      return pool[i];
    }
    roll -= weights[i];
  }
  return pool[pool.length - 1];
}

/**
 * Gera um tabuleiro inicial sem combinações prontas e com pelo menos uma jogada válida.
 */
export function generateValidBoard(
  rows: number,
  cols: number,
  rng: SeededRNG,
  startTileCounter = 1
): { board: GemTile[][]; nextTileCounter: number } {
  let counter = startTileCounter;

  for (let attempt = 0; attempt < 50; attempt++) {
    const board: GemTile[][] = [];
    for (let r = 0; r < rows; r++) {
      const rowTiles: GemTile[] = [];
      for (let c = 0; c < cols; c++) {
        const forbidden = new Set<GemCategory>();
        if (
          c >= 2 &&
          rowTiles[c - 1].category === rowTiles[c - 2].category
        ) {
          forbidden.add(rowTiles[c - 1].category);
        }
        if (
          r >= 2 &&
          board[r - 1][c].category === board[r - 2][c].category
        ) {
          forbidden.add(board[r - 1][c].category);
        }
        const allowed = ALL_GEM_CATEGORIES.filter((cat) => !forbidden.has(cat));
        const category = pickWeightedGemCategory(rng, allowed);
        rowTiles.push({
          id: `gem_${counter++}`,
          category,
          row: r,
          col: c,
        });
      }
      board.push(rowTiles);
    }

    if (findMatches(board).length === 0 && findAllValidSwaps(board).length > 0) {
      return { board, nextTileCounter: counter };
    }
  }

  // Fallback garantido caso uma semente extrema falhe
  const fallback: GemTile[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowTiles: GemTile[] = [];
    for (let c = 0; c < cols; c++) {
      const cat = ALL_GEM_CATEGORIES[(r * 2 + c) % ALL_GEM_CATEGORIES.length];
      rowTiles.push({
        id: `gem_${counter++}`,
        category: cat,
        row: r,
        col: c,
      });
    }
    fallback.push(rowTiles);
  }
  // Insere um par pronto para match na primeira linha
  fallback[0][0].category = 'fire';
  fallback[0][1].category = 'fire';
  fallback[1][2].category = 'fire';

  return { board: fallback, nextTileCounter: counter };
}

/**
 * Embaralha o tabuleiro preservando ou recriando peças sem matches prontos e com movimento válido.
 */
export function shuffleBoardUntilPlayable(
  board: GemTile[][],
  rng: SeededRNG,
  tileCounter: number
): { board: GemTile[][]; nextTileCounter: number } {
  const rows = board.length;
  const cols = board[0]?.length || 0;
  return generateValidBoard(rows, cols, rng, tileCounter);
}

export interface CascadeStepResult {
  matches: MatchGroup[];
  removedCoords: BoardCoord[];
  collectedCounts: Record<GemCategory, number>;
  boardAfterGravity: GemTile[][];
}

/**
 * Remove as coordenadas especificadas, aplica gravidade às peças acima e preenche o topo com novas peças.
 */
export function removeTilesAndApplyGravity(
  board: GemTile[][],
  coordsToRemove: BoardCoord[],
  rng: SeededRNG,
  tileCounter: number
): {
  board: GemTile[][];
  nextTileCounter: number;
  collectedCounts: Record<GemCategory, number>;
} {
  const rows = board.length;
  const cols = board[0]?.length || 0;
  const nextBoard = cloneBoard(board);
  let counter = tileCounter;

  const removeSet = new Set<string>();
  const collectedCounts: Record<GemCategory, number> = {
    fire: 0,
    water: 0,
    earth: 0,
    electric: 0,
    psychic: 0,
    berry: 0,
  };

  for (const pt of coordsToRemove) {
    if (pt.row >= 0 && pt.row < rows && pt.col >= 0 && pt.col < cols) {
      const key = `${pt.row},${pt.col}`;
      if (!removeSet.has(key)) {
        removeSet.add(key);
        const cat = nextBoard[pt.row][pt.col].category;
        collectedCounts[cat] = (collectedCounts[cat] || 0) + 1;
      }
    }
  }

  for (let c = 0; c < cols; c++) {
    const survivingColumn: GemTile[] = [];
    for (let r = rows - 1; r >= 0; r--) {
      if (!removeSet.has(`${r},${c}`)) {
        survivingColumn.push(nextBoard[r][c]);
      }
    }

    const missingCount = rows - survivingColumn.length;
    for (let m = 0; m < missingCount; m++) {
      survivingColumn.push({
        id: `gem_${counter++}`,
        category: pickWeightedGemCategory(rng, ALL_GEM_CATEGORIES),
        row: 0,
        col: c,
      });
    }

    // Reatribuir linhas de baixo para cima
    for (let idx = 0; idx < rows; idx++) {
      const targetRow = rows - 1 - idx;
      const tile = survivingColumn[idx];
      nextBoard[targetRow][c] = {
        ...tile,
        row: targetRow,
        col: c,
      };
    }
  }

  return {
    board: nextBoard,
    nextTileCounter: counter,
    collectedCounts,
  };
}
