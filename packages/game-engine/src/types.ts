import type { SceneSpec } from './scene.ts';
/**
 * Tipos centrais do motor do Match Monsters.
 * O motor é puro: não depende de DOM, rede, relógio de parede, áudio ou banco.
 */

export const ELEMENTS = ['fire', 'water', 'earth', 'electric', 'psychic'] as const;
export type Element = (typeof ELEMENTS)[number];
export type Category = Element | 'fruit';
export const CATEGORIES: readonly Category[] = [...ELEMENTS, 'fruit'];

export interface Coord {
  r: number;
  c: number;
}

/** Modificadores de peça. Pertencem à peça (movem-se com ela na gravidade). */
export interface FrozenMod {
  /** Assento que congelou. */
  sourceSeat: number;
  activationId: string;
  /** Descongela ao fim do turno próprio `untilTurn` do assento de origem. */
  untilTurn: number;
}

export interface MarkerMod {
  kind: 'spore';
  ownerSeat: number;
  activationId: string;
  /** Expira ao fim do turno próprio `untilTurn` do dono. */
  untilTurn: number;
}

export interface Tile {
  id: number;
  cat: Category;
  frozen?: FrozenMod;
  marker?: MarkerMod;
}

/** Tabuleiro em ordem linha-maior. Em estado estável todas as células estão preenchidas. */
export interface Board {
  rows: number;
  cols: number;
  cells: (Tile | null)[];
}

// ---------------------------------------------------------------------------
// Conteúdo (schema de monstros) — fonte única de verdade para motor e UI.
// ---------------------------------------------------------------------------

export type StatusKind =
  | 'shield'
  | 'regen'
  | 'poison'
  | 'burn'
  | 'curse'
  | 'vulnerable'
  | 'anti_heal'
  | 'mana_block'
  | 'silence'
  | 'action_loss'
  | 'amplify'
  | 'mitigation'
  | 'thorns'
  | 'evasion';

export type DamageEffect = {
  k: 'damage';
  /** Dano base fixo. */
  amount: number;
  /** Se presente, dano base sorteado uniformemente em [min, max] (RNG de combate). */
  randomRange?: [number, number];
  /** Número de golpes; cada golpe resolve mitigação/escudo separadamente. Em FFA/2x2 encadeia entre inimigos vivos. */
  hits?: number;
  target: 'target' | 'attacker';
  /** Dano adicional por carga do monstro; consome todas as cargas. */
  perCharge?: number;
  /** Dano adicional se o alvo possuir o status (ou qualquer buff). */
  bonusIfTarget?: { status: StatusKind | 'any_buff'; amount: number };
  /** Dano adicional por marcador próprio no tabuleiro; consome os marcadores. */
  perMarker?: { marker: 'spore'; amount: number };
};

export type Effect =
  | DamageEffect
  | { k: 'heal'; amount: number }
  | { k: 'shield'; amount: number; turns: number }
  | {
      k: 'status';
      status: StatusKind;
      target: 'target' | 'self';
      magnitude: number;
      turns: number;
      charges?: number;
    }
  | { k: 'mana'; amount: number; to: 'self_monster' | 'ally_monster' }
  | { k: 'drain_mana'; amount: number }
  | { k: 'fruits'; amount: number }
  | { k: 'steal_fruits'; amount: number }
  | { k: 'charges'; amount: number; max: number }
  | { k: 'extra_action'; amount: 1 }
  | {
      k: 'convert';
      count: number;
      to: 'self_element' | 'ally_element';
      from: 'any_other' | 'target_elements';
    }
  | { k: 'collect'; shape: 'region'; w: number; h: number }
  | { k: 'collect'; shape: 'best_line' }
  | { k: 'destroy_region'; w: number; h: number; select: 'densest_self' | 'random'; dmgPerSelfTile: number }
  | { k: 'freeze'; count: number; turns: number }
  | { k: 'plant'; marker: 'spore'; count: number; turns: number }
  | { k: 'purify_target_buffs'; count: number }
  | { k: 'retaliate'; amount: number }
  | { k: 'chance'; p: number; then: Effect[] };

export type EffectKind = Effect['k'];

export type Trigger =
  | { on: 'primary' }
  | { on: 'turn_start' }
  | { on: 'match'; element: Category | 'self' | 'any'; minLine: number }
  | { on: 'cascade'; minDepth: number }
  | { on: 'damaged'; minAmount: number };

export interface PrimaryDef {
  name: string;
  manaCost: number;
  /** Primária convencional: somente efeitos de dano (dano direto positivo obrigatório). */
  effects: DamageEffect[];
}

