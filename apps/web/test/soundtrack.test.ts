import { describe, expect, it } from 'vitest';
import { createMatch, DEFAULT_CONFIG, publicView } from '@mm/engine';
import { CATALOG } from '@mm/content';
import { biomeToBattleTrack, computeBattleIntensity, noteToHz, TRACKS, type SectionData, type TrackId } from '../src/audio/tracks.ts';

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

describe('soundtrack adaptativa (estilo Pokémon multi-instrumento)', () => {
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

  it('calcula intensidade 0 (abertura), 1 (evoluído/rodada 8+) e 2 (vida <= 30% ou pressão)', () => {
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

    const vEvo = structuredClone(v0);
    vEvo.players[0]!.monsters[0]!.stage = 2;
    expect(computeBattleIntensity(vEvo)).toBe(1);

    const vLate = structuredClone(v0);
    vLate.turn.round = 8;
    expect(computeBattleIntensity(vLate)).toBe(1);

    const vLow = structuredClone(v0);
    vLow.players[1]!.hp = Math.floor(vLow.players[1]!.maxHp * 0.25);
    expect(computeBattleIntensity(vLow)).toBe(2);

    const vPressure = structuredClone(v0);
    (vPressure as { pressurePct?: number }).pressurePct = 60;
    expect(computeBattleIntensity(vPressure)).toBe(2);
  });
});
