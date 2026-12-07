import { assetUrl } from '../../core/assets/assetUrl';
import { ElementType } from '../../core/rules/types';

export interface StageDefinition {
  id: string;
  name: string;
  description: string;
  ruleSummary: string;
  backgroundImage: string;
  ambientTone: 'neutral' | 'fire' | 'earth' | 'water' | 'electric' | 'psychic';
  primaryColor: string;
  modifier: {
    bonusManaElement?: ElementType;
    bonusManaAmount?: number;
    damageMultiplierByElement?: Partial<Record<ElementType, number>>;
    healingMultiplier?: number;
    evolutionCostDelta?: number;
    boostCostDelta?: number;
    extraMovesOn5Match?: number;
  };
}

export interface AnomalyDefinition {
  id: string;
  name: string;
  description: string;
  iconName: string;
  modifier: {
    manaPerGemBonus?: number;
    evolutionBerriesDelta?: number;
    comboDamageBonus?: number;
    allSkillsCostDelta?: number;
    startingBerriesBonus?: number;
    periodicShuffleEveryTurns?: number;
  };
}

export interface BossPhaseDef {
  phase: 1 | 2 | 3;
  hpThresholdPercent: number;
  title: string;
  attackDamage: number;
  boardHazardCount: number;
  specialDescription: string;
}

export interface BossDefinition {
  id: string;
  name: string;
  title: string;
  element: ElementType;
  maxHp: number;
  description: string;
  monsters: [string, string];
  phases: BossPhaseDef[];
}

export const STAGES_CATALOG: StageDefinition[] = [
  {
    id: 'classic_arena',
    name: 'Arena Clássica',
    description: 'Coliseu de cristal equilibrado onde apenas a estratégia dos invocadores define a vitória.',
    ruleSummary: 'Regras neutras competitivas sem modificadores elementais.',
    backgroundImage: assetUrl('/src/assets/images/title_key_art_1796607822040.jpg'),
    ambientTone: 'neutral',
    primaryColor: '#6366F1',
    modifier: {},
  },
  {
    id: 'volcanic_caverns',
    name: 'Cavernas Vulcânicas',
    description: 'Fendas de magma onde o calor amplifica o poder destrutivo das criaturas ígneas.',
    ruleSummary: 'Habilidades de Fogo causam +20% de dano e combinações de Fogo geram +1 de mana extra.',
    backgroundImage: assetUrl('/src/assets/images/arena_volcanic_bg_1796607818584.jpg'),
    ambientTone: 'fire',
    primaryColor: '#EF4444',
    modifier: {
      bonusManaElement: 'fire',
      bonusManaAmount: 1,
      damageMultiplierByElement: { fire: 1.2 },
    },
  },
  {
    id: 'ancient_forest',
    name: 'Floresta Ancestral',
    description: 'Bosque bioluminescente rico em frutas mágicas que aceleram o ciclo evolutivo.',
    ruleSummary: 'O custo de Evolução e Boost é reduzido em 1 fruta (mínimo 3 frutas).',
    backgroundImage: assetUrl('/src/assets/images/arena_forest_bg_1796607821668.jpg'),
    ambientTone: 'earth',
    primaryColor: '#10B981',
    modifier: {
      evolutionCostDelta: -1,
      boostCostDelta: -1,
    },
  },
  {
    id: 'sunken_ruins',
    name: 'Ruínas Submersas',
    description: 'Santuário abissal onde as correntes marinhas fortalecem curas e habilidades aquáticas.',
    ruleSummary: 'Todas as curas são aumentadas em +25% e combinações de Água concedem +1 de mana extra.',
    backgroundImage: assetUrl('/src/assets/images/arena_astral_bg_1796607822411.jpg'),
    ambientTone: 'water',
    primaryColor: '#0EA5E9',
    modifier: {
      bonusManaElement: 'water',
      bonusManaAmount: 1,
      healingMultiplier: 1.25,
    },
  },
  {
    id: 'storm_temple',
    name: 'Templo das Tempestades',
    description: 'Altar elevado entre nuvens carregadas que recompensa grandes combinações com alta voltagem.',
    ruleSummary: 'Habilidades Elétricas causam +15% de dano e combinações Elétricas geram +1 de mana extra.',
    backgroundImage: assetUrl('/src/assets/images/title_key_art_1796607822040.jpg'),
    ambientTone: 'electric',
    primaryColor: '#EAB308',
    modifier: {
      bonusManaElement: 'electric',
      bonusManaAmount: 1,
      damageMultiplierByElement: { electric: 1.15 },
    },
  },
  {
    id: 'astral_dimension',
    name: 'Dimensão Astral',
    description: 'Plano cósmico flutuante onde a gravidade e a energia psíquica fluem sem barreiras.',
    ruleSummary: 'Combinações Psíquicas geram +1 de mana extra e habilidades Psíquicas causam +20% de dano.',
    backgroundImage: assetUrl('/src/assets/images/arena_astral_bg_1796607822411.jpg'),
    ambientTone: 'psychic',
    primaryColor: '#A855F7',
    modifier: {
      bonusManaElement: 'psychic',
      bonusManaAmount: 1,
      damageMultiplierByElement: { psychic: 1.2 },
    },
  },
];

