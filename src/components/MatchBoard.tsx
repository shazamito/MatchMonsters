import React, { useEffect, useRef, useState } from 'react';
import { BoardCoord, GemTile } from '../core/rules/types';
import { areOrthogonallyAdjacent, isValidSwap } from '../core/board/boardEngine';
import { ELEMENT_THEME, GemIconSvg } from './MonsterArtwork';

interface MatchBoardProps {
  board: GemTile[][];
  isInteractive: boolean;
  colorblindMode: boolean;
  invalidSwapPair: [BoardCoord, BoardCoord] | null;
  hintPair: [BoardCoord, BoardCoord] | null;
  urgencyTier?: 'normal' | 'warning' | 'critical' | 'expired';
  onSwapAttempt: (from: BoardCoord, to: BoardCoord) => void;
}

interface SwapAnimationState {
  from: BoardCoord;
  to: BoardCoord;
  phase: 'forward' | 'rebound';
}

export function MatchBoard({
  board,
  isInteractive,
  colorblindMode,
  invalidSwapPair,
  hintPair,
  urgencyTier = 'normal',
  onSwapAttempt,
}: MatchBoardProps) {
  const [selectedCoord, setSelectedCoord] = useState<BoardCoord | null>(null);
  const [dragStart, setDragStart] = useState<{
    coord: BoardCoord;
    x: number;
    y: number;
  } | null>(null);
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({
    dx: 0,
    dy: 0,
  });
  const [swapAnim, setSwapAnim] = useState<SwapAnimationState | null>(null);
  const gestureLockRef = useRef(false);

  // Rastreia a linha anterior de cada peça pelo ID persistente para animar a queda por gravidade
  const prevTileRowMapRef = useRef<Map<string, number>>(new Map());
  const dropDistanceMap = new Map<string, number>();

  const rows = board.length;
  const cols = board[0]?.length || 8;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = board[r]?.[c];
      if (!tile) continue;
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
    const nextMap = new Map<string, number>();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = board[r]?.[c];
        if (tile) {
          nextMap.set(tile.id, r);
        }
      }
    }
    prevTileRowMapRef.current = nextMap;
  }, [board, rows, cols]);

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
      }, 145);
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
      }, 260);
    }
  };

  const handleTileClick = (coord: BoardCoord) => {
    if (!isInteractive || swapAnim || gestureLockRef.current) return;
    const tile = board[coord.row]?.[coord.col];
    if (!tile || tile.frozenTurns || tile.lockedTurns) return;

    if (!selectedCoord) {
      setSelectedCoord(coord);
      return;
    }

    if (
      selectedCoord.row === coord.row &&
      selectedCoord.col === coord.col
    ) {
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

  const handlePointerDown = (
    e: React.PointerEvent,
    coord: BoardCoord
  ) => {
    if (!isInteractive || swapAnim || gestureLockRef.current) return;
    const tile = board[coord.row]?.[coord.col];
    if (!tile || tile.frozenTurns || tile.lockedTurns) return;
    setDragStart({ coord, x: e.clientX, y: e.clientY });
    setDragOffset({ dx: 0, dy: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart || !isInteractive || swapAnim) return;
    const rawDx = e.clientX - dragStart.x;
    const rawDy = e.clientY - dragStart.y;
    const maxOffset = 32;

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

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStart || !isInteractive || swapAnim) {
      setDragStart(null);
      setDragOffset({ dx: 0, dy: 0 });
      return;
    }

    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    const threshold = 16;

    if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
      let targetRow = dragStart.coord.row;
      let targetCol = dragStart.coord.col;

      if (Math.abs(dx) > Math.abs(dy)) {
        targetCol += dx > 0 ? 1 : -1;
      } else {
        targetRow += dy > 0 ? 1 : -1;
      }

      if (
        targetRow >= 0 &&
        targetRow < rows &&
        targetCol >= 0 &&
        targetCol < cols
      ) {
        const fromCoord = dragStart.coord;
        setSelectedCoord(null);
        setDragStart(null);
        setDragOffset({ dx: 0, dy: 0 });
        triggerAnimatedSwap(fromCoord, { row: targetRow, col: targetCol });
        return;
      }
    }

    setDragStart(null);
    setDragOffset({ dx: 0, dy: 0 });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent,
    coord: BoardCoord
  ) => {
    if (!isInteractive || swapAnim) return;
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

  return (
    <div
      data-testid="match-board"
      data-urgency={urgencyTier}
      data-turn-state={isInteractive ? 'my-turn' : 'opponent-turn'}
      className={`relative w-full max-w-[440px] aspect-square mx-auto p-2 sm:p-2.5 rounded-2xl bg-[#1F4E29] border-2 transition-all duration-300 select-none touch-none ${boardFrameClass} ${
        isInteractive
          ? 'brightness-100 ring-1 ring-emerald-400/30'
          : 'brightness-[0.84]'
      }`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Leve escurecimento sutil quando não é o turno do jogador */}
      {!isInteractive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl bg-slate-950/15 z-10 transition-opacity duration-300"
        />
      )}
      <div
        className="grid w-full h-full gap-1 sm:gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {board.map((rowTiles, rIdx) =>
          rowTiles.map((tile, cIdx) => {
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

            // Calcula deslocamento físico de troca ou retorno suave de movimento inválido
            let swapTranslateX = 0;
            let swapTranslateY = 0;
            if (swapAnim && swapAnim.phase === 'forward') {
              if (
                swapAnim.from.row === rIdx &&
                swapAnim.from.col === cIdx
              ) {
                swapTranslateX = (swapAnim.to.col - swapAnim.from.col) * 108;
                swapTranslateY = (swapAnim.to.row - swapAnim.from.row) * 108;
              } else if (
                swapAnim.to.row === rIdx &&
                swapAnim.to.col === cIdx
              ) {
                swapTranslateX = (swapAnim.from.col - swapAnim.to.col) * 108;
                swapTranslateY = (swapAnim.from.row - swapAnim.to.row) * 108;
              }
            }

            const isAnimatingSwap =
              swapAnim &&
              ((swapAnim.from.row === rIdx && swapAnim.from.col === cIdx) ||
                (swapAnim.to.row === rIdx && swapAnim.to.col === cIdx));

            const dynamicStyle: React.CSSProperties = {};
            if (isAnimatingSwap) {
              dynamicStyle.transform = `translate(${swapTranslateX}%, ${swapTranslateY}%) scale(${
                swapAnim.phase === 'forward' ? 1.07 : 1
              })`;
              dynamicStyle.transition =
                'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)';
              dynamicStyle.zIndex = 30;
            } else if (
              isDraggingThis &&
              (dragOffset.dx !== 0 || dragOffset.dy !== 0)
            ) {
              dynamicStyle.transform = `translate(${dragOffset.dx}px, ${dragOffset.dy}px) scale(1.1)`;
              dynamicStyle.transition = 'none';
              dynamicStyle.zIndex = 30;
            } else if (dropCells > 0) {
              (dynamicStyle as Record<string, string>)['--drop-start'] = `-${
                dropCells * 105
              }%`;
            }

            return (
              <button
                key={tile.id}
                type="button"
                style={dynamicStyle}
                data-gem-category={tile.category}
                data-gem-shape={theme.shapeName}
                aria-label={`Gema ${theme.name} (${theme.shapeName}) linha ${rIdx + 1} coluna ${cIdx + 1}${
                  isBlocked ? ' (Bloqueada)' : ''
                }`}
                onClick={() => handleTileClick({ row: rIdx, col: cIdx })}
                onPointerDown={(e) =>
                  handlePointerDown(e, { row: rIdx, col: cIdx })
                }
                onKeyDown={(e) => handleKeyDown(e, { row: rIdx, col: cIdx })}
                className={`relative w-full h-full p-[1px] flex items-center justify-center bg-transparent border-0 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                  dropCells > 0 ? 'animate-tile-drop' : ''
                } ${
                  isSelected
                    ? 'scale-112 z-20 brightness-115 drop-shadow-[0_0_10px_rgba(255,255,255,0.95)]'
                    : isAdjacentToSelected
                    ? 'scale-[1.05] brightness-108 drop-shadow-[0_0_6px_rgba(255,255,255,0.65)]'
                    : isHinted
                    ? 'animate-pulse z-10 scale-108 drop-shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                    : 'hover:scale-105 hover:brightness-110 active:scale-95'
                } ${
                  isInvalid
                    ? 'animate-shake-hit z-20 drop-shadow-[0_0_10px_rgba(244,63,94,0.95)]'
                    : ''
                } ${
                  !isInteractive
                    ? 'cursor-default'
                    : 'cursor-pointer'
                }`}
              >
                <GemIconSvg
                  category={tile.category}
                  fillContainer
                  colorblindMode={colorblindMode}
                />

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

                {/* Marcadores especiais de tabuleiro com duração e contrajogo (§8, §14) */}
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
