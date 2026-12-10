import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createMatch, DEFAULT_CONFIG, publicView } from '@mm/engine';
import { CATALOG } from '@mm/content';
import { biomeToBattleTrack, computeBattleIntensity, TRACK_LABEL, TRACKS, type TrackId } from '../src/audio/tracks.ts';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const audioDir = path.resolve(testDir, '../public/audio');

describe('trilha sonora (Flow Music MP3)', () => {
  it('mapeia todas as 6 faixas esperadas para arquivos MP3 válidos em public/audio/', () => {
    const expectedIds: TrackId[] = ['title', 'prep', 'battle1', 'battle2', 'victory', 'defeat'];
    expect(Object.keys(TRACKS).sort()).toEqual([...expectedIds].sort());
    expect(Object.keys(TRACK_LABEL).sort()).toEqual(['auto', 'battle1', 'battle2'].sort());

    for (const id of expectedIds) {
      const meta = TRACKS[id];
      expect(meta.id).toBe(id);
      expect(meta.src.endsWith('.mp3'), `${id} src ends with .mp3`).toBe(true);
      expect(meta.gain).toBeGreaterThan(0);
      expect(meta.gain).toBeLessThanOrEqual(1);
      expect(meta.loop).toBe(true);

      const diskPath = path.join(audioDir, meta.file);
      expect(existsSync(diskPath), `${diskPath} exists`).toBe(true);
      const size = statSync(diskPath).size;
      expect(size, `${meta.file} non-empty`).toBeGreaterThan(100_000);
      expect(size, `${meta.file} under 25 MiB Workers limit`).toBeLessThan(25 * 1024 * 1024);
    }
  });

  it('escolhe Battle 1 ou Battle 2 pelo cenário em auto e respeita seleção manual', () => {
    expect(biomeToBattleTrack('rio', 'auto')).toBe('battle1');
    expect(biomeToBattleTrack('floresta', 'auto')).toBe('battle1');
    expect(biomeToBattleTrack('canion', 'auto')).toBe('battle1');
    expect(biomeToBattleTrack('vulcao', 'auto')).toBe('battle2');
    expect(biomeToBattleTrack('neve', 'auto')).toBe('battle2');
    expect(biomeToBattleTrack('gruta', 'auto')).toBe('battle2');
    expect(biomeToBattleTrack('rio', 'battle2')).toBe('battle2');
    expect(biomeToBattleTrack('gruta', 'battle1')).toBe('battle1');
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
