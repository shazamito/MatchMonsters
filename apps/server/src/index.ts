import { DEFAULT_ROOM_CONFIG, roomConfigSchema } from '@mm/protocol';
import type { Env } from './env.ts';
import { SESSION_COOKIE, issueSession, readCookie, resolveSecret, sessionCookie, verifySession, type Session } from './session.ts';

export { RoomDO } from './room/RoomDO.ts';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
const MAX_BODY = 2048;

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra },
  });
}

function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = '';
  for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return out;
}

function originAllowed(req: Request, env: Env): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const self = new URL(req.url).origin;
  if (origin === self) return true;
  const extra = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

async function currentSession(req: Request, secret: string): Promise<Session | null> {
  return verifySession(secret, readCookie(req, SESSION_COOKIE), Date.now());
}

/** Limite simples por isolate para criação de salas (mitigação de abuso; não substitui WAF/Rate Limiting). */
const createBuckets = new Map<string, { n: number; windowStart: number }>();
function allowCreate(key: string): boolean {
  const now = Date.now();
  const b = createBuckets.get(key);
  if (!b || now - b.windowStart > 60_000) {
    createBuckets.set(key, { n: 1, windowStart: now });
    if (createBuckets.size > 5000) createBuckets.clear();
    return true;
  }
  b.n += 1;
  return b.n <= 10;
}

async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Error('too_large');
  return text ? JSON.parse(text) : {};
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    if (!path.startsWith('/api/') && !path.startsWith('/ws/')) return env.ASSETS.fetch(req);

    const secret = resolveSecret(env);
    if (!secret) return json({ error: 'server_misconfigured' }, 500);

    // Mutations e WebSocket exigem mesma origem (CSRF / cross-site WebSocket hijacking).
    if (req.method !== 'GET' || path.startsWith('/ws/')) {
      if (!originAllowed(req, env)) return json({ error: 'forbidden_origin' }, 403);
    }

    if (path === '/api/health' && req.method === 'GET') return json({ ok: true });

    if (path === '/api/session' && req.method === 'POST') {
      const existing = await currentSession(req, secret);
      if (existing) return json({ publicId: existing.publicId });
      const { token, session } = await issueSession(secret, Date.now());
      return json({ publicId: session.publicId }, 200, { 'set-cookie': sessionCookie(token, url.protocol === 'https:') });
    }

    const session = await currentSession(req, secret);
    if (!session) return json({ error: 'no_session' }, 401);

    if (path === '/api/rooms' && req.method === 'POST') {
      if (!allowCreate(session.sessionId)) return json({ error: 'rate_limited' }, 429);
      let config = DEFAULT_ROOM_CONFIG;
      try {
        const body = (await readJson(req)) as { config?: unknown };
        if (body.config !== undefined) {
          const parsed = roomConfigSchema.safeParse(body.config);
          if (!parsed.success) return json({ error: 'invalid_config' }, 400);
          config = parsed.data;
        }
      } catch {
        return json({ error: 'invalid_body' }, 400);
      }
      for (let attempt = 0; attempt < 6; attempt++) {
        const code = newRoomCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        if (await stub.init(code, config)) return json({ code }, 201);
      }
      return json({ error: 'try_again' }, 503);
    }

    const roomMatch = /^\/api\/rooms\/([A-Za-z0-9]{6})$/.exec(path);
    if (roomMatch && req.method === 'GET') {
      const code = roomMatch[1]!.toUpperCase();
      if (!CODE_RE.test(code)) return json({ error: 'not_found' }, 404);
      const summary = await env.ROOMS.get(env.ROOMS.idFromName(code)).summary();
      return summary ? json(summary) : json({ error: 'not_found' }, 404);
    }

    const wsMatch = /^\/ws\/([A-Za-z0-9]{6})$/.exec(path);
    if (wsMatch && req.method === 'GET') {
      if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'expected_websocket' }, 426);
      const code = wsMatch[1]!.toUpperCase();
      if (!CODE_RE.test(code)) return json({ error: 'not_found' }, 404);
      // Cabeçalhos internos são definidos aqui; nada do cliente é repassado além do upgrade.
      const headers = new Headers({ upgrade: 'websocket', 'x-mm-session': session.sessionId, 'x-mm-public': session.publicId });
      for (const h of ['sec-websocket-key', 'sec-websocket-version', 'sec-websocket-extensions', 'sec-websocket-protocol']) {
        const v = req.headers.get(h);
        if (v) headers.set(h, v);
      }
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(req.url, { method: 'GET', headers }));
    }

    return json({ error: 'not_found' }, 404);
  },
} satisfies ExportedHandler<Env>;
