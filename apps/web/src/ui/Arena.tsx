import type { ReactNode } from 'react';
import { CATALOG } from '@mm/content';
import { DEFAULT_CONFIG, describePrimary, describeTriggered, type LegalSummary, type MonsterState, type PublicMatchView } from '@mm/engine';
import type { Timing } from '@mm/protocol';
import type { Float } from '../net/room.ts';
import { GEM_COLORS, Gem } from './Gem.tsx';
import { MonsterArt } from './MonsterArt.tsx';
import { Floats, SEAT_COLORS, StatusChips } from './PlayerPanel.tsx';
import { clockOf, turnStatus, useServerNow } from './TurnBar.tsx';

/**
 * Tela de duelo em "palco": cena em tela cheia, monstros de pé no cenário, placar grande
 * (frutas + PV) nos cantos, TEMPO central com as jogadas embaixo e o tabuleiro na base.
 * No PC os monstros ficam nas laterais do tabuleiro. Layout próprio; toda a arte é original.
 */
interface Props {
  match: PublicMatchView;
  viewSeat: number;
  rivalSeat: number;
  local: boolean;
  names: (s: number) => string;
  connected: (s: number) => boolean;
  legal: LegalSummary | null;
  floats: Float[];
  timing: Timing | null;
  serverNow: () => number;
  isMine: boolean;
  presenting: boolean;
  pending: boolean;
  finished: boolean;
  onInfo: (formId: string) => void;
  onEvolve?: ((slot: number) => void) | undefined;
  onBoost?: ((slot: number) => void) | undefined;
  children: ReactNode;
}

