import { useState } from 'react';
import { analyzeForm, MODEL } from '@mm/balance';
import { CATALOG } from '@mm/content';
import { DEFAULT_CONFIG, ELEMENT_LABEL, ROLE_LABEL, describeDamage, describeEffect, describeTrigger, primaryDamageProfile, type FormDef } from '@mm/engine';
import { Gem } from './Gem.tsx';
import { MonsterArt } from './MonsterArt.tsx';

function FormBlock({ f, level }: { f: FormDef; level: 1 | 2 | 3 }) {
  const prof = primaryDamageProfile(f);
  const an = analyzeForm(f);
  const cap = f.primary.manaCost * DEFAULT_CONFIG.manaStorageFactor;
  return (
    <section className="sheet-form">
      <header className="sheet-head">
        <div className="sheet-art">
          <MonsterArt art={f.art} stage={f.stage} label={f.name} />
        </div>
        <div>
          <h3>
            {f.name} <small>{f.stage === 1 ? 'forma base' : 'evoluída'}</small>
          </h3>
          <p className="sheet-tags">
            <Gem cat={f.element} size={18} /> {ELEMENT_LABEL[f.element]} · {f.roles.map((r) => ROLE_LABEL[r]).join(' / ')}
          </p>
          <p className="muted">{f.flavor}</p>
        </div>
      </header>
      {level === 1 ? (
        <ul className="sheet-list">
          <li>
            <b>{f.primary.name}</b> ({f.primary.manaCost} mana): {f.primary.effects.map((e) => describeDamage(e, f.element)).join('; ')}.
          </li>
          {f.abilities.map((a) => (
            <li key={a.key}>
              <b>{a.name}</b> — {a.kind === 'passive' ? 'passiva' : 'secundária'}: {a.effects.map((e) => describeEffect(e, a.trigger.on === 'turn_start')).join('; ')}. Recarga {a.cooldown} turno(s) após o efeito.
            </li>
          ))}
        </ul>
      ) : null}
      {level === 2 ? (
        <div className="sheet-detail">
          <h4>Primária — {f.primary.name}</h4>
          <p>
            Custo {f.primary.manaCost} mana (armazena até {cap}); ativa automaticamente ao completar a mana. Somente dano: {f.primary.effects.map((e) => describeDamage(e, f.element)).join('; ')}.
          </p>
          {f.abilities.map((a) => (
            <div key={a.key}>
              <h4>
                {a.kind === 'passive' ? 'Passiva' : 'Secundária'} — {a.name}
              </h4>
              <p>
                <b>Gatilho:</b> {describeTrigger(a.trigger)}.
              </p>
              <p>
                <b>Efeito:</b> {a.effects.map((e) => describeEffect(e, a.trigger.on === 'turn_start')).join('; ')}.
              </p>
              <p>
                <b>Recarga pós-efeito:</b> {a.cooldown} turno(s) próprio(s) completo(s), contados somente depois que todos os efeitos persistentes desta ativação terminarem. Indisponível enquanto o efeito estiver ativo.
              </p>
            </div>
          ))}
          {f.evolvesTo ? (
            <p className="muted">
              Evolui para {CATALOG.forms[f.evolvesTo]?.name} por {DEFAULT_CONFIG.evolveCost} frutas (consome uma ação). Recargas em andamento são preservadas.
            </p>
          ) : (
            <p className="muted">
              Forma final. Reforço: {DEFAULT_CONFIG.boostCost} frutas → +{DEFAULT_CONFIG.boostMana} mana (consome uma ação).
            </p>
          )}
        </div>
      ) : null}
      {level === 3 ? (
        <div className="sheet-calc">
          <table>
            <tbody>
              <tr>
                <th>Dano garantido / esperado / potencial</th>
                <td>
                  {prof.guaranteed} / {an.primary.expected} / {prof.potential}
                </td>
              </tr>
              <tr>
                <th>Dano esperado por mana</th>
                <td>
                  {an.primary.expected} ÷ {f.primary.manaCost} = {an.primary.expectedPerMana}
                </td>
              </tr>
              {an.triggered.map((t) => (
                <tr key={t.key}>
                  <th>{t.name}</th>
                  <td>
                    valor estimado {t.valuePerActivation} PVe · duração D={t.duration} · recarga C={t.cooldown}
                    {t.uptime !== null ? ` · uptime D/(D+C) = ${Math.round(t.uptime * 100)}%` : ''} · ciclo mínimo ≈ {t.cycle} turnos
                  </td>
                </tr>
              ))}
              <tr>
                <th>Orçamento estimado</th>
                <td>{an.budgetPerTurn} PVe por turno próprio</td>
              </tr>
            </tbody>
          </table>
          <p className="muted small">
            Valores potenciais assumem duração integral, sem mitigação, até 3 cargas e 4 marcadores. PVe e ciclos são modelos [H] (mana média {MODEL.manaPerTurn}/turno, 1 fruta ≈ {MODEL.fruit} PVe) — não prometem resultado; números observados vêm do simulador.
          </p>
        </div>
      ) : null}
    </section>
  );
}

export function MonsterSheet({ formId, onClose }: { formId: string; onClose: () => void }) {
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const f = CATALOG.forms[formId];
  if (!f) return null;
  const other = f.evolvesTo ? CATALOG.forms[f.evolvesTo] : f.evolvesFrom ? CATALOG.forms[f.evolvesFrom] : undefined;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal sheet" role="dialog" aria-modal="true" aria-label={`Ficha de ${f.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="tabs" role="tablist">
          {(['Resumo', 'Detalhes', 'Cálculos'] as const).map((t, i) => (
            <button key={t} role="tab" aria-selected={level === i + 1} className={level === i + 1 ? 'on' : ''} onClick={() => setLevel((i + 1) as 1 | 2 | 3)}>
              {t}
            </button>
          ))}
          <button className="close" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        <FormBlock f={f} level={level} />
        {other ? (
          <details className="sheet-compare">
            <summary>Comparar com {other.name}</summary>
            <FormBlock f={other} level={level} />
          </details>
        ) : null}
      </div>
    </div>
  );
}