export interface TriggeredDef {
  /** Chave de família: preservada entre forma base e evoluída (mesma recarga/estado). */
  key: string;
  name: string;
  kind: 'secondary' | 'passive';
  trigger: Trigger;
  /** Recarga pós-efeito em turnos próprios COMPLETOS. Sempre > 0. */
  cooldown: number;
  effects: Effect[];
}

export type Role =
  | 'atacante'
  | 'pesado'
  | 'rapido'
  | 'suporte'
  | 'curandeiro'
  | 'defensor'
  | 'controlador'
  | 'manipulador'
  | 'acumulador'
  | 'economia'
  | 'combador'
  | 'marcador'
  | 'inibidor'
  | 'risco';

export type BodyShape =
  | 'salamander'
  | 'blob'
  | 'cat'
  | 'lizard'
  | 'drake'
  | 'rabbit'
  | 'fish'
  | 'octopus'
  | 'turtle'
  | 'droplet'
  | 'golem'
  | 'sprout'
  | 'mushroom'
  | 'orb'
  | 'ghost'
  | 'bird'
  | 'serpent'
  | 'bat';

export type ArtFeature =
  | 'horns'
  | 'ears'
  | 'long_ears'
  | 'fins'
  | 'tentacles'
  | 'leaves'
  | 'crystals'
  | 'flame_crest'
  | 'spikes'
  | 'shell'
  | 'antenna'
  | 'bolts'
  | 'halo'
  | 'third_eye'
  | 'wings'
  | 'crown'
  | 'tail_flame'
  | 'cap'
  | 'stars'
  | 'mist'
  | 'armor'
  | 'claws'
  | 'coil';

export interface ArtSpec {
  body: BodyShape;
  main: string;
  accent: string;
  dark: string;
  features: ArtFeature[];
  eyes: 'round' | 'sharp' | 'sleepy' | 'single' | 'triple';
}

export interface FormDef {
  id: string;
  speciesId: string;
  /** Família evolutiva (exclusividade no clássico usa a família, não o ID da forma). */
  familyId: string;
  name: string;
  element: Element;
  stage: 1 | 2;
  evolvesTo?: string;
  evolvesFrom?: string;
  roles: Role[];
  flavor: string;
  art: ArtSpec;
  primary: PrimaryDef;
  abilities: TriggeredDef[];
}

export interface Catalog {
  version: string;
  forms: Record<string, FormDef>;
  /** IDs das formas base selecionáveis, em ordem estável. */
  baseFormIds: string[];
}

// ---------------------------------------------------------------------------
// Configuração de partida
// ---------------------------------------------------------------------------

export type Mode = 'duel' | 'ffa3' | 'ffa4' | 'team2v2' | 'ffa5' | 'ffa6' | 'team3v3';
export type BonusRule = 'normal' | 'match_bonus';
export type TimeoutPolicy = 'consume_one' | 'end_turn';

export interface MatchConfig {
  mode: Mode;
  bonusRule: BonusRule;
  /** Duração de cada janela de ação em ms; null = sem limite (somente sala privada). */
  actionWindowMs: number | null;
  timeoutPolicy: TimeoutPolicy;
  boardRows: number;
  boardCols: number;
  /** Peso de frutas no spawn (0..1); o restante é dividido igualmente entre os 5 elementos. */
  fruitWeight: number;
  baseHp: number;
  /** Bônus de vida (máx e inicial) do segundo jogador no duelo. */
  duelSecondPlayerHpBonus: number;
  actionCapacity: number;
  fruitCap: number;
  evolveCost: number;
  boostCost: number;
  boostMana: number;
  /** Teto de ações manuais por turno (antistalling de turno infinito). */
  maxManualActionsPerTurn: number;
  /** Ativações primárias máximas por monstro por ação raiz (guarda econômica). */
  maxPrimaryPerMonsterPerAction: number;
  /** Mana armazenável = custo * manaStorageFactor. */
  manaStorageFactor: number;
  /** Pressão de arena: a partir desta rodada, cura e novos escudos perdem efetividade. */
  pressureStartRound: number;
  pressureStepPct: number;
  /** Limite de rodadas completas; ao fim, desempate por proporção de vida. */
  maxRounds: number;
  matchBonusHeal: number;
  matchBonusDamage: number;
  /** 'scenario' (padrão nas salas): o cenário sorteado altera regras (ver scene.ts). 'classic': cenário só visual. */
  arena: 'classic' | 'scenario';
}

export const RULESET_VERSION = 'mm-rules-2.0.0-alpha.1';
export const ENGINE_VERSION = '2.0.0-alpha.1';

// ---------------------------------------------------------------------------
// Estado de partida
// ---------------------------------------------------------------------------

export type Lifecycle = 'READY' | 'RESOLVING' | 'ACTIVE' | 'COOLDOWN';

