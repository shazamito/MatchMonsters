import { memo } from 'react';
import type { ArtFeature, ArtSpec, BodyShape, FormDef } from '@mm/engine';

/**
 * Arte procedural ORIGINAL (SVG) gerada do ArtSpec do catálogo: corpo, cores, adornos e olhos.
 * Funcional e própria — não é arte final profissional (ver docs/KNOWN_ISSUES.md).
 */
interface BodyDef {
  d: string;
  face: [number, number];
  s: number;
  belly?: string;
}

const BODIES: Record<BodyShape, BodyDef> = {
  salamander: { d: 'M30 78c-6-22 8-44 32-46 22-2 36 14 34 32-1 14-12 24-28 26 12 4 18 10 14 16-10-4-22-4-34-6-12-2-16-10-18-22z', face: [64, 56], s: 1 },
  blob: { d: 'M60 22c26 0 40 22 40 46 0 22-16 32-40 32S20 90 20 68c0-24 14-46 40-46z', face: [60, 60], s: 1.05, belly: 'M60 72c14 0 22 8 22 16-6 6-14 8-22 8s-16-2-22-8c0-8 8-16 22-16z' },
  cat: { d: 'M28 96c-4-20 2-38 14-46-6-10-6-22 2-30 10 2 14 6 16 10 8-2 16 0 22 2 4-6 10-10 18-10 6 10 4 22-4 30 10 10 12 28 6 44z', face: [60, 52], s: 1 },
  lizard: { d: 'M14 74c10-12 26-18 44-18 16-8 34-8 46 2 6 6 4 16-6 18-10 2-18 2-24 6-10 10-30 14-48 10-6 6-14 6-20 2 4-4 6-10 8-20z', face: [86, 62], s: 0.85 },
  drake: { d: 'M34 92c-8-18-4-36 10-46-2-12 4-24 16-28 14-2 24 8 24 20 12 8 16 26 10 42-4 10-14 14-30 14s-24-0-30-2z', face: [62, 44], s: 0.95, belly: 'M50 70c6-4 16-4 22 0 2 10-2 20-11 20s-13-10-11-20z' },
  rabbit: { d: 'M36 96c-8-12-8-30 4-42-6-8-6-20 4-26 12-6 28-4 34 6 6 10 4 18-2 22 12 12 12 30 4 40z', face: [60, 50], s: 0.95, belly: 'M50 76c6-4 14-4 20 0 2 8-2 16-10 16s-12-8-10-16z' },
  fish: { d: 'M14 60c16-22 44-30 68-16l18-14c2 12 2 24-2 32 4 8 4 20 2 32l-18-14C58 94 30 84 14 60z', face: [40, 56], s: 0.9 },
  octopus: { d: 'M60 14c22 0 36 16 36 36 0 12-4 20-10 26l8 16c-8 2-14-2-16-8l-6 14c-6-2-10-8-10-14l-4 14c-6-2-8-8-8-14l-8 12c-6-4-8-10-6-16l-6 6c-6-4-6-12-2-18-6-6-10-14-10-24 0-20 14-34 36-34z', face: [60, 48], s: 1.05 },
  turtle: { d: 'M18 78c0-26 18-46 42-46s42 20 42 46c-4 8-20 12-42 12s-38-4-42-12z', face: [94, 62], s: 0.7, belly: 'M30 70c4-16 16-26 30-26s26 10 30 26c-8 4-18 6-30 6s-22-2-30-6z' },
  droplet: { d: 'M60 10c14 22 34 40 34 62a34 34 0 0 1-68 0c0-22 20-40 34-62z', face: [60, 70], s: 1 },
  golem: { d: 'M30 30h60l8 14v40l-10 14H32L22 84V44z', face: [60, 56], s: 1, belly: 'M42 70h36v18H42z' },
  sprout: { d: 'M60 40c22 0 34 16 34 34 0 16-14 26-34 26S26 90 26 74c0-18 12-34 34-34z', face: [60, 72], s: 0.95 },
  mushroom: { d: 'M42 66h36v24c0 6-8 10-18 10s-18-4-18-10z', face: [60, 82], s: 0.75 },
  orb: { d: 'M60 20a40 40 0 1 1 0 80 40 40 0 0 1 0-80z', face: [60, 60], s: 1.05 },
  ghost: { d: 'M60 14c24 0 36 18 36 40v42l-9-8-9 10-9-10-9 10-9-10-9 10-9-10-9 8V54c0-22 12-40 36-40z', face: [60, 50], s: 1 },
  bird: { d: 'M60 26c22 0 36 16 36 36 0 22-16 36-36 36S24 84 24 62c0-20 14-36 36-36z', face: [62, 54], s: 0.95, belly: 'M44 72c8-6 24-6 32 0 0 12-8 20-16 20s-16-8-16-20z' },
  serpent: { d: 'M22 96c-6-14 4-24 20-26 16-2 26-8 24-18-2-8-12-10-18-6-8-8-2-24 14-28 18-4 34 8 34 24 0 18-14 28-32 32-12 2-16 6-14 12 4 6 14 6 22 2-4 10-16 16-30 14-8-2-14-4-20-6z', face: [72, 36], s: 0.8 },
  bat: { d: 'M60 34c14 0 24 12 24 28 0 18-10 32-24 32S36 80 36 62c0-16 10-28 24-28z', face: [60, 56], s: 0.85 },
};

