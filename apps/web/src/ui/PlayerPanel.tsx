import { CATALOG } from '@mm/content';
import { useState } from 'react';
import { DEFAULT_CONFIG, STATUS_INFO, describePrimary, describeTriggered, primaryDamageProfile, type LegalSummary, type MonsterState, type PlayerState, type PublicMatchView, type StatusInstance } from '@mm/engine';
import type { Float } from '../net/room.ts';
import { GEM_COLORS, Gem } from './Gem.tsx';
import { MonsterArt } from './MonsterArt.tsx';

export const SEAT_COLORS = ['#4fd1c5', '#f6ad55', '#b794f4', '#f687b3', '#68d391', '#63b3ed'];

function statusTurnsLeft(s: StatusInstance, p: PlayerState, activeSeat: number): number {
  return Math.max(1, s.lastCoveredTurn - p.ownTurnNo + (activeSeat === p.seat ? 1 : 0));
}

export function StatusChips({ match, seat }: { match: PublicMatchView; seat: number }) {
  const p = match.players[seat]!;
  const list = match.statuses.filter((s) => s.holderSeat === seat);
  if (!list.length) return null;
  return (
    <div className="status-chips">
      {list.map((s) => {
        const info = STATUS_INFO[s.kind];
        const left = statusTurnsLeft(s, p, match.turn.seat);
        const src = s.sourceFormId ? CATALOG.forms[s.sourceFormId]?.name : null;
        return (
          <span key={s.id} className={`chip ${info.buff ? 'buff' : 'debuff'}`} title={`${info.label}: ${info.text(s.magnitude, s.charges)}. ${left} turno(s) restante(s)${src ? `. Origem: ${src}` : ''}`}>
            {info.label}
            {s.kind === 'shield' || s.kind === 'mitigation' || s.kind === 'regen' || s.kind === 'poison' || s.kind === 'burn' ? ` ${s.magnitude}` : ''}
            {s.kind === 'curse' || s.kind === 'vulnerable' || s.kind === 'thorns' || s.kind === 'anti_heal' ? ` ${s.magnitude}%` : ''}
            {s.charges !== null ? ` ×${s.charges}` : ''} <small>{left}t</small>
          </span>
        );
      })}
    </div>
  );
}

type SkillTip = { key: string; title: string; text: string } | null;

function lifecycleLabel(lc: string, rt: { cooldownRemaining: number; cooldownTurns: number } | undefined, cd: number): string {
  if (lc === 'READY') return 'pronta';
  if (lc === 'COOLDOWN') return `recarga: ${rt?.cooldownRemaining ?? cd} turno(s)`;
  return `efeito ativo — recarga após o efeito: ${rt?.cooldownTurns ?? cd} turno(s)`;
}

