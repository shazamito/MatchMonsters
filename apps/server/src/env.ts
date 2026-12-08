import type { RoomDO } from './room/RoomDO.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ASSETS: Fetcher;
  /** Segredo HMAC das sessões (>= 32 caracteres). Configure com `wrangler secret put SESSION_SECRET`. */
  SESSION_SECRET?: string;
  /** development | preview | production */
  ENVIRONMENT?: string;
  /** Origens extras aceitas no WebSocket (vírgula). A própria origem do Worker é sempre aceita. */
  ALLOWED_ORIGINS?: string;
}
