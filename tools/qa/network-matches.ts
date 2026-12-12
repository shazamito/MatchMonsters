/**
 * QA multiplayer real: clientes WebSocket independentes contra o Worker (wrangler dev ou preview autorizado).
 * Uso: npm run dev:server  (em outro terminal)  e  npm run test:multiplayer [-- --base http://127.0.0.1:8787/match-monsters --actions 10 --modes duel,ffa3]
 * Partida completa até eliminação/limite pela rede: --modes duel --actions 1000 (sem desistências se a partida terminar antes).
 * Cobre: duelo, FFA3, FFA4, 2x2; 5º participante sem assento; espectador sem ação; reconexão mantendo prazo;
 * actionId duplicado; convergência de snapshot entre todos os clientes; desistência até o fim;
 * auditoria: o espectador reconstrói as entradas pelos eventos públicos e reproduz a partida com a semente revelada.
 */
import { createHash } from 'node:crypto';
import { CATALOG } from '@mm/content';
import { inputsFromEvents, replayMatch, seedFromHex, type GameEvent, type Mode, type PublicMatchView } from '@mm/engine';
import type { ServerMessage } from '@mm/protocol';
import { QaClient, createRoom, newSession, type QaOptions } from './client.ts';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : def;
};
const opts: QaOptions = { base: arg('base', 'http://127.0.0.1:8787/match-monsters').replace(/\/+$/, '') };
const ACTIONS = Number(arg('actions', '8'));
const MODES = arg('modes', 'duel,ffa3,ffa4,team2v2,ffa5,ffa6,team3v3').split(',') as Mode[];

const TEAMS: Record<number, string[]> = {
  0: ['ignix', 'bubblin'],
  1: ['coilit', 'pebblor'],
  2: ['magmuru', 'voltik'],
  3: ['mindle', 'droplet'],
  4: ['emberpaw', 'shelloo'],
  5: ['thornip', 'mistfin'],
};
const PLAYERS: Record<Mode, number> = { duel: 2, ffa3: 3, ffa4: 4, team2v2: 4, ffa5: 5, ffa6: 6, team3v3: 6 };

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`FALHOU: ${msg}`);
}

const hashView = (c: QaClient) =>
  createHash('sha256')
    .update(JSON.stringify({ v: c.match?.stateVersion, b: c.match?.board, p: c.match?.players.map((p) => [p.hp, p.fruits, p.actions]) }))
    .digest('hex')
    .slice(0, 12);

async function client(name: string): Promise<QaClient> {
  const s = await newSession(opts);
  return new QaClient(name, opts, s.cookie);
}

