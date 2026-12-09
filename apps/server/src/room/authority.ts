import { CATALOG } from '@mm/content';
import {
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MODES,
  practiceStrategy,
  legalSummary,
  Rng,
  checkDraftPick,
  createMatch,
  draftOrder,
  presentationBudgetMs,
  publicView,
  resolveAction,
  resolvePickConflicts,
  resolveSystem,
  rngFromSeed,
  validateSelections,
  validateTeam,
  type GameEvent,
  type Intent,
  type MatchConfig,
  type MatchResult,
  type MatchState,
  type ResolveResult,
  type SystemInput,
} from '@mm/engine';
import {
  MAX_SPECTATORS,
  PROTOCOL_VERSION,
  parseClientMessage,
  sanitizeName,
  type ClientMessage,
  type RoomConfig,
  type RoomPhase,
  type RoomView,
  type SelectionView,
  type ServerMessage,
  type Timing,
  type YouView,
} from '@mm/protocol';

/** Políticas operacionais [D/H] — documentadas em docs/MULTIPLAYER_PROTOCOL.md e docs/TURN_TIMER_SYSTEM.md. */
export const POLICY = {
  disconnectGraceMs: 90_000,
  hostTransferMs: 20_000,
  battleIntroMs: 2_000,
  freePickMs: 90_000,
  draftPickMs: 30_000,
  unlimitedInactivityMs: 300_000,
  idleCleanupMs: 30 * 60_000,
  processedPerSession: 64,
  rateCapacity: 30,
  ratePerSecond: 12,
};

export interface Member {
  publicId: string;
  name: string;
  seat: number | null;
  ready: boolean;
  connections: number;
  joinedAt: number;
  disconnectedAt: number | null;
}

export interface SelectionRecord {
  pickMode: 'free' | 'draft';
  priority: number[];
  picks: Record<number, string[]>;
  confirmed: Record<number, boolean>;
  draftOrder: number[];
  draftIndex: number;
  deadlineAt: number;
  conflicts: Record<number, string[]>;
}

export type JournalInput =
  | { k: 'a'; seat: number; intent: Intent; root: string; at: number }
  | { k: 's'; input: SystemInput; root: string; at: number };

export interface RoomRecord {
  v: 1;
  code: string;
  createdAt: number;
  lastActivityAt: number;
  hostSession: string | null;
  config: RoomConfig;
  phase: RoomPhase;
  members: Record<string, Member>;
  selection: SelectionRecord | null;
  match: MatchState | null;
  matchNo: number;
  timing: Timing | null;
  seq: number;
  processed: Record<string, { id: string; ok: boolean; reason?: string; stateVersion?: number }[]>;
  /** Semente secreta + entradas da partida (replay/auditoria). A semente só é revelada após o fim. */
  journal: { seed: number[]; inputs: JournalInput[]; firstSeat: number | null; picks: Record<number, string[]> } | null;
  lastResult: MatchResult | null;
  closed: boolean;
}

export interface AuthorityEnv {
  now(): number;
  /** Palavras aleatórias de 32 bits de fonte segura (crypto). */
  randomWords(n: number): number[];
}

export interface Outgoing {
  to: string;
  msg: ServerMessage;
}

export interface Effects {
  out: Outgoing[];
  persist: boolean;
  close: string[];
  destroy: boolean;
}

/** Modo Treino [D do proprietário, 2026-12]: IA do servidor ocupa um assento do duelo. Nunca entra no matchmaking. */
export const BOT_SESSION = 'bot:treino';
export const BOT_PUBLIC_ID = 'ia-treino';
export const BOT_NAME = 'IA (treino)';
/** Pausa da IA após a janela abrir, para a jogada dela ser legível na tela. */
export const BOT_DELAY_MS = 1100;

const fx = (): Effects => ({ out: [], persist: false, close: [], destroy: false });

export function createRoomRecord(code: string, now: number, config: RoomConfig): RoomRecord {
  return {
    v: 1,
    code,
    createdAt: now,
    lastActivityAt: now,
    hostSession: null,
    config,
    phase: 'lobby',
    members: {},
    selection: null,
    match: null,
    matchNo: 0,
    timing: null,
    seq: 0,
    processed: {},
    journal: null,
    lastResult: null,
    closed: false,
  };
}

export function toEngineConfig(rc: RoomConfig): MatchConfig {
  return {
    ...DEFAULT_CONFIG,
    mode: rc.mode,
    bonusRule: rc.bonusRule,
    timeoutPolicy: rc.timeoutPolicy,
    arena: rc.arena ?? 'scenario',
    actionWindowMs: rc.windowSeconds === null ? null : rc.windowSeconds * 1000,
  };
}

const hexSeed = (w: number[]) => w.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');

/**
 * Autoridade única da sala. Sem E/S: recebe relógio/aleatoriedade por injeção e devolve efeitos
 * (mensagens, persistência). O Durable Object aplica os efeitos; testes usam relógio virtual.
 */
export class RoomAuthority {
  private buckets = new Map<string, { tokens: number; at: number }>();

  constructor(
    public rec: RoomRecord,
    private readonly env: AuthorityEnv,
  ) {}

  // -------------------------------------------------------------------------
  // Conexões
  // -------------------------------------------------------------------------

