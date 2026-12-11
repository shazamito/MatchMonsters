import { useSyncExternalStore } from 'react';
import { CATALOG } from '@mm/content';
import { PRESENTATION, inputsFromEvents, type BoardTileView, type GameEvent, type Intent, type PublicMatchView, type ReplayInput, type Tile } from '@mm/engine';
import { PROTOCOL_VERSION, REJECT_TEXT, type ClientMessage, type RoomView, type ServerMessage, type Timing, type YouView } from '@mm/protocol';
import { describeEvents, type HistoryEntry } from '../game/history.ts';
import { getPrefs, speedFactor } from '../prefs.ts';
import { BASE_URL } from '../router.ts';
import { cueSoundtrack } from '../audio/soundtrack.ts';
import { musicCueFor } from '../audio/cues.ts';
import { playSfx } from '../audio/sfx.ts';
import { sfxFor, type SfxContext } from '../audio/sfxMap.ts';

export type ConnStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface Banner {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'info' | 'power';
}

export interface Float {
  id: number;
  seat: number;
  text: string;
  tone: 'dmg' | 'heal' | 'shield' | 'info';
}

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'error';
}

export interface RoomState {
  code: string;
  status: ConnStatus;
  fatal: string | null;
  room: RoomView | null;
  you: YouView | null;
  /** Estado autoritativo mais recente. */
  match: PublicMatchView | null;
  /** Estado exibido (avança passo a passo durante a apresentação). */
  shown: PublicMatchView | null;
  timing: Timing | null;
  offset: number;
  presenting: boolean;
  /**
   * Instante (relógio do servidor) em que o cronômetro exibido parou: enquanto a jogada anima, o relógio
   * fica congelado no valor do momento da jogada; o prazo novo só aparece quando a animação termina.
   */
  clockFrozenAt: number | null;
  /** Escala das animações CSS do tabuleiro durante a apresentação (acompanha a aceleração da fila). */
  animScale: number | null;
  highlight: ReadonlySet<number>;
  removing: ReadonlySet<number>;
  banners: Banner[];
  floats: Float[];
  toasts: Toast[];
  history: HistoryEntry[];
  pending: string | null;
  shake: number;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let uid = 0;

function tilesToCells(tiles: BoardTileView[], prev: (Tile | null)[]): (Tile | null)[] {
  const byId = new Map<number, Tile>();
  for (const t of prev) if (t) byId.set(t.id, t);
  return tiles.map(([id, cat, mod, owner]) => {
    if (id < 0) return null;
    const old = byId.get(id);
    const t: Tile = { id, cat };
    if (mod & 1) t.frozen = old?.frozen ?? { sourceSeat: owner, activationId: '', untilTurn: 0 };
    if (mod & 2) t.marker = old?.marker ?? { kind: 'spore', ownerSeat: owner, activationId: '', untilTurn: 0 };
    return t;
  });
}

/**
 * Conexão de uma sala: WebSocket com reconexão, sincronização de relógio (ping/pong),
 * fila de apresentação derivada dos eventos autoritativos. A UI só envia intenções.
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private queue: { events: GameEvent[]; match: PublicMatchView; timing: Timing | null }[] = [];
  private running = false;
  private retry = 0;
  private stopped = false;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private counter = 0;
  private bestRtt = Infinity;
  /** Entradas públicas reconstruídas para replay/auditoria após o fim (semente revelada pelo servidor). */
  replay: { matchId: string; picks: Record<number, string[]>; firstSeatObserved: number; inputs: ReplayInput[]; complete: boolean } | null = null;
  private lastVersion: number | null = null;
  state: RoomState;

