export const BASE_PATH = '/match-monsters';
const PAGES_PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+\.ttapps\.pages\.dev$/;
const FILE_EXT_RE = /\.[A-Za-z0-9]{1,8}$/;

export const SPA_SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
  'cache-control': 'no-cache',
};

export function isOriginAllowed(origin: string | null, selfOrigin: string, allowedOrigins?: string): boolean {
  if (!origin) return false;
  if (origin === selfOrigin) return true;
  if (PAGES_PREVIEW_ORIGIN_RE.test(origin)) return true;
  const extra = (allowedOrigins ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

/** Normaliza rotas de API/WS sob `/match-monsters/...` (e aceita `/api/*`, `/ws/*` para compatibilidade interna). */
export function normalizeApiRoute(pathname: string): string | null {
  if (pathname.startsWith(`${BASE_PATH}/api/`) || pathname.startsWith(`${BASE_PATH}/ws/`)) {
    return pathname.slice(BASE_PATH.length);
  }
  if (pathname.startsWith('/api/') || pathname.startsWith('/ws/')) {
    return pathname;
  }
  return null;
}

/** Deep-links do SPA sob `/match-monsters/` que não são arquivos estáticos faltantes. */
export function isSpaFallbackPath(pathname: string): boolean {
  return pathname.startsWith(`${BASE_PATH}/`) && !pathname.startsWith(`${BASE_PATH}/assets/`) && !FILE_EXT_RE.test(pathname);
}
