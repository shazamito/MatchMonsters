import type { Biome, PublicMatchView } from '@mm/engine';
import type { BattleTrackPref } from '../prefs.ts';

export type TrackId = 'title' | 'prep' | 'trainer' | 'gym' | 'champion' | 'victory' | 'defeat';
export type BattleTrackId = 'trainer' | 'gym' | 'champion';
export type BattleIntensity = 0 | 1 | 2;

export const TRACK_LABEL: Record<BattleTrackPref, string> = {
  auto: 'Trilha automática (cenário)',
  trainer: 'Tema Treinador (Rota/Campo)',
  gym: 'Tema Ginásio (Arena)',
  champion: 'Tema Campeão (Épico)',
};

/** Código compacto de bateria por 16th-note: K=kick, S=snare, H=hat, X=kick+hat, A=snare+hat. */
export type DrumCode = '.' | 'K' | 'S' | 'H' | 'X' | 'A';

export interface TrackSpec {
  id: TrackId;
  bpm: number;
  steps: number;
  leadWave: OscillatorType;
  harmonyWave: OscillatorType;
  lead: readonly (string | null)[];
  harmony: readonly (string | null)[];
  arp: readonly (string | null)[];
  bass: readonly (string | null)[];
  drums: readonly DrumCode[];
  /** Fanfarra opcional de abertura antes de entrar no loop contínuo (ex.: vitória). */
  introSteps?: readonly (string | null)[];
}

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Converte nota musical (ex.: 'F#4', 'Bb5') em frequência Hz. */
export function noteToHz(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) return 440;
  const semi = SEMITONE[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const oct = Number(m[3]!);
  const midi = (oct + 1) * 12 + semi;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Expande string de tokens em semicolcheias, usando '-' como pausa. */
function parseNotes(seq: string): (string | null)[] {
  return seq
    .trim()
    .split(/\s+/)
    .map((tok) => (tok === '-' || tok === '.' ? null : tok));
}

/** Expande string de colcheias (cada token seguido de uma pausa de semicolcheia). */
function parseEighths(seq: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const n of parseNotes(seq)) {
    out.push(n, null);
  }
  return out;
}

function parseDrums(seq: string): DrumCode[] {
  return seq
    .replace(/\s+/g, '')
    .split('') as DrumCode[];
}

export function biomeToBattleTrack(biome: Biome, pref: BattleTrackPref): BattleTrackId {
  if (pref !== 'auto') return pref;
  switch (biome) {
    case 'rio':
    case 'floresta':
      return 'trainer';
    case 'vulcao':
    case 'canion':
      return 'gym';
    case 'neve':
    case 'gruta':
      return 'champion';
  }
}

/** Calcula a fase/intensidade atual da batalha para variar arranjo, harmonia e andamento ao vivo. */
export function computeBattleIntensity(match: PublicMatchView | null | undefined): BattleIntensity {
  if (!match) return 0;
  const pressure = (match as { pressurePct?: number }).pressurePct ?? 100;
  if (pressure < 100) return 2;
  const alive = match.players.filter((p) => !p.eliminated);
  if (alive.some((p) => p.maxHp > 0 && p.hp / p.maxHp <= 0.3)) return 2;
  if (alive.some((p) => p.monsters.some((m) => m.stage === 2)) || match.turn.round >= 8) return 1;
  return 0;
}

