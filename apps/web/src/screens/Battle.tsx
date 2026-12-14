import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATALOG } from '@mm/content';
import { BIOME_NAME, MODES, activeSceneRules, checkSwap, legalSummary, listValidMoves, type Coord, type MatchState } from '@mm/engine';
import { REJECT_TEXT } from '@mm/protocol';
import { displayedTurnSeat, type RoomClient, type RoomState } from '../net/room.ts';
import { setPrefs, speedFactor, usePrefs } from '../prefs.ts';
import { navigate } from '../router.ts';
import { Board } from '../ui/Board.tsx';
import { MonsterSheet } from '../ui/MonsterSheet.tsx';
import { CompactPlayer, PlayerPanel, SEAT_COLORS } from '../ui/PlayerPanel.tsx';
import { TurnBar } from '../ui/TurnBar.tsx';
import { Arena } from '../ui/Arena.tsx';
import { SceneBackdrop, pickScene, sceneOverride } from '../ui/Scene.tsx';
import { syncSoundtrack } from '../audio/soundtrack.ts';
import { biomeToBattleTrack } from '../audio/tracks.ts';
import { computeBattleMood, moodTier } from '../audio/mood.ts';
import { MusicOptions, MusicToggleButton, SfxToggleButton } from '../ui/MusicControl.tsx';
import { Result } from './Result.tsx';

const RULE_LABEL = { normal: 'Normal', match_bonus: 'Match Bonus' } as const;
/** Estável entre renders: o TileView é memo e não deve redesenhar as 64 gemas a cada tique do relógio. */
const seatColorOf = (s: number) => SEAT_COLORS[s] ?? '#fff';

