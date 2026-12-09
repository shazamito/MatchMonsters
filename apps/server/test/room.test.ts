import { describe, expect, it } from 'vitest';
import { POLICY } from '../src/room/authority.ts';
import { TestRoom, startBattle } from './harness.ts';

const ofType = (room: TestRoom, sid: string, t: string) => room.messages(sid).filter((m) => m.t === t);

describe('lobby e ocupação', () => {
  it('assenta automaticamente até o limite do modo; demais entram como espectadores', () => {
    const room = new TestRoom({ mode: 'ffa4' });
    for (const s of ['s1', 's2', 's3', 's4', 's5']) room.connect(s);
    const seats = ['s1', 's2', 's3', 's4', 's5'].map((s) => room.auth.rec.members[s]!.seat);
    expect(seats).toEqual([0, 1, 2, 3, null]);
    expect(room.last('s5', 'welcome')!.you.role).toBe('spectator');
  });

  it('quinto jogador não ocupa assento numa sala de 4', () => {
    const room = new TestRoom({ mode: 'ffa4' });
    for (const s of ['s1', 's2', 's3', 's4', 's5']) room.connect(s);
    for (const seat of [0, 1, 2, 3, 4]) {
      room.send('s5', { t: 'take_seat', seat });
      expect(room.auth.rec.members.s5!.seat).toBeNull();
    }
    expect(room.last('s5', 'rejected')!.reason).toMatch(/SEAT_TAKEN|ROOM_FULL/);
  });

  it('[R] sétimo jogador não ocupa assento (máximo 6)', () => {
    const room = new TestRoom({ mode: 'ffa6' });
    const sids = ['s1', 's2', 's3', 's4', 's5', 's6', 's7'];
    for (const s of sids) room.connect(s);
    expect(sids.map((s) => room.auth.rec.members[s]!.seat)).toEqual([0, 1, 2, 3, 4, 5, null]);
    for (const seat of [0, 5, 6]) {
      room.send('s7', { t: 'take_seat', seat });
      expect(room.auth.rec.members.s7!.seat).toBeNull();
    }
    // Mensagem fora do schema (assento 6) é descartada na validação.
    expect(room.last('s7', 'error')!.code).toBe('BAD_MESSAGE');
  });

  it('limite de espectadores', () => {
    const room = new TestRoom({ mode: 'duel' });
    for (let i = 0; i < 2 + 8; i++) room.connect(`s${i}`);
    expect(Object.values(room.auth.rec.members).filter((m) => m.seat === null)).toHaveLength(8);
    room.connect('extra');
    expect(room.last('extra', 'error')!.code).toBe('ROOM_FULL');
    expect(room.closed.has('extra')).toBe(true);
  });

  it('somente o anfitrião configura e inicia; início exige todos prontos', () => {
    const room = new TestRoom({ mode: 'duel' });
    room.connect('h');
    room.connect('g');
    room.send('g', { t: 'start' });
    expect(room.last('g', 'rejected')!.reason).toBe('NOT_HOST');
    room.send('h', { t: 'start' });
    expect(room.last('h', 'rejected')!.reason).toBe('NOT_READY');
    room.send('h', { t: 'set_config', config: { ...room.auth.rec.config, mode: 'ffa3' } });
    expect(room.auth.rec.config.mode).toBe('ffa3');
    room.send('g', { t: 'set_config', config: { ...room.auth.rec.config, mode: 'duel' } });
    expect(room.auth.rec.config.mode).toBe('ffa3');
  });

  it('anfitrião ausente por mais de 20 s no lobby transfere o papel', () => {
    const room = new TestRoom();
    room.connect('h');
    room.connect('g');
    room.disconnect('h');
    room.advance(POLICY.hostTransferMs - 1);
    expect(room.auth.rec.hostSession).toBe('h');
    room.advance(1);
    expect(room.auth.rec.hostSession).toBe('g');
  });

  it('nome é sanitizado e nunca interpretado como marcação', () => {
    const room = new TestRoom();
    room.connect('a');
    room.send('a', { t: 'set_name', name: '<b>Ana</b>' });
    expect(room.auth.rec.members.a!.name).toBe('bAna/b');
  });

  it('mensagens malformadas ou grandes são rejeitadas sem efeito', () => {
    const room = new TestRoom();
    room.connect('a');
    room.apply(room.auth.message('a', '{nope'));
    room.apply(room.auth.message('a', 'x'.repeat(5000)));
    room.send('a', { t: 'set_name', name: 'ok', extra: 1 });
    expect(ofType(room, 'a', 'error')).toHaveLength(3);
    expect(room.auth.rec.members.a!.name).not.toBe('ok');
  });

  it('limite de taxa por sessão', () => {
    const room = new TestRoom();
    room.connect('a');
    for (let i = 0; i < 60; i++) room.send('a', { t: 'ping', id: i, clientTime: 0 });
    expect(ofType(room, 'a', 'rejected').some((m) => m.t === 'rejected' && m.reason === 'RATE_LIMITED')).toBe(true);
    room.clear();
    room.advance(5000);
    room.send('a', { t: 'ping', id: 1, clientTime: 0 });
    expect(room.last('a', 'pong')).toBeDefined();
  });
});

