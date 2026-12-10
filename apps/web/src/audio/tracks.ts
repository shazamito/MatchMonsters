import type { Biome, PublicMatchView } from '@mm/engine';
import type { BattleTrackPref } from '../prefs.ts';

export type TrackId = 'title' | 'prep' | 'trainer' | 'gym' | 'champion' | 'victory' | 'defeat';
export type BattleTrackId = 'trainer' | 'gym' | 'champion';
export type BattleIntensity = 0 | 1 | 2;
export type TimbrePreset = 'adventure' | 'battle_brass' | 'battle_rock' | 'battle_epic' | 'fanfare' | 'calm';

export const TRACK_LABEL: Record<BattleTrackPref, string> = {
  auto: 'Trilha automática (cenário)',
  trainer: 'Tema Treinador (Rota/Campo)',
  gym: 'Tema Ginásio (Arena)',
  champion: 'Tema Campeão (Épico)',
};

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'C' | 'T1' | 'T2' | 'T3';

export interface NoteEvent {
  step: number;
  note: string;
  dur: number;
  vel?: number;
}

export interface ChordEvent {
  step: number;
  notes: readonly string[];
  dur: number;
  vel?: number;
}

export interface SectionData {
  steps: number;
  lead: readonly NoteEvent[];
  harmony: readonly NoteEvent[];
  strings: readonly NoteEvent[];
  chords: readonly ChordEvent[];
  bass: readonly NoteEvent[];
  drums: readonly (readonly DrumHit[])[];
}

export interface TrackSpec extends SectionData {
  id: TrackId;
  bpm: number;
  timbre: TimbrePreset;
  intro?: SectionData;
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

/** Constrói eventos musicais contínuos com durações explícitas (`Nota:semicolcheias`, `-:pausa`). */
function notesSeq(str: string, defaultVel = 1): NoteEvent[] {
  const out: NoteEvent[] = [];
  let step = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const [rawNote, rawDur, rawVel] = tok.split(':');
    const dur = Number(rawDur ?? 1);
    if (rawNote && rawNote !== '-' && rawNote !== '.') {
      out.push({ step, note: rawNote, dur, vel: rawVel ? Number(rawVel) : defaultVel });
    }
    step += dur;
  }
  return out;
}

/** Constrói acordes sustentados (`C4,E4,G4:16`). */
function chordSeq(str: string, defaultVel = 1): ChordEvent[] {
  const out: ChordEvent[] = [];
  let step = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const [rawNotes, rawDur] = tok.split(':');
    const dur = Number(rawDur ?? 16);
    if (rawNotes && rawNotes !== '-' && rawNotes !== '.') {
      out.push({ step, notes: rawNotes.split(','), dur, vel: defaultVel });
    }
    step += dur;
  }
  return out;
}

/** Gera ostinato veloz de cordas em semicolcheias/colcheias sobre uma sequência de acordes. */
function stringOstinato(chords: readonly ChordEvent[], mode: 'gallop' | 'sixteen' | 'eighth' | 'arpeggio'): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (const ch of chords) {
    const n = ch.notes;
    if (n.length === 0) continue;
    if (mode === 'eighth') {
      for (let off = 0; off < ch.dur; off += 2) {
        const idx = (off / 2) % n.length;
        out.push({ step: ch.step + off, note: n[idx]!, dur: 2, vel: 0.72 });
      }
    } else if (mode === 'sixteen') {
      const pat = [0, 1, 2 % n.length, 1];
      for (let off = 0; off < ch.dur; off += 1) {
        const idx = pat[off % pat.length]!;
        out.push({ step: ch.step + off, note: n[idx]!, dur: 1, vel: off % 4 === 0 ? 0.88 : 0.62 });
      }
    } else if (mode === 'arpeggio') {
      const pat = [0, 2 % n.length, 1, 2 % n.length];
      for (let off = 0; off < ch.dur; off += 2) {
        const idx = pat[(off / 2) % pat.length]!;
        out.push({ step: ch.step + off, note: n[idx]!, dur: 2, vel: 0.78 });
      }
    } else {
      // Galope clássico estilo Pokémon Battle: 1-2-3-4-5-6... com acento em colcheia + duas semicolcheias
      const hits = [0, 2, 3, 4, 6, 7];
      for (let base = 0; base < ch.dur; base += 8) {
        for (const h of hits) {
          if (base + h >= ch.dur) break;
          const isLong = h === 0 || h === 4;
          const idx = (h === 0 ? 0 : h === 4 ? 2 : 1) % n.length;
          out.push({ step: ch.step + base + h, note: n[idx]!, dur: isLong ? 2 : 1, vel: isLong ? 0.85 : 0.68 });
        }
      }
    }
  }
  return out;
}

const DRUM_TOKEN: Record<string, readonly DrumHit[]> = {
  '.': [],
  K: ['K'],
  S: ['S'],
  H: ['H'],
  O: ['O'],
  C: ['C'],
  X: ['K', 'H'],
  A: ['S', 'H'],
  Y: ['K', 'C'],
  Z: ['S', 'O'],
  '1': ['T1'],
  '2': ['T2'],
  '3': ['T3'],
};