  connect(sessionId: string, publicId: string): Effects {
    const e = fx();
    const now = this.env.now();
    const rec = this.rec;
    if (rec.closed) {
      e.out.push({ to: sessionId, msg: { t: 'error', code: 'ROOM_CLOSED', message: 'Sala encerrada.' } });
      e.close.push(sessionId);
      return e;
    }
    if (rec.phase === 'lobby') this.syncBot();
    let m = rec.members[sessionId];
    if (!m) {
      const seatsTotal = MODES[rec.config.mode].players;
      const spectators = Object.values(rec.members).filter((x) => x.seat === null).length;
      let seat: number | null = null;
      if (rec.phase === 'lobby') {
        for (let i = 0; i < seatsTotal; i++) if (!this.memberAtSeat(i)) {
          seat = i;
          break;
        }
      }
      if (seat === null && spectators >= MAX_SPECTATORS) {
        e.out.push({ to: sessionId, msg: { t: 'error', code: 'ROOM_FULL', message: 'Sala cheia.' } });
        e.close.push(sessionId);
        return e;
      }
      m = { publicId, name: `Jogador ${Object.keys(rec.members).length + 1}`, seat, ready: false, connections: 0, joinedAt: now, disconnectedAt: null };
      rec.members[sessionId] = m;
      if (!rec.hostSession) rec.hostSession = sessionId;
    }
    // O Durable Object mantém um único socket por sessão (o anterior é substituído).
    m.connections = 1;
    m.disconnectedAt = null;
    rec.lastActivityAt = now;
    e.persist = true;
    e.out.push({ to: sessionId, msg: { t: 'welcome', v: PROTOCOL_VERSION, you: this.you(sessionId), serverNow: now } });
    this.broadcastRoom(e);
    return e;
  }

  disconnect(sessionId: string): Effects {
    const e = fx();
    const m = this.rec.members[sessionId];
    if (!m) return e;
    if (m.connections === 0) return e;
    m.connections = 0;
    m.disconnectedAt = this.env.now();
    e.persist = true;
    this.broadcastRoom(e);
    return e;
  }

  /**
   * Após reinício do objeto (deploy/evicção), sockets podem ter sido encerrados sem evento de fechamento.
   * O DO informa quais sessões ainda têm socket ativo e a autoridade reconcilia.
   */
  syncConnections(connected: ReadonlySet<string>): Effects {
    const e = fx();
    const now = this.env.now();
    for (const [sid, m] of Object.entries(this.rec.members)) {
      if (sid === BOT_SESSION) continue;
      const has = connected.has(sid);
      if (has && m.connections === 0) {
        m.connections = 1;
        m.disconnectedAt = null;
        e.persist = true;
      } else if (!has && m.connections > 0) {
        m.connections = 0;
        m.disconnectedAt = now;
        e.persist = true;
      }
    }
    return e;
  }

  // -------------------------------------------------------------------------
  // Mensagens
  // -------------------------------------------------------------------------

  message(sessionId: string, raw: string): Effects {
    const e = this.dispatch(sessionId, raw);
    if (this.rec.members[BOT_SESSION]) this.processDue(e);
    return e;
  }

  private dispatch(sessionId: string, raw: string): Effects {
    const e = fx();
    const m = this.rec.members[sessionId];
    if (!m) {
      e.close.push(sessionId);
      return e;
    }
    if (!this.takeToken(sessionId)) {
      e.out.push({ to: sessionId, msg: { t: 'rejected', actionId: null, reason: 'RATE_LIMITED' } });
      return e;
    }
    const parsed = parseClientMessage(raw);
    if (!parsed.ok) {
      e.out.push({ to: sessionId, msg: { t: 'error', code: 'BAD_MESSAGE', message: parsed.error } });
      return e;
    }
    const msg = parsed.msg;
    this.rec.lastActivityAt = this.env.now();
    switch (msg.t) {
      case 'ping':
        e.out.push({ to: sessionId, msg: { t: 'pong', id: msg.id, clientTime: msg.clientTime, serverNow: this.env.now() } });
        return e;
      case 'hello':
        if (msg.v !== PROTOCOL_VERSION) {
          e.out.push({ to: sessionId, msg: { t: 'error', code: 'PROTOCOL_MISMATCH', message: 'Versão do cliente desatualizada; recarregue a página.' } });
          e.close.push(sessionId);
          return e;
        }
        this.processDue(e);
        e.out.push({ to: sessionId, msg: this.roomMessage(sessionId) });
        return e;
      case 'resync':
        this.processDue(e);
        e.out.push({ to: sessionId, msg: this.roomMessage(sessionId) });
        return e;
      case 'set_name':
        m.name = sanitizeName(msg.name);
        e.persist = true;
        this.broadcastRoom(e);
        return e;
      case 'set_config':
        return this.onSetConfig(sessionId, msg.config, e);
      case 'take_seat':
        return this.onTakeSeat(sessionId, msg.seat, e);
      case 'ready':
        if (this.rec.phase !== 'lobby' || m.seat === null) return this.reject(e, sessionId, null, 'WRONG_PHASE');
        m.ready = msg.ready;
        e.persist = true;
        this.broadcastRoom(e);
        return e;
      case 'start':
        return this.onStart(sessionId, e);
      case 'pick':
        return this.onPick(sessionId, msg, e);
      case 'draft_pick':
        return this.onDraftPick(sessionId, msg.formId, e);
      case 'intent':
        return this.onIntent(sessionId, msg, e);
      case 'rematch':
        return this.onRematch(sessionId, e);
      case 'leave':
        return this.onLeave(sessionId, e);
    }
  }

