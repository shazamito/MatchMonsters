/**
 * Sessão de convidado [D]: token opaco assinado (HMAC-SHA256) em cookie HttpOnly.
 * - sessionId nunca é exposto a outros jogadores; eles veem somente publicId (hash truncado).
 * - Revogação global: trocar SESSION_SECRET invalida todas as sessões. Validade: 30 dias.
 * - Apelido não autentica; código da sala é convite, não credencial.
 */
export const SESSION_COOKIE = 'mm_session';
export const SESSION_MAX_AGE_S = 30 * 24 * 3600;
const DEV_ONLY_SECRET = 'dev-only-insecure-secret-do-not-use-in-preview-or-production';

export interface Session {
  sessionId: string;
  publicId: string;
  issuedAt: number;
}

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function hex(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function resolveSecret(env: { SESSION_SECRET?: string; ENVIRONMENT?: string }): string | null {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 32) return env.SESSION_SECRET;
  if (env.ENVIRONMENT === 'development') return DEV_ONLY_SECRET;
  return null;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function sign(secret: string, payload: string): Promise<string> {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return b64url(sig);
}

/** Comparação em tempo constante para strings de mesmo tamanho. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function publicIdFor(sessionId: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(`mm-public:${sessionId}`));
  return hex(h).slice(0, 16);
}

export async function issueSession(secret: string, now: number): Promise<{ token: string; session: Session }> {
  const sessionId = hex(crypto.getRandomValues(new Uint8Array(16)));
  const issuedAt = Math.floor(now / 1000);
  const payload = `v1.${sessionId}.${issuedAt}`;
  const token = `${payload}.${await sign(secret, payload)}`;
  return { token, session: { sessionId, publicId: await publicIdFor(sessionId), issuedAt } };
}

export async function verifySession(secret: string, token: string | null | undefined, now: number): Promise<Session | null> {
  if (!token || token.length > 200) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  const [, sessionId, issuedStr, sig] = parts as [string, string, string, string];
  if (!/^[0-9a-f]{32}$/.test(sessionId) || !/^\d{1,12}$/.test(issuedStr)) return null;
  const issuedAt = Number(issuedStr);
  if (now / 1000 - issuedAt > SESSION_MAX_AGE_S || issuedAt - now / 1000 > 300) return null;
  const expected = await sign(secret, `v1.${sessionId}.${issuedStr}`);
  if (!safeEqual(expected, sig)) return null;
  return { sessionId, publicId: await publicIdFor(sessionId), issuedAt };
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${token}; Path=/match-monsters; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_S}${secure ? '; Secure' : ''}`;
}
