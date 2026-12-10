import { MODES } from '@mm/engine';
import type { RoomClient, RoomState } from '../net/room.ts';
import { navigate } from '../router.ts';
import { SEAT_COLORS } from '../ui/PlayerPanel.tsx';
import { uiArt } from '../ui/Gem.tsx';

const REASON: Record<string, string> = {
  elimination: 'por eliminação',
  round_limit: 'por limite de rodadas (desempate por proporção de vida)',
  abandon: 'por abandono',
  forfeit: 'por desistência',
  technical: 'por incidente técnico',
};

export function Result({ client, st }: { client: RoomClient; st: RoomState }) {
  const room = st.room!;
  const you = st.you!;
  const match = st.match!;
  const result = room.result ?? match.result;
  if (!result) return null;
  const names = (s: number) => room.seats[s]?.occupant?.name ?? `Assento ${s + 1}`;
  const won = you.seat !== null && result.winners.includes(you.seat);
  const title = result.draw ? 'Empate' : you.seat === null ? `Vitória de ${result.winners.map(names).join(' e ')}` : won ? 'Vitória!' : 'Derrota';
  const info = MODES[match.config.mode];
  const art = result.draw ? undefined : won || you.seat === null ? uiArt('vitoria') : uiArt('derrota');

  const exportHistory = () => {
    // Exportação segura: somente dados públicos após o fim (a semente já foi revelada pelo servidor).
    const data = {
      room: room.code,
      matchId: match.matchId,
      versions: { engine: match.engineVersion, rules: match.rulesVersion, catalog: match.catalogVersion },
      config: match.config,
      revealedSeed: room.revealedSeed,
      result,
      history: st.history.map((h) => ({ turn: h.turn, seat: h.seat, text: h.text, detail: h.detail ?? null })),
      // Entradas públicas para auditoria: `npm run replay -- --export <arquivo>` reproduz a partida com a semente revelada.
      replay: client.replay && client.replay.matchId === match.matchId ? client.replay : null,
      final: { stateVersion: match.stateVersion, hp: match.players.map((p) => p.hp) },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `match-monsters-${match.matchId}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="modal-backdrop result-backdrop">
      <div className="modal result" role="dialog" aria-modal="true" aria-label="Resultado da partida">
        {art ? <img className={`result-art${won || you.seat === null ? ' pop' : ''}`} src={art} alt="" aria-hidden="true" /> : null}
        <h2 className={won ? 'win' : result.draw ? '' : 'lose'}>{title}</h2>
        <p className="muted">
          {info.label} · {REASON[result.reason] ?? result.reason} · rodada {match.turn.round}
        </p>
        <table className="stats">
          <thead>
            <tr>
              <th>Jogador</th>
              <th>PV</th>
              <th>Dano</th>
              <th>Cura</th>
              <th>Escudo</th>
              <th>Mana</th>
              <th>Frutas</th>
              <th>Extras</th>
              <th>Evol.</th>
              <th>Tempo esg.</th>
            </tr>
          </thead>
          <tbody>
            {match.players.map((p) => (
              <tr key={p.seat} className={result.winners.includes(p.seat) ? 'winner' : ''}>
                <td style={{ ['--seat' as string]: SEAT_COLORS[p.seat] }}>
                  <span className="seat-dot" /> {names(p.seat)}
                </td>
                <td>
                  {p.hp}/{p.maxHp}
                </td>
                <td>{p.stats.damageDealt}</td>
                <td>{p.stats.healed}</td>
                <td>{p.stats.shieldAbsorbed}</td>
                <td>{p.stats.manaGained}</td>
                <td>{p.stats.fruitsGained}</td>
                <td>{p.stats.extraActions}</td>
                <td>{p.stats.evolutions}</td>
                <td>{p.stats.timeouts}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {room.revealedSeed ? (
          <p className="muted small">
            Semente revelada para auditoria: <code>{room.revealedSeed}</code> · motor {match.engineVersion}
          </p>
        ) : null}
        <div className="row">
          {you.isHost ? (
            <button className="primary" onClick={() => client.send({ t: 'rematch' })}>
              Revanche (voltar ao lobby)
            </button>
          ) : (
            <span className="muted">Aguardando o anfitrião para revanche…</span>
          )}
          <button onClick={exportHistory}>Exportar histórico</button>
          <button
            className="link"
            onClick={() => {
              client.send({ t: 'leave' });
              navigate('/');
            }}
          >
            Sair da sala
          </button>
        </div>
      </div>
    </div>
  );
}