  private reject(e: Effects, to: string, actionId: string | null, reason: string): Effects {
    e.out.push({ to, msg: { t: 'rejected', actionId, reason } });
    return e;
  }

  private takeToken(sessionId: string): boolean {
    const now = this.env.now();
    const b = this.buckets.get(sessionId) ?? { tokens: POLICY.rateCapacity, at: now };
    b.tokens = Math.min(POLICY.rateCapacity, b.tokens + ((now - b.at) / 1000) * POLICY.ratePerSecond);
    b.at = now;
    if (b.tokens < 1) {
      this.buckets.set(sessionId, b);
      return false;
    }
    b.tokens -= 1;
    this.buckets.set(sessionId, b);
    return true;
  }

  // -------------------------------------------------------------------------
  // Lobby
  // -------------------------------------------------------------------------

  private memberAtSeat(seat: number): [string, Member] | undefined {
    return Object.entries(this.rec.members).find(([, m]) => m.seat === seat);
  }

  private onSetConfig(sessionId: string, config: RoomConfig, e: Effects): Effects {
    const rec = this.rec;
    if (rec.phase !== 'lobby') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (rec.hostSession !== sessionId) return this.reject(e, sessionId, null, 'NOT_HOST');
    const cfg: RoomConfig = { ...config, allowDuplicates: config.mode === 'duel' ? false : config.allowDuplicates };
    const players = MODES[cfg.mode].players;
    for (const m of Object.values(rec.members)) {
      if (m.seat !== null && m.seat >= players) m.seat = null;
      m.ready = false; // mudança crítica exige nova confirmação
    }
    const spectators = Object.values(rec.members).filter((x) => x.seat === null).length;
    if (spectators > MAX_SPECTATORS) return this.reject(e, sessionId, null, 'INVALID_CONFIG');
    rec.config = cfg;
    this.syncBot();
    e.persist = true;
    this.broadcastRoom(e);
    return e;
  }

  // -------------------------------------------------------------------------
  // Modo Treino (IA do servidor; mesmas regras, mesma visão pública de um humano)
  // -------------------------------------------------------------------------

  private botEnabled(): boolean {
    return !!this.rec.config.practice && this.rec.config.mode === 'duel';
  }

  /** Garante a IA num assento do duelo quando o Treino está ligado (ou a remove quando desligado). */
  private syncBot(): void {
    const rec = this.rec;
    const bot = rec.members[BOT_SESSION];
    if (!this.botEnabled()) {
      if (bot) delete rec.members[BOT_SESSION];
      return;
    }
    if (bot) {
      bot.ready = true;
      return;
    }
    let seat = [1, 0].find((s) => !this.memberAtSeat(s));
    if (seat === undefined) {
      const occ = this.memberAtSeat(1)!;
      occ[1].seat = null;
      occ[1].ready = false;
      seat = 1;
    }
    rec.members[BOT_SESSION] = { publicId: BOT_PUBLIC_ID, name: BOT_NAME, seat, ready: true, connections: 1, joinedAt: rec.createdAt, disconnectedAt: null };
  }

  private botSeat(): number | null {
    return this.rec.members[BOT_SESSION]?.seat ?? null;
  }

  /** Momento em que a IA deve jogar (janela própria aberta + pausa), ou null. */
  private botDueAt(): number | null {
    const rec = this.rec;
    const seat = this.botSeat();
    if (seat === null || rec.phase !== 'battle' || !rec.match || !rec.timing || rec.match.phase === 'finished') return null;
    if (rec.match.window.seat !== seat || rec.timing.seat !== seat) return null;
    return rec.timing.openedAt + BOT_DELAY_MS;
  }

  private botTeam(seat: number): string[] | null {
    const lost = this.rec.selection?.conflicts[seat] ?? [];
    const ids = this.secureRng().shuffle(CATALOG.baseFormIds.filter((id) => !lost.includes(id)));
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (validateTeam(CATALOG, seat, [ids[i]!, ids[j]!]).length === 0) return [ids[i]!, ids[j]!];
    return null;
  }

  /** Executa a próxima decisão pendente da IA, se houver. Retorna true se mudou o estado. */
  private runBot(e: Effects): boolean {
    const rec = this.rec;
    const seat = this.botSeat();
    if (seat === null) return false;
    if (rec.phase === 'selection' && rec.selection) {
      const sel = rec.selection;
      if (sel.pickMode === 'free' && !sel.confirmed[seat]) {
        const team = this.botTeam(seat);
        if (!team) return false;
        sel.picks[seat] = team;
        sel.confirmed[seat] = true;
        e.persist = true;
        this.tryFinishFreePick(e);
        if (rec.phase === 'selection') this.broadcastRoom(e);
        return true;
      }
      if (sel.pickMode === 'draft' && sel.draftOrder[sel.draftIndex] === seat) {
        const current = new Map<number, string[]>(Object.entries(sel.picks).map(([k, v]) => [Number(k), v]));
        const id = this.randomValidPick(seat, current);
        if (!id || !this.applyDraftPick(seat, id)) return false;
        e.persist = true;
        this.afterDraftPick(e);
        return true;
      }
      return false;
    }
    const due = this.botDueAt();
    const now = this.env.now();
    if (due === null || now < due || now >= rec.timing!.deadlineAt) return false;
    const match = rec.match!;
    const decision = practiceStrategy(rec.config.practiceLevel ?? 'normal').decide({
      view: publicView(match),
      seat,
      legal: legalSummary(match, seat, CATALOG),
      rng: this.secureRng(),
      catalog: CATALOG,
      targetedThisTurn: true,
    });
    if (decision.kind === 'wait') return false;
    const root = `${seat}:ia-${match.stateVersion}`;
    const r = resolveAction(match, seat, decision, CATALOG, root);
    if (!r.ok) return false;
    rec.journal?.inputs.push({ k: 'a', seat, intent: decision, root, at: now });
    this.applyResult(r, null, e);
    return true;
  }

