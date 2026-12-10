/**
 * Fundos pintados (src/assets/cenas/*.webp, tratados por tools/art/prepare-ui.py --fundo).
 * Cada fundo tem versão PC (16:9) e celular (9:16); o <picture> baixa só a que a tela usa.
 */
const ART: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/cenas/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]),
);

/** Retrato estreito usa a arte de celular. */
export const PORTRAIT_MEDIA = '(max-aspect-ratio: 3/4)';

export function artPair(name: string): { pc?: string; cel?: string } {
  return { pc: ART[`${name}-pc`], cel: ART[`${name}-celular`] };
}

export function ArtPicture({ name, fallbackPc, className }: { name: string; fallbackPc?: string; className: string }) {
  const { pc, cel } = artPair(name);
  const wide = pc ?? (fallbackPc ? artPair(fallbackPc).pc : undefined);
  const tall = cel ?? wide;
  if (!wide && !tall) return null;
  return (
    <picture className={className} aria-hidden="true">
      {tall && tall !== wide ? <source media={PORTRAIT_MEDIA} srcSet={tall} /> : null}
      <img src={wide ?? tall} alt="" decoding="async" draggable={false} />
    </picture>
  );
}

/** Fundo das telas fora da batalha: o início tem arte própria no celular; as demais usam o céu dos menus. */
export function MenuBackdrop({ home }: { home?: boolean }) {
  return (
    <div className={`menu-backdrop${home ? ' home-bg' : ''}`} aria-hidden="true">
      <ArtPicture name={home ? 'inicio' : 'menu'} fallbackPc="menu" className="menu-art" />
      <div className="menu-tint" />
    </div>
  );
}
