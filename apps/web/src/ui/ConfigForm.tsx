import { MODES } from '@mm/engine';
import type { RoomConfig } from '@mm/protocol';

export function ConfigForm({ value, onChange, disabled }: { value: RoomConfig; onChange: (c: RoomConfig) => void; disabled?: boolean }) {
  const set = <K extends keyof RoomConfig>(k: K, v: RoomConfig[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="config-grid">
      <label>
        Modo
        <select disabled={disabled} value={value.mode} onChange={(e) => set('mode', e.target.value as RoomConfig['mode'])}>
          {Object.values(MODES).map((m) => (
            <option key={m.mode} value={m.mode}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Regra de bônus
        <select disabled={disabled} value={value.bonusRule} onChange={(e) => set('bonusRule', e.target.value as RoomConfig['bonusRule'])}>
          <option value="normal">Normal (1 jogada extra por turno)</option>
          <option value="match_bonus">Match Bonus (4/5/6+)</option>
        </select>
      </label>
      <label>
        Cenário
        <select disabled={disabled} value={value.arena ?? 'scenario'} onChange={(e) => set('arena', e.target.value as NonNullable<RoomConfig['arena']>)}>
          <option value="scenario">Com efeitos (local, horário e clima mudam o jogo)</option>
          <option value="classic">Arena Clássica (só visual)</option>
        </select>
      </label>
      <label>
        Seleção
        <select disabled={disabled} value={value.pickMode} onChange={(e) => set('pickMode', e.target.value as RoomConfig['pickMode'])}>
          <option value="free">Escolha livre (secreta)</option>
          <option value="draft">Draft alternado</option>
        </select>
      </label>
      <label>
        Tempo por ação
        <select disabled={disabled} value={String(value.windowSeconds)} onChange={(e) => set('windowSeconds', e.target.value === 'null' ? null : (Number(e.target.value) as 10 | 15 | 25 | 40 | 60))}>
          {[10, 15, 25, 40, 60].map((s) => (
            <option key={s} value={s}>
              {s} s{s === 25 ? ' (padrão)' : ''}
            </option>
          ))}
          <option value="null">Sem limite (sala privada)</option>
        </select>
      </label>
      <label>
        Tempo esgotado
        <select disabled={disabled} value={value.timeoutPolicy} onChange={(e) => set('timeoutPolicy', e.target.value as RoomConfig['timeoutPolicy'])}>
          <option value="consume_one">Consome uma ação</option>
          <option value="end_turn">Encerra o turno</option>
        </select>
      </label>
      {value.mode === 'duel' ? (
        <label className="check">
          <input type="checkbox" disabled={disabled} checked={!!value.practice} onChange={(e) => set('practice', e.target.checked)} />
          Treino contra IA (o outro assento é da IA)
        </label>
      ) : null}
      {value.mode === 'duel' && value.practice ? (
        <label>
          Dificuldade da IA
          <select disabled={disabled} value={value.practiceLevel ?? 'normal'} onChange={(e) => set('practiceLevel', e.target.value as NonNullable<RoomConfig['practiceLevel']>)}>
            <option value="easy">Fácil</option>
            <option value="normal">Normal</option>
            <option value="hard">Difícil</option>
          </select>
        </label>
      ) : null}
      {value.mode !== 'duel' ? (
        <label className="check">
          <input type="checkbox" disabled={disabled} checked={value.allowDuplicates} onChange={(e) => set('allowDuplicates', e.target.checked)} />
          Permitir espécies repetidas entre rivais
        </label>
      ) : null}
    </div>
  );
}