async function runMode(mode: Mode): Promise<string[]> {
  const notes: string[] = [];
  const n = PLAYERS[mode];
  const players = await Promise.all(Array.from({ length: n }, (_, i) => client(`${mode}-p${i}`)));
  const code = await createRoom(opts, players[0]!.cookie, { mode, windowSeconds: 25 });
  for (const p of players) await p.connect(code);
  const extra = await client(`${mode}-extra`);
  await extra.connect(code);
  assert(extra.you?.seat === null, `${n + 1}º participante entra como espectador`);
  if (n >= 4) {
    extra.send({ t: 'take_seat', seat: 0 });
    await extra.waitFor(() => extra.messages.some((m) => m.t === 'rejected'), 5000, 'recusa de assento');
    notes.push(`${n + 1}º participante: assento recusado`);
  }
  for (const p of players) p.send({ t: 'ready', ready: true });
  await players[0]!.waitFor(() => !!players[0]!.room?.seats.every((s) => s.occupant?.ready), 5000, 'todos prontos');
  players[0]!.send({ t: 'start' });
  await players[0]!.waitFor(() => players[0]!.room?.phase === 'selection', 5000, 'seleção');
  for (const p of players) p.send({ t: 'pick', formIds: TEAMS[p.you!.seat!]!, confirm: true });
  await Promise.all([...players, extra].map((p) => p.waitFor(() => p.room?.phase === 'battle' && !!p.match, 8000, 'batalha')));
  assert(!JSON.stringify(players[0]!.messages).includes('"rng"'), 'estado secreto do RNG nunca trafega');

  const bySeat = (seat: number) => players.find((p) => p.you!.seat === seat)!;
  let reconnectChecked = false;
  let duplicateChecked = false;
  let played = 0;
  for (let i = 0; i < ACTIONS; i++) {
    const ref = players[0]!;
    if (ref.match!.phase === 'finished') break;
    const active = bySeat(ref.match!.turn.seat);
    await active.waitWindowOpen();
    if (!reconnectChecked && i === 1) {
      const deadline = active.timing!.deadlineAt;
      active.close();
      await active.waitFor(() => active.closed, 3000, 'fechamento');
      active.room = null;
      await active.connect(code);
      assert(active.timing!.deadlineAt === deadline, 'reconexão mantém o prazo');
      assert(active.you!.seat !== null, 'reconexão mantém o assento');
      reconnectChecked = true;
      notes.push('reconexão: assento e prazo preservados');
    }
    const spectatorTry = extra.intent(active.validSwap());
    const sr = await extra.reply(spectatorTry);
    assert(sr.t === 'rejected' && sr.reason === 'NOT_A_PLAYER', 'espectador não age');
    const versionBefore = active.match!.stateVersion;
    const id = active.intent(active.validSwap());
    const r = await active.reply(id);
    assert(r.t === 'ack', `ação válida aceita (${r.t === 'rejected' ? r.reason : ''})`);
    if (!duplicateChecked) {
      // Reenvia o MESMO actionId com payload diferente: tem de responder o MESMO ack (idempotência).
      // Espera por condição em vez de sleep fixo: 150 ms cego dava flake sob carga no workerd local.
      active.intent({ kind: 'swap', a: { r: 0, c: 0 }, b: { r: 0, c: 1 } }, id);
      await active.waitFor(() => active.messages.filter((m) => m.t === 'ack' && m.actionId === id).length === 2, 5000, 'ack do actionId duplicado');
      const acks = active.messages.filter((m): m is Extract<ServerMessage, { t: 'ack' }> => m.t === 'ack' && m.actionId === id);
      assert(acks[0]!.stateVersion === acks[1]!.stateVersion, 'actionId duplicado responde o mesmo ack');
      duplicateChecked = true;
      notes.push('actionId duplicado: idempotente');
    }
    await Promise.all([...players, extra].map((p) => p.waitFor(() => (p.match?.stateVersion ?? 0) > versionBefore, 8000, 'convergência')));
    const target = players[0]!.match!.stateVersion;
    await Promise.all([...players, extra].map((p) => p.waitFor(() => p.match!.stateVersion >= target, 8000, 'convergência')));
    const hashes = new Set([...players, extra].map(hashView));
    assert(hashes.size === 1, `snapshots convergentes (${[...hashes].join(',')})`);
    played++;
  }
  notes.push(`${played} ações com snapshots idênticos em ${n + 1} clientes`);

  // Encerramento: desistências até restar um lado.
  for (const p of players) {
    if (players[0]!.match!.phase === 'finished') break;
    if (p.match!.players[p.you!.seat!]!.eliminated) continue;
    const id = p.intent({ kind: 'forfeit' });
    await p.reply(id);
  }
  // O espectador também precisa ter recebido os eventos finais antes da auditoria por replay.
  await Promise.all([...players, extra].map((p) => p.waitFor(() => p.room?.phase === 'finished' && p.match?.phase === 'finished', 8000, 'fim')));
  const room = players[0]!.room!;
  assert(room.result !== null, 'resultado presente');
  assert(/^[0-9a-f]{32}$/.test(room.revealedSeed ?? ''), 'semente revelada somente após o fim');
  notes.push(`fim: ${room.result!.reason}, vencedores ${JSON.stringify(room.result!.winners)}`);

  // Auditoria por replay a partir do que um cliente público viu (espectador conectado desde o lobby).
  const initial = extra.messages.find((m): m is Extract<typeof m, { t: 'room' }> => m.t === 'room' && m.match !== null)!.match as PublicMatchView;
  assert(initial.stateVersion === 1, 'espectador viu o estado inicial (versão 1)');
  const events = extra.messages.flatMap((m) => (m.t === 'events' ? (m.events as GameEvent[]) : []));
  const inputs = inputsFromEvents(events);
  const picks = Object.fromEntries(initial.players.map((p) => [p.seat, p.monsters.map((m) => m.formId)]));
  const final = extra.match!;
  const replayed = [null, initial.turn.seat].map((firstSeat) =>
    replayMatch({ matchId: initial.matchId, config: initial.config, picks, firstSeat, seed: seedFromHex(room.revealedSeed!), inputs }, CATALOG),
  );
  const ok = replayed.find((r) => r.failures.length === 0 && JSON.stringify(r.state.result) === JSON.stringify(room.result) && JSON.stringify(r.state.players.map((p) => p.hp)) === JSON.stringify(final.players.map((p) => p.hp)) && r.state.stateVersion === final.stateVersion);
  assert(ok, 'replay público reproduz resultado, vida final e versão de estado');
  notes.push(`replay público com semente revelada: ${inputs.length} entradas reproduzidas`);
  for (const p of [...players, extra]) p.close();
  return notes;
}

async function main() {
  const health = await fetch(`${opts.base}/api/health`).catch(() => null);
  if (!health?.ok) {
    console.error(`Servidor indisponível em ${opts.base}. Rode "npm run dev:server" antes.`);
    process.exit(2);
  }
  // Origem estranha é recusada (CSRF / WebSocket hijacking).
  const bad = await fetch(`${opts.base}/api/session`, { method: 'POST', headers: { origin: 'https://evil.example' } });
  assert(bad.status === 403, 'origem externa recusada');
  let failed = 0;
  for (const mode of MODES) {
    const t0 = Date.now();
    try {
      const notes = await runMode(mode);
      console.log(`✔ ${mode} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n   - ${notes.join('\n   - ')}`);
    } catch (e) {
      failed++;
      console.error(`✘ ${mode}: ${(e as Error).message}`);
    }
  }
  if (failed) process.exit(1);
  console.log('Multiplayer real: todos os modos OK.');
  process.exit(0);
}

void main();