  private onTakeSeat(sessionId: string, seat: number | null, e: Effects): Effects {
    const rec = this.rec;
    const m = rec.members[sessionId]!;
    if (rec.phase !== 'lobby') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (seat === null) {
      const spectators = Object.values(rec.members).filter((x) => x.seat === null).length;
      if (m.seat !== null && spectators >= MAX_SPECTATORS) return this.reject(e, sessionId, null, 'ROOM_FULL');
      m.seat = null;
      m.ready = false;
    } else {
      if (seat >= MODES[rec.config.mode].players) return this.reject(e, sessionId, null, 'ROOM_FULL');
      const occ = this.memberAtSeat(seat);
      if (occ && occ[0] !== sessionId) return this.reject(e, sessionId, null, 'SEAT_TAKEN');
      m.seat = seat;
      m.ready = false;
    }
    e.persist = true;
    this.broadcastRoom(e);
    return e;
  }

  private onStart(sessionId: string, e: Effects): Effects {
    const rec = this.rec;
    if (rec.phase !== 'lobby') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (rec.hostSession !== sessionId) return this.reject(e, sessionId, null, 'NOT_HOST');
    const players = MODES[rec.config.mode].players;
    for (let i = 0; i < players; i++) {
      const occ = this.memberAtSeat(i);
      if (!occ || !occ[1].ready || occ[1].connections === 0) return this.reject(e, sessionId, null, 'NOT_READY');
    }
    this.startSelection(e);
    return e;
  }

  private secureRng(): Rng {
    return new Rng(rngFromSeed(this.env.randomWords(4)));
  }

  private startSelection(e: Effects): void {
    const rec = this.rec;
    const now = this.env.now();
    const players = MODES[rec.config.mode].players;
    const seats = Array.from({ length: players }, (_, i) => i);
    const priority = this.secureRng().shuffle(seats.slice());
    rec.selection = {
      pickMode: rec.config.pickMode,
      priority,
      picks: {},
      confirmed: {},
      draftOrder: rec.config.pickMode === 'draft' ? draftOrder(priority) : [],
      draftIndex: 0,
      deadlineAt: now + (rec.config.pickMode === 'draft' ? POLICY.draftPickMs : POLICY.freePickMs),
      conflicts: {},
    };
    rec.phase = 'selection';
    e.persist = true;
    this.broadcastRoom(e);
  }

  private selectionOpts() {
    return { mode: this.rec.config.mode, pickMode: this.rec.config.pickMode, allowDuplicates: this.rec.config.allowDuplicates };
  }

  private onPick(sessionId: string, msg: Extract<ClientMessage, { t: 'pick' }>, e: Effects): Effects {
    const rec = this.rec;
    const m = rec.members[sessionId]!;
    const sel = rec.selection;
    if (rec.phase !== 'selection' || !sel || sel.pickMode !== 'free') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (m.seat === null) return this.reject(e, sessionId, null, 'NOT_A_PLAYER');
    const formIds = [...new Set(msg.formIds)];
    if (formIds.some((id) => !CATALOG.forms[id] || CATALOG.forms[id]!.stage !== 1)) return this.reject(e, sessionId, null, 'INVALID_PICK');
    if (msg.confirm && validateTeam(CATALOG, m.seat, formIds).length > 0) return this.reject(e, sessionId, null, 'INVALID_PICK');
    // Espécies já perdidas por prioridade nesta seleção continuam indisponíveis para este jogador.
    if (msg.confirm && formIds.some((id) => (sel.conflicts[m.seat!] ?? []).includes(id))) return this.reject(e, sessionId, null, 'INVALID_PICK');
    sel.picks[m.seat] = formIds;
    sel.confirmed[m.seat] = msg.confirm;
    e.persist = true;
    this.tryFinishFreePick(e);
    if (rec.phase === 'selection') this.broadcastRoom(e);
    return e;
  }

  private tryFinishFreePick(e: Effects): void {
    const rec = this.rec;
    const sel = rec.selection!;
    const players = MODES[rec.config.mode].players;
    for (let i = 0; i < players; i++) if (!sel.confirmed[i]) return;
    const picks = new Map<number, string[]>();
    for (let i = 0; i < players; i++) picks.set(i, sel.picks[i]!);
    const conflicts = resolvePickConflicts(CATALOG, this.selectionOpts(), picks, sel.priority);
    if (conflicts.size > 0) {
      for (const [seat, bad] of conflicts) {
        sel.confirmed[seat] = false;
        sel.conflicts[seat] = [...new Set([...(sel.conflicts[seat] ?? []), ...bad])];
      }
      return;
    }
    const problems = validateSelections(CATALOG, this.selectionOpts(), picks);
    if (problems.length > 0) {
      for (const p of problems) if (p.seat !== null) sel.confirmed[p.seat] = false;
      return;
    }
    this.startBattle(e, picks, null);
  }

