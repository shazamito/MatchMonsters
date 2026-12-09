import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

/** Duas pessoas reais (contextos separados): criar sala, convidar, pronto, seleção, troca, desistência, resultado, replay. */

async function person(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    throw new Error(`${name}: erro de página: ${e.message}`);
  });
  await page.goto('/match-monsters/');
  await expect(page.locator('a.portal-link[href="/"]')).toHaveText('← Tabletop Apps');
  await page.getByPlaceholder('Jogador').fill(name);
  await page.getByPlaceholder('Jogador').blur();
  return page;
}

async function pick(page: Page, names: string[]) {
  for (const n of names) {
    await page.getByLabel('Buscar monstro').fill(n);
    await page.locator('.mcard-main', { hasText: n }).first().click();
  }
  await page.getByLabel('Buscar monstro').fill('');
  await page.getByRole('button', { name: 'Confirmar equipe' }).click();
}

test('duelo completo entre duas pessoas com auditoria por replay', async ({ browser }) => {
  const ana = await person(browser, 'Ana');
  const beto = await person(browser, 'Beto');

  // Criar sala (duelo é o padrão) e entrar pelo código.
  await ana.getByRole('button', { name: 'Criar e convidar' }).click();
  await expect(ana).toHaveURL(/\/match-monsters\/sala\/[A-Z0-9]{6}$/);
  const code = ana.url().split('/').pop()!;
  await beto.getByLabel('Código da sala').fill(code);
  await beto.getByRole('button', { name: 'Entrar' }).click();
  await expect(beto).toHaveURL(new RegExp(`/match-monsters/sala/${code}$`));

  // Lobby: ambos prontos, anfitrião inicia.
  await expect(ana.getByText('Beto')).toBeVisible();
  await ana.getByRole('button', { name: 'Estou pronto' }).click();
  await beto.getByRole('button', { name: 'Estou pronto' }).click();
  await ana.getByRole('button', { name: 'Iniciar seleção' }).click();

  // Seleção livre (escolhas secretas até confirmar).
  await pick(ana, ['Ignix', 'Bubblin']);
  await pick(beto, ['Coilit', 'Pebblor']);

  // Batalha: tabuleiro e cronômetro do servidor.
  await expect(ana.locator('.board')).toBeVisible({ timeout: 20_000 });
  await expect(beto.locator('.board')).toBeVisible();
  const anaTurn = await ana
    .locator('.board-clock.mine')
    .isVisible()
    .catch(() => false);
  const active = anaTurn ? ana : beto;
  const other = anaTurn ? beto : ana;
  await expect(active.locator('.board-clock.mine')).toBeVisible();
  await expect(active.locator('.board.live')).toBeVisible();
  await expect(active.locator('.board.waiting')).toHaveCount(0);
  await expect(other.locator('.board.waiting')).toBeVisible();
  await expect(other.locator('.hud-status')).toHaveText(/^Turno de /);
  await expect(active.locator('.hud-timer')).toHaveText(/^\d{1,2}$/);

  // Jogada válida pela dica (aparece após 9 s de inatividade): toque-toque nas duas gemas sugeridas.
  const hinted = active.locator('.tile.hinted');
  await expect(hinted).toHaveCount(2, { timeout: 20_000 });
  await hinted.nth(0).click();
  await hinted.nth(1).click();
  await expect(active.locator('.history')).toContainText('trocou', { timeout: 15_000 });
  await expect(other.locator('.history')).toContainText('trocou', { timeout: 15_000 });

  // Batalha no celular: sem rolagem horizontal nem vertical (cabe toda na tela).
  await other.setViewportSize({ width: 375, height: 812 });
  await expect(other.locator('.board')).toBeVisible();
  const dims = await other.evaluate(() => ({
    dx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    dy: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(dims.dx).toBeLessThanOrEqual(0);
  expect(dims.dy).toBeLessThanOrEqual(4);
  await other.setViewportSize({ width: 1280, height: 860 });

  // O outro jogador desiste (confirmação explícita) → resultado para os dois com semente revelada.
  await other.getByRole('button', { name: 'Desistir' }).click();
  await other.getByRole('alertdialog').getByRole('button', { name: 'Desistir' }).click();
  await expect(active.getByRole('heading', { name: 'Vitória!' })).toBeVisible({ timeout: 20_000 });
  await expect(other.getByRole('heading', { name: 'Derrota' })).toBeVisible();
  await expect(active.getByText('Semente revelada para auditoria')).toBeVisible();

  // Exporta o histórico e reproduz a partida fora do navegador com o motor (mesmo resultado).
  const [download] = await Promise.all([active.waitForEvent('download'), active.getByRole('button', { name: 'Exportar histórico' }).click()]);
  const file = join(mkdtempSync(join(tmpdir(), 'mm-e2e-')), 'export.json');
  await download.saveAs(file);
  const out = execFileSync(process.execPath, ['--import', 'tsx', 'tools/simulation/replay.ts', '--export', file], { encoding: 'utf8' });
  expect(out).toContain('replay idêntico');
});

test('páginas estáticas e redirecionamentos sem rolagem horizontal no celular', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/match-monsters\/$/);
  await page.goto('/match-monsters/regras');
  await expect(page.getByRole('heading', { name: 'Regras e glossário' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.goto('/match-monsters/monstropedia');
  await expect(page.getByRole('heading', { name: 'Monstropédia' })).toBeVisible();
  const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow2).toBeLessThanOrEqual(0);
});
