/**
 * Cliente de rede para QA (somente ferramentas; nunca usado pelo app).
 * Fala o mesmo protocolo do navegador: sessão por cookie, WebSocket com Origin.
 */
import { listValidMoves, type Intent, type PublicMatchView } from '@mm/engine';
import { PROTOCOL_VERSION, type ClientMessage, type RoomConfig, type RoomView, type ServerMessage, type Timing, type YouView } from '@mm/protocol';

export interface QaOptions {
  base: string; // ex.: http://127.0.0.1:8787/match-monsters
  origin?: string;
}

function cleanBase(opts: QaOptions): string {
  return opts.base.replace(/\/+$/, '');
}

function resolveOrigin(opts: QaOptions): string {
  return opts.origin ?? new URL(opts.base).origin;
}

export async function newSession(opts: QaOptions): Promise<{ cookie: string; publicId: string }> {
  const res = await fetch(`${cleanBase(opts)}/api/session`, { method: 'POST', headers: { origin: resolveOrigin(opts) } });
  if (!res.ok) throw new Error(`session ${res.status}`);
  const setCookie = res.headers.get('set-cookie') ?? '';
  const cookie = setCookie.split(';')[0]!;
  const body = (await res.json()) as { publicId: string };
  return { cookie, publicId: body.publicId };
}

export async function createRoom(opts: QaOptions, cookie: string, config: Partial<RoomConfig>): Promise<string> {
  const full = { mode: 'duel', bonusRule: 'normal', pickMode: 'free', windowSeconds: 25, timeoutPolicy: 'consume_one', allowDuplicates: false, ...config };
  const res = await fetch(`${cleanBase(opts)}/api/rooms`, {
    method: 'POST',
    headers: { origin: resolveOrigin(opts), cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ config: full }),
  });
  if (res.status !== 201) throw new Error(`create room ${res.status} ${await res.text()}`);
  return ((await res.json()) as { code: string }).code;
}

export class QaClient {
  ws!: WebSocket;
  messages: ServerMessage[] = [];
  room: RoomView | null = null;
  you: YouView | null = null;
  match: PublicMatchView | null = null;
  timing: Timing | null = null;
  offset = 0; // serverNow - Date.now()
  closed = false;
  closeCode: number | null = null;
  private waiters: { pred: () => boolean; resolve: () => void }[] = [];
  private counter = 0;

  constructor(
    readonly name: string,
    readonly opts: QaOptions,
    readonly cookie: string,
  ) {}

  async connect(code: string): Promise<void> {
    const url = `${cleanBase(this.opts).replace(/^http/, 'ws')}/ws/${code}`;
    // Node (undici) aceita cabeçalhos extras no WebSocket; navegadores enviam Origin/Cookie sozinhos.
    const Ctor = WebSocket as unknown as new (u: string, init: unknown) => WebSocket;
    this.ws = new Ctor(url, { headers: { origin: resolveOrigin(this.opts), cookie: this.cookie } });
    this.closed = false;
    this.ws.addEventListener('message', (ev) => this.onMessage(String(ev.data)));
    this.ws.addEventListener('close', (ev) => {
      this.closed = true;
      this.closeCode = ev.code;
      this.flush();
    });
    await new Promise<void>((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true });
      this.ws.addEventListener('error', () => reject(new Error(`${this.name}: falha ao conectar`)), { once: true });
    });
    this.send({ t: 'hello', v: PROTOCOL_VERSION });
    await this.waitFor(() => this.room !== null, 5000, 'snapshot inicial');
  }

  private onMessage(raw: string): void {
    const msg = JSON.parse(raw) as ServerMessage;
    this.messages.push(msg);
    if ('serverNow' in msg) this.offset = msg.serverNow - Date.now();
    if (msg.t === 'welcome') this.you = msg.you;
    if (msg.t === 'room') {
      this.room = msg.room;
      this.you = msg.you;
      this.match = msg.match;
      this.timing = msg.timing;
    }
    if (msg.t === 'events') {
      this.match = msg.match;
      this.timing = msg.timing;
    }
    this.flush();
  }

  private flush(): void {
    this.waiters = this.waiters.filter((w) => {
      if (w.pred()) {
        w.resolve();
        return false;
      }
      return true;
    });
  }

  waitFor(pred: () => boolean, timeoutMs = 10_000, what = 'condição'): Promise<void> {
    if (pred()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${this.name}: tempo esgotado aguardando ${what}`)), timeoutMs);
      this.waiters.push({
        pred,
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
      });
    });
  }

  send(msg: ClientMessage | Record<string, unknown>): void {
    this.ws.send(JSON.stringify(msg));
  }

  serverNow(): number {
    return Date.now() + this.offset;
  }

  intent(intent: Intent, actionId?: string): string {
    const m = this.match!;
    const id = actionId ?? `${this.name}-${++this.counter}`;
    this.send({ t: 'intent', actionId: id, matchId: m.matchId, expectedStateVersion: m.stateVersion, windowId: m.window.id, turnId: m.turn.turnId, intent } as ClientMessage);
    return id;
  }

  async reply(actionId: string): Promise<ServerMessage> {
    let found: ServerMessage | undefined;
    await this.waitFor(
      () => {
        found = this.messages.find((m) => (m.t === 'ack' || m.t === 'rejected') && m.actionId === actionId);
        return !!found;
      },
      10_000,
      `resposta de ${actionId}`,
    );
    return found!;
  }

  validSwap(): Intent {
    const mv = listValidMoves(this.match!.board, 1)[0];
    if (!mv) throw new Error('sem jogada válida');
    return { kind: 'swap', a: mv[0], b: mv[1] };
  }

  /** Aguarda a abertura da janela atual (após a apresentação obrigatória). */
  async waitWindowOpen(): Promise<void> {
    const t = this.timing;
    if (!t) return;
    const wait = t.openedAt - this.serverNow() + 30;
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }

  close(): void {
    try {
      this.ws.close(1000, 'bye');
    } catch {
      /* ignore */
    }
  }
}