  private onDraftPick(sessionId: string, formId: string, e: Effects): Effects {
    const rec = this.rec;
    const m = rec.members[sessionId]!;
    const sel = rec.selection;
    if (rec.phase !== 'selection' || !sel || sel.pickMode !== 'draft') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (m.seat === null || sel.draftOrder[sel.draftIndex] !== m.seat) return this.reject(e, sessionId, null, 'NOT_YOUR_TURN');
    if (!this.applyDraftPick(m.seat, formId)) return this.reject(e, sessionId, null, 'INVALID_PICK');
    e.persist = true;
    this.afterDraftPick(e);
    return e;
  }

  private applyDraftPick(seat: number, formId: string): boolean {
    const sel = this.rec.selection!;
    const current = new Map<number, string[]>(Object.entries(sel.picks).map(([k, v]) => [Number(k), v]));
    if (checkDraftPick(CATALOG, this.selectionOpts(), seat, formId, current)) return false;
    sel.picks[seat] = [...(sel.picks[seat] ?? []), formId];
    sel.draftIndex += 1;
    sel.deadlineAt = this.env.now() + POLICY.draftPickMs;
    return true;
  }

  private afterDraftPick(e: Effects): void {
    const sel = this.rec.selection!;
    if (sel.draftIndex >= sel.draftOrder.length) {
      const picks = new Map<number, string[]>(Object.entries(sel.picks).map(([k, v]) => [Number(k), v]));
      // [REF] No duelo, o segundo participante da seleção inicia a batalha.
      const first = this.rec.config.mode === 'duel' ? sel.draftOrder[1]! : null;
      this.startBattle(e, picks, first);
    } else this.broadcastRoom(e);
  }

  /** Escolha aleatória válida (fonte segura) usada somente em timeout de seleção [D]. */
  private randomValidPick(seat: number, current: Map<number, string[]>): string | null {
    const rng = this.secureRng();
    const lost = this.rec.selection?.conflicts[seat] ?? [];
    const ids = rng.shuffle(CATALOG.baseFormIds.filter((id) => !lost.includes(id)));
    for (const id of ids) if (!checkDraftPick(CATALOG, this.selectionOpts(), seat, id, current)) return id;
    return null;
  }

  private selectionTimeout(e: Effects): void {
    const rec = this.rec;
    const sel = rec.selection!;
    if (sel.pickMode === 'draft') {
      const seat = sel.draftOrder[sel.draftIndex]!;
      const current = new Map<number, string[]>(Object.entries(sel.picks).map(([k, v]) => [Number(k), v]));
      const id = this.randomValidPick(seat, current);
      if (id) this.applyDraftPick(seat, id);
      this.afterDraftPick(e);
      return;
    }
    // Mantém equipes confirmadas; completa as demais por ordem de prioridade, sem conflitar com quem já está definido.
    for (let guard = 0; guard < 4 && rec.phase === 'selection'; guard++) {
      const settled = new Map<number, string[]>();
      for (const seat of sel.priority) if (sel.confirmed[seat] && sel.picks[seat]) settled.set(seat, sel.picks[seat]!);
      for (const seat of sel.priority) {
        if (sel.confirmed[seat]) continue;
        const mine = (sel.picks[seat] ?? []).filter((id) => !(sel.conflicts[seat] ?? []).includes(id));
        const keep: string[] = [];
        const probe = () => new Map(settled).set(seat, keep);
        for (const id of mine) if (!checkDraftPick(CATALOG, this.selectionOpts(), seat, id, probe())) keep.push(id);
        while (keep.length < 2) {
          const id = this.randomValidPick(seat, probe());
          if (!id) break;
          keep.push(id);
        }
        sel.picks[seat] = keep;
        sel.confirmed[seat] = keep.length === 2;
        settled.set(seat, keep);
      }
      this.tryFinishFreePick(e);
    }
    if (rec.phase === 'selection') {
      sel.deadlineAt = this.env.now() + POLICY.freePickMs;
      this.broadcastRoom(e);
    }
  }

  private startBattle(e: Effects, picks: Map<number, string[]>, firstSeat: number | null): void {
    const rec = this.rec;
    const now = this.env.now();
    const players = MODES[rec.config.mode].players;
    if (picks.size !== players || players > MAX_PLAYERS) throw new Error('quantidade de jogadores inválida');
    const seed = this.env.randomWords(4);
    rec.matchNo += 1;
    const matchId = `${rec.code}-${rec.matchNo}`;
    const { state } = createMatch(
      {
        matchId,
        config: toEngineConfig(rec.config),
        seats: [...picks.entries()].sort((a, b) => a[0] - b[0]).map(([seat, formIds]) => ({ seat, formIds })),
        ...(firstSeat !== null ? { firstSeat } : {}),
      },
      CATALOG,
      seed,
    );
    rec.match = state;
    rec.journal = { seed, inputs: [], firstSeat, picks: Object.fromEntries(picks) };
    rec.phase = 'battle';
    rec.selection = null;
    rec.lastResult = null;
    rec.timing = null;
    this.openTiming([], now + POLICY.battleIntroMs);
    e.persist = true;
    this.broadcastRoom(e);
  }