  constructor(code: string) {
    this.state = {
      code,
      status: 'connecting',
      fatal: null,
      room: null,
      you: null,
      match: null,
      shown: null,
      timing: null,
      offset: 0,
      presenting: false,
      clockFrozenAt: null,
      animScale: null,
      highlight: new Set(),
      removing: new Set(),
      banners: [],
      floats: [],
      toasts: [],
      history: [],
      pending: null,
      shake: 0,
    };
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.state;

  private set(patch: Partial<RoomState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  serverNow(): number {
    return Date.now() + this.state.offset;
  }

  connect(): void {
    this.stopped = false;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}${BASE_URL}/ws/${this.state.code}`);
    this.ws = ws;
    this.set({ status: this.retry === 0 ? 'connecting' : 'reconnecting' });
    ws.onopen = () => {
      this.retry = 0;
      this.set({ status: 'open' });
      this.send({ t: 'hello', v: PROTOCOL_VERSION });
      // Um ping JSON na entrada/reconexão sincroniza o relógio (RTT); depois o keepalive usa texto 'ping'/'pong'
      // respondido pela hibernação da Cloudflare sem acordar o Durable Object.
      this.ping();
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => this.keepalive(), 28_000);
    };
    ws.onmessage = (ev) => this.onMessage(String(ev.data));
    ws.onclose = (ev) => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.stopped) return;
      if (ev.code === 4001) {
        this.set({ status: 'closed', fatal: 'Esta sala foi aberta em outra aba ou dispositivo.' });
        return;
      }
      if (ev.code === 4004 || ev.code === 4000) {
        this.set({ status: 'closed', fatal: this.state.fatal ?? 'Sala encerrada.' });
        return;
      }
      this.retry += 1;
      this.set({ status: 'reconnecting' });
      setTimeout(() => !this.stopped && this.connect(), Math.min(8000, 400 * 2 ** this.retry));
    };
  }

  close(): void {
    this.stopped = true;
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.ws?.close(1000, 'bye');
    this.ws = null;
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private ping(): void {
    this.send({ t: 'ping', id: ++this.counter, clientTime: Date.now() });
  }

  private keepalive(): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send('ping');
  }

  toast(text: string, tone: Toast['tone'] = 'info'): void {
    const t = { id: ++uid, text, tone };
    this.set({ toasts: [...this.state.toasts.slice(-2), t] });
    setTimeout(() => this.set({ toasts: this.state.toasts.filter((x) => x.id !== t.id) }), 3200);
  }

  shakeBoard(): void {
    this.set({ shake: this.state.shake + 1 });
  }

  intent(intent: Intent): boolean {
    const m = this.state.match;
    if (!m || this.state.pending) return false;
    const actionId = `${Date.now().toString(36)}-${++this.counter}`;
    this.set({ pending: actionId });
    this.send({ t: 'intent', actionId, matchId: m.matchId, expectedStateVersion: m.stateVersion, windowId: m.window.id, turnId: m.turn.turnId, intent: intent as never });
    setTimeout(() => {
      if (this.state.pending === actionId) this.set({ pending: null });
    }, 6000);
    return true;
  }

  private onMessage(raw: string): void {
    if (raw === 'pong') return;
    let msg: ServerMessage;
    try {
      msg = JSON.parse(raw) as ServerMessage;
    } catch {
      return;
    }
    switch (msg.t) {
      case 'welcome':
        this.set({ you: msg.you });
        break;
      case 'pong': {
        const now = Date.now();
        const rtt = now - msg.clientTime;
        // Usa a amostra de menor RTT (melhor estimativa do deslocamento).
        if (rtt <= this.bestRtt * 1.5 || rtt < 120) {
          this.bestRtt = Math.min(this.bestRtt, rtt);
          this.set({ offset: msg.serverNow + rtt / 2 - now });
        }
        break;
      }
      case 'room': {
        const matchChanged = msg.match?.matchId !== this.state.match?.matchId;
        if (matchChanged) {
          this.queue = [];
          this.set({ history: [] });
          this.replay = msg.match
            ? {
                matchId: msg.match.matchId,
                picks: Object.fromEntries(msg.match.players.map((p) => [p.seat, p.monsters.map((m) => m.formId)])),
                firstSeatObserved: msg.match.turn.seat,
                inputs: [],
                // Completo somente se vimos o estado inicial (nenhuma entrada resolvida ainda).
                complete: msg.match.stateVersion === 1,
              }
            : null;
        } else if (msg.match && this.replay && this.lastVersion !== null && msg.match.stateVersion !== this.lastVersion) {
          this.replay.complete = false; // snapshot de reconexão pulou eventos
        }
        this.lastVersion = msg.match?.stateVersion ?? null;
        // Snapshot completo: substitui a visão sem reexecutar recompensas/animações antigas.
        // Durante a apresentação, o tabuleiro, o turno e o cronômetro exibidos continuam os da jogada
        // em curso; a fila aplica o estado/prazo novos quando chegar a vez deles.
        const presenting = (this.running || this.queue.length > 0) && !matchChanged;
        this.set({
          room: msg.room,
          you: msg.you,
          match: msg.match,
          ...(presenting ? {} : { shown: msg.match, timing: msg.timing }),
          ...(this.state.offset === 0 ? { offset: msg.serverNow - Date.now() } : {}),
        });
        break;
      }
      case 'events': {
        if (this.replay && this.replay.matchId === msg.match.matchId) {
          const roots = new Set(msg.events.map((e) => e.root)).size;
          if (this.lastVersion === null || msg.match.stateVersion !== this.lastVersion + roots) this.replay.complete = false;
          this.replay.inputs.push(...inputsFromEvents(msg.events));
        }
        this.lastVersion = msg.match.stateVersion;
        // Só o estado autoritativo avança aqui (intenções usam a versão mais recente). Turno, jogadas e
        // cronômetro exibidos seguem a apresentação: trocar já para "seu turno" fazia o tabuleiro
        // continuar mexendo (última jogada da IA) depois que o turno dela parecia encerrado.
        this.set({ match: msg.match });
        // O histórico também segue a apresentação (registrar já entregava o desfecho antes da animação).
        this.queue.push({ events: msg.events, match: msg.match, timing: msg.timing });
        void this.run();
        break;
      }
      case 'ack':
        if (this.state.pending === msg.actionId) this.set({ pending: null });
        break;
      case 'rejected':
        if (msg.actionId && this.state.pending === msg.actionId) this.set({ pending: null });
        playSfx({ id: 'reject', mine: true });
        this.toast(REJECT_TEXT[msg.reason] ?? `Ação recusada (${msg.reason}).`, 'warn');
        this.set({ shake: this.state.shake + 1 });
        break;
      case 'error':
        if (msg.code === 'ROOM_FULL' || msg.code === 'ROOM_CLOSED' || msg.code === 'PROTOCOL_MISMATCH') this.set({ fatal: msg.message });
        else this.toast(msg.message, 'error');
        break;
    }
  }

  private names = (seat: number): string => this.state.room?.seats[seat]?.occupant?.name ?? `Assento ${seat + 1}`;

  private addHistory(events: GameEvent[], match: PublicMatchView): void {
    const monsterName = (seat: number, slot: number) => {
      const id = match.players[seat]?.monsters[slot]?.formId;
      return id ? (CATALOG.forms[id]?.name ?? id) : '?';
    };
    const entries = describeEvents(events, this.names, match.turn.round, monsterName);
    this.set({ history: [...this.state.history, ...entries].slice(-400) });
  }

  private banner(text: string, tone: Banner['tone']): void {
    const b = { id: ++uid, text, tone };
    this.set({ banners: [...this.state.banners.slice(-2), b] });
    setTimeout(() => this.set({ banners: this.state.banners.filter((x) => x.id !== b.id) }), 1300);
  }

  private float(seat: number, text: string, tone: Float['tone']): void {
    const f = { id: ++uid, seat, text, tone };
    this.set({ floats: [...this.state.floats.slice(-8), f] });
    setTimeout(() => this.set({ floats: this.state.floats.filter((x) => x.id !== f.id) }), 1400);
  }

  /** Executa a fila de apresentação; respeita o orçamento do servidor (acelera se atrasado). */
  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.set({ presenting: true });
    try {
      while (this.queue.length) {
        const item = this.queue.shift()!;
        await this.present(item);
      }
    } finally {
      this.running = false;
      this.set({ presenting: false, clockFrozenAt: null, animScale: null, highlight: new Set(), removing: new Set() });
    }
  }

  private planned(events: GameEvent[]): number {
    let ms = 0;
    for (const e of events) ms += this.stepMs(e);
    return ms;
  }

  private stepMs(e: GameEvent): number {
    switch (e.type) {
      case 'SWAP':
        return PRESENTATION.swap;
      case 'MATCH_FOUND':
        return 120;
      case 'TILES_REMOVED':
        return 140;
      case 'BOARD':
        return 220;
      case 'PRIMARY':
      case 'ABILITY':
        return PRESENTATION.ability;
      case 'DAMAGE':
      case 'HEAL':
        return PRESENTATION.damage;
      case 'STATUS_APPLIED':
      case 'STATUS_TICK':
        return PRESENTATION.status;
      case 'EVOLVED':
        return PRESENTATION.evolve;
      case 'TURN_STARTED':
        return PRESENTATION.turnChange + PRESENTATION.settle;
      default:
        return 0;
    }
  }

  private async present(item: { events: GameEvent[]; match: PublicMatchView; timing: Timing | null }): Promise<void> {
    const base = this.state.shown;
    if (!base || base.matchId !== item.match.matchId) {
      this.set({ shown: item.match, timing: item.timing });
      this.addHistory(item.events, item.match);
      return;
    }
    const speed = speedFactor(getPrefs());
    let factor = speed;
    if (this.queue.length > 0) factor = Math.min(factor, 0.2);
    const hasTurn = item.events.some((e) => e.type === 'TURN_STARTED');
    const plan = (this.planned(item.events) + (hasTurn ? 0 : PRESENTATION.settle)) * factor;
    if (item.timing && plan > 0) {
      const available = item.timing.openedAt - this.serverNow() - 60;
      if (available < plan) factor *= Math.max(0.05, available / plan);
    }
    // Tudo o que é visto e ouvido segue a animação: o cronômetro congela no momento da jogada (o prazo
    // novo só aparece no fim) e as transições do tabuleiro aceleram junto com a fila, para as gemas
    // nunca ficarem caindo depois que a vez já passou.
    this.set({ clockFrozenAt: this.state.clockFrozenAt ?? this.serverNow(), animScale: factor });
    const shown = structuredClone(base);
    const me = this.state.you?.seat ?? null;
    const sfxCtx: SfxContext = {
      me,
      formElement: (formId) => CATALOG.forms[formId]?.element,
      abilityKind: (formId, key) => CATALOG.forms[formId]?.abilities.find((a) => a.key === key)?.kind,
      slotElement: (seat, slot) => {
        const id = shown.players[seat]?.monsters[slot]?.formId;
        return id ? CATALOG.forms[id]?.element : undefined;
      },
    };
    // Fila atrasada (acelerando para alcançar o servidor): só os sons principais.
    const fastForward = factor < speed * 0.6;
    const commit = (extra: Partial<RoomState> = {}) => this.set({ shown: { ...shown, board: { ...shown.board, cells: [...shown.board.cells] }, players: [...shown.players] }, ...extra });
    for (const e of item.events) {
      let dur = this.stepMs(e) * factor;
      const cue = musicCueFor(e, me);
      if (cue) cueSoundtrack(cue);
      playSfx(sfxFor(e, sfxCtx), { fastForward });
      switch (e.type) {
        case 'SWAP': {
          const ia = e.a.r * shown.board.cols + e.a.c;
          const ib = e.b.r * shown.board.cols + e.b.c;
          const tmp = shown.board.cells[ia]!;
          shown.board.cells[ia] = shown.board.cells[ib]!;
          shown.board.cells[ib] = tmp;
          commit();
          break;
        }
        case 'MATCH_FOUND': {
          const h = new Set(this.state.highlight);
          for (const id of e.tiles) h.add(id);
          this.set({ highlight: h });
          if (e.cascade > 0 && e.source === 'natural') this.banner(`CASCATA ${e.cascade}`, 'info');
          else if (e.maxLine >= 4) this.banner(`COMBINAÇÃO x${Math.min(e.maxLine, 6)}${e.maxLine >= 6 ? '+' : ''}`, 'good');
          break;
        }
        case 'TILES_REMOVED':
          this.set({ removing: new Set(e.tiles) });
          break;
        case 'BOARD':
          shown.board.cells = tilesToCells(e.tiles, shown.board.cells);
          commit({ highlight: new Set(), removing: new Set() });
          break;
        case 'RESOURCE': {
          const d = e.delta;
          const p = shown.players[d.seat];
          if (!p) break;
          if (d.resource === 'mana' && d.slot !== null && p.monsters[d.slot]) p.monsters[d.slot]!.mana = d.after;
          if (d.resource === 'fruits') p.fruits = d.after;
          if (d.resource === 'charges' && d.slot !== null && p.monsters[d.slot]) p.monsters[d.slot]!.charges = d.after;
          commit();
          break;
        }
        case 'ACTION_SPENT':
        case 'EXTRA_ACTION':
        case 'CONTROL_APPLIED': {
          const p = shown.players[e.seat];
          if (p) p.actions = { ...p.actions, available: e.available };
          if (e.type === 'EXTRA_ACTION' && e.granted) this.banner(e.seat === me ? '+1 JOGADA' : `${this.names(e.seat).toUpperCase()}: +1 JOGADA`, e.seat === me ? 'good' : 'info');
          if (e.type === 'CONTROL_APPLIED') this.banner('JOGADA BLOQUEADA', 'bad');
          commit();
          break;
        }
        case 'MATCH_BONUS':
          this.banner(`MATCH BONUS x${e.tier}${e.heal ? ` +${e.heal} PV` : ''}`, 'good');
          break;
        case 'PRIMARY':
        case 'ABILITY':
          this.banner(e.name.toUpperCase(), 'power');
          break;
        case 'DAMAGE': {
          const p = shown.players[e.target];
          if (p) p.hp = Math.max(0, p.hp - e.applied);
          this.float(e.target, e.applied > 0 ? `−${e.applied}` : e.absorbed > 0 ? `escudo ${e.absorbed}` : 'bloqueado', e.applied > 0 ? 'dmg' : 'shield');
          commit();
          break;
        }
        case 'HEAL': {
          const p = shown.players[e.seat];
          if (p) p.hp = Math.min(p.maxHp, p.hp + e.effective);
          if (e.effective > 0) this.float(e.seat, `+${e.effective}`, 'heal');
          commit();
          break;
        }
        case 'STATUS_APPLIED':
          shown.statuses = [...shown.statuses.filter((s) => s.id !== e.status.id), { ...e.status, sourceSeat: e.status.sourceSeat, activationId: null, abilityKey: null, appliedAtTurn: 0, appliedAtTurnStart: false } as never];
          commit();
          break;
        case 'STATUS_ENDED':
          shown.statuses = shown.statuses.filter((s) => s.id !== e.statusId);
          commit();
          break;
        case 'EVOLVED': {
          const p = shown.players[e.seat];
          const m = p?.monsters[e.slot];
          if (m) {
            m.formId = e.to;
            m.stage = 2;
          }
          this.banner('EVOLUÇÃO!', 'power');
          commit();
          break;
        }
        case 'TIMEOUT':
          this.banner('TEMPO ESGOTADO', 'bad');
          break;
        case 'SHUFFLE':
          this.banner('SEM JOGADAS — EMBARALHANDO', 'info');
          break;
        case 'TURN_STARTED': {
          // A vez só passa depois que as últimas gemas assentam.
          const settle = PRESENTATION.settle * factor;
          if (settle > 4) await sleep(settle);
          dur -= settle;
          shown.turn = { ...shown.turn, seat: e.seat, round: e.round, turnId: e.turnId };
          commit();
          if (e.seat === me) this.banner('SEU TURNO', 'good');
          break;
        }
        case 'LIFECYCLE':
          if (e.seat === me && e.from === 'COOLDOWN' && e.to === 'READY') this.banner('RECARGA CONCLUÍDA', 'info');
          break;
        case 'PLAYER_ELIMINATED':
          this.banner(`${this.names(e.seat).toUpperCase()} ELIMINADO`, 'bad');
          break;
        default:
          break;
      }
      if (dur > 4) await sleep(dur);
    }
    if (!hasTurn && PRESENTATION.settle * factor > 4) await sleep(PRESENTATION.settle * factor);
    // Golpe final: um respiro para o último dano/eliminação aparecer antes da vitória/derrota.
    if (item.match.phase === 'finished') await sleep(900 * speed);
    this.set({ shown: item.match, timing: item.timing, clockFrozenAt: null, highlight: new Set(), removing: new Set() });
    this.addHistory(item.events, item.match);
  }
}

/**
 * Assento cujo turno a tela deve mostrar: o do estado apresentado. Enquanto a fila anima a última
 * jogada do adversário/IA, o turno ainda é dele, mesmo que o servidor já tenha passado a vez.
 */
export function displayedTurnSeat(st: Pick<RoomState, 'shown' | 'match'>): number | null {
  const m = st.shown ?? st.match;
  return m && m.phase !== 'finished' ? m.turn.seat : null;
}

export function useRoom(client: RoomClient): RoomState {
  return useSyncExternalStore(client.subscribe, client.getSnapshot);
}
