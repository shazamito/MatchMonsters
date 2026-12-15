import { expect, test } from '@playwright/test';

/** Modo Treino [D do proprietário]: uma pessoa contra a IA do servidor, mesmas regras e mesmo cronômetro. */
test('treino contra IA: criar, iniciar, IA escolhe equipe e joga no próprio turno', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    throw new Error(`erro de página: ${e.message}`);
  });
  await page.goto('/match-monsters/');
  await page.getByPlaceholder('Jogador').fill('Ana');
  await page.getByPlaceholder('Jogador').blur();
  await page.getByRole('button', { name: 'Treinar contra IA' }).click();
  await expect(page).toHaveURL(/\/match-monsters\/sala\/[A-Z0-9]{6}$/);
  await expect(page.locator('.seat-body', { hasText: 'IA (treino)' })).toBeVisible();
  await page.getByRole('button', { name: 'Estou pronto' }).click();
  await page.getByRole('button', { name: 'Iniciar seleção' }).click();

  // Escolhe; se perder a espécie para a IA (prioridade sorteada), troca por outra.
  for (const [a, b] of [
    ['Ignix', 'Bubblin'],
    ['Coilit', 'Pebblor'],
    ['Magmuru', 'Krakenit'],
  ] as const) {
    if (await page.locator('.board').isVisible()) break;
    const remove = page.getByRole('button', { name: /^Remover (?!dos favoritos)/ });
    while ((await remove.count()) > 0) await remove.first().click();
    await page.getByLabel('Buscar monstro').fill(a);
    await page.locator('.mcard-main', { hasText: a }).first().click();
    await page.getByLabel('Buscar monstro').fill(b);
    await page.locator('.mcard-main', { hasText: b }).first().click();
    await page.getByLabel('Buscar monstro').fill('');
    await page.getByRole('button', { name: 'Confirmar equipe' }).click();
    await page.waitForTimeout(800);
  }
  await expect(page.locator('.board')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.hud-side.right')).toContainText('IA (treino)');

  // Se começar, joga pela dica enquanto a vez for nossa (2 jogadas, mais a extra de uma combinação de 4+);
  // depois a IA precisa jogar sozinha antes do prazo.
  const mine = page.locator('.board-clock.mine');
  const hinted = page.locator('.tile.hinted');
  for (let i = 0; i < 4; i++) {
    if (!(await mine.isVisible())) break;
    // A dica só aparece na nossa vez; se a vez passar enquanto esperamos, a IA joga.
    await expect(async () => expect(!(await mine.isVisible()) || (await hinted.count()) === 2).toBe(true)).toPass({ timeout: 20_000 });
    if (!(await mine.isVisible())) break;
    await hinted.nth(0).click();
    await hinted.nth(1).click();
    await page.waitForTimeout(2500);
  }
  await expect(page.locator('.history')).toContainText('IA (treino) trocou', { timeout: 30_000 });
  await expect(page.locator('.history')).not.toContainText('TEMPO ESGOTADO');
});