  // -------------------------------------------------------------------------
  // Batalha
  // -------------------------------------------------------------------------

  private openTiming(events: GameEvent[], openAt?: number): void {
    const rec = this.rec;
    const m = rec.match;
    if (!m || m.phase === 'finished') {
      rec.timing = null;
      return;
    }
    if (rec.timing && rec.timing.windowId === m.window.id) return;
    const now = this.env.now();
    const openedAt = openAt ?? now + presentationBudgetMs(events);
    const unlimited = rec.config.windowSeconds === null;
    const durationMs = unlimited ? POLICY.unlimitedInactivityMs : rec.config.windowSeconds! * 1000;
    rec.timing = { windowId: m.window.id, seat: m.window.seat, openedAt, deadlineAt: openedAt + durationMs, durationMs, unlimited };
  }

  private remember(sessionId: string, entry: { id: string; ok: boolean; reason?: string; stateVersion?: number }): void {
    const list = (this.rec.processed[sessionId] ??= []);
    list.push(entry);
    if (list.length > POLICY.processedPerSession) list.splice(0, list.length - POLICY.processedPerSession);
  }

  private onIntent(sessionId: string, msg: Extract<ClientMessage, { t: 'intent' }>, e: Effects): Effects {
    const rec = this.rec;
    const m = rec.members[sessionId]!;
    // Idempotência: repetir actionId não reprocessa nem consome recursos.
    const prev = rec.processed[sessionId]?.find((x) => x.id === msg.actionId);
    if (prev) {
      e.out.push({
        to: sessionId,
        msg: prev.ok ? { t: 'ack', actionId: prev.id, stateVersion: prev.stateVersion! } : { t: 'rejected', actionId: prev.id, reason: prev.reason! },
      });
      return e;
    }
    const fail = (reason: string, resync = false) => {
      this.remember(sessionId, { id: msg.actionId, ok: false, reason });
      e.persist = true;
      this.reject(e, sessionId, msg.actionId, reason);
      if (resync) e.out.push({ to: sessionId, msg: this.roomMessage(sessionId) });
      return e;
    };
    if (rec.phase !== 'battle' || !rec.match) return fail('WRONG_PHASE');
    if (m.seat === null) return fail('NOT_A_PLAYER');
    if (msg.matchId !== rec.match.matchId) return fail('STALE_STATE', true);
    const intent = msg.intent as Intent;
    const windowBound = intent.kind === 'swap' || intent.kind === 'evolve' || intent.kind === 'boost';
    if (windowBound) {
      // Prazos vencidos são processados antes (ordem determinística: timeout < ação tardia).
      this.processDue(e);
      const match = rec.match!;
      const timing = rec.timing;
      const now = this.env.now();
      if (match.phase === 'finished') return fail('MATCH_FINISHED');
      if (msg.windowId !== match.window.id || msg.turnId !== match.turn.turnId) return fail('STALE_WINDOW', true);
      if (msg.expectedStateVersion !== match.stateVersion) return fail('STALE_STATE', true);
      if (!timing) return fail('WRONG_PHASE');
      if (now < timing.openedAt) return fail('WINDOW_NOT_OPEN');
      if (now >= timing.deadlineAt) return fail('DEADLINE_PASSED');
    }
    const root = `${m.seat}:${msg.actionId}`;
    const r = resolveAction(rec.match, m.seat, intent, CATALOG, root);
    if (!r.ok) return fail(r.reason ?? 'INVALID');
    rec.journal?.inputs.push({ k: 'a', seat: m.seat, intent, root, at: this.env.now() });
    this.applyResult(r, msg.actionId, e);
    this.remember(sessionId, { id: msg.actionId, ok: true, stateVersion: r.state.stateVersion });
    e.out.push({ to: sessionId, msg: { t: 'ack', actionId: msg.actionId, stateVersion: r.state.stateVersion } });
    return e;
  }

  private applyResult(r: ResolveResult, actionId: string | null, e: Effects): void {
    const rec = this.rec;
    rec.match = r.state;
    this.openTiming(r.events);
    if (r.state.phase === 'finished') {
      rec.phase = 'finished';
      rec.lastResult = r.state.result;
      rec.timing = null;
    }
    e.persist = true;
    rec.seq += 1;
    const pub = publicView(r.state);
    for (const sid of this.connectedSessions()) {
      e.out.push({ to: sid, msg: { t: 'events', seq: rec.seq, actionId, events: r.events, match: pub, timing: rec.timing, serverNow: this.env.now() } });
    }
    if (rec.phase === 'finished') this.broadcastRoom(e);
  }

  private system(input: SystemInput, e: Effects): boolean {
    const rec = this.rec;
    if (!rec.match) return false;
    const root = `sys:${input.kind}:${input.kind === 'timeout' ? input.windowId : input.seat}:${rec.match.stateVersion}`;
    const r = resolveSystem(rec.match, input, CATALOG, root);
    if (!r.ok) return false;
    rec.journal?.inputs.push({ k: 's', input, root, at: this.env.now() });
    this.applyResult(r, null, e);
    return true;
  }