describe('seleção', () => {
  it('Escolha Livre secreta: escolhas alheias não aparecem antes da batalha', () => {
    const room = new TestRoom();
    room.connect('a');
    room.connect('b');
    room.send('a', { t: 'ready', ready: true });
    room.send('b', { t: 'ready', ready: true });
    room.send('a', { t: 'start' });
    room.send('a', { t: 'pick', formIds: ['ignix', 'bubblin'], confirm: true });
    const viewB = room.last('b', 'room')!.room.selection!;
    expect(viewB.seats.find((s) => s.seat === 0)!.formIds).toBeNull();
    expect(viewB.seats.find((s) => s.seat === 0)!.confirmed).toBe(true);
  });

  it('conflito de espécie resolvido por prioridade sorteada; perdedor escolhe novamente', () => {
    const room = new TestRoom();
    room.connect('a');
    room.connect('b');
    room.send('a', { t: 'ready', ready: true });
    room.send('b', { t: 'ready', ready: true });
    room.send('a', { t: 'start' });
    room.send('a', { t: 'pick', formIds: ['ignix', 'bubblin'], confirm: true });
    room.send('b', { t: 'pick', formIds: ['ignix', 'pebblor'], confirm: true });
    expect(room.auth.rec.phase).toBe('selection');
    const sel = room.auth.rec.selection!;
    const loser = sel.priority[1]!;
    const loserSid = room.sidOfSeat(loser);
    expect(room.last(loserSid, 'room')!.room.selection!.yourConflicts).toEqual(['ignix']);
    // Repetir a espécie perdida continua recusado (lista acumulada durante a seleção).
    room.send(loserSid, { t: 'pick', formIds: ['ignix', loser === 0 ? 'bubblin' : 'pebblor'], confirm: true });
    expect(room.last(loserSid, 'rejected')!.reason).toBe('INVALID_PICK');
    room.send(loserSid, { t: 'pick', formIds: [loser === 0 ? 'magmuru' : 'cindrake', loser === 0 ? 'bubblin' : 'pebblor'], confirm: true });
    expect(room.auth.rec.phase).toBe('battle');
  });

  it('[D] prazo da seleção livre completa equipes com escolhas válidas', () => {
    const room = new TestRoom({ mode: 'ffa3' });
    for (const s of ['a', 'b', 'c']) room.connect(s);
    for (const s of ['a', 'b', 'c']) room.send(s, { t: 'ready', ready: true });
    room.send('a', { t: 'start' });
    room.send('a', { t: 'pick', formIds: ['ignix', 'bubblin'], confirm: true });
    room.send('b', { t: 'pick', formIds: ['ignix'], confirm: false });
    room.advance(POLICY.freePickMs);
    expect(room.auth.rec.phase).toBe('battle');
    const m = room.auth.rec.match!;
    const forms = m.players.flatMap((p) => p.monsters.map((x) => x.formId));
    expect(new Set(forms).size).toBe(6);
    expect(m.players[0]!.monsters.map((x) => x.formId)).toEqual(['ignix', 'bubblin']);
  });

  it('[REF] Draft clássico A-B-B-A; o segundo a escolher inicia a batalha', () => {
    const room = new TestRoom({ pickMode: 'draft' });
    room.connect('a');
    room.connect('b');
    room.send('a', { t: 'ready', ready: true });
    room.send('b', { t: 'ready', ready: true });
    room.send('a', { t: 'start' });
    const sel = room.auth.rec.selection!;
    const [A, B] = [sel.draftOrder[0]!, sel.draftOrder[1]!];
    expect(sel.draftOrder).toEqual([A, B, B, A]);
    const sidA = room.sidOfSeat(A);
    const sidB = room.sidOfSeat(B);
    room.send(sidB, { t: 'draft_pick', formId: 'ignix' });
    expect(room.last(sidB, 'rejected')!.reason).toBe('NOT_YOUR_TURN');
    room.send(sidA, { t: 'draft_pick', formId: 'ignix' });
    room.send(sidB, { t: 'draft_pick', formId: 'cindrake' });
    expect(room.last(sidB, 'rejected')!.reason).toBe('INVALID_PICK'); // elemento já escolhido no draft clássico
    room.send(sidB, { t: 'draft_pick', formId: 'bubblin' });
    room.advance(POLICY.draftPickMs); // B não escolhe: escolha aleatória válida
    room.send(sidA, { t: 'draft_pick', formId: 'mindle' });
    expect(room.auth.rec.phase).toBe('battle');
    const m = room.auth.rec.match!;
    expect(m.turn.seat).toBe(B);
    const els = m.players.flatMap((p) => p.monsters.map((x) => x.formId));
    expect(els).toHaveLength(4);
  });
});

