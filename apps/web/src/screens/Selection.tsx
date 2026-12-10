import { useEffect, useMemo, useState } from 'react';
import { CATALOG } from '@mm/content';
import { ELEMENTS, ELEMENT_LABEL, MODES, ROLE_LABEL, checkDraftPick, validateTeam, type Element, type FormDef, type Role } from '@mm/engine';
import type { RoomClient, RoomState } from '../net/room.ts';
import { setPrefs, usePrefs } from '../prefs.ts';
import { Gem } from '../ui/Gem.tsx';
import { MonsterArt } from '../ui/MonsterArt.tsx';
import { MonsterSheet } from '../ui/MonsterSheet.tsx';
import { MusicToggleButton } from '../ui/MusicControl.tsx';
import { SEAT_COLORS } from '../ui/PlayerPanel.tsx';

function useCountdown(deadline: number, client: RoomClient): number {
  const [left, setLeft] = useState(deadline - client.serverNow());
  useEffect(() => {
    setLeft(deadline - client.serverNow());
    const id = setInterval(() => setLeft(deadline - client.serverNow()), 250);
    return () => clearInterval(id);
  }, [deadline, client]);
  return Math.max(0, Math.ceil(left / 1000));
}

export function Selection({ client, st }: { client: RoomClient; st: RoomState }) {
  const room = st.room!;
  const sel = room.selection!;
  const you = st.you!;
  const prefs = usePrefs();
  const [picks, setPicks] = useState<string[]>(() => (you.seat !== null ? (sel.seats[you.seat]?.formIds ?? []) : []));
  const [el, setEl] = useState<Element | 'all' | 'fav'>('all');
  const [role, setRole] = useState<Role | 'all'>('all');
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState<string | null>(null);
  const left = useCountdown(sel.deadlineAt, client);
  const draft = sel.pickMode === 'draft';
  const mySeat = you.seat;
  const myView = mySeat !== null ? sel.seats[mySeat] : undefined;
  const confirmed = !!myView?.confirmed;
  const myTurnDraft = draft && mySeat !== null && sel.draftOrder[sel.draftIndex] === mySeat;
  const opts = { mode: room.config.mode, pickMode: sel.pickMode, allowDuplicates: room.config.allowDuplicates };

  // Escolhas públicas do draft (para mostrar indisponíveis).
  const publicPicks = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const s of sel.seats) if (s.formIds) m.set(s.seat, s.formIds);
    return m;
  }, [sel.seats]);

  useEffect(() => {
    if (sel.yourConflicts.length) setPicks((p) => p.filter((id) => !sel.yourConflicts.includes(id)));
  }, [sel.yourConflicts]);

  const list = CATALOG.baseFormIds
    .map((id) => CATALOG.forms[id]!)
    .filter((f) => (el === 'all' ? true : el === 'fav' ? prefs.favorites.includes(f.id) : f.element === el))
    .filter((f) => role === 'all' || f.roles.includes(role))
    .filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));

  const unavailable = (f: FormDef): string | null => {
    if (sel.yourConflicts.includes(f.id)) return 'indisponível (escolhido por quem tinha prioridade)';
    if (draft && mySeat !== null) {
      const p = checkDraftPick(CATALOG, opts, mySeat, f.id, publicPicks);
      return p ? p.message : null;
    }
    return null;
  };

  const toggle = (f: FormDef) => {
    if (confirmed && !draft) return;
    if (draft) {
      if (!myTurnDraft) {
        client.toast('Aguarde sua vez no draft.', 'info');
        return;
      }
      const why = unavailable(f);
      if (why) {
        client.toast(why, 'warn');
        return;
      }
      client.send({ t: 'draft_pick', formId: f.id });
      return;
    }
    setPicks((p) => {
      if (p.includes(f.id)) return p.filter((x) => x !== f.id);
      const same = p.find((x) => CATALOG.forms[x]!.element === f.element);
      if (same) return [...p.filter((x) => x !== same), f.id];
      if (p.length >= 2) return [p[1]!, f.id];
      return [...p, f.id];
    });
  };

  const problems = picks.length === 2 ? validateTeam(CATALOG, mySeat, picks) : [];
  const canConfirm = picks.length === 2 && problems.length === 0;

  const random = () => {
    const pool = CATALOG.baseFormIds.filter((id) => !sel.yourConflicts.includes(id));
    // Sugestão local (o servidor valida); crypto evita Math.random no código do jogo.
    const pickIndex = () => crypto.getRandomValues(new Uint32Array(1))[0]! % pool.length;
    for (let i = 0; i < 50; i++) {
      const a = pool[pickIndex()]!;
      const b = pool[pickIndex()]!;
      if (validateTeam(CATALOG, mySeat, [a, b]).length === 0) {
        setPicks([a, b]);
        return;
      }
    }
  };

  const favToggle = (id: string) => setPrefs({ favorites: prefs.favorites.includes(id) ? prefs.favorites.filter((x) => x !== id) : [...prefs.favorites, id] });
  const seatName = (s: number) => room.seats[s]?.occupant?.name ?? `Assento ${s + 1}`;

  return (
    <main className="selection">
      <header className="topbar">
        <h1>Seleção de monstros</h1>
        <span className="topbar-tools">
          <MusicToggleButton />
          <span className={`countdown${left <= 10 ? ' urgent' : ''}`} aria-label={`${left} segundos para escolher`}>
            {left}s
          </span>
        </span>
      </header>
      <p className="muted center-text">
        {MODES[room.config.mode].label} · {draft ? 'Draft alternado (escolhas públicas)' : 'Escolha livre secreta: escolhas reveladas ao início'} · Dois monstros base de elementos diferentes.
        {room.config.mode === 'duel' ? ' A mesma espécie não pode estar nos dois lados.' : room.config.allowDuplicates ? ' Espécies podem repetir entre rivais (nunca entre aliados).' : ' Espécies únicas nesta sala.'}
      </p>

      <section className="sel-status">
        {sel.seats.map((s) => (
          <div key={s.seat} className={`sel-seat${s.confirmed ? ' ok' : ''}${draft && sel.draftOrder[sel.draftIndex] === s.seat ? ' turn' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[s.seat] }}>
            <span className="seat-dot" /> {seatName(s.seat)} {s.seat === mySeat ? '(você)' : ''}
            <span className="sel-picks">
              {(s.formIds ?? []).map((id) => (
                <span key={id} className="mini-pick" title={CATALOG.forms[id]?.name}>
                  <MonsterArt form={CATALOG.forms[id]!} size={28} />
                </span>
              ))}
              {!draft ? (s.confirmed ? ' confirmado' : ' escolhendo…') : null}
            </span>
          </div>
        ))}
      </section>

      {draft ? (
        <p className="draft-order">
          Ordem:{' '}
          {sel.draftOrder.map((s, i) => (
            <span key={i} className={`draft-step${i === sel.draftIndex ? ' now' : ''}${i < sel.draftIndex ? ' done' : ''}`} style={{ ['--seat' as string]: SEAT_COLORS[s] }}>
              {seatName(s)}
            </span>
          ))}
          {myTurnDraft ? <b className="your-turn"> — sua vez de escolher!</b> : null}
        </p>
      ) : null}

      {mySeat !== null && !draft ? (
        <section className="team-slots">
          {[0, 1].map((i) => {
            const id = picks[i];
            const f = id ? CATALOG.forms[id] : undefined;
            return (
              <div key={i} className={`slot${f ? ' filled' : ''}`}>
                {f ? (
                  <>
                    <MonsterArt form={f} size={56} />
                    <div>
                      <b>{f.name}</b>
                      <div className="muted small">
                        <Gem cat={f.element} size={14} /> {ELEMENT_LABEL[f.element]}
                      </div>
                    </div>
                    {!confirmed ? (
                      <button className="link" onClick={() => setPicks((p) => p.filter((x) => x !== id))} aria-label={`Remover ${f.name}`}>
                        ✕
                      </button>
                    ) : null}
                  </>
                ) : (
                  <span className="muted">Espaço {i + 1}</span>
                )}
              </div>
            );
          })}
          <div className="slot-actions">
            {!confirmed ? (
              <>
                <button onClick={random}>Aleatório válido</button>
                <button className="primary" disabled={!canConfirm} onClick={() => client.send({ t: 'pick', formIds: picks, confirm: true })}>
                  Confirmar equipe
                </button>
              </>
            ) : (
              <button onClick={() => client.send({ t: 'pick', formIds: picks, confirm: false })}>Alterar escolha</button>
            )}
          </div>
          {sel.yourConflicts.length ? (
            <p className="error" role="alert">
              {sel.yourConflicts.map((id) => CATALOG.forms[id]?.name).join(', ')} ficou com outro jogador (prioridade sorteada). Escolha outro monstro.
            </p>
          ) : null}
          {problems.length ? <p className="error">{problems[0]!.message}</p> : null}
        </section>
      ) : null}

      <section className="filters" aria-label="Filtros">
        <div className="chips">
          <button className={el === 'all' ? 'chip on' : 'chip'} onClick={() => setEl('all')}>
            Todos
          </button>
          {ELEMENTS.map((e) => (
            <button key={e} className={el === e ? 'chip on' : 'chip'} onClick={() => setEl(e)}>
              <Gem cat={e} size={16} /> {ELEMENT_LABEL[e]}
            </button>
          ))}
          <button className={el === 'fav' ? 'chip on' : 'chip'} onClick={() => setEl('fav')}>
            ★ Favoritos
          </button>
        </div>
        <div className="chips">
          <select value={role} onChange={(e) => setRole(e.target.value as Role | 'all')} aria-label="Filtrar por função">
            <option value="all">Todas as funções</option>
            {Object.entries(ROLE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome…" aria-label="Buscar monstro" />
        </div>
      </section>

      <section className="catalog">
        {list.map((f) => {
          const chosen = picks.includes(f.id);
          const why = unavailable(f);
          return (
            <div key={f.id} className={`mcard${chosen ? ' chosen' : ''}${why ? ' unavailable' : ''}`}>
              <button className="mcard-main" onClick={() => toggle(f)} aria-pressed={chosen} title={why ?? `Selecionar ${f.name}`}>
                <MonsterArt form={f} />
                <span className="mcard-name">
                  <Gem cat={f.element} size={14} /> {f.name}
                </span>
                <span className="mcard-meta">
                  {f.primary.manaCost} mana · {ROLE_LABEL[f.roles[0]!]}
                </span>
                <span className="mcard-evo">→ {CATALOG.forms[f.evolvesTo ?? '']?.name}</span>
              </button>
              <div className="mcard-tools">
                <button className="link" onClick={() => setSheet(f.id)} aria-label={`Detalhes de ${f.name}`}>
                  info
                </button>
                <button className="link" onClick={() => favToggle(f.id)} aria-label={prefs.favorites.includes(f.id) ? 'Remover dos favoritos' : 'Favoritar'}>
                  {prefs.favorites.includes(f.id) ? '★' : '☆'}
                </button>
              </div>
            </div>
          );
        })}
        {!list.length ? <p className="muted">Nenhum monstro com esses filtros.</p> : null}
      </section>
      {sheet ? <MonsterSheet formId={sheet} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}
