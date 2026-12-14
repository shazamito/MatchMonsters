import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

/**
 * Relógio do servidor para o cronômetro: re-renderiza só quando algo visível muda (o segundo exibido,
 * a faixa de cor ou a abertura da janela), em vez de 10 vezes por segundo. A barra regressiva anda
 * sozinha no compositor (TimeBarFill), então não precisa de tiques do React.
 */
export function useServerNow(serverNow: () => number, timing: Timing | null = null): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const t = serverNow();
      setNow(t);
      id = window.setTimeout(tick, nextClockChange(timing, t));
    };
    tick();
    return () => window.clearTimeout(id);
  }, [serverNow, timing]);
  return now;
}

/** Milissegundos até a próxima mudança visível do cronômetro (segundo exibido, faixa ou abertura). */
export function nextClockChange(timing: Timing | null, now: number): number {
  if (!timing || timing.unlimited) return 1000;
  if (now < timing.openedAt) return Math.max(16, timing.openedAt - now + 5);
  const remaining = timing.deadlineAt - now;
  if (remaining <= 0) return 1000;
  const scale = timing.durationMs / 25_000;
  let next = remaining % 1000 || 1000;
  for (const edge of [10_000 * scale, 5_000 * scale]) if (remaining > edge) next = Math.min(next, remaining - edge);
  return Math.max(16, next + 5);
}

/**
 * Barra regressiva do prazo animada no compositor (Web Animations em transform): fluida mesmo com a
 * thread principal ocupada e sem repintar a tela. Parada (valor fixo) enquanto a jogada anima.
 */
export function TimeBarFill({ className, timing, serverNow, running }: { className: string; timing: Timing | null; serverNow: () => number; running: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const now = serverNow();
    const frac = timing && !timing.unlimited ? clockOf(timing, now).frac : 1;
    el.style.transform = `scaleX(${frac})`;
    if (!running || !timing || timing.unlimited || frac <= 0 || typeof el.animate !== 'function') return;
    const remaining = timing.deadlineAt - Math.max(now, timing.openedAt);
    const anim = el.animate([{ transform: `scaleX(${frac})` }, { transform: 'scaleX(0)' }], {
      duration: remaining,
      delay: Math.max(0, timing.openedAt - now),
      easing: 'linear',
      fill: 'forwards',
    });
    return () => anim.cancel();
  }, [timing, serverNow, running]);
  return <div ref={ref} className={className} />;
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
  const now = useServerNow(serverNow, timing);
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

  const { open, remaining, secs, band } = clockOf(timing, now);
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
        <TimeBarFill className="timebar-fill" timing={timing} serverNow={serverNow} running={!presenting && !finished} />
      </div>
      {open && !presenting && !finished && !timing?.unlimited && (band === 'red' || band === 'amber') ? <div className={`board-alarm ${band}${isMine ? ' mine' : ''}`} aria-hidden="true" /> : null}
    </div>
  );
}
