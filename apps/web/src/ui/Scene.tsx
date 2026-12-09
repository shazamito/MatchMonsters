import { memo, useMemo, type ReactNode } from 'react';
import type { Category } from '@mm/engine';

/**
 * Cenários de batalha ORIGINAIS (SVG procedural + partículas CSS). Puramente cosméticos: não mudam
 * regras nem números. Escolhidos por partida, de forma determinística a partir do matchId (todos os
 * clientes veem o mesmo), com peso pelo contexto: os elementos dos monstros em campo puxam o local
 * (fogo → cratera, água → rio, terra → floresta, elétrico → tempestade, psíquico → gruta).
 */
export type Biome = 'rio' | 'floresta' | 'vulcao' | 'neve' | 'canion' | 'gruta';
export type TimeOfDay = 'dia' | 'tarde' | 'noite';
export type Weather = 'limpo' | 'chuva' | 'tempestade' | 'neve' | 'cinzas' | 'vagalumes' | 'nevoa' | 'folhas' | 'areia' | 'brilho';

export interface SceneSpec {
  biome: Biome;
  time: TimeOfDay;
  weather: Weather;
  seed: number;
  label: string;
}

export const BIOME_NAME: Record<Biome, string> = {
  rio: 'Rio das Pedras',
  floresta: 'Floresta Antiga',
  vulcao: 'Cratera Ardente',
  neve: 'Pico Gelado',
  canion: 'Cânion Seco',
  gruta: 'Gruta de Cristal',
};
const TIME_NAME: Record<TimeOfDay, string> = { dia: 'Dia', tarde: 'Entardecer', noite: 'Noite' };
const WEATHER_NAME: Record<Weather, string> = {
  limpo: 'Céu limpo',
  chuva: 'Chuva',
  tempestade: 'Tempestade',
  neve: 'Nevasca',
  cinzas: 'Cinzas no ar',
  vagalumes: 'Vaga-lumes',
  nevoa: 'Névoa',
  folhas: 'Folhas ao vento',
  areia: 'Vento de areia',
  brilho: 'Cristais vivos',
};

/** Locais sem céu aberto têm iluminação própria (sem variação de horário). */
const INDOOR: Partial<Record<Biome, true>> = { vulcao: true, gruta: true };

const ELEMENT_BIOME: Record<Exclude<Category, 'fruit'>, Partial<Record<Biome, number>>> = {
  fire: { vulcao: 1.6, canion: 0.4 },
  water: { rio: 1.6, neve: 0.5 },
  earth: { floresta: 1.4, canion: 0.6 },
  electric: { canion: 0.8, rio: 0.4, neve: 0.4 },
  psychic: { gruta: 1.6, floresta: 0.3 },
};

const BIOME_WEATHER: Record<Biome, Partial<Record<Weather, number>>> = {
  rio: { limpo: 3, chuva: 2, nevoa: 1.2 },
  floresta: { limpo: 2, folhas: 2, chuva: 1.2, nevoa: 1 },
  vulcao: { cinzas: 3, limpo: 1 },
  neve: { neve: 3, limpo: 1.5, nevoa: 1 },
  canion: { limpo: 2.5, areia: 1.5 },
  gruta: { brilho: 3, nevoa: 0.6 },
};

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Gerador pequeno e determinístico (só para visual; o RNG do jogo fica no servidor). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted<T extends string>(rand: () => number, weights: Partial<Record<T, number>>): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1]![0];
}

export function pickScene(matchId: string, elements: readonly Category[]): SceneSpec {
  const seed = hashString(matchId);
  const rand = seeded(seed);
  const weights: Record<Biome, number> = { rio: 1, floresta: 1, vulcao: 0.7, neve: 0.8, canion: 0.8, gruta: 0.7 };
  let electric = 0;
  for (const el of elements) {
    if (el === 'fruit') continue;
    if (el === 'electric') electric++;
    for (const [b, w] of Object.entries(ELEMENT_BIOME[el]) as [Biome, number][]) weights[b] += w;
  }
  const biome = weighted<Biome>(rand, weights);
  const time: TimeOfDay = INDOOR[biome] ? 'dia' : weighted<TimeOfDay>(rand, { dia: 4.5, tarde: 3, noite: 2.5 });
  const wx: Partial<Record<Weather, number>> = { ...BIOME_WEATHER[biome] };
  if (!INDOOR[biome] && biome !== 'neve') wx.tempestade = (wx.tempestade ?? 0) + 0.3 + electric * 0.9;
  if (time === 'noite' && biome === 'floresta') wx.vagalumes = 3.5;
  if (time === 'noite' && biome === 'rio') wx.vagalumes = 1.5;
  const weather = weighted<Weather>(rand, wx);
  const label = INDOOR[biome] ? `${BIOME_NAME[biome]} · ${WEATHER_NAME[weather]}` : `${BIOME_NAME[biome]} · ${TIME_NAME[time]} · ${WEATHER_NAME[weather]}`;
  return { biome, time, weather, seed, label };
}