export function Battle({ client, st }: { client: RoomClient; st: RoomState }) {
  const room = st.room!;
  const you = st.you!;
  const shown = st.shown ?? st.match;
  const match = st.match;
  const prefs = usePrefs();
  const [sheet, setSheet] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [detailed, setDetailed] = useState(false);
  const [hint, setHint] = useState<[Coord, Coord] | null>(null);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [sceneOpen, setSceneOpen] = useState(false);
  const serverNow = useCallback(() => client.serverNow(), [client]);
  // Relógio exibido: congelado enquanto a jogada anima (ver RoomState.clockFrozenAt).
  const frozenAt = st.clockFrozenAt;
  const clockNow = useCallback(() => frozenAt ?? client.serverNow(), [client, frozenAt]);
  // Fim de partida exibido: só depois que a jogada final terminou de animar (música, placar e tela de
  // resultado não podem chegar antes das cascatas).
  const ended = room.phase === 'finished' && !st.presenting;
  const [, force] = useState(0);

  const mySeat = you.seat;
  const timing = st.timing;
  // Turno exibido = o da apresentação (não o autoritativo mais recente), para o tabuleiro nunca
  // parecer liberado enquanto ainda anima a última jogada do adversário/IA.
  const isMyTurn = mySeat !== null && displayedTurnSeat(st) === mySeat;
  const windowOpen = !!timing && serverNow() >= timing.openedAt;

  // Re-render quando a janela abrir (para habilitar o tabuleiro no instante certo).
  useEffect(() => {
    if (!timing) return;
    const wait = timing.openedAt - serverNow();
    if (wait <= 0) return;
    const id = setTimeout(() => force((x) => x + 1), wait + 10);
    return () => clearTimeout(id);
  }, [timing, serverNow]);

  const interactive = isMyTurn && match?.turn.seat === mySeat && windowOpen && !st.presenting && !st.pending && room.phase === 'battle';
  const opponentTurn = !isMyTurn && mySeat !== null && room.phase === 'battle';

  // Botões de evoluir/reforçar seguem o estado exibido (no fim da animação, exibido = autoritativo).
  const legal = useMemo(() => (shown && mySeat !== null ? legalSummary(shown as unknown as MatchState, mySeat, CATALOG) : null), [shown, mySeat]);

  // Assistência opcional: sugere uma troca válida após inatividade no próprio turno.
  useEffect(() => {
    setHint(null);
    if (!interactive || !prefs.hints || !shown) return;
    const id = setTimeout(() => setHint(listValidMoves(shown.board, 1)[0] ?? null), 9000);
    return () => clearTimeout(id);
  }, [interactive, prefs.hints, shown]);

  // Cenário da partida (cosmético): sorteado pelo matchId, com peso pelos elementos em campo.
  const matchId = match?.matchId ?? '';
  const serverScene = match?.scene ?? null;
  const scene = useMemo(
    () => serverScene ?? sceneOverride(pickScene(matchId, (match?.players ?? []).flatMap((p) => p.monsters.map((m) => CATALOG.forms[m.formId]?.element ?? 'fruit'))), location.search),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fixo por partida (evoluir não troca o cenário)
    [matchId],
  );

  // Trilha sonora adaptativa: a faixa do cenário toca sem parar; vida, evoluções, rodada, vez, placar e
  // o relógio da sua ação mudam camadas, brilho e andamento continuamente (ver audio/mood.ts).
  const musicRef = useRef({ shown, timing, mySeat, clockNow });
  musicRef.current = { shown, timing, mySeat, clockNow };
  const battleTrack = biomeToBattleTrack(scene.biome, prefs.musicTrack);
  const finishedResult = ended ? (room.result ?? match?.result ?? null) : null;
  const won = mySeat !== null && Boolean(finishedResult?.winners.includes(mySeat));
  useEffect(() => {
    const base = { enabled: prefs.sound, volume: prefs.musicVolume };
    if (ended) {
      syncSoundtrack({ ...base, track: won ? 'victory' : 'defeat', intensity: 0 });
      return;
    }
    const tick = () => {
      const cur = musicRef.current;
      const mood = computeBattleMood(cur.shown, cur.mySeat, cur.timing, cur.clockNow());
      syncSoundtrack({ ...base, track: battleTrack, intensity: moodTier(mood), mood });
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => clearInterval(id);
  }, [ended, won, battleTrack, prefs.sound, prefs.musicVolume]);

  // Histórico memorizado: a lista (até 120 itens) não é reconciliada a cada passo da animação.
  const historyItems = useMemo(() => {
    const list = detailed ? st.history : st.history.filter((h) => h.major);
    return list
      .slice(-120)
      .reverse()
      .map((h) => (
        <li key={h.key} className={`h-${h.kind}`} style={h.seat !== null ? { ['--seat' as string]: SEAT_COLORS[h.seat] } : undefined}>
          {h.text}
          {detailed && h.detail ? <small>{h.detail}</small> : null}
        </li>
      ));
  }, [st.history, detailed]);

  // Callbacks estáveis: o tabuleiro e os monstros são memo e não re-renderizam a cada passo da animação.
  const swapCtx = useRef({ shown, client });
  swapCtx.current = { shown, client };
  const onSwap = useCallback((a: Coord, b: Coord) => {
    setHint(null);
    const { shown: cur, client: c } = swapCtx.current;
    if (!cur) return false;
    const why = checkSwap(cur.board, a, b);
    if (why !== 'OK') {
      c.toast(REJECT_TEXT[why] ?? 'Troca inválida.', 'warn');
      c.shakeBoard();
      return false;
    }
    c.intent({ kind: 'swap', a, b });
    return true;
  }, []);
  const onEvolve = useCallback((slot: number) => client.intent({ kind: 'evolve', slot }), [client]);
  const onBoost = useCallback((slot: number) => client.intent({ kind: 'boost', slot }), [client]);
  const animSpeed = st.animScale ?? speedFactor(prefs);

  if (!shown || !match) return <main className="center">Carregando partida…</main>;

  const info = MODES[match.config.mode];
  const sceneRulesNow = activeSceneRules(match);
  const names = (s: number) => room.seats[s]?.occupant?.name ?? `Assento ${s + 1}`;
  const connected = (s: number) => room.seats[s]?.occupant?.connected ?? false;
  const viewSeat = mySeat ?? 0;
  const myTeam = info.teams[viewSeat]!;
  const others = match.order.filter((s) => s !== viewSeat);
  const allies = others.filter((s) => info.teams[s] === myTeam);
  const rivals = others.filter((s) => info.teams[s] !== myTeam);
  const myTarget = match.players[viewSeat]?.targetSeat ?? null;
  // pressurePct = eficácia de curas/novos escudos (100 = sem redução).
  const pressure = 100 - ((shown as { pressurePct?: number }).pressurePct ?? 100);

  const onTarget = (seat: number) => client.intent({ kind: 'set_target', seat });

  const duel = match.config.mode === 'duel';

  const boardNode = (
    <div className={`board-wrap${opponentTurn ? ' waiting' : ''}`} style={{ ['--active' as string]: SEAT_COLORS[shown.turn.seat], ['--speed' as string]: animSpeed }}>
      <Board
        board={shown.board}
        interactive={interactive}
        waiting={opponentTurn}
        highlight={st.highlight}
        removing={st.removing}
        hint={hint}
        shake={st.shake}
        seatColor={seatColorOf}
        speed={animSpeed}
        onSwap={onSwap}
      />
      {opponentTurn && !st.presenting ? (
        <div className="turn-wait-pill" aria-hidden="true">
          <span className="wait-dot" />
          Turno de {names(shown.turn.seat)}
        </div>
      ) : null}
      <div className="banners" aria-live="polite">
        {st.banners.map((b) => (
          <div key={b.id} className={`banner ${b.tone}`}>
            {b.text}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <main className={`battle mode-${match.config.mode}${info.players >= 5 ? ' crowded' : ''}${duel ? ' staged' : ''} biome-${scene.biome}`}>
      <SceneBackdrop scene={scene} dim={!duel} animate={prefs.speed !== 'reduced'} />
      <header className="battle-head">
        <button className="link" onClick={() => navigate('/')} aria-label="Sair para o início (a partida continua)">
          ←
        </button>
        <span className="head-meta">
          {sceneRulesNow ? (
            <button className={`scene-chip${sceneOpen ? ' open' : ''}`} onClick={() => setSceneOpen((v) => !v)} aria-expanded={sceneOpen} title="Efeitos do cenário nesta partida">
              <span className="hide-sm">{scene.label}</span>
              <span className="show-sm">{BIOME_NAME[scene.biome]}</span> ✦
            </button>
          ) : (
            <span className="hide-sm">{scene.label} · </span>
          )}
          {RULE_LABEL[match.config.bonusRule]} · <span className="hide-sm">Rodada </span>
          <span className="show-sm">R</span>
          {match.turn.round}/{match.config.maxRounds}
          {pressure > 0 ? <b className="pressure"> · −{pressure}%</b> : null}
        </span>
        <span className="head-tools">
          <MusicToggleButton />
          <SfxToggleButton />
          <span className={`head-prefs${prefsOpen ? ' open' : ''}`}>
            <select aria-label="Velocidade das animações" value={prefs.speed} onChange={(e) => setPrefs({ speed: e.target.value as typeof prefs.speed })}>
              <option value="normal">Animação normal</option>
              <option value="fast">Rápida</option>
              <option value="reduced">Reduzida</option>
            </select>
            <label className="check small">
              <input type="checkbox" checked={prefs.hints} onChange={(e) => setPrefs({ hints: e.target.checked })} /> Dicas
            </label>
            <MusicOptions />
          </span>
          <button
            className="link prefs-toggle"
            onClick={() => setPrefsOpen((v) => !v)}
            aria-expanded={prefsOpen}
            aria-label="Opções de animação e dicas"
            title="Opções"
          >
            ⚙
          </button>
          <button className="link" onClick={() => setHistoryOpen((v) => !v)}>
            Histórico
          </button>
          {mySeat !== null && room.phase === 'battle' && !shown.players[mySeat]!.eliminated ? (
            <button className="link danger" onClick={() => setConfirmForfeit(true)}>
              Desistir
            </button>
          ) : null}
        </span>
      </header>
      {sceneOpen && sceneRulesNow ? (
        <div className="scene-pop" role="dialog" aria-label="Efeitos do cenário">
          <div className="scene-pop-head">
            <strong>{scene.label}</strong>
            <button className="link" onClick={() => setSceneOpen(false)} aria-label="Fechar">
              ✕
            </button>
          </div>
          <ul>
            {sceneRulesNow.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <small>Vale para os dois lados. Mana extra conta por combinação do tabuleiro, para cada monstro do elemento.</small>
        </div>
      ) : null}

      {duel ? (
        <Arena
          match={shown}
          viewSeat={viewSeat}
          rivalSeat={rivals[0]!}
          local={mySeat !== null}
          names={names}
          connected={connected}
          legal={legal}
          floats={st.floats}
          timing={ended ? null : timing}
          serverNow={clockNow}
          isMine={isMyTurn}
          presenting={st.presenting}
          pending={!!st.pending}
          finished={ended}
          onInfo={setSheet}
          {...(mySeat !== null ? { onEvolve, onBoost } : {})}
        >
          {boardNode}
        </Arena>
      ) : (
        <div className="battle-grid multi">
          <div className="side mine">
            <PlayerPanel
              match={shown}
              seat={viewSeat}
              name={names(viewSeat)}
              label={mySeat === null ? 'Assistindo' : 'VOCÊ'}
              local={mySeat !== null}
              active={shown.turn.seat === viewSeat}
              connected={connected(viewSeat)}
              legal={legal}
              floats={st.floats}
              onInfo={setSheet}
              {...(mySeat !== null ? { onEvolve, onBoost } : {})}
            />
            {allies.map((s) => (
              <CompactPlayer key={s} match={shown} seat={s} name={names(s)} ally active={shown.turn.seat === s} targeted={false} canTarget={false} connected={connected(s)} floats={st.floats} onTarget={onTarget} onInfo={setSheet} />
            ))}
          </div>

          <div className="side rivals">
            {rivals.map((s) => (
              <CompactPlayer
                  key={s}
                  match={shown}
                  seat={s}
                  name={names(s)}
                  ally={false}
                  active={shown.turn.seat === s}
                  targeted={myTarget === s}
                  canTarget={isMyTurn && room.phase === 'battle' && !st.pending}
                  connected={connected(s)}
                  floats={st.floats}
                  onTarget={onTarget}
                  onInfo={setSheet}
                />
            ))}
          </div>

          <div className="battle-center">
            <TurnBar
              timing={ended ? null : timing}
              serverNow={clockNow}
              isMine={isMyTurn}
              activeName={names(shown.turn.seat)}
              player={shown.players[shown.turn.seat]}
              presenting={st.presenting}
              pending={!!st.pending}
              normalRule={match.config.bonusRule === 'normal'}
              finished={ended}
            />

            {boardNode}
          </div>
        </div>
      )}
      <div className="history-host">
        <aside className={`history${historyOpen ? ' open' : ''}`} aria-label="Histórico da partida">
          <header>
            <b>Histórico</b>
            <label className="check small">
              <input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} /> Detalhado
            </label>
            <button className="link close-mobile" onClick={() => setHistoryOpen(false)} aria-label="Fechar histórico">
              ✕
            </button>
          </header>
          <ol>{historyItems}</ol>
        </aside>
      </div>

      {sheet ? <MonsterSheet formId={sheet} onClose={() => setSheet(null)} /> : null}
      {confirmForfeit ? (
        <div className="modal-backdrop" onClick={() => setConfirmForfeit(false)}>
          <div className="modal small" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p>Desistir desta partida? Você será eliminado e não poderá voltar.</p>
            <div className="row">
              <button onClick={() => setConfirmForfeit(false)}>Continuar jogando</button>
              <button
                className="danger"
                onClick={() => {
                  client.intent({ kind: 'forfeit' });
                  setConfirmForfeit(false);
                }}
              >
                Desistir
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {ended ? <Result client={client} st={st} /> : null}
    </main>
  );
}
