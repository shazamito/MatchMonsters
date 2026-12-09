import { CATALOG } from '@mm/content';
import { replayMatch } from '@mm/engine';
import { describe, expect, it } from 'vitest';
import { BOT_DELAY_MS, toEngineConfig, BOT_SESSION } from '../src/room/authority.ts';
import { TestRoom } from './harness.ts';

/** Modo Treino [D do proprietário]: a IA do servidor ocupa o outro assento do duelo. */
describe('modo Treino (IA)', () => {
  it('a IA ocupa o assento livre, fica pronta e nunca vira anfitriã', () => {
    const room = new TestRoom({ mode: 'duel', practice: true });
    room.connect('h');
    const view = room.last('h', 'welcome') ?? room.last('h', 'room');
    expect(room.auth.rec.members.h!.seat).toBe(0);
    expect(room.auth.rec.members[BOT_SESSION]!.seat).toBe(1);
    expect(room.auth.rec.members[BOT_SESSION]!.ready).toBe(true);
    expect(room.auth.rec.hostSession).toBe('h');
    expect(view).toBeTruthy();
    // Um segundo humano entra como espectador.
    room.connect('g');
    expect(room.auth.rec.members.g!.seat).toBeNull();
  });

  it('desligar o Treino remove a IA; ligar de novo a recoloca', () => {
    const room = new TestRoom({ mode: 'duel', practice: true });
    room.connect('h');
    const cfg = room.auth.rec.config;
    room.send('h', { t: 'set_config', config: { ...cfg, practice: false } });
    expect(room.auth.rec.members[BOT_SESSION]).toBeUndefined();
    room.send('h', { t: 'set_config', config: { ...cfg, practice: true } });
    expect(room.auth.rec.members[BOT_SESSION]!.seat).toBe(1);
    room.send('h', { t: 'set_config', config: { ...cfg, mode: 'ffa3', practice: true } });
    expect(room.auth.rec.members[BOT_SESSION]).toBeUndefined();
  });

  it('partida completa contra a IA: escolhe equipe, joga no próprio turno e o replay confere', () => {
    const room = new TestRoom({ mode: 'duel', practice: true }, 11);
    room.connect('h');
    room.send('h', { t: 'ready', ready: true });
    room.send('h', { t: 'start' });
    expect(room.auth.rec.phase).toBe('selection');
    // A IA já confirmou a própria equipe; o humano tenta até não conflitar (prioridade sorteada).
    const pool = ['ignix', 'bubblin', 'coilit', 'pebblor', 'magmuru', 'krakenit'];
    for (let i = 0; i < 4 && room.auth.rec.phase === 'selection'; i++) {
      const lost = room.auth.rec.selection!.conflicts[0] ?? [];
      const free = pool.filter((x) => !lost.includes(x));
      room.send('h', { t: 'pick', formIds: [free[0]!, free[1]!], confirm: true });
    }
    expect(room.auth.rec.phase).toBe('battle');
    let botActions = 0;
    let humanActions = 0;
    for (let step = 0; step < 600 && room.auth.rec.phase === 'battle'; step++) {
      const timing = room.auth.rec.timing!;
      if (room.auth.rec.match!.turn.seat === 0) {
        room.advance(Math.max(0, timing.openedAt - room.t) + 5);
        if (room.auth.rec.phase !== 'battle' || room.auth.rec.match!.turn.seat !== 0) continue;
        room.act('h', room.validSwap('h'));
        humanActions++;
      } else {
        const before = room.auth.rec.match!.stateVersion;
        // A IA joga antes do prazo (sem depender de timeout).
        room.advance(Math.max(0, timing.openedAt - room.t) + BOT_DELAY_MS + 5);
        if (room.auth.rec.match!.stateVersion !== before) botActions++;
      }
    }
    expect(humanActions).toBeGreaterThan(0);
    expect(botActions).toBeGreaterThan(0);
    const timeouts = room.auth.rec.journal!.inputs.filter((x) => x.k === 's');
    expect(timeouts).toHaveLength(0);
    // Auditoria: o diário (com as jogadas da IA) reproduz exatamente o estado do servidor.
    const rec = room.auth.rec;
    const j = rec.journal!;
    const out = replayMatch({ matchId: rec.match!.matchId, config: toEngineConfig(rec.config), picks: j.picks, firstSeat: j.firstSeat, seed: j.seed, inputs: j.inputs }, CATALOG);
    expect(out.failures).toEqual([]);
    expect(out.state.stateVersion).toBe(rec.match!.stateVersion);
    expect(out.state.players.map((p) => p.hp)).toEqual(rec.match!.players.map((p) => p.hp));
    // Nenhuma mensagem é endereçada à IA (não tem socket).
    expect(room.messages(BOT_SESSION)).toHaveLength(0);
  });
});
