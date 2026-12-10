import { DEFAULT_CONFIG, STATUS_INFO, type StatusKind } from '@mm/engine';
import { navigate } from '../router.ts';
import { MusicToggleButton } from '../ui/MusicControl.tsx';
import { Gem } from '../ui/Gem.tsx';

/** Guia estático de regras e glossário (sem tutorial contra IA). Valores vêm da configuração do motor. */
export function Rules() {
  const c = DEFAULT_CONFIG;
  return (
    <main className="rules">
      <header className="topbar">
        <button className="link" onClick={() => navigate('/')}>
          ← Início
        </button>
        <h1>Regras e glossário</h1>
        <MusicToggleButton />
      </header>
      <section className="card prose">
        <h2>Objetivo</h2>
        <p>Reduza a vida do lado adversário a zero. Partidas são sempre entre pessoas reais: duelo 1x1, todos contra todos com 3 a 6 jogadores, ou equipes 2x2 e 3x3. Máximo de 6 jogadores.</p>
        <h2>Seu turno</h2>
        <p>
          Você começa o turno com {c.actionCapacity} jogadas. Cada troca de gemas vizinhas que forme 3 ou mais iguais consome uma jogada. Evoluir ({c.evolveCost} frutas) e Reforço ({c.boostCost} frutas, +{c.boostMana} mana) também consomem uma jogada. Escolher alvo e abrir fichas
          não consomem.
        </p>
        <p>
          <b>Cronômetro:</b> {Math.round((c.actionWindowMs ?? 25000) / 1000)} segundos para CADA jogada, contados pelo servidor. Uma jogada válida abre um novo prazo completo; jogadas inválidas, reconexão ou recarregar a página não reiniciam o prazo.
        </p>
        <h2>Gemas e recursos</h2>
        <ul className="gem-legend">
          <li>
            <Gem cat="fire" size={22} /> Fogo (hexágono) · <Gem cat="water" size={22} /> Água (gota) · <Gem cat="earth" size={22} /> Terra (quadrado facetado) · <Gem cat="electric" size={22} /> Elétrico (octógono) · <Gem cat="psychic" size={22} /> Psíquico (losango)
          </li>
          <li>
            <Gem cat="fruit" size={22} /> Frutas (cacho): até {c.fruitCap}, usadas para evoluir e reforçar.
          </li>
        </ul>
        <p>Combinações dão mana somente aos SEUS monstros do elemento combinado e frutas somente a você — inclusive em cascatas da sua jogada. Ao completar a mana, a habilidade primária (dano) dispara automaticamente.</p>
        <h2>Regras de bônus</h2>
        <p>
          Linha de 4 = +1 jogada; 5 = +1 jogada e +{c.matchBonusHeal} PV; 6+ = +1 jogada, +{c.matchBonusHeal} PV e {c.matchBonusDamage} de dano ao alvo. <b>Normal:</b> a jogada extra vem no máximo uma vez por turno, mas a cura do 5 e o dano do 6+ valem
          sempre. <b>Match Bonus:</b> toda combinação de 4+ devolve uma jogada. Combinações criadas por habilidades não dão bônus.
        </p>
        <h2>Cenários</h2>
        <p>
          Com a opção “Cenário: com efeitos” (padrão), o local, o horário e o clima da partida mudam regras para os dois lados: elementos ganham (ou perdem) mana por combinação, e alguns locais reforçam curas, escudos, queimaduras ou a
          quantidade de frutas. Toque no nome do cenário no topo da batalha para ver os efeitos. A Arena Clássica deixa o cenário só visual.
        </p>
        <h2>Habilidades e recargas</h2>
        <p>
          Primária: somente dano, custa mana. Cada monstro tem uma segunda habilidade: <b>secundária</b> (dispara junto com a primária) ou <b>passiva</b> (dispara sozinha num gatilho próprio, como combinar 4 da sua cor, cascata ou levar dano). Ambas têm recarga própria que só começa DEPOIS que todos os efeitos daquela ativação terminam (ex.: regeneração por 2 turnos + recarga 3 = volta no 6º turno). Recargas contam apenas turnos próprios completos e não aceleram com mais
          jogadores.
        </p>
        <h2>Controle</h2>
        <p>Perda de jogada nunca remove as duas jogadas; no máximo uma por turno, e o alvo fica protegido no turno seguinte. Bloqueio de mana e silêncio não acumulam e têm proteção após terminar.</p>
        <h2>Fim garantido</h2>
        <p>
          A partir da rodada {c.pressureStartRound}, a arena reduz curas e novos escudos em {c.pressureStepPct}% por rodada. Na rodada {c.maxRounds}, vence quem tiver maior proporção de vida (média da equipe no 2x2).
        </p>
      </section>
      <section className="card prose">
        <h2>Glossário de status</h2>
        <dl>
          {(Object.keys(STATUS_INFO) as StatusKind[]).map((k) => (
            <div key={k}>
              <dt>{STATUS_INFO[k].label}</dt>
              <dd>{STATUS_INFO[k].text(10, 1).replace('10', 'X')}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
