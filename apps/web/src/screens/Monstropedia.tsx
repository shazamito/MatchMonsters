import { useState } from 'react';
import { CATALOG } from '@mm/content';
import { ELEMENTS, ELEMENT_LABEL, ROLE_LABEL, type Element } from '@mm/engine';
import { navigate } from '../router.ts';
import { Gem } from '../ui/Gem.tsx';
import { MonsterArt } from '../ui/MonsterArt.tsx';
import { MusicToggleButton } from '../ui/MusicControl.tsx';
import { MonsterSheet } from '../ui/MonsterSheet.tsx';

const IDENTITY: Record<Element, string> = {
  fire: 'Pressão e dano contínuo: queimaduras, explosões no tabuleiro e cargas.',
  water: 'Sustentação e controle de recursos: cura, mitigação, escudos e congelamento.',
  earth: 'Resistência e economia: escudos, espinhos, frutas e marcadores no tabuleiro.',
  electric: 'Ritmo e explosão: múltiplos golpes, ações extras, coleta e amplificação.',
  psychic: 'Controle e manipulação: drenagem, maldição, bloqueios e conversão de gemas.',
};

export function Monstropedia() {
  const [sheet, setSheet] = useState<string | null>(null);
  const [el, setEl] = useState<Element>('fire');
  const list = CATALOG.baseFormIds.map((id) => CATALOG.forms[id]!).filter((f) => f.element === el);
  return (
    <main className="pedia">
      <header className="topbar">
        <button className="link" onClick={() => navigate('/')}>
          ← Início
        </button>
        <h1>Monstropédia</h1>
        <span className="topbar-tools">
          <span className="muted small hide-sm">30 espécies · 60 formas · todas desbloqueadas</span>
          <MusicToggleButton />
        </span>
      </header>
      <div className="chips">
        {ELEMENTS.map((e) => (
          <button key={e} className={el === e ? 'chip on' : 'chip'} onClick={() => setEl(e)}>
            <Gem cat={e} size={18} /> {ELEMENT_LABEL[e]}
          </button>
        ))}
      </div>
      <p className="identity">{IDENTITY[el]} Tendências, não classes rígidas.</p>
      <section className="pedia-grid">
        {list.map((f) => {
          const evo = f.evolvesTo ? CATALOG.forms[f.evolvesTo] : undefined;
          return (
            <article key={f.id} className="pedia-card">
              <div className="pedia-forms">
                <button onClick={() => setSheet(f.id)} aria-label={`Ficha de ${f.name}`}>
                  <MonsterArt form={f} />
                  <span>{f.name}</span>
                </button>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
                {evo ? (
                  <button onClick={() => setSheet(evo.id)} aria-label={`Ficha de ${evo.name}`}>
                    <MonsterArt form={evo} />
                    <span>{evo.name}</span>
                  </button>
                ) : null}
              </div>
              <p className="muted small">
                {f.roles.map((r) => ROLE_LABEL[r]).join(' / ')} · primária {f.primary.manaCost} mana
              </p>
              <p className="small">{f.flavor}</p>
            </article>
          );
        })}
      </section>
      {sheet ? <MonsterSheet formId={sheet} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}