/** Pré-visualização: `?cena=vulcao` ou `?cena=rio-noite-chuva` força um cenário (só na tela local). */
export function sceneOverride(base: SceneSpec, query: string): SceneSpec {
  const raw = new URLSearchParams(query).get('cena');
  if (!raw) return base;
  const [b, t, w] = raw.toLowerCase().split('-') as [string, string?, string?];
  if (!(b in BIOME_NAME)) return base;
  const biome = b as Biome;
  const time: TimeOfDay = INDOOR[biome] ? 'dia' : t && t in TIME_NAME ? (t as TimeOfDay) : base.time;
  const weather: Weather = w && w in WEATHER_NAME ? (w as Weather) : t && t in WEATHER_NAME ? (t as Weather) : (Object.keys(BIOME_WEATHER[biome])[0] as Weather);
  const label = INDOOR[biome] ? `${BIOME_NAME[biome]} · ${WEATHER_NAME[weather]}` : `${BIOME_NAME[biome]} · ${TIME_NAME[time]} · ${WEATHER_NAME[weather]}`;
  return { ...base, biome, time, weather, label };
}

// ---------------------------------------------------------------------------
// Pintura
// ---------------------------------------------------------------------------

interface Sky {
  stops: [string, string, string];
  sun: string | null;
}

function skyFor(s: SceneSpec): Sky {
  if (s.biome === 'vulcao') return { stops: ['#1c0a10', '#5e1a16', '#c4481c'], sun: null };
  if (s.biome === 'gruta') return { stops: ['#0b0820', '#1c1342', '#2d1e5e'], sun: null };
  const stormy = s.weather === 'tempestade' || s.weather === 'chuva';
  if (s.time === 'noite') return { stops: ['#060a22', '#131d48', '#2b3a6e'], sun: null };
  if (s.time === 'tarde') return { stops: stormy ? ['#3a3156', '#7a5a78', '#c58a74'] : ['#3b2f7a', '#e0707a', '#ffc07a'], sun: '#ffd27a' };
  if (s.biome === 'canion') return { stops: ['#4f9be0', '#9cc9ef', '#f6dcb0'], sun: '#fff3c4' };
  if (s.biome === 'neve') return { stops: ['#7ab4e8', '#bcd9f2', '#eef6ff'], sun: '#ffffff' };
  return { stops: stormy ? ['#4c5a73', '#7d8ca3', '#b5c0cf'] : ['#4a9ff0', '#8cc8f7', '#d6efff'], sun: stormy ? null : '#fff7d6' };
}

/** Linha de horizonte ondulada (path fechado até o fundo). */
function ridge(rand: () => number, y: number, amp: number, steps: number, jag = false): string {
  let d = `M0 1000 L0 ${y}`;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * 1000;
    const yy = y - rand() * amp + (jag ? 0 : amp / 3);
    if (jag) d += ` L${x - 500 / steps} ${yy} L${x} ${y - rand() * amp * 0.35}`;
    else d += ` Q${x - 500 / steps} ${yy - amp * 0.5} ${x} ${yy}`;
  }
  return `${d} L1000 1000Z`;
}

function Stars({ rand }: { rand: () => number }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < 70; i++) out.push(<circle key={i} cx={rand() * 1000} cy={rand() * 360} r={rand() * 1.8 + 0.4} fill="#fff" opacity={0.35 + rand() * 0.6} />);
  return <g>{out}</g>;
}

