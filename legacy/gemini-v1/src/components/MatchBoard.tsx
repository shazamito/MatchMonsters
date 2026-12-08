import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardCoord, GemTile } from '../core/rules/types';
import { areOrthogonallyAdjacent, isValidSwap } from '../core/board/boardEngine';
import { ELEMENT_THEME, GemIconSvg } from './MonsterArtwork';
import type { DecodedBoard } from '../ui/useResolutionPlayback';

interface MatchBoardProps {
  board: GemTile[][];
  isInteractive: boolean;
  colorblindMode: boolean;
  invalidSwapPair: [BoardCoord, BoardCoord] | null;
  hintPair: [BoardCoord, BoardCoord] | null;
  urgencyTier?: 'normal' | 'warning' | 'critical' | 'expired';
  /** Tabuleiro intermediário da animação (quando a resolução está em curso). */
  snapshot?: DecodedBoard | null;
  /** Células destacadas da combinação corrente (índices row*cols+col). */
  matchedCells?: number[];
  /** Tier visual: 3, 4, 5 ou 6+ peças. */
  matchTier?: 3 | 4 | 5 | 6;
  /** Muda quando o tabuleiro deve piscar (detonação de 6+). */
  flashKey?: number;
  onSwapAttempt: (from: BoardCoord, to: BoardCoord) => void;
}

interface SwapAnimationState {
  from: BoardCoord;
  to: BoardCoord;
  phase: 'forward' | 'rebound';
}

const TIER_CLASS: Record<number, string> = {
  3: 'anim-match-3',
  4: 'anim-match-4',
  5: 'anim-match-epic',
  6: 'anim-match-epic',
};

