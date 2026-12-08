import { describe, expect, it } from 'vitest';
import { CATALOG } from '@mm/content';
import { MODE_VALUES } from '@mm/protocol';
import { TestRoom } from './harness.ts';

/** Sequências aleatórias de mensagens/tempo/conexões: a sala nunca quebra invariantes. */
describe('fuzz da autoridade da sala', () => {
  it('invariantes sob mensagens arbitrárias (4 modos)', () => {
    let x = 12345;
    const rnd = (n: number) => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      return x % n;
    };
    const base = CATALOG.baseFormIds;
    const team = (): string[] => {
      for (;;) {
        const a = CATALOG.forms[base[rnd(base.length)]!]!;
        const b = CATALOG.forms[base[rnd(base.length)]!]!;
        if (a.element !== b.element) return [a.id, b.id];
      }
    };
    let battles = 0;
    let finished = 0;
    for (let scenario = 0; scenario < 24; scenario++) {
      const mode = MODE_VALUES[scenario % 4]!;
      const room = new TestRoom({ mode, pickMode: scenario % 3 === 0 ? 'draft' : 'free', windowSeconds: 10 }, scenario + 1);
      const sids = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];
      for (const s of sids.slice(0, 5)) room.connect(s);
      for (let step = 0; step < 700; step++) {
        const sid = sids[rnd(sids.length)]!;
        const r = rnd(100);
        if (r < 8) room.advance(rnd(30_000));
        else if (r < 11 && rnd(3) === 0) room.disconnect(sid);
        else if (r < 15) room.connect(sid);
        else if (r < 25) room.send(sid, { t: 'ready', ready: true });
        else if (r < 30) room.send(room.auth.rec.hostSession ?? sid, { t: 'start' });
        else if (r < 34) room.send(sid, { t: 'pick', formIds: [base[rnd(base.length)]!, base[rnd(base.length)]!], confirm: rnd(2) === 0 });
        else if (r < 38) room.send(sid, { t: 'pick', formIds: team(), confirm: true });
        else if (r < 44) room.send(sid, { t: 'draft_pick', formId: base[rnd(base.length)]! });
        else if (r < 47) room.send(sid, { t: 'take_seat', seat: rnd(5) === 4 ? null : rnd(4) });
        else if (r < 49) room.send(room.auth.rec.hostSession ?? sid, { t: 'rematch' });
        else if (r < 50 && rnd(4) === 0) room.send(sid, { t: 'leave' });
        else if (room.auth.rec.match && room.auth.rec.phase === 'battle') {
          const active = room.activeSid.bind(room);
          let actor = sid;
          try {
            actor = rnd(4) === 0 ? sid : active();
          } catch {
            /* assento ativo pode estar vazio após saída */
          }
          if (!room.auth.rec.members[actor]) continue;
          if (room.auth.rec.timing && room.t < room.auth.rec.timing.openedAt) room.advance(room.auth.rec.timing.openedAt - room.t);
          const view = room.view(actor).match;
          if (!view) continue;
          const kind = rnd(10);
          const intent =
            kind < 7 ? room.validSwap(actor) : kind < 8 ? room.invalidSwap(actor) : kind < 9 ? ({ kind: 'evolve', slot: rnd(2) } as const) : ({ kind: 'boost', slot: rnd(2) } as const);
          room.act(actor, intent);
        } else room.send(sid, { t: 'ping', id: step, clientTime: 0 });

        const rec = room.auth.rec;
        const seated = Object.values(rec.members).filter((m) => m.seat !== null);
        expect(seated.length).toBeLessThanOrEqual(4);
        expect(new Set(seated.map((m) => m.seat)).size).toBe(seated.length);
        if (rec.phase === 'battle') {
          expect(rec.match).not.toBeNull();
          expect(rec.match!.players.length).toBeLessThanOrEqual(4);
          if (rec.match!.phase !== 'finished') expect(rec.timing?.windowId).toBe(rec.match!.window.id);
        }
        if (room.destroyed) break;
      }
      if (room.auth.rec.matchNo > 0) battles++;
      if (room.auth.rec.lastResult) finished++;
      for (const list of room.inbox.values()) for (const m of list) expect(JSON.stringify(m)).not.toContain('"rng"');
    }
    // O fuzz precisa de fato exercitar batalhas, não só o lobby.
    expect(battles).toBeGreaterThanOrEqual(12);
    console.info(`fuzz: ${battles}/24 cenários chegaram à batalha; ${finished} com resultado`);
  }, 60_000);
});
