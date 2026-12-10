import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_ROOM_CONFIG, sanitizeName, type RoomConfig } from '@mm/protocol';
import { API_ERROR_TEXT, createRoom, ensureSession, roomInfo } from './net/api.ts';
import { RoomClient, useRoom } from './net/room.ts';
import { navigate, usePath } from './router.ts';
import { setPrefs, speedFactor, usePrefs } from './prefs.ts';
import { Lobby } from './screens/Lobby.tsx';
import { Selection } from './screens/Selection.tsx';
import { Battle } from './screens/Battle.tsx';
import { Monstropedia } from './screens/Monstropedia.tsx';
import { Rules } from './screens/Rules.tsx';
import { Gem, uiArt } from './ui/Gem.tsx';
import { ConfigForm } from './ui/ConfigForm.tsx';
import { syncSoundtrack } from './audio/soundtrack.ts';
import { MusicToggleButton } from './ui/MusicControl.tsx';
import { MenuBackdrop } from './ui/Backdrop.tsx';

const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

function Home() {
  const prefs = usePrefs();
  const [cfg, setCfg] = useState<RoomConfig>(DEFAULT_ROOM_CONFIG);
  const [code, setCode] = useState('');
  const [level, setLevel] = useState<NonNullable<RoomConfig['practiceLevel']>>('normal');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const create = async (practice = false) => {
    setBusy(true);
    setErr(null);
    try {
      await ensureSession();
      const r = await createRoom(practice ? { ...cfg, mode: 'duel', practice: true, practiceLevel: level } : cfg);
      navigate(`/sala/${r.code}`);
    } catch (e) {
      setErr(API_ERROR_TEXT[(e as Error).message] ?? 'Não foi possível criar a sala.');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    const c = code.trim().toUpperCase();
    if (!CODE_RE.test(c)) {
      setErr('Código inválido (6 caracteres).');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await ensureSession();
      await roomInfo(c);
      navigate(`/sala/${c}`);
    } catch (e) {
      setErr(API_ERROR_TEXT[(e as Error).message] ?? 'Sala não encontrada.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="home">
      <nav className="portal-bar" aria-label="Portal Tabletop Apps">
        <a className="portal-link" href="/">
          ← Tabletop Apps
        </a>
        <MusicToggleButton />
      </nav>
      <header className="hero">
        {uiArt('logo') ? (
          <h1 className="hero-logo">
            <img src={uiArt('logo')} alt="Match Monsters" />
          </h1>
        ) : (
          <h1 className="game-title">Match Monsters</h1>
        )}
        <div className="hero-gems" aria-hidden="true">
          {(['fire', 'water', 'earth', 'electric', 'psychic', 'fruit'] as const).map((c, i) => (
            <span key={c} className="hero-gem" style={{ ['--i' as string]: i }}>
              <Gem cat={c} size={44} />
            </span>
          ))}
        </div>
        <p className="tagline">Batalha de monstros com combinações de 3 · 2 a 6 pessoas online</p>
      </header>
      <section className="card name-card">
        <label className="name-field">
          Seu apelido
          <input value={prefs.name} maxLength={20} placeholder="Jogador" onChange={(e) => setPrefs({ name: e.target.value })} onBlur={(e) => setPrefs({ name: e.target.value ? sanitizeName(e.target.value) : '' })} />
        </label>
      </section>
      <div className="home-grid">
        <section className="card play-card play-practice">
          <h2>Treinar</h2>
          <p className="muted small">Duelo rápido contra a IA, com as mesmas regras.</p>
          <div className="seg" role="radiogroup" aria-label="Dificuldade da IA">
            {(
              [
                ['easy', 'Fácil'],
                ['normal', 'Normal'],
                ['hard', 'Difícil'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={level === v} className={level === v ? 'seg-btn on' : 'seg-btn'} onClick={() => setLevel(v)}>
                {label}
              </button>
            ))}
          </div>
          <button className="primary big" disabled={busy} onClick={() => create(true)} title="Duelo contra a IA do servidor, com as mesmas regras">
            Treinar contra IA
          </button>
        </section>
        <section className="card play-card play-create">
          <h2>Jogar com amigos</h2>
          <p className="muted small">Crie uma sala e mande o convite. Salas com convite são sempre entre pessoas reais.</p>
          <details className="room-options">
            <summary>Opções da sala</summary>
            <ConfigForm value={cfg} onChange={setCfg} />
          </details>
          <button className="primary big blue" disabled={busy} onClick={() => create()}>
            Criar e convidar
          </button>
        </section>
        <section className="card play-card play-join">
          <h2>Entrar com código</h2>
          <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7M2QX" maxLength={6} aria-label="Código da sala" onKeyDown={(e) => e.key === 'Enter' && join()} />
          <button className="primary big green" disabled={busy} onClick={join}>
            Entrar
          </button>
        </section>
      </div>
      {err ? (
        <p className="error" role="alert">
          {err}
        </p>
      ) : null}
      <nav className="home-links">
        <button className="tile-link" onClick={() => navigate('/monstropedia')}>
          <Gem cat="earth" size={28} /> Monstropédia
        </button>
        <button className="tile-link" onClick={() => navigate('/regras')}>
          <Gem cat="psychic" size={28} /> Regras e glossário
        </button>
      </nav>
    </main>
  );
}

function RoomScreen({ code }: { code: string }) {
  const client = useMemo(() => new RoomClient(code), [code]);
  const st = useRoom(client);
  const prefs = usePrefs();
  const [ready, setReady] = useState(false);
  const namedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    ensureSession()
      .then(() => {
        if (!alive) return;
        setReady(true);
        client.connect();
      })
      .catch(() => alive && setReady(true));
    return () => {
      alive = false;
      client.close();
    };
  }, [client]);

  useEffect(() => {
    if (st.status === 'open' && st.you && !namedRef.current && prefs.name.trim()) {
      namedRef.current = true;
      if (st.you.name !== sanitizeName(prefs.name)) client.send({ t: 'set_name', name: sanitizeName(prefs.name) });
    }
  }, [st.status, st.you, prefs.name, client]);

  const roomPhase = st.room?.phase;
  useEffect(() => {
    if (!roomPhase || roomPhase === 'lobby' || roomPhase === 'selection') {
      syncSoundtrack({
        enabled: prefs.sound,
        volume: prefs.musicVolume,
        track: roomPhase === 'lobby' || roomPhase === 'selection' ? 'prep' : 'title',
        intensity: 0,
      });
    }
  }, [roomPhase, prefs.sound, prefs.musicVolume]);

  if (st.fatal)
    return (
      <main className="center">
        <p className="error">{st.fatal}</p>
        <button onClick={() => navigate('/')}>Voltar ao início</button>
      </main>
    );
  if (!ready || !st.room || !st.you)
    return (
      <main className="center">
        <p>{st.status === 'reconnecting' ? 'Reconectando…' : 'Conectando à sala…'}</p>
      </main>
    );
  const phase = st.room.phase;
  return (
    <>
      {st.status !== 'open' ? <div className="conn-banner">Conexão instável — reconectando sem perder seu lugar…</div> : null}
      {phase === 'lobby' ? <Lobby client={client} st={st} /> : null}
      {phase === 'selection' ? <Selection client={client} st={st} /> : null}
      {phase === 'battle' || phase === 'finished' ? <Battle client={client} st={st} /> : null}
      <div className="toasts" aria-live="assertive">
        {st.toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}

export function App() {
  const path = usePath();
  const prefs = usePrefs();
  useEffect(() => {
    document.documentElement.style.setProperty('--speed', String(speedFactor(prefs)));
  }, [prefs]);
  const m = /^\/sala\/([A-Za-z0-9]{6})\/?$/.exec(path);
  const inRoom = Boolean(m);
  useEffect(() => {
    if (!inRoom) {
      syncSoundtrack({ enabled: prefs.sound, volume: prefs.musicVolume, track: 'title', intensity: 0 });
    }
  }, [inRoom, prefs.sound, prefs.musicVolume]);
  const isHome = !m && !path.startsWith('/monstropedia') && !path.startsWith('/regras');
  return (
    <>
      <MenuBackdrop home={isHome} />
      {m ? <RoomScreen key={m[1]!.toUpperCase()} code={m[1]!.toUpperCase()} /> : path.startsWith('/monstropedia') ? <Monstropedia /> : path.startsWith('/regras') ? <Rules /> : <Home />}
    </>
  );
}
