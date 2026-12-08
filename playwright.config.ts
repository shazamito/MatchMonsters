import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * E2E real: Worker local (wrangler dev/workerd) servindo o build do cliente + Durable Objects + WebSocket.
 * Duas pessoas = dois contextos de navegador independentes (cookies/sessões separados). Sem bots no app.
 * Rodar com `npm run test:e2e` (faz o build antes).
 */
const PORT = Number(process.env.E2E_PORT ?? 8790);
// Local: usa o Edge/Chrome instalado se o navegador do Playwright não foi baixado (PW_CHANNEL sobrescreve).
// CI: `npx playwright install --with-deps chromium` e canal padrão.
const localEdge = process.platform === 'win32' && existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const channel = process.env.PW_CHANNEL ?? (!process.env.CI && localEdge ? 'msedge' : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) } }],
  webServer: {
    command: 'node apps/server/scripts/dev.mjs',
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}/match-monsters/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
