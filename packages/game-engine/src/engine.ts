import {
  applyGravity,
  boardView,
  checkSwap,
  findMatches,
  generateBoard,
  hasValidMove,
  refill,
  shuffleBoard,
  swapCells,
  type MatchGroup,
} from './board.ts';
import { MODES, isTeamMode, pressurePctForRound } from './config.ts';
import { Rng, rngFromSeed } from './rng.ts';
import { pickScene, sceneRules, type SceneRules } from './scene.ts';
import type {
  AbilityRuntime,
  Catalog,
  Category,
  Coord,
  DamageEffect,
  DamageKind,
  Effect,
  Element,
  FormDef,
  GameEvent,
  Intent,
  MatchConfig,
  MatchResult,
  MatchState,
  MonsterState,
  PlayerState,
  RejectReason,
  ResolveResult,
  StatusInstance,
  StatusKind,
  SystemInput,
  Tile,
  TriggeredDef,
} from './types.ts';
import { ENGINE_VERSION, RULESET_VERSION } from './types.ts';

/** Limites técnicos (não são regras de jogo; acioná-los registra incidente). */
export const LIMITS = {
  maxCascadeSteps: 60,
  maxQueueSteps: 300,
  maxEventsPerResolution: 5000,
};

const BUFFS: ReadonlySet<StatusKind> = new Set(['shield', 'regen', 'amplify', 'mitigation', 'thorns', 'evasion']);
export const isBuff = (k: StatusKind) => BUFFS.has(k);

// ---------------------------------------------------------------------------
// Contexto de resolução
// ---------------------------------------------------------------------------

type QueueItem =
  | { kind: 'primary'; seat: number; slot: number }
  | { kind: 'triggered'; seat: number; slot: number; key: string; targetSeat: number | null; attackerSeat: number | null };

interface Ctx {
  s: MatchState;
  catalog: Catalog;
  rng: Rng;
  events: GameEvent[];
  root: string;
  cascade: number;
  queue: QueueItem[];
  primaryCount: Map<string, number>;
  /** IDs de peças tocadas por operação de habilidade no passo atual (origem 'ability'). */
  touched: Set<number>;
  inTurnStart: boolean;
  queueSteps: number;
}

type EventBody = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'id' | 'root' | 'cascade'> : never) : never;

function emit(ctx: Ctx, ev: EventBody): void {
  if (ctx.events.length >= LIMITS.maxEventsPerResolution) {
    if (!ctx.s.incidents.includes('event_limit')) ctx.s.incidents.push('event_limit');
    return;
  }
  ctx.s.eventSeq += 1;
  ctx.events.push({ ...(ev as object), id: ctx.s.eventSeq, root: ctx.root, cascade: ctx.cascade } as GameEvent);
}

function newId(ctx: Ctx, prefix: string): string {
  ctx.s.nextId += 1;
  return `${prefix}${ctx.s.nextId}`;
}

const player = (s: MatchState, seat: number): PlayerState => {
  const p = s.players[seat];
  if (!p) throw new Error(`assento inexistente ${seat}`);
  return p;
};

export const formOf = (catalog: Catalog, formId: string): FormDef => {
  const f = catalog.forms[formId];
  if (!f) throw new Error(`forma inexistente ${formId}`);
  return f;
};

const finished = (ctx: Ctx) => ctx.s.phase === 'finished';
const livingSeats = (s: MatchState) => s.order.filter((seat) => !player(s, seat).eliminated);
const areEnemies = (s: MatchState, a: number, b: number) => player(s, a).team !== player(s, b).team;

export function manaCap(cfg: MatchConfig, form: FormDef): number {
  return form.primary.manaCost * cfg.manaStorageFactor;
}

// ---------------------------------------------------------------------------
// Criação da partida
// ---------------------------------------------------------------------------

export interface SeatSetup {
  seat: number;
  /** IDs das formas BASE escolhidas (2). */
  formIds: string[];
}

export interface MatchSetup {
  matchId: string;
  config: MatchConfig;
  seats: SeatSetup[];
  /** Assento que inicia; se ausente, sorteado pelo RNG de seleção da partida. */
  firstSeat?: number;
}

const RULES_CACHE = new WeakMap<object, SceneRules>();
/** Regras do cenário em vigor (null na Arena Clássica). */
export function activeSceneRules(s: Pick<MatchState, 'scene' | 'config'>): SceneRules | null {
  if (s.config.arena !== 'scenario' || !s.scene) return null;
  let r = RULES_CACHE.get(s.scene);
  if (!r) {
    r = sceneRules(s.scene);
    RULES_CACHE.set(s.scene, r);
  }
  return r;
}

function fruitWeightFor(base: number, r: SceneRules | null): number {
  return Math.max(0.05, Math.min(0.25, base + (r?.fruitWeightDelta ?? 0)));
}

function fruitWeightOf(s: MatchState): number {
  return fruitWeightFor(s.config.fruitWeight, activeSceneRules(s));
}

function emptyStats(): PlayerState['stats'] {
  return {
    damageDealt: 0,
    damageTaken: 0,
    healed: 0,
    shieldAbsorbed: 0,
    manaGained: 0,
    fruitsGained: 0,
    primaries: 0,
    triggered: 0,
    evolutions: 0,
    boosts: 0,
    extraActions: 0,
    actionsLostToCc: 0,
    timeouts: 0,
    firstEvolutionRound: null,
  };
}

function makeRuntime(def: TriggeredDef): AbilityRuntime {
  return {
    key: def.key,
    lifecycle: 'READY',
    activationId: null,
    linked: [],
    cooldownTurns: def.cooldown,
    cooldownRemaining: 0,
    cooldownStartedAfterTurn: 0,
    activations: 0,
  };
}

export function createMatch(setup: MatchSetup, catalog: Catalog, seed: readonly number[]): { state: MatchState; events: GameEvent[] } {
  const cfg = setup.config;
  const info = MODES[cfg.mode];
  if (setup.seats.length !== info.players) throw new Error(`modo ${cfg.mode} exige ${info.players} jogadores`);
  const rngState = rngFromSeed(seed);
  const rng = new Rng(rngState);

  const seats = setup.seats.map((x) => x.seat).sort((a, b) => a - b);
  seats.forEach((seat, i) => {
    if (seat !== i) throw new Error('assentos devem ser 0..n-1');
  });
  const first = setup.firstSeat ?? rng.int(0, info.players - 1);
  const order: number[] = [];
  for (let i = 0; i < info.players; i++) order.push((first + i) % info.players);

  const players: PlayerState[] = setup.seats
    .slice()
    .sort((a, b) => a.seat - b.seat)
    .map((ss) => {
      const isSecondInDuel = cfg.mode === 'duel' && order[1] === ss.seat;
      const hp = cfg.baseHp + (isSecondInDuel ? cfg.duelSecondPlayerHpBonus : 0);
      const monsters: MonsterState[] = ss.formIds.map((fid, slot) => {
        const f = formOf(catalog, fid);
        if (f.stage !== 1) throw new Error('seleção direta de evolução proibida');
        return {
          slot,
          formId: f.id,
          familyId: f.familyId,
          element: f.element,
          stage: 1,
          mana: 0,
          charges: 0,
          abilities: f.abilities.map(makeRuntime),
        };
      });
      return {
        seat: ss.seat,
        team: info.teams[ss.seat]!,
        hp,
        maxHp: hp,
        initialMaxHp: hp,
        fruits: 0,
        actions: {
          available: 0,
          capacity: cfg.actionCapacity,
          manualThisTurn: 0,
          normalBonusUsed: false,
          matchBonusGrantsThisTurn: 0,
          refusedOverflow: 0,
        },
        monsters,
        eliminated: false,
        eliminatedReason: null,
        ownTurnNo: 0,
        targetSeat: null,
        lastActionLossTurn: -10,
        protectedUntil: { mana_block: -1, silence: -1 },
        stats: emptyStats(),
      };
    });

  const scene = cfg.arena === 'scenario' ? pickScene(setup.matchId, players.flatMap((p) => p.monsters.map((m) => m.element))) : null;
  const { board, nextId } = generateBoard(rng, cfg.boardRows, cfg.boardCols, fruitWeightFor(cfg.fruitWeight, scene ? sceneRules(scene) : null), 1);
  const s: MatchState = {
    matchId: setup.matchId,
    engineVersion: ENGINE_VERSION,
    rulesVersion: RULESET_VERSION,
    catalogVersion: catalog.version,
    config: cfg,
    rng: rngState,
    stateVersion: 1,
    board,
    nextTileId: nextId,
    nextId: 0,
    players,
    order,
    turn: { seat: first, globalTurn: 0, round: 1, turnId: 0 },
    window: { id: 0, seat: first },
    statuses: [],
    phase: 'awaiting_action',
    result: null,
    eventSeq: 0,
    incidents: [],
    ...(scene ? { scene } : {}),
  };
  // Alvo padrão: próximo inimigo vivo na ordem.
  for (const p of players) p.targetSeat = defaultTarget(s, p.seat);
  const ctx = makeCtx(s, catalog, 'init');
  emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'init' });
  emit(ctx, { type: 'ROUND_STARTED', round: 1, pressurePct: 100 });
  startTurn(ctx, first);
  return { state: s, events: ctx.events };
}

