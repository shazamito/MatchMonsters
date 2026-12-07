import { GameMode } from '../core/rules/types';
import { ReplayRecord } from '../multiplayer/protocol';

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlockedAt?: number;
  progress: number;
  target: number;
  rewardTitle: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatarId: string;
  title: string;
  level: number;
  xp: number;
  wins: number;
  losses: number;
  winStreak: number;
  bestWinStreak: number;
  favoriteMonsters: string[];
  unlockedSkins: string[];
  selectedSkins: Record<string, string>;
  statsByMode: Record<GameMode, { played: number; wins: number }>;
  achievements: AchievementItem[];
}

export interface UserSettings {
  language: 'pt-BR' | 'en-US';
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  colorblindMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  animationSpeed: 1 | 1.5 | 2;
  vibrationEnabled: boolean;
}

const PROFILE_KEY = 'match_monsters_profile_v1';
const SETTINGS_KEY = 'match_monsters_settings_v1';
const REPLAYS_KEY = 'match_monsters_replays_v1';

export const DEFAULT_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'first_victory',
    title: 'Primeiro Triunfo',
    description: 'Vença sua primeira batalha em qualquer modo.',
    progress: 0,
    target: 1,
    rewardTitle: 'Invocador Iniciante',
  },
  {
    id: 'master_evolver',
    title: 'Mestre da Evolução',
    description: 'Evolua 10 monstros usando frutas durante as batalhas.',
    progress: 0,
    target: 10,
    rewardTitle: 'Domador Ancestral',
  },
  {
    id: 'combo_architect',
    title: 'Arquiteto de Cascatas',
    description: 'Conquiste 15 jogadas extras através de combinações de 4+ gemas.',
    progress: 0,
    target: 15,
    rewardTitle: 'Estrategista Elemental',
  },
  {
    id: 'boss_slayer',
    title: 'Caçador de Titãs',
    description: 'Derrote um Chefe Cooperativo com sua equipe.',
    progress: 0,
    target: 1,
    rewardTitle: 'Herói da Aliança',
  },
  {
    id: 'streak_5',
    title: 'Imparável',
    description: 'Alcance uma sequência de 3 vitórias consecutivas.',
    progress: 0,
    target: 3,
    rewardTitle: 'Lenda da Arena',
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'pt-BR',
  masterVolume: 80,
  sfxVolume: 85,
  musicVolume: 60,
  muted: false,
  colorblindMode: false,
  highContrast: false,
  reducedMotion: false,
  animationSpeed: 1,
  vibrationEnabled: true,
};

export function loadUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // fallback
  }

  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const initial: PlayerProfile = {
    id: `player_${Date.now()}_${randomSuffix}`,
    name: `Guardiao_${randomSuffix}`,
    avatarId: 'avatar_1',
    title: 'Invocador Elemental',
    level: 1,
    xp: 0,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestWinStreak: 0,
    favoriteMonsters: ['ignix', 'bubblin', 'sparkyx'],
    unlockedSkins: ['default', 'blue_flame'],
    selectedSkins: {},
    statsByMode: {
      classic_duel: { played: 0, wins: 0 },
      classic_draft: { played: 0, wins: 0 },
      free_for_all: { played: 0, wins: 0 },
      teams_2v2: { played: 0, wins: 0 },
      teams_3v3: { played: 0, wins: 0 },
      battle_royale: { played: 0, wins: 0 },
      coop_boss: { played: 0, wins: 0 },
      vs_ai: { played: 0, wins: 0 },
      training: { played: 0, wins: 0 },
      tournament: { played: 0, wins: 0 },
      custom: { played: 0, wins: 0 },
    },
    achievements: DEFAULT_ACHIEVEMENTS,
  };

  savePlayerProfile(initial);
  return initial;
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function recordMatchOutcomeOnProfile(
  profile: PlayerProfile,
  mode: GameMode,
  won: boolean,
  evolutionsCount: number,
  extraMovesCount: number
): PlayerProfile {
  const next: PlayerProfile = JSON.parse(JSON.stringify(profile));
  if (mode === 'training') return next;

  const modeStat = next.statsByMode[mode] || { played: 0, wins: 0 };
  modeStat.played += 1;
  if (won) {
    modeStat.wins += 1;
    next.wins += 1;
    next.winStreak += 1;
    next.bestWinStreak = Math.max(next.bestWinStreak, next.winStreak);
    next.xp += 120;
  } else {
    next.losses += 1;
    next.winStreak = 0;
    next.xp += 45;
  }
  next.statsByMode[mode] = modeStat;
  next.level = Math.floor(next.xp / 250) + 1;

  for (const ach of next.achievements) {
    if (ach.id === 'first_victory' && won) {
      ach.progress = Math.min(ach.target, ach.progress + 1);
    }
    if (ach.id === 'master_evolver') {
      ach.progress = Math.min(ach.target, ach.progress + evolutionsCount);
    }
    if (ach.id === 'combo_architect') {
      ach.progress = Math.min(ach.target, ach.progress + extraMovesCount);
    }
    if (ach.id === 'boss_slayer' && mode === 'coop_boss' && won) {
      ach.progress = Math.min(ach.target, ach.progress + 1);
    }
    if (ach.id === 'streak_5') {
      ach.progress = Math.min(ach.target, Math.max(ach.progress, next.winStreak));
    }
    if (ach.progress >= ach.target && !ach.unlockedAt) {
      ach.unlockedAt = Date.now();
      next.title = ach.rewardTitle;
    }
  }

  savePlayerProfile(next);
  return next;
}

export function loadSavedReplays(): ReplayRecord[] {
  try {
    const raw = localStorage.getItem(REPLAYS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveReplayRecord(record: ReplayRecord): ReplayRecord[] {
  try {
    const existing = loadSavedReplays().filter(
      (r) => r.matchId !== record.matchId
    );
    const updated = [record, ...existing].slice(0, 25);
    localStorage.setItem(REPLAYS_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}
