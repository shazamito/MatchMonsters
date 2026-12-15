import { memo, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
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
  /** Fator de velocidade das animações (o mesmo --speed do CSS), usado na queda das gemas novas. */
  speed?: number;
  /** Devolve false quando a troca foi recusada localmente (as gemas voltam ao lugar). */
  onSwap: (a: Coord, b: Coord) => boolean | void;
}

interface Drag {
  r: number;
  c: number;
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  moved: boolean;
  cell: number;
  el: HTMLElement | null;
  nb: Coord | null;
  nbEl: HTMLElement | null;
  off: number;
  raf: number;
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
  speedRef,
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
  speedRef: { current: number };
}) {
  const cls = ['tile', selected && 'selected', focused && 'focused', hl && 'hl', rm && 'rm', hinted && 'hinted', tile.frozen && 'frozen'].filter(Boolean).join(' ');
  const ref = useRef<HTMLDivElement>(null);
  // Gema nova cai de cima. Via Web Animations só ao montar: uma `animation` CSS fixa em todas as gemas
  // deixava cada recálculo de estilo do tabuleiro ~10x mais caro (medido), e ele acontece a cada passo.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;
    const speed = speedRef.current;
    el.animate(
      [
        { transform: `translate(${c * 100}%, ${(r - 3) * 100}%)`, opacity: 0 },
        { transform: `translate(${c * 100}%, ${r * 100}%)`, opacity: 1 },
      ],
      { duration: 260 * speed, easing: 'ease-out' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na entrada da gema
  }, []);
  return (
    <div ref={ref} className={cls} style={{ ['--r' as string]: r, ['--c' as string]: c }} data-id={tile.id}>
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
 * Entrada: toque-toque, arrastar (a gema acompanha o dedo; a troca só vale ao soltar) ou teclado (setas + Enter/Espaço).
 */
export const Board = memo(function Board({ board, interactive, waiting = false, highlight, removing, hint, shake, seatColor, speed = 1, onSwap }: Props) {
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const [sel, setSel] = useState<Coord | null>(null);
  const [focus, setFocus] = useState<Coord>({ r: 0, c: 0 });
  const [kbd, setKbd] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  /** Gemas seguradas na posição trocada depois de soltar, até o servidor devolver o tabuleiro novo. */
  const held = useRef<{ els: HTMLElement[]; timer: number } | null>(null);
  const boardRef = useRef(board);
  boardRef.current = board;

  const tileEl = (p: Coord): HTMLElement | null => {
    const t = boardRef.current.cells[p.r * boardRef.current.cols + p.c];
    return t ? (ref.current?.querySelector<HTMLElement>(`.tile[data-id="${t.id}"]`) ?? null) : null;
  };
  const clearStyle = (el: HTMLElement | null | undefined) => {
    if (!el) return;
    el.style.transform = '';
    el.style.transition = '';
    el.style.zIndex = '';
    el.classList.remove('dragging');
  };
  const releaseHeld = () => {
    const h = held.current;
    if (!h) return;
    held.current = null;
    window.clearTimeout(h.timer);
    h.els.forEach(clearStyle);
  };

  // Tabuleiro novo chegou (a troca foi aplicada ou a vez mudou): as gemas seguem as posições reais.
  useLayoutEffect(() => {
    releaseHeld();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  useEffect(() => {
    if (!interactive) {
      setSel(null);
      cancelDrag();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(
    () => () => {
      if (drag.current?.raf) cancelAnimationFrame(drag.current.raf);
      releaseHeld();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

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
    const c = Math.floor(((x - rect.left - el.clientLeft) / el.clientWidth) * board.cols);
    const r = Math.floor(((y - rect.top - el.clientTop) / el.clientHeight) * board.rows);
    if (r < 0 || c < 0 || r >= board.rows || c >= board.cols) return null;
    return { r, c };
  };

  const tryPair = (a: Coord, b: Coord) => {
    setSel(null);
    if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
    return onSwap(a, b) !== false;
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

  /** Desenha a gema arrastada (e a vizinha, no sentido oposto) direto no DOM, sem renderizar o React. */
  const paint = () => {
    const d = drag.current;
    if (!d) return;
    d.raf = 0;
    const cell = d.cell;
    let ox = 0;
    let oy = 0;
    let nb: Coord | null = null;
    if (d.moved) {
      const horiz = Math.abs(d.dx) >= Math.abs(d.dy);
      const raw = horiz ? d.dx : d.dy;
      const dir = Math.sign(raw);
      const cand = horiz ? { r: d.r, c: d.c + dir } : { r: d.r + dir, c: d.c };
      const inside = dir !== 0 && cand.r >= 0 && cand.c >= 0 && cand.r < boardRef.current.rows && cand.c < boardRef.current.cols;
      const amt = inside ? Math.max(-cell, Math.min(cell, raw)) : 0;
      if (horiz) ox = amt;
      else oy = amt;
      nb = inside ? cand : null;
    }
    const nbEl = nb ? tileEl(nb) : null;
    if (d.nbEl && d.nbEl !== nbEl) clearStyle(d.nbEl);
    d.nbEl = nbEl;
    d.nb = nb;
    d.off = Math.abs(ox || oy);
    if (d.el) {
      d.el.style.transition = 'none';
      d.el.style.zIndex = '2';
      d.el.classList.add('dragging');
      d.el.style.transform = `translate(${d.c * cell + ox}px, ${d.r * cell + oy}px)`;
    }
    if (nbEl && nb) {
      nbEl.style.transition = 'none';
      nbEl.style.transform = `translate(${nb.c * cell - ox}px, ${nb.r * cell - oy}px)`;
    }
  };

  /** Solta sem trocar: as gemas voltam deslizando para o lugar. */
  const cancelDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    clearStyle(d.el);
    clearStyle(d.nbEl);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    setKbd(false);
    if (drag.current) return; // segundo dedo: ignora
    const p = cellAt(e.clientX, e.clientY);
    if (!p || !ref.current) return;
    releaseHeld();
    const t = board.cells[p.r * board.cols + p.c];
    drag.current = {
      ...p,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dx: 0,
      dy: 0,
      moved: false,
      cell: ref.current.clientWidth / board.cols,
      el: interactive && t && !t.frozen ? tileEl(p) : null,
      nb: null,
      nbEl: null,
      off: 0,
      raf: 0,
    };
    ref.current.setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !interactive || !d.el) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.moved && Math.max(Math.abs(d.dx), Math.abs(d.dy)) >= Math.max(6, d.cell * 0.12)) {
      d.moved = true;
      setSel(null);
    }
    if (d.moved && !d.raf) d.raf = requestAnimationFrame(paint);
  };

  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (d.raf) {
      cancelAnimationFrame(d.raf);
      paint();
    }
    if (!d.moved) {
      drag.current = null;
      tap({ r: d.r, c: d.c });
      return;
    }
    // A jogada só vale ao soltar, e só se a gema passou de ~40% da casa vizinha.
    if (interactive && d.nb && d.off >= d.cell * 0.4) {
      const a = { r: d.r, c: d.c };
      const b = d.nb;
      const el = d.el;
      const nbEl = d.nbEl;
      drag.current = null;
      if (tryPair(a, b) && el && nbEl) {
        const cell = d.cell;
        for (const [x, p] of [
          [el, b],
          [nbEl, a],
        ] as const) {
          x.style.transition = '';
          x.style.transform = `translate(${p.c * cell}px, ${p.r * cell}px)`;
        }
        el.classList.remove('dragging');
        held.current = { els: [el, nbEl], timer: window.setTimeout(releaseHeld, 2500) };
        return;
      }
      clearStyle(el);
      clearStyle(nbEl);
      return;
    }
    cancelDrag();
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
      onPointerCancel={cancelDrag}
      onLostPointerCapture={(e) => {
        if (drag.current && e.pointerId === drag.current.id) onUp(e);
      }}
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
          speedRef={speedRef}
        />
      ))}
      <div className="sr-only" aria-live="polite">
        {kbd && focusedTile ? `Linha ${focus.r + 1}, coluna ${focus.c + 1}: ${ELEMENT_LABEL[focusedTile.cat]}${focusedTile.frozen ? ', congelada' : ''}${sel ? `. Selecionada linha ${sel.r + 1}, coluna ${sel.c + 1}` : ''}` : ''}
      </div>
    </div>
  );
});
