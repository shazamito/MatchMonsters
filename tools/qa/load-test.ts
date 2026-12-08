/**
 * Teste de carga LOCAL (ferramenta de QA; não é funcionalidade do app).
 * Abre N salas de duelo simultâneas com 2 clientes WebSocket reais cada e mede latência de ack,
 * convergência e erros. Recusa alvos não locais sem --allow-remote (evita carga acidental em produção).
 *
 * Uso: npm run dev:server  (outro terminal)
 *      npm run load-test -- --rooms 20 --actions 12 [--base http://127.0.0.1:8787/match-monsters]
 */
import { percentiles } from '../simulation/lib/aggregate.ts';
import { QaClient, createRoom, newSession, type QaOptions } from './client.ts';

const args = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : d;
};
const opts: QaOptions = { base: arg('base', 'http://127.0.0.1:8787/match-monsters').replace(/\/+$/, '') };
const ROOMS = Number(arg('rooms', '10'));
const ACTIONS = Number(arg('actions', '10'));
const host = new URL(opts.base).hostname;
if (!['127.0.0.1', 'localhost', '[::1]'].includes(host) && !args.includes('--allow-remote')) {
  console.error(`Alvo ${opts.base} não é local. Use --allow-remote somente em ambiente de preview autorizado.`);
  process.exit(2);
}

const TEAMS = [
  ['ignix', 'bubblin'],
  ['coilit', 'pebblor'],
];
const latencies: number[] = [];
const connectMs: number[] = [];
const errors: string[] = [];
let stale = 0;

async function runRoom(i: number): Promise<void> {
  const sessions = await Promise.all([newSession(opts), newSession(opts)]);
  const clients = sessions.map((s, k) => new QaClient(`r${i}p${k}`, opts, s.cookie));
  const code = await createRoom(opts, clients[0]!.cookie, { mode: 'duel', windowSeconds: 25 });
  for (const c of clients) {
    const t0 = performance.now();
    await c.connect(code);
    connectMs.push(performance.now() - t0);
  }
  for (const c of clients) c.send({ t: 'ready', ready: true });
  await clients[0]!.waitFor(() => !!clients[0]!.room?.seats.every((s) => s.occupant?.ready), 8000, 'prontos');
  clients[0]!.send({ t: 'start' });
  await clients[0]!.waitFor(() => clients[0]!.room?.phase === 'selection', 8000, 'seleção');
  for (const c of clients) c.send({ t: 'pick', formIds: TEAMS[c.you!.seat!]!, confirm: true });
  await Promise.all(clients.map((c) => c.waitFor(() => c.room?.phase === 'battle' && !!c.match, 10_000, 'batalha')));
  for (let a = 0; a < ACTIONS; a++) {
    const ref = clients[0]!;
    if (ref.match!.phase === 'finished') break;
    const active = clients.find((c) => c.you!.seat === ref.match!.turn.seat)!;
    await active.waitWindowOpen();
    const before = active.match!.stateVersion;
    const t0 = performance.now();
    const id = active.intent(active.validSwap());
    const r = await active.reply(id);
    latencies.push(performance.now() - t0);
    if (r.t === 'rejected') {
      if (r.reason === 'STALE_STATE' || r.reason === 'STALE_WINDOW') stale++;
      else errors.push(`${code}: ${r.reason}`);
    }
    await Promise.all(clients.map((c) => c.waitFor(() => (c.match?.stateVersion ?? 0) > before, 10_000, 'convergência')));
  }
  for (const c of clients) {
    if (c.match && c.match.phase !== 'finished' && !c.match.players[c.you!.seat!]!.eliminated) {
      const id = c.intent({ kind: 'forfeit' });
      await c.reply(id).catch(() => undefined);
    }
    c.close();
  }
}

async function main() {
  const health = await fetch(`${opts.base}/api/health`).catch(() => null);
  if (!health?.ok) {
    console.error(`Servidor indisponível em ${opts.base}.`);
    process.exit(2);
  }
  const t0 = performance.now();
  const results = await Promise.allSettled(Array.from({ length: ROOMS }, (_, i) => runRoom(i)));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  for (const f of failed) errors.push(String((f.reason as Error)?.message ?? f.reason));
  const lat = percentiles(latencies.map((x) => Math.round(x)));
  const con = percentiles(connectMs.map((x) => Math.round(x)));
  console.log(`Salas: ${ROOMS} (${ROOMS * 2} clientes WebSocket), ações por sala: ${ACTIONS}, duração ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`Latência intent→ack (ms): P50 ${lat.p50} · P90 ${lat.p90} · P95 ${lat.p95} · P99 ${lat.p99} · máx ${lat.max} (n=${lat.n})`);
  console.log(`Conexão WebSocket + snapshot (ms): P50 ${con.p50} · P95 ${con.p95} · máx ${con.max}`);
  console.log(`Rejeições por estado obsoleto: ${stale} · erros: ${errors.length} · salas com falha: ${failed.length}`);
  for (const e of errors.slice(0, 10)) console.log(`  ✗ ${e}`);
  console.log('Observação: medido contra o servidor local (wrangler dev/workerd); não representa a borda da Cloudflare.');
  process.exit(errors.length ? 1 : 0);
}

void main();
