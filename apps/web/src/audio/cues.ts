import type { GameEvent } from '@mm/engine';

export type MusicCue = 'turn' | 'cascade' | 'hit' | 'big';

/** Lance da partida que merece um destaque musical (cosmético; encaixado no próximo tempo da trilha). */
export function musicCueFor(e: GameEvent, me: number | null): MusicCue | null {
  switch (e.type) {
    case 'EVOLVED':
    case 'PLAYER_ELIMINATED':
    case 'MATCH_BONUS':
      return 'big';
    case 'MATCH_FOUND':
      if (e.maxLine >= 5) return 'big';
      return e.cascade >= 2 ? 'cascade' : null;
    case 'PRIMARY':
    case 'ABILITY':
      return 'hit';
    case 'TURN_STARTED':
      return e.seat === me ? 'turn' : null;
    default:
      return null;
  }
}
