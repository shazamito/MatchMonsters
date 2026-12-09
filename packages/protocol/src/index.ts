import { z } from 'zod';
import type { GameEvent, MatchResult, Mode, PublicMatchView } from '@mm/engine';

/** Versão do protocolo cliente/servidor. Mudanças incompatíveis incrementam este número. */
export const PROTOCOL_VERSION = 1;
/** Tamanho máximo de mensagem do cliente (bytes). */
export const MAX_CLIENT_MESSAGE_BYTES = 4096;
/** Maior índice de assento aceito no protocolo (máximo de 6 jogadores [R]). */
const MAX_SEAT = 5;
export const MAX_NAME_LENGTH = 20;
export const MAX_SPECTATORS = 8;

const coord = z.object({ r: z.number().int().min(0).max(15), c: z.number().int().min(0).max(15) }).strict();

export const intentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('swap'), a: coord, b: coord }).strict(),
  z.object({ kind: z.literal('evolve'), slot: z.number().int().min(0).max(1) }).strict(),
  z.object({ kind: z.literal('boost'), slot: z.number().int().min(0).max(1) }).strict(),
  z.object({ kind: z.literal('set_target'), seat: z.number().int().min(0).max(MAX_SEAT) }).strict(),
  z.object({ kind: z.literal('forfeit') }).strict(),
]);

export const MODE_VALUES = ['duel', 'ffa3', 'ffa4', 'team2v2', 'ffa5', 'ffa6', 'team3v3'] as const satisfies readonly Mode[];

export const roomConfigSchema = z
  .object({
    mode: z.enum(MODE_VALUES),
    bonusRule: z.enum(['normal', 'match_bonus']),
    pickMode: z.enum(['free', 'draft']),
    /** Segundos por ação; null = sem limite (somente sala privada, com política de abandono). */
    windowSeconds: z.union([z.literal(10), z.literal(15), z.literal(25), z.literal(40), z.literal(60), z.null()]),
    timeoutPolicy: z.enum(['consume_one', 'end_turn']),
    allowDuplicates: z.boolean(),
    /** Modo Treino [D do proprietário]: somente duelo; o assento 2 é ocupado pela IA do servidor. */
    practice: z.boolean().optional(),
    /** Dificuldade da IA do Treino (padrão: normal). */
    practiceLevel: z.enum(['easy', 'normal', 'hard']).optional(),
    /** Cenário com efeitos de regra (padrão) ou Arena Clássica (cenário só visual). */
    arena: z.enum(['scenario', 'classic']).optional(),
  })
  .strict();

export type RoomConfig = z.infer<typeof roomConfigSchema>;

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  mode: 'duel',
  bonusRule: 'normal',
  pickMode: 'free',
  windowSeconds: 25,
  timeoutPolicy: 'consume_one',
  allowDuplicates: false,
  practice: false,
  arena: 'scenario',
};

const actionId = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

export const clientMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('hello'), v: z.number().int(), lastSeq: z.number().int().min(0).optional() }).strict(),
  z.object({ t: z.literal('ping'), id: z.number().int().min(0), clientTime: z.number() }).strict(),
  z.object({ t: z.literal('set_name'), name: z.string().min(1).max(MAX_NAME_LENGTH) }).strict(),
  z.object({ t: z.literal('set_config'), config: roomConfigSchema }).strict(),
  z.object({ t: z.literal('take_seat'), seat: z.number().int().min(0).max(MAX_SEAT).nullable() }).strict(),
  z.object({ t: z.literal('ready'), ready: z.boolean() }).strict(),
  z.object({ t: z.literal('start') }).strict(),
  z.object({ t: z.literal('pick'), formIds: z.array(z.string().min(1).max(32)).max(2), confirm: z.boolean() }).strict(),
  z.object({ t: z.literal('draft_pick'), formId: z.string().min(1).max(32) }).strict(),
  z
    .object({
      t: z.literal('intent'),
      actionId,
      matchId: z.string().min(1).max(64),
      expectedStateVersion: z.number().int().min(0),
      windowId: z.number().int().min(0),
      turnId: z.number().int().min(0),
      intent: intentSchema,
    })
    .strict(),
  z.object({ t: z.literal('rematch') }).strict(),
  z.object({ t: z.literal('leave') }).strict(),
  z.object({ t: z.literal('resync') }).strict(),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;

export type ParseResult = { ok: true; msg: ClientMessage } | { ok: false; error: string };

