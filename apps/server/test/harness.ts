import { checkSwap, listValidMoves, type Coord, type Intent, type PublicMatchView } from '@mm/engine';
import { DEFAULT_ROOM_CONFIG, type ClientMessage, type RoomConfig, type ServerMessage, type Timing } from '@mm/protocol';
import { RoomAuthority, createRoomRecord, type AuthorityEnv, type Effects, type RoomRecord } from '../src/room/authority.ts';

/** Fonte "aleatória" determinística para testes (o servidor real usa crypto.getRandomValues). */
function testRandom(seed: number) {
  let x = seed >>> 0 || 1;
  return (n: number) =>
    Array.from({ length: n }, () => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      return x;
    });
}

/**
 * Simula o Durable Object: relógio virtual, storage (cópia profunda a cada persistência),
 * alarme único e caixas de entrada por sessão.
 */
export class TestRoom {
  t = 1_000_000;
  auth: RoomAuthority;
  stored: RoomRecord;
  alarmAt: number | null = null;
  inbox = new Map<string, ServerMessage[]>();
  closed = new Set<string>();
  destroyed = false;
  private env: AuthorityEnv;
  private actionCounter = 0;

  constructor(config: Partial<RoomConfig> = {}, seed = 7) {
    this.env = { now: () => this.t, randomWords: testRandom(seed) };
    const rec = createRoomRecord('ABCDEF', this.t, { ...DEFAULT_ROOM_CONFIG, ...config });
    this.auth = new RoomAuthority(rec, this.env);
    this.stored = structuredClone(rec);
    this.alarmAt = this.auth.nextAlarmAt();
  }

  apply(e: Effects): Effects {
    for (const o of e.out) {
      // Garante serialização real (o que trafega no fio).
      const msg = JSON.parse(JSON.stringify(o.msg)) as ServerMessage;
      if (!this.inbox.has(o.to)) this.inbox.set(o.to, []);
      this.inbox.get(o.to)!.push(msg);
    }
    for (const c of e.close) this.closed.add(c);
    if (e.destroy) this.destroyed = true;
    if (e.persist) this.stored = structuredClone(this.auth.rec);
    this.alarmAt = this.auth.nextAlarmAt();
    return e;
  }

  connect(sid: string): Effects {
    this.closed.delete(sid);
    return this.apply(this.auth.connect(sid, `pub-${sid}`));
  }

  disconnect(sid: string): Effects {
    return this.apply(this.auth.disconnect(sid));
  }

  send(sid: string, msg: ClientMessage | Record<string, unknown>): Effects {
    return this.apply(this.auth.message(sid, JSON.stringify(msg)));
  }

  /** Avança o relógio disparando alarmes vencidos, como o runtime faria. */
  advance(ms: number): void {
    const target = this.t + ms;
    let sameInstant = 0;
    for (let guard = 0; guard < 1000; guard++) {
      if (this.alarmAt === null || this.alarmAt > target) break;
      const at = Math.max(this.t, this.alarmAt);
      sameInstant = at === this.t ? sameInstant + 1 : 0;
      // Um alarme que não altera nada e se reagenda no passado viraria laço no runtime real.
      if (sameInstant > 8) throw new Error(`alarme em laço em t=${at}`);
      this.t = at;
      this.apply(this.auth.alarm());
    }
    this.t = target;
  }

  /** Simula hibernação/reinício: nova autoridade carregada somente do storage. */
  reload(connected: string[]): void {
    this.auth = new RoomAuthority(structuredClone(this.stored), this.env);
    this.apply(this.auth.syncConnections(new Set(connected)));
  }

  messages(sid: string): ServerMessage[] {
    return this.inbox.get(sid) ?? [];
  }

  clear(): void {
    this.inbox.clear();
  }

  last<T extends ServerMessage['t']>(sid: string, t: T): Extract<ServerMessage, { t: T }> | undefined {
    const list = this.messages(sid);
    for (let i = list.length - 1; i >= 0; i--) if (list[i]!.t === t) return list[i] as Extract<ServerMessage, { t: T }>;
    return undefined;
  }

  /** Visão pública mais recente recebida pela sessão (como o cliente a teria). */
  view(sid: string): { match: PublicMatchView | null; timing: Timing | null } {
    const list = this.messages(sid);
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i]!;
      if (m.t === 'room' || m.t === 'events') return { match: m.match, timing: m.timing };
    }
    return { match: null, timing: null };
  }

  intentMsg(sid: string, intent: Intent, actionId?: string): ClientMessage {
    const { match } = this.view(sid);
    if (!match) throw new Error('sem partida');
    return {
      t: 'intent',
      actionId: actionId ?? `a${++this.actionCounter}`,
      matchId: match.matchId,
      expectedStateVersion: match.stateVersion,
      windowId: match.window.id,
      turnId: match.turn.turnId,
      intent: intent as Extract<ClientMessage, { t: 'intent' }>['intent'],
    };
  }

  act(sid: string, intent: Intent, actionId?: string): Effects {
    return this.send(sid, this.intentMsg(sid, intent, actionId));
  }

  validSwap(sid: string): Intent {
    const { match } = this.view(sid);
    const mv = listValidMoves(match!.board, 1)[0];
    if (!mv) throw new Error('sem jogada válida');
    return { kind: 'swap', a: mv[0], b: mv[1] };
  }

  invalidSwap(sid: string): Intent {
    const { match } = this.view(sid);
    const b = match!.board;
    for (let r = 0; r < b.rows; r++)
      for (let c = 0; c + 1 < b.cols; c++) {
        const a: Coord = { r, c };
        const bb: Coord = { r, c: c + 1 };
        if (checkSwap(b, a, bb) === 'NO_MATCH') return { kind: 'swap', a, b: bb };
      }
    throw new Error('sem troca inválida');
  }

  sidOfSeat(seat: number): string {
    const e = Object.entries(this.auth.rec.members).find(([, m]) => m.seat === seat);
    if (!e) throw new Error(`assento ${seat} vazio`);
    return e[0];
  }

  activeSid(): string {
    return this.sidOfSeat(this.auth.rec.match!.turn.seat);
  }
}

export const DUEL_PICKS: Record<number, string[]> = { 0: ['ignix', 'bubblin'], 1: ['coilit', 'pebblor'], 2: ['magmuru', 'voltik'], 3: ['mindle', 'droplet'],
  4: ['emberpaw', 'shelloo'],
  5: ['thornip', 'mistfin'],
};

/** Leva a sala do lobby até a batalha com escolha livre. */
export function startBattle(room: TestRoom, players: string[], picks = DUEL_PICKS): void {
  for (const p of players) room.connect(p);
  for (const p of players) room.send(p, { t: 'ready', ready: true });
  room.send(players[0]!, { t: 'start' });
  const phase = (): string => room.auth.rec.phase;
  if (phase() !== 'selection') throw new Error(`fase inesperada ${phase()}`);
  for (const p of players) {
    const seat = room.auth.rec.members[p]!.seat!;
    room.send(p, { t: 'pick', formIds: picks[seat]!, confirm: true });
  }
  if (phase() !== 'battle') throw new Error(`batalha não iniciou: ${phase()}`);
}
