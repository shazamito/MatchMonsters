import { useState } from 'react';
import { MODES, isTeamMode } from '@mm/engine';
import { ConfigForm } from '../ui/ConfigForm.tsx';
import type { RoomClient, RoomState } from '../net/room.ts';
import { appPath, navigate } from '../router.ts';
import { MusicToggleButton } from '../ui/MusicControl.tsx';
import { SEAT_COLORS } from '../ui/PlayerPanel.tsx';

export function Lobby({ client, st }: { client: RoomClient; st: RoomState }) {
  const room = st.room!;
  const you = st.you!;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${appPath(`/sala/${room.code}`)}`;
  const info = MODES[room.config.mode];
  const mySeat = you.seat;
  const me = mySeat !== null ? room.seats[mySeat]?.occupant : null;
  const allReady = room.seats.every((s) => s.occupant?.ready && s.occupant.connected);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      client.toast('Copie o link manualmente.', 'warn');
    }
  };

  return (
    <main className="lobby">
      <header className="topbar">
        <button className="link" onClick={() => navigate('/')}>
          ← Início
        </button>
        <h1>
          Sala <span className="code">{room.code}</span>
        </h1>
        <span className="topbar-tools">
          <MusicToggleButton />
          <button onClick={copy}>{copied ? 'Link copiado!' : 'Copiar convite'}</button>
        </span>
      </header>
      <p className="muted center-text">
        {room.config.practice && room.config.mode === 'duel'
          ? 'Modo Treino: você contra a IA, com as mesmas regras. Marque “Estou pronto” e inicie a seleção.'
          : `Convide pelo código ou link. ${info.label} · ${info.players} jogadores · máximo de 6 por partida.`}
      </p>
      <section className="seats">
        {room.seats.map((s) => {
          const mine = s.seat === mySeat;
          return (
            <div key={s.seat} className={`seat${mine ? ' mine' : ''}${s.occupant?.ready ? ' ready' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[s.seat] }}>
              <div className="seat-head">
                <span className="seat-dot" />
                Assento {s.seat + 1}
                {isTeamMode(room.config.mode) ? <span className="tag">Equipe {s.team === 0 ? 'A' : 'B'}</span> : null}
              </div>
              {s.occupant ? (
                <div className="seat-body">
                  <b>{s.occupant.name}</b>
                  {room.hostPublicId === s.occupant.publicId ? <span className="tag">anfitrião</span> : null}
                  {s.occupant.bot ? <span className="tag">IA</span> : null}
                  {!s.occupant.connected ? <span className="tag warn">desconectado</span> : null}
                  <span className={`ready-flag${s.occupant.ready ? ' on' : ''}`}>{s.occupant.ready ? 'Pronto' : 'Aguardando'}</span>
                </div>
              ) : (
                <button className="seat-take" onClick={() => client.send({ t: 'take_seat', seat: s.seat })}>
                  Ocupar assento
                </button>
              )}
            </div>
          );
        })}
      </section>
      <div className="lobby-actions">
        {mySeat !== null ? (
          <>
            <button className={me?.ready ? '' : 'primary'} onClick={() => client.send({ t: 'ready', ready: !me?.ready })}>
              {me?.ready ? 'Cancelar pronto' : 'Estou pronto'}
            </button>
            <button className="link" onClick={() => client.send({ t: 'take_seat', seat: null })}>
              Assistir como espectador
            </button>
          </>
        ) : (
          <p className="muted">Você está como espectador ({room.spectators} na sala).</p>
        )}
        {you.isHost ? (
          <button className="primary" disabled={!allReady} onClick={() => client.send({ t: 'start' })} title={allReady ? 'Iniciar seleção' : 'Todos os assentos precisam estar ocupados, conectados e prontos'}>
            Iniciar seleção
          </button>
        ) : null}
      </div>
      <section className="card">
        <h2>Configuração {you.isHost ? '' : '(definida pelo anfitrião)'}</h2>
        <ConfigForm value={room.config} disabled={!you.isHost} onChange={(c) => client.send({ t: 'set_config', config: c })} />
        <p className="muted small">Mudanças de configuração exigem nova confirmação de “pronto”.</p>
      </section>
    </main>
  );
}