export function MatchBoard({
  board,
  isInteractive,
  colorblindMode,
  invalidSwapPair,
  hintPair,
  urgencyTier = 'normal',
  snapshot = null,
  matchedCells = [],
  matchTier = 3,
  flashKey = 0,
  onSwapAttempt,
}: MatchBoardProps) {
  const [selectedCoord, setSelectedCoord] = useState<BoardCoord | null>(null);
  const [dragStart, setDragStart] = useState<{
    coord: BoardCoord;
    x: number;
    y: number;
    pointerId: number;
  } | null>(null);
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({
    dx: 0,
    dy: 0,
  });
  const [swapAnim, setSwapAnim] = useState<SwapAnimationState | null>(null);
  const gestureLockRef = useRef(false);
  /** Evita tratar o mesmo toque duas vezes (pointerup + click sintético). */
  const lastPointerTapRef = useRef<{ key: string; at: number } | null>(null);
  const [flashTick, setFlashTick] = useState(0);

  // Rastreia a linha anterior de cada peça pelo ID persistente para animar a queda por gravidade
  const prevTileRowMapRef = useRef<Map<string, number>>(new Map());
  const dropDistanceMap = new Map<string, number>();

  // Tabuleiro exibido: snapshot da animação ou estado autoritativo.
  const displayBoard = useMemo<GemTile[][]>(() => {
    if (!snapshot) return board;
    const rows: GemTile[][] = [];
    for (let r = 0; r < snapshot.rows; r++) {
      const row: GemTile[] = [];
      for (let c = 0; c < snapshot.cols; c++) {
        const category = snapshot.categories[r * snapshot.cols + c];
        row.push({
          id: `snap_${r}_${c}_${category}`,
          category,
          row: r,
          col: c,
        });
      }
      rows.push(row);
    }
    return rows;
  }, [board, snapshot]);

  const rows = displayBoard.length;
  const cols = displayBoard[0]?.length || 8;

  const matchedSet = useMemo(() => new Set(matchedCells), [matchedCells]);

  for (let r = 0; r < displayBoard.length; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = displayBoard[r]?.[c];
      if (!tile) continue;
      // Durante a reprodução de um snapshot, as peças são sintéticas: não
      // alimentamos o rastreio de queda para evitar animar o tabuleiro inteiro
      // quando voltamos ao estado autoritativo.
      if (snapshot) continue;
      const prevRow = prevTileRowMapRef.current.get(tile.id);
      if (prevRow === undefined) {
        if (prevTileRowMapRef.current.size > 0) {
          dropDistanceMap.set(tile.id, Math.max(1, r + 1));
        }
      } else if (r > prevRow) {
        dropDistanceMap.set(tile.id, r - prevRow);
      }
    }
  }

  useEffect(() => {
    if (snapshot) return;
    const nextMap = new Map<string, number>();
    for (let r = 0; r < displayBoard.length; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = displayBoard[r]?.[c];
        if (tile) nextMap.set(tile.id, r);
      }
    }
    prevTileRowMapRef.current = nextMap;
  }, [displayBoard, cols, snapshot]);

  useEffect(() => {
    if (flashKey > 0) setFlashTick(flashKey);
  }, [flashKey]);

  const triggerAnimatedSwap = (from: BoardCoord, to: BoardCoord) => {
    if (swapAnim || gestureLockRef.current) return;
    gestureLockRef.current = true;

    const valid = isValidSwap(board, from, to);

    if (valid) {
      setSwapAnim({ from, to, phase: 'forward' });
      window.setTimeout(() => {
        setSwapAnim(null);
        gestureLockRef.current = false;
        onSwapAttempt(from, to);
      }, 150);
    } else {
      // Movimento inválido: desliza até a posição alvo e retorna suavemente (rebound)
      setSwapAnim({ from, to, phase: 'forward' });
      window.setTimeout(() => {
        setSwapAnim({ from, to, phase: 'rebound' });
      }, 130);
      window.setTimeout(() => {
        setSwapAnim(null);
        gestureLockRef.current = false;
        onSwapAttempt(from, to);
      }, 265);
    }
  };

  const canInteract = isInteractive && !snapshot;

  const handleTileClick = (coord: BoardCoord) => {
    if (!canInteract || swapAnim || gestureLockRef.current) return;
    const tile = board[coord.row]?.[coord.col];
    if (!tile || tile.frozenTurns || tile.lockedTurns) return;

    if (!selectedCoord) {
      setSelectedCoord(coord);
      return;
    }
    if (selectedCoord.row === coord.row && selectedCoord.col === coord.col) {
      setSelectedCoord(null);
      return;
    }
    if (areOrthogonallyAdjacent(selectedCoord, coord)) {
      const from = selectedCoord;
      setSelectedCoord(null);
      triggerAnimatedSwap(from, coord);
    } else {
      setSelectedCoord(coord);
    }
  };

  const handlePointerDown = (e: React.PointerEvent, coord: BoardCoord) => {
    if (!canInteract || swapAnim || gestureLockRef.current) return;
    const tile = board[coord.row]?.[coord.col];
    if (!tile || tile.frozenTurns || tile.lockedTurns) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDragStart({ coord, x: e.clientX, y: e.clientY, pointerId: e.pointerId });
    setDragOffset({ dx: 0, dy: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart || !canInteract || swapAnim) return;
    if (e.pointerId !== dragStart.pointerId) return;
    const rawDx = e.clientX - dragStart.x;
    const rawDy = e.clientY - dragStart.y;
    const maxOffset = 26;
    if (Math.abs(rawDx) >= Math.abs(rawDy)) {
      setDragOffset({
        dx: Math.max(-maxOffset, Math.min(maxOffset, rawDx)),
        dy: 0,
      });
    } else {
      setDragOffset({
        dx: 0,
        dy: Math.max(-maxOffset, Math.min(maxOffset, rawDy)),
      });
    }
  };

  const finishDrag = (
    clientX: number,
    clientY: number,
    cancelled: boolean
  ): void => {
    if (!dragStart) {
      setDragOffset({ dx: 0, dy: 0 });
      return;
    }
    const origin = dragStart;
    setDragStart(null);
    setDragOffset({ dx: 0, dy: 0 });
    if (cancelled || !canInteract) return;

    const dx = clientX - origin.x;
    const dy = clientY - origin.y;
    const threshold = 16;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
      // Toque curto: comporta-se como clique de seleção.
      lastPointerTapRef.current = {
        key: `${origin.coord.row},${origin.coord.col}`,
        at: Date.now(),
      };
      handleTileClick(origin.coord);
      return;
    }
    let targetRow = origin.coord.row;
    let targetCol = origin.coord.col;
    if (Math.abs(dx) > Math.abs(dy)) {
      targetCol += dx > 0 ? 1 : -1;
    } else {
      targetRow += dy > 0 ? 1 : -1;
    }
    if (targetRow < 0 || targetRow >= rows || targetCol < 0 || targetCol >= cols) {
      return;
    }
    setSelectedCoord(null);
    triggerAnimatedSwap(origin.coord, { row: targetRow, col: targetCol });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStart || e.pointerId !== dragStart.pointerId) return;
    finishDrag(e.clientX, e.clientY, false);
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    if (!dragStart || e.pointerId !== dragStart.pointerId) return;
    finishDrag(e.clientX, e.clientY, true);
  };

  const handleKeyDown = (e: React.KeyboardEvent, coord: BoardCoord) => {
    if (!canInteract || swapAnim) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setSelectedCoord(null);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleTileClick(coord);
      return;
    }
    if (
      selectedCoord &&
      selectedCoord.row === coord.row &&
      selectedCoord.col === coord.col
    ) {
      let target: BoardCoord | null = null;
      if (e.key === 'ArrowUp' && coord.row > 0) {
        target = { row: coord.row - 1, col: coord.col };
      } else if (e.key === 'ArrowDown' && coord.row < rows - 1) {
        target = { row: coord.row + 1, col: coord.col };
      } else if (e.key === 'ArrowLeft' && coord.col > 0) {
        target = { row: coord.row, col: coord.col - 1 };
      } else if (e.key === 'ArrowRight' && coord.col < cols - 1) {
        target = { row: coord.row, col: coord.col + 1 };
      }
      if (target) {
        e.preventDefault();
        setSelectedCoord(null);
        triggerAnimatedSwap(coord, target);
      }
    }
  };

  const boardFrameClass =
    urgencyTier === 'critical'
      ? 'border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
      : urgencyTier === 'warning'
      ? 'border-amber-500/80 shadow-[0_14px_40px_rgba(0,0,0,0.75)]'
      : 'border-emerald-500/40 shadow-[0_14px_40px_rgba(0,0,0,0.75)]';

  const boardGap = 'clamp(2px, 0.9vw, 6px)';

  return (
    <div
      data-testid="match-board"
      data-urgency={urgencyTier}
      data-turn-state={isInteractive ? 'my-turn' : 'opponent-turn'}
      className={`relative w-full h-full p-1.5 sm:p-2 rounded-2xl bg-[#1F4E29] border-2 transition-all duration-300 select-none tile-touch ${boardFrameClass} ${
        isInteractive && !snapshot
          ? 'brightness-100 ring-1 ring-emerald-400/30'
          : 'brightness-[0.84]'
      } ${flashTick > 0 && matchTier >= 6 ? 'anim-board-flash' : ''}`}
      style={{ ['--board-gap' as string]: boardGap }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* Leve escurecimento sutil quando não é o turno do jogador */}
      {!isInteractive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl bg-slate-950/15 z-10 transition-opacity duration-300"
        />
      )}
      <div
        className="relative grid w-full h-full"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          gap: boardGap,
        }}
      >
        {displayBoard.map((rowTiles, rIdx) =>
          rowTiles.map((tile, cIdx) => {
            const cellIndex = rIdx * cols + cIdx;
            const isMatched = matchedSet.has(cellIndex);
            const isSelected =
              selectedCoord?.row === rIdx && selectedCoord?.col === cIdx;
            const isDraggingThis =
              dragStart?.coord.row === rIdx && dragStart?.coord.col === cIdx;
            const isAdjacentToSelected =
              selectedCoord &&
              areOrthogonallyAdjacent(selectedCoord, { row: rIdx, col: cIdx });
            const isInvalid =
              invalidSwapPair &&
              ((invalidSwapPair[0].row === rIdx &&
                invalidSwapPair[0].col === cIdx) ||
                (invalidSwapPair[1].row === rIdx &&
                  invalidSwapPair[1].col === cIdx));
            const isHinted =
              hintPair &&
              ((hintPair[0].row === rIdx && hintPair[0].col === cIdx) ||
                (hintPair[1].row === rIdx && hintPair[1].col === cIdx));

            const theme = ELEMENT_THEME[tile.category];
            const isBlocked = Boolean(tile.frozenTurns || tile.lockedTurns);
            const dropCells = dropDistanceMap.get(tile.id) || 0;

            // Deslocamento exato de troca considerando o gap da grade
            let swapTranslateX = '0%';
            let swapTranslateY = '0%';
            if (swapAnim && swapAnim.phase === 'forward') {
              if (swapAnim.from.row === rIdx && swapAnim.from.col === cIdx) {
                const dc = swapAnim.to.col - swapAnim.from.col;
                const dr = swapAnim.to.row - swapAnim.from.row;
                swapTranslateX = `calc(${dc} * (100% + ${boardGap}))`;
                swapTranslateY = `calc(${dr} * (100% + ${boardGap}))`;
              } else if (
                swapAnim.to.row === rIdx &&
                swapAnim.to.col === cIdx
              ) {
                const dc = swapAnim.from.col - swapAnim.to.col;
                const dr = swapAnim.from.row - swapAnim.to.row;
                swapTranslateX = `calc(${dc} * (100% + ${boardGap}))`;
                swapTranslateY = `calc(${dr} * (100% + ${boardGap}))`;
              }
            }

            const isAnimatingSwap =
              swapAnim &&
              ((swapAnim.from.row === rIdx && swapAnim.from.col === cIdx) ||
                (swapAnim.to.row === rIdx && swapAnim.to.col === cIdx));

            const matchedOrder = isMatched
              ? matchedCells.indexOf(cellIndex)
              : 0;
            const stagger = `${Math.min(6, Math.max(0, matchedOrder)) * 26}ms`;

            const dynamicStyle: React.CSSProperties = {
              ['--stagger' as string]: stagger,
            };
            if (isAnimatingSwap) {
              dynamicStyle.transform = `translate(${swapTranslateX}, ${swapTranslateY}) scale(${
                swapAnim.phase === 'forward' ? 1.08 : 1
              })`;
              dynamicStyle.transition =
                'transform 135ms cubic-bezier(0.22, 1, 0.36, 1)';
              dynamicStyle.zIndex = 30;
            } else if (
              isDraggingThis &&
              (dragOffset.dx !== 0 || dragOffset.dy !== 0)
            ) {
              dynamicStyle.transform = `translate(${dragOffset.dx}px, ${dragOffset.dy}px) scale(1.08)`;
              dynamicStyle.transition = 'none';
              dynamicStyle.zIndex = 30;
            } else if (dropCells > 0) {
              (dynamicStyle as Record<string, string>)['--drop-start'] =
                `calc(${-dropCells} * (100% + ${boardGap}))`;
            }

            return (
              <button
                key={tile.id}
                type="button"
                style={dynamicStyle}
                data-gem-category={tile.category}
                data-gem-shape={theme.shapeName}
                data-matched={isMatched ? 'true' : 'false'}
                aria-label={`Gema ${theme.name} (${theme.shapeName}) linha ${
                  rIdx + 1
                } coluna ${cIdx + 1}${isBlocked ? ' (Bloqueada)' : ''}${
                  isMatched ? ' (Combinada)' : ''
                }`}
                onClick={() => {
                  const last = lastPointerTapRef.current;
                  const key = `${rIdx},${cIdx}`;
                  if (
                    last &&
                    last.key === key &&
                    Date.now() - last.at < 600
                  ) {
                    return;
                  }
                  handleTileClick({ row: rIdx, col: cIdx });
                }}
                onPointerDown={(e) =>
                  handlePointerDown(e, { row: rIdx, col: cIdx })
                }
                onKeyDown={(e) => handleKeyDown(e, { row: rIdx, col: cIdx })}
                className={`relative w-full h-full flex items-center justify-center bg-transparent border-0 focus-visible:outline-2 focus-visible:outline-white transition-transform duration-150 ${
                  dropCells > 0 ? 'animate-tile-drop' : ''
                } ${isMatched ? TIER_CLASS[matchTier] : ''} ${
                  isSelected
                    ? 'scale-110 z-20 brightness-115 drop-shadow-[0_0_10px_rgba(255,255,255,0.95)]'
                    : isAdjacentToSelected
                    ? 'scale-[1.05] brightness-108 drop-shadow-[0_0_6px_rgba(255,255,255,0.65)]'
                    : isHinted
                    ? 'animate-pulse z-10 scale-105 drop-shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                    : canInteract
                    ? 'hover:scale-105 hover:brightness-110 active:scale-95'
                    : ''
                } ${
                  isInvalid
                    ? 'animate-shake-hit z-20 drop-shadow-[0_0_10px_rgba(244,63,94,0.95)]'
                    : ''
                } ${canInteract ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <GemIconSvg
                  category={tile.category}
                  fillContainer
                  colorblindMode={colorblindMode}
                />

                {/* Anel de impacto da combinação (intensidade por tier) */}
                {isMatched && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-lg anim-ring-out ${
                      matchTier >= 5
                        ? 'border-4 border-white/90'
                        : matchTier === 4
                        ? 'border-[3px] border-sky-200/90'
                        : 'border-2 border-white/60'
                    }`}
                  />
                )}
                {isMatched && matchTier >= 5 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-white anim-spark"
                    style={{
                      ['--sx' as string]: `${(cIdx % 2 === 0 ? 1 : -1) * 18}px`,
                      ['--sy' as string]: '-26px',
                    }}
                  />
                )}

                {/* Overlay de Congelamento */}
                {tile.frozenTurns && tile.frozenTurns > 0 && (
                  <span
                    title={`Congelada por ${tile.frozenTurns} turno(s): não pode ser movida manualmente`}
                    className="absolute inset-0 rounded-lg bg-sky-300/70 backdrop-blur-[1px] border-2 border-white flex flex-col items-center justify-center text-[8px] font-extrabold text-sky-950 shadow-inner leading-none"
                  >
                    <span>GELO</span>
                    <span className="text-[7px]">{tile.frozenTurns}T</span>
                  </span>
                )}

                {/* Overlay de Bloqueio Psíquico */}
                {tile.lockedTurns && tile.lockedTurns > 0 && (
                  <span
                    title={`Selada por ${tile.lockedTurns} turno(s): bloqueia troca manual`}
                    className="absolute inset-0 rounded-lg bg-purple-950/80 border-2 border-purple-200 flex flex-col items-center justify-center text-[8px] font-extrabold text-purple-100 leading-none"
                  >
                    <span>SELO</span>
                    <span className="text-[7px]">{tile.lockedTurns}T</span>
                  </span>
                )}

                {/* Marcadores especiais de tabuleiro com duração e contrajogo */}
                {tile.marker && (
                  <span
                    title={`Marcador [${tile.marker}] (${
                      tile.markerDuration ?? 3
                    }t restantes): combine para ativar ou desarmar (+2 Escudo se pertencer ao oponente)`}
                    className={`absolute top-0.5 right-0.5 min-w-[14px] h-3.5 px-0.5 rounded-full text-[8px] font-black flex items-center justify-center ring-1 ring-white shadow ${
                      tile.marker === 'charged' || tile.marker === 'lightning_rod'
                        ? 'bg-amber-300 text-slate-950 shadow-[0_0_8px_#FDE047]'
                        : tile.marker === 'bomb' || tile.marker === 'burn_mark'
                        ? 'bg-rose-600 text-white'
                        : tile.marker === 'blessed' || tile.marker === 'tidal_mark'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-purple-900 text-purple-100'
                    }`}
                  >
                    {tile.marker === 'charged' || tile.marker === 'lightning_rod'
                      ? '⚡'
                      : tile.marker === 'bomb' || tile.marker === 'burn_mark'
                      ? '💥'
                      : tile.marker === 'blessed' || tile.marker === 'tidal_mark'
                      ? '+'
                      : '☠'}
                    {tile.markerDuration ? tile.markerDuration : ''}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/** Helper pequeno para manter o efeito de rastreio legível. */
function nextTileRowMap(map: Map<string, number>, id: string, row: number): void {
  map.set(id, row);
}