function makeCtx(s: MatchState, catalog: Catalog, root: string): Ctx {
  return {
    s,
    catalog,
    rng: new Rng(s.rng),
    events: [],
    root,
    cascade: 0,
    queue: [],
    primaryCount: new Map(),
    touched: new Set(),
    inTurnStart: false,
    queueSteps: 0,
  };
}

export function defaultTarget(s: MatchState, seat: number): number | null {
  const idx = s.order.indexOf(seat);
  for (let i = 1; i < s.order.length; i++) {
    const cand = s.order[(idx + i) % s.order.length]!;
    if (!player(s, cand).eliminated && areEnemies(s, seat, cand)) return cand;
  }
  return null;
}

function resolveTarget(s: MatchState, seat: number): number | null {
  const p = player(s, seat);
  if (p.targetSeat !== null) {
    const t = s.players[p.targetSeat];
    if (t && !t.eliminated && areEnemies(s, seat, t.seat)) return t.seat;
  }
  p.targetSeat = defaultTarget(s, seat);
  return p.targetSeat;
}

// ---------------------------------------------------------------------------
// API pública de resolução
// ---------------------------------------------------------------------------

function reject(state: MatchState, reason: RejectReason): ResolveResult {
  return { ok: false, state, events: [], reason };
}

/**
 * resolveAction(state, seat, intent) -> nextState, eventos.
 * Puro: clona o estado; ação inválida não altera nada (nem RNG).
 */
export function resolveAction(state: MatchState, seat: number, intent: Intent, catalog: Catalog, rootId: string): ResolveResult {
  if (state.phase === 'finished') return reject(state, 'MATCH_FINISHED');
  const actor = state.players[seat];
  if (!actor) return reject(state, 'UNKNOWN_SEAT');
  if (actor.eliminated) return reject(state, 'ELIMINATED');

  if (intent.kind === 'forfeit') {
    const s = structuredClone(state);
    const ctx = makeCtx(s, catalog, rootId);
    eliminate(ctx, seat, 'forfeit');
    finishIfDecided(ctx);
    if (!finished(ctx) && s.turn.seat === seat) {
      endTurn(ctx, seat);
    }
    s.stateVersion++;
    return { ok: true, state: s, events: ctx.events };
  }

  if (intent.kind === 'set_target') {
    const t = state.players[intent.seat];
    if (!t || t.eliminated || !areEnemies(state, seat, intent.seat)) return reject(state, 'INVALID_TARGET');
    const s = structuredClone(state);
    const ctx = makeCtx(s, catalog, rootId);
    player(s, seat).targetSeat = intent.seat;
    emit(ctx, { type: 'TARGET_SET', seat, target: intent.seat });
    s.stateVersion++;
    return { ok: true, state: s, events: ctx.events };
  }

  if (state.turn.seat !== seat) return reject(state, 'NOT_YOUR_TURN');
  if (actor.actions.available <= 0) return reject(state, 'NO_ACTIONS');

  if (intent.kind === 'swap') {
    const check = checkSwap(state.board, intent.a, intent.b);
    if (check !== 'OK') return reject(state, check);
    const s = structuredClone(state);
    const ctx = makeCtx(s, catalog, rootId);
    spendAction(ctx, seat, 'swap');
    swapCells(s.board, intent.a, intent.b);
    emit(ctx, { type: 'SWAP', seat, a: intent.a, b: intent.b });
    emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'swap' });
    onManualAction(ctx, seat);
    resolveBoard(ctx, seat);
    afterAction(ctx, seat);
    s.stateVersion++;
    return { ok: true, state: s, events: ctx.events };
  }

  if (intent.kind === 'evolve' || intent.kind === 'boost') {
    const m = actor.monsters[intent.slot];
    if (!m) return reject(state, 'INVALID_SLOT');
    const form = formOf(catalog, m.formId);
    const cfg = state.config;
    if (intent.kind === 'evolve') {
      if (m.stage !== 1) return reject(state, 'ALREADY_EVOLVED');
      if (!form.evolvesTo) return reject(state, 'NO_EVOLUTION');
      if (actor.fruits < cfg.evolveCost) return reject(state, 'NOT_ENOUGH_FRUITS');
    } else {
      if (m.stage !== 2) return reject(state, 'NOT_EVOLVED');
      if (actor.fruits < cfg.boostCost) return reject(state, 'NOT_ENOUGH_FRUITS');
    }
    const s = structuredClone(state);
    const ctx = makeCtx(s, catalog, rootId);
    const p = player(s, seat);
    const mm = p.monsters[intent.slot]!;
    spendAction(ctx, seat, intent.kind);
    if (intent.kind === 'evolve') {
      changeFruits(ctx, p, -cfg.evolveCost, 'evolução');
      evolveMonster(ctx, p, mm);
    } else {
      changeFruits(ctx, p, -cfg.boostCost, 'reforço');
      p.stats.boosts++;
      emit(ctx, { type: 'BOOSTED', seat, slot: mm.slot, mana: cfg.boostMana });
      addMana(ctx, p, mm, cfg.boostMana, 'reforço', false);
    }
    onManualAction(ctx, seat);
    enqueueReadyPrimaries(ctx, seat);
    processQueue(ctx);
    resolveBoard(ctx, seat);
    afterAction(ctx, seat);
    s.stateVersion++;
    return { ok: true, state: s, events: ctx.events };
  }

  return reject(state, 'UNKNOWN_SEAT');
}

/** Entradas autoritativas de sistema: prazo vencido (idempotente por windowId) e abandono. */
export function resolveSystem(state: MatchState, input: SystemInput, catalog: Catalog, rootId: string): ResolveResult {
  if (state.phase === 'finished') return reject(state, 'MATCH_FINISHED');
  const s = structuredClone(state);
  const ctx = makeCtx(s, catalog, rootId);
  if (input.kind === 'timeout') {
    if (input.windowId !== state.window.id) return reject(state, 'STALE_WINDOW');
    const seat = s.turn.seat;
    const p = player(s, seat);
    p.stats.timeouts++;
    emit(ctx, { type: 'TIMEOUT', seat, windowId: input.windowId });
    if (s.config.timeoutPolicy === 'end_turn') {
      p.actions.available = 0;
    } else {
      spendAction(ctx, seat, 'timeout');
    }
    afterAction(ctx, seat);
  } else {
    const p = s.players[input.seat];
    if (!p || p.eliminated) return reject(state, 'ELIMINATED');
    eliminate(ctx, input.seat, 'abandon');
    finishIfDecided(ctx);
    if (!finished(ctx) && s.turn.seat === input.seat) endTurn(ctx, input.seat);
  }
  s.stateVersion++;
  return { ok: true, state: s, events: ctx.events };
}

// ---------------------------------------------------------------------------
// Ações e janelas
// ---------------------------------------------------------------------------

function spendAction(ctx: Ctx, seat: number, reason: 'swap' | 'evolve' | 'boost' | 'timeout'): void {
  const p = player(ctx.s, seat);
  const before = p.actions.available;
  p.actions.available = Math.max(0, before - 1);
  if (reason !== 'timeout') p.actions.manualThisTurn += 1;
  emit(ctx, { type: 'ACTION_SPENT', seat, reason, available: p.actions.available });
}

function grantAction(ctx: Ctx, seat: number, source: 'match' | 'ability'): boolean {
  const p = player(ctx.s, seat);
  const granted = p.actions.available < p.actions.capacity;
  if (granted) {
    p.actions.available += 1;
    p.stats.extraActions += 1;
  } else p.actions.refusedOverflow += 1;
  emit(ctx, { type: 'EXTRA_ACTION', seat, source, granted, available: p.actions.available });
  return granted;
}

/** Queimadura: dano por ação manual realizada pelo portador durante a cobertura. */
function onManualAction(ctx: Ctx, seat: number): void {
  const p = player(ctx.s, seat);
  for (const st of ctx.s.statuses.slice()) {
    if (st.holderSeat !== seat || st.kind !== 'burn') continue;
    if (p.ownTurnNo > st.appliedAtTurn && p.ownTurnNo <= st.lastCoveredTurn) {
      emit(ctx, { type: 'STATUS_TICK', statusId: st.id, kind: 'burn', seat, amount: st.magnitude });
      dealDamage(ctx, { source: st.sourceSeat, target: seat, amount: st.magnitude, kind: 'status', label: 'Queimadura' });
      if (finished(ctx)) return;
    }
  }
  checkEliminations(ctx);
}

function afterAction(ctx: Ctx, seat: number): void {
  if (finished(ctx)) return;
  const p = player(ctx.s, seat);
  if (p.eliminated) {
    if (ctx.s.turn.seat === seat) endTurn(ctx, seat);
    return;
  }
  if (p.actions.available <= 0) {
    endTurn(ctx, seat);
    return;
  }
  if (p.actions.manualThisTurn >= ctx.s.config.maxManualActionsPerTurn) {
    emit(ctx, { type: 'ACTION_CAP_REACHED', seat });
    endTurn(ctx, seat);
    return;
  }
  openWindow(ctx, seat);
}

