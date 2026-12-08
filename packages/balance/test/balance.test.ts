import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import { analyzeCatalog, analyzeForm, wilson } from '@mm/balance';

describe('modelo de orçamento [H]', () => {
  const report = analyzeCatalog(CATALOG);

  it('cobre as 30 espécies com forma evoluída', () => {
    expect(report).toHaveLength(30);
    for (const s of report) expect(s.evolved).not.toBeNull();
  });

  it('evolução nunca reduz o orçamento estimado', () => {
    for (const s of report) expect(s.evolutionIndex!, s.speciesId).toBeGreaterThanOrEqual(1);
  });

  it('uptime segue D/(D+C) e ciclo inclui a recarga pós-efeito', () => {
    const mossling = analyzeForm(CATALOG.forms.mossling!);
    const regen = mossling.triggered[0]!;
    expect(regen.duration).toBe(2);
    expect(regen.uptime).toBeCloseTo(2 / (2 + regen.cooldown), 2);
    expect(regen.cycle).toBeGreaterThanOrEqual(2 + regen.cooldown);
  });

  it('intervalo de Wilson', () => {
    const [lo, hi] = wilson(50, 100);
    expect(lo).toBeLessThan(0.5);
    expect(hi).toBeGreaterThan(0.5);
  });
});
