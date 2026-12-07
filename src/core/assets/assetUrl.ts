/**
 * Resolve o caminho de um asset público respeitando a base de publicação.
 *
 * O jogo pode ser publicado na raiz de um domínio (Cloudflare Pages) ou em uma
 * subpasta (GitHub Pages: `/MatchMonsters/`). Caminhos absolutos como
 * `/src/assets/imagens/x.jpg` quebrariam na subpasta, então todo asset passa
 * por aqui.
 */
function resolveBaseUrl(): string {
  try {
    // Referência literal: o Vite substitui `import.meta.env.BASE_URL` no build.
    const base = import.meta.env.BASE_URL;
    if (typeof base === 'string' && base.length > 0) return base;
  } catch {
    // Ambiente sem `import.meta.env` (testes em Node puro / SSR).
  }
  return '/';
}

const BASE_URL = resolveBaseUrl();

export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path;
  const clean = path.startsWith('/') ? path.slice(1) : path;
  const prefix = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
  return `${prefix}${clean}`;
}

/** Exposto para diagnóstico/testes. */
export const PUBLIC_BASE_URL = BASE_URL;