function ensurePlayable(ctx: Ctx): void {
  if (hasValidMove(ctx.s.board)) return;
  emit(ctx, { type: 'SHUFFLE', reason: 'no_moves' });
  if (!shuffleBoard(ctx.s.board, ctx.rng)) {
    // Caso extremo (muitas peças congeladas): descongela tudo e tenta novamente.
    for (const t of ctx.s.board.cells) if (t?.frozen) removeTileMods(ctx, t, 'frozen');
    if (!shuffleBoard(ctx.s.board, ctx.rng)) {
      const gen = generateBoard(ctx.rng, ctx.s.board.rows, ctx.s.board.cols, fruitWeightOf(ctx.s), ctx.s.nextTileId);
      ctx.s.board = gen.board;
      ctx.s.nextTileId = gen.nextId;
      incident(ctx, 'shuffle_fallback_regenerate');
    }
  }
  emit(ctx, { type: 'BOARD', tiles: boardView(ctx.s.board), reason: 'shuffle' });
}

function openWindow(ctx: Ctx, seat: number): void {
  ensurePlayable(ctx);
  const p = player(ctx.s, seat);
  ctx.s.window = { id: ctx.s.window.id + 1, seat };
  emit(ctx, {
    type: 'WINDOW_OPENED',
    seat,
    windowId: ctx.s.window.id,
    turnId: ctx.s.turn.turnId,
    available: p.actions.available,
    capacity: p.actions.capacity,
  });
}

function incident(ctx: Ctx, message: string): void {
  ctx.s.incidents.push(message);
  emit(ctx, { type: 'INCIDENT', message });
}

// ---------------------------------------------------------------------------
// Turnos, rodadas e antistalling
// ---------------------------------------------------------------------------

function startTurn(ctx: Ctx, seat: number): void {
  const s = ctx.s;
  const p = player(s, seat);
  p.ownTurnNo += 1;
  s.turn.seat = seat;
  s.turn.globalTurn += 1;
  s.turn.turnId += 1;
  p.actions.available = p.actions.capacity;
  // Equipes 2x2: o turno global inicial (1º assento da equipe que abre) tem 1 ação; capacidade segue 2 (bônus 4+ legal).
  if (s.turn.globalTurn === 1 && s.config.mode === 'team2v2') p.actions.available = Math.min(p.actions.available, 1);
  p.actions.manualThisTurn = 0;
  p.actions.normalBonusUsed = false;
  p.actions.matchBonusGrantsThisTurn = 0;
  ctx.cascade = 0;
  emit(ctx, { type: 'TURN_STARTED', seat, ownTurnNo: p.ownTurnNo, round: s.turn.round, turnId: s.turn.turnId });

  // 1) Penalidade de ação pendente (CC) destinada a este turno.
  for (const st of s.statuses) {
    if (st.holderSeat === seat && st.kind === 'action_loss' && st.lastCoveredTurn === p.ownTurnNo) {
      const lost = Math.min(st.magnitude, Math.max(0, p.actions.available - 1));
      p.actions.available -= lost;
      p.lastActionLossTurn = p.ownTurnNo;
      p.stats.actionsLostToCc += lost;
      emit(ctx, { type: 'CONTROL_APPLIED', seat, actionsLost: lost, available: p.actions.available });
    }
  }

  // 2) Ticks periódicos (veneno, regeneração) na ordem de aplicação.
  for (const st of s.statuses.slice()) {
    if (st.holderSeat !== seat) continue;
    if (st.kind !== 'poison' && st.kind !== 'regen') continue;
    if (st.appliedAtTurn < p.ownTurnNo && p.ownTurnNo <= st.lastCoveredTurn) tickStatus(ctx, st);
    if (finished(ctx)) return;
  }
  checkEliminations(ctx);
  if (finished(ctx)) return;

  // 3) Gatilhos de início de turno.
  if (!p.eliminated) {
    ctx.inTurnStart = true;
    for (const m of p.monsters) enqueueTriggers(ctx, seat, m, (t) => t.on === 'turn_start', null, null);
    // Mana guardada (teto de primárias da ação anterior) dispara agora, no começo do turno do dono.
    // O início de turno conta como nova ação raiz para o teto (#10): nas equipes, o teto pode ter sido
    // batido na jogada do parceiro, que roda no mesmo contexto, e a mana ficaria presa o turno todo.
    ctx.primaryCount.clear();
    enqueueReadyPrimaries(ctx, seat);
    processQueue(ctx);
    ctx.inTurnStart = false;
    if (finished(ctx)) return;
    resolveBoard(ctx, seat);
    if (finished(ctx)) return;
  }

  if (p.eliminated) {
    endTurn(ctx, seat);
    return;
  }
  openWindow(ctx, seat);
}

function tickStatus(ctx: Ctx, st: StatusInstance): void {
  emit(ctx, { type: 'STATUS_TICK', statusId: st.id, kind: st.kind, seat: st.holderSeat, amount: st.magnitude });
  if (st.kind === 'poison') {
    dealDamage(ctx, { source: st.sourceSeat, target: st.holderSeat, amount: st.magnitude, kind: 'status', label: 'Veneno' });
  } else if (st.kind === 'regen') {
    heal(ctx, st.holderSeat, st.magnitude, 'Regeneração');
  }
}

function endTurn(ctx: Ctx, seat: number): void {
  const s = ctx.s;
  const p = player(s, seat);
  emit(ctx, { type: 'TURN_ENDED', seat });

  // 1) Expiração de efeitos do portador cujo último turno coberto terminou.
  for (const st of s.statuses.slice()) {
    if (st.holderSeat === seat && st.lastCoveredTurn <= p.ownTurnNo) endStatus(ctx, st, 'expired');
  }
  // 2) Expiração de modificadores de peça do assento de origem.
  for (const t of s.board.cells) {
    if (!t) continue;
    if (t.frozen && t.frozen.sourceSeat === seat && t.frozen.untilTurn <= p.ownTurnNo) removeTileMods(ctx, t, 'frozen');
    if (t.marker && t.marker.ownerSeat === seat && t.marker.untilTurn <= p.ownTurnNo) removeTileMods(ctx, t, 'marker');
  }
  // 3) Recarga: conta turnos próprios COMPLETOS iniciados após o início da recarga.
  for (const m of p.monsters) {
    for (const rt of m.abilities) {
      if (rt.lifecycle !== 'COOLDOWN' || rt.cooldownStartedAfterTurn >= p.ownTurnNo) continue;
      rt.cooldownRemaining = Math.max(0, rt.cooldownRemaining - 1);
      if (rt.cooldownRemaining === 0) {
        rt.lifecycle = 'READY';
        rt.activationId = null;
        emit(ctx, { type: 'LIFECYCLE', seat, slot: m.slot, key: rt.key, from: 'COOLDOWN', to: 'READY', cooldownRemaining: 0 });
      } else {
        emit(ctx, { type: 'LIFECYCLE', seat, slot: m.slot, key: rt.key, from: 'COOLDOWN', to: 'COOLDOWN', cooldownRemaining: rt.cooldownRemaining });
      }
    }
  }
  p.actions.available = 0;

  // 4) Próximo assento vivo; fechamento de rodada e limite.
  const living = livingSeats(s);
  if (living.length === 0) return;
  const idx = s.order.indexOf(seat);
  let next = seat;
  let wrapped = false;
  for (let i = 1; i <= s.order.length; i++) {
    const pos = (idx + i) % s.order.length;
    if (idx + i >= s.order.length) wrapped = true;
    const cand = s.order[pos]!;
    if (!player(s, cand).eliminated) {
      next = cand;
      break;
    }
  }
  if (wrapped) {
    if (s.turn.round >= s.config.maxRounds) {
      finishByRoundLimit(ctx);
      return;
    }
    s.turn.round += 1;
    emit(ctx, { type: 'ROUND_STARTED', round: s.turn.round, pressurePct: pressurePctForRound(s.config, s.turn.round) });
  }
  startTurn(ctx, next);
}

function finishByRoundLimit(ctx: Ctx): void {
  const s = ctx.s;
  const ratio = (p: PlayerState) => (p.eliminated ? 0 : p.hp / p.initialMaxHp);
  if (isTeamMode(s.config.mode)) {
    const teamScore = [0, 1].map((team) => {
      const members = s.players.filter((p) => p.team === team);
      return members.reduce((acc, p) => acc + ratio(p), 0) / members.length;
    });
    const draw = Math.abs(teamScore[0]! - teamScore[1]!) < 1e-9;
    const winningTeam = draw ? null : teamScore[0]! > teamScore[1]! ? 0 : 1;
    const winners = draw ? s.players.map((p) => p.seat) : s.players.filter((p) => p.team === winningTeam).map((p) => p.seat);
    finish(ctx, { winners, winningTeam, draw, reason: 'round_limit' });
    return;
  }
  const best = Math.max(...s.players.map(ratio));
  const top = s.players.filter((p) => Math.abs(ratio(p) - best) < 1e-9 && !p.eliminated);
  const draw = top.length !== 1;
  finish(ctx, {
    winners: top.map((p) => p.seat),
    winningTeam: draw ? null : top[0]!.team,
    draw,
    reason: 'round_limit',
  });
}