describe('cronômetro autoritativo por ação', () => {
  function battle(config = {}) {
    const room = new TestRoom(config);
    startBattle(room, ['a', 'b']);
    return room;
  }

  it('[R] 25 s por ação após a apresentação; ação antes da abertura é recusada', () => {
    const room = battle();
    const timing = room.auth.rec.timing!;
    expect(timing.durationMs).toBe(25_000);
    expect(timing.openedAt).toBe(room.t + POLICY.battleIntroMs);
    expect(timing.deadlineAt).toBe(timing.openedAt + 25_000);
    const sid = room.activeSid();
    room.act(sid, room.validSwap(sid));
    expect(room.last(sid, 'rejected')!.reason).toBe('WINDOW_NOT_OPEN');
  });

  it('ação válida resolvida inicia novo prazo completo; inválida não reinicia', () => {
    const room = battle();
    room.advance(POLICY.battleIntroMs + 10_000);
    const sid = room.activeSid();
    const before = room.auth.rec.timing!;
    room.act(sid, room.invalidSwap(sid));
    expect(room.last(sid, 'rejected')!.reason).toBe('NO_MATCH');
    expect(room.auth.rec.timing).toEqual(before);
    room.act(sid, room.validSwap(sid));
    expect(room.last(sid, 'ack')).toBeDefined();
    const after = room.auth.rec.timing!;
    expect(after.windowId).toBeGreaterThan(before.windowId);
    expect(after.openedAt).toBeGreaterThanOrEqual(room.t + 250);
    expect(after.deadlineAt).toBe(after.openedAt + 25_000);
  });

  it('recebidoEm < prazo é aceito; no prazo exato o timeout vence a corrida (determinístico)', () => {
    const room = battle();
    const t0 = room.auth.rec.timing!;
    room.advance(t0.deadlineAt - 1 - room.t);
    const sid = room.activeSid();
    room.act(sid, room.validSwap(sid));
    expect(room.last(sid, 'ack')).toBeDefined();

    const t1 = room.auth.rec.timing!;
    const sid2 = room.activeSid();
    const late = room.intentMsg(sid2, room.validSwap(sid2));
    room.t = t1.deadlineAt; // mensagem chega exatamente no prazo, antes do alarme disparar
    room.send(sid2, late);
    expect(room.last(sid2, 'rejected')!.reason).toBe('STALE_WINDOW');
    const timeouts = room.messages(sid2).filter((m) => m.t === 'events' && m.events.some((e) => e.type === 'TIMEOUT'));
    expect(timeouts).toHaveLength(1);
  });

  it('timeout consome uma ação e abre nova janela; alarme repetido é idempotente', () => {
    const room = battle();
    const seat = room.auth.rec.match!.turn.seat;
    const before = room.auth.rec.match!.players[seat]!.actions.available;
    const t0 = room.auth.rec.timing!;
    room.advance(t0.deadlineAt - room.t);
    const m = room.auth.rec.match!;
    expect(m.players[seat]!.stats.timeouts).toBe(1);
    if (before > 1) expect(m.turn.seat).toBe(seat);
    const version = m.stateVersion;
    room.apply(room.auth.alarm());
    room.apply(room.auth.alarm());
    expect(room.auth.rec.match!.stateVersion).toBe(version);
  });

  it('reconexão não reinicia nem pausa o prazo', () => {
    const room = battle();
    room.advance(POLICY.battleIntroMs + 5000);
    const sid = room.activeSid();
    const before = room.auth.rec.timing!;
    room.disconnect(sid);
    room.advance(3000);
    room.connect(sid);
    room.send(sid, { t: 'hello', v: 1 });
    const snap = room.last(sid, 'room')!;
    expect(snap.timing).toEqual(before);
    expect(snap.match!.board.cells.length).toBe(64);
  });

  it('actionId repetido é idempotente (sem reprocessar nem consumir recursos)', () => {
    const room = battle();
    room.advance(POLICY.battleIntroMs);
    const sid = room.activeSid();
    const msg = room.intentMsg(sid, room.validSwap(sid), 'dup-1');
    room.send(sid, msg);
    const v1 = room.auth.rec.match!.stateVersion;
    const eventsBefore = room.messages(sid).filter((m) => m.t === 'events').length;
    room.send(sid, msg);
    expect(room.auth.rec.match!.stateVersion).toBe(v1);
    expect(room.messages(sid).filter((m) => m.t === 'events').length).toBe(eventsBefore);
    const acks = room.messages(sid).filter((m) => m.t === 'ack' && m.actionId === 'dup-1');
    expect(acks).toHaveLength(2);
  });

  it('versão de estado antiga é recusada com ressincronização', () => {
    const room = battle();
    room.advance(POLICY.battleIntroMs);
    const sid = room.activeSid();
    const msg = room.intentMsg(sid, room.validSwap(sid)) as Extract<ReturnType<TestRoom['intentMsg']>, { t: 'intent' }>;
    room.send(sid, { ...msg, expectedStateVersion: msg.expectedStateVersion - 1 });
    expect(room.last(sid, 'rejected')!.reason).toBe('STALE_STATE');
    expect(room.messages(sid).at(-1)!.t).toBe('room');
  });

  it('jogador fora do turno e espectador não agem', () => {
    const room = battle();
    room.connect('spec');
    room.advance(POLICY.battleIntroMs);
    const active = room.activeSid();
    const other = active === 'a' ? 'b' : 'a';
    room.send(other, room.intentMsg(active, room.validSwap(active)));
    expect(room.last(other, 'rejected')!.reason).toBe('NOT_YOUR_TURN');
    room.send('spec', room.intentMsg(active, room.validSwap(active)));
    expect(room.last('spec', 'rejected')!.reason).toBe('NOT_A_PLAYER');
  });

  it('sala sem limite exibe prazo livre mas mantém limite de inatividade', () => {
    const room = battle({ windowSeconds: null });
    const t = room.auth.rec.timing!;
    expect(t.unlimited).toBe(true);
    expect(t.durationMs).toBe(POLICY.unlimitedInactivityMs);
  });
});

