import { describe, expect, it } from 'vitest';
import {
  Rng,
  applyGravity,
  checkSwap,
  countCategory,
  findMatches,
  generateBoard,
  hasValidMove,
  rngFromSeed,
  seedFromString,
  shuffleBoard,
} from '@mm/engine';
import { boardFrom } from './helpers.ts';

const filler = (cats: string) => Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cats[(r + c) % 3]!).join(''));

describe('geração do tabuleiro', () => {
  it('nunca começa com combinação pronta e sempre tem troca válida (500 sementes)', () => {
    for (let i = 0; i < 500; i++) {
      const rng = new Rng(rngFromSeed(seedFromString(`board-${i}`)));
      const { board } = generateBoard(rng, 8, 8, 0.12, 1);
      expect(findMatches(board)).toHaveLength(0);
      expect(hasValidMove(board)).toBe(true);
      const ids = new Set(board.cells.map((t) => t!.id));
      expect(ids.size).toBe(64);
    }
  });

  it('distribuição real após rejeição fica próxima do peso nominal (frutas 12%)', () => {
    const totals = { fire: 0, water: 0, earth: 0, electric: 0, psychic: 0, fruit: 0 };
    const N = 400;
    for (let i = 0; i < N; i++) {
      const rng = new Rng(rngFromSeed(seedFromString(`dist-${i}`)));
      const { board } = generateBoard(rng, 8, 8, 0.12, 1);
      const c = countCategory(board);
      for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += c[k];
    }
    const fruitShare = totals.fruit / (N * 64);
    // A rejeição de combinações prontas reduz levemente categorias frequentes; medimos, não presumimos.
    expect(fruitShare).toBeGreaterThan(0.1);
    expect(fruitShare).toBeLessThan(0.14);
    for (const el of ['fire', 'water', 'earth', 'electric', 'psychic'] as const) {
      const share = totals[el] / (N * 64);
      expect(share).toBeGreaterThan(0.16);
      expect(share).toBeLessThan(0.195);
    }
  });
});

describe('detecção de combinações', () => {
  it.each([3, 4, 5, 6, 7, 8])('linha horizontal de %i', (n) => {
    const rows = filler('EPL');
    rows[7] = 'F'.repeat(n) + rows[7]!.slice(n);
    const g = findMatches(boardFrom(rows));
    expect(g).toHaveLength(1);
    expect(g[0]!.maxLine).toBe(n);
    expect(g[0]!.cells).toHaveLength(n);
  });

  it.each([3, 4, 5, 6, 7, 8])('coluna vertical de %i', (n) => {
    const rows = filler('EPL').map((row, r) => (r < n ? 'W' + row.slice(1) : row));
    const g = findMatches(boardFrom(rows));
    expect(g).toHaveLength(1);
    expect(g[0]!.maxLine).toBe(n);
  });

  it('L, T e cruz contam a peça compartilhada uma única vez; nível pelo maior segmento', () => {
    // L: 3 horizontais + 3 verticais compartilhando o canto => 5 peças, maior linha 3.
    let rows = filler('EPL');
    rows[5] = 'FFF' + rows[5]!.slice(3);
    rows[6] = 'F' + rows[6]!.slice(1);
    rows[7] = 'F' + rows[7]!.slice(1);
    let g = findMatches(boardFrom(rows));
    expect(g).toHaveLength(1);
    expect(g[0]!.cells).toHaveLength(5);
    expect(g[0]!.maxLine).toBe(3);
    expect(g[0]!.shape).toBe('L');
    // T
    rows = filler('EPL');
    rows[5] = 'FFF' + rows[5]!.slice(3);
    rows[6] = rows[6]!.slice(0, 1) + 'F' + rows[6]!.slice(2);
    rows[7] = rows[7]!.slice(0, 1) + 'F' + rows[7]!.slice(2);
    g = findMatches(boardFrom(rows));
    expect(g[0]!.shape).toBe('T');
    expect(g[0]!.cells).toHaveLength(5);
    // Cruz
    rows = filler('EPL');
    rows[4] = rows[4]!.slice(0, 1) + 'F' + rows[4]!.slice(2);
    rows[5] = 'FFF' + rows[5]!.slice(3);
    rows[6] = rows[6]!.slice(0, 1) + 'F' + rows[6]!.slice(2);
    g = findMatches(boardFrom(rows));
    expect(g[0]!.shape).toBe('cross');
    expect(g[0]!.cells).toHaveLength(5);
  });

  it('grupos independentes não se somam para fabricar combinação maior', () => {
    const rows = filler('EPL');
    rows[0] = 'FFF' + rows[0]!.slice(3);
    rows[7] = 'FFF' + rows[7]!.slice(3);
    const g = findMatches(boardFrom(rows));
    expect(g).toHaveLength(2);
    expect(g.every((x) => x.maxLine === 3)).toBe(true);
  });

  it('frutas formam combinações como qualquer categoria', () => {
    const rows = filler('EPL');
    rows[3] = 'BBBB' + rows[3]!.slice(4);
    const g = findMatches(boardFrom(rows));
    expect(g[0]!.cat).toBe('fruit');
    expect(g[0]!.maxLine).toBe(4);
  });
});