function finish(ctx: Ctx, result: MatchResult): void {
  if (ctx.s.phase === 'finished') return;
  ctx.s.phase = 'finished';
  ctx.s.result = result;
  ctx.queue.length = 0;
  emit(ctx, { type: 'MATCH_ENDED', result });
}

function eliminate(ctx: Ctx, seat: number, reason: 'hp' | 'abandon' | 'forfeit'): void {
  const p = player(ctx.s, seat);
  if (p.eliminated) return;
  p.eliminated = true;
  p.eliminatedReason = reason;
  p.actions.available = 0;
  emit(ctx, { type: 'PLAYER_ELIMINATED', seat, reason });
  for (const st of ctx.s.statuses.slice()) {
    if (st.holderSeat === seat || st.sourceSeat === seat) endStatus(ctx, st, 'eliminated');
  }
  for (const t of ctx.s.board.cells) {
    if (t?.frozen?.sourceSeat === seat) removeTileMods(ctx, t, 'frozen');
    if (t?.marker?.ownerSeat === seat) removeTileMods(ctx, t, 'marker');
  }
  for (const other of ctx.s.players) {
    if (other.targetSeat === seat) other.targetSeat = defaultTarget(ctx.s, other.seat);
  }
}

/** Marca eliminados por PV e encerra a partida se um único time restar (ou nenhum: empate). */
function checkEliminations(ctx: Ctx): void {
  if (finished(ctx)) return;
  const fallen = ctx.s.players.filter((p) => !p.eliminated && p.hp <= 0);
  if (fallen.length === 0) return;
  const teamsBefore = new Set(ctx.s.players.filter((p) => !p.eliminated).map((p) => p.team));
  for (const p of fallen) eliminate(ctx, p.seat, 'hp');
  const teamsAfter = new Set(ctx.s.players.filter((p) => !p.eliminated).map((p) => p.team));
  if (teamsAfter.size === 0) {
    const winners = ctx.s.players.filter((p) => teamsBefore.has(p.team)).map((p) => p.seat);
    finish(ctx, { winners, winningTeam: null, draw: true, reason: 'elimination' });
  } else finishIfDecided(ctx);
}

function finishIfDecided(ctx: Ctx): void {
  if (finished(ctx)) return;
  const alive = ctx.s.players.filter((p) => !p.eliminated);
  const teams = new Set(alive.map((p) => p.team));
  if (teams.size === 1) {
    const team = [...teams][0]!;
    const reasons = ctx.s.players.map((p) => p.eliminatedReason);
    const reason = reasons.includes('hp') ? 'elimination' : reasons.includes('forfeit') ? 'forfeit' : 'abandon';
    finish(ctx, {
      winners: ctx.s.players.filter((p) => p.team === team).map((p) => p.seat),
      winningTeam: team,
      draw: false,
      reason,
    });
  } else if (teams.size === 0) {
    finish(ctx, { winners: [], winningTeam: null, draw: true, reason: 'abandon' });
  }
}

// ---------------------------------------------------------------------------
// Tabuleiro: combinações, recursos, cascatas
// ---------------------------------------------------------------------------

function resolveBoard(ctx: Ctx, actorSeat: number): void {
  const s = ctx.s;
  let step = 0;
  for (;;) {
    if (finished(ctx)) return;
    const groups = findMatches(s.board);
    if (groups.length === 0) break;
    if (step >= LIMITS.maxCascadeSteps) {
      incident(ctx, `cascade_limit:${step}`);
      break;
    }
    ctx.cascade = step;
    const actor = player(s, actorSeat);
    const removed = new Set<number>();
    for (const g of groups) {
      const tiles = g.cells.map((i) => s.board.cells[i]!) as Tile[];
      const source = tiles.some((t) => ctx.touched.has(t.id)) ? 'ability' : 'natural';
      emit(ctx, {
        type: 'MATCH_FOUND',
        seat: actorSeat,
        cat: g.cat,
        tiles: tiles.map((t) => t.id),
        maxLine: g.maxLine,
        size: g.cells.length,
        source,
      });
      if (!actor.eliminated) {
        creditTiles(ctx, actor, g.cat, tiles.length, source === 'natural' ? 'combinação' : 'combinação por habilidade', true);
        if (source === 'natural') {
          applyMatchBonus(ctx, actor, g);
          for (const m of actor.monsters) {
            enqueueTriggers(
              ctx,
              actorSeat,
              m,
              (t) => t.on === 'match' && g.maxLine >= t.minLine && (t.element === 'any' || (t.element === 'self' ? m.element : t.element) === g.cat),
              resolveTarget(s, actorSeat),
              null,
            );
          }
        }
      }
      for (const i of g.cells) removed.add(i);
    }
    ctx.touched.clear();
    const removedTiles: number[] = [];
    for (const i of [...removed].sort((a, b) => a - b)) {
      const t = s.board.cells[i];
      if (!t) continue;
      removedTiles.push(t.id);
      if (t.frozen) removeTileMods(ctx, t, 'frozen');
      if (t.marker) removeTileMods(ctx, t, 'marker');
      s.board.cells[i] = null;
    }
    emit(ctx, { type: 'TILES_REMOVED', tiles: removedTiles, reason: 'match' });
    applyGravity(s.board);
    s.nextTileId = refill(s.board, ctx.rng, fruitWeightOf(s), s.nextTileId);
    emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'gravity' });
    if (step >= 1 && !actor.eliminated) {
      for (const m of actor.monsters) enqueueTriggers(ctx, actorSeat, m, (t) => t.on === 'cascade' && t.minDepth === step, resolveTarget(s, actorSeat), null);
    }
    checkEliminations(ctx);
    enqueueReadyPrimaries(ctx, actorSeat);
    processQueue(ctx);
    step++;
  }
  ctx.cascade = step;
}

/** Credita gemas coletadas ao jogador RESPONSÁVEL: mana somente aos monstros do próprio elemento; frutas ao jogador. */
function creditTiles(ctx: Ctx, p: PlayerState, cat: Category, count: number, reason: string, boardMatch = false): void {
  if (cat === 'fruit') {
    changeFruits(ctx, p, count, reason);
    return;
  }
  // Cenário: cada combinação do tabuleiro daquele elemento rende mana a mais (ou a menos, mínimo 1).
  const sceneDelta = boardMatch ? (activeSceneRules(ctx.s)?.mana[cat] ?? 0) : 0;
  if (sceneDelta !== 0) {
    count = Math.max(1, count + sceneDelta);
    reason = `${reason} (cenário ${sceneDelta > 0 ? '+' : '−'}${Math.abs(sceneDelta)})`;
  }
  const blocked = hasActiveStatus(ctx.s, p.seat, 'mana_block');
  for (const m of p.monsters) {
    if (m.element !== cat) continue;
    if (blocked) {
      emit(ctx, {
        type: 'RESOURCE',
        delta: { resource: 'mana', seat: p.seat, slot: m.slot, requested: count, effective: 0, before: m.mana, after: m.mana, reason: `${reason} (bloqueio de mana)` },
      });
      continue;
    }
    addMana(ctx, p, m, count, reason, true);
  }
}

function addMana(ctx: Ctx, p: PlayerState, m: MonsterState, amount: number, reason: string, fromBoard: boolean): number {
  const cap = manaCap(ctx.s.config, formOf(ctx.catalog, m.formId));
  const before = m.mana;
  const effective = Math.max(0, Math.min(amount, cap - before));
  m.mana = before + effective;
  p.stats.manaGained += effective;
  emit(ctx, {
    type: 'RESOURCE',
    delta: { resource: 'mana', seat: p.seat, slot: m.slot, requested: amount, effective, before, after: m.mana, reason },
  });
  void fromBoard;
  return effective;
}

function changeFruits(ctx: Ctx, p: PlayerState, delta: number, reason: string): number {
  const before = p.fruits;
  const after = Math.max(0, Math.min(ctx.s.config.fruitCap, before + delta));
  p.fruits = after;
  if (after > before) p.stats.fruitsGained += after - before;
  emit(ctx, { type: 'RESOURCE', delta: { resource: 'fruits', seat: p.seat, slot: null, requested: delta, effective: after - before, before, after, reason } });
  return after - before;
}

function applyMatchBonus(ctx: Ctx, p: PlayerState, g: MatchGroup): void {
  const cfg = ctx.s.config;
  if (g.maxLine < 4) return;
  // [D do proprietário, 2026-12-09] As recompensas de 5 (cura) e 6+ (cura + dano) valem nas DUAS regras.
  // A única diferença: no Normal, a jogada extra por combinação vem no máximo uma vez por turno;
  // no Match Bonus, toda combinação de 4+ devolve uma jogada (respeitando a capacidade).
  const tier: 4 | 5 | 6 = g.maxLine >= 6 ? 6 : g.maxLine === 5 ? 5 : 4;
  const healAmt = tier >= 5 ? cfg.matchBonusHeal : 0;
  const dmgAmt = tier >= 6 ? cfg.matchBonusDamage : 0;
  emit(ctx, { type: 'MATCH_BONUS', seat: p.seat, tier, heal: healAmt, damage: dmgAmt });
  if (cfg.bonusRule === 'normal') {
    if (!p.actions.normalBonusUsed) {
      p.actions.normalBonusUsed = true;
      grantAction(ctx, p.seat, 'match');
    }
  } else {
    p.actions.matchBonusGrantsThisTurn += 1;
    grantAction(ctx, p.seat, 'match');
  }
  if (healAmt > 0) heal(ctx, p.seat, healAmt, `Bônus de combinação x${tier}`);
  if (dmgAmt > 0) {
    const target = resolveTarget(ctx.s, p.seat);
    if (target !== null) dealDamage(ctx, { source: p.seat, target, amount: dmgAmt, kind: 'bonus', label: `Bônus de combinação x${tier}` });
  }
}