function Clouds({ rand, color, opacity }: { rand: () => number; color: string; opacity: number }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < 5; i++) {
    const x = rand() * 1000;
    const y = 80 + rand() * 200;
    const w = 90 + rand() * 120;
    out.push(
      <g key={i} opacity={opacity} fill={color} className="sc-cloud" style={{ animationDelay: `${-rand() * 60}s` }}>
        <ellipse cx={x} cy={y} rx={w} ry={w * 0.22} />
        <ellipse cx={x - w * 0.3} cy={y - w * 0.12} rx={w * 0.42} ry={w * 0.24} />
        <ellipse cx={x + w * 0.25} cy={y - w * 0.16} rx={w * 0.38} ry={w * 0.26} />
      </g>,
    );
  }
  return <g>{out}</g>;
}

function Pine({ x, y, h, color, snow }: { x: number; y: number; h: number; color: string; snow?: boolean }) {
  const w = h * 0.42;
  return (
    <g>
      <rect x={x - h * 0.03} y={y - h * 0.12} width={h * 0.06} height={h * 0.14} fill="#3a2a1f" />
      <path d={`M${x} ${y - h} L${x + w * 0.6} ${y - h * 0.55} L${x + w * 0.35} ${y - h * 0.55} L${x + w} ${y - h * 0.1} L${x - w} ${y - h * 0.1} L${x - w * 0.35} ${y - h * 0.55} L${x - w * 0.6} ${y - h * 0.55}Z`} fill={color} />
      {snow ? <path d={`M${x} ${y - h} L${x + w * 0.3} ${y - h * 0.77} L${x} ${y - h * 0.82} L${x - w * 0.3} ${y - h * 0.77}Z`} fill="#f4fbff" /> : null}
    </g>
  );
}

function RoundTree({ x, y, r, color, shade }: { x: number; y: number; r: number; color: string; shade: string }) {
  return (
    <g>
      <rect x={x - r * 0.1} y={y - r * 0.4} width={r * 0.2} height={r * 0.5} fill="#3d2b1e" />
      <circle cx={x} cy={y - r} r={r} fill={color} />
      <circle cx={x + r * 0.35} cy={y - r * 0.8} r={r * 0.7} fill={shade} opacity=".55" />
      <circle cx={x - r * 0.35} cy={y - r * 1.3} r={r * 0.45} fill="#ffffff" opacity=".08" />
    </g>
  );
}

function Rio({ s, rand }: { s: SceneSpec; rand: () => number }) {
  const night = s.time === 'noite';
  return (
    <g>
      <path d={ridge(rand, 330, 120, 5, true)} fill={night ? '#26315c' : '#7f9cc4'} />
      <path d={ridge(rand, 390, 60, 7)} fill={night ? '#1d3b3a' : '#3f8a58'} />
      {Array.from({ length: 16 }, (_, i) => (
        <RoundTree key={i} x={i * 66 + rand() * 30} y={440 + rand() * 10} r={26 + rand() * 18} color={night ? '#173a2c' : '#2f7a45'} shade="#0d3320" />
      ))}
      <path d="M0 430 H1000 V1000 H0Z" fill={night ? '#284a2c' : '#5eae4c'} />
      <path d="M380 430 C 300 560 120 640 60 1000 L 960 1000 C 900 700 720 560 620 430Z" fill={night ? '#1c4c78' : '#3d9be0'} />
      <path d="M420 430 C 360 560 220 660 200 1000 L 820 1000 C 780 720 660 560 590 430Z" fill={night ? '#2a62a0' : '#6cc0ff'} opacity=".7" />
      <g className="sc-flow" stroke="#e6f6ff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".55">
        {Array.from({ length: 12 }, (_, i) => {
          const y = 470 + i * 45;
          const x = 300 + rand() * 360 - (i * 12);
          return <path key={i} d={`M${x} ${y} q 30 -8 60 0`} strokeDasharray="24 30" />;
        })}
      </g>
      {[
        [210, 640, 70],
        [770, 600, 80],
        [180, 880, 90],
        [800, 860, 95],
        [520, 760, 40],
      ].map(([x, y, r], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y! + 8} rx={r! * 1.05} ry={r! * 0.32} fill="#0d2a4a" opacity=".35" />
          <ellipse cx={x} cy={y} rx={r} ry={r! * 0.3} fill={night ? '#4a536a' : '#8e98a8'} />
          <ellipse cx={x! - r! * 0.15} cy={y! - r! * 0.08} rx={r! * 0.7} ry={r! * 0.16} fill="#fff" opacity=".18" />
        </g>
      ))}
      <path d="M0 520 C 120 500 200 540 300 600 L 0 700Z" fill={night ? '#1f3d23' : '#4b9a3c'} opacity=".8" />
      <path d="M1000 500 C 880 500 800 540 720 600 L 1000 690Z" fill={night ? '#1f3d23' : '#4b9a3c'} opacity=".8" />
    </g>
  );
}