describe('persistência, hibernação e abandono', () => {
  it('estado recarregado do storage continua a partida com o mesmo prazo', () => {
    const room = new TestRoom();
    startBattle(room, ['a', 'b']);
    room.advance(POLICY.battleIntroMs);
    for (let i = 0; i < 3; i++) {
      const sid = room.activeSid();
      room.act(sid, room.validSwap(sid));
      room.advance(room.auth.rec.timing!.openedAt - room.t);
    }
    const snapshot = JSON.stringify(room.auth.rec);
    room.reload(['a', 'b']);
    expect(JSON.stringify(room.auth.rec)).toBe(snapshot);
    const sid = room.activeSid();
    room.act(sid, room.validSwap(sid));
    expect(room.last(sid, 'ack')).toBeDefined();
  });

  it('reinício sem evento de fechamento reconcilia conexões e inicia tolerância', () => {
    const room = new TestRoom();
    startBattle(room, ['a', 'b']);
    room.reload(['a']);
    expect(room.auth.rec.members.b!.connections).toBe(0);
    expect(room.auth.rec.members.b!.disconnectedAt).toBe(room.t);
  });

  it('[D] desconexão além da tolerância vira abandono; semente revelada só após o fim', () => {
    const room = new TestRoom();
    startBattle(room, ['a', 'b']);
    for (const m of room.messages('a')) {
      expect(JSON.stringify(m)).not.toContain('"rng"');
      if (m.t === 'room') expect(m.room.revealedSeed).toBeNull();
    }
    room.disconnect('b');
    room.advance(POLICY.disconnectGraceMs + 1);
    expect(room.auth.rec.phase).toBe('finished');
    const result = room.auth.rec.lastResult!;
    expect(result.winners).toEqual([room.auth.rec.members.a!.seat]);
    const finalRoom = room.last('a', 'room')!;
    expect(finalRoom.room.revealedSeed).toMatch(/^[0-9a-f]{32}$/);
  });

  it('sair durante a batalha equivale a desistência', () => {
    const room = new TestRoom();
    startBattle(room, ['a', 'b']);
    room.send('a', { t: 'leave' });
    expect(room.auth.rec.phase).toBe('finished');
    expect(room.auth.rec.lastResult!.winners).toEqual([room.auth.rec.members.b!.seat]);
  });

  it('revanche volta ao lobby mantendo os assentos', () => {
    const room = new TestRoom();
    startBattle(room, ['a', 'b']);
    room.act('b', { kind: 'forfeit' });
    expect(room.auth.rec.phase).toBe('finished');
    const host = room.auth.rec.hostSession!;
    room.send(host, { t: 'rematch' });
    expect(room.auth.rec.phase).toBe('lobby');
    expect(room.auth.rec.members.a!.seat).not.toBeNull();
    expect(room.auth.rec.members.b!.seat).not.toBeNull();
  });

  it('sala vazia e inativa é encerrada', () => {
    const room = new TestRoom();
    room.connect('a');
    room.disconnect('a');
    room.advance(POLICY.idleCleanupMs + 1);
    expect(room.destroyed).toBe(true);
  });
});

