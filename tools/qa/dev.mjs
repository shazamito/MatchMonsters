// Desenvolvimento local: Worker (wrangler dev :8787) + cliente Vite (:5173, proxy /api e /ws).
import { spawn } from 'node:child_process';

// Via npm_execpath (definido pelo `npm run`): o Node executa o npm sem shell; fallback com shell no Windows.
const npmCli = process.env.npm_execpath;
const run = (ws) =>
  npmCli
    ? spawn(process.execPath, [npmCli, 'run', 'dev', '-w', ws], { stdio: 'inherit' })
    : spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev', '-w', ws], { stdio: 'inherit', shell: process.platform === 'win32' });
const procs = [run('@mm/server'), run('@mm/web')];
const stop = () => procs.forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (code) => { stop(); process.exit(code ?? 0); });
