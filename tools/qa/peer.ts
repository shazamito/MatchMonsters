/**
 * Participante de QA (somente ferramenta de teste manual/e2e; nunca faz parte do app ou do matchmaking).
 * Entra numa sala existente, fica pronto, escolhe uma equipe válida e faz trocas válidas no próprio turno.
 * Uso: npx tsx tools/qa/peer.ts --code ABC234 [--base http://127.0.0.1:8787/match-monsters] [--name QA] [--minutes 10] [--delay 1500]
 */
import { CATALOG } from '@mm/content';
import { validateTeam } from '@mm/engine';
import { QaClient, newSession } from './client.ts';

const args = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : d;
};
const base = arg('base', 'http://127.0.0.1:8787/match-monsters').replace(/\/+$/, '');
const code = arg('code', '');
const name = arg('name', 'QA');
const minutes = Number(arg('minutes', '10'));
const delay = Number(arg('delay', '1500'));
if (!code) {
  console.error('informe --code');
  process.exit(2);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const s = await newSession({ base });
  const c = new QaClient(name, { base }, s.cookie);
  await c.connect(code);
  c.send({ t: 'set_name', name });
  const end = Date.now() + minutes * 60_000;
  let lastAct = 0;
  while (Date.now() < end) {
    await sleep(250);
    if (c.closed) {
      // Reconexão (ex.: reinício do servidor local): mantém sessão, assento e prazo.
      if (c.closeCode === 4000 || c.closeCode === 4004) break;
      c.room = null;
      try {
        await c.connect(code);
      } catch {
        await sleep(1000);
      }
      continue;
    }
    const room = c.room;
    const seat = c.you?.seat ?? null;
    if (!room || seat === null) continue;
    if (room.phase === 'lobby') {
      const me = room.seats[seat]?.occupant;
      if (me && !me.ready) c.send({ t: 'ready', ready: true });
      continue;
    }
    if (room.phase === 'selection' && room.selection) {
      const sel = room.selection;
      const mine = sel.seats[seat];
      if (sel.pickMode === 'free' && mine && !mine.confirmed && Date.now() - lastAct > 1500) {
        lastAct = Date.now();
        const pool = CATALOG.baseFormIds.filter((id) => !sel.yourConflicts.includes(id)).reverse();
        for (let i = 0; i < pool.length; i++) {
          for (let j = i + 1; j < pool.length; j++) {
            if (validateTeam(CATALOG, seat, [pool[i]!, pool[j]!]).length === 0) {
              c.send({ t: 'pick', formIds: [pool[i]!, pool[j]!], confirm: true });
              i = pool.length;
              break;
            }
          }
        }
      }
      if (sel.pickMode === 'draft' && sel.draftOrder[sel.draftIndex] === seat && Date.now() - lastAct > 1500) {
        lastAct = Date.now();
        const taken = new Set(sel.seats.flatMap((x) => x.formIds ?? []));
        const els = new Set(sel.seats.flatMap((x) => x.formIds ?? []).map((id) => CATALOG.forms[id]!.element));
        const pick = CATALOG.baseFormIds.slice().reverse().find((id) => !taken.has(id) && !els.has(CATALOG.forms[id]!.element));
        if (pick) c.send({ t: 'draft_pick', formId: pick });
      }
      continue;
    }
    if (room.phase === 'battle' && c.match && c.timing && c.match.turn.seat === seat && c.match.phase !== 'finished') {
      if (c.serverNow() < c.timing.openedAt + delay) continue;
      if (Date.now() - lastAct < 600) continue;
      lastAct = Date.now();
      try {
        const id = c.intent(c.validSwap());
        await c.reply(id);
      } catch (e) {
        console.error((e as Error).message);
      }
    }
  }
  c.close();
  process.exit(0);
}

void main();
