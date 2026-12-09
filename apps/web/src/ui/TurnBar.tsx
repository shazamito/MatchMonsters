import { useEffect, useRef, useState } from 'react';
import type { PlayerState } from '@mm/engine';
import type { Timing } from '@mm/protocol';

interface Props {
  timing: Timing | null;
  serverNow: () => number;
  isMine: boolean;
  activeName: string;
  player: PlayerState | undefined;
  presenting: boolean;
  pending: boolean;
  normalRule: boolean;
  finished: boolean;
}

function fmt(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Relógio do servidor atualizado a cada 100 ms (evita re-render a 60 fps). */
export function useServerNow(serverNow: () => number): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    setNow(serverNow());
    const id = setInterval(() => setNow(serverNow()), 100);
    return () => clearInterval(id);
  }, [serverNow]);
  return now;
}

export type ClockBand = 'calm' | 'green' | 'amber' | 'red';

/** Estado do cronômetro da janela (faixas proporcionais ao prazo: 25 s → 25–11 verde, 10–6 âmbar, 5–1 vermelho). */
export function clockOf(timing: Timing | null, now: number): { open: boolean; remaining: number; frac: number; secs: number; band: ClockBand } {
  const open = !!timing && now >= timing.openedAt;
  const remaining = timing ? Math.max(0, timing.deadlineAt - Math.max(now, timing.openedAt)) : 0;
  const frac = timing ? remaining / timing.durationMs : 0;
  const scale = timing ? timing.durationMs / 25_000 : 1;
  const secs = remaining / 1000;
  const band: ClockBand = !timing || timing.unlimited ? 'calm' : secs <= 5 * scale ? 'red' : secs <= 10 * scale ? 'amber' : 'green';
  return { open, remaining, frac, secs, band };
}

export function turnStatus(o: { finished: boolean; presenting: boolean; open: boolean; pending: boolean; isMine: boolean; activeName: string }): string {
  if (o.finished && !o.presenting) return 'Partida encerrada';
  if (o.presenting || !o.open) return 'Resolvendo jogada…';
  if (o.pending) return 'Enviando…';
  return o.isMine ? 'SEU TURNO' : `Turno de ${o.activeName}`;
}

/** Indicador de turno + joias de ações + cronômetro MM:SS e barra regressiva (modos com 3+ jogadores). */
export function TurnBar({ timing, serverNow, isMine, activeName, player, presenting, pending, normalRule, finished }: Props) {
  const now = useServerNow(serverNow);
  const lastWindow = useRef<number | null>(null);
  const [resetPulse, setResetPulse] = useState(false);

  useEffect(() => {
    if (!timing) return;
    if (lastWindow.current !== null && lastWindow.current !== timing.windowId) {
      setResetPulse(true);
      const t = setTimeout(() => setResetPulse(false), 500);
      lastWindow.current = timing.windowId;
      return () => clearTimeout(t);
    }
    lastWindow.current = timing.windowId;
    return undefined;
  }, [timing]);

  const { open, remaining, frac, secs, band } = clockOf(timing, now);
  const status = turnStatus({ finished, presenting, open, pending, isMine, activeName });

  const a = player?.actions;
  const jewels = [];
  if (a) {
    const total = Math.max(a.capacity, a.available);
    for (let i = 0; i < total; i++) {
      const filled = i < a.available;
      const temp = i >= a.capacity;
      jewels.push(<span key={i} className={`jewel${filled ? ' on' : ''}${temp ? ' temp' : ''}`} aria-hidden="true" />);
    }
  }

  return (
    <div className={`turnbar ${isMine ? 'mine' : 'theirs'} band-${band}${resetPulse ? ' reset' : ''}`} role="status" aria-live="polite">
      <div className="turnbar-row">
        <strong className="turn-label">{status}</strong>
        {a ? (
          <span className="jewels" aria-label={`${a.available} de ${a.capacity} jogadas disponíveis`}>
            {jewels}
            <span className="jewel-count">
              {a.available}/{a.capacity}
            </span>
          </span>
        ) : null}
        {a && normalRule && isMine ? <span className="bonus-chip" title="Regra Normal: jogada extra por combinação de 4+ uma vez por turno; cura do 5 e dano do 6+ valem sempre">{a.normalBonusUsed ? '+1 usado' : '+1 disponível'}</span> : null}
        <span className={`clock${band === 'red' && isMine ? ' pulse' : ''}`} aria-label={timing?.unlimited ? 'sem limite de tempo' : `${Math.ceil(secs)} segundos restantes`}>
          {timing?.unlimited ? 'Livre' : fmt(remaining)}
        </span>
      </div>
      <div className="timebar" aria-hidden="true">
        <div className="timebar-fill" style={{ transform: `scaleX(${timing?.unlimited ? 1 : frac})` }} />
      </div>
      {open && !presenting && !finished && !timing?.unlimited && (band === 'red' || band === 'amber') ? <div className={`board-alarm ${band}${isMine ? ' mine' : ''}`} aria-hidden="true" /> : null}
    </div>
  );
}
