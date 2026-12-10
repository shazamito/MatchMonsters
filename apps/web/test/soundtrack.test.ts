import { describe, expect, it } from 'vitest';
import { createMatch, DEFAULT_CONFIG, publicView } from '@mm/engine';
import { CATALOG } from '@mm/content';
import { biomeToBattleTrack, computeBattleIntensity, noteToHz, TRACKS, type TrackId } from '../src/audio/tracks.ts';

describe('soundtrack adaptativa (estilo Pokémon)', () => {
  it('converte notas musicais para Hz corretamente', () => {
    expect(noteToHz('A4')).toBeCloseTo(440, 2);
    expect(noteToHz('C4')).toBeCloseTo(261.63, 1);
    expect(noteToHz('G5')).toBeCloseTo(783.99, 1);
  });

  it('todas as 7 faixas têm BPM positivo e todas as vozes fecham o loop exatamente', () => {
    const expectedIds: TrackId[] = ['title', 'prep', 'trainer', 'gym', 'champion', 'victory', 'defeat'];
    expect(Object.keys(TRACKS).sort()).toEqual([...expectedIds].sort());
    const diffs = expectedIds
      .map((id) => {
        const s = TRACKS[id];
        return {
          id,
          steps: s.steps,
          lead: s.lead.length,
          harmony: s.harmony.length,
          arp: s.arp.length,
          bass: s.bass.length,
          drums: s.drums.length,
        };
      })
      .filter((x) => x.lead !== x.steps || x.harmony !== x.steps || x.arp !== x.steps || x.bass !== x.steps || x.drums !== x.steps);
    expect(diffs).toEqual([]);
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
