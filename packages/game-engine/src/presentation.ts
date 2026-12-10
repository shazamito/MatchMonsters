import type { GameEvent } from './types.ts';

/**
 * Orçamento de apresentação obrigatória (ms) derivado dos eventos de uma resolução.
 * O servidor abre a próxima janela de decisão em `recebido + orçamento`; clientes atrasados
 * aceleram/pulam animações decorativas. Valores iniciais [H], limitados por teto.
 */
export const PRESENTATION = {
  swap: 150,
  matchStep: 120 + 140 + 220, // destaque + remoção + gravidade
  ability: 520,
  damage: 260,
  status: 160,
  evolve: 800,
  turnChange: 350,
  /** Folga para as gemas assentarem (transições CSS) e para a latência antes de a vez passar. */
  settle: 300,
  minimum: 250,
  /** Teto: cascatas longas não podem ser espremidas (o tabuleiro ficava atrás do turno). */
  maximum: 7000,
};

export function presentationBudgetMs(events: readonly GameEvent[]): number {
  let ms = 0;
  for (const e of events) {
    switch (e.type) {
      case 'SWAP':
        ms += PRESENTATION.swap;
        break;
      case 'TILES_REMOVED':
        ms += PRESENTATION.matchStep;
        break;
      case 'PRIMARY':
      case 'ABILITY':
        ms += PRESENTATION.ability;
        break;
      case 'DAMAGE':
      case 'HEAL':
        ms += PRESENTATION.damage;
        break;
      case 'STATUS_APPLIED':
      case 'STATUS_TICK':
        ms += PRESENTATION.status;
        break;
      case 'EVOLVED':
        ms += PRESENTATION.evolve;
        break;
      case 'TURN_STARTED':
        ms += PRESENTATION.turnChange;
        break;
      default:
        break;
    }
  }
  if (ms > 0) ms += PRESENTATION.settle;
  return Math.min(PRESENTATION.maximum, Math.max(PRESENTATION.minimum, ms));
}
