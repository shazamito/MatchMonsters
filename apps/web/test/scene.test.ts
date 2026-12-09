import { describe, expect, it } from 'vitest';
import { pickScene, sceneOverride } from '../src/ui/Scene.tsx';

/** Cenários são cosméticos, mas precisam ser iguais em todos os clientes da mesma partida. */
describe('cenário da batalha', () => {
  it('é determinístico por partida', () => {
    const a = pickScene('m-123', ['fire', 'water', 'earth', 'psychic']);
    const b = pickScene('m-123', ['fire', 'water', 'earth', 'psychic']);
    expect(a).toEqual(b);
    expect(a.label.length).toBeGreaterThan(5);
  });

  it('varia entre partidas e cobre todos os locais', () => {
    const biomes = new Set<string>();
    const weathers = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const s = pickScene(`m-${i}`, ['fire', 'water', 'electric', 'earth']);
      biomes.add(s.biome);
      weathers.add(s.weather);
    }
    expect([...biomes].sort()).toEqual(['canion', 'floresta', 'gruta', 'neve', 'rio', 'vulcao']);
    expect(weathers.size).toBeGreaterThanOrEqual(7);
  });

  it('o contexto pesa: times de fogo caem mais na cratera, de água no rio', () => {
    const count = (els: ('fire' | 'water')[], biome: string) => Array.from({ length: 600 }, (_, i) => pickScene(`x-${i}`, els)).filter((s) => s.biome === biome).length;
    expect(count(['fire', 'fire', 'fire', 'fire'], 'vulcao')).toBeGreaterThan(count(['water', 'water', 'water', 'water'], 'vulcao') * 2);
    expect(count(['water', 'water', 'water', 'water'], 'rio')).toBeGreaterThan(count(['fire', 'fire', 'fire', 'fire'], 'rio') * 2);
  });

  it('locais fechados não têm horário; ?cena= força um cenário', () => {
    for (let i = 0; i < 200; i++) {
      const s = pickScene(`g-${i}`, ['psychic']);
      if (s.biome === 'gruta' || s.biome === 'vulcao') expect(s.time).toBe('dia');
    }
    const base = pickScene('m-1', []);
    expect(sceneOverride(base, '?cena=rio-noite-chuva')).toMatchObject({ biome: 'rio', time: 'noite', weather: 'chuva' });
    expect(sceneOverride(base, '?cena=vulcao')).toMatchObject({ biome: 'vulcao', time: 'dia', weather: 'cinzas' });
    expect(sceneOverride(base, '?cena=inexistente')).toEqual(base);
  });
});