describe('modos de 3 a 6 jogadores', () => {
  it('2x2: alvo aliado é recusado; partida transmite a todos', () => {
    const room = new TestRoom({ mode: 'team2v2' });
    startBattle(room, ['a', 'b', 'c', 'd']);
    room.advance(POLICY.battleIntroMs);
    const sid = room.activeSid();
    const seat = room.auth.rec.members[sid]!.seat!;
    const ally = (seat + 2) % 4;
    room.act(sid, { kind: 'set_target', seat: ally });
    expect(room.last(sid, 'rejected')!.reason).toBe('INVALID_TARGET');
    room.act(sid, room.validSwap(sid));
    for (const s of ['a', 'b', 'c', 'd']) expect(room.last(s, 'events')).toBeDefined();
  });

  it('FFA4: abandono de um jogador não encerra a partida dos demais', () => {
    const room = new TestRoom({ mode: 'ffa4' });
    startBattle(room, ['a', 'b', 'c', 'd']);
    room.disconnect('c');
    room.advance(POLICY.disconnectGraceMs + 1);
    const m = room.auth.rec.match!;
    expect(m.players[room.auth.rec.members.c!.seat!]!.eliminated).toBe(true);
    expect(room.auth.rec.phase).toBe('battle');
  });

  it('3x3: alvo aliado é recusado; partida transmite aos seis', () => {
    const room = new TestRoom({ mode: 'team3v3' });
    const sids = ['a', 'b', 'c', 'd', 'e', 'f'];
    startBattle(room, sids);
    room.advance(POLICY.battleIntroMs);
    const sid = room.activeSid();
    const seat = room.auth.rec.members[sid]!.seat!;
    room.act(sid, { kind: 'set_target', seat: (seat + 2) % 6 });
    expect(room.last(sid, 'rejected')!.reason).toBe('INVALID_TARGET');
    room.act(sid, { kind: 'set_target', seat: (seat + 1) % 6 });
    room.act(sid, room.validSwap(sid));
    for (const s of sids) expect(room.last(s, 'events')).toBeDefined();
  });

  it('FFA6: abandono de um jogador não encerra a partida dos demais', () => {
    const room = new TestRoom({ mode: 'ffa6' });
    startBattle(room, ['a', 'b', 'c', 'd', 'e', 'f']);
    room.disconnect('f');
    room.advance(POLICY.disconnectGraceMs + 1);
    const m = room.auth.rec.match!;
    expect(m.players[room.auth.rec.members.f!.seat!]!.eliminated).toBe(true);
    expect(room.auth.rec.phase).toBe('battle');
  });
});