export const TRACKS: Record<TrackId, TrackSpec> = {
  // 1) Aventura / Lobby — alegre em Sol maior (estilo rota/cidade clássica)
  title: {
    id: 'title',
    bpm: 118,
    steps: 64,
    leadWave: 'square',
    harmonyWave: 'triangle',
    lead: parseNotes(`
      D5 - G5 - A5 - B5 -  D6 - B5 - A5 G5 - -
      E5 - G5 - C6 - B5 -  A5 - G5 - F#5 - D5 -
      B4 - D5 - G5 - A5 -  B5 - A5 - G5 E5 - -
      C5 - E5 - A5 - G5 -  F#5 - D5 - G5 - - -
    `),
    harmony: parseNotes(`
      B4 - D5 - F#5 - G5 - B5 - G5 - F#5 D5 - -
      C5 - E5 - A5 - G5 -  F#5 - E5 - D5 - B4 -
      G4 - B4 - D5 - F#5 - G5 - F#5 - D5 C5 - -
      A4 - C5 - F#5 - E5 - D5 - C5 - B4 - - -
    `),
    arp: parseEighths(`
      G4 B4 D5 B4  G4 B4 D5 B4  C5 E5 G5 E5  A4 D5 F#5 D5
      E4 G4 B4 G4  C5 E5 G5 E5  D5 F#5 A5 F#5  G4 B4 D5 B4
    `),
    bass: parseNotes(`
      G2 - G3 - G2 - G3 -  E2 - E3 - B2 - D3 -
      C2 - C3 - C2 - C3 -  D2 - D3 - A2 - D3 -
      E2 - E3 - E2 - B2 -  C2 - C3 - G2 - C3 -
      A2 - A3 - D2 - D3 -  G2 - D3 - G2 - - -
    `),
    drums: parseDrums('K.H.S.H.K.KHS.H. K.H.S.H.K.KHS.HS K.H.S.H.K.KHS.H. K.H.S.H.K.KHS.A.'),
  },

  // 2) Preparação / Seleção — tensão tática em Lá menor
  prep: {
    id: 'prep',
    bpm: 132,
    steps: 64,
    leadWave: 'square',
    harmonyWave: 'square',
    lead: parseNotes(`
      A4 - C5 - E5 - A5 -  G5 - E5 - F5 - E5 D5
      C5 - E5 - G5 - C6 -  B5 - G5 - A5 - - -
      F4 - A4 - C5 - F5 -  E5 - C5 - D5 - C5 B4
      E5 - D5 - C5 - B4 -  G#4 - B4 - A4 - - -
    `),
    harmony: parseNotes(`
      E4 - A4 - C5 - E5 -  D5 - B4 - C5 - B4 A4
      A4 - C5 - E5 - A5 -  G5 - D5 - E5 - - -
      C4 - F4 - A4 - C5 -  C5 - G4 - B4 - A4 G#4
      B4 - A4 - G#4 - G#4 - E4 - G#4 - E4 - - -
    `),
    arp: parseEighths(`
      A4 C5 E5 C5  G4 B4 D5 B4  F4 A4 C5 A4  E4 G4 B4 G4
      A4 C5 E5 C5  G4 B4 D5 B4  F4 A4 C5 A4  E4 G#4 B4 E5
    `),
    bass: parseEighths(`
      A2 A2 A3 A2 G2 G2 G3 G2  F2 F2 F3 F2 E2 E2 E3 E2
      D2 D2 D3 D2 C2 C2 C3 C2  B2 B2 B3 B2 E2 E3 G#2 B2
    `),
    drums: parseDrums('X.H.A.H.X.XHA.H. X.H.A.H.X.XHA.HS X.H.A.H.X.XHA.H. X.H.A.H.X.A.S.HS'),
  },

  // 3) Tema Treinador (Rio / Floresta) — batalha clássica em Ré menor (146 BPM)
  trainer: {
    id: 'trainer',
    bpm: 146,
    steps: 64,
    leadWave: 'square',
    harmonyWave: 'square',
    lead: parseNotes(`
      D5 F5 A5 - D6 C6 A5 -  Bb5 A5 G5 F5 E5 - D5 -
      F5 G5 A5 - C6 Bb5 A5 - G5 F5 E5 D5 C#5 - A4 -
      D5 E5 F5 G5 A5 - D6 -  F6 E6 D6 C6 Bb5 - A5 -
      G5 A5 Bb5 A5 G5 F5 E5 - A5 G5 F5 E5 D5 - - -
    `),
    harmony: parseNotes(`
      A4 D5 F5 - A5 G5 F5 -  G5 F5 E5 D5 C#5 - A4 -
      D5 E5 F5 - A5 G5 F5 -  E5 D5 C#5 B4 A4 - E4 -
      A4 C#5 D5 E5 F5 - A5 - D6 C6 Bb5 A5 G5 - F5 -
      E5 F5 G5 F5 E5 D5 C#5 - E5 D5 C#5 A4 A4 - - -
    `),
    arp: parseEighths(`
      D4 F4 A4 D5  D4 F4 A4 D5  Bb4 D5 F5 D5  A4 C#5 E5 C#5
      F4 A4 C5 A4  G4 Bb4 D5 Bb4  E4 G4 Bb4 G4  A4 C#5 E5 A5
    `),
    bass: parseNotes(`
      D2 D3 D2 D3 D2 D3 F2 A2  Bb2 Bb3 Bb2 A2 G2 G3 A2 A3
      F2 F3 F2 A2 G2 G3 F2 D2  Bb2 F3 Bb2 D3 A2 E3 A2 C#3
      D2 D3 D2 D3 C2 C3 C2 C3  Bb1 Bb2 G2 D3 A2 E3 A2 A3
      G2 D3 G2 Bb2 A2 E3 A2 C#3 D2 A2 D3 - D2 - - -
    `),
    drums: parseDrums('X.H.A.H.X.XHA.HS X.H.A.H.X.XHA.AA X.H.A.H.X.XHA.HS X.H.A.HHX.A.S.AA'),
  },

  // 4) Tema Ginásio (Vulcão / Cânion) — duelo intenso em Mi menor (154 BPM)
  gym: {
    id: 'gym',
    bpm: 154,
    steps: 64,
    leadWave: 'sawtooth',
    harmonyWave: 'square',
    lead: parseNotes(`
      E5 - B5 A5 G5 F#5 E5 -  D5 E5 F#5 G5 A5 - B5 -
      C6 - B5 A5 B5 - G5 -   F#5 G5 A5 F#5 B5 - - -
      E5 G5 B5 - E6 D6 C6 B5  A5 B5 C6 A5 F#5 - D#5 -
      E5 F#5 G5 A5 B5 G5 E5 - F#5 D#5 B4 D#5 E5 - - -
    `),
    harmony: parseNotes(`
      B4 - G5 F#5 E5 D5 B4 -  B4 C5 D5 E5 F#5 - G5 -
      A5 - G5 F#5 G5 - E5 -   D5 E5 F#5 D5 F#5 - - -
      B4 E5 G5 - B5 B5 A5 G5  F#5 G5 A5 F#5 D#5 - B4 -
      B4 D5 E5 F#5 G5 E5 B4 - D#5 B4 F#4 B4 B4 - - -
    `),
    arp: parseEighths(`
      E4 G4 B4 E5  D4 F#4 A4 D5  C4 E4 G4 C5  B3 D#4 F#4 B4
      E4 G4 B4 E5  A4 C5 E5 C5   F#4 A4 D#5 A4  E4 G4 B4 E5
    `),
    bass: parseNotes(`
      E2 E2 E3 E2 E2 B2 E2 D3  D2 D2 D3 D2 D2 A2 D2 F#2
      C2 C2 C3 C2 G2 G3 G2 E2  B1 B2 B1 F#2 B1 F#2 B2 D#3
      E2 E3 E2 B2 G2 B2 E3 B2  A2 E3 A2 C3 B2 F#3 B2 D#3
      E2 B2 G2 E2 C3 G2 A2 F#2 B2 F#2 D#2 B1 E2 - - -
    `),
    drums: parseDrums('XKHSXKHSXKHSXAAH XKHSXKHSXKHSA.AA XKHSXKHSXKHSXAAH XKHSXKHSXKHSSAAX'),
  },

  // 5) Tema Campeão (Neve / Gruta) — épico em Dó menor harmônico (148 BPM)
  champion: {
    id: 'champion',
    bpm: 148,
    steps: 64,
    leadWave: 'square',
    harmonyWave: 'sawtooth',
    lead: parseNotes(`
      C5 - Eb5 G5 C6 - B5 G5  Ab5 - G5 F5 G5 - D5 -
      Eb5 - G5 Bb5 Eb6 - D6 Bb5 C6 - B5 C6 G5 - - -
      F5 - Ab5 C6 F6 - Eb6 D6  Eb6 - C6 Ab5 G5 - B5 -
      C6 G5 Eb5 C5 D5 - G5 F5  Eb5 D5 B4 D5 C5 - - -
    `),
    harmony: parseNotes(`
      G4 - C5 Eb5 G5 - G5 D5   F5 - Eb5 D5 Eb5 - B4 -
      Bb4 - Eb5 G5 Bb5 - Bb5 F5 G5 - G5 G5 Eb5 - - -
      C5 - F5 Ab5 C6 - Bb5 B5  C6 - Ab5 F5 D5 - G5 -
      G5 Eb5 C5 G4 B4 - D5 D5  C5 B4 G4 B4 G4 - - -
    `),
    arp: parseEighths(`
      C4 Eb4 G4 C5  Ab3 C4 Eb4 Ab4  F4 Ab4 C5 Ab4  G4 B4 D5 B4
      Eb4 G4 Bb4 Eb5  Ab4 C5 Eb5 C5  D4 F4 Ab4 D5  G4 B4 D5 G5
    `),
    bass: parseNotes(`
      C2 C3 C2 C3 G2 G3 B2 G2  Ab1 Ab2 Eb2 Ab2 G1 G2 D2 G2
      Eb2 Eb3 Bb2 G2 Bb1 Bb2 F2 D2 C2 G2 C3 G2 Eb2 C2 G1 B1
      F1 F2 C2 F2 Bb1 Bb2 F2 Bb2 Eb2 Bb2 Ab2 F2 G2 D3 G2 B2
      C3 G2 Eb2 C2 F2 C2 G2 B2 C2 G2 D2 G2 C2 - - -
    `),
    drums: parseDrums('XKHSA.HSX.XHA.HS XKHSA.HSXKHSA.AA XKHSA.HSX.XHA.HS XKHSXKHSA.A.S.AA'),
  },

  // 6) Vitória — fanfarra curta + loop celebratório em Dó maior (136 BPM)
  victory: {
    id: 'victory',
    bpm: 136,
    steps: 32,
    leadWave: 'square',
    harmonyWave: 'triangle',
    introSteps: parseNotes('G4 C5 E5 G5 E5 G5 C6 - - - - - - - - -'),
    lead: parseNotes(`
      C5 E5 G5 - E5 G5 C6 -  A5 G5 F5 E5 D5 - G5 -
      E5 G5 C6 - B5 A5 G5 -  F5 E5 D5 G5 C6 - - -
    `),
    harmony: parseNotes(`
      G4 C5 E5 - C5 E5 G5 -  F5 E5 D5 C5 B4 - D5 -
      C5 E5 G5 - G5 F5 E5 -  D5 C5 B4 D5 E5 - - -
    `),
    arp: parseEighths(`
      C5 E5 G5 C6  F4 A4 C5 F5  G4 B4 D5 G5  C5 E5 G5 C6
    `),
    bass: parseNotes(`
      C3 - G2 - C3 - E3 -  F2 - C3 - G2 - D3 -
      C3 - E3 - G2 - C3 -  F2 - G2 - C3 - G2 -
    `),
    drums: parseDrums('X.H.A.H.X.XHA.HS X.H.A.H.X.A.S.AA'),
  },

  // 7) Derrota / Empate — recuperação serena em Fá maior (96 BPM)
  defeat: {
    id: 'defeat',
    bpm: 96,
    steps: 32,
    leadWave: 'triangle',
    harmonyWave: 'sine',
    lead: parseNotes(`
      A4 - C5 - F5 - E5 -  D5 - C5 - A4 - - -
      Bb4 - D5 - C5 - A4 -  G4 - A4 - F4 - - -
    `),
    harmony: parseNotes(`
      F4 - A4 - C5 - Bb4 -  Bb4 - A4 - F4 - - -
      G4 - Bb4 - A4 - F4 -  E4 - E4 - C4 - - -
    `),
    arp: parseEighths(`
      F4 A4 C5 A4  Bb3 D4 F4 D4  C4 E4 G4 E4  F4 A4 C5 A4
    `),
    bass: parseNotes(`
      F2 - C3 - A2 - F2 -  Bb2 - F2 - C3 - F2 -
      G2 - Bb2 - C3 - G2 -  C2 - G2 - F2 - - -
    `),
    drums: parseDrums('K...H...S...H... K...H...S...H.H.'),
  },
};
