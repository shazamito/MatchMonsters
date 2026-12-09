import type { MatchConfig, Mode } from './types.ts';

export interface ModeInfo {
  mode: Mode;
  label: string;
  players: number;
  /** Time de cada assento (0-index). Em duelo/FFA cada assento é um time. */
  teams: number[];
}

/** Limite absoluto do produto: nenhum modo ultrapassa 6 participantes jogáveis [R] (ampliado de 4 para 6 pelo proprietário, 2026-12-09). */
export const MAX_PLAYERS = 6;

export const MODES: Record<Mode, ModeInfo> = {
  duel: { mode: 'duel', label: 'Duelo 1x1', players: 2, teams: [0, 1] },
  ffa3: { mode: 'ffa3', label: 'Todos contra todos (3)', players: 3, teams: [0, 1, 2] },
  ffa4: { mode: 'ffa4', label: 'Todos contra todos (4)', players: 4, teams: [0, 1, 2, 3] },
  // 2x2: assentos 0 e 2 no time 0; assentos 1 e 3 no time 1 (alternância de times).
  team2v2: { mode: 'team2v2', label: 'Equipes 2x2', players: 4, teams: [0, 1, 0, 1] },
  ffa5: { mode: 'ffa5', label: 'Todos contra todos (5)', players: 5, teams: [0, 1, 2, 3, 4] },
  ffa6: { mode: 'ffa6', label: 'Todos contra todos (6)', players: 6, teams: [0, 1, 2, 3, 4, 5] },
  // 3x3: assentos pares no time 0, ímpares no time 1 (mesma alternância do 2x2).
  team3v3: { mode: 'team3v3', label: 'Equipes 3x3', players: 6, teams: [0, 1, 0, 1, 0, 1] },
};

/** Modo com times de mais de um jogador (2x2, 3x3). */
export const isTeamMode = (mode: Mode): boolean => new Set(MODES[mode].teams).size < MODES[mode].players;

export const ALLOWED_WINDOW_SECONDS = [10, 15, 25, 40, 60] as const;

/** Valores iniciais. [R] requisito, [REF] referência a confirmar, [D] decisão própria, [H] hipótese calibrável. */
export const DEFAULT_CONFIG: MatchConfig = {
  mode: 'duel',
  bonusRule: 'normal',
  actionWindowMs: 25_000, // [R] 25 s por ação
  timeoutPolicy: 'consume_one', // [D]
  boardRows: 8, // [D]
  boardCols: 8, // [D]
  fruitWeight: 0.12, // [H] comparar 8–16,67% em simulação
  baseHp: 80, // [REF/H]
  duelSecondPlayerHpBonus: 5, // [REF/H] segundo jogador 85/85
  actionCapacity: 2, // [REF]
  fruitCap: 8, // [H/D]
  evolveCost: 4, // [R]
  boostCost: 4, // [R]
  boostMana: 4, // [R]
  maxManualActionsPerTurn: 30, // [H]
  maxPrimaryPerMonsterPerAction: 2, // [D] guarda econômica
  manaStorageFactor: 2, // [D] mana armazenável = 2x custo
  pressureStartRound: 13, // [D/H]
  pressureStepPct: 10, // [D/H]
  maxRounds: 24, // [D/H]
  matchBonusHeal: 5, // [REF]
  matchBonusDamage: 5, // [REF]
  arena: 'classic',
};

export interface ConfigProblem {
  field: string;
  message: string;
}

/** Validação de configuração (servidor e cliente usam a mesma). */
export function validateConfig(cfg: MatchConfig): ConfigProblem[] {
  const p: ConfigProblem[] = [];
  if (!(cfg.mode in MODES)) p.push({ field: 'mode', message: 'Modo inválido' });
  if (cfg.actionWindowMs !== null && !ALLOWED_WINDOW_SECONDS.includes((cfg.actionWindowMs / 1000) as 25)) {
    p.push({ field: 'actionWindowMs', message: 'Tempo por ação deve ser 10, 15, 25, 40 ou 60 s' });
  }
  if (cfg.boardRows < 6 || cfg.boardRows > 10 || cfg.boardCols < 6 || cfg.boardCols > 10) {
    p.push({ field: 'board', message: 'Tabuleiro entre 6x6 e 10x10' });
  }
  if (cfg.fruitWeight < 0.05 || cfg.fruitWeight > 0.25) p.push({ field: 'fruitWeight', message: 'Peso de frutas fora de 5–25%' });
  if (cfg.actionCapacity < 1 || cfg.actionCapacity > 4) p.push({ field: 'actionCapacity', message: 'Capacidade fora de 1–4' });
  if (cfg.maxManualActionsPerTurn < 5 || cfg.maxManualActionsPerTurn > 60) {
    p.push({ field: 'maxManualActionsPerTurn', message: 'Teto de ações fora de 5–60' });
  }
  if (cfg.maxRounds < 8 || cfg.maxRounds > 60) p.push({ field: 'maxRounds', message: 'Limite de rodadas fora de 8–60' });
  if (cfg.pressureStartRound < 1 || cfg.pressureStartRound > cfg.maxRounds) {
    p.push({ field: 'pressureStartRound', message: 'Início da pressão inválido' });
  }
  return p;
}

export const pressurePctForRound = (cfg: MatchConfig, round: number): number =>
  round < cfg.pressureStartRound ? 100 : Math.max(0, 100 - cfg.pressureStepPct * (round - cfg.pressureStartRound + 1));
