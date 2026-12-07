/**
 * ============================================================================
 * MATCH MONSTERS — DIRETOR DE ANIMAÇÃO DE RESOLUÇÃO
 * ----------------------------------------------------------------------------
 * O motor é autoritativo e resolve uma ação inteira de uma vez (troca,
 * combinações, cascatas, habilidades, dano). Este hook transforma a
 * `resolutionTrace` dessa ação em uma sequência TEMPORIZADA de quadros visuais,
 * para que o jogador consiga compreender:
 *
 *   - quais células combinaram (e de que tamanho: 3, 4, 5 ou 6+);
 *   - em que ordem as cascatas aconteceram;
 *   - o tabuleiro intermediário após cada queda;
 *   - quem conjurou e quem recebeu dano/cura.
 *
 * Regras de fluidez:
 *   - o tempo total é limitado (~3s) para nunca travar o ritmo;
 *   - um novo estado cancela a reprodução anterior e salta para o fim;
 *   - movimento reduzido desliga a reprodução (vai direto ao estado final).
 * ============================================================================
 */

import { useEffect, useRef, useState } from 'react';
import type {
  BattleState,
  GemCategory,
  ResolutionStep,
} from '../core/rules/types';

/** Tabuleiro intermediário decodificado da trace do motor. */
export interface DecodedBoard {
  rows: number;
  cols: number;
  categories: GemCategory[];
}

export interface PlaybackImpact {
  id: string;
  side: 'left' | 'right';
  text: string;
}

export interface PlaybackFrame {
  playing: boolean;
  snapshot: DecodedBoard | null;
  matchedCells: number[];
  matchTier: 3 | 4 | 5 | 6;
  matchCategory?: GemCategory;
  cascadeIndex: number | null;
  banner: { id: string; text: string; tone: 'normal' | 'combo' | 'epic' } | null;
  cast: { id: string; label: string; side: 'left' | 'right' } | null;
  impacts: PlaybackImpact[];
  flashKey: number;
}

const TRACE_CHAR_TO_CATEGORY: Record<string, GemCategory> = {
  f: 'fire',
  w: 'water',
  t: 'earth',
  e: 'electric',
  p: 'psychic',
  b: 'berry',
};

const EMPTY_FRAME: PlaybackFrame = {
  playing: false,
  snapshot: null,
  matchedCells: [],
  matchTier: 3,
  matchCategory: undefined,
  cascadeIndex: null,
  banner: null,
  cast: null,
  impacts: [],
  flashKey: 0,
};

/** Decodifica o tabuleiro compacto gravado em `ResolutionStep.boardEncoding`. */
export function decodeBoardEncoding(
  encoding: string,
  rows: number,
  cols: number
): DecodedBoard | null {
  const [categoriesPart] = encoding.split('|');
  if (!categoriesPart || categoriesPart.length < rows * cols) return null;
  const categories: GemCategory[] = [];
  for (let i = 0; i < rows * cols; i++) {
    const cat = TRACE_CHAR_TO_CATEGORY[categoriesPart[i]];
    categories.push(cat ?? 'fire');
  }
  return { rows, cols, categories };
}

/** Tier visual a partir do tamanho da combinação (3, 4, 5 ou 6+). */
export function matchTierFor(length: number): 3 | 4 | 5 | 6 {
  if (length >= 6) return 6;
  if (length === 5) return 5;
  if (length === 4) return 4;
  return 3;
}

function describesCombo(step: ResolutionStep, comboBonus: boolean): string {
  const len = step.length ?? 3;
  if (len >= 6) {
    return comboBonus ? `COMBO ${len} ÉPICO · +5 PV +5 DANO` : `COMBO ${len} ÉPICO`;
  }
  if (len === 5) {
    return comboBonus ? 'MEGA COMBO 5 · +5 PV' : 'MEGA COMBO 5';
  }
  if (len === 4) return 'COMBO 4 · +1 JOGADA';
  return 'COMBINAÇÃO 3';
}

export interface ResolutionPlaybackApi {
  frame: PlaybackFrame;
  /** Verdadeiro enquanto a sequência está em reprodução (bloqueia input). */
  isPlaying: boolean;
}

/**
 * Reproduz a trajetória da última ação com tempo suficiente para leitura.
 * @param speed 1 = normal, 1.6 = rápido, 0 = desligado (movimento reduzido)
 */
