import React, { useState } from 'react';
import {
  AIDifficulty,
  EffectPrimitiveType,
  ElementType,
  GameMode,
  MonsterDefinition,
  StrategicRole,
} from '../core/rules/types';
import {
  getAllMonsters,
  getBaseMonsters,
  getMonsterById,
  registerOrUpdateMonster,
} from '../content/monsters/catalog';
import {
  COST_BENEFIT_CURVE_PARAMS,
  evaluateEvolutionPairMath,
  evaluateMonsterMathBalance,
  PRE_REBALANCE_BENCHMARK_SUMMARY,
} from '../core/balance/mathBalanceEngine';
import {
  runBalanceSimulation,
  SimulationReport,
} from '../ai/balanceSimulator';
import {
  ELEMENT_THEME,
  MonsterPortraitSvg,
} from '../components/MonsterArtwork';
import {
  ArrowLeft,
  BarChart3,
  Calculator,
  Download,
  Lock,
  Plus,
  Play,
  Save,
  Upload,
} from 'lucide-react';

interface AdminAndSimulatorScreenProps {
  initialTab?: 'simulator' | 'editor';
  onBack: () => void;
  onTestMonsterInTraining: (monsterId: string) => void;
}

export function AdminAndSimulatorScreen({
  initialTab = 'simulator',
  onBack,
  onTestMonsterInTraining,
}: AdminAndSimulatorScreenProps) {
  const [activeTab, setActiveTab] = useState<'simulator' | 'editor'>(initialTab);
  const [isUnlocked, setIsUnlocked] = useState(true);
  const [adminKey, setAdminKey] = useState('match-monsters-admin-2026');

  // Estado do Simulador de Balanceamento
  const [simMatches, setSimMatches] = useState(40);
  const [simDifficulty, setSimDifficulty] = useState<AIDifficulty>('normal');
  const [simMode, setSimMode] = useState<GameMode>('classic_duel');
  const [simSeed, setSimSeed] = useState(2026);
  const [pairedFairness, setPairedFairness] = useState(true);
  const [simReport, setSimReport] = useState<SimulationReport | null>(() =>
    runBalanceSimulation({
      matchCount: 20,
      mode: 'classic_duel',
      difficulty: 'normal',
      seed: 2026,
      pairedFairnessMode: true,
    })
  );

  // Estado do Editor de Monstros
  const [monstersList, setMonstersList] = useState<MonsterDefinition[]>(() =>
    getAllMonsters()
  );
  const [editingMonster, setEditingMonster] = useState<MonsterDefinition>(
    () => getAllMonsters()[0]
  );
  const [jsonText, setJsonText] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const handleRunSimulation = (overrideCount?: number) => {
    const countToRun = overrideCount ?? simMatches;
    if (overrideCount) setSimMatches(overrideCount);
    const report = runBalanceSimulation({
      matchCount: Math.min(1000, Math.max(4, countToRun)),
      mode: simMode,
      difficulty: simDifficulty,
      seed: simSeed,
      pairedFairnessMode: pairedFairness,
    });
    setSimReport(report);
  };

  const handleSaveMonster = async () => {
    registerOrUpdateMonster(editingMonster);
    setMonstersList(getAllMonsters());
    setStatusBanner(
      `Monstro "${editingMonster.name}" salvo no catálogo v${editingMonster.balanceVersion}!`
    );

    try {
      await fetch('/api/admin/monsters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminKey,
        },
        body: JSON.stringify(editingMonster),
      });
    } catch {
      // Local catalog already updated
    }
  };

  const handleCreateNewMonster = () => {
    const newId = `custom_${Date.now().toString().slice(-4)}`;
    const template: MonsterDefinition = {
      id: newId,
      name: 'Pyrofox',
      element: 'fire',
      species: 'Raposa Solar',
      stage: 1,
      role: 'Atacante',
      description: 'Novo monstro criado através do Editor Administrativo.',
      unlockedByDefault: true,
      manaCost: 6,
      maxCharges: 3,
      ability: {
        name: 'Explosão Solar',
        description: 'Causa 13 de dano direto e converte 3 gemas em Fogo.',
        trigger: 'mana_full',
        target: 'selected_enemy',
        effects: [
          { type: 'damage', amount: 13 },
          { type: 'convert_gems', toElement: 'fire', amount: 3 },
        ],
      },
      balanceVersion: '1.1.0',
      tags: ['Custom', 'Dano Direto'],
      skins: [
        {
          id: 'default',
          name: 'Padrão',
          primaryHue: '#EF4444',
          accentHue: '#F59E0B',
        },
      ],
      silhouetteType: 'beast',
    };
    setEditingMonster(template);
    setStatusBanner('Novo template de monstro carregado para edição.');
  };

  const handleExportJson = () => {
    setJsonText(JSON.stringify(editingMonster, null, 2));
    setStatusBanner('JSON exportado para a caixa de transferência abaixo.');
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as MonsterDefinition;
      if (!parsed.id || !parsed.name || !parsed.element || !parsed.ability) {
        setStatusBanner('Erro: JSON não contém campos obrigatórios (id, name, element, ability).');
        return;
      }
      registerOrUpdateMonster(parsed);
      setEditingMonster(parsed);
      setMonstersList(getAllMonsters());
      setStatusBanner(`Monstro "${parsed.name}" importado e validado com sucesso!`);
    } catch {
      setStatusBanner('Erro de sintaxe ao validar o JSON.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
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
            <h1 className="text-xl font-bold font-display text-white">
              Laboratório de Balanceamento (1.000 Partidas) & Editor Administrativo
            </h1>
            <p className="text-xs text-slate-400">
              Simulações determinísticas pareadas (espelhadas/invertidas) e gestão de conteúdo orientado a dados
            </p>
          </div>
        </div>

        {/* Seletor de Abas */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'simulator'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Simulador de Balanceamento</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'editor'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Editor de Conteúdo (CMS)</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5">
        {activeTab === 'simulator' ? (
          <div className="space-y-6">
            {/* Controles da Simulação */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Quantidade de Partidas (até 1.000)
                </label>
                <input
                  type="number"
                  min={4}
                  max={1000}
                  value={simMatches}
                  onChange={(e) => setSimMatches(Number(e.target.value))}
                  className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Dificuldade dos Bots
                </label>
                <select
                  value={simDifficulty}
                  onChange={(e) =>
                    setSimDifficulty(e.target.value as AIDifficulty)
                  }
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="easy">Fácil</option>
                  <option value="normal">Normal</option>
                  <option value="hard">Difícil (Sem Leitura PRNG)</option>
                  <option value="expert">Especialista (Sem Leitura PRNG)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Semente Determinística (PRNG)
                </label>
                <input
                  type="number"
                  value={simSeed}
                  onChange={(e) => setSimSeed(Number(e.target.value))}
                  className="w-32 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pairedFairness}
                  onChange={(e) => setPairedFairness(e.target.checked)}
                  className="rounded border-slate-700"
                />
                <span>Pareamento Simétrico (Inverter 1º/2º Jogador)</span>
              </label>

              <button
                type="button"
                onClick={() => handleRunSimulation()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs flex items-center gap-2 hover:brightness-110 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Executar Simulação</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunSimulation(1000)}
                className="px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                <span>Rodar Lote de 1.000 Partidas</span>
              </button>
            </div>

            {simReport && (
              <div className="space-y-6">
                {/* KPIs Resumo da Simulação + Percentis de Duração e Pressão Antistalling (§23, §24) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      Partidas Concluídas
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
                      {simReport.totalMatches}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        ({simReport.executionTimeMs}ms)
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      Rodadas (Média · Mediana P50)
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-sky-400 mt-1">
                      {simReport.avgCompletedRounds}R · P50:{simReport.p50CompletedRounds}R
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      Percentis P90 · P95 · P99
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-amber-300 mt-1">
                      {simReport.p90CompletedRounds}R · {simReport.p95CompletedRounds}R ·{' '}
                      {simReport.p99CompletedRounds}R
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      1º (80 PV) vs 2º (85 PV)
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                      {simReport.firstPlayerWinRate}% / {simReport.secondPlayerWinRate}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      Pressão Ofensiva Líquida / R
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-rose-400 mt-1">
                      +{simReport.avgNetOffensivePressurePerRound} PV/R
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">
                      Partidas &gt;20R · &le;2R
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-purple-300 mt-1">
                      {simReport.longMatchRatePct}% · {simReport.prematureMatchRatePct}%
                    </div>
                  </div>
                </div>

                {/* Benchmark Dedicado: Stalling Specialist vs. Stalling Specialist (§11, §23, §24) */}
                {simReport.stallingBenchmark.matchesRun > 0 && (
                  <div className="p-4 rounded-2xl bg-slate-900/95 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                        Benchmark Antistalling (Stalling Specialist vs. Stalling Specialist)
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Validação de convergência entre duas equipes defensivas máximas com decaimento de escudo (20%/turno), teto de escudo (24) e fadiga progressiva da arena.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                      <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sky-300 font-bold">
                        P50: {simReport.stallingBenchmark.p50CompletedRounds} Rodadas (Alvo 8–14)
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-amber-300 font-bold">
                        P90: {simReport.stallingBenchmark.p90CompletedRounds}R · P95: {simReport.stallingBenchmark.p95CompletedRounds}R
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-emerald-300 font-bold">
                        &gt;20 Rodadas: {simReport.stallingBenchmark.longMatchRatePct}% (&lt;5%)
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-rose-300 font-bold">
                        Pressão Líquida: +{simReport.stallingBenchmark.avgNetOffensivePressurePerRound} PV/R
                      </span>
                    </div>
                  </div>
                )}

                {/* Tabela de Desempenho por Criatura */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
                  <h2 className="text-sm font-bold text-white mb-3">
                    Relatório Estatístico por Monstro
                  </h2>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3">Monstro</th>
                        <th className="py-2 px-3">Elemento</th>
                        <th className="py-2 px-3">Escolhas</th>
                        <th className="py-2 px-3">Taxa de Vitória</th>
                        <th className="py-2 px-3">Dano Médio</th>
                        <th className="py-2 px-3">Cura Média</th>
                        <th className="py-2 px-3">Habilidades</th>
                        <th className="py-2 pl-3">Status de Balanceamento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                      {simReport.monsterMetrics.map((mm) => (
                        <tr key={mm.monsterId} className="hover:bg-slate-800/40">
                          <td className="py-2 pr-3 font-sans font-bold text-white">
                            {mm.name}
                          </td>
                          <td className="py-2 px-3 font-sans text-slate-300">
                            {ELEMENT_THEME[mm.element].name}
                          </td>
                          <td className="py-2 px-3">{mm.picks}</td>
                          <td className="py-2 px-3 font-bold text-emerald-400">
                            {mm.winRate}%
                          </td>
                          <td className="py-2 px-3 text-rose-300">
                            {mm.avgDamageContribution}
                          </td>
                          <td className="py-2 px-3 text-sky-300">
                            {mm.avgHealContribution}
                          </td>
                          <td className="py-2 px-3">{mm.abilitiesCastCount}</td>
                          <td className="py-2 pl-3 font-sans">
                            {mm.balanceFlag === 'overpowered' ? (
                              <span className="text-rose-400 font-semibold">
                                Alerta: Acima da Curva
                              </span>
                            ) : mm.balanceFlag === 'underpowered' ? (
                              <span className="text-amber-300 font-semibold">
                                Alerta: Abaixo da Curva
                              </span>
                            ) : mm.balanceFlag === 'low_sample' ? (
                              <span className="text-slate-500">
                                Amostra Pequena
                              </span>
                            ) : (
                              <span className="text-emerald-400">
                                Equilibrado
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tabela Comparativa Antes vs. Depois do Rebalanceamento Matemático Proporcional (60 Formas & 30 Pares Evolutivos) */}
                {(() => {
                  const allEvaluations = monstersList.map((m) =>
                    evaluateMonsterMathBalance(m)
                  );
                  const pairEvaluations = getBaseMonsters()
                    .map((base) => {
                      const evo = base.evolution
                        ? getMonsterById(base.evolution.monsterId)
                        : undefined;
                      return evo ? evaluateEvolutionPairMath(base, evo) : null;
                    })
                    .filter((p): p is NonNullable<typeof p> => p !== null);

                  const pairById = new Map<string, number>();
                  for (const p of pairEvaluations) {
                    pairById.set(p.baseMonsterId, p.evolutionaryIndex);
                    pairById.set(p.evolvedMonsterId, p.evolutionaryIndex);
                  }

                  return (
                    <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 overflow-x-auto">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                            <Calculator className="w-4 h-4 text-emerald-400" />
                            <span>
                              Auditoria Matemática Proporcional (Antes vs. Depois — 60 Formas)
                            </span>
                          </h2>
                          <p className="text-[11px] text-slate-400">
                            Curva Custo-Benefício: P(M) = K · M^{COST_BENEFIT_CURVE_PARAMS.exponentAlpha} + B_passiva (K₁={COST_BENEFIT_CURVE_PARAMS.stage1CoefficientK}, K₂={COST_BENEFIT_CURVE_PARAMS.stage2CoefficientK}, Tolerância ±{COST_BENEFIT_CURVE_PARAMS.maxAcceptableCurveDeviationPct}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                            Outliers: {allEvaluations.filter((e) => e.outlierFlag).length}/60
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold">
                            Risco Burst (&gt;28% PV): {allEvaluations.filter((e) => e.burstRiskFlag).length}/60
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-pink-500/20 border border-pink-500/40 text-pink-300 font-bold">
                            Pares IE [1.18–1.48]: {pairEvaluations.filter((p) => p.isProportional).length}/30
                          </span>
                        </div>
                      </div>

                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-2 pr-2">Monstro (Estágio)</th>
                            <th className="py-2 px-2">Custo (Antes → Depois)</th>
                            <th className="py-2 px-2">Poder UP (Antes → Depois)</th>
                            <th className="py-2 px-2">Orçamento Curva</th>
                            <th className="py-2 px-2">Desvio Curva</th>
                            <th className="py-2 px-2">Eficiência (UP/M)</th>
                            <th className="py-2 px-2">Dano % PV (Antes → Depois)</th>
                            <th className="py-2 pl-2">Índice Evolutivo (IE)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                          {allEvaluations.map((ev) => {
                            const pre = PRE_REBALANCE_BENCHMARK_SUMMARY[ev.monsterId];
                            const ie = pairById.get(ev.monsterId);
                            const relDmgPct = Number(
                              (ev.relativeDamageToMaxHp * 100).toFixed(1)
                            );
                            return (
                              <tr key={ev.monsterId} className="hover:bg-slate-800/40">
                                <td className="py-1.5 pr-2 font-sans font-bold text-white">
                                  {ev.name}{' '}
                                  <span className="text-[10px] text-slate-400">
                                    (E{ev.stage})
                                  </span>
                                </td>
                                <td className="py-1.5 px-2 text-slate-300">
                                  {pre ? `${pre.beforeCost}M → ` : ''}
                                  <strong className="text-sky-300">
                                    {ev.nominalManaCost}M
                                  </strong>
                                </td>
                                <td className="py-1.5 px-2">
                                  {pre ? (
                                    <span className="text-slate-400">
                                      {pre.beforeTotalPowerUP.toFixed(1)} →{' '}
                                    </span>
                                  ) : null}
                                  <strong className="text-emerald-300">
                                    {ev.estimatedTotalPower.toFixed(2)} UP
                                  </strong>
                                </td>
                                <td className="py-1.5 px-2 text-slate-300">
                                  {ev.allowedTotalPowerBudget.toFixed(2)} UP
                                </td>
                                <td className="py-1.5 px-2">
                                  <span
                                    className={
                                      ev.outlierFlag
                                        ? 'text-rose-400 font-bold'
                                        : 'text-emerald-400'
                                    }
                                  >
                                    {ev.curveDeviationPct > 0 ? '+' : ''}
                                    {ev.curveDeviationPct}%
                                  </span>
                                </td>
                                <td className="py-1.5 px-2 text-amber-300">
                                  {ev.efficiencyPerNominalMana.toFixed(2)} UP/M
                                </td>
                                <td className="py-1.5 px-2">
                                  {pre ? (
                                    <span className="text-rose-400/80">
                                      {pre.beforeMaxDamageRatioPct}% →{' '}
                                    </span>
                                  ) : null}
                                  <strong className="text-rose-200">
                                    {relDmgPct}% PV
                                  </strong>
                                </td>
                                <td className="py-1.5 pl-2 text-pink-300 font-bold">
                                  {ie ? `${ie}x` : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        ) : (
          /* ABA: EDITOR ADMINISTRATIVO DE CONTEÚDO */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Lista Lateral de Monstros para Selecionar ou Criar */}
            <aside className="lg:col-span-4 p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 max-h-[680px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase text-slate-400">
                  Catálogo ({monstersList.length} Formas)
                </h2>
                <button
                  type="button"
                  onClick={handleCreateNewMonster}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo Monstro</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {monstersList.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEditingMonster({ ...m })}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      editingMonster.id === m.id
                        ? 'bg-slate-800 border-amber-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <MonsterPortraitSvg monsterId={m.id} size={32} />
                      <div>
                        <div className="text-xs font-bold">{m.name}</div>
                        <div className="text-[10px] text-slate-400">
                          ID: {m.id} · {ELEMENT_THEME[m.element].name}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-sky-400">
                      {m.manaCost}M
                    </span>
                  </button>
                ))}
              </div>
            </aside>

            {/* Formulário de Edição Orientado a Dados + Import/Export JSON */}
            <section className="lg:col-span-8 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              {statusBanner && (
                <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-xs text-emerald-200">
                  {statusBanner}
                </div>
              )}

              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold font-display text-white">
                  Editando: {editingMonster.name} ({editingMonster.id})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTestMonsterInTraining(editingMonster.id)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Testar Antes de Publicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveMonster}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Publicar Alteração</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Nome</label>
                  <input
                    type="text"
                    value={editingMonster.name}
                    onChange={(e) =>
                      setEditingMonster({
                        ...editingMonster,
                        name: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Elemento</label>
                  <select
                    value={editingMonster.element}
                    onChange={(e) =>
                      setEditingMonster({
                        ...editingMonster,
                        element: e.target.value as ElementType,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="fire">Fogo</option>
                    <option value="water">Água</option>
                    <option value="earth">Terra</option>
                    <option value="electric">Elétrico</option>
                    <option value="psychic">Psíquico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Custo de Mana
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={15}
                    value={editingMonster.manaCost}
                    onChange={(e) =>
                      setEditingMonster({
                        ...editingMonster,
                        manaCost: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">
                    Nome da Habilidade
                  </label>
                  <input
                    type="text"
                    value={editingMonster.ability.name}
                    onChange={(e) =>
                      setEditingMonster({
                        ...editingMonster,
                        ability: {
                          ...editingMonster.ability,
                          name: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Valor Principal do 1º Efeito (Dano / Cura / Quantidade)
                  </label>
                  <input
                    type="number"
                    value={editingMonster.ability.effects[0]?.amount ?? 10}
                    onChange={(e) => {
                      const nextEffects = [...editingMonster.ability.effects];
                      if (nextEffects[0]) {
                        nextEffects[0] = {
                          ...nextEffects[0],
                          amount: Number(e.target.value),
                        };
                      }
                      setEditingMonster({
                        ...editingMonster,
                        ability: {
                          ...editingMonster.ability,
                          effects: nextEffects,
                        },
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Descrição da Habilidade
                </label>
                <input
                  type="text"
                  value={editingMonster.ability.description}
                  onChange={(e) =>
                    setEditingMonster({
                      ...editingMonster,
                      ability: {
                        ...editingMonster.ability,
                        description: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              {/* Exportar / Importar JSON Estruturado */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">
                    Importar / Exportar Definição JSON
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Exportar Atual</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleImportJson}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Validar & Importar JSON</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={7}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder="Cole aqui o JSON estruturado de um monstro para importar ou clique em Exportar Atual..."
                  className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-emerald-300"
                />
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