// ---------------------------------------------------------------------------
// Habilidades: fila, primária, secundária/passiva e ciclo de vida
// ---------------------------------------------------------------------------

/**
 * Enfileira primárias com mana suficiente. Só o lado que está agindo dispara [D #30]: mana guardada
 * pelo teto de 2 primárias por ação (#10) espera o próximo turno do dono (dispara no início dele) e
 * nunca no meio da jogada de um adversário.
 */
function enqueueReadyPrimaries(ctx: Ctx, firstSeat: number): void {
  if (finished(ctx)) return;
  const s = ctx.s;
  const start = s.order.indexOf(firstSeat);
  const actingTeam = player(s, firstSeat).team;
  for (let i = 0; i < s.order.length; i++) {
    const seat = s.order[(start + i) % s.order.length]!;
    const p = player(s, seat);
    if (p.eliminated || p.team !== actingTeam) continue;
    for (const m of p.monsters) {
      const form = formOf(ctx.catalog, m.formId);
      const key = `${seat}:${m.slot}`;
      const used = ctx.primaryCount.get(key) ?? 0;
      if (m.mana < form.primary.manaCost || used >= s.config.maxPrimaryPerMonsterPerAction) continue;
      if (ctx.queue.some((q) => q.kind === 'primary' && q.seat === seat && q.slot === m.slot)) continue;
      ctx.queue.push({ kind: 'primary', seat, slot: m.slot });
    }
  }
}

function enqueueTriggers(
  ctx: Ctx,
  seat: number,
  m: MonsterState,
  match: (t: TriggeredDef['trigger']) => boolean,
  targetSeat: number | null,
  attackerSeat: number | null,
  front = false,
): void {
  const form = formOf(ctx.catalog, m.formId);
  for (const def of form.abilities) {
    if (!match(def.trigger)) continue;
    const rt = m.abilities.find((a) => a.key === def.key);
    if (!rt || rt.lifecycle !== 'READY') continue;
    if (ctx.queue.some((q) => q.kind === 'triggered' && q.seat === seat && q.slot === m.slot && q.key === def.key)) continue;
    const item: QueueItem = { kind: 'triggered', seat, slot: m.slot, key: def.key, targetSeat, attackerSeat };
    if (front) ctx.queue.unshift(item);
    else ctx.queue.push(item);
  }
}

function processQueue(ctx: Ctx): void {
  while (ctx.queue.length > 0 && !finished(ctx)) {
    ctx.queueSteps += 1;
    if (ctx.queueSteps > LIMITS.maxQueueSteps) {
      incident(ctx, 'queue_limit');
      ctx.queue.length = 0;
      return;
    }
    const item = ctx.queue.shift()!;
    if (item.kind === 'primary') runPrimary(ctx, item.seat, item.slot);
    else runTriggered(ctx, item.seat, item.slot, item.key, item.targetSeat, item.attackerSeat);
    checkEliminations(ctx);
    // Mana dada por secundária/passiva (ex.: Gota Rápida do Droplet) também completa a primária na hora,
    // e não só a de combinações: sem isto a barra ficava cheia até a próxima cascata ou o próximo turno.
    // Só o lado que está agindo dispara [D #31].
    enqueueReadyPrimaries(ctx, ctx.s.turn.seat);
  }
}

function runPrimary(ctx: Ctx, seat: number, slot: number): void {
  const p = player(ctx.s, seat);
  if (p.eliminated) return;
  const m = p.monsters[slot]!;
  const form = formOf(ctx.catalog, m.formId);
  const cost = form.primary.manaCost;
  const key = `${seat}:${slot}`;
  if (m.mana < cost) return;
  ctx.primaryCount.set(key, (ctx.primaryCount.get(key) ?? 0) + 1);
  const before = m.mana;
  m.mana -= cost;
  emit(ctx, { type: 'RESOURCE', delta: { resource: 'mana', seat, slot, requested: -cost, effective: -cost, before, after: m.mana, reason: 'ativação primária' } });
  const target = resolveTarget(ctx.s, seat);
  p.stats.primaries += 1;
  emit(ctx, { type: 'PRIMARY', seat, slot, formId: form.id, name: form.primary.name, manaSpent: cost, targetSeat: target });

  // Amplificação (buff do jogador) é consumida pela próxima primária.
  let amplify = 0;
  const amp = ctx.s.statuses.find((st) => st.holderSeat === seat && st.kind === 'amplify');
  if (amp) {
    amplify = amp.magnitude;
    endStatus(ctx, amp, 'consumed');
  }
  form.primary.effects.forEach((eff, i) => {
    if (finished(ctx)) return;
    runDamageEffect(ctx, { seat, slot, form }, eff, target, null, i === 0 ? amplify : 0);
  });
  if (finished(ctx)) return;
  // Secundária associada à primária: resolve imediatamente após, se READY.
  enqueueTriggers(ctx, seat, m, (t) => t.on === 'primary', target, null, true);
  // Mana excedente pode completar nova ativação (limitada por ação raiz).
  enqueueReadyPrimaries(ctx, seat);
}

function runTriggered(ctx: Ctx, seat: number, slot: number, key: string, targetSeat: number | null, attackerSeat: number | null): void {
  const p = player(ctx.s, seat);
  if (p.eliminated) return;
  const m = p.monsters[slot]!;
  const form = formOf(ctx.catalog, m.formId);
  const def = form.abilities.find((a) => a.key === key);
  const rt = m.abilities.find((a) => a.key === key);
  if (!def || !rt || rt.lifecycle !== 'READY') return;
  if (hasActiveStatus(ctx.s, seat, 'silence')) {
    emit(ctx, { type: 'ABILITY_BLOCKED', seat, slot, key, reason: 'silêncio' });
    return;
  }
  // READY -> RESOLVING (bloqueio atômico antes de emitir efeitos).
  rt.lifecycle = 'RESOLVING';
  rt.activationId = newId(ctx, 'a');
  rt.activations += 1;
  rt.linked = [];
  p.stats.triggered += 1;
  emit(ctx, { type: 'LIFECYCLE', seat, slot, key, from: 'READY', to: 'RESOLVING', cooldownRemaining: 0 });
  emit(ctx, { type: 'ABILITY', seat, slot, formId: form.id, key, name: def.name, activationId: rt.activationId });
  const target = targetSeat !== null && !player(ctx.s, targetSeat).eliminated ? targetSeat : resolveTarget(ctx.s, seat);
  runEffects(ctx, { seat, slot, form, activationId: rt.activationId, key }, def.effects, target, attackerSeat);
  // RESOLVING -> ACTIVE (efeitos vinculados) ou COOLDOWN (instantâneo).
  if (rt.lifecycle === 'RESOLVING') {
    if (rt.linked.length > 0) {
      rt.lifecycle = 'ACTIVE';
      emit(ctx, { type: 'LIFECYCLE', seat, slot, key, from: 'RESOLVING', to: 'ACTIVE', cooldownRemaining: rt.cooldownTurns });
    } else startCooldown(ctx, p, m, rt, 'RESOLVING');
  }
}

function startCooldown(ctx: Ctx, p: PlayerState, m: MonsterState, rt: AbilityRuntime, from: 'RESOLVING' | 'ACTIVE'): void {
  rt.lifecycle = 'COOLDOWN';
  rt.cooldownRemaining = rt.cooldownTurns;
  rt.cooldownStartedAfterTurn = p.ownTurnNo;
  emit(ctx, { type: 'LIFECYCLE', seat: p.seat, slot: m.slot, key: rt.key, from, to: 'COOLDOWN', cooldownRemaining: rt.cooldownRemaining });
}

/** Remove um vínculo de efeito persistente; quando o último termina, a recarga integral começa. */
function unlink(ctx: Ctx, activationId: string | null, linkId: string): void {
  if (!activationId) return;
  for (const p of ctx.s.players) {
    for (const m of p.monsters) {
      for (const rt of m.abilities) {
        if (rt.activationId !== activationId) continue;
        rt.linked = rt.linked.filter((x) => x !== linkId);
        if (rt.linked.length === 0 && rt.lifecycle === 'ACTIVE') startCooldown(ctx, p, m, rt, 'ACTIVE');
        return;
      }
    }
  }
}