describe('troca', () => {
  it('rejeita diagonal, distante, fora do tabuleiro e sem combinação', () => {
    const rows = filler('EPL');
    rows[7] = 'FF' + rows[7]![2] + 'F' + rows[7]!.slice(4);
    const b = boardFrom(rows);
    expect(checkSwap(b, { r: 7, c: 2 }, { r: 6, c: 3 })).toBe('NOT_ADJACENT');
    expect(checkSwap(b, { r: 7, c: 2 }, { r: 7, c: 4 })).toBe('NOT_ADJACENT');
    expect(checkSwap(b, { r: 7, c: 7 }, { r: 7, c: 8 })).toBe('OUT_OF_BOUNDS');
    expect(checkSwap(b, { r: 0, c: 0 }, { r: 0, c: 1 })).toBe('NO_MATCH');
    expect(checkSwap(b, { r: 7, c: 2 }, { r: 7, c: 3 })).toBe('OK');
  });

  it('peça congelada não pode ser trocada', () => {
    const rows = filler('EPL');
    rows[7] = 'FF' + rows[7]![2] + 'F' + rows[7]!.slice(4);
    const b = boardFrom(rows);
    b.cells[7 * 8 + 3]!.frozen = { sourceSeat: 1, activationId: 'x', untilTurn: 3 };
    expect(checkSwap(b, { r: 7, c: 2 }, { r: 7, c: 3 })).toBe('TILE_FROZEN');
  });

  it('gravidade preserva IDs e ordem por coluna', () => {
    const b = boardFrom(filler('EPL'));
    const col0 = [0, 1, 2, 3, 4, 5, 6, 7].map((r) => b.cells[r * 8]!.id);
    b.cells[7 * 8] = null;
    b.cells[3 * 8] = null;
    applyGravity(b);
    expect(b.cells[0]).toBeNull();
    expect(b.cells[8]).toBeNull();
    const after = [2, 3, 4, 5, 6, 7].map((r) => b.cells[r * 8]!.id);
    expect(after).toEqual([col0[0], col0[1], col0[2], col0[4], col0[5], col0[6]]);
  });

  it('embaralhamento termina sem combinação pronta e com movimento', () => {
    const rng = new Rng(rngFromSeed([1, 2, 3, 4]));
    // Tabuleiro realista de 6 categorias em padrão sem movimentos válidos.
    const cyc = 'FWELPB';
    const b = boardFrom(Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cyc[(r * 2 + c) % 6]!).join('')));
    expect(shuffleBoard(b, rng)).toBe(true);
    expect(findMatches(b)).toHaveLength(0);
    expect(hasValidMove(b)).toBe(true);
  });
});