  private onRematch(sessionId: string, e: Effects): Effects {
    const rec = this.rec;
    if (rec.phase !== 'finished') return this.reject(e, sessionId, null, 'WRONG_PHASE');
    if (rec.hostSession !== sessionId) return this.reject(e, sessionId, null, 'NOT_HOST');
    rec.phase = 'lobby';
    rec.match = null;
    rec.timing = null;
    rec.selection = null;
    rec.journal = null;
    for (const m of Object.values(rec.members)) m.ready = false;
    this.syncBot();
    e.persist = true;
    this.broadcastRoom(e);
    return e;
  }

  private onLeave(sessionId: string, e: Effects): Effects {
    const rec = this.rec;
    const m = rec.members[sessionId]!;
    if (rec.phase === 'battle' && m.seat !== null && rec.match && !rec.match.players[m.seat]!.eliminated) {
      const r = resolveAction(rec.match, m.seat, { kind: 'forfeit' }, CATALOG, `${m.seat}:leave`);
      if (r.ok) {
        rec.journal?.inputs.push({ k: 'a', seat: m.seat, intent: { kind: 'forfeit' }, root: `${m.seat}:leave`, at: this.env.now() });
        this.applyResult(r, null, e);
      }
    }
    if (rec.phase === 'selection' && m.seat !== null) {
      rec.phase = 'lobby';
      rec.selection = null;
    }
    delete rec.members[sessionId];
    if (rec.hostSession === sessionId) this.transferHost();
    e.close.push(sessionId);
    e.persist = true;
    this.broadcastRoom(e);
    return e;
  }

  private hasOtherConnected(sessionId: string): boolean {
    return Object.entries(this.rec.members).some(([sid, m]) => sid !== sessionId && sid !== BOT_SESSION && m.connections > 0);
  }

  private transferHost(): void {
    const rec = this.rec;
    const candidates = Object.entries(rec.members).filter(([sid]) => sid !== BOT_SESSION).sort((a, b) => {
      const ca = a[1].connections > 0 ? 0 : 1;
      const cb = b[1].connections > 0 ? 0 : 1;
      return ca - cb || a[1].joinedAt - b[1].joinedAt || (a[0] < b[0] ? -1 : 1);
    });
    rec.hostSession = candidates[0]?.[0] ?? null;
  }

  // -------------------------------------------------------------------------
  // Prazos (alarmes) — idempotentes, sem depender de timers em memória
  // -------------------------------------------------------------------------

  alarm(): Effects {
    const e = fx();
    this.processDue(e);
    return e;
  }

  /** Processa todo prazo vencido. Repetível: prazos já tratados não se repetem. */
  processDue(e: Effects): void {
    const rec = this.rec;
    for (let guard = 0; guard < 64; guard++) {
      const now = this.env.now();
      let acted = false;
      if (rec.phase === 'battle' && rec.match && rec.timing && now >= rec.timing.deadlineAt) {
        acted = this.system({ kind: 'timeout', windowId: rec.timing.windowId }, e) || acted;
        if (!acted) rec.timing = null;
      }
      if (rec.phase === 'battle' && rec.match) {
        for (const m of Object.values(rec.members)) {
          if (m.seat === null || m.disconnectedAt === null) continue;
          if (now - m.disconnectedAt < POLICY.disconnectGraceMs) continue;
          const p = rec.match?.players[m.seat];
          if (p && !p.eliminated && rec.phase === 'battle') acted = this.system({ kind: 'abandon', seat: m.seat }, e) || acted;
        }
      }
      if (rec.phase === 'selection' && rec.selection) {
        for (const m of Object.values(rec.members)) {
          if (m.seat !== null && m.disconnectedAt !== null && now - m.disconnectedAt >= POLICY.disconnectGraceMs) {
            rec.phase = 'lobby';
            rec.selection = null;
            m.seat = null;
            for (const x of Object.values(rec.members)) x.ready = false;
            e.persist = true;
            this.broadcastRoom(e);
            acted = true;
            break;
          }
        }
        if (rec.phase === 'selection' && rec.selection && now >= rec.selection.deadlineAt) {
          this.selectionTimeout(e);
          e.persist = true;
          acted = true;
        }
      }
      // No lobby, ausentes além da tolerância liberam o assento. No resultado, mantêm-se (nomes no placar).
      if (rec.phase === 'lobby') {
        for (const [sid, m] of Object.entries(rec.members)) {
          if (m.disconnectedAt !== null && now - m.disconnectedAt >= POLICY.disconnectGraceMs) {
            delete rec.members[sid];
            if (rec.hostSession === sid) this.transferHost();
            e.persist = true;
            acted = true;
          }
        }
        if (acted) this.broadcastRoom(e);
      }
      if (rec.phase !== 'battle' && rec.hostSession && this.hasOtherConnected(rec.hostSession)) {
        const h = rec.members[rec.hostSession];
        if (!h || (h.disconnectedAt !== null && now - h.disconnectedAt >= POLICY.hostTransferMs)) {
          const before = rec.hostSession;
          this.transferHost();
          if (rec.hostSession !== before) {
            e.persist = true;
            this.broadcastRoom(e);
            acted = true;
          }
        }
      }
      if (this.runBot(e)) acted = true;
      const anyConnected = Object.entries(rec.members).some(([sid, m]) => sid !== BOT_SESSION && m.connections > 0);
      if (!anyConnected && rec.phase !== 'battle' && now - rec.lastActivityAt >= POLICY.idleCleanupMs) {
        rec.closed = true;
        e.destroy = true;
        return;
      }
      if (!acted) return;
    }
  }