function link(ctx: Ctx, activationId: string | null, linkId: string): void {
  if (!activationId) return;
  for (const p of ctx.s.players) for (const m of p.monsters) for (const rt of m.abilities) if (rt.activationId === activationId) rt.linked.push(linkId);
}

interface Caster {
  seat: number;
  slot: number;
  form: FormDef;
  activationId?: string;
  key?: string;
}

function runEffects(ctx: Ctx, caster: Caster, effects: Effect[], targetSeat: number | null, attackerSeat: number | null): void {
  for (const eff of effects) {
    if (finished(ctx)) return;
    runEffect(ctx, caster, eff, targetSeat, attackerSeat);
    checkEliminations(ctx);
  }
}

function runEffect(ctx: Ctx, caster: Caster, eff: Effect, targetSeat: number | null, attackerSeat: number | null): void {
  const s = ctx.s;
  const p = player(s, caster.seat);
  const m = p.monsters[caster.slot]!;
  const actId = caster.activationId ?? null;
  const key = caster.key ?? null;
  switch (eff.k) {
    case 'damage':
      runDamageEffect(ctx, caster, eff, targetSeat, attackerSeat, 0);
      return;
    case 'heal':
      heal(ctx, caster.seat, eff.amount, caster.form.name);
      return;
    case 'shield': {
      const amount = Math.floor(((eff.amount + (activeSceneRules(s)?.shieldBonus ?? 0)) * pressurePctForRound(s.config, s.turn.round)) / 100);
      if (amount <= 0) {
        emit(ctx, { type: 'ABILITY_BLOCKED', seat: caster.seat, slot: caster.slot, key: key ?? '', reason: 'pressão de arena: escudo 0%' });
        return;
      }
      applyStatus(ctx, { kind: 'shield', holder: caster.seat, source: caster.seat, formId: caster.form.id, actId, key, magnitude: amount, charges: null, turns: eff.turns });
      return;
    }
    case 'status': {
      const holder = eff.target === 'self' ? caster.seat : targetSeat;
      if (holder === null) return;
      applyStatus(ctx, {
        kind: eff.status,
        holder,
        source: caster.seat,
        formId: caster.form.id,
        actId,
        key,
        magnitude: eff.magnitude + (eff.status === 'burn' ? (activeSceneRules(s)?.burnBonus ?? 0) : 0),
        charges: eff.charges ?? null,
        turns: eff.turns,
      });
      return;
    }
    case 'mana': {
      const dest = eff.to === 'self_monster' ? m : p.monsters.find((x) => x.slot !== m.slot);
      if (dest) addMana(ctx, p, dest, eff.amount, caster.form.name, false);
      return;
    }
    case 'drain_mana': {
      if (targetSeat === null) return;
      const t = player(s, targetSeat);
      const victim = t.monsters.slice().sort((a, b) => b.mana - a.mana || a.slot - b.slot)[0];
      if (!victim || victim.mana <= 0) return;
      const taken = Math.min(eff.amount, victim.mana);
      const before = victim.mana;
      victim.mana -= taken;
      emit(ctx, { type: 'RESOURCE', delta: { resource: 'mana', seat: t.seat, slot: victim.slot, requested: -eff.amount, effective: -taken, before, after: victim.mana, reason: `drenada por ${caster.form.name}` } });
      addMana(ctx, p, m, taken, `drenagem (${caster.form.name})`, false);
      return;
    }
    case 'fruits':
      changeFruits(ctx, p, eff.amount, caster.form.name);
      return;
    case 'steal_fruits': {
      if (targetSeat === null) return;
      const t = player(s, targetSeat);
      const taken = Math.min(eff.amount, t.fruits);
      if (taken <= 0) return;
      changeFruits(ctx, t, -taken, `roubadas por ${caster.form.name}`);
      changeFruits(ctx, p, taken, `roubo (${caster.form.name})`);
      return;
    }
    case 'charges': {
      const before = m.charges;
      m.charges = Math.min(eff.max, m.charges + eff.amount);
      emit(ctx, { type: 'RESOURCE', delta: { resource: 'charges', seat: p.seat, slot: m.slot, requested: eff.amount, effective: m.charges - before, before, after: m.charges, reason: caster.form.name } });
      return;
    }
    case 'extra_action':
      grantAction(ctx, caster.seat, 'ability');
      return;
    case 'convert': {
      const toEl: Element | undefined = eff.to === 'self_element' ? m.element : p.monsters.find((x) => x.slot !== m.slot)?.element;
      if (!toEl) return;
      let from: (cat: Category) => boolean = (cat) => cat !== 'fruit' && cat !== toEl;
      if (eff.from === 'target_elements') {
        if (targetSeat === null) return;
        const els = new Set(player(s, targetSeat).monsters.map((x) => x.element));
        from = (cat) => cat !== 'fruit' && cat !== toEl && els.has(cat as Element);
      }
      const cands = s.board.cells.filter((t): t is Tile => !!t && from(t.cat));
      ctx.rng.shuffle(cands);
      const chosen = cands.slice(0, eff.count);
      for (const t of chosen) {
        t.cat = toEl;
        ctx.touched.add(t.id);
      }
      if (chosen.length > 0) emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'convert' });
      return;
    }
    case 'collect': {
      const cells = eff.shape === 'region' ? pickRegion(ctx, m.element, eff.w, eff.h, 'densest_self') : pickBestLine(ctx, m.element);
      removeCells(ctx, cells, 'collect', p);
      return;
    }
    case 'destroy_region': {
      const cells = pickRegion(ctx, m.element, eff.w, eff.h, eff.select);
      const selfTiles = cells.filter((i) => s.board.cells[i]?.cat === m.element).length;
      removeCells(ctx, cells, 'destroy', null);
      const dmg = selfTiles * eff.dmgPerSelfTile;
      if (dmg > 0 && targetSeat !== null) dealDamage(ctx, { source: caster.seat, target: targetSeat, amount: dmg, kind: 'ability', label: caster.form.name });
      return;
    }
    case 'freeze': {
      const cands = s.board.cells.filter((t): t is Tile => !!t && !t.frozen);
      ctx.rng.shuffle(cands);
      for (const t of cands.slice(0, eff.count)) {
        t.frozen = { sourceSeat: caster.seat, activationId: actId ?? '', untilTurn: p.ownTurnNo + eff.turns };
        link(ctx, actId, `f:${t.id}`);
      }
      emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'freeze' });
      return;
    }
    case 'plant': {
      const cands = s.board.cells.filter((t): t is Tile => !!t && !t.marker);
      ctx.rng.shuffle(cands);
      for (const t of cands.slice(0, eff.count)) {
        t.marker = { kind: 'spore', ownerSeat: caster.seat, activationId: actId ?? '', untilTurn: p.ownTurnNo + eff.turns };
        link(ctx, actId, `m:${t.id}`);
      }
      emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'plant' });
      return;
    }
    case 'purify_target_buffs': {
      if (targetSeat === null) return;
      const buffs = s.statuses.filter((st) => st.holderSeat === targetSeat && isBuff(st.kind)).reverse();
      for (const st of buffs.slice(0, eff.count)) endStatus(ctx, st, 'purified');
      return;
    }
    case 'retaliate':
      if (attackerSeat !== null && !player(s, attackerSeat).eliminated) {
        dealDamage(ctx, { source: caster.seat, target: attackerSeat, amount: eff.amount, kind: 'retaliation', label: caster.form.name });
      }
      return;
    case 'chance': {
      const roll = ctx.rng.next();
      emit(ctx, { type: 'RNG_ROLL', purpose: `${caster.form.id}:chance`, value: Math.round(roll * 10000) / 10000, threshold: eff.p });
      if (roll < eff.p) runEffects(ctx, caster, eff.then, targetSeat, attackerSeat);
      return;
    }
  }
}

function pickRegion(ctx: Ctx, el: Element, w: number, h: number, select: 'densest_self' | 'random'): number[] {
  const b = ctx.s.board;
  const W = Math.min(w, b.cols);
  const H = Math.min(h, b.rows);
  const anchors: { r: number; c: number; score: number }[] = [];
  for (let r = 0; r + H <= b.rows; r++) {
    for (let c = 0; c + W <= b.cols; c++) {
      let score = 0;
      for (let y = r; y < r + H; y++) for (let x = c; x < c + W; x++) if (b.cells[y * b.cols + x]?.cat === el) score++;
      anchors.push({ r, c, score });
    }
  }
  let chosen = anchors[0]!;
  if (select === 'random') chosen = ctx.rng.pick(anchors);
  else for (const a of anchors) if (a.score > chosen.score) chosen = a;
  const cells: number[] = [];
  for (let y = chosen.r; y < chosen.r + H; y++) for (let x = chosen.c; x < chosen.c + W; x++) cells.push(y * b.cols + x);
  return cells;
}

function pickBestLine(ctx: Ctx, el: Element): number[] {
  const b = ctx.s.board;
  let best: number[] = [];
  let bestScore = -1;
  for (let r = 0; r < b.rows; r++) {
    const cells = Array.from({ length: b.cols }, (_, c) => r * b.cols + c);
    const score = cells.filter((i) => b.cells[i]?.cat === el).length;
    if (score > bestScore) {
      best = cells;
      bestScore = score;
    }
  }
  for (let c = 0; c < b.cols; c++) {
    const cells = Array.from({ length: b.rows }, (_, r) => r * b.cols + c);
    const score = cells.filter((i) => b.cells[i]?.cat === el).length;
    if (score > bestScore) {
      best = cells;
      bestScore = score;
    }
  }
  return best;
}

