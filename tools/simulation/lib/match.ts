/**
 * Execução headless de uma partida com o MESMO motor e catálogo do servidor (sem motor simplificado).
 * Produz um registro de métricas reproduzível (semente + equipes + estratégias + configuração).
 */
import { CATALOG } from '@mm/content';
import {
  DEFAULT_CONFIG,
  MODES,
  Rng,
  createMatch,
  legalSummary,
  publicView,
  resolveAction,
  resolveSystem,
  rngFromSeed,
  seedFromString,
  validateSelections,
  type Catalog,
  type GameEvent,
  type Intent,
  type MatchConfig,
  type MatchState,
  type Mode,
} from '@mm/engine';
import { STRATEGIES, type Decision } from './strategies.ts';

export interface SimMatchSpec {
  id: string;
  mode: Mode;
  /** Formas base por assento. */
  teams: string[][];
  /** Estratégia por assento. */
  strategies: string[];
  seed: string;
  firstSeat: number;
  config?: Partial<MatchConfig>;
}

export interface SeatRecord {
  seat: number;
  team: number;
  strategy: string;
  forms: string[];
  won: boolean;
  hpEnd: number;
  maxHp: number;
  eliminatedRound: number | null;
  eliminatedReason: string | null;
  firstEvolutionRound: number | null;
  secondEvolutionRound: number | null;
  /** Rodada em que perdeu 25% / 50% da vida inicial (null se nunca). */
  lost25Round: number | null;
  lost50Round: number | null;
  firstPrimaryRound: number | null;
  stats: MatchState['players'][number]['stats'];
  primariesByForm: Record<string, number>;
  triggeredByForm: Record<string, number>;
  manualActions: number;
  maxManualInTurn: number;
  turnsUnderCc: number;
}

export interface MatchRecord {
  spec: SimMatchSpec;
  rounds: number;
  globalTurns: number;
  steps: number;
  result: { winners: number[]; winningTeam: number | null; draw: boolean; reason: string } | null;
  seats: SeatRecord[];
  /** Maior dano aplicado a um único alvo por uma única ação raiz (cadeia completa). */
  maxRootDamage: number;
  rootDamages: number[];
  /** Cadeias > 40 PV nas rodadas 1–2. */
  earlyBigChains: number;
  /** Eliminações de quem estava com vida ≥ 90% no início do turno do atacante (sem reação). */
  killsFromNearFull: number;
  /** Eliminações nas rodadas 1–2. */
  earlyKills: number;
  capHits: number;
  shuffles: number;
  timeouts: number;
  incidents: string[];
  /** Intenções de estratégia rejeitadas pelo motor (deve ser 0: legalSummary ≠ motor seria bug). */
  rejected: { reason: string; intent: string }[];
  stepLimitHit: boolean;
  finalHash: string;
  durationMs: number;
}

/** Hash FNV-1a 32 bits de um JSON estável (para verificação de determinismo/replay). */
export function hashState(s: MatchState): string {
  const json = JSON.stringify({ b: s.board, p: s.players, t: s.turn, r: s.result, st: s.statuses, v: s.stateVersion });
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Sorteia equipes válidas para o modo (regras reais de seleção do servidor). */
export function randomTeams(mode: Mode, rng: Rng, catalog: Catalog = CATALOG, firstTeam?: string[]): string[][] {
  const n = MODES[mode].players;
  for (let attempt = 0; attempt < 500; attempt++) {
    const teams: string[][] = [];
    const used = new Set<string>();
    if (firstTeam) {
      teams.push(firstTeam);
      for (const id of firstTeam) used.add(catalog.forms[id]!.familyId);
    }
    while (teams.length < n) {
      const pool = rng.shuffle(catalog.baseFormIds.filter((id) => !used.has(catalog.forms[id]!.familyId)));
      const a = pool[0]!;
      const b = pool.find((id) => catalog.forms[id]!.element !== catalog.forms[a]!.element && catalog.forms[id]!.familyId !== catalog.forms[a]!.familyId);
      if (!b) break;
      teams.push([a, b]);
      used.add(catalog.forms[a]!.familyId);
      used.add(catalog.forms[b]!.familyId);
    }
    if (teams.length !== n) continue;
    const picks = new Map(teams.map((t, i) => [i, t] as const));
    if (validateSelections(catalog, { mode, pickMode: 'free', allowDuplicates: false }, picks).length === 0) return teams;
  }
  throw new Error(`não foi possível sortear equipes válidas para ${mode}`);
}

/** Todas as duplas iniciais válidas (2 formas base de elementos diferentes), sem ordem de slots. */
export function allValidPairs(catalog: Catalog = CATALOG): string[][] {
  const ids = catalog.baseFormIds;
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = catalog.forms[ids[i]!]!;
      const b = catalog.forms[ids[j]!]!;
      if (a.element !== b.element && a.familyId !== b.familyId) out.push([a.id, b.id]);
    }
  }
  return out;
}

