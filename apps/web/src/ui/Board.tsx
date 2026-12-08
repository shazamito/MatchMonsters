import { memo, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ELEMENT_LABEL, type Board as BoardT, type Coord, type Tile } from '@mm/engine';
import { Gem } from './Gem.tsx';

interface Props {
  board: BoardT;
  interactive: boolean;
  waiting?: boolean;
  highlight: ReadonlySet<number>;
  removing: ReadonlySet<number>;
  hint: [Coord, Coord] | null;
  shake: number;
  seatColor: (seat: number) => string;
  onSwap: (a: Coord, b: Coord) => void;
}

const TileView = memo(function TileView({
  tile,
  r,
  c,
  selected,
  focused,
  hl,
  rm,
  hinted,
  seatColor,
}: {
  tile: Tile;
  r: number;
  c: number;
  selected: boolean;
  focused: boolean;
  hl: boolean;
  rm: boolean;
  hinted: boolean;
  seatColor: (seat: number) => string;
}) {
  const cls = ['tile', selected && 'selected', focused && 'focused', hl && 'hl', rm && 'rm', hinted && 'hinted', tile.frozen && 'frozen'].filter(Boolean).join(' ');
  return (
    <div className={cls} style={{ ['--r' as string]: r, ['--c' as string]: c }} data-id={tile.id}>
      <div className="tile-inner">
        <Gem cat={tile.cat} />
        {tile.frozen ? <div className="mod-ice" title="Congelada: não pode ser trocada" /> : null}
        {tile.marker ? <div className="mod-spore" style={{ background: seatColor(tile.marker.ownerSeat) }} title="Esporo (marcador)" /> : null}
      </div>
    </div>
  );
});

/**
 * Tabuleiro com IDs persistentes: cada gema é um elemento chaveado pelo id e posicionado por transform,
 * então trocas, remoções e gravidade animam sem desmontar o tabuleiro.
 * Entrada: toque-toque, arrastar (limiar) ou teclado (setas + Enter/Espaço).
 */
export function Board({ board, interactive, waiting = false, highlight, removing, hint, shake, seatColor, onSwap }: Props) {
  const [sel, setSel] = useState<Coord | null>(null);
  const [focus, setFocus] = useState<Coord>({ r: 0, c: 0 });
  const [kbd, setKbd] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ r: number; c: number; x: number; y: number; done: boolean } | null>(null);

  useEffect(() => {
    if (!interactive) setSel(null);
  }, [interactive]);

  useEffect(() => {
    if (!shake || !ref.current) return;
    ref.current.classList.remove('shake');
    void ref.current.offsetWidth;
    ref.current.classList.add('shake');
  }, [shake]);

  const cellAt = (x: number, y: number): Coord | null => {
    const el = ref.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const c = Math.floor(((x - rect.left) / rect.width) * board.cols);
    const r = Math.floor(((y - rect.top) / rect.height) * board.rows);
    if (r < 0 || c < 0 || r >= board.rows || c >= board.cols) return null;
    return { r, c };
  };

  const tryPair = (a: Coord, b: Coord) => {
    setSel(null);
    if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
    onSwap(a, b);
    return true;
  };

  const tap = (p: Coord) => {
    if (!interactive) return;
    if (sel && (sel.r !== p.r || sel.c !== p.c)) {
      if (Math.abs(sel.r - p.r) + Math.abs(sel.c - p.c) === 1) {
        tryPair(sel, p);
        return;
      }
    }
    setSel(sel && sel.r === p.r && sel.c === p.c ? null : p);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    setKbd(false);
    const p = cellAt(e.clientX, e.clientY);
    if (!p) return;
    drag.current = { ...p, x: e.clientX, y: e.clientY, done: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.done || !interactive || !ref.current) return;
    const cell = ref.current.getBoundingClientRect().width / board.cols;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const threshold = cell * 0.35;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    d.done = true;
    const b = Math.abs(dx) > Math.abs(dy) ? { r: d.r, c: d.c + Math.sign(dx) } : { r: d.r + Math.sign(dy), c: d.c };
    if (b.r >= 0 && b.c >= 0 && b.r < board.rows && b.c < board.cols) tryPair({ r: d.r, c: d.c }, b);
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.done) tap({ r: d.r, c: d.c });
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const mv = moves[e.key];
    if (mv) {
      e.preventDefault();
      setKbd(true);
      setFocus((f) => ({ r: Math.min(board.rows - 1, Math.max(0, f.r + mv[0])), c: Math.min(board.cols - 1, Math.max(0, f.c + mv[1])) }));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setKbd(true);
      tap(focus);
    } else if (e.key === 'Escape') setSel(null);
  };

  const focusedTile = board.cells[focus.r * board.cols + focus.c];
  const tiles: { t: Tile; r: number; c: number }[] = [];
  board.cells.forEach((t, i) => {
    if (t) tiles.push({ t, r: Math.floor(i / board.cols), c: i % board.cols });
  });
  // Ordem estável por id: o DOM não reordena quando as gemas mudam de posição.
  tiles.sort((a, b) => a.t.id - b.t.id);
  const isHint = (r: number, c: number) => !!hint && hint.some((h) => h.r === r && h.c === c);

  return (
    <div
      ref={ref}
      className={`board${interactive ? ' live' : ''}${waiting ? ' waiting' : ''}`}
      style={{ ['--rows' as string]: board.rows, ['--cols' as string]: board.cols }}
      role="grid"
      aria-label={`Tabuleiro ${board.rows} por ${board.cols}${interactive ? ', sua vez' : waiting ? ', aguardando oponente' : ''}`}
      aria-activedescendant={undefined}
      tabIndex={0}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => (drag.current = null)}
      onFocus={() => setKbd(true)}
      onBlur={() => setKbd(false)}
    >
      {tiles.map(({ t, r, c }) => (
        <TileView
          key={t.id}
          tile={t}
          r={r}
          c={c}
          selected={!!sel && sel.r === r && sel.c === c}
          focused={kbd && focus.r === r && focus.c === c}
          hl={highlight.has(t.id)}
          rm={removing.has(t.id)}
          hinted={isHint(r, c)}
          seatColor={seatColor}
        />
      ))}
      <div className="sr-only" aria-live="polite">
        {kbd && focusedTile ? `Linha ${focus.r + 1}, coluna ${focus.c + 1}: ${ELEMENT_LABEL[focusedTile.cat]}${focusedTile.frozen ? ', congelada' : ''}${sel ? `. Selecionada linha ${sel.r + 1}, coluna ${sel.c + 1}` : ''}` : ''}
      </div>
    </div>
  );
}