/** Remove células por coleta (credita ao dono, sem bônus de combinação) ou destruição (sem crédito); aplica gravidade. */
function removeCells(ctx: Ctx, cells: number[], reason: 'collect' | 'destroy', creditTo: PlayerState | null): void {
  const s = ctx.s;
  const ids: number[] = [];
  const counts = new Map<Category, number>();
  for (const i of cells) {
    const t = s.board.cells[i];
    if (!t) continue;
    ids.push(t.id);
    counts.set(t.cat, (counts.get(t.cat) ?? 0) + 1);
    if (t.frozen) removeTileMods(ctx, t, 'frozen');
    if (t.marker) removeTileMods(ctx, t, 'marker');
    s.board.cells[i] = null;
  }
  emit(ctx, { type: 'TILES_REMOVED', tiles: ids, reason });
  if (creditTo) {
    for (const [cat, n] of [...counts.entries()].sort()) creditTiles(ctx, creditTo, cat, n, 'coleta por habilidade');
  }
  applyGravity(s.board);
  s.nextTileId = refill(s.board, ctx.rng, fruitWeightOf(s), s.nextTileId);
  emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'gravity' });
  enqueueReadyPrimaries(ctx, ctx.s.turn.seat);
}

function removeTileMods(ctx: Ctx, t: Tile, which: 'frozen' | 'marker'): void {
  if (which === 'frozen' && t.frozen) {
    const act = t.frozen.activationId;
    delete t.frozen;
    unlink(ctx, act, `f:${t.id}`);
  }
  if (which === 'marker' && t.marker) {
    const act = t.marker.activationId;
    delete t.marker;
    unlink(ctx, act, `m:${t.id}`);
  }
}

// ---------------------------------------------------------------------------
// Dano, cura e status
// ---------------------------------------------------------------------------

function runDamageEffect(ctx: Ctx, caster: Caster, eff: DamageEffect, targetSeat: number | null, attackerSeat: number | null, amplify: number): void {
  const s = ctx.s;
  const p = player(s, caster.seat);
  const m = p.monsters[caster.slot]!;
  let mainTarget = eff.target === 'attacker' ? attackerSeat : targetSeat;
  if (mainTarget === null || player(s, mainTarget).eliminated) mainTarget = eff.target === 'attacker' ? null : resolveTarget(s, caster.seat);
  if (mainTarget === null) return;

  let base = eff.amount;
  if (eff.randomRange) {
    base = ctx.rng.int(eff.randomRange[0], eff.randomRange[1]);
    emit(ctx, { type: 'RNG_ROLL', purpose: `${caster.form.id}:dano`, value: base, threshold: null });
  }
  if (eff.perCharge && m.charges > 0) {
    base += eff.perCharge * m.charges;
    const before = m.charges;
    m.charges = 0;
    emit(ctx, { type: 'RESOURCE', delta: { resource: 'charges', seat: p.seat, slot: m.slot, requested: -before, effective: -before, before, after: 0, reason: 'consumidas pela primária' } });
  }
  if (eff.perMarker) {
    const own = s.board.cells.filter((t): t is Tile => !!t && t.marker?.ownerSeat === caster.seat && t.marker.kind === eff.perMarker!.marker);
    base += own.length * eff.perMarker.amount;
    for (const t of own) removeTileMods(ctx, t, 'marker');
    if (own.length > 0) emit(ctx, { type: 'BOARD', tiles: boardView(s.board), reason: 'plant' });
  }
  if (eff.bonusIfTarget) {
    const want = eff.bonusIfTarget.status;
    const has = s.statuses.some((st) => st.holderSeat === mainTarget && (want === 'any_buff' ? isBuff(st.kind) : st.kind === want));
    if (has) base += eff.bonusIfTarget.amount;
  }
  base += amplify;

  const hits = Math.max(1, eff.hits ?? 1);
  if (hits === 1) {
    dealDamage(ctx, { source: caster.seat, target: mainTarget, amount: base, kind: 'ability', label: caster.form.name });
    return;
  }
  // Golpes múltiplos: base é por golpe; em FFA/2x2 encadeiam entre inimigos vivos a partir do alvo.
  const chain = [mainTarget, ...s.order.filter((x) => x !== mainTarget && !player(s, x).eliminated && areEnemies(s, caster.seat, x))];
  for (let i = 0; i < hits; i++) {
    if (finished(ctx)) return;
    const living = chain.filter((x) => !player(s, x).eliminated);
    if (living.length === 0) return;
    dealDamage(ctx, { source: caster.seat, target: living[i % living.length]!, amount: base, kind: 'ability', label: `${caster.form.name} (golpe ${i + 1})` });
  }
}

interface DamageInput {
  source: number;
  target: number;
  amount: number;
  kind: DamageKind;
  label: string;
}

/**
 * Ordem: base -> amplificadores do alvo (maldição/vulnerável) -> evasão -> mitigação -> escudo -> vida
 * -> reflexão (espinhos, não reflete reflexo) -> gatilhos de dano recebido -> eliminação.
 * A vida é do jogador: o dano é aplicado uma única vez à vida compartilhada.
 */
function dealDamage(ctx: Ctx, d: DamageInput): void {
  const s = ctx.s;
  const t = player(s, d.target);
  if (t.eliminated || d.amount <= 0) return;
  const requested = d.amount;
  let amt = requested;
  const direct = d.kind === 'ability' || d.kind === 'bonus';
  if (direct) {
    const pct = s.statuses
      .filter((st) => st.holderSeat === d.target && (st.kind === 'curse' || st.kind === 'vulnerable'))
      .reduce((acc, st) => acc + st.magnitude, 0);
    if (pct > 0) amt = Math.floor((amt * (100 + pct)) / 100);
  }
  let mitigated = 0;
  if (d.kind === 'ability') {
    const ev = s.statuses.find((st) => st.holderSeat === d.target && st.kind === 'evasion');
    if (ev) {
      mitigated = amt;
      amt = 0;
      consumeCharge(ctx, ev);
    }
  }
  if (direct && amt > 0) {
    const mit = s.statuses.find((st) => st.holderSeat === d.target && st.kind === 'mitigation');
    if (mit) {
      const red = Math.min(amt, mit.magnitude);
      amt -= red;
      mitigated += red;
      consumeCharge(ctx, mit);
    }
  }
  let absorbed = 0;
  const sh = s.statuses.find((st) => st.holderSeat === d.target && st.kind === 'shield');
  if (sh && amt > 0) {
    absorbed = Math.min(amt, sh.magnitude);
    sh.magnitude -= absorbed;
    amt -= absorbed;
    t.stats.shieldAbsorbed += absorbed;
    if (sh.magnitude <= 0) endStatus(ctx, sh, 'consumed');
  }
  const applied = Math.min(t.hp, amt);
  t.hp -= applied;
  t.stats.damageTaken += applied;
  if (d.source !== d.target) player(s, d.source).stats.damageDealt += applied;
  emit(ctx, { type: 'DAMAGE', source: d.source, target: d.target, requested, mitigated, absorbed, applied, kind: d.kind, label: d.label });

  const landed = applied + absorbed;
  if (d.kind === 'ability' && landed > 0 && d.source !== d.target) {
    const th = s.statuses.find((st) => st.holderSeat === d.target && st.kind === 'thorns');
    if (th) {
      const back = Math.floor((landed * th.magnitude) / 100);
      consumeCharge(ctx, th);
      if (back > 0) dealDamage(ctx, { source: d.target, target: d.source, amount: back, kind: 'reflect', label: 'Espinhos' });
    }
  }
  if (direct && landed > 0 && areEnemies(s, d.source, d.target) && !t.eliminated) {
    for (const m of t.monsters) enqueueTriggers(ctx, d.target, m, (tr) => tr.on === 'damaged' && landed >= tr.minAmount, d.source, d.source);
  }
  checkEliminations(ctx);
}

function consumeCharge(ctx: Ctx, st: StatusInstance): void {
  if (st.charges === null) return;
  st.charges -= 1;
  if (st.charges <= 0) endStatus(ctx, st, 'consumed');
}

function heal(ctx: Ctx, seat: number, amount: number, label: string): void {
  const s = ctx.s;
  const p = player(s, seat);
  if (p.eliminated) return;
  const anti = s.statuses.filter((st) => st.holderSeat === seat && st.kind === 'anti_heal').reduce((a, st) => Math.max(a, st.magnitude), 0);
  const pressure = pressurePctForRound(s.config, s.turn.round);
  if (amount > 0) amount += activeSceneRules(s)?.healBonus ?? 0;
  const requested = Math.floor((amount * (100 - anti) * pressure) / 10000);
  const effective = Math.max(0, Math.min(requested, p.maxHp - p.hp));
  p.hp += effective;
  p.stats.healed += effective;
  emit(ctx, { type: 'HEAL', seat, requested: amount, effective, wasted: amount - effective, label });
}