function Feature({ f, a }: { f: ArtFeature; a: ArtSpec }) {
  const { accent, dark, main } = a;
  switch (f) {
    case 'horns':
      return <path d="M42 30 34 10l16 14zM78 30l8-20-16 14z" fill={accent} stroke={dark} strokeWidth="2" />;
    case 'ears':
      return <path d="M36 34 32 16l14 10zM84 34l4-18-14 10z" fill={main} stroke={dark} strokeWidth="2" />;
    case 'long_ears':
      return (
        <g fill={main} stroke={dark} strokeWidth="2">
          <path d="M48 30c-8-14-8-26-2-28 6 2 8 14 8 28z" />
          <path d="M72 30c8-14 8-26 2-28-6 2-8 14-8 28z" />
        </g>
      );
    case 'fins':
      return <path d="M22 56 6 44l6 20zM98 56l16-12-6 20zM56 24l6-14 6 14z" fill={accent} stroke={dark} strokeWidth="2" />;
    case 'tentacles':
      return <path d="M30 92c-4 8 0 14 6 14M90 92c4 8 0 14-6 14M48 98c0 8 4 12 8 12M72 98c0 8-4 12-8 12" stroke={accent} strokeWidth="5" strokeLinecap="round" fill="none" />;
    case 'leaves':
      return (
        <g fill={accent} stroke={dark} strokeWidth="2">
          <path d="M60 34c-14-6-22-18-18-28 12 2 18 14 18 28z" />
          <path d="M60 34c14-6 22-18 18-28-12 2-18 14-18 28z" />
        </g>
      );
    case 'crystals':
      return <path d="M30 40 24 20l14 12zM90 40l6-20-14 12zM60 22l-6-18h12z" fill={accent} stroke={dark} strokeWidth="2" opacity=".95" />;
    case 'flame_crest':
      return <path d="M44 30c-2-14 6-20 10-26 0 8 4 10 6 14 2-6 6-10 10-12-2 8 2 14 0 24z" fill={accent} stroke={dark} strokeWidth="2" />;
    case 'spikes':
      return <path d="M30 40 20 34l12-2zM90 40l10-6-12-2zM40 28l-4-12 10 8zM80 28l4-12-10 8zM60 22l0-14 6 12z" fill={accent} stroke={dark} strokeWidth="1.5" />;
    case 'shell':
      return <path d="M30 70c4-16 16-26 30-26s26 10 30 26M40 52l8 18M80 52l-8 18M60 44v26" stroke={dark} strokeWidth="3" fill="none" opacity=".7" />;
    case 'antenna':
      return (
        <g stroke={dark} strokeWidth="3" fill={accent}>
          <path d="M50 26 42 8M70 26l8-18" fill="none" />
          <circle cx="42" cy="8" r="5" />
          <circle cx="78" cy="8" r="5" />
        </g>
      );
    case 'bolts':
      return <path d="M14 40l10-6-4 10 10-4-14 16 4-10-8 2zM106 40l-10-6 4 10-10-4 14 16-4-10 8 2z" fill={accent} />;
    case 'halo':
      return <ellipse cx="60" cy="10" rx="20" ry="6" fill="none" stroke={accent} strokeWidth="4" />;
    case 'third_eye':
      return (
        <g>
          <ellipse cx="60" cy="36" rx="7" ry="5" fill="#fff" stroke={dark} strokeWidth="2" />
          <circle cx="60" cy="36" r="2.6" fill={dark} />
        </g>
      );
    case 'wings':
      return (
        <g fill={accent} stroke={dark} strokeWidth="2" opacity=".95">
          <path d="M30 56C14 42 6 46 2 58c10-2 14 4 12 12 6-6 12-6 16-2z" />
          <path d="M90 56c16-14 24-10 28 2-10-2-14 4-12 12-6-6-12-6-16-2z" />
        </g>
      );
    case 'crown':
      return <path d="M44 26 46 10l7 9 7-12 7 12 7-9 2 16z" fill={accent} stroke={dark} strokeWidth="2" />;
    case 'tail_flame':
      return <path d="M96 92c10-4 16-12 14-22-4 6-8 8-12 8 4-6 4-12 0-16-2 10-8 16-8 22z" fill={accent} stroke={dark} strokeWidth="1.5" />;
    case 'cap':
      return (
        <g>
          <path d="M14 68c0-28 20-46 46-46s46 18 46 46c-14 4-30 6-46 6s-32-2-46-6z" fill={accent} stroke={dark} strokeWidth="2.5" />
          <circle cx="40" cy="46" r="6" fill="#fff" opacity=".85" />
          <circle cx="70" cy="38" r="5" fill="#fff" opacity=".85" />
          <circle cx="86" cy="56" r="4" fill="#fff" opacity=".85" />
        </g>
      );
    case 'stars':
      return <path d="M18 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM100 26l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5zM104 84l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill={accent} />;
    case 'mist':
      return <path d="M8 104c14-6 24 4 36-2s24 4 36-2 22 2 32-2" stroke={accent} strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" />;
    case 'armor':
      return <path d="M36 60h48l-4 20H40z" fill={dark} opacity=".35" stroke={accent} strokeWidth="2" />;
    case 'claws':
      return <path d="M34 98l-4 6m8-6-2 7m8-7 0 7M86 98l4 6m-8-6 2 7m-8-7v7" stroke={dark} strokeWidth="3" strokeLinecap="round" />;
    case 'coil':
      return <path d="M20 30c8 0 8 10 0 10s-8 10 0 10 8 10 0 10M100 30c-8 0-8 10 0 10s8 10 0 10-8 10 0 10" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />;
  }
}