const describeIntent = (d: Decision) => JSON.stringify(d);

export function playMatch(spec: SimMatchSpec, catalog: Catalog = CATALOG): MatchRecord {
  const t0 = performance.now();
  const config: MatchConfig = { ...DEFAULT_CONFIG, mode: spec.mode, ...spec.config };
  const seedWords = seedFromString(spec.seed);
  let { state } = createMatch({ matchId: spec.id, config, seats: spec.teams.map((formIds, seat) => ({ seat, formIds })), firstSeat: spec.firstSeat }, catalog, seedWords);
  // RNG das estratégias: derivado da semente, mas um fluxo separado do RNG de combate.
  const stratRng = new Rng(rngFromSeed(seedFromString(`strategy:${spec.seed}`)));

  const n = spec.teams.length;
  const seats: SeatRecord[] = state.players.map((p) => ({
    seat: p.seat,
    team: p.team,
    strategy: spec.strategies[p.seat]!,
    forms: spec.teams[p.seat]!,
    won: false,
    hpEnd: p.hp,
    maxHp: p.maxHp,
    eliminatedRound: null,
    eliminatedReason: null,
    firstEvolutionRound: null,
    secondEvolutionRound: null,
    lost25Round: null,
    lost50Round: null,
    firstPrimaryRound: null,
    stats: p.stats,
    primariesByForm: {},
    triggeredByForm: {},
    manualActions: 0,
    maxManualInTurn: 0,
    turnsUnderCc: 0,
  }));
  const rec: MatchRecord = {
    spec,
    rounds: 0,
    globalTurns: 0,
    steps: 0,
    result: null,
    seats,
    maxRootDamage: 0,
    rootDamages: [],
    earlyBigChains: 0,
    killsFromNearFull: 0,
    earlyKills: 0,
    capHits: 0,
    shuffles: 0,
    timeouts: 0,
    incidents: [],
    rejected: [],
    stepLimitHit: false,
    finalHash: '',
    durationMs: 0,
  };

  const maxSteps = config.maxRounds * n * (config.maxManualActionsPerTurn + 8) + 100;
  let targetedTurn = -1;
  let turnStartHp = state.players.map((p) => p.hp);
  let lastTurnId = state.turn.turnId;
  let root = 0;

  const absorb = (events: GameEvent[], before: MatchState) => {
    const round = before.turn.round;
    const perTarget = new Map<number, number>();
    for (const e of events) {
      switch (e.type) {
        case 'DAMAGE':
          perTarget.set(e.target, (perTarget.get(e.target) ?? 0) + e.applied);
          break;
        case 'PRIMARY': {
          const s = seats[e.seat]!;
          s.primariesByForm[e.formId] = (s.primariesByForm[e.formId] ?? 0) + 1;
          if (s.firstPrimaryRound === null) s.firstPrimaryRound = round;
          break;
        }
        case 'ABILITY': {
          const s = seats[e.seat]!;
          s.triggeredByForm[e.formId] = (s.triggeredByForm[e.formId] ?? 0) + 1;
          break;
        }
        case 'EVOLVED': {
          const s = seats[e.seat]!;
          if (s.firstEvolutionRound === null) s.firstEvolutionRound = round;
          else if (s.secondEvolutionRound === null) s.secondEvolutionRound = round;
          break;
        }
        case 'ACTION_CAP_REACHED':
          rec.capHits++;
          break;
        case 'SHUFFLE':
          rec.shuffles++;
          break;
        case 'TIMEOUT':
          rec.timeouts++;
          break;
        case 'CONTROL_APPLIED':
          seats[e.seat]!.turnsUnderCc++;
          break;
        case 'INCIDENT':
          rec.incidents.push(e.message);
          break;
        case 'PLAYER_ELIMINATED': {
          const s = seats[e.seat]!;
          s.eliminatedRound = round;
          s.eliminatedReason = e.reason;
          if (e.reason === 'hp') {
            if (round <= 2) rec.earlyKills++;
            const startHp = turnStartHp[e.seat] ?? 0;
            if (startHp >= 0.9 * (before.players[e.seat]!.initialMaxHp ?? before.players[e.seat]!.maxHp)) rec.killsFromNearFull++;
          }
          break;
        }
        default:
          break;
      }
    }
    for (const dmg of perTarget.values()) {
      if (dmg <= 0) continue;
      rec.rootDamages.push(dmg);
      rec.maxRootDamage = Math.max(rec.maxRootDamage, dmg);
      if (dmg > 40 && round <= 2) rec.earlyBigChains++;
    }
  };

  while (state.phase !== 'finished' && rec.steps < maxSteps) {
    rec.steps++;
    const seat = state.turn.seat;
    if (state.turn.turnId !== lastTurnId) {
      lastTurnId = state.turn.turnId;
      turnStartHp = state.players.map((p) => p.hp);
    }
    const view = publicView(state);
    const legal = legalSummary(state, seat, catalog);
    const strategy = STRATEGIES[spec.strategies[seat]!]!;
    const decision = strategy.decide({ view, seat, legal, rng: stratRng, catalog, targetedThisTurn: targetedTurn === state.turn.turnId });
    const before = state;
    root++;
    let result;
    if (decision.kind === 'wait') {
      result = resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, catalog, `sim:${root}`);
    } else {
      if (decision.kind === 'set_target') targetedTurn = state.turn.turnId;
      result = resolveAction(state, seat, decision as Intent, catalog, `sim:${root}`);
      if (!result.ok) {
        rec.rejected.push({ reason: result.reason ?? '?', intent: describeIntent(decision) });
        // Evita laço: trata como prazo vencido.
        result = resolveSystem(state, { kind: 'timeout', windowId: state.window.id }, catalog, `sim:${root}:fallback`);
      } else if (decision.kind === 'swap' || decision.kind === 'evolve' || decision.kind === 'boost') {
        const s = seats[seat]!;
        s.manualActions++;
        s.maxManualInTurn = Math.max(s.maxManualInTurn, result.state.turn.turnId === before.turn.turnId ? result.state.players[seat]!.actions.manualThisTurn : before.players[seat]!.actions.manualThisTurn + 1);
      }
    }
    if (!result.ok) {
      rec.incidents.push(`sistema rejeitou: ${result.reason}`);
      break;
    }
    absorb(result.events, before);
    state = result.state;
    for (const p of state.players) {
      const s = seats[p.seat]!;
      const lost = p.initialMaxHp - p.hp;
      if (s.lost25Round === null && lost >= 0.25 * p.initialMaxHp) s.lost25Round = state.turn.round;
      if (s.lost50Round === null && lost >= 0.5 * p.initialMaxHp) s.lost50Round = state.turn.round;
    }
  }

  rec.stepLimitHit = state.phase !== 'finished';
  rec.rounds = state.turn.round;
  rec.globalTurns = state.turn.globalTurn;
  rec.result = state.result ? { ...state.result } : null;
  for (const p of state.players) {
    const s = seats[p.seat]!;
    s.hpEnd = p.hp;
    s.maxHp = p.maxHp;
    s.stats = structuredClone(p.stats);
    s.won = !!state.result && state.result.winners.includes(p.seat);
  }
  rec.finalHash = hashState(state);
  rec.durationMs = performance.now() - t0;
  return rec;
}