function Floresta({ s, rand }: { s: SceneSpec; rand: () => number }) {
  const night = s.time === 'noite';
  const far = night ? '#16263a' : '#6f9e86';
  const mid = night ? '#10291f' : '#2e6b43';
  const near = night ? '#0a1d14' : '#1f4f31';
  return (
    <g>
      <path d={ridge(rand, 360, 70, 6)} fill={far} />
      {Array.from({ length: 22 }, (_, i) => (
        <Pine key={`f${i}`} x={i * 48 + rand() * 20} y={420} h={120 + rand() * 60} color={far} />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <Pine key={`m${i}`} x={i * 76 + rand() * 30} y={450} h={180 + rand() * 90} color={mid} />
      ))}
      <path d="M0 440 H1000 V1000 H0Z" fill={night ? '#1d3322' : '#4d8a3a'} />
      <path d="M0 520 C 250 480 750 560 1000 500 V1000 H0Z" fill={night ? '#22381f' : '#5c9a42'} />
      {!night ? (
        <g opacity=".16" fill="#fff8c8">
          <path d="M520 0 L600 0 L380 1000 L250 1000Z" />
          <path d="M700 0 L740 0 L640 1000 L560 1000Z" />
        </g>
      ) : null}
      {Array.from({ length: 4 }, (_, i) => (
        <RoundTree key={`n${i}`} x={i < 2 ? -20 + i * 70 : 950 + (i - 2) * 70} y={700 + rand() * 60} r={110 + rand() * 30} color={near} shade="#04110a" />
      ))}
      {Array.from({ length: 9 }, (_, i) => {
        const x = 80 + rand() * 840;
        const y = 600 + rand() * 360;
        const r = 10 + rand() * 10;
        return (
          <g key={`c${i}`}>
            <rect x={x - r * 0.25} y={y - r * 0.8} width={r * 0.5} height={r * 0.9} fill="#f3e6cf" />
            <path d={`M${x - r} ${y - r * 0.7} Q${x} ${y - r * 2} ${x + r} ${y - r * 0.7}Z`} fill={i % 2 ? '#d9534f' : '#e8a33d'} />
          </g>
        );
      })}
      {Array.from({ length: 30 }, (_, i) => (
        <path key={`g${i}`} d={`M${rand() * 1000} ${560 + rand() * 440} l6 -18 l4 16 l5 -14 l3 16`} stroke={night ? '#2f5a2c' : '#7fc35a'} strokeWidth="3" fill="none" />
      ))}
    </g>
  );
}

function Vulcao({ rand }: { rand: () => number }) {
  return (
    <g>
      <path d={ridge(rand, 380, 90, 6, true)} fill="#2a1216" />
      <path d="M260 470 L430 170 Q500 140 570 170 L740 470Z" fill="#3a1a18" />
      <path d="M430 170 Q500 140 570 170 L540 200 Q500 186 460 200Z" fill="#ff7a1f" className="sc-glow" />
      <path d="M492 190 C 480 260 520 320 480 420 L 505 420 C 540 320 510 260 512 190Z" fill="#ff9a2a" className="sc-glow" />
      <g fill="#5b4a4a" opacity=".55" className="sc-smoke">
        <circle cx="500" cy="120" r="46" />
        <circle cx="540" cy="70" r="60" />
        <circle cx="600" cy="20" r="70" />
      </g>
      <path d="M0 460 H1000 V1000 H0Z" fill="#26191a" />
      <path d="M0 560 C 300 520 700 600 1000 540 V1000 H0Z" fill="#30201f" />
      <g className="sc-glow" fill="none" strokeLinecap="round">
        <path d="M120 1000 C 200 860 420 820 480 700 C 520 620 640 600 700 520" stroke="#ff5a14" strokeWidth="26" opacity=".9" />
        <path d="M120 1000 C 200 860 420 820 480 700 C 520 620 640 600 700 520" stroke="#ffc04a" strokeWidth="9" />
        <path d="M1000 760 C 900 760 860 820 760 860" stroke="#ff5a14" strokeWidth="18" opacity=".85" />
      </g>
      {Array.from({ length: 10 }, (_, i) => {
        const x = rand() * 1000;
        const y = 600 + rand() * 380;
        return <path key={i} d={`M${x - 40} ${y} L${x - 20} ${y - 40} L${x + 10} ${y - 50} L${x + 40} ${y}Z`} fill="#1a1112" />;
      })}
    </g>
  );
}