/** Faixas de habilidade do monstro: primária (dano/custo), secundárias e passivas com estado visível. */
function Skills({ m, tip, onTip }: { m: MonsterState; tip: SkillTip; onTip: (t: SkillTip) => void }) {
  const f = CATALOG.forms[m.formId]!;
  const prof = primaryDamageProfile(f);
  const dmg = prof.potential > prof.guaranteed ? `${prof.guaranteed}–${prof.potential}` : `${prof.guaranteed}`;
  const charged = m.mana >= f.primary.manaCost;
  const toggle = (t: NonNullable<SkillTip>) => onTip(tip?.key === t.key ? null : t);
  return (
    <ul className="skills">
      <li>
        <button
          type="button"
          className={`skill sk-primary${charged ? ' charged' : ''}${tip?.key === 'primary' ? ' open' : ''}`}
          title={`${f.primary.name} (primária): ${describePrimary(f)}`}
          aria-label={`${f.primary.name}, primária: ${m.mana} de ${f.primary.manaCost} mana, ${dmg} de dano`}
          onClick={() => toggle({ key: 'primary', title: `${f.primary.name} · primária`, text: describePrimary(f) })}
        >
          <span className="sk-tag">1ª</span>
          <span className="sk-name">{f.primary.name}</span>
          <span className="sk-meta">
            <b>{dmg}</b> dano
          </span>
        </button>
      </li>
      {f.abilities.map((def) => {
        const rt = m.abilities.find((a) => a.key === def.key);
        const lc = rt?.lifecycle ?? 'READY';
        const kind = def.kind === 'passive' ? 'passiva' : 'secundária';
        const label = lifecycleLabel(lc, rt, def.cooldown);
        return (
          <li key={def.key}>
            <button
              type="button"
              className={`skill ability lc-${lc.toLowerCase()}${tip?.key === def.key ? ' open' : ''}`}
              title={`${def.name} (${kind}): ${label}`}
              aria-label={`${def.name}, ${kind}: ${label}`}
              onClick={() => toggle({ key: def.key, title: `${def.name} · ${kind}`, text: `${describeTriggered(def)} Agora: ${label}.` })}
            >
              <span className="sk-tag">{def.kind === 'passive' ? 'P' : 'S'}</span>
              <span className="sk-name">{def.name}</span>
              <span className="sk-state">{lc === 'READY' ? '✓' : lc === 'COOLDOWN' ? rt?.cooldownRemaining : '●'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function MonsterCard({
  m,
  compact,
  fruits,
  legal,
  onInfo,
  onEvolve,
  onBoost,
}: {
  m: MonsterState;
  compact?: boolean;
  fruits?: number;
  legal?: LegalSummary | null;
  onInfo: (formId: string) => void;
  onEvolve?: (slot: number) => void;
  onBoost?: (slot: number) => void;
}) {
  const [tip, setTip] = useState<SkillTip>(null);
  const f = CATALOG.forms[m.formId]!;
  const cost = f.primary.manaCost;
  const cap = cost * DEFAULT_CONFIG.manaStorageFactor;
  const pct = Math.min(1, m.mana / cost);
  const over = Math.max(0, Math.min(1, (m.mana - cost) / (cap - cost)));
  const blocked = legal?.blocked[m.slot];
  const next = f.evolvesTo ? CATALOG.forms[f.evolvesTo] : undefined;
  const fr = fruits ?? 0;
  return (
    <div className={`monster${compact ? ' compact' : ''}${m.mana >= cost ? ' charged' : ''}`} style={{ ['--el' as string]: GEM_COLORS[f.element].fill }}>
      <button className="monster-art-btn" onClick={() => onInfo(m.formId)} aria-label={`Ficha de ${f.name}${m.stage === 2 ? " (evoluído)" : ""}`}>
        <MonsterArt art={f.art} stage={m.stage} />
        <span className="el-badge">
          <Gem cat={f.element} size={16} />
        </span>
        <span className="info-i" aria-hidden="true">
          i
        </span>
        <span className="mana-pill" aria-hidden="true">
          {m.mana}/{cost}
        </span>
        {m.stage === 2 ? (
          <span className="evo-tag" title="Forma evoluída" aria-hidden="true">
            EVO
          </span>
        ) : null}
      </button>
      <div className="monster-body">
        <div className="monster-name">
          {f.name}
          {m.charges > 0 ? <span className="charges" title="Cargas acumuladas">{m.charges} carga{m.charges > 1 ? 's' : ''}</span> : null}
        </div>
        <div className="mana" title={`Mana ${m.mana}/${cost} (armazena até ${cap})`} aria-label={`Mana ${m.mana} de ${cost}`}>
          <div className="mana-fill" style={{ transform: `scaleX(${pct})` }} />
          {over > 0 ? <div className="mana-over" style={{ transform: `scaleX(${over})` }} /> : null}
          <span className="mana-text">
            {m.mana}/{cost}
          </span>
        </div>
        <Skills m={m} tip={tip} onTip={setTip} />
        {legal && onEvolve && onBoost ? (
          <div className="ctx-actions">
            {m.stage === 1 && next ? (
              <button className={`mini evo${!blocked?.evolve ? ' ready' : ''}`} disabled={!!blocked?.evolve} title={blocked?.evolve ?? `Evoluir para ${next.name} (${DEFAULT_CONFIG.evolveCost} frutas, 1 ação)`} onClick={() => onEvolve(m.slot)}>
                <span className="evo-next" aria-hidden="true">
                  <MonsterArt art={next.art} stage={2} />
                </span>
                Evoluir
                <span className="fruit-need">
                  <Gem cat="fruit" size={13} /> {Math.min(fr, DEFAULT_CONFIG.evolveCost)}/{DEFAULT_CONFIG.evolveCost}
                </span>
              </button>
            ) : null}
            {m.stage === 2 ? (
              <button className={`mini boost${!blocked?.boost ? ' ready' : ''}`} disabled={!!blocked?.boost} title={blocked?.boost ?? `Reforço: +${DEFAULT_CONFIG.boostMana} mana (${DEFAULT_CONFIG.boostCost} frutas, 1 ação)`} onClick={() => onBoost(m.slot)}>
                Reforço +{DEFAULT_CONFIG.boostMana}
                <span className="fruit-need">
                  <Gem cat="fruit" size={13} /> {Math.min(fr, DEFAULT_CONFIG.boostCost)}/{DEFAULT_CONFIG.boostCost}
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {tip ? (
        <div className="skill-tip" role="note" onClick={() => setTip(null)}>
          <b>{tip.title}</b>
          <span>{tip.text}</span>
        </div>
      ) : null}
    </div>
  );
}

export function HpBar({ p, big }: { p: PlayerState; big?: boolean }) {
  const pct = Math.max(0, p.hp / p.maxHp);
  const tone = pct > 0.5 ? 'hi' : pct > 0.25 ? 'mid' : 'low';
  return (
    <div className={`hp${big ? ' big' : ''} ${tone}`} aria-label={`Vida ${p.hp} de ${p.maxHp}`}>
      <div className="hp-fill" style={{ transform: `scaleX(${pct})` }} />
      <span className="hp-text">
        PV {p.hp}/{p.maxHp}
      </span>
    </div>
  );
}

export function Floats({ floats, seat }: { floats: Float[]; seat: number }) {
  return (
    <div className="floats" aria-hidden="true">
      {floats
        .filter((f) => f.seat === seat)
        .map((f) => (
          <span key={f.id} className={`float ${f.tone}`}>
            {f.text}
          </span>
        ))}
    </div>
  );
}

export function PlayerPanel({
  match,
  seat,
  name,
  label,
  local,
  active,
  connected,
  legal,
  floats,
  onInfo,
  onEvolve,
  onBoost,
}: {
  match: PublicMatchView;
  seat: number;
  name: string;
  label: string;
  local: boolean;
  active: boolean;
  connected: boolean;
  legal: LegalSummary | null;
  floats: Float[];
  onInfo: (id: string) => void;
  onEvolve?: (slot: number) => void;
  onBoost?: (slot: number) => void;
}) {
  const p = match.players[seat]!;
  return (
    <section className={`panel${local ? ' local' : ''}${active ? ' active' : ''}${p.eliminated ? ' out' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[seat] }} aria-label={`${label}: ${name}`}>
      <header className="panel-head">
        <span className="who">
          <span className="seat-dot" />
          <b>{label}</b> <span className="pname">{name}</span>
          {!connected ? <span className="tag warn">desconectado</span> : null}
          {p.eliminated ? <span className="tag bad">eliminado</span> : null}
        </span>
        <span className="fruits" title={`Frutas: ${p.fruits}/${DEFAULT_CONFIG.fruitCap}`}>
          <Gem cat="fruit" size={18} /> {p.fruits}
        </span>
      </header>
      <div className="hp-wrap">
        <HpBar p={p} big />
        <Floats floats={floats} seat={seat} />
      </div>
      <StatusChips match={match} seat={seat} />
      <div className="monsters">
        {p.monsters.map((m) => (
          <MonsterCard key={m.slot} m={m} fruits={p.fruits} legal={local ? legal : null} onInfo={onInfo} {...(onEvolve ? { onEvolve } : {})} {...(onBoost ? { onBoost } : {})} />
        ))}
      </div>
    </section>
  );
}

export function CompactPlayer({
  match,
  seat,
  name,
  ally,
  active,
  targeted,
  canTarget,
  connected,
  floats,
  onTarget,
  onInfo,
}: {
  match: PublicMatchView;
  seat: number;
  name: string;
  ally: boolean;
  active: boolean;
  targeted: boolean;
  canTarget: boolean;
  connected: boolean;
  floats: Float[];
  onTarget: (seat: number) => void;
  onInfo: (id: string) => void;
}) {
  const p = match.players[seat]!;
  return (
    <section className={`cpanel${active ? ' active' : ''}${targeted ? ' targeted' : ''}${p.eliminated ? ' out' : ''}${ally ? ' ally' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[seat] }} aria-label={`${ally ? 'Aliado' : 'Rival'}: ${name}`}>
      <header className="panel-head">
        <span className="who">
          <span className="seat-dot" />
          <span className="pname">{name}</span>
          {ally ? <span className="tag">aliado</span> : null}
          {!connected ? <span className="tag warn">off</span> : null}
          {targeted ? <span className="tag target">alvo</span> : null}
        </span>
        <span className="fruits">
          <Gem cat="fruit" size={14} /> {p.fruits}
        </span>
      </header>
      <div className="hp-wrap">
        <HpBar p={p} />
        <Floats floats={floats} seat={seat} />
      </div>
      <StatusChips match={match} seat={seat} />
      <div className="monsters compact">
        {p.monsters.map((m) => (
          <MonsterCard key={m.slot} m={m} compact onInfo={onInfo} />
        ))}
      </div>
      {!ally && !p.eliminated ? (
        <button className="mini target-btn" disabled={!canTarget || targeted} onClick={() => onTarget(seat)} title="Escolher alvo não consome ação">
          {targeted ? (
            'Alvo atual'
          ) : (
            <>
              Mirar<span className="hide-sm"> (não consome ação)</span>
            </>
          )}
        </button>
      ) : null}
    </section>
  );
}