  nextAlarmAt(): number | null {
    const rec = this.rec;
    if (rec.closed) return null;
    const times: number[] = [];
    if (rec.phase === 'battle' && rec.timing) times.push(rec.timing.deadlineAt);
    const botAt = this.botDueAt();
    if (botAt !== null) times.push(botAt);
    if (rec.phase === 'selection' && rec.selection) times.push(rec.selection.deadlineAt);
    for (const m of Object.values(rec.members)) {
      if (m.disconnectedAt === null) continue;
      if (rec.phase === 'lobby') times.push(m.disconnectedAt + POLICY.disconnectGraceMs);
      else if (rec.phase === 'selection' && m.seat !== null) times.push(m.disconnectedAt + POLICY.disconnectGraceMs);
      else if (rec.phase === 'battle' && m.seat !== null && rec.match && !rec.match.players[m.seat]?.eliminated) {
        times.push(m.disconnectedAt + POLICY.disconnectGraceMs);
      }
    }
    if (rec.phase !== 'battle' && rec.hostSession && this.hasOtherConnected(rec.hostSession)) {
      const h = rec.members[rec.hostSession];
      if (h && h.disconnectedAt !== null) times.push(h.disconnectedAt + POLICY.hostTransferMs);
    }
    const anyConnected = Object.entries(rec.members).some(([sid, m]) => sid !== BOT_SESSION && m.connections > 0);
    if (!anyConnected && rec.phase !== 'battle') times.push(rec.lastActivityAt + POLICY.idleCleanupMs);
    return times.length ? Math.min(...times) : null;
  }

  // -------------------------------------------------------------------------
  // Visões
  // -------------------------------------------------------------------------

  private connectedSessions(): string[] {
    return Object.entries(this.rec.members)
      .filter(([sid, m]) => sid !== BOT_SESSION && m.connections > 0)
      .map(([sid]) => sid);
  }

  you(sessionId: string): YouView {
    const m = this.rec.members[sessionId];
    return {
      publicId: m?.publicId ?? '',
      name: m?.name ?? '',
      seat: m?.seat ?? null,
      isHost: this.rec.hostSession === sessionId,
      role: m && m.seat !== null ? 'player' : 'spectator',
    };
  }

  roomView(sessionId: string): RoomView {
    const rec = this.rec;
    const info = MODES[rec.config.mode];
    const me = rec.members[sessionId];
    let selection: SelectionView | null = null;
    if (rec.selection) {
      const sel = rec.selection;
      selection = {
        pickMode: sel.pickMode,
        deadlineAt: sel.deadlineAt,
        draftOrder: sel.draftOrder,
        draftIndex: sel.draftIndex,
        yourConflicts: me?.seat !== null && me?.seat !== undefined ? (sel.conflicts[me.seat] ?? []) : [],
        seats: Array.from({ length: info.players }, (_, seat) => ({
          seat,
          confirmed: !!sel.confirmed[seat],
          // Escolha Livre é secreta: só o próprio vê as suas; no Draft as escolhas são públicas.
          formIds: sel.pickMode === 'draft' || me?.seat === seat ? (sel.picks[seat] ?? []) : null,
        })),
      };
    }
    const disconnectedSince: Record<number, number> = {};
    for (const m of Object.values(rec.members)) if (m.seat !== null && m.disconnectedAt !== null) disconnectedSince[m.seat] = m.disconnectedAt;
    const host = rec.hostSession ? rec.members[rec.hostSession] : undefined;
    return {
      code: rec.code,
      phase: rec.phase,
      hostPublicId: host?.publicId ?? null,
      config: rec.config,
      seats: Array.from({ length: info.players }, (_, seat) => {
        const occ = this.memberAtSeat(seat)?.[1];
        return {
          seat,
          team: info.teams[seat]!,
          occupant: occ ? { publicId: occ.publicId, name: occ.name, connected: occ.connections > 0, ready: occ.ready, ...(occ.publicId === BOT_PUBLIC_ID ? { bot: true } : {}) } : null,
        };
      }),
      spectators: Object.values(rec.members).filter((m) => m.seat === null).length,
      selection,
      matchNo: rec.matchNo,
      result: rec.lastResult,
      revealedSeed: rec.phase === 'finished' && rec.journal ? hexSeed(rec.journal.seed) : null,
      disconnectGraceMs: POLICY.disconnectGraceMs,
      disconnectedSince,
    };
  }

  roomMessage(sessionId: string): ServerMessage {
    const rec = this.rec;
    return {
      t: 'room',
      seq: rec.seq,
      room: this.roomView(sessionId),
      you: this.you(sessionId),
      match: rec.match ? publicView(rec.match) : null,
      timing: rec.timing,
      serverNow: this.env.now(),
    };
  }

  private broadcastRoom(e: Effects): void {
    this.rec.seq += 1;
    for (const sid of this.connectedSessions()) e.out.push({ to: sid, msg: this.roomMessage(sid) });
  }
}