function drumSeq(pattern: string): (readonly DrumHit[])[] {
  return pattern
    .replace(/\s+/g, '')
    .split('')
    .map((ch) => DRUM_TOKEN[ch] ?? []);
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

/** Varia arranjo, harmonia e andamento conforme estágio dos monstros, rodada e vida crítica. */
export function computeBattleIntensity(match: PublicMatchView | null | undefined): BattleIntensity {
  if (!match) return 0;
  const pressure = (match as { pressurePct?: number }).pressurePct ?? 100;
  if (pressure < 100) return 2;
  const alive = match.players.filter((p) => !p.eliminated);
  if (alive.some((p) => p.maxHp > 0 && p.hp / p.maxHp <= 0.3)) return 2;
  if (alive.some((p) => p.monsters.some((m) => m.stage === 2)) || match.turn.round >= 8) return 1;
  return 0;
}

// ---------------------------------------------------------------------------
// 1. BOSS RIVAL / MINI-BOSS (164 BPM, 16 compassos em Ré menor harmônico / Frígio)
// Agressivo estilo Rival/Giratina: corrida frenética + virada em Eb -> A7
// ---------------------------------------------------------------------------
const trainerChords = chordSeq(`
  D4,F4,A4:16  C4,E4,G4:16  Bb3,D4,F4:16  A3,C#4,E4,G4:16
  D4,F4,A4:16  G4,Bb4,D5:16 Eb4,G4,Bb4:16 A4,C#5,E5:16
  Bb3,D4,F4:16 C4,E4,G4:16  D4,F4,A4:16   G3,Bb3,D4:16
  Eb4,G4,Bb4:16 A3,C#4,E4,G4:16 Bb3,D4,F4:8 C#4,E4,G4:8 A4,C#5,E5:16
`);

const trainerIntroChords = chordSeq('D4,F4,A4:16 A3,C#4,E4,G4:16');

// ---------------------------------------------------------------------------
// 2. BOSS LENDÁRIO / GINÁSIO (170 BPM, 16 compassos em Mi menor / Frígio)
// Guitarra rock + bumbo duplo estilo Rayquaza / Ho-Oh / Ginásio intenso
// ---------------------------------------------------------------------------
const gymChords = chordSeq(`
  E4,G4,B4:16  F4,A4,C5:16  G4,B4,D5:16  B3,D#4,F#4,A4:16
  E4,G4,B4:16  D4,F#4,A4:16 C4,E4,G4:16  B3,D#4,F#4:16
  C4,E4,G4:16  D4,F#4,A4:16 E4,G4,B4:16  G4,B4,D5:16
  F4,A4,C5:16  D4,F#4,A4:16 C4,E4,G4:8 D4,F#4,A4:8 B3,D#4,F#4,A4:16
`);

const gymIntroChords = chordSeq('E4,G4,B4:16 B3,D#4,F#4,A4:16');

// ---------------------------------------------------------------------------
// 3. FINAL BOSS / CAMPEÃO (168 BPM, 16 compassos em Dó menor harmônico)
// Estilo Cynthia / Red / Lance: cascata de piano 16th + órgão sombrio + virada épica
// ---------------------------------------------------------------------------
const champChords = chordSeq(`
  C4,Eb4,G4:16  Ab3,C4,Eb4:16 F4,Ab4,C5:16  G4,B4,D5,F5:16
  C4,Eb4,G4:16  Db4,F4,Ab4:16 D4,F4,Ab4:16 G4,B4,D5:16
  Ab3,C4,Eb4:16 Bb3,D4,F4:16  C4,Eb4,G4:16 G4,Bb4,Eb5:16
  F4,Ab4,C5:16  D4,F4,Ab4,B4:16 Ab3,C4,Eb4:8 G4,B4,D5:8 C4,Eb4,G4:16
`);

const champIntroChords = chordSeq('C4,Eb4,G4:16 G4,B4,D5,F5:16');

// ---------------------------------------------------------------------------
// 4. AVENTURA / TÍTULO (120 BPM, 16 compassos em Sol maior)
// ---------------------------------------------------------------------------
const titleChords = chordSeq(`
  G4,B4,D5:16  D4,F#4,A4:16 E4,G4,B4:16  B3,D4,F#4:16
  C4,E4,G4:16  G4,B4,D5:16  A4,C5,E5:16  D4,F#4,A4:16
  E4,G4,B4:16  C4,E4,G4:16  G4,B4,D5:16  D4,F#4,A4:16
  C4,E4,G4:16  A4,C5,E5:16  D4,F#4,A4:16 G4,B4,D5:16
`);

// ---------------------------------------------------------------------------
// 5. PREPARAÇÃO / DRAFT (134 BPM, 8 compassos em Lá menor)
// ---------------------------------------------------------------------------
const prepChords = chordSeq(`
  A3,C4,E4:16 G3,B3,D4:16 F3,A3,C4:16 E3,G3,B3:16
  D4,F4,A4:16 C4,E4,G4:16 F3,A3,C4:8 D4,F4,A4:8 E4,G#4,B4:16
`);

// ---------------------------------------------------------------------------
// 6. VITÓRIA (138 BPM, intro 2 compassos + loop 8 compassos em Dó maior)
// ---------------------------------------------------------------------------
const victoryChords = chordSeq(`
  C4,E4,G4:16 G3,B3,D4:16 A3,C4,E4:16 F3,A3,C4:16
  C4,E4,G4:16 F3,A3,C4:16 D4,F4,A4:8 G4,B4,D5:8 C4,E4,G4:16
`);

// ---------------------------------------------------------------------------
// 7. DERROTA / CENTRO DE CURA (92 BPM, 8 compassos em Fá maior)
// ---------------------------------------------------------------------------
const defeatChords = chordSeq(`
  F3,A3,C4:16 C4,E4,G4:16 D4,F4,A4:16 Bb3,D4,F4:16
  F3,A3,C4:16 G3,Bb3,D4:16 C4,E4,G4:16 F3,A3,C4:16
`);

export const TRACKS: Record<TrackId, TrackSpec> = {
  title: {
    id: 'title',
    bpm: 120,
    steps: 256,
    timbre: 'adventure',
    lead: notesSeq(`
      D5:2 G5:2 A5:2 B5:4 A5:2 G5:4  F#5:4 D5:2 F#5:2 A5:4 F#5:4
      E5:2 G5:2 B5:4 A5:2 G5:2 F#5:4 D5:4 F#5:2 B4:2 D5:4 -:4
      E5:2 G5:2 C6:4 B5:2 A5:2 G5:4  B5:4 D6:4 B5:2 G5:2 D5:4
      C6:2 B5:2 A5:2 G5:2 F#5:4 E5:2 D5:2 F#5:4 A5:4 G5:4 -:4

      B5:2 G5:2 E5:4 G5:2 B5:2 A5:4 C6:2 A5:2 E5:4 G5:2 A5:2
      B5:4 D6:4 B5:2 A5:2 G5:4 F#5:4 D5:4 A5:4 F#5:4
      E5:2 G5:2 C6:4 B5:2 C6:2 A5:4  A5:2 B5:2 C6:4 E6:2 C6:2 A5:4
      D6:4 C6:2 B5:2 A5:4 F#5:4 G5:8 -:8
    `),
    harmony: notesSeq(`
      B4:2 D5:2 F#5:2 G5:4 F#5:2 D5:4 D5:4 A4:2 D5:2 F#5:4 D5:4
      B4:2 E5:2 G5:4 F#5:2 E5:2 D5:4 B4:4 D5:2 G4:2 B4:4 -:4
      C5:2 E5:2 G5:4 G5:2 F#5:2 E5:4 G5:4 B5:4 G5:2 D5:2 B4:4
      A5:2 G5:2 F#5:2 E5:2 D5:4 C5:2 A4:2 D5:4 F#5:4 D5:4 -:4

      G5:2 E5:2 B4:4 E5:2 G5:2 E5:4 A5:2 E5:2 C5:4 E5:2 F#5:2
      G5:4 B5:4 G5:2 F#5:2 D5:4 D5:4 A4:4 F#5:4 D5:4
      C5:2 E5:2 G5:4 G5:2 A5:2 E5:4 E5:2 G5:2 A5:4 C6:2 A5:2 E5:4
      A5:4 A5:2 G5:2 F#5:4 D5:4 D5:8 -:8
    `),
    strings: stringOstinato(titleChords, 'arpeggio'),
    chords: titleChords,
    bass: notesSeq(`
      G2:4 D3:4 G2:4 B2:4  D2:4 A2:4 D3:4 F#2:4 E2:4 B2:4 E3:4 B2:4 B1:4 F#2:4 B2:4 F#2:4
      C2:4 G2:4 C3:4 G2:4  G2:4 D3:4 G3:4 D3:4 A2:4 E3:4 A2:4 E3:4 D2:4 A2:4 D3:4 F#2:4
      E2:4 B2:4 E3:4 B2:4  C2:4 G2:4 C3:4 G2:4 G2:4 D3:4 G3:4 D3:4 D2:4 A2:4 D3:4 A2:4
      C2:4 G2:4 C3:4 G2:4  A2:4 E3:4 A2:4 E3:4 D2:4 A2:4 D3:4 F#2:4 G2:4 D3:4 G2:4 -:4
    `),
    drums: drumSeq(`
      K.H.S.H.K.KHS.H. K.H.S.H.K.KHS.HS K.H.S.H.K.KHS.H. K.H.S.H.K.HS1233
      Y.H.S.H.K.KHS.H. K.H.S.H.K.KHS.HS K.H.S.H.K.KHS.H. K.H.S.H.K.KHS.A.
      Y.H.S.H.K.KHS.H. K.H.S.H.K.KHS.HS K.H.S.H.K.KHS.H. K.H.S.H.K.HS1233
      Y.H.S.H.K.KHS.H. K.H.S.H.K.KHS.HS K.H.S.H.K.KHS.H. K.H.S.H.K.SS1233
    `),
  },

  prep: {
    id: 'prep',
    bpm: 134,
    steps: 128,
    timbre: 'battle_brass',
    lead: notesSeq(`
      A4:2 C5:2 E5:4 A5:4 G5:2 E5:2  B4:2 D5:2 G5:4 F5:2 D5:2 B4:2 G4:2
      A4:2 C5:2 F5:4 E5:2 D5:2 C5:4  B4:4 E5:4 G#5:4 E5:4
      F5:2 D5:2 A5:4 G5:2 F5:2 E5:4  E5:2 C5:2 G5:4 F5:2 E5:2 D5:4
      C5:2 A4:2 F5:4 D5:2 B4:2 G5:4  E5:4 G#5:4 A5:4 -:4
    `),
    harmony: notesSeq(`
      E4:2 A4:2 C5:4 E5:4 D5:2 C5:2  G4:2 B4:2 D5:4 B4:2 G4:2 G4:2 D4:2
      F4:2 A4:2 C5:4 C5:2 B4:2 A4:4  G#4:4 B4:4 E5:4 B4:4
      D5:2 A4:2 F5:4 E5:2 D5:2 C5:4  C5:2 G4:2 E5:4 D5:2 C5:2 B4:4
      A4:2 F4:2 C5:4 B4:2 G4:2 D5:4  B4:4 E5:4 E5:4 -:4
    `),
    strings: stringOstinato(prepChords, 'gallop'),
    chords: prepChords,
    bass: notesSeq(`
      A2:2 A2:2 A3:2 A2:2 A2:2 E3:2 A2:2 G2:2 G2:2 G2:2 G3:2 G2:2 G2:2 D3:2 G2:2 E2:2
      F2:2 F2:2 F3:2 F2:2 F2:2 C3:2 F2:2 D2:2 E2:2 E2:2 E3:2 E2:2 E2:2 B2:2 E2:2 G#2:2
      D2:2 D3:2 D2:2 D3:2 D2:2 A2:2 D2:2 F2:2 C2:2 C3:2 C2:2 C3:2 C2:2 G2:2 C2:2 E2:2
      F2:2 C3:2 F2:2 D2:2 G2:2 D3:2 G2:2 D2:2 E2:2 B2:2 E3:2 E2:2 E3:2 G#2:2 B2:2 E2:2
    `),
    drums: drumSeq(`
      Y.H.A.H.X.XHA.HS X.H.A.H.X.XHA.AA X.H.A.H.X.XHA.HS X.H.A.H.X.A.S123
      Y.H.A.H.X.XHA.HS X.H.A.H.X.XHA.AA X.H.A.H.X.XHA.HS X.H.A.H.X.SSS123
    `),
  },

  trainer: {
    id: 'trainer',
    bpm: 164,
    steps: 256,
    timbre: 'battle_brass',
    intro: {
      steps: 32,
      lead: notesSeq('D5:1 F5:1 A5:1 C#6:1 D6:1 A5:1 F5:1 D5:1 Bb5:2 A5:2 G5:2 F5:2  E5:2 G5:2 Bb5:2 A5:2 C#6:2 E6:2 A5:4'),
      harmony: notesSeq('A4:1 D5:1 F5:1 A5:1 A5:1 F5:1 D5:1 A4:1 G5:2 F5:2 E5:2 D5:2  C#5:2 E5:2 G5:2 E5:2 A5:2 C#6:2 E5:4'),
      strings: stringOstinato(trainerIntroChords, 'sixteen'),
      chords: trainerIntroChords,
      bass: notesSeq('D2:2 D2:2 D3:2 D2:2 D2:2 D3:2 F2:2 A2:2  A1:2 A2:2 A1:2 A2:2 C#2:2 E2:2 A2:4'),
      drums: drumSeq('123K123K332211SS YKKHAAKKXKKSS123'),
    },
    lead: notesSeq(`
      D5:2 F5:2 A5:3 D6:1 C#6:2 A5:2 F5:2 D5:2  E5:2 G5:2 C6:4 B5:2 A5:2 G5:4
      Bb5:3 A5:1 G5:2 F5:2 E5:2 F5:2 G5:2 Bb5:2  A5:4 E5:4 C#6:4 A5:4
      D5:2 F5:2 A5:3 D6:1 F6:3 E6:1 D6:2 C6:2  Bb5:2 D6:2 G6:4 F6:2 E6:2 D6:4
      Eb6:3 D6:1 Bb5:2 G5:2 F5:2 Eb5:2 D5:2 Eb5:2 E5:4 A5:4 C#6:4 -:4

      Bb5:4 F6:4 D6:2 Eb6:2 F6:4  G6:3 F6:1 Eb6:2 D6:2 C6:4 G5:4
      A5:4 D6:4 F6:2 E6:2 D6:4  G5:2 Bb5:2 D6:4 Bb5:4 G5:4
      Eb6:4 Bb5:4 G5:2 Bb5:2 Eb6:4  C#6:4 A5:4 E5:4 A5:4
      Bb5:2 C6:2 D6:2 F6:2 E6:2 C#6:2 A5:2 G5:2 F5:2 E5:2 D5:2 C#5:2 D5:6 -:2
    `),
    harmony: notesSeq(`
      A4:2 D5:2 F5:3 A5:1 G5:2 F5:2 D5:2 A4:2  C5:2 E5:2 G5:4 G5:2 F5:2 E5:4
      F5:3 F5:1 D5:2 D5:2 C#5:2 D5:2 E5:2 G5:2  E5:4 C#5:4 A5:4 E5:4
      A4:2 D5:2 F5:3 A5:1 D6:3 C6:1 Bb5:2 A5:2  G5:2 Bb5:2 D6:4 D6:2 C6:2 Bb5:4
      Bb5:3 Bb5:1 G5:2 Eb5:2 D5:2 Bb4:2 Bb4:2 C#5:2 C#5:4 E5:4 A5:4 -:4

      F5:4 D6:4 Bb5:2 C6:2 D6:4  E6:3 D6:1 C6:2 Bb5:2 G5:4 E5:4
      F5:4 A5:4 D6:2 C#6:2 A5:4  D5:2 G5:2 Bb5:4 G5:4 D5:4
      Bb5:4 G5:4 Eb5:2 G5:2 Bb5:4  A5:4 E5:4 C#5:4 E5:4
      G5:2 A5:2 Bb5:2 D6:2 C#6:2 A5:2 E5:2 E5:2 D5:2 C#5:2 A4:2 A4:2 A4:6 -:2
    `),
    strings: stringOstinato(trainerChords, 'sixteen'),
    chords: trainerChords,
    bass: notesSeq(`
      D2:2 D3:2 D2:2 D3:2 D2:2 D2:2 F2:2 A2:2  C2:2 C3:2 C2:2 C3:2 C2:2 G2:2 E2:2 C2:2
      Bb1:2 Bb2:2 Bb1:2 Bb2:2 Bb1:2 F2:2 D2:2 F2:2  A1:2 A2:2 A1:2 E2:2 A2:2 G2:2 F2:2 E2:2
      D2:2 D3:2 D2:2 D3:2 D2:2 A2:2 F2:2 D2:2  G2:2 D3:2 G2:2 Bb2:2 G2:2 D3:2 Bb2:2 G2:2
      Eb2:2 Bb2:2 Eb3:2 Bb2:2 Eb2:2 Bb2:2 G2:2 Eb2:2 A1:2 E2:2 A2:2 E2:2 A2:2 G2:2 F2:2 E2:2

      Bb1:2 F2:2 Bb2:2 F2:2 Bb1:2 F2:2 D2:2 Bb1:2  C2:2 G2:2 C3:2 G2:2 C2:2 G2:2 E2:2 C2:2
      D2:2 A2:2 D3:2 A2:2 D2:2 A2:2 F2:2 D2:2  G1:2 D2:2 G2:2 D2:2 G2:2 Bb2:2 D3:2 Bb2:2
      Eb2:2 Bb2:2 Eb3:2 Bb2:2 Eb2:2 Bb2:2 G2:2 Eb2:2 A1:2 E2:2 A2:2 C#3:2 A2:2 E2:2 C#2:2 A1:2
      Bb1:2 Bb2:2 Bb1:2 D2:2 C#2:2 A2:2 E2:2 A2:2 A1:2 E2:2 A2:2 E2:2 D2:6 -:2
    `),
    drums: drumSeq(`
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSSAKKSS112233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS YKKSSAKKSSSS1233
    `),
  },

  gym: {
    id: 'gym',
    bpm: 170,
    steps: 256,
    timbre: 'battle_rock',
    intro: {
      steps: 32,
      lead: notesSeq('E5:2 -:2 F5:2 -:2 G5:2 A5:2 B5:2 E6:2  D#6:1 C6:1 B5:1 A5:1 G5:1 F#5:1 E5:1 D#5:1 B4:4 -:4'),
      harmony: notesSeq('B4:2 -:2 C5:2 -:2 E5:2 F#5:2 G5:2 B5:2  A5:2 F#5:2 D#5:2 C5:2 B4:4 -:4'),
      strings: stringOstinato(gymIntroChords, 'sixteen'),
      chords: gymIntroChords,
      bass: notesSeq('E2:2 E2:2 F2:2 F2:2 G2:2 A2:2 B2:2 E3:2  B1:2 B2:2 A2:2 F#2:2 B2:4 B1:4'),
      drums: drumSeq('Y.K.Y.K.KKHSA.HS Y.K.XKSS112233SS'),
    },
    lead: notesSeq(`
      E5:4 B5:3 A5:1 G5:2 F5:2 E5:4  F5:2 A5:2 C6:4 B5:2 A5:2 G5:4
      G5:2 B5:2 D6:4 C6:2 B5:2 A5:4  B5:3 A5:1 F#5:2 D#5:2 B5:6 -:2
      E5:2 G5:2 B5:3 E6:1 F6:2 E6:2 D6:2 C6:2  D6:4 A5:4 F#5:4 D5:4
      E5:2 G5:2 C6:4 B5:2 A5:2 G5:2 F#5:2  B5:4 D#6:4 E6:4 -:4

      C6:4 G6:4 E6:2 F#6:2 G6:4  F#6:3 E6:1 D6:2 C6:2 B5:4 F#5:4
      G5:2 B5:2 E6:4 D6:2 C6:2 B5:4  D6:4 B5:4 G5:4 D5:4
      F5:2 A5:2 C6:4 F6:2 E6:2 D6:2 C6:2  D6:4 A5:4 F#5:4 D5:4
      E5:2 F#5:2 G5:2 A5:2 B5:2 C6:2 D6:2 E6:2  D#6:4 B5:4 E6:6 -:2
    `),
    harmony: notesSeq(`
      B4:4 G5:3 F#5:1 E5:2 D5:2 B4:4  C5:2 F5:2 A5:4 G5:2 F5:2 E5:4
      D5:2 G5:2 B5:4 A5:2 G5:2 F#5:4  F#5:3 F#5:1 D#5:2 B4:2 F#5:6 -:2
      B4:2 E5:2 G5:3 B5:1 D6:2 C6:2 B5:2 A5:2  A5:4 F#5:4 D5:4 A4:4
      C5:2 E5:2 G5:4 G5:2 F#5:2 E5:2 D#5:2  F#5:4 B5:4 B5:4 -:4

      G5:4 E6:4 C6:2 D6:2 E6:4  D6:3 C6:1 A5:2 A5:2 F#5:4 D5:4
      E5:2 G5:2 B5:4 B5:2 A5:2 G5:4  B5:4 G5:4 D5:4 B4:4
      C5:2 F5:2 A5:4 C6:2 C6:2 Bb5:2 A5:2  A5:4 F#5:4 D5:4 A4:4
      C5:2 D5:2 E5:2 F#5:2 G5:2 A5:2 B5:2 C6:2  B5:4 F#5:4 B5:6 -:2
    `),
    strings: stringOstinato(gymChords, 'sixteen'),
    chords: gymChords,
    bass: notesSeq(`
      E2:2 E3:2 E2:2 E3:2 E2:2 B2:2 E2:2 B2:2  F2:2 C3:2 F2:2 C3:2 F2:2 C3:2 A2:2 F2:2
      G2:2 D3:2 G2:2 D3:2 G2:2 D3:2 B2:2 G2:2  B1:2 F#2:2 B2:2 F#2:2 B1:2 D#2:2 F#2:2 B2:2
      E2:2 B2:2 E3:2 B2:2 E2:2 B2:2 G2:2 E2:2  D2:2 A2:2 D3:2 A2:2 D2:2 A2:2 F#2:2 D2:2
      C2:2 G2:2 C3:2 G2:2 C2:2 G2:2 E2:2 C2:2  B1:2 F#2:2 B2:2 D#3:2 B2:2 F#2:2 B1:4

      C2:2 G2:2 C3:2 G2:2 C2:2 G2:2 E2:2 C2:2  D2:2 A2:2 D3:2 A2:2 D2:2 A2:2 F#2:2 D2:2
      E2:2 B2:2 E3:2 B2:2 E2:2 B2:2 G2:2 E2:2  G2:2 D3:2 G3:2 D3:2 G2:2 D3:2 B2:2 G2:2
      F2:2 C3:2 F2:2 C3:2 F2:2 C3:2 A2:2 F2:2  D2:2 A2:2 D3:2 A2:2 D2:2 A2:2 F#2:2 D2:2
      C2:2 G2:2 D2:2 A2:2 E2:2 B2:2 G2:2 E2:2  B1:2 F#2:2 B2:2 D#3:2 E2:6 -:2
    `),
    drums: drumSeq(`
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSSAKKSS112233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS YKKSSAKKSSSS1233
    `),
  },

  champion: {
    id: 'champion',
    bpm: 168,
    steps: 256,
    timbre: 'battle_epic',
    intro: {
      steps: 32,
      // Cascata frenética de semicolcheias em Dó menor harmônico (assinatura de Champion Cynthia!)
      lead: notesSeq('C5:1 Eb5:1 G5:1 B5:1 C6:1 B5:1 G5:1 Eb5:1 Ab5:1 G5:1 F5:1 Eb5:1 D5:1 C5:1 B4:1 D5:1  G5:1 F5:1 D5:1 B4:1 G4:1 B4:1 D5:1 F5:1 G5:4 B5:4'),
      harmony: notesSeq('G4:1 C5:1 Eb5:1 G5:1 G5:1 Eb5:1 C5:1 G4:1 Eb5:1 D5:1 C5:1 B4:1 G4:1 G4:1 G4:1 B4:1  D5:1 B4:1 G4:1 F4:1 D4:1 G4:1 B4:1 D5:1 D5:4 G5:4'),
      strings: stringOstinato(champIntroChords, 'sixteen'),
      chords: champIntroChords,
      bass: notesSeq('C2:2 C3:2 C2:2 C3:2 C2:2 Eb2:2 G2:2 C3:2  G1:2 G2:2 F2:2 D2:2 G1:4 G2:4'),
      drums: drumSeq('123K123K123K123K Y.KKSSKKXKKSS123'),
    },
    lead: notesSeq(`
      C5:2 Eb5:2 G5:3 C6:1 B5:2 G5:2 Eb5:2 C5:2  Ab5:4 G5:2 F5:2 Eb5:4 C5:4
      F5:2 Ab5:2 C6:3 F6:1 Eb6:2 D6:2 C6:2 Ab5:2  G5:4 B5:4 D6:4 -:4
      C6:4 G5:2 Eb5:2 C5:2 Eb5:2 G5:4  Db6:3 C6:1 Bb5:2 Ab5:2 F5:4 Db5:4
      D5:2 F5:2 Ab5:4 B5:2 Ab5:2 F5:2 D5:2  G5:4 B5:4 C6:6 -:2

      Ab5:4 Eb6:4 C6:2 Db6:2 Eb6:4  F6:3 Eb6:1 D6:2 C6:2 Bb5:4 F5:4
      G5:2 Bb5:2 Eb6:4 D6:2 C6:2 Bb5:4  G6:4 Eb6:4 Bb5:4 G5:4
      F5:2 Ab5:2 C6:4 F6:2 Eb6:2 D6:2 C6:2  B5:4 F6:4 D6:4 Ab5:4
      Eb6:2 D6:2 C6:2 B5:2 C6:2 Eb6:2 G6:4  F6:2 D6:2 B5:2 G5:2 C6:6 -:2
    `),
    harmony: notesSeq(`
      G4:2 C5:2 Eb5:3 G5:1 G5:2 Eb5:2 C5:2 G4:2  Eb5:4 Eb5:2 C5:2 C5:4 Ab4:4
      C5:2 F5:2 Ab5:3 C6:1 C6:2 Bb5:2 Ab5:2 F5:2  D5:4 G5:4 B5:4 -:4
      G5:4 Eb5:2 C5:2 G4:2 C5:2 Eb5:4  Ab5:3 Ab5:1 F5:2 F5:2 Db5:4 Bb4:4
      Ab4:2 D5:2 F5:4 Ab5:2 F5:2 D5:2 B4:2  D5:4 G5:4 G5:6 -:2

      Eb5:4 C6:4 Ab5:2 Bb5:2 C6:4  D6:3 C6:1 Bb5:2 Ab5:2 F5:4 D5:4
      Eb5:2 G5:2 Bb5:4 Bb5:2 Ab5:2 G5:4  Eb6:4 Bb5:4 G5:4 Eb5:4
      C5:2 F5:2 Ab5:4 C6:2 C6:2 B5:2 Ab5:2  G5:4 D6:4 B5:4 F5:4
      C6:2 B5:2 Ab5:2 G5:2 G5:2 C6:2 Eb6:4  D6:2 B5:2 G5:2 D5:2 G5:6 -:2
    `),
    strings: stringOstinato(champChords, 'sixteen'),
    chords: champChords,
    bass: notesSeq(`
      C2:2 C3:2 C2:2 C3:2 C2:2 G2:2 Eb2:2 C2:2  Ab1:2 Eb2:2 Ab2:2 Eb2:2 Ab1:2 Eb2:2 C2:2 Ab1:2
      F1:2 C2:2 F2:2 C2:2 F1:2 C2:2 Ab1:2 F1:2  G1:2 D2:2 G2:2 D2:2 G1:2 D2:2 G2:2 B2:2
      C2:2 G2:2 C3:2 G2:2 C2:2 G2:2 Eb2:2 C2:2  Db2:2 Ab2:2 Db3:2 Ab2:2 Db2:2 Ab2:2 F2:2 Db2:2
      D2:2 Ab2:2 D3:2 Ab2:2 D2:2 Ab2:2 F2:2 D2:2  G1:2 D2:2 G2:2 B2:2 C2:2 G2:2 C2:4

      Ab1:2 Eb2:2 Ab2:2 Eb2:2 Ab1:2 Eb2:2 C2:2 Ab1:2  Bb1:2 F2:2 Bb2:2 F2:2 Bb1:2 F2:2 D2:2 Bb1:2
      C2:2 G2:2 C3:2 G2:2 C2:2 G2:2 Eb2:2 C2:2  Eb2:2 Bb2:2 Eb3:2 Bb2:2 Eb2:2 Bb2:2 G2:2 Eb2:2
      F1:2 C2:2 F2:2 C2:2 F1:2 C2:2 Ab1:2 F1:2  D2:2 Ab2:2 D3:2 Ab2:2 B1:2 F2:2 B2:2 D3:2
      Ab1:2 Eb2:2 Ab2:2 C3:2 G1:2 D2:2 G2:2 B2:2 C2:2 G2:2 C3:2 G2:2 C2:6 -:2
    `),
    drums: drumSeq(`
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSSAKKSS112233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS XKKSA.HSXXSS1233
      YKKSA.HSKKKSA.HS XKKSA.HSKKKSA.AA YKKSA.HSKKKSA.HS YKKSSAKKSSSS1233
    `),
  },

  victory: {
    id: 'victory',
    bpm: 138,
    steps: 128,
    timbre: 'fanfare',
    intro: {
      steps: 16,
      lead: notesSeq('G4:2 C5:2 E5:2 G5:2 E5:2 G5:2 C6:4'),
      harmony: notesSeq('E4:2 G4:2 C5:2 E5:2 C5:2 E5:2 G5:4'),
      strings: [],
      chords: chordSeq('C4,E4,G4:16'),
      bass: notesSeq('C3:4 G2:4 C3:4 E3:4'),
      drums: drumSeq('Y.XHA.XHX.XHY.12'),
    },
    lead: notesSeq(`
      E5:2 G5:2 C6:4 A5:2 G5:2 E5:4  D5:2 F5:2 B5:4 G5:4 D5:4
      E5:2 G5:2 C6:4 B5:2 A5:2 G5:4  A5:4 F5:4 C6:4 A5:4
      G5:2 A5:2 G5:2 E5:2 C6:4 G5:4  A5:2 B5:2 C6:4 F5:4 A5:4
      G5:2 E5:2 D5:2 F5:2 G5:4 B5:4 C6:8 -:8
    `),
    harmony: notesSeq(`
      C5:2 E5:2 G5:4 F5:2 E5:2 C5:4  B4:2 D5:2 G5:4 D5:4 B4:4
      C5:2 E5:2 E5:4 G5:2 F5:2 E5:4  F5:4 C5:4 A5:4 F5:4
      E5:2 F5:2 E5:2 C5:2 G5:4 E5:4  F5:2 G5:2 A5:4 C5:4 F5:4
      E5:2 C5:2 B4:2 D5:2 D5:4 G5:4 E5:8 -:8
    `),
    strings: stringOstinato(victoryChords, 'eighth'),
    chords: victoryChords,
    bass: notesSeq(`
      C3:4 G2:4 C3:4 E3:4  G2:4 D3:4 G2:4 B2:4  A2:4 E3:4 A2:4 E3:4  F2:4 C3:4 F2:4 A2:4
      C3:4 G2:4 C3:4 E3:4  F2:4 C3:4 F2:4 A2:4  D2:4 A2:4 G2:4 D3:4  C3:4 G2:4 C3:4 -:4
    `),
    drums: drumSeq(`
      Y.H.A.H.X.XHA.HS X.H.A.H.X.XHA.AA X.H.A.H.X.XHA.HS X.H.A.H.X.SS1233
      Y.H.A.H.X.XHA.HS X.H.A.H.X.XHA.AA X.H.A.H.X.XHA.HS X.H.A.H.X.A.S.Y.
    `),
  },

  defeat: {
    id: 'defeat',
    bpm: 92,
    steps: 128,
    timbre: 'calm',
    lead: notesSeq(`
      A4:4 C5:4 F5:4 E5:4  E5:4 C5:4 G4:8
      F5:4 E5:4 D5:4 A4:4  Bb4:4 C5:4 D5:8
      A4:4 F5:4 E5:4 C5:4  G5:4 F5:4 D5:8
      C5:4 E5:4 G5:4 E5:4  F5:8 -:8
    `),
    harmony: notesSeq(`
      F4:4 A4:4 C5:4 Bb4:4  G4:4 E4:4 C4:8
      A4:4 G4:4 F4:4 F4:4  F4:4 A4:4 Bb4:8
      F4:4 C5:4 G4:4 E4:4  D5:4 D5:4 Bb4:8
      G4:4 C5:4 Bb4:4 G4:4  A4:8 -:8
    `),
    strings: stringOstinato(defeatChords, 'arpeggio'),
    chords: defeatChords,
    bass: notesSeq(`
      F2:8 C3:8 C2:8 G2:8  D2:8 A2:8 Bb1:8 F2:8
      F2:8 C3:8 G2:8 D3:8  C2:8 G2:8 F2:8 C3:8
    `),
    drums: drumSeq(`
      K...H...S...H... K...H...S...H.H. K...H...S...H... K...H...S...H.H.
      K...H...S...H... K...H...S...H.H. K...H...S...H... K...H...S...H...
    `),
  },
};