function Neve({ s, rand }: { s: SceneSpec; rand: () => number }) {
  const night = s.time === 'noite';
  return (
    <g>
      <path d={ridge(rand, 360, 220, 4, true)} fill={night ? '#3c4f80' : '#c9dcf2'} />
      <path d={ridge(rand, 380, 150, 5, true)} fill={night ? '#5a6fa3' : '#eaf3ff'} opacity=".9" />
      {Array.from({ length: 12 }, (_, i) => (
        <Pine key={i} x={i * 90 + rand() * 40} y={470} h={110 + rand() * 70} color={night ? '#1b3346' : '#2f5d55'} snow />
      ))}
      <path d="M0 460 H1000 V1000 H0Z" fill={night ? '#8ea3cc' : '#f2f8ff'} />
      <ellipse cx="500" cy="760" rx="380" ry="120" fill={night ? '#6f8fc4' : '#bfe3f7'} />
      <ellipse cx="460" cy="740" rx="220" ry="40" fill="#fff" opacity=".35" />
      <path d="M0 600 C 200 560 300 640 0 700Z M1000 580 C 820 560 760 640 1000 700Z" fill="#fff" opacity=".8" />
    </g>
  );
}

function Canion({ s, rand }: { s: SceneSpec; rand: () => number }) {
  const night = s.time === 'noite';
  const rock = night ? '#4a2f4a' : '#c56a3c';
  const rock2 = night ? '#3a2440' : '#a24f2c';
  return (
    <g>
      <path d="M0 420 L0 230 L120 230 L140 260 L260 260 L280 420Z" fill={rock2} />
      <path d="M680 420 L700 200 L860 200 L880 240 L1000 240 L1000 420Z" fill={rock2} />
      <path d="M380 420 L400 300 L520 300 L540 420Z" fill={rock} opacity=".85" />
      <g stroke="#000" opacity=".12" strokeWidth="6">
        <path d="M0 290 H270 M700 270 H1000 M400 350 H530" />
      </g>
      <path d="M0 420 H1000 V1000 H0Z" fill={night ? '#6e5070' : '#e7b77a'} />
      <path d="M0 520 C 300 470 600 560 1000 500 V1000 H0Z" fill={night ? '#7d5d7a' : '#f0c68a'} />
      <path d="M0 760 C 300 700 600 800 1000 740 V1000 H0Z" fill={night ? '#876783' : '#f6d39b'} />
      {Array.from({ length: 6 }, (_, i) => {
        const x = 60 + rand() * 880;
        const y = 560 + rand() * 380;
        return (
          <g key={i} fill={night ? '#2c4a3a' : '#4f8a4a'}>
            <rect x={x - 8} y={y - 70} width="16" height="70" rx="8" />
            <rect x={x - 30} y={y - 50} width="12" height="30" rx="6" />
            <rect x={x - 30} y={y - 26} width="26" height="10" rx="5" />
            <rect x={x + 18} y={y - 60} width="12" height="28" rx="6" />
            <rect x={x + 4} y={y - 38} width="26" height="10" rx="5" />
          </g>
        );
      })}
    </g>
  );
}

function Gruta({ rand }: { rand: () => number }) {
  const crystals: ReactNode[] = [];
  for (let i = 0; i < 14; i++) {
    const x = rand() * 1000;
    const y = 470 + rand() * 520;
    const h = 40 + rand() * 90;
    const c = i % 3 === 0 ? '#58e1ff' : '#c27bff';
    crystals.push(
      <g key={i} className="sc-glow" style={{ animationDelay: `${-rand() * 4}s` }}>
        <path d={`M${x} ${y - h} L${x + h * 0.22} ${y} L${x - h * 0.22} ${y}Z`} fill={c} opacity=".9" />
        <path d={`M${x} ${y - h} L${x + h * 0.22} ${y} L${x} ${y}Z`} fill="#fff" opacity=".25" />
      </g>,
    );
  }
  return (
    <g>
      <path d={ridge(rand, 420, 80, 8, true)} fill="#1a1238" />
      <path d="M0 450 H1000 V1000 H0Z" fill="#1b1535" />
      <ellipse cx="500" cy="700" rx="300" ry="70" fill="#4b2f8a" opacity=".5" />
      <ellipse cx="500" cy="700" rx="180" ry="34" fill="#8b6cff" opacity=".35" className="sc-glow" />
      {crystals}
      <path d={`M0 0 H1000 V60 ${Array.from({ length: 12 }, (_, i) => `L${1000 - i * 85 - 40} ${80 + rand() * 120} L${1000 - (i + 1) * 85} 60`).join(' ')} L0 60Z`} fill="#0d0920" />
    </g>
  );
}