export function parseClientMessage(raw: string | ArrayBuffer): ParseResult {
  if (typeof raw !== 'string') return { ok: false, error: 'binary_not_supported' };
  if (raw.length > MAX_CLIENT_MESSAGE_BYTES) return { ok: false, error: 'message_too_large' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  const r = clientMessageSchema.safeParse(data);
  if (!r.success) return { ok: false, error: 'invalid_schema' };
  return { ok: true, msg: r.data };
}

/** Remove caracteres de controle e marcação; o cliente ainda renderiza como texto (sem HTML). */
export function sanitizeName(raw: string): string {
  const cleaned = raw
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex -- remover caracteres de controle é a intenção
    .replace(/[\u0000-\u001f\u007f<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
  return cleaned || 'Jogador';
}

// ---------------------------------------------------------------------------
// Visões do servidor
// ---------------------------------------------------------------------------

export type RoomPhase = 'lobby' | 'selection' | 'battle' | 'finished';

export interface SeatView {
  seat: number;
  team: number;
  occupant: { publicId: string; name: string; connected: boolean; ready: boolean; bot?: boolean } | null;
}

export interface SelectionSeatView {
  seat: number;
  confirmed: boolean;
  /** Escolhas visíveis: as próprias sempre; as alheias somente no draft (público) ou após o início. */
  formIds: string[] | null;
}

export interface SelectionView {
  pickMode: 'free' | 'draft';
  deadlineAt: number;
  seats: SelectionSeatView[];
  draftOrder: number[];
  draftIndex: number;
  /** Espécies indisponíveis que o próprio jogador precisa trocar (conflito resolvido por prioridade). */
  yourConflicts: string[];
}

export interface Timing {
  windowId: number;
  seat: number;
  /** Instante (relógio do servidor, ms) em que a janela de decisão abre, após a apresentação obrigatória. */
  openedAt: number;
  /** Prazo autoritativo: ações recebidas com recebidoEm < deadlineAt são aceitas. */
  deadlineAt: number;
  durationMs: number;
  /** Sala "sem limite": prazo exibido como livre, mas há limite de inatividade (abandono). */
  unlimited: boolean;
}

export interface YouView {
  publicId: string;
  name: string;
  seat: number | null;
  isHost: boolean;
  role: 'player' | 'spectator';
}

export interface RoomView {
  code: string;
  phase: RoomPhase;
  hostPublicId: string | null;
  config: RoomConfig;
  seats: SeatView[];
  spectators: number;
  selection: SelectionView | null;
  matchNo: number;
  result: MatchResult | null;
  /** Semente revelada somente após o encerramento (política de auditoria). */
  revealedSeed: string | null;
  disconnectGraceMs: number;
  disconnectedSince: Record<number, number>;
}

export type ServerMessage =
  | { t: 'welcome'; v: number; you: YouView; serverNow: number }
  | { t: 'pong'; id: number; clientTime: number; serverNow: number }
  | { t: 'room'; seq: number; room: RoomView; you: YouView; match: PublicMatchView | null; timing: Timing | null; serverNow: number }
  | {
      t: 'events';
      seq: number;
      actionId: string | null;
      events: GameEvent[];
      match: PublicMatchView;
      timing: Timing | null;
      serverNow: number;
    }
  | { t: 'ack'; actionId: string; stateVersion: number }
  | { t: 'rejected'; actionId: string | null; reason: string }
  | { t: 'error'; code: string; message: string };

export const REJECT_TEXT: Record<string, string> = {
  NOT_YOUR_TURN: 'Não é o seu turno.',
  NO_ACTIONS: 'Sem ações disponíveis.',
  NO_MATCH: 'Essa troca não forma combinação.',
  NOT_ADJACENT: 'Troque apenas gemas vizinhas (sem diagonal).',
  TILE_FROZEN: 'Gema congelada não pode ser trocada.',
  OUT_OF_BOUNDS: 'Posição inválida.',
  NOT_ENOUGH_FRUITS: 'Frutas insuficientes.',
  ALREADY_EVOLVED: 'Monstro já evoluído.',
  NOT_EVOLVED: 'Reforço exige forma evoluída.',
  NO_EVOLUTION: 'Sem evolução disponível.',
  INVALID_TARGET: 'Alvo inválido.',
  STALE_STATE: 'Estado desatualizado; ressincronizando.',
  STALE_WINDOW: 'Janela de ação encerrada.',
  WINDOW_NOT_OPEN: 'Aguarde a resolução da jogada.',
  DEADLINE_PASSED: 'Tempo esgotado.',
  NOT_A_PLAYER: 'Espectadores não podem agir.',
  WRONG_PHASE: 'Ação indisponível nesta fase.',
  RATE_LIMITED: 'Muitas mensagens; aguarde.',
  ROOM_FULL: 'Sala cheia.',
  SEAT_TAKEN: 'Assento ocupado.',
  NOT_HOST: 'Somente o anfitrião pode fazer isso.',
  INVALID_CONFIG: 'Configuração inválida.',
  NOT_READY: 'Todos os assentos precisam estar ocupados e prontos.',
  INVALID_PICK: 'Escolha inválida.',
  MATCH_FINISHED: 'Partida encerrada.',
};
