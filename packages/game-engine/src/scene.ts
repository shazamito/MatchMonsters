import type { Category, Element } from './types.ts';

/**
 * Cenários de batalha [D do proprietário, 2026-12-09]. O local, o horário e o clima são sorteados de forma
 * determinística a partir do matchId (sem consumir o RNG da partida), com peso pelos elementos em campo.
 * Com `config.arena === 'scenario'` o cenário vale como regra: o servidor aplica os modificadores de
 * `sceneRules` e os clientes só os exibem. Com `'classic'` o cenário é apenas visual.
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
export const TIME_NAME: Record<TimeOfDay, string> = { dia: 'Dia', tarde: 'Entardecer', noite: 'Noite' };
export const WEATHER_NAME: Record<Weather, string> = {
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
export const INDOOR: Partial<Record<Biome, true>> = { vulcao: true, gruta: true };

const ELEMENT_BIOME: Record<Element, Partial<Record<Biome, number>>> = {
  fire: { vulcao: 1.6, canion: 0.4 },
  water: { rio: 1.6, neve: 0.5 },
  earth: { floresta: 1.4, canion: 0.6 },
  electric: { canion: 0.8, rio: 0.4, neve: 0.4 },
  psychic: { gruta: 1.6, floresta: 0.3 },
};

export const BIOME_WEATHER: Record<Biome, Partial<Record<Weather, number>>> = {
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

/** Gerador pequeno e determinístico, separado do RNG da partida. */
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

export function sceneLabel(biome: Biome, time: TimeOfDay, weather: Weather): string {
  return INDOOR[biome] ? `${BIOME_NAME[biome]} · ${WEATHER_NAME[weather]}` : `${BIOME_NAME[biome]} · ${TIME_NAME[time]} · ${WEATHER_NAME[weather]}`;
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
  return { biome, time, weather, seed, label: sceneLabel(biome, time, weather) };
}

// ---------------------------------------------------------------------------
// Regras do cenário [D/H calibrável]
// ---------------------------------------------------------------------------

export interface SceneRules {
  /** Mana extra (ou a menos) por combinação de tabuleiro do elemento, para cada monstro daquele elemento. Faixa −1..+2. */
  mana: Partial<Record<Element, number>>;
  /** PV a mais em cada cura. */
  healBonus: number;
  /** Pontos a mais em cada escudo aplicado. */
  shieldBonus: number;
  /** Dano a mais por tique de queimadura aplicada. */
  burnBonus: number;
  /** Ajuste no peso de frutas do tabuleiro (pontos percentuais / 100). */
  fruitWeightDelta: number;
  /** Frases curtas para a interface, na ordem local → horário → clima. */
  lines: string[];
}

type Part = Partial<Omit<SceneRules, 'lines'>> & { text: string };

const ELEMENT_NAME: Record<Element, string> = { fire: 'Fogo', water: 'Água', earth: 'Terra', electric: 'Elétrico', psychic: 'Psíquico' };

const BIOME_RULES: Record<Biome, Part> = {
  rio: { mana: { water: 1 }, text: 'Água +1 mana por combinação' },
  floresta: { mana: { earth: 1 }, healBonus: 2, text: 'Terra +1 mana por combinação; curas +2 PV' },
  vulcao: { mana: { fire: 1 }, burnBonus: 1, text: 'Fogo +1 mana por combinação; queimaduras +1 de dano' },
  neve: { mana: { water: 1, fire: -1 }, shieldBonus: 2, text: 'Água +1 e Fogo −1 mana por combinação; escudos +2' },
  canion: { mana: { electric: 1 }, fruitWeightDelta: -0.02, text: 'Elétrico +1 mana por combinação; menos frutas no tabuleiro' },
  gruta: { mana: { psychic: 1 }, fruitWeightDelta: 0.02, text: 'Psíquico +1 mana por combinação; mais frutas no tabuleiro' },
};

const TIME_RULES: Record<TimeOfDay, Part | null> = {
  dia: null,
  tarde: { mana: { fire: 1 }, text: 'Entardecer: Fogo +1 mana por combinação' },
  noite: { mana: { psychic: 1 }, text: 'Noite: Psíquico +1 mana por combinação' },
};

const WEATHER_RULES: Record<Weather, Part | null> = {
  limpo: null,
  chuva: { mana: { water: 1, fire: -1 }, text: 'Chuva: Água +1 e Fogo −1 mana por combinação' },
  tempestade: { mana: { electric: 1 }, text: 'Tempestade: Elétrico +1 mana por combinação' },
  neve: { mana: { fire: -1 }, text: 'Nevasca: Fogo −1 mana por combinação' },
  cinzas: { burnBonus: 1, text: 'Cinzas: queimaduras +1 de dano' },
  vagalumes: { fruitWeightDelta: 0.02, text: 'Vaga-lumes: mais frutas no tabuleiro' },
  nevoa: { shieldBonus: 1, text: 'Névoa: escudos +1' },
  folhas: { mana: { earth: 1 }, text: 'Folhas ao vento: Terra +1 mana por combinação' },
  areia: { mana: { earth: 1 }, text: 'Vento de areia: Terra +1 mana por combinação' },
  brilho: { healBonus: 1, text: 'Cristais vivos: curas +1 PV' },
};

/** Modificadores de regra do cenário (somados e limitados). Puro e determinístico. */
export function sceneRules(scene: Pick<SceneSpec, 'biome' | 'time' | 'weather'>): SceneRules {
  const parts = [BIOME_RULES[scene.biome], INDOOR[scene.biome] ? null : TIME_RULES[scene.time], WEATHER_RULES[scene.weather]].filter((x): x is Part => !!x);
  const out: SceneRules = { mana: {}, healBonus: 0, shieldBonus: 0, burnBonus: 0, fruitWeightDelta: 0, lines: [] };
  for (const p of parts) {
    for (const [el, v] of Object.entries(p.mana ?? {}) as [Element, number][]) out.mana[el] = (out.mana[el] ?? 0) + v;
    out.healBonus += p.healBonus ?? 0;
    out.shieldBonus += p.shieldBonus ?? 0;
    out.burnBonus += p.burnBonus ?? 0;
    out.fruitWeightDelta += p.fruitWeightDelta ?? 0;
    out.lines.push(p.text);
  }
  for (const el of Object.keys(out.mana) as Element[]) {
    const v = Math.max(-1, Math.min(2, out.mana[el]!));
    if (v === 0) delete out.mana[el];
    else out.mana[el] = v;
  }
  return out;
}

/** Resumo de uma linha dos efeitos de mana (ex.: "Água +2 · Fogo −1"). */
export function sceneManaSummary(r: SceneRules): string {
  return (Object.entries(r.mana) as [Element, number][]).map(([el, v]) => `${ELEMENT_NAME[el]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`).join(' · ');
}
