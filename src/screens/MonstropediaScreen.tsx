import React, { useMemo, useState } from 'react';
import {
  ALL_ELEMENTS,
  ElementType,
  MonsterDefinition,
  StrategicRole,
} from '../core/rules/types';
import {
  getAllMonsters,
  getMonsterById,
} from '../content/monsters/catalog';
import {
  ELEMENT_THEME,
  GemIconSvg,
  MonsterPortraitSvg,
} from '../components/MonsterArtwork';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Play,
  Search,
  Sparkles,
  Scale,
} from 'lucide-react';

interface MonstropediaScreenProps {
  favoriteIds: string[];
  colorblindMode: boolean;
  onToggleFavorite: (monsterId: string) => void;
  onQuickTestMonster: (monsterId: string) => void;
  onBack: () => void;
}

const ROLES: StrategicRole[] = [
  'Atacante',
  'Controle',
  'Suporte',
  'Tanque',
  'Manipulador',
  'Velocista',
];

export function MonstropediaScreen({
  favoriteIds,
  colorblindMode,
  onToggleFavorite,
  onQuickTestMonster,
  onBack,
}: MonstropediaScreenProps) {
  const [search, setSearch] = useState('');
  const [elementFilter, setElementFilter] = useState<ElementType | 'all'>('all');
  const [roleFilter, setRoleFilter] = useState<StrategicRole | 'all'>('all');
  const [stageFilter, setStageFilter] = useState<'all' | 'base' | 'evolved'>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedMonsterId, setSelectedMonsterId] = useState<string>('ignix');
  const [compareMonsterId, setCompareMonsterId] = useState<string | null>(null);
  const [activeSkinId, setActiveSkinId] = useState<string>('default');

  const allMonsters = getAllMonsters();

  const filteredMonsters = useMemo(() => {
    return allMonsters.filter((m) => {
      if (elementFilter !== 'all' && m.element !== elementFilter) return false;
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (stageFilter === 'base' && m.stage !== 1) return false;
      if (stageFilter === 'evolved' && m.stage < 2) return false;
      if (onlyFavorites && !favoriteIds.includes(m.id)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = m.name.toLowerCase().includes(q);
        const matchSkill = m.ability.name.toLowerCase().includes(q);
        const matchDesc = m.ability.description.toLowerCase().includes(q);
        if (!matchName && !matchSkill && !matchDesc) return false;
      }
      return true;
    });
  }, [
    allMonsters,
    elementFilter,
    roleFilter,
    stageFilter,
    onlyFavorites,
    favoriteIds,
    search,
  ]);

  const selectedMonster: MonsterDefinition =
    getMonsterById(selectedMonsterId) || allMonsters[0];
  const compareMonster: MonsterDefinition | undefined = compareMonsterId
    ? getMonsterById(compareMonsterId)
    : undefined;

  const evolvedCounterpart = selectedMonster.evolution
    ? getMonsterById(selectedMonster.evolution.monsterId)
    : selectedMonster.evolvesFrom
    ? getMonsterById(selectedMonster.evolvesFrom)
    : undefined;

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* Cabeçalho */}
      <header className="w-full max-w-7xl mx-auto px-4 py-4 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu Principal</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display text-white">
              Monstropédia Oficial
            </h1>
            <p className="text-xs text-slate-400">
              {allMonsters.length} formas desbloqueadas gratuitamente · Zero pay-to-win
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyFavorites((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              onlyFavorites
                ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Favoritos ({favoriteIds.length})</span>
          </button>
        </div>
      </header>

      {/* Barra de Pesquisa e Filtros */}
      <div className="w-full max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar monstro, habilidade ou efeito..."
            aria-label="Buscar monstro"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Filtro por Elemento */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setElementFilter('all')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              elementFilter === 'all'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Todos
          </button>
          {ALL_ELEMENTS.map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setElementFilter(el)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                elementFilter === el
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <GemIconSvg
                category={el}
                size={15}
                colorblindMode={colorblindMode}
              />
              <span className="hidden sm:inline">{ELEMENT_THEME[el].name}</span>
            </button>
          ))}
        </div>

        {/* Filtro por Estágio e Função */}
        <div className="flex items-center gap-2">
          <select
            aria-label="Filtrar por Função Estratégica"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as StrategicRole | 'all')
            }
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200"
          >
            <option value="all">Todas as Funções</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por Estágio Evolutivo"
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as 'all' | 'base' | 'evolved')
            }
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200"
          >
            <option value="all">Todas as Formas (60)</option>
            <option value="base">Formas Iniciais (30)</option>
            <option value="evolved">Formas Evoluídas (30)</option>
          </select>
        </div>
      </div>

      {/* Conteúdo Principal: Grade à esquerda + Painel de Detalhes/Comparação à direita */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lista de Monstros */}
        <section className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 content-start max-h-[680px] overflow-y-auto pr-1">
          {filteredMonsters.map((m) => {
            const isSelected = m.id === selectedMonster.id;
            const isFav = favoriteIds.includes(m.id);
            const theme = ELEMENT_THEME[m.element];

            return (
              <div
                key={m.id}
                onClick={() => {
                  setSelectedMonsterId(m.id);
                  setActiveSkinId('default');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setSelectedMonsterId(m.id);
                  }
                }}
                className={`p-3 rounded-2xl border transition-all flex flex-col items-center text-center cursor-pointer relative ${
                  isSelected
                    ? `${theme.borderColor} bg-slate-800/90 shadow-lg`
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="w-full flex items-center justify-between mb-1">
                  <GemIconSvg
                    category={m.element}
                    size={18}
                    colorblindMode={colorblindMode}
                  />
                  <button
                    type="button"
                    aria-label={`Favoritar ${m.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(m.id);
                    }}
                    className={`p-1 rounded-full cursor-pointer ${
                      isFav ? 'text-rose-400' : 'text-slate-600 hover:text-slate-400'
                    }`}
                  >
                    <Heart
                      className="w-3.5 h-3.5"
                      fill={isFav ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>

                <MonsterPortraitSvg monsterId={m.id} size={64} />

                <div className="mt-2 font-bold font-display text-sm text-white">
                  {m.name}
                </div>
                <div className="text-[11px] text-slate-400">
                  Estágio {m.stage} · {m.manaCost} Mana
                </div>
              </div>
            );
          })}
        </section>

        {/* Ficha Detalhada + Linha Evolutiva + Comparador */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-24 h-24 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center">
                  <MonsterPortraitSvg
                    monsterId={selectedMonster.id}
                    skinId={activeSkinId}
                    size={82}
                    className="animate-float"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold font-display text-white">
                      {selectedMonster.name}
                    </h2>
                    <GemIconSvg
                      category={selectedMonster.element}
                      size={20}
                      colorblindMode={colorblindMode}
                    />
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {selectedMonster.species} · {selectedMonster.role} · Versão{' '}
                    {selectedMonster.balanceVersion}
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {selectedMonster.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Habilidade Primária, Efeito Secundário e Custo de Mana */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Habilidade Primária: {selectedMonster.ability.name}</span>
                </span>
                <span className="font-mono tabular-nums text-sky-300">
                  Custo: {selectedMonster.manaCost} Mana (Automática)
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                <strong className="text-white">Efeito Principal:</strong>{' '}
                {selectedMonster.ability.primaryDescription ||
                  selectedMonster.ability.description}
              </p>
              {selectedMonster.ability.secondaryDescription && (
                <p className="text-xs text-sky-200 leading-relaxed pt-1 border-t border-slate-800">
                  <strong className="text-sky-300">Efeito Secundário:</strong>{' '}
                  {selectedMonster.ability.secondaryDescription}
                </p>
              )}
              <div className="pt-1 text-[11px] text-slate-400">
                Tags Estratégicas: {selectedMonster.tags.join(' · ')}
              </div>
            </div>

            {/* Habilidade Passiva Independente */}
            {selectedMonster.passive && (
              <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/40 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>Passiva: {selectedMonster.passive.name}</span>
                  <span className="text-[10px] font-mono uppercase text-emerald-400">
                    Independente de Mana
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {selectedMonster.passive.description}
                </p>
              </div>
            )}

            {/* Cadeia Evolutiva Clicável */}
            {evolvedCounterpart && (
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MonsterPortraitSvg
                      monsterId={evolvedCounterpart.id}
                      size={44}
                    />
                    <div>
                      <div className="text-[11px] text-slate-400">
                        {selectedMonster.stage === 1
                          ? 'Forma Evoluída (4 Frutas + 1 Jogada)'
                          : 'Evolui a partir de'}
                      </div>
                      <div className="text-sm font-bold text-pink-300">
                        {evolvedCounterpart.name}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMonsterId(evolvedCounterpart.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <span>Ver Forma</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {selectedMonster.evolution?.evolutionBonusSummary && (
                  <p className="text-xs text-slate-300 border-t border-slate-800 pt-1.5">
                    {selectedMonster.evolution.evolutionBonusSummary}
                  </p>
                )}
              </div>
            )}

            {/* Seleção de Skins Cosméticas */}
            {selectedMonster.skins.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-400">
                  Skins Cosméticas Disponíveis:
                </div>
                <div className="flex items-center gap-2">
                  {selectedMonster.skins.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => setActiveSkinId(sk.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                        activeSkinId === sk.id
                          ? 'bg-slate-800 border-amber-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: sk.primaryHue }}
                      />
                      <span>{sk.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Ações: Testar em Treinamento e Comparar */}
            <div className="pt-2 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onQuickTestMonster(selectedMonster.id)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Testar no Modo Treinamento</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCompareMonsterId((prev) =>
                    prev === selectedMonster.id ? null : selectedMonster.id
                  )
                }
                className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>
                  {compareMonsterId === selectedMonster.id
                    ? 'Limpar Comparação'
                    : 'Fixar para Comparar'}
                </span>
              </button>
            </div>
          </div>

          {/* Painel de Comparação entre dois monstros */}
          {compareMonster && compareMonster.id !== selectedMonster.id && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-amber-300">
                  Comparação Direta
                </h3>
                <button
                  type="button"
                  onClick={() => setCompareMonsterId(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-bold text-white">
                    {selectedMonster.name}
                  </div>
                  <div className="text-slate-400 mt-1">
                    Mana: {selectedMonster.manaCost} · {selectedMonster.role}
                  </div>
                  <div className="text-slate-300 mt-1">
                    {selectedMonster.ability.description}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-bold text-white">
                    {compareMonster.name}
                  </div>
                  <div className="text-slate-400 mt-1">
                    Mana: {compareMonster.manaCost} · {compareMonster.role}
                  </div>
                  <div className="text-slate-300 mt-1">
                    {compareMonster.ability.description}
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