export const ANOMALIES_CATALOG: AnomalyDefinition[] = [
  {
    id: 'mana_surge',
    name: 'Surto de Mana',
    description: 'Cada combinação elemental concede +1 de mana adicional para o monstro correspondente.',
    iconName: 'Zap',
    modifier: {
      manaPerGemBonus: 1,
    },
  },
  {
    id: 'rapid_evolution',
    name: 'Mutação Acelerada',
    description: 'Todos os jogadores começam com 2 frutas e evoluir custa 1 fruta a menos.',
    iconName: 'Sparkles',
    modifier: {
      startingBerriesBonus: 2,
      evolutionBerriesDelta: -1,
    },
  },
  {
    id: 'combo_frenzy',
    name: 'Frenesi de Cascatas',
    description: 'Cascatas consecutivas aumentam o dano das habilidades em +15% por combo.',
    iconName: 'Flame',
    modifier: {
      comboDamageBonus: 0.15,
    },
  },
  {
    id: 'gravity_shift',
    name: 'Inversão Dimensional',
    description: 'A cada 4 turnos o tabuleiro sofre uma reordenação dimensional automática.',
    iconName: 'RefreshCw',
    modifier: {
      periodicShuffleEveryTurns: 4,
    },
  },
];

export const BOSSES_CATALOG: BossDefinition[] = [
  {
    id: 'boss_pyrothar',
    name: 'Pyrothar, o Soberano Magmático',
    title: 'Colosso das Profundezas Vulcânicas',
    element: 'fire',
    maxHp: 220,
    description: 'Um titã de obsidiana e lava que incendeia o tabuleiro e entra em erupção quando perde vitalidade.',
    monsters: ['infernox', 'volcanor'],
    phases: [
      {
        phase: 1,
        hpThresholdPercent: 100,
        title: 'Fase 1: Pressão Térmica',
        attackDamage: 12,
        boardHazardCount: 2,
        specialDescription: 'Lança brasas que causam 12 de dano e marcam 2 gemas.',
      },
      {
        phase: 2,
        hpThresholdPercent: 65,
        title: 'Fase 2: Fúria de Magma',
        attackDamage: 16,
        boardHazardCount: 4,
        specialDescription: 'Aumenta o ataque para 16 e aplica Queimadura em todos os jogadores.',
      },
      {
        phase: 3,
        hpThresholdPercent: 30,
        title: 'Fase 3: Cataclismo Solar',
        attackDamage: 22,
        boardHazardCount: 6,
        specialDescription: 'Explode regiões do tabuleiro e causa 22 de dano por investida.',
      },
    ],
  },
  {
    id: 'boss_leviathor',
    name: 'Leviathor, o Monarca Abissal',
    title: 'Senhor das Marés Profundas',
    element: 'water',
    maxHp: 240,
    description: 'Criatura ancestral das fossas oceânicas que congela o tabuleiro e drena a mana da equipe.',
    monsters: ['abysskraken', 'glacior'],
    phases: [
      {
        phase: 1,
        hpThresholdPercent: 100,
        title: 'Fase 1: Maré Gelada',
        attackDamage: 11,
        boardHazardCount: 3,
        specialDescription: 'Congela 3 gemas do tabuleiro e drena 1 de mana.',
      },
      {
        phase: 2,
        hpThresholdPercent: 60,
        title: 'Fase 2: Turbilhão Abissal',
        attackDamage: 15,
        boardHazardCount: 5,
        specialDescription: 'Ergue um escudo de 15 PV e congela 5 gemas.',
      },
      {
        phase: 3,
        hpThresholdPercent: 25,
        title: 'Fase 3: Zero Absoluto',
        attackDamage: 20,
        boardHazardCount: 7,
        specialDescription: 'Drena 3 de mana de todos os heróis e causa 20 de dano.',
      },
    ],
  },
  {
    id: 'boss_chronovoid',
    name: 'Chronovoid, o Arquiteto Astral',
    title: 'Entidade do Horizonte de Eventos',
    element: 'psychic',
    maxHp: 260,
    description: 'Ser interdimensional que manipula o tabuleiro, bloqueia peças e absorve a energia vital dos desafiantes.',
    monsters: ['astravoid', 'cosmoracle'],
    phases: [
      {
        phase: 1,
        hpThresholdPercent: 100,
        title: 'Fase 1: Distorção Espacial',
        attackDamage: 13,
        boardHazardCount: 3,
        specialDescription: 'Bloqueia 3 peças e troca posições no tabuleiro.',
      },
      {
        phase: 2,
        hpThresholdPercent: 60,
        title: 'Fase 2: Singularidade Mental',
        attackDamage: 17,
        boardHazardCount: 5,
        specialDescription: 'Rouba mana dos jogadores e aplica Maldição.',
      },
      {
        phase: 3,
        hpThresholdPercent: 25,
        title: 'Fase 3: Colapso Dimensional',
        attackDamage: 24,
        boardHazardCount: 7,
        specialDescription: 'Absorve vida de todos os jogadores e embaralha o tabuleiro.',
      },
    ],
  },
];

export function getStageById(id: string): StageDefinition {
  return STAGES_CATALOG.find((s) => s.id === id) || STAGES_CATALOG[0];
}

export function getAnomalyById(id: string): AnomalyDefinition | undefined {
  return ANOMALIES_CATALOG.find((a) => a.id === id);
}

export function getBossById(id: string): BossDefinition {
  return BOSSES_CATALOG.find((b) => b.id === id) || BOSSES_CATALOG[0];
}
