import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { CATALOG } from '@mm/content';
import { DEFAULT_CONFIG, describePrimary, describeTriggered, primaryDamageProfile, type BonusRule, type LegalSummary, type MonsterState, type PlayerState, type PublicMatchView } from '@mm/engine';
import type { Timing } from '@mm/protocol';
import type { Float } from '../net/room.ts';
import { GEM_COLORS, Gem } from './Gem.tsx';
import { MonsterArt } from './MonsterArt.tsx';
import { Floats, SEAT_COLORS, StatusChips } from './PlayerPanel.tsx';
import { TimeBarFill, clockOf, turnStatus, useServerNow } from './TurnBar.tsx';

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

interface SkillTipInfo {
  key: string;
  formId: string;
  monsterName: string;
  title: string;
  kind: string;
  text: string;
  state?: string;
}

function SkillPips({
  m,
  activeKey,
  onSelectTip,
}: {
  m: MonsterState;
  activeKey: string | null;
  onSelectTip: (tip: SkillTipInfo) => void;
}) {
  const f = CATALOG.forms[m.formId]!;
  const prof = primaryDamageProfile(f);
  const dmg = prof.potential > prof.guaranteed ? `${prof.guaranteed}–${prof.potential}` : `${prof.guaranteed}`;
  const charged = m.mana >= f.primary.manaCost;
  const prefix = `${m.slot}-${m.formId}`;
  return (
    <div className="pips">
      <button
        type="button"
        className={`pip primary${charged ? ' charged' : ''}${activeKey === `${prefix}-primary` ? ' open' : ''}`}
        title={`${f.primary.name} (primária): ${describePrimary(f)}`}
        aria-label={`Explicação de ${f.primary.name} (primária)`}
        aria-expanded={activeKey === `${prefix}-primary`}
        onClick={() =>
          onSelectTip({
            key: `${prefix}-primary`,
            formId: m.formId,
            monsterName: f.name,
            title: f.primary.name,
            kind: `Primária · ${m.mana}/${f.primary.manaCost} mana`,
            text: describePrimary(f),
          })
        }
      >
        <span className="pip-tag">1ª</span>
        <span className="pip-name">{f.primary.name}</span>
        <span className="pip-val">{dmg}</span>
      </button>
      {[...f.abilities]
        .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'secondary' ? -1 : 1))
        .map((def) => {
        const rt = m.abilities.find((a) => a.key === def.key);
        const lc = rt?.lifecycle ?? 'READY';
        const state = lc === 'READY' ? 'Pronta para ativar' : lc === 'COOLDOWN' ? `Em recarga (${rt?.cooldownRemaining ?? def.cooldown} turno(s))` : 'Efeito ativo';
        const key = `${prefix}-${def.key}`;
        const kindLabel = def.kind === 'passive' ? 'Passiva' : 'Secundária';
        return (
          <button
            key={def.key}
            type="button"
            className={`pip kind-${def.kind} lc-${lc.toLowerCase()}${activeKey === key ? ' open' : ''}`}
            title={`${def.name} (${kindLabel}): ${describeTriggered(def)} Agora: ${state}.`}
            aria-label={`Explicação de ${def.name} (${kindLabel})`}
            aria-expanded={activeKey === key}
            onClick={() =>
              onSelectTip({
                key,
                formId: m.formId,
                monsterName: f.name,
                title: def.name,
                kind: def.kind === 'passive' ? 'Passiva · dispara sozinha no gatilho' : 'Secundária · dispara junto com a primária',
                text: describeTriggered(def),
                state,
              })
            }
          >
            <span className="pip-tag">{def.kind === 'passive' ? 'PAS' : 'SEC'}</span>
            <span className="pip-name">{def.name}</span>
            <span className="pip-val">{lc === 'COOLDOWN' ? `${rt?.cooldownRemaining}t` : lc === 'READY' ? '✓' : '●'}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Memo: só re-renderiza quando muda algo do monstro. A apresentação altera mana/cargas no lugar (mesmo
 * objeto), por isso os valores primitivos também vêm como props, para a comparação rasa enxergar a mudança.
 */
const Figure = memo(function Figure({
  m,
  fruits,
  mine,
  legal,
  activeTipKey,
  onSelectTip,
  onInfo,
  onEvolve,
  onBoost,
}: {
  m: MonsterState;
  fruits: number;
  mine: boolean;
  legal: LegalSummary | null;
  activeTipKey: string | null;
  onSelectTip: (tip: SkillTipInfo) => void;
  onInfo: (id: string) => void;
  onEvolve?: ((slot: number) => void) | undefined;
  onBoost?: ((slot: number) => void) | undefined;
  mana: number;
  charges: number;
  stage: number;
  formId: string;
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
        <MonsterArt form={f} />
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
        <div className="fig-name-row">
          <span className="fig-name">{f.name}</span>
          {m.stage === 2 ? (
            <span className="evo-pill" title="Forma evoluída">
              EVO
            </span>
          ) : null}
        </div>
        <SkillPips m={m} activeKey={activeTipKey} onSelectTip={onSelectTip} />
      </div>
    </div>
  );
});

/**
 * Relógio da Arena acoplado ao tabuleiro: tempo, joias de jogadas e status logo acima da barra regressiva,
 * mais a moldura de alerta e vibração em volta do tabuleiro quando o prazo está acabando. Re-renderiza
 * isolado a cada tick (monstros e tabuleiro não re-renderizam).
 */
function BoardClock({
  timing,
  serverNow,
  isMine,
  presenting,
  pending,
  finished,
  activeName,
  actor,
  bonusRule,
  stackRef,
}: {
  timing: Timing | null;
  serverNow: () => number;
  isMine: boolean;
  presenting: boolean;
  pending: boolean;
  finished: boolean;
  activeName: string;
  actor: PlayerState | undefined;
  bonusRule: BonusRule;
  stackRef: RefObject<HTMLDivElement | null>;
}) {
  const now = useServerNow(serverNow, timing);
  const clock = clockOf(timing, now);
  const status = turnStatus({ finished, presenting, open: clock.open, pending, isMine, activeName });
  const a = actor?.actions;
  const gems: ReactNode[] = [];
  if (a) {
    const total = Math.max(a.capacity, a.available);
    for (let i = 0; i < total; i++) gems.push(<span key={i} className={`move-gem${i < a.available ? ' on' : ''}${i >= a.capacity ? ' temp' : ''}`} aria-hidden="true" />);
  }
  const hasExtra = Boolean(a && a.available > a.capacity);
  const seconds = timing?.unlimited ? '∞' : String(Math.ceil(clock.secs));
  const live = clock.open && !presenting && !finished && !timing?.unlimited;
  // Alerta: âmbar nos últimos 10 s, vermelho nos últimos 5 s; forte e com vibração quando é a SUA vez.
  const alarm = live && (clock.band === 'red' || clock.band === 'amber') ? `${clock.band}${isMine ? ' mine' : ''}` : '';
  const urgency = live && isMine && (clock.band === 'red' || clock.band === 'amber') ? clock.band : 'calm';
  const prevUrgency = useRef<string>('calm');

  useEffect(() => {
    if (stackRef.current) stackRef.current.dataset.urgency = urgency;
    if (urgency === 'red' && prevUrgency.current !== 'red' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(35);
    }
    prevUrgency.current = urgency;
  }, [urgency, stackRef]);

  return (
    <>
      <div className={`board-clock band-${clock.band}${isMine ? ' mine' : ''}`} role="status" aria-live="polite">
        <span className="bc-time" aria-label={timing?.unlimited ? 'sem limite de tempo' : `${Math.ceil(clock.secs)} segundos`}>
          <span className="hud-label">TEMPO</span>
          <span className={`hud-timer${clock.band === 'red' && isMine && live ? ' pulse' : ''}`}>{seconds}</span>
        </span>
        <span className="bc-moves">
          <span className="hud-moves" aria-label={a ? `${a.available} de ${a.capacity} jogadas` : undefined}>
            {gems}
          </span>
          {hasExtra ? (
            <span className="hud-bonus extra" title="Você ganhou 1 ação extra nesta rodada com uma combinação de 4+">
              +1 AÇÃO EXTRA!
            </span>
          ) : a && bonusRule === 'normal' && isMine ? (
            <span className={a.normalBonusUsed ? 'hud-bonus used' : 'hud-bonus'} title="Regra Normal: jogada extra por combinação de 4+ uma vez por turno; cura do 5 e dano do 6+ valem sempre">
              {a.normalBonusUsed ? '+1 jogada usada' : '+1 jogada em 4+'}
            </span>
          ) : (
            <span className="hud-label small">JOGADAS</span>
          )}
        </span>
        <span className={`hud-status${isMine && clock.open && !presenting ? ' go' : ''}`}>{status}</span>
      </div>
      <div className={`board-timebar band-${clock.band}${isMine ? ' mine' : ' theirs'}`} aria-hidden="true">
        <TimeBarFill className="board-timebar-fill" timing={timing} serverNow={serverNow} running={!presenting && !finished} />
      </div>
      {alarm ? <div className={`board-alarm ${alarm}`} aria-hidden="true" /> : null}
    </>
  );
}

/**
 * Encaixa o tabuleiro no espaço que sobrou de verdade (tablets, barras do navegador, teclado):
 * mede a área do tabuleiro e desconta relógio + barra de tempo, em vez de chutar uma reserva fixa por largura.
 * Publica --board-fit no stack; o CSS usa min(--board-max, --board-fit).
 */
function useBoardFit(slotRef: RefObject<HTMLDivElement | null>, stackRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const slot = slotRef.current;
    const stack = stackRef.current;
    if (!slot || !stack || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const fit = () => {
      raf = 0;
      const board = stack.querySelector<HTMLElement>('.board');
      if (!board) return;
      const avail = slot.getBoundingClientRect();
      // Relógio + barra ficam acima do tabuleiro; medir a distância evita o max-height do stack mascarar o excesso.
      const extras = board.getBoundingClientRect().top - stack.getBoundingClientRect().top;
      // Só a altura: a largura já é limitada no CSS (100% / 100vw), e no PC a coluna do tabuleiro é 'auto' (medir a largura realimentaria).
      const side = Math.floor(Math.max(200, avail.height - extras - 2));
      const next = `${side}px`;
      if (stack.style.getPropertyValue('--board-fit') !== next) stack.style.setProperty('--board-fit', next);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(fit);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(slot);
    for (const child of Array.from(stack.children)) if (!child.querySelector('.board') && !child.classList.contains('board-wrap')) ro.observe(child);
    fit();
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [slotRef, stackRef]);
}

export function Arena(props: Props) {
  const { match, viewSeat, rivalSeat, names, connected, legal, floats, timing, serverNow, isMine, presenting, pending, finished, onInfo, onEvolve, onBoost, local } = props;
  const [activeTip, setActiveTip] = useState<SkillTipInfo | null>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  useBoardFit(slotRef, stackRef);
  const turnSeat = match.turn.seat;

  useEffect(() => {
    if (!activeTip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTip(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTip]);

  const toggleTip = useCallback((tip: SkillTipInfo) => {
    setActiveTip((cur) => (cur?.key === tip.key ? null : tip));
  }, []);

  const team = (seat: number, side: 'mine' | 'rival') => {
    const p = match.players[seat]!;
    const role = side === 'mine' ? (local ? 'SEU TIME' : 'ESQ.') : 'RIVAL';
    return (
      <div className={`team ${side}${turnSeat === seat && !finished ? ' active' : ''}${p.eliminated ? ' out' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[seat] }}>
        <div className="team-owner">
          <span className="seat-dot" aria-hidden="true" />
          <span className="team-owner-role">{role}</span>
          <span className="team-owner-name">{names(seat)}</span>
        </div>
        <div className="team-figs">
          {p.monsters.map((m) => (
            <Figure
              key={m.slot}
              m={m}
              mana={m.mana}
              charges={m.charges}
              stage={m.stage}
              formId={m.formId}
              fruits={p.fruits}
              mine={side === 'mine' && local}
              legal={side === 'mine' && local ? legal : null}
              activeTipKey={activeTip?.key ?? null}
              onSelectTip={toggleTip}
              onInfo={onInfo}
              onEvolve={onEvolve}
              onBoost={onBoost}
            />
          ))}
        </div>
        <Floats floats={floats} seat={seat} />
      </div>
    );
  };
  return (
    <div className="arena">
      <div className="arena-hud">
        <HudSide match={match} seat={viewSeat} name={names(viewSeat)} connected={connected(viewSeat)} side="left" active={turnSeat === viewSeat} />
        <HudSide match={match} seat={rivalSeat} name={names(rivalSeat)} connected={connected(rivalSeat)} side="right" active={turnSeat === rivalSeat} />
      </div>
      {team(viewSeat, 'mine')}
      {team(rivalSeat, 'rival')}
      <div ref={slotRef} className="arena-board">
        <div ref={stackRef} className="arena-board-stack" data-urgency="calm">
          <BoardClock
            timing={timing}
            serverNow={serverNow}
            isMine={isMine}
            presenting={presenting}
            pending={pending}
            finished={finished}
            activeName={names(turnSeat)}
            actor={match.players[turnSeat]}
            bonusRule={match.config.bonusRule}
            stackRef={stackRef}
          />
          {props.children}
        </div>
      </div>
      {activeTip ? (
        <div className="arena-skill-tip" role="dialog" aria-label={`Habilidade ${activeTip.title}`}>
          <div className="arena-skill-tip-head">
            <div>
              <strong>{activeTip.title}</strong>
              <span className="arena-skill-tip-meta">
                {activeTip.monsterName} · {activeTip.kind}
              </span>
            </div>
            <button type="button" className="arena-skill-tip-close" onClick={() => setActiveTip(null)} aria-label="Fechar explicação">
              ✕
            </button>
          </div>
          <p className="arena-skill-tip-text">{activeTip.text}</p>
          <div className="arena-skill-tip-foot">
            {activeTip.state ? <span className="arena-skill-tip-state">{activeTip.state}</span> : <span />}
            <button
              type="button"
              className="link small"
              onClick={() => {
                const fid = activeTip.formId;
                setActiveTip(null);
                onInfo(fid);
              }}
            >
              Ficha completa →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
