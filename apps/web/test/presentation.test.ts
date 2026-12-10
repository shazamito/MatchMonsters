import { CATALOG } from '@mm/content';
import { DEFAULT_CONFIG, createMatch, listValidMoves, publicView, resolveAction, seedFromString, type MatchState, type ResolveResult } from '@mm/engine';
import type { RoomView, ServerMessage, Timing, YouView } from '@mm/protocol';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// O cliente importa o roteador, que escuta `popstate` no carregamento do módulo.
(globalThis as { window?: unknown }).window ??= { addEventListener: () => {} };
// eslint-disable-next-line @typescript-eslint/consistent-type-imports -- import dinâmico após o stub de window
let mod: typeof import('../src/net/room.ts');
beforeAll(async () => {
  mod = await import('../src/net/room.ts');
});
afterEach(() => vi.useRealTimers());

function timing(s: MatchState, openedAt: number): Timing {
  return { windowId: s.window.id, seat: s.window.seat, openedAt, deadlineAt: openedAt + 25_000, durationMs: 25_000, unlimited: false };
}

/** Joga pelo assento 1 (a "IA") até o turno passar ao assento 0; devolve o estado antes e a última resolução. */
function lastMoveOfOpponentTurn(): { before: MatchState; last: ResolveResult } {
  let s = createMatch({ matchId: 'm-ui', config: { ...DEFAULT_CONFIG, mode: 'duel' }, seats: [{ seat: 0, formIds: ['ignix', 'bubblin'] }, { seat: 1, formIds: ['coilit', 'pebblor'] }], firstSeat: 1 }, CATALOG, seedFromString('lag-ia')).state;
  for (let i = 0; i < 10; i++) {
    const [a, b] = listValidMoves(s.board, 1)[0]!;
    const r = resolveAction(s, 1, { kind: 'swap', a, b }, CATALOG, `1:ia-${i}`);
    if (!r.ok) throw new Error(r.reason);
    if (r.state.turn.seat === 0) return { before: s, last: r };
    s = r.state;
  }
  throw new Error('o turno não passou');
}

describe('fila de apresentação × turno exibido (lag depois da jogada da IA)', () => {
  it('o turno só passa para mim quando a animação da última jogada da IA termina', async () => {
    vi.useFakeTimers();
    const { before, last } = lastMoveOfOpponentTurn();
    const client = new mod.RoomClient('ABCDEF');
    const feed = (m: ServerMessage) => (client as unknown as { onMessage(raw: string): void }).onMessage(JSON.stringify(m));
    const room = { seats: [] } as unknown as RoomView;
    const you = { seat: 0 } as unknown as YouView;
    const now = Date.now();
    feed({ t: 'room', seq: 1, room, you, match: publicView(before), timing: timing(before, now), serverNow: now } as ServerMessage);
    expect(mod.displayedTurnSeat(client.state)).toBe(1);

    const next = timing(last.state, now + 3000);
    feed({ t: 'events', seq: 2, events: last.events, match: publicView(last.state), timing: next } as unknown as ServerMessage);
    // O servidor já passou a vez, mas a tela continua no turno da IA enquanto a jogada dela anima.
    expect(client.state.match!.turn.seat).toBe(0);
    expect(client.state.presenting).toBe(true);
    expect(mod.displayedTurnSeat(client.state)).toBe(1);

    // Um snapshot da sala no meio da animação não pula a apresentação nem o turno exibido.
    feed({ t: 'room', seq: 3, room, you, match: publicView(last.state), timing: next, serverNow: now } as ServerMessage);
    expect(mod.displayedTurnSeat(client.state)).toBe(1);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.state.presenting).toBe(false);
    expect(mod.displayedTurnSeat(client.state)).toBe(0);
    expect(client.state.shown!.stateVersion).toBe(last.state.stateVersion);
    expect(client.state.timing).toEqual(next);
  });
});

describe('tudo o que se vê segue a animação (cronômetro, histórico, fim de partida)', () => {
  it('cronômetro congela durante a jogada e o prazo novo só aparece no fim', async () => {
    vi.useFakeTimers();
    const { before, last } = lastMoveOfOpponentTurn();
    const client = new mod.RoomClient('ABCDEF');
    const feed = (m: ServerMessage) => (client as unknown as { onMessage(raw: string): void }).onMessage(JSON.stringify(m));
    const room = { seats: [] } as unknown as RoomView;
    const you = { seat: 0 } as unknown as YouView;
    const now = Date.now();
    const old = timing(before, now);
    feed({ t: 'room', seq: 1, room, you, match: publicView(before), timing: old, serverNow: now } as ServerMessage);
    const historyBefore = client.state.history.length;

    const next = timing(last.state, now + 5000);
    feed({ t: 'events', seq: 2, events: last.events, match: publicView(last.state), timing: next } as unknown as ServerMessage);
    expect(client.state.timing).toEqual(old);
    expect(client.state.clockFrozenAt).not.toBeNull();
    expect(client.state.history.length).toBe(historyBefore);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(client.state.timing).toEqual(next);
    expect(client.state.clockFrozenAt).toBeNull();
    expect(client.state.animScale).toBeNull();
    expect(client.state.history.length).toBeGreaterThan(historyBefore);
  });

  it('jogada vencedora: o estado exibido só termina depois das cascatas', async () => {
    vi.useFakeTimers();
    const { before, last } = lastMoveOfOpponentTurn();
    const client = new mod.RoomClient('ABCDEF');
    const feed = (m: ServerMessage) => (client as unknown as { onMessage(raw: string): void }).onMessage(JSON.stringify(m));
    const you = { seat: 0 } as unknown as YouView;
    const now = Date.now();
    feed({ t: 'room', seq: 1, room: { seats: [], phase: 'battle' } as unknown as RoomView, you, match: publicView(before), timing: timing(before, now), serverNow: now } as ServerMessage);

    // O servidor encerra a partida na hora; a tela ainda precisa mostrar a jogada inteira.
    const final = { ...publicView(last.state), phase: 'finished' as const, result: { winners: [1], draw: false } };
    const events = last.events.filter((e) => e.type !== 'TURN_STARTED');
    feed({ t: 'events', seq: 2, events, match: final, timing: null } as unknown as ServerMessage);
    feed({ t: 'room', seq: 3, room: { seats: [], phase: 'finished' } as unknown as RoomView, you, match: final, timing: null, serverNow: now } as ServerMessage);
    expect(client.state.presenting).toBe(true);
    expect(client.state.shown!.phase).not.toBe('finished');

    await vi.advanceTimersByTimeAsync(200);
    expect(client.state.presenting).toBe(true);

    await vi.advanceTimersByTimeAsync(20_000);
    expect(client.state.presenting).toBe(false);
    expect(client.state.shown!.phase).toBe('finished');
  });
});
