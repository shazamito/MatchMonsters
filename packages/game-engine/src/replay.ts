/**
 * Replay determinístico: mesma versão + semente + configuração + sequência de entradas => mesmo resultado.
 * As entradas podem vir do diário do servidor ou ser reconstruídas dos eventos PÚBLICOS (após o fim da
 * partida, com a semente revelada), permitindo auditoria independente de uma partida real.
 */
import { createMatch, resolveAction, resolveSystem } from './engine.ts';
import type { Catalog, GameEvent, Intent, MatchConfig, MatchState, SystemInput } from './types.ts';

export type ReplayInput = { k: 'a'; seat: number; intent: Intent } | { k: 's'; input: SystemInput };

export interface ReplaySetup {
  matchId: string;
  config: MatchConfig;
  /** Formas base por assento. */
  picks: Record<number, string[]>;
  /** null = sorteado pelo RNG da partida (como o servidor faz quando a seleção não define). */
  firstSeat: number | null;
  seed: number[];
  inputs: ReplayInput[];
}

export interface ReplayOutcome {
  state: MatchState;
  applied: number;
  failures: { index: number; reason: string }[];
}

export function seedFromHex(hex: string): number[] {
  if (!/^[0-9a-f]{32}$/i.test(hex)) throw new Error('semente deve ter 32 dígitos hexadecimais');
  return [0, 1, 2, 3].map((i) => parseInt(hex.slice(i * 8, i * 8 + 8), 16) >>> 0);
}

/**
 * Reconstrói as entradas (uma por raiz) a partir dos eventos públicos, na ordem recebida.
 * Raízes sem marcador de entrada (ex.: início da partida) são ignoradas.
 */
export function inputsFromEvents(events: readonly GameEvent[]): ReplayInput[] {
  const roots: string[] = [];
  const byRoot = new Map<string, GameEvent[]>();
  for (const e of events) {
    let list = byRoot.get(e.root);
    if (!list) {
      list = [];
      byRoot.set(e.root, list);
      roots.push(e.root);
    }
    list.push(e);
  }
  const out: ReplayInput[] = [];
  for (const root of roots) {
    const evs = byRoot.get(root)!;
    const first = evs[0]!;
    if (first.type === 'TIMEOUT') {
      out.push({ k: 's', input: { kind: 'timeout', windowId: first.windowId } });
      continue;
    }
    if (first.type === 'TARGET_SET') {
      out.push({ k: 'a', seat: first.seat, intent: { kind: 'set_target', seat: first.target } });
      continue;
    }
    if (first.type === 'ACTION_SPENT') {
      if (first.reason === 'swap') {
        const sw = evs.find((e): e is Extract<GameEvent, { type: 'SWAP' }> => e.type === 'SWAP');
        if (sw) out.push({ k: 'a', seat: sw.seat, intent: { kind: 'swap', a: sw.a, b: sw.b } });
      } else if (first.reason === 'evolve') {
        const ev = evs.find((e): e is Extract<GameEvent, { type: 'EVOLVED' }> => e.type === 'EVOLVED' && e.seat === first.seat);
        if (ev) out.push({ k: 'a', seat: first.seat, intent: { kind: 'evolve', slot: ev.slot } });
      } else if (first.reason === 'boost') {
        const bo = evs.find((e): e is Extract<GameEvent, { type: 'BOOSTED' }> => e.type === 'BOOSTED' && e.seat === first.seat);
        if (bo) out.push({ k: 'a', seat: first.seat, intent: { kind: 'boost', slot: bo.slot } });
      }
      continue;
    }
    if (first.type === 'PLAYER_ELIMINATED') {
      if (first.reason === 'forfeit') out.push({ k: 'a', seat: first.seat, intent: { kind: 'forfeit' } });
      else if (first.reason === 'abandon') out.push({ k: 's', input: { kind: 'abandon', seat: first.seat } });
    }
  }
  return out;
}

export function replayMatch(setup: ReplaySetup, catalog: Catalog): ReplayOutcome {
  const seats = Object.keys(setup.picks)
    .map(Number)
    .sort((a, b) => a - b)
    .map((seat) => ({ seat, formIds: setup.picks[seat]! }));
  let { state } = createMatch({ matchId: setup.matchId, config: setup.config, seats, ...(setup.firstSeat !== null ? { firstSeat: setup.firstSeat } : {}) }, catalog, setup.seed);
  const failures: ReplayOutcome['failures'] = [];
  let applied = 0;
  setup.inputs.forEach((inp, i) => {
    const r = inp.k === 'a' ? resolveAction(state, inp.seat, inp.intent, catalog, `replay:${i}`) : resolveSystem(state, inp.input, catalog, `replay:${i}`);
    if (!r.ok) failures.push({ index: i, reason: r.reason ?? '?' });
    else {
      state = r.state;
      applied++;
    }
  });
  return { state, applied, failures };
}