/** Partículas de clima (DOM + CSS), determinísticas por partida. */
function WeatherLayer({ s }: { s: SceneSpec }) {
  const parts = useMemo(() => {
    const rand = seeded(s.seed ^ 0x9e3779b9);
    const n = { chuva: 70, tempestade: 90, neve: 60, cinzas: 40, vagalumes: 26, folhas: 18, areia: 40, brilho: 30, nevoa: 0, limpo: 0 }[s.weather];
    return Array.from({ length: n }, () => ({ x: rand() * 100, y: rand() * 100, d: rand(), s: rand() }));
  }, [s.seed, s.weather]);
  if (s.weather === 'limpo') return null;
  return (
    <div className={`wx wx-${s.weather}`} aria-hidden="true">
      {s.weather === 'nevoa' ? (
        <>
          <span className="fog f1" />
          <span className="fog f2" />
        </>
      ) : null}
      {s.weather === 'tempestade' ? <span className="flash" /> : null}
      {parts.map((p, i) => (
        <i key={i} style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${-p.d * 6}s`, ['--k' as string]: p.s.toFixed(2) }} />
      ))}
    </div>
  );
}

/** Fundo de cena em tela cheia (atrás de tudo). */
export const SceneBackdrop = memo(function SceneBackdrop({ scene, dim, animate }: { scene: SceneSpec; dim?: boolean; animate: boolean }) {
  const sky = skyFor(scene);
  const rand = seeded(scene.seed);
  const id = `sk${scene.seed}`;
  // Chamadas diretas (não componentes): todo o consumo do gerador acontece nesta renderização, em ordem fixa.
  const body = (() => {
    switch (scene.biome) {
      case 'rio':
        return Rio({ s: scene, rand });
      case 'floresta':
        return Floresta({ s: scene, rand });
      case 'vulcao':
        return Vulcao({ rand });
      case 'neve':
        return Neve({ s: scene, rand });
      case 'canion':
        return Canion({ s: scene, rand });
      case 'gruta':
        return Gruta({ rand });
    }
  })();
  const outdoor = !INDOOR[scene.biome];
  const sunY = scene.time === 'tarde' ? 330 : 120;
  return (
    <div className={`scene biome-${scene.biome} time-${scene.time}${dim ? ' dim' : ''}${animate ? ' animate' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sky.stops[0]} />
            <stop offset=".3" stopColor={sky.stops[1]} />
            <stop offset=".46" stopColor={sky.stops[2]} />
          </linearGradient>
          <radialGradient id={`${id}s`}>
            <stop offset="0" stopColor={sky.sun ?? '#fff'} stopOpacity=".9" />
            <stop offset="1" stopColor={sky.sun ?? '#fff'} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1000" height="1000" fill={`url(#${id})`} />
        {outdoor && scene.time === 'noite' ? (
          <>
            {Stars({ rand })}
            <circle cx="780" cy="130" r="38" fill="#f3f1dc" />
            <circle cx="795" cy="120" r="34" fill={sky.stops[0]} opacity=".85" />
          </>
        ) : null}
        {outdoor && sky.sun ? (
          <>
            <circle cx="760" cy={sunY} r="150" fill={`url(#${id}s)`} />
            <circle cx="760" cy={sunY} r="44" fill={sky.sun} />
          </>
        ) : null}
        {outdoor && scene.time !== 'noite' ? Clouds({ rand, color: scene.weather === 'tempestade' || scene.weather === 'chuva' ? '#6b7486' : '#ffffff', opacity: scene.weather === 'tempestade' ? 0.9 : 0.75 }) : null}
        {body}
      </svg>
      {animate ? <WeatherLayer s={scene} /> : null}
      <div className="scene-shade" />
    </div>
  );
});