const BACK: ReadonlySet<ArtFeature> = new Set(['wings', 'tail_flame', 'halo', 'stars', 'mist', 'bolts', 'coil', 'tentacles']);

function Eyes({ a, x, y, s }: { a: ArtSpec; x: number; y: number; s: number }) {
  const eye = (cx: number, r = 7) => {
    switch (a.eyes) {
      case 'sharp':
        return (
          <g key={cx}>
            <path d={`M${cx - 8} ${y - 2}l16 -4-3 9h-10z`} fill="#fff" stroke={a.dark} strokeWidth="1.5" />
            <circle cx={cx + 1} cy={y} r={2.6} fill="#111" />
          </g>
        );
      case 'sleepy':
        return <path key={cx} d={`M${cx - 7} ${y}q7 6 14 0`} stroke="#111" strokeWidth="3" fill="none" strokeLinecap="round" />;
      default:
        return (
          <g key={cx}>
            <circle cx={cx} cy={y} r={r} fill="#fff" stroke={a.dark} strokeWidth="1.5" />
            <circle cx={cx + 1.5} cy={y + 1} r={r * 0.5} fill="#111" />
            <circle cx={cx + 3} cy={y - 2} r={r * 0.2} fill="#fff" />
          </g>
        );
    }
  };
  const gap = 13 * s;
  return (
    <g>
      {a.eyes === 'single' ? eye(x, 10) : a.eyes === 'triple' ? [eye(x - gap - 2, 5.5), eye(x, 6.5), eye(x + gap + 2, 5.5)] : [eye(x - gap), eye(x + gap)]}
      <path d={`M${x - 6} ${y + 14}q6 5 12 0`} stroke="#111" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Ilustrações pintadas (src/assets/monsters/<formId>.webp), geradas fora do repo e tratadas por tools/art/prepare-monsters.py. */
const IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/monsters/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]),
);

/**
 * Arte do monstro: a ilustração da forma, quando existe; senão a arte procedural antiga.
 */
export const MonsterArt = memo(function MonsterArt({ form, size, label }: { form: FormDef; size?: number | string; label?: string }) {
  const src = IMAGES[form.id];
  if (!src) return <LegacyArt art={form.art} stage={form.stage} size={size} label={label} />;
  return (
    <img
      src={src}
      width={typeof size === 'number' ? size : undefined}
      height={typeof size === 'number' ? size : undefined}
      // Tamanho fixo também no estilo: o CSS de img.monster-art (100%) venceria os atributos width/height
      // e esticaria a ilustração por toda a largura do contêiner (ex.: espaços da equipe na seleção).
      style={size !== undefined ? { width: size, height: size, flex: 'none' } : undefined}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      draggable={false}
      decoding="async"
      className={`monster-art monster-img st-${form.stage}`}
    />
  );
});

function LegacyArt({ art, stage, size, label }: { art: ArtSpec; stage: 1 | 2; size?: number | string; label?: string }) {
  const body = BODIES[art.body];
  const back = art.features.filter((f) => BACK.has(f));
  const front = art.features.filter((f) => !BACK.has(f));
  const gid = `g-${art.body}-${art.main.slice(1)}-${stage}`;
  return (
    <svg viewBox="0 0 120 120" width={size ?? '100%'} height={size ?? '100%'} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="monster-art">
      <defs>
        <radialGradient id={gid} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={art.accent} stopOpacity=".55" />
          <stop offset="55%" stopColor={art.main} />
          <stop offset="100%" stopColor={art.dark} />
        </radialGradient>
      </defs>
      {stage === 2 ? <circle cx="60" cy="62" r="56" fill={art.accent} opacity=".12" /> : null}
      <ellipse cx="60" cy="108" rx="34" ry="6" fill="#000" opacity=".25" />
      {back.map((f) => (
        <Feature key={f} f={f} a={art} />
      ))}
      <path d={body.d} fill={`url(#${gid})`} stroke={art.dark} strokeWidth="3" strokeLinejoin="round" />
      {body.belly ? <path d={body.belly} fill={art.accent} opacity=".45" /> : null}
      {front.map((f) => (
        <Feature key={f} f={f} a={art} />
      ))}
      <Eyes a={art} x={body.face[0]} y={body.face[1]} s={body.s} />
      {stage === 2 ? <path d="M18 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={art.accent} opacity=".9" /> : null}
    </svg>
  );
}
