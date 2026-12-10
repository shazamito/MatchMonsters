import { describe, expect, it } from 'vitest';
import { createMatch, DEFAULT_CONFIG, publicView } from '@mm/engine';
import { CATALOG } from '@mm/content';
import { biomeToBattleTrack, computeBattleIntensity, noteToHz, TRACKS, type SectionData, type TrackId } from '../src/audio/tracks.ts';
import { computeBattleMood } from '../src/audio/mood.ts';
import { musicCueFor } from '../src/audio/cues.ts';

function checkSection(name: string, s: SectionData, requireStrings: boolean) {
  expect(s.steps, `${name} steps`).toBeGreaterThan(0);
  expect(s.drums, `${name} drums length`).toHaveLength(s.steps);
  expect(s.lead.length, `${name} lead`).toBeGreaterThan(0);
  expect(s.harmony.length, `${name} harmony`).toBeGreaterThan(0);
  if (requireStrings) expect(s.strings.length, `${name} strings`).toBeGreaterThan(0);
  expect(s.chords.length, `${name} chords`).toBeGreaterThan(0);
  expect(s.bass.length, `${name} bass`).toBeGreaterThan(0);
  for (const list of [s.lead, s.harmony, s.strings, s.chords, s.bass]) {
    for (const ev of list) {
      expect(ev.step, `${name} step bounds`).toBeGreaterThanOrEqual(0);
      expect(ev.step, `${name} step < steps`).toBeLessThan(s.steps);
      expect(ev.dur, `${name} dur > 0`).toBeGreaterThan(0);
    }
  }
}

describe('trilha sonora adaptativa (chiptune de RPG portátil, composição original)', () => {
  it('converte notas musicais para Hz corretamente', () => {
    expect(noteToHz('A4')).toBeCloseTo(440, 2);
    expect(noteToHz('C4')).toBeCloseTo(261.63, 1);
    expect(noteToHz('G5')).toBeCloseTo(783.99, 1);
  });

  it('todas as 7 faixas têm múltiplas camadas, duração completa e intros íntegros', () => {
    const expectedIds: TrackId[] = ['title', 'prep', 'trainer', 'gym', 'champion', 'victory', 'defeat'];
    expect(Object.keys(TRACKS).sort()).toEqual([...expectedIds].sort());
    for (const id of expectedIds) {
      const spec = TRACKS[id];
      expect(spec.bpm).toBeGreaterThan(60);
      expect(spec.steps).toBeGreaterThanOrEqual(128);
      checkSection(id, spec, true);
      if (spec.intro) checkSection(`${id}:intro`, spec.intro, false);
    }
    for (const battleId of ['trainer', 'gym', 'champion'] as const) {
      expect(TRACKS[battleId].steps).toBe(256); // 16 compassos completos (A-A'-B-C)
      expect(TRACKS[battleId].intro?.steps).toBe(32); // 2 compassos de introdução
    }
  });

  it('escolhe tema pelo cenário em auto e respeita seleção manual', () => {
    expect(biomeToBattleTrack('rio', 'auto')).toBe('trainer');
    expect(biomeToBattleTrack('floresta', 'auto')).toBe('trainer');
    expect(biomeToBattleTrack('vulcao', 'auto')).toBe('gym');
    expect(biomeToBattleTrack('canion', 'auto')).toBe('gym');
    expect(biomeToBattleTrack('neve', 'auto')).toBe('champion');
    expect(biomeToBattleTrack('gruta', 'auto')).toBe('champion');
    expect(biomeToBattleTrack('rio', 'champion')).toBe('champion');
    expect(biomeToBattleTrack('gruta', 'trainer')).toBe('trainer');
  });

  it('humor da batalha: abertura calma, aquecida, reta final, placar, vez e relógio', () => {
    const { state } = createMatch(
      {
        matchId: 'music-test',
        config: { ...DEFAULT_CONFIG, mode: 'duel' },
        seats: [
          { seat: 0, formIds: ['emberpaw', 'bubblin'] },
          { seat: 1, formIds: ['cindrake', 'pebblor'] },
        ],
        firstSeat: 0,
      },
      CATALOG,
      [1, 2, 3, 4],
    );
    const v0 = publicView(state, 0);
    expect(computeBattleIntensity(v0)).toBe(0);
    const calm = computeBattleMood(v0, 0);
    expect(calm.balance).toBe(0);
    expect(calm.pinch).toBe(false);
    expect(calm.myTurn).toBe(v0.turn.seat === 0);

    const vEvo = structuredClone(v0);
    vEvo.players[0]!.monsters[0]!.stage = 2;
    expect(computeBattleIntensity(vEvo)).toBe(1);

    const vLate = structuredClone(v0);
    vLate.turn.round = 8;
    expect(computeBattleIntensity(vLate)).toBe(1);

    // Rival quase derrotado: reta final, e eu estou vencendo (camada de brilho).
    const vLow = structuredClone(v0);
    vLow.players[1]!.hp = Math.floor(vLow.players[1]!.maxHp * 0.25);
    expect(computeBattleIntensity(vLow)).toBe(2);
    expect(computeBattleMood(vLow, 0).balance).toBeGreaterThan(0.5);
    expect(computeBattleMood(vLow, 1).balance).toBeLessThan(-0.5);
    expect(computeBattleMood(vLow, 1).danger).toBe(true);
    expect(computeBattleMood(vLow, 0).danger).toBe(false);

    const vPressure = structuredClone(v0);
    (vPressure as { pressurePct?: number }).pressurePct = 60;
    expect(computeBattleIntensity(vPressure)).toBe(2);

    // Relógio: urgência só na sua vez, nos últimos segundos, e nunca em sala sem limite.
    const timing = { windowId: 1, seat: 0, openedAt: 0, deadlineAt: 25_000, durationMs: 25_000, unlimited: false };
    expect(computeBattleMood(v0, 0, timing, 5_000).urgency).toBe(0);
    const late = computeBattleMood(v0, 0, timing, 22_500).urgency;
    expect(late).toBeGreaterThan(0.5);
    expect(computeBattleMood(v0, 0, timing, 24_900).urgency).toBeGreaterThan(late);
    expect(computeBattleMood(v0, 1, timing, 24_900).urgency).toBe(0);
    expect(computeBattleMood(v0, 1, timing, 24_900).myTurn).toBe(false);
    expect(computeBattleMood(v0, 0, { ...timing, unlimited: true }, 24_900).urgency).toBe(0);
  });

  it('lances da partida viram destaques musicais', () => {
    const base = { id: 1, root: 'r', cascade: 0 };
    expect(musicCueFor({ ...base, type: 'EVOLVED', seat: 0, slot: 0, from: 'a', to: 'b' }, 0)).toBe('big');
    expect(musicCueFor({ ...base, cascade: 2, type: 'MATCH_FOUND', seat: 0, cat: 'fruit', tiles: [], maxLine: 3, size: 3, source: 'natural' } as never, 0)).toBe('cascade');
    expect(musicCueFor({ ...base, type: 'MATCH_FOUND', seat: 0, cat: 'fruit', tiles: [], maxLine: 3, size: 3, source: 'swap' } as never, 0)).toBeNull();
    expect(musicCueFor({ ...base, type: 'TURN_STARTED', seat: 1, ownTurnNo: 1, round: 1, turnId: 1 }, 0)).toBeNull();
    expect(musicCueFor({ ...base, type: 'TURN_STARTED', seat: 0, ownTurnNo: 1, round: 1, turnId: 1 }, 0)).toBe('turn');
  });
});