function Heart({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 30" width={size} height={size * 0.94} aria-hidden="true" className="heart">
      <path d="M16 29 3.6 16.4C-.6 12-.6 5.6 3.8 2.6c3.6-2.4 8.4-1.4 10.8 2.2L16 6.8l1.4-2c2.4-3.6 7.2-4.6 10.8-2.2 4.4 3 4.4 9.4.2 13.8z" fill="#ff3f57" stroke="#7a0b1c" strokeWidth="2" />
      <path d="M7 6.5c1.6-1.4 4-1.3 5.2.6" stroke="#ffd0d6" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function HudSide({ match, seat, name, connected, side, active }: { match: PublicMatchView; seat: number; name: string; connected: boolean; side: 'left' | 'right'; active: boolean }) {
  const p = match.players[seat]!;
  const pct = Math.max(0, p.hp / p.maxHp);
  const tone = pct > 0.5 ? 'hi' : pct > 0.25 ? 'mid' : 'low';
  return (
    <div className={`hud-side ${side}${active ? ' active' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[seat] }}>
      <div className="hud-top">
        <span className="hud-avatar" aria-hidden="true">
          {(name.trim()[0] ?? '?').toUpperCase()}
        </span>
        <div className="hud-stats">
          <span className="hud-fruit" title={`Frutas: ${p.fruits} (máx. ${DEFAULT_CONFIG.fruitCap}); evoluir custa ${DEFAULT_CONFIG.evolveCost}`}>
            <Gem cat="fruit" size={20} />
            <b>{p.fruits}</b>
            <small>/{DEFAULT_CONFIG.fruitCap}</small>
          </span>
          <span className="hud-hp" aria-label={`Vida ${p.hp} de ${p.maxHp}`}>
            <Heart />
            <b>{p.hp}</b>
          </span>
        </div>
      </div>
      <div className={`hud-hpbar ${tone}`} aria-hidden="true">
        <i style={{ transform: `scaleX(${pct})` }} />
      </div>
      <span className="hud-name">
        <span className="seat-dot" />
        {name}
        {!connected ? <em className="tag warn">off</em> : null}
      </span>
      <StatusChips match={match} seat={seat} />
    </div>
  );
}

function SkillPips({ m, onInfo }: { m: MonsterState; onInfo: (id: string) => void }) {
  const f = CATALOG.forms[m.formId]!;
  const charged = m.mana >= f.primary.manaCost;
  return (
    <div className="pips">
      <button type="button" className={`pip primary${charged ? ' charged' : ''}`} title={`${f.primary.name} (primária): ${describePrimary(f)}`} onClick={() => onInfo(m.formId)}>
        1ª
      </button>
      {f.abilities.map((def) => {
        const rt = m.abilities.find((a) => a.key === def.key);
        const lc = rt?.lifecycle ?? 'READY';
        const state = lc === 'READY' ? 'pronta' : lc === 'COOLDOWN' ? `recarga ${rt?.cooldownRemaining ?? def.cooldown}` : 'efeito ativo';
        return (
          <button key={def.key} type="button" className={`pip lc-${lc.toLowerCase()}`} title={`${def.name} (${def.kind === 'passive' ? 'passiva' : 'secundária'}): ${describeTriggered(def)} Agora: ${state}.`} onClick={() => onInfo(m.formId)}>
            {def.kind === 'passive' ? 'P' : 'S'}
            {lc === 'COOLDOWN' ? <sub>{rt?.cooldownRemaining}</sub> : lc === 'READY' ? null : <sub>●</sub>}
          </button>
        );
      })}
    </div>
  );
}

function Figure({
  m,
  fruits,
  mine,
  legal,
  onInfo,
  onEvolve,
  onBoost,
}: {
  m: MonsterState;
  fruits: number;
  mine: boolean;
  legal: LegalSummary | null;
  onInfo: (id: string) => void;
  onEvolve?: ((slot: number) => void) | undefined;
  onBoost?: ((slot: number) => void) | undefined;
}) {
  const f = CATALOG.forms[m.formId]!;
  const cost = f.primary.manaCost;
  const pct = Math.min(1, m.mana / cost);
  const next = f.evolvesTo ? CATALOG.forms[f.evolvesTo] : undefined;
  const blocked = legal?.blocked[m.slot];
  const canAct = mine && !!legal && !!onEvolve && !!onBoost;
  let badge: ReactNode = null;
  if (m.stage === 1 && next) {
    if (canAct && !blocked?.evolve) {
      badge = (
        <button className="fig-badge evolve ready" onClick={() => onEvolve!(m.slot)} title={`Evoluir para ${next.name} (${DEFAULT_CONFIG.evolveCost} frutas, 1 jogada)`}>
          <Gem cat="fruit" size={22} />
          EVOLUIR!
        </button>
      );
    } else if (fruits >= DEFAULT_CONFIG.evolveCost) {
      badge = (
        <span className="fig-badge evolve" title={canAct ? (blocked?.evolve ?? '') : `Pode evoluir para ${next.name}`}>
          <Gem cat="fruit" size={20} />
          EVOLUIR!
        </span>
      );
    } else if (mine && fruits > 0) {
      badge = (
        <span className="fig-badge need" title={`Evoluir para ${next.name}: ${DEFAULT_CONFIG.evolveCost} frutas`}>
          <Gem cat="fruit" size={14} />
          {fruits}/{DEFAULT_CONFIG.evolveCost}
        </span>
      );
    }
  } else if (m.stage === 2 && canAct) {
    badge = (
      <button className={`fig-badge boost${!blocked?.boost ? ' ready' : ''}`} disabled={!!blocked?.boost} onClick={() => onBoost!(m.slot)} title={blocked?.boost ?? `Reforço: +${DEFAULT_CONFIG.boostMana} mana (${DEFAULT_CONFIG.boostCost} frutas, 1 jogada)`}>
        <Gem cat="fruit" size={14} />
        REFORÇO +{DEFAULT_CONFIG.boostMana}
      </button>
    );
  }
  return (
    <div className={`fig${m.mana >= cost ? ' charged' : ''}${m.stage === 2 ? ' evolved' : ''}`} style={{ ['--el' as string]: GEM_COLORS[f.element].fill }}>
      <div className="fig-badge-slot">{badge}</div>
      <button className="fig-art" onClick={() => onInfo(m.formId)} aria-label={`Ficha de ${f.name}${m.stage === 2 ? ' (evoluído)' : ''}`}>
        <span className="fig-plat" aria-hidden="true" />
        <MonsterArt art={f.art} stage={m.stage} />
        {m.stage === 2 ? <span className="evo-tag">EVO</span> : null}
        {m.charges > 0 ? <span className="fig-charges">{m.charges}</span> : null}
      </button>
      <div className="fig-mana" aria-label={`${f.name}: mana ${m.mana} de ${cost}`} title={`${f.name} · ${f.primary.name}: ${m.mana}/${cost} mana`}>
        <span className="fig-gem">
          <Gem cat={f.element} size={30} />
        </span>
        <span className="fig-bar">
          <i style={{ transform: `scaleX(${pct})` }} />
        </span>
        <b className="fig-num">
          {m.mana}/{cost}
        </b>
      </div>
      <div className="fig-foot">
        <span className="fig-name">{f.name}</span>
        <SkillPips m={m} onInfo={onInfo} />
      </div>
    </div>
  );
}

export function Arena(props: Props) {
  const { match, viewSeat, rivalSeat, names, connected, legal, floats, timing, serverNow, isMine, presenting, pending, finished, onInfo, onEvolve, onBoost, local } = props;
  const now = useServerNow(serverNow);
  const clock = clockOf(timing, now);
  const turnSeat = match.turn.seat;
  const status = turnStatus({ finished, presenting, open: clock.open, pending, isMine, activeName: names(turnSeat) });
  const actor = match.players[turnSeat];
  const a = actor?.actions;
  const gems: ReactNode[] = [];
  if (a) {
    const total = Math.max(a.capacity, a.available);
    for (let i = 0; i < total; i++) gems.push(<span key={i} className={`move-gem${i < a.available ? ' on' : ''}${i >= a.capacity ? ' temp' : ''}`} aria-hidden="true" />);
  }
  const seconds = timing?.unlimited ? '∞' : String(Math.ceil(clock.secs));
  const team = (seat: number, side: 'mine' | 'rival') => {
    const p = match.players[seat]!;
    return (
      <div className={`team ${side}${turnSeat === seat && !finished ? ' active' : ''}${p.eliminated ? ' out' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[seat] }}>
        {p.monsters.map((m) => (
          <Figure key={m.slot} m={m} fruits={p.fruits} mine={side === 'mine' && local} legal={side === 'mine' && local ? legal : null} onInfo={onInfo} onEvolve={onEvolve} onBoost={onBoost} />
        ))}
        <Floats floats={floats} seat={seat} />
      </div>
    );
  };
  return (
    <div className="arena">
      <div className="arena-hud">
        <HudSide match={match} seat={viewSeat} name={names(viewSeat)} connected={connected(viewSeat)} side="left" active={turnSeat === viewSeat} />
        <div className={`hud-center band-${clock.band}${isMine ? ' mine' : ''}`} role="status" aria-live="polite">
          <span className="hud-label">TEMPO</span>
          <span className={`hud-timer${clock.band === 'red' && isMine && clock.open ? ' pulse' : ''}`} aria-label={timing?.unlimited ? 'sem limite de tempo' : `${Math.ceil(clock.secs)} segundos`}>
            {seconds}
          </span>
          <span className="hud-moves" aria-label={a ? `${a.available} de ${a.capacity} jogadas` : undefined}>
            {gems}
          </span>
          <span className="hud-label small">JOGADAS{a && match.config.bonusRule === 'normal' && isMine ? (a.normalBonusUsed ? ' · +1 usado' : ' · +1 disponível') : ''}</span>
          <span className={`hud-status${isMine && clock.open && !presenting ? ' go' : ''}`}>{status}</span>
        </div>
        <HudSide match={match} seat={rivalSeat} name={names(rivalSeat)} connected={connected(rivalSeat)} side="right" active={turnSeat === rivalSeat} />
      </div>
      {team(viewSeat, 'mine')}
      {team(rivalSeat, 'rival')}
      <div className="arena-board">{props.children}</div>
    </div>
  );
}