export function useResolutionPlayback(
  state: BattleState,
  localPlayerId: string,
  speed: number,
  comboBonusEnabled = false
): ResolutionPlaybackApi {
  const [frame, setFrame] = useState<PlaybackFrame>(EMPTY_FRAME);
  const timersRef = useRef<number[]>([]);
  const playedVersionRef = useRef<string>('');

  const clearTimers = () => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  useEffect(() => {
    const trace = state.resolutionTrace ?? [];
    const versionKey = `${state.version}:${state.actionHistory.length}`;
    if (trace.length === 0) {
      setFrame(EMPTY_FRAME);
      playedVersionRef.current = versionKey;
      return;
    }
    if (playedVersionRef.current === versionKey) return;
    playedVersionRef.current = versionKey;

    clearTimers();

    const rows = state.board.length;
    const cols = state.board[0]?.length ?? 0;
    const isReduced = speed <= 0;

    if (isReduced) {
      // Sem animação: apenas um flash curto de feedback nas células.
      const matched = trace.filter((s) => s.kind === 'match');
      const lastMatch = matched[matched.length - 1];
      setFrame({
        ...EMPTY_FRAME,
        matchTier: matchTierFor(lastMatch?.length ?? 3),
        matchedCells: lastMatch?.cells ?? [],
        flashKey: Date.now(),
      });
      const t = window.setTimeout(() => setFrame(EMPTY_FRAME), 160);
      timersRef.current.push(t);
      return;
    }

    const scale = 1 / Math.max(0.5, speed);
    let cursor = 0;
    const scheduled: { at: number; apply: () => void }[] = [];

    for (const step of trace) {
      const base = step.durationMs ?? 240;
      const duration = Math.round(base * scale);
      const at = cursor;

      if (step.kind === 'match') {
        const tier = matchTierFor(step.length ?? 3);
        scheduled.push({
          at,
          apply: () => {
            setFrame((prev) => ({
              ...prev,
              playing: true,
              matchedCells: step.cells ?? [],
              matchTier: tier,
              matchCategory: step.category,
              banner: {
                id: `match-${step.index}`,
                text: describesCombo(step, comboBonusEnabled),
                tone: tier >= 5 ? 'epic' : tier === 4 ? 'combo' : 'normal',
              },
              flashKey: tier >= 6 ? Date.now() : prev.flashKey,
            }));
          },
        });
      } else if (step.kind === 'cascade') {
        scheduled.push({
          at,
          apply: () => {
            setFrame((prev) => ({
              ...prev,
              playing: true,
              cascadeIndex: step.cascadeIndex ?? 2,
              banner: {
                id: `cascade-${step.index}`,
                text: `CASCATA ×${(step.cascadeIndex ?? 2) - 1}`,
                tone: 'combo',
              },
            }));
          },
        });
      } else if (step.kind === 'board' && step.boardEncoding) {
        const decoded = decodeBoardEncoding(step.boardEncoding, rows, cols);
        if (decoded) {
          scheduled.push({
            at,
            apply: () => {
              setFrame((prev) => ({
                ...prev,
                playing: true,
                snapshot: decoded,
                matchedCells: [],
              }));
            },
          });
        }
      } else if (step.kind === 'cast') {
        const side = step.actorId === localPlayerId ? 'left' : 'right';
        scheduled.push({
          at,
          apply: () => {
            setFrame((prev) => ({
              ...prev,
              playing: true,
              cast: {
                id: `cast-${step.index}`,
                label: step.label ?? 'Habilidade',
                side,
              },
            }));
          },
        });
      } else if (step.kind === 'impact') {
        const side = step.targetId === localPlayerId ? 'left' : 'right';
        const impact: PlaybackImpact = {
          id: `impact-${step.index}`,
          side,
          text: step.label ?? '',
        };
        scheduled.push({
          at,
          apply: () => {
            setFrame((prev) => ({
              ...prev,
              playing: true,
              impacts: [...prev.impacts, impact].slice(-4),
            }));
          },
        });
      }
      cursor += duration;
    }

    // Duração total limitada para manter o ritmo da partida.
    const MAX_TOTAL_MS = 3200;
    const total = Math.min(cursor, MAX_TOTAL_MS);

    for (const item of scheduled) {
      if (item.at > MAX_TOTAL_MS) continue;
      const timer = window.setTimeout(item.apply, item.at);
      timersRef.current.push(timer);
    }

    const endTimer = window.setTimeout(() => {
      setFrame(EMPTY_FRAME);
    }, total + 120);
    timersRef.current.push(endTimer);

    return () => {
      clearTimers();
    };
    // Depende apenas da versão da partida (uma reprodução por ação resolvida).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.version, speed, localPlayerId, comboBonusEnabled]);

  return { frame, isPlaying: frame.playing };
}
