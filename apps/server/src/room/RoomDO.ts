import { DurableObject } from 'cloudflare:workers';
import { DEFAULT_ROOM_CONFIG, type MODE_VALUES, type RoomConfig } from '@mm/protocol';
import { MODES } from '@mm/engine';
import type { Env } from '../env.ts';
import { RoomAuthority, createRoomRecord, type AuthorityEnv, type Effects, type RoomRecord } from './authority.ts';

interface Attachment {
  sessionId: string;
  publicId: string;
  replaced?: boolean;
}

const STORAGE_KEY = 'room';

const realEnv: AuthorityEnv = {
  now: () => Date.now(),
  randomWords: (n) => [...crypto.getRandomValues(new Uint32Array(n))],
};

export interface RoomSummary {
  code: string;
  phase: string;
  mode: (typeof MODE_VALUES)[number];
  seatsTotal: number;
  seatsTaken: number;
}

/**
 * Uma sala = um Durable Object (autoridade única, entrada serializada).
 * Usa a API de WebSocket com hibernação: o estado da sala é persistido a cada mudança relevante e
 * recarregado no construtor; prazos são alarmes do storage (sobrevivem a hibernação/reinício).
 */
export class RoomDO extends DurableObject<Env> {
  private auth: RoomAuthority | null = null;
  private scheduledAlarmAt: number | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keepalive sem acordar o Durable Object da hibernação (economia de cota gratuita).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const [rec, existingAlarm] = await Promise.all([ctx.storage.get<RoomRecord>(STORAGE_KEY), ctx.storage.getAlarm()]);
      this.scheduledAlarmAt = existingAlarm ?? null;
      if (!rec) return;
      this.auth = new RoomAuthority(rec, realEnv);
      const connected = new Set<string>();
      for (const ws of ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as Attachment | null;
        if (att && !att.replaced) connected.add(att.sessionId);
      }
      await this.apply(this.auth.syncConnections(connected));
    });
  }

  /** Cria a sala (RPC chamado pelo Worker). Retorna false se o código já existe. */
  async init(code: string, config: RoomConfig | null): Promise<boolean> {
    if (this.auth) return false;
    const rec = createRoomRecord(code, Date.now(), config ?? DEFAULT_ROOM_CONFIG);
    this.auth = new RoomAuthority(rec, realEnv);
    await this.ctx.storage.put(STORAGE_KEY, rec);
    await this.schedule();
    return true;
  }

  async summary(): Promise<RoomSummary | null> {
    if (!this.auth || this.auth.rec.closed) return null;
    const rec = this.auth.rec;
    const info = MODES[rec.config.mode];
    return {
      code: rec.code,
      phase: rec.phase,
      mode: rec.config.mode,
      seatsTotal: info.players,
      seatsTaken: Object.values(rec.members).filter((m) => m.seat !== null).length,
    };
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('expected websocket', { status: 426 });
    const sessionId = request.headers.get('x-mm-session');
    const publicId = request.headers.get('x-mm-public');
    if (!sessionId || !publicId) return new Response('unauthorized', { status: 401 });
    if (!this.auth || this.auth.rec.closed) return new Response('room not found', { status: 404 });

    // Um socket ativo por sessão: o anterior é marcado como substituído e encerrado.
    for (const old of this.ctx.getWebSockets(sessionId)) {
      const att = old.deserializeAttachment() as Attachment | null;
      old.serializeAttachment({ ...(att ?? { sessionId, publicId }), replaced: true } satisfies Attachment);
      try {
        old.close(4001, 'replaced');
      } catch {
        /* já encerrado */
      }
    }
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [sessionId]);
    server.serializeAttachment({ sessionId, publicId } satisfies Attachment);
    await this.apply(this.auth.connect(sessionId, publicId));
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att || att.replaced || !this.auth) return;
    const raw = typeof message === 'string' ? message : '';
    if (raw === 'ping') {
      try {
        ws.send('pong');
      } catch {
        /* socket encerrando */
      }
      return;
    }
    await this.apply(this.auth.message(att.sessionId, raw));
  }

  override async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    await this.onSocketGone(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye');
    } catch {
      /* já encerrado */
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.onSocketGone(ws);
  }

  private async onSocketGone(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att || att.replaced || !this.auth) return;
    const others = this.ctx.getWebSockets(att.sessionId).filter((x) => x !== ws && !(x.deserializeAttachment() as Attachment | null)?.replaced);
    if (others.length > 0) return;
    await this.apply(this.auth.disconnect(att.sessionId));
  }

  override async alarm(): Promise<void> {
    this.scheduledAlarmAt = null;
    if (!this.auth) return;
    await this.apply(this.auth.alarm());
  }

  private send(to: string, data: string): void {
    for (const ws of this.ctx.getWebSockets(to)) {
      const att = ws.deserializeAttachment() as Attachment | null;
      if (att?.replaced) continue;
      try {
        ws.send(data);
      } catch {
        /* socket encerrando; o close tratará */
      }
    }
  }

  private async apply(e: Effects): Promise<void> {
    if (!this.auth) return;
    // Persistir ANTES de notificar: um evento enviado nunca é perdido por reinício.
    if (e.destroy) {
      await this.ctx.storage.deleteAlarm();
      this.scheduledAlarmAt = null;
      await this.ctx.storage.deleteAll();
    } else if (e.persist) {
      await this.ctx.storage.put(STORAGE_KEY, this.auth.rec);
    }
    for (const o of e.out) this.send(o.to, JSON.stringify(o.msg));
    for (const sid of e.close) {
      for (const ws of this.ctx.getWebSockets(sid)) {
        try {
          ws.close(4000, 'closed');
        } catch {
          /* ignore */
        }
      }
    }
    if (e.destroy) {
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.close(4004, 'room closed');
        } catch {
          /* ignore */
        }
      }
      this.auth = null;
      return;
    }
    await this.schedule();
  }

  private async schedule(): Promise<void> {
    const next = this.auth?.nextAlarmAt() ?? null;
    if (next === null) {
      if (this.scheduledAlarmAt !== null) {
        await this.ctx.storage.deleteAlarm();
        this.scheduledAlarmAt = null;
      }
      return;
    }
    const target = Math.max(next, Date.now() + 10);
    if (this.scheduledAlarmAt === target) return;
    await this.ctx.storage.setAlarm(target);
    this.scheduledAlarmAt = target;
  }
}
