// Inicia `wrangler dev` com diretório temporário dentro de .wrangler/.
// Motivo: em alguns ambientes Windows o runtime (workerd) recebe "Acesso negado" ao criar
// diretórios no %TEMP% (ver docs/KNOWN_ISSUES.md). Mantém o comportamento padrão nos demais.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = path.join(root, '.wrangler', 'tmp-runtime');
mkdirSync(tmp, { recursive: true });
// Assets estáticos precisam existir (build do cliente); vazio é aceitável em dev de API.
mkdirSync(path.join(root, '..', 'web', 'dist', 'match-monsters'), { recursive: true });

const port = process.env.PORT ?? '8787';
// Executa o binário JS do wrangler com o próprio Node (sem shell: argumentos não são concatenados).
const wrangler = [path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), path.join(root, '..', '..', 'node_modules', 'wrangler', 'bin', 'wrangler.js')].find((p) => existsSync(p));
if (!wrangler) {
  console.error('wrangler não encontrado; rode a instalação (npx -y npm@11 install).');
  process.exit(1);
}
const extraArgs = process.argv.slice(2);
const hasVar = (name) => extraArgs.some((a, i) => (a === '--var' && extraArgs[i + 1]?.startsWith(`${name}:`)) || a.startsWith(`--var=${name}:`));
const localVars = [
  ...(hasVar('ENVIRONMENT') ? [] : ['--var', 'ENVIRONMENT:development']),
  ...(hasVar('ALLOWED_ORIGINS') ? [] : ['--var', 'ALLOWED_ORIGINS:http://localhost:5173,http://127.0.0.1:5173']),
];
const args = [wrangler, 'dev', '--port', port, '--ip', '127.0.0.1', ...localVars, ...extraArgs];
const child = spawn(process.execPath, args, {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, TMP: tmp, TEMP: tmp, TMPDIR: tmp },
});
child.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