export function hasActiveStatus(s: MatchState, seat: number, kind: StatusKind): boolean {
  return s.statuses.some((st) => st.holderSeat === seat && st.kind === kind);
}

interface StatusInput {
  kind: StatusKind;
  holder: number;
  source: number;
  formId: string | null;
  actId: string | null;
  key: string | null;
  magnitude: number;
  charges: number | null;
  turns: number;
}

const CC_RULE_KINDS: ReadonlySet<StatusKind> = new Set(['mana_block', 'silence']);
const MAX_POLICY: ReadonlySet<StatusKind> = new Set(['curse', 'vulnerable', 'anti_heal', 'shield', 'regen', 'mitigation', 'thorns', 'evasion', 'amplify']);

function applyStatus(ctx: Ctx, input: StatusInput): void {
  const s = ctx.s;
  const holder = player(s, input.holder);
  if (holder.eliminated) return;
  const atStart = ctx.inTurnStart && s.turn.seat === input.holder;
  const nextTurn = holder.ownTurnNo + 1;

  if (input.kind === 'action_loss') {
    // [R] No máximo 1 ação removida por turno do alvo; proteção no turno próprio seguinte.
    if (s.statuses.some((st) => st.holderSeat === input.holder && st.kind === 'action_loss' && st.lastCoveredTurn === nextTurn)) {
      emit(ctx, { type: 'CONTROL_BLOCKED', target: input.holder, kind: 'action_loss', reason: 'já há redução pendente para este turno' });
      return;
    }
    if (holder.lastActionLossTurn === nextTurn - 1) {
      emit(ctx, { type: 'CONTROL_BLOCKED', target: input.holder, kind: 'action_loss', reason: 'proteção pós-controle' });
      return;
    }
    pushStatus(ctx, { ...input, magnitude: 1 }, nextTurn, holder.ownTurnNo, false);
    return;
  }
  if (CC_RULE_KINDS.has(input.kind)) {
    const k = input.kind as 'mana_block' | 'silence';
    if (hasActiveStatus(s, input.holder, k)) {
      emit(ctx, { type: 'CONTROL_BLOCKED', target: input.holder, kind: k, reason: 'efeito equivalente já ativo' });
      return;
    }
    if (holder.protectedUntil[k] >= nextTurn) {
      emit(ctx, { type: 'CONTROL_BLOCKED', target: input.holder, kind: k, reason: 'proteção pós-controle' });
      return;
    }
  }
  if (MAX_POLICY.has(input.kind)) {
    const existing = s.statuses.find((st) => st.holderSeat === input.holder && st.kind === input.kind);
    if (existing) {
      if (existing.magnitude >= input.magnitude) {
        emit(ctx, { type: 'CONTROL_BLOCKED', target: input.holder, kind: input.kind, reason: 'efeito igual ou maior já ativo' });
        return;
      }
      endStatus(ctx, existing, 'replaced');
    }
  }
  const last = atStart ? holder.ownTurnNo + input.turns - 1 : holder.ownTurnNo + input.turns;
  pushStatus(ctx, input, last, holder.ownTurnNo, atStart);
  if (atStart && (input.kind === 'regen' || input.kind === 'poison')) {
    const st = s.statuses[s.statuses.length - 1]!;
    tickStatus(ctx, st);
  }
}

function pushStatus(ctx: Ctx, input: StatusInput, lastCoveredTurn: number, appliedAtTurn: number, atStart: boolean): void {
  const st: StatusInstance = {
    id: newId(ctx, 's'),
    kind: input.kind,
    holderSeat: input.holder,
    sourceSeat: input.source,
    sourceFormId: input.formId,
    activationId: input.actId,
    abilityKey: input.key,
    magnitude: input.magnitude,
    charges: input.charges,
    lastCoveredTurn,
    appliedAtTurn,
    appliedAtTurnStart: atStart,
  };
  ctx.s.statuses.push(st);
  link(ctx, input.actId, st.id);
  emit(ctx, {
    type: 'STATUS_APPLIED',
    status: {
      id: st.id,
      kind: st.kind,
      holderSeat: st.holderSeat,
      sourceSeat: st.sourceSeat,
      sourceFormId: st.sourceFormId,
      magnitude: st.magnitude,
      charges: st.charges,
      lastCoveredTurn: st.lastCoveredTurn,
    },
  });
}

function endStatus(ctx: Ctx, st: StatusInstance, reason: 'expired' | 'consumed' | 'purified' | 'replaced' | 'eliminated'): void {
  const idx = ctx.s.statuses.indexOf(st);
  if (idx < 0) return;
  ctx.s.statuses.splice(idx, 1);
  if (st.kind === 'mana_block' || st.kind === 'silence') {
    const holder = player(ctx.s, st.holderSeat);
    holder.protectedUntil[st.kind] = Math.max(holder.protectedUntil[st.kind], holder.ownTurnNo + 1);
  }
  emit(ctx, { type: 'STATUS_ENDED', statusId: st.id, kind: st.kind, seat: st.holderSeat, reason });
  unlink(ctx, st.activationId, st.id);
}

// ---------------------------------------------------------------------------
// Evolução
// ---------------------------------------------------------------------------

function evolveMonster(ctx: Ctx, p: PlayerState, m: MonsterState): void {
  const from = formOf(ctx.catalog, m.formId);
  const to = formOf(ctx.catalog, from.evolvesTo!);
  m.formId = to.id;
  m.stage = 2;
  m.element = to.element;
  // Preserva estado/recarga por família de habilidade; nunca encurta recarga em curso.
  for (const def of to.abilities) {
    const rt = m.abilities.find((a) => a.key === def.key);
    if (rt) rt.cooldownTurns = def.cooldown;
    else m.abilities.push(makeRuntime(def));
  }
  // Mana preservada; teto de armazenamento reavaliado sem descartar silenciosamente.
  const cap = manaCap(ctx.s.config, to);
  if (m.mana > cap) {
    const before = m.mana;
    m.mana = cap;
    emit(ctx, { type: 'RESOURCE', delta: { resource: 'mana', seat: p.seat, slot: m.slot, requested: 0, effective: cap - before, before, after: cap, reason: 'teto após evolução' } });
  }
  p.stats.evolutions += 1;
  if (p.stats.firstEvolutionRound === null) p.stats.firstEvolutionRound = ctx.s.turn.round;
  emit(ctx, { type: 'EVOLVED', seat: p.seat, slot: m.slot, from: from.id, to: to.id });
}

// ---------------------------------------------------------------------------
// Projeção pública (sem RNG/semente)
// ---------------------------------------------------------------------------

export type PublicMatchView = Omit<MatchState, 'rng'> & { pressurePct: number };

export function publicView(s: MatchState): PublicMatchView {
  const { rng: _secret, ...rest } = s;
  void _secret;
  return { ...structuredClone(rest), pressurePct: pressurePctForRound(s.config, s.turn.round) };
}

// ---------------------------------------------------------------------------
// Enumeração de intenções legais (UI e ferramentas de QA). Não decide nada: apenas lista regras.
// ---------------------------------------------------------------------------

export interface LegalSummary {
  swaps: [Coord, Coord][];
  evolve: number[];
  boost: number[];
  /** Motivo de indisponibilidade de evolução/reforço por slot (para a interface). */
  blocked: Record<number, { evolve: string | null; boost: string | null }>;
}

export function legalSummary(s: MatchState, seat: number, catalog: Catalog): LegalSummary {
  const out: LegalSummary = { swaps: [], evolve: [], boost: [], blocked: {} };
  const p = s.players[seat];
  if (!p) return out;
  const notMyTurn = s.phase !== 'awaiting_action' ? 'partida encerrada' : s.turn.seat !== seat ? 'turno de outro jogador' : p.eliminated ? 'eliminado' : p.actions.available <= 0 ? 'sem ações' : null;
  for (const m of p.monsters) {
    const f = formOf(catalog, m.formId);
    let ev: string | null = notMyTurn;
    if (!ev && m.stage !== 1) ev = 'já evoluído';
    if (!ev && !f.evolvesTo) ev = 'sem evolução';
    if (!ev && p.fruits < s.config.evolveCost) ev = `faltam ${s.config.evolveCost - p.fruits} frutas`;
    let bo: string | null = notMyTurn;
    if (!bo && m.stage !== 2) bo = 'somente forma evoluída';
    if (!bo && p.fruits < s.config.boostCost) bo = `faltam ${s.config.boostCost - p.fruits} frutas`;
    out.blocked[m.slot] = { evolve: ev, boost: bo };
    if (!ev) out.evolve.push(m.slot);
    if (!bo) out.boost.push(m.slot);
  }
  if (!notMyTurn) {
    for (let r = 0; r < s.board.rows; r++) {
      for (let c = 0; c < s.board.cols; c++) {
        for (const b of [
          { r, c: c + 1 },
          { r: r + 1, c },
        ]) {
          if (b.r < s.board.rows && b.c < s.board.cols && checkSwap(s.board, { r, c }, b) === 'OK') out.swaps.push([{ r, c }, b]);
        }
      }
    }
  }
  return out;
}
