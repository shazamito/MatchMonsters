import type { Category } from '@mm/engine';

/**
 * Gemas originais com SILHUETAS distintas (reconhecíveis em escala de cinza):
 * fogo = hexágono facetado + chama; água = gota + ondas; terra = quadrado facetado + folha;
 * elétrico = octógono + raio; psíquico = losango + olho; frutas = cacho com folhas.
 */
const PALETTE: Record<Category, { fill: string; light: string; dark: string; symbol: string }> = {
  fire: { fill: '#e8433a', light: '#ff8a5c', dark: '#8f1d1a', symbol: '#ffe08a' },
  water: { fill: '#2f86e8', light: '#7cc4ff', dark: '#173f8c', symbol: '#e6f6ff' },
  earth: { fill: '#3fae4f', light: '#86e07a', dark: '#1d5f2a', symbol: '#f1ffd8' },
  electric: { fill: '#f2c21b', light: '#ffe46b', dark: '#9a6a00', symbol: '#4a3300' },
  psychic: { fill: '#9b4de0', light: '#d19bff', dark: '#4e1f86', symbol: '#fbeaff' },
  fruit: { fill: '#ff5fa2', light: '#ffa6cb', dark: '#9c2160', symbol: '#ffffff' },
};

export const GEM_COLORS = PALETTE;

function Shape({ cat }: { cat: Category }) {
  const p = PALETTE[cat];
  switch (cat) {
    case 'fire':
      return (
        <>
          <path d="M50 4 90 27v46L50 96 10 73V27z" fill={p.dark} />
          <path d="M50 10 84 30v40L50 90 16 70V30z" fill={p.fill} />
          <path d="M50 10 84 30 50 50 16 30z" fill={p.light} opacity=".55" />
          <path d="M50 26c8 10 13 16 13 25a13 13 0 0 1-26 0c0-7 4-11 7-15 1 5 4 8 7 8-3-8-3-12-1-18z" fill={p.symbol} />
        </>
      );
    case 'water':
      return (
        <>
          <path d="M50 3C66 26 86 44 86 64a36 36 0 0 1-72 0C14 44 34 26 50 3z" fill={p.dark} />
          <path d="M50 11C64 31 80 47 80 64a30 30 0 0 1-60 0c0-17 16-33 30-53z" fill={p.fill} />
          <path d="M37 40c-6 9-9 15-9 22" stroke={p.light} strokeWidth="6" strokeLinecap="round" fill="none" opacity=".8" />
          <path d="M32 66q9-7 18 0t18 0M34 78q8-6 16 0t16 0" stroke={p.symbol} strokeWidth="5" strokeLinecap="round" fill="none" />
        </>
      );
    case 'earth':
      return (
        <>
          <rect x="8" y="8" width="84" height="84" rx="10" fill={p.dark} />
          <path d="M14 22 22 14h56l8 8v56l-8 8H22l-8-8z" fill={p.fill} />
          <path d="M22 14h56l-10 14H32z" fill={p.light} opacity=".6" />
          <path d="M50 28c14 4 22 14 20 30-12 2-24-2-28-14l-6 22" stroke={p.symbol} strokeWidth="5" fill={p.symbol} fillOpacity=".25" strokeLinejoin="round" strokeLinecap="round" />
        </>
      );
    case 'electric':
      return (
        <>
          <path d="M31 4h38l27 27v38L69 96H31L4 69V31z" fill={p.dark} />
          <path d="M33 10h34l23 23v34L67 90H33L10 67V33z" fill={p.fill} />
          <path d="M33 10h34l23 23-40 9-40-9z" fill={p.light} opacity=".6" />
          <path d="M56 20 32 56h16l-6 26 26-38H52z" fill={p.symbol} />
        </>
      );
    case 'psychic':
      return (
        <>
          <path d="M50 2 96 50 50 98 4 50z" fill={p.dark} />
          <path d="M50 10 88 50 50 90 12 50z" fill={p.fill} />
          <path d="M50 10 88 50H12z" fill={p.light} opacity=".45" />
          <path d="M26 50q24-24 48 0-24 24-48 0z" fill={p.symbol} />
          <circle cx="50" cy="50" r="9" fill={p.dark} />
          <circle cx="47" cy="47" r="3" fill={p.symbol} />
        </>
      );
    case 'fruit':
      return (
        <>
          <path d="M50 20c4-10 14-14 26-12-4 10-12 14-26 12z" fill="#2f9e44" />
          <path d="M50 22c-3-9-11-13-22-11 3 9 11 13 22 11z" fill="#41c25a" />
          <circle cx="33" cy="47" r="17" fill={p.dark} />
          <circle cx="67" cy="47" r="17" fill={p.dark} />
          <circle cx="50" cy="72" r="19" fill={p.dark} />
          <circle cx="33" cy="46" r="14" fill={p.fill} />
          <circle cx="67" cy="46" r="14" fill={p.fill} />
          <circle cx="50" cy="71" r="16" fill={p.fill} />
          <circle cx="28" cy="41" r="4" fill={p.symbol} opacity=".85" />
          <circle cx="62" cy="41" r="4" fill={p.symbol} opacity=".85" />
          <circle cx="44" cy="65" r="5" fill={p.symbol} opacity=".85" />
        </>
      );
  }
}

/** Gemas pintadas (src/assets/ui/gema-*.webp, tratadas por tools/art/prepare-ui.py); o SVG fica de reserva. */
const GEM_FILE: Record<Category, string> = { fire: 'fogo', water: 'agua', earth: 'terra', electric: 'eletrico', psychic: 'psiquico', fruit: 'fruta' };
const UI_ART: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/ui/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]),
);
export function uiArt(name: string): string | undefined {
  return UI_ART[name];
}

export function Gem({ cat, size, title }: { cat: Category; size?: number | string; title?: string }) {
  const url = UI_ART[`gema-${GEM_FILE[cat]}`];
  if (url) {
    const dim = size ?? '100%';
    return (
      <img
        src={url}
        alt={title ?? ''}
        aria-hidden={title ? undefined : true}
        title={title}
        draggable={false}
        className={`gem gem-${cat} gem-img`}
        style={{ width: dim, height: dim }}
      />
    );
  }
  return (
    <svg viewBox="0 0 100 100" width={size ?? '100%'} height={size ?? '100%'} aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} className={`gem gem-${cat}`}>
      {title ? <title>{title}</title> : null}
      <Shape cat={cat} />
    </svg>
  );
}
