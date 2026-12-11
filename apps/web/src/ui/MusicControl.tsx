import { TRACK_LABEL } from '../audio/tracks.ts';
import { unlockSoundtrack } from '../audio/soundtrack.ts';
import { setPrefs, usePrefs, type BattleTrackPref } from '../prefs.ts';

/** Botão compacto para ligar/desligar a trilha sonora (e controles opcionais de volume/tema). */
export function MusicToggleButton() {
  const prefs = usePrefs();
  const on = prefs.sound;
  return (
    <button
      type="button"
      className={`music-btn${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Silenciar trilha sonora' : 'Ativar trilha sonora'}
      title={on ? 'Música ligada (clique para silenciar)' : 'Ativar trilha sonora'}
      onClick={() => {
        if (!on) unlockSoundtrack();
        setPrefs({ sound: !on, soundChosen: true });
      }}
    >
      <span aria-hidden="true">{on ? '♪' : '♩'}</span>
      <span className="hide-sm">{on ? 'Música' : 'Mudo'}</span>
    </button>
  );
}

/** Liga/desliga os efeitos sonoros da batalha (independente da música). */
export function SfxToggleButton() {
  const prefs = usePrefs();
  const on = prefs.sfx;
  return (
    <button
      type="button"
      className={`music-btn${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
      title={on ? 'Efeitos ligados (clique para silenciar)' : 'Ativar efeitos sonoros'}
      onClick={() => setPrefs({ sfx: !on })}
    >
      <span aria-hidden="true">{on ? '🔊' : '🔈'}</span>
      <span className="hide-sm">{on ? 'Efeitos' : 'Sem efeitos'}</span>
    </button>
  );
}

/** Controles completos de música (volume e tema de batalha) para a home ou painel de opções. */
export function MusicOptions() {
  const prefs = usePrefs();
  return (
    <div className="music-controls">
      <label className="music-vol" title={`Volume da trilha: ${Math.round(prefs.musicVolume * 100)}%`}>
        <span className="small muted">Música</span>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          aria-label="Volume da trilha sonora"
          value={Math.round(prefs.musicVolume * 100)}
          onChange={(e) => setPrefs({ musicVolume: Number(e.target.value) / 100 })}
        />
      </label>
      <label className="music-vol" title={`Volume dos efeitos: ${Math.round(prefs.sfxVolume * 100)}%`}>
        <span className="small muted">Efeitos</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label="Volume dos efeitos sonoros"
          value={Math.round(prefs.sfxVolume * 100)}
          onChange={(e) => setPrefs({ sfxVolume: Number(e.target.value) / 100, sfx: Number(e.target.value) > 0 })}
        />
      </label>
      <select
        aria-label="Tema musical de batalha"
        value={prefs.musicTrack}
        onChange={(e) => setPrefs({ musicTrack: e.target.value as BattleTrackPref })}
      >
        {(Object.keys(TRACK_LABEL) as BattleTrackPref[]).map((id) => (
          <option key={id} value={id}>
            {TRACK_LABEL[id]}
          </option>
        ))}
      </select>
    </div>
  );
}