export interface AbilityRuntime {
  key: string;
  lifecycle: Lifecycle;
  activationId: string | null;
  /** IDs de efeitos persistentes vinculados (status, marcadores, congelamentos) ainda ativos. */
  linked: string[];
  cooldownTurns: number;
  cooldownRemaining: number;
  /** Número do turno próprio em andamento/último iniciado quando a recarga começou; só turnos > este contam. */
  cooldownStartedAfterTurn: number;
  activations: number;
}

export interface MonsterState {
  slot: number;
  formId: string;
  familyId: string;
  element: Element;
  stage: 1 | 2;
  mana: number;
  charges: number;
  abilities: AbilityRuntime[];
}

export interface StatusInstance {
  id: string;
  kind: StatusKind;
  holderSeat: number;
  sourceSeat: number;
  sourceFormId: string | null;
  activationId: string | null;
  abilityKey: string | null;
  magnitude: number;
  charges: number | null;
  /** Expira ao fim do turno próprio do portador com este número. */
  lastCoveredTurn: number;
  /** Número do turno próprio do portador na aplicação (ticks só em turnos posteriores, salvo aplicação no início do turno). */
  appliedAtTurn: number;
  appliedAtTurnStart: boolean;
}

export interface ActionsState {
  available: number;
  capacity: number;
  manualThisTurn: number;
  normalBonusUsed: boolean;
  matchBonusGrantsThisTurn: number;
  refusedOverflow: number;
}

export interface PlayerStats {
  damageDealt: number;
  damageTaken: number;
  healed: number;
  shieldAbsorbed: number;
  manaGained: number;
  fruitsGained: number;
  primaries: number;
  triggered: number;
  evolutions: number;
  boosts: number;
  extraActions: number;
  actionsLostToCc: number;
  timeouts: number;
  firstEvolutionRound: number | null;
}

export interface PlayerState {
  seat: number;
  team: number;
  hp: number;
  maxHp: number;
  /** Vida máxima inicial (referência do desempate por proporção). */
  initialMaxHp: number;
  fruits: number;
  actions: ActionsState;
  monsters: MonsterState[];
  eliminated: boolean;
  eliminatedReason: 'hp' | 'abandon' | 'forfeit' | null;
  ownTurnNo: number;
  targetSeat: number | null;
  /** Último turno próprio em que sofreu redução de ação (proteção no seguinte). */
  lastActionLossTurn: number;
  /** Proteção contra reaplicação de bloqueio de mana/silêncio até o fim deste turno próprio. */
  protectedUntil: { mana_block: number; silence: number };
  stats: PlayerStats;
}

export type Phase = 'awaiting_action' | 'finished';

export interface MatchResult {
  winners: number[];
  winningTeam: number | null;
  draw: boolean;
  reason: 'elimination' | 'round_limit' | 'technical' | 'abandon' | 'forfeit';
}

export interface RngState {
  s: [number, number, number, number];
}

export interface MatchState {
  matchId: string;
  engineVersion: string;
  rulesVersion: string;
  catalogVersion: string;
  config: MatchConfig;
  /** SEGREDO DO SERVIDOR — nunca enviar a clientes durante a partida. */
  rng: RngState;
  stateVersion: number;
  board: Board;
  nextTileId: number;
  nextId: number;
  players: PlayerState[];
  /** Ordem de turnos (assentos). */
  order: number[];
  turn: { seat: number; globalTurn: number; round: number; turnId: number };
  window: { id: number; seat: number };
  statuses: StatusInstance[];
  phase: Phase;
  result: MatchResult | null;
  eventSeq: number;
  incidents: string[];
  /** Cenário da partida quando `config.arena === 'scenario'` (público; sem relação com o RNG). */
  scene?: SceneSpec | null;
}

// ---------------------------------------------------------------------------
// Intenções e eventos
// ---------------------------------------------------------------------------

export type Intent =
  | { kind: 'swap'; a: Coord; b: Coord }
  | { kind: 'evolve'; slot: number }
  | { kind: 'boost'; slot: number }
  | { kind: 'set_target'; seat: number }
  | { kind: 'forfeit' };

/** Entradas de sistema (autoridade): prazo vencido e abandono. */
export type SystemInput = { kind: 'timeout'; windowId: number } | { kind: 'abandon'; seat: number };

export type MatchSource = 'natural' | 'ability';

export interface ResourceDelta {
  /** Recurso alterado. */
  resource: 'mana' | 'fruits' | 'hp' | 'charges' | 'shield' | 'actions';
  seat: number;
  slot: number | null;
  requested: number;
  effective: number;
  before: number;
  after: number;
  reason: string;
}

export type BoardTileView = [id: number, cat: Category, mod: 0 | 1 | 2 | 3, owner: number];

export type GameEvent = { id: number; root: string; cascade: number } & (
  | { type: 'TURN_STARTED'; seat: number; ownTurnNo: number; round: number; turnId: number }
  | { type: 'ACTION_SPENT'; seat: number; reason: 'swap' | 'evolve' | 'boost' | 'timeout'; available: number }
  | { type: 'SWAP'; seat: number; a: Coord; b: Coord }
  | { type: 'MATCH_FOUND'; seat: number; cat: Category; tiles: number[]; maxLine: number; size: number; source: MatchSource }
  | { type: 'TILES_REMOVED'; tiles: number[]; reason: 'match' | 'collect' | 'destroy' }
  | { type: 'BOARD'; tiles: BoardTileView[]; reason: 'swap' | 'gravity' | 'convert' | 'shuffle' | 'freeze' | 'plant' | 'init' }
  | { type: 'RESOURCE'; delta: ResourceDelta }
  | { type: 'EXTRA_ACTION'; seat: number; source: 'match' | 'ability'; granted: boolean; available: number }
  | { type: 'MATCH_BONUS'; seat: number; tier: 4 | 5 | 6; heal: number; damage: number }
  | { type: 'PRIMARY'; seat: number; slot: number; formId: string; name: string; manaSpent: number; targetSeat: number | null }
  | { type: 'ABILITY'; seat: number; slot: number; formId: string; key: string; name: string; activationId: string }
  | { type: 'ABILITY_BLOCKED'; seat: number; slot: number; key: string; reason: string }
  | { type: 'DAMAGE'; source: number; target: number; requested: number; mitigated: number; absorbed: number; applied: number; kind: DamageKind; label: string }
  | { type: 'HEAL'; seat: number; requested: number; effective: number; wasted: number; label: string }
  | { type: 'STATUS_APPLIED'; status: StatusInstanceView }
  | { type: 'STATUS_TICK'; statusId: string; kind: StatusKind; seat: number; amount: number }
  | { type: 'STATUS_ENDED'; statusId: string; kind: StatusKind; seat: number; reason: 'expired' | 'consumed' | 'purified' | 'replaced' | 'eliminated' }
  | { type: 'CONTROL_BLOCKED'; target: number; kind: StatusKind; reason: string }
  | { type: 'CONTROL_APPLIED'; seat: number; actionsLost: number; available: number }
  | { type: 'LIFECYCLE'; seat: number; slot: number; key: string; from: Lifecycle; to: Lifecycle; cooldownRemaining: number }
  | { type: 'EVOLVED'; seat: number; slot: number; from: string; to: string }
  | { type: 'BOOSTED'; seat: number; slot: number; mana: number }
  | { type: 'SHUFFLE'; reason: 'no_moves' }
  | { type: 'RNG_ROLL'; purpose: string; value: number; threshold: number | null }
  | { type: 'TIMEOUT'; seat: number; windowId: number }
  | { type: 'ACTION_CAP_REACHED'; seat: number }
  | { type: 'TARGET_SET'; seat: number; target: number }
  | { type: 'WINDOW_OPENED'; seat: number; windowId: number; turnId: number; available: number; capacity: number }
  | { type: 'TURN_ENDED'; seat: number }
  | { type: 'ROUND_STARTED'; round: number; pressurePct: number }
  | { type: 'PLAYER_ELIMINATED'; seat: number; reason: 'hp' | 'abandon' | 'forfeit' }
  | { type: 'MATCH_ENDED'; result: MatchResult }
  | { type: 'INCIDENT'; message: string }
);

export type GameEventType = GameEvent['type'];

export type DamageKind = 'ability' | 'status' | 'bonus' | 'reflect' | 'retaliation';

export interface StatusInstanceView {
  id: string;
  kind: StatusKind;
  holderSeat: number;
  sourceSeat: number;
  sourceFormId: string | null;
  magnitude: number;
  charges: number | null;
  lastCoveredTurn: number;
}

export type RejectReason =
  | 'MATCH_FINISHED'
  | 'NOT_YOUR_TURN'
  | 'ELIMINATED'
  | 'NO_ACTIONS'
  | 'OUT_OF_BOUNDS'
  | 'NOT_ADJACENT'
  | 'TILE_FROZEN'
  | 'NO_MATCH'
  | 'INVALID_SLOT'
  | 'ALREADY_EVOLVED'
  | 'NO_EVOLUTION'
  | 'NOT_EVOLVED'
  | 'NOT_ENOUGH_FRUITS'
  | 'INVALID_TARGET'
  | 'STALE_WINDOW'
  | 'UNKNOWN_SEAT';

export interface ResolveResult {
  ok: boolean;
  state: MatchState;
  events: GameEvent[];
  reason?: RejectReason;
}
