import { MonsterDefinition } from '../../core/rules/types';

export const INITIAL_MONSTER_CATALOG: MonsterDefinition[] = [
  // ============================================================================
  // FOGO (6 espécies base + 6 evoluções = 12 formas)
  // ============================================================================
  {
    id: 'ignix',
    name: 'Ignix',
    element: 'fire',
    species: 'Salamandra Brasas',
    stage: 1,
    role: 'Atacante',
    description:
      'Pequena salamandra ígnea cuja cauda incandescente queima o inimigo continuamente.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Chama Ardente',
      description:
        'Primária: Causa 10 de dano direto ao alvo. Secundário: Aplica Queimadura (3 de dano por turno durante 2 turnos, máx. 3 acúmulos).',
      primaryDescription: 'Causa 10 de dano direto ao adversário selecionado.',
      secondaryDescription:
        'Aplica Queimadura causando 3 de dano por turno durante 2 turnos (acumula até 3 vezes).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [
        { type: 'damage', amount: 10 },
        {
          type: 'apply_status',
          status: 'burn',
          duration: 2,
          value: 3,
          maxStacks: 3,
        },
      ],
    },
    passive: {
      name: 'Brasa Ressonante',
      description:
        'Sempre que ocorrer uma cascata de combos, acumula +1 Carga térmica (máx. 3).',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'add_charge', amount: 1 }],
    },
    evolution: {
      monsterId: 'infernox',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano direto de 10 para 13, amplia Queimadura para 4 de dano por 2 turnos (4 acúmulos) e energiza 1 gema do tabuleiro.',
    },
    balanceVersion: '2.0.0',
    tags: ['Dano Direto', 'Queimadura', 'Agressivo'],
    skins: [
      {
        id: 'default',
        name: 'Chama Rubi',
        primaryHue: '#EF4444',
        accentHue: '#F59E0B',
      },
      {
        id: 'blue_flame',
        name: 'Chama Azul',
        primaryHue: '#3B82F6',
        accentHue: '#60A5FA',
      },
    ],
    silhouetteType: 'drake',
  },
  {
    id: 'infernox',
    name: 'Infernox',
    element: 'fire',
    species: 'Salamandra Brasas',
    stage: 2,
    evolvesFrom: 'ignix',
    role: 'Atacante',
    description:
      'Dragão vulcânico soberano capaz de envolver o campo adversário em chamas perpétuas.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 4,
    ability: {
      name: 'Erupção Infernal',
      description:
        'Primária: Causa 11 de dano direto. Secundário: Aplica Queimadura severa (4/turno por 2 turnos) e Corta-Cura (-35% de cura por 2 turnos).',
      primaryDescription: 'Causa 11 de dano direto ao adversário selecionado.',
      secondaryDescription:
        'Aplica Queimadura (4 de dano/turno por 2 turnos) e Corta-Cura (-35% de cura recebida por 2 turnos).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [
        { type: 'damage', amount: 11 },
        {
          type: 'apply_status',
          status: 'burn',
          duration: 2,
          value: 4,
          maxStacks: 4,
        },
        {
          type: 'apply_status',
          status: 'anti_heal',
          duration: 2,
          value: 35,
          maxStacks: 1,
        },
      ],
    },
    passive: {
      name: 'Fornalha Soberana',
      description:
        'Em cascatas de combo, acumula +1 Carga térmica e recebe +1 Mana adicional.',
      trigger: 'on_combo_cascade',
      effects: [
        { type: 'add_charge', amount: 1 },
        { type: 'add_mana', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Dano Alto', 'Queimadura', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Chama Rubi',
        primaryHue: '#DC2626',
        accentHue: '#FBBF24',
      },
      {
        id: 'blue_flame',
        name: 'Chama Azul',
        primaryHue: '#2563EB',
        accentHue: '#93C5FD',
      },
    ],
    silhouetteType: 'drake',
  },
  {
    id: 'magmuru',
    name: 'Magmuru',
    element: 'fire',
    species: 'Tatu de Lava',
    stage: 1,
    role: 'Manipulador',
    description:
      'Criatura encouraçada em rocha derretida que explode blocos inteiros de gemas no tabuleiro.',
    unlockedByDefault: true,
    manaCost: 7,
    maxCharges: 3,
    ability: {
      name: 'Detonação Sísmica',
      description:
        'Primária: Causa 10 de dano ao alvo e estilhaça 3 de Escudo inimigo. Secundário: Explode uma região 3×3 do tabuleiro e concede +2 de Escudo.',
      primaryDescription: 'Causa 10 de dano direto e destrói até 3 de Escudo do alvo.',
      secondaryDescription:
        'Detona um bloco 3×3 no tabuleiro e gera +2 de Escudo de rocha.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'fire',
      effects: [
        { type: 'shatter_shield', amount: 3 },
        { type: 'damage', amount: 10 },
        { type: 'destroy_region', regionSize: 3 },
        { type: 'add_shield', target: 'self', amount: 2 },
      ],
    },
    passive: {
      name: 'Crosta de Magma',
      description:
        'Ao sofrer dano direto do inimigo, gera +2 de Escudo protetor.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 2 }],
    },
    evolution: {
      monsterId: 'volcanor',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Amplia a área de explosão de 3×3 para 4×4, eleva o dano para 14, aumenta o Escudo de ativação para +3 e o escudo passivo para +3.',
    },
    balanceVersion: '2.0.0',
    tags: ['Explosão', 'Tabuleiro', 'Cascata'],
    skins: [
      {
        id: 'default',
        name: 'Basalto',
        primaryHue: '#EA580C',
        accentHue: '#F97316',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'volcanor',
    name: 'Volcanor',
    element: 'fire',
    species: 'Tatu de Lava',
    stage: 2,
    evolvesFrom: 'magmuru',
    role: 'Manipulador',
    description:
      'Colosso de magma vivo cujo impacto estilhaça o centro da arena e blinda sua equipe.',
    unlockedByDefault: true,
    manaCost: 7,
    maxCharges: 3,
    ability: {
      name: 'Cataclismo de Magma',
      description:
        'Primária: Causa 12 de dano e estilhaça 4 de Escudo inimigo. Secundário: Explode uma região 4×4 do tabuleiro e gera +2 de Escudo.',
      primaryDescription: 'Causa 12 de dano direto e estilhaça até 4 de Escudo inimigo.',
      secondaryDescription:
        'Detona uma região 4×4 do tabuleiro e concede +2 de Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'fire',
      effects: [
        { type: 'shatter_shield', amount: 4 },
        { type: 'damage', amount: 12 },
        { type: 'destroy_region', regionSize: 4 },
        { type: 'add_shield', target: 'self', amount: 2 },
      ],
    },
    passive: {
      name: 'Couraça Vulcânica',
      description: 'Ao sofrer dano direto, gera +3 de Escudo protetor.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 3 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Explosão', 'Tabuleiro', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Basalto',
        primaryHue: '#C2410C',
        accentHue: '#FB923C',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'emberpaw',
    name: 'Emberpaw',
    element: 'fire',
    species: 'Felino Cinza',
    stage: 1,
    role: 'Velocista',
    description:
      'Filhote ágil com garras faiscantes que desfere múltiplos golpes rápidos em sequência.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 5,
    ability: {
      name: 'Garras Frenéticas',
      description:
        'Primária: Ataca 3 vezes causando 3 de dano por golpe (9 total). Secundário: Gera +1 Fruta se acertar todos os golpes.',
      primaryDescription:
        'Desfere 3 golpes rápidos de 3 de dano cada (9 de dano total).',
      secondaryDescription:
        'Saques ágeis colhem +1 Fruta para o seu inventário.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [
        { type: 'multi_hit_damage', amount: 3, hits: 3 },
        { type: 'add_berries', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Sinergia de Alcateia',
      description:
        'Sempre que você combina gemas da cor do seu monstro aliado, Emberpaw recebe +1 de Mana.',
      trigger: 'on_match',
      conditionElement: 'ally_element',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    evolution: {
      monsterId: 'pyroclaw',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta a rajada para 3 golpes de 4 de dano (12 total), gera +2 Frutas por ativação e concede +1 Mana e +1 Carga ao coletar Frutas.',
    },
    balanceVersion: '2.0.0',
    tags: ['Multi-Ataque', 'Baixo Custo', 'Pressão'],
    skins: [
      {
        id: 'default',
        name: 'Tigre Solar',
        primaryHue: '#F97316',
        accentHue: '#FDE047',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'pyroclaw',
    name: 'Pyroclaw',
    element: 'fire',
    species: 'Felino Cinza',
    stage: 2,
    evolvesFrom: 'emberpaw',
    role: 'Velocista',
    description:
      'Predador flamejante que rasga defesas com uma sequência implacável de investidas.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 5,
    ability: {
      name: 'Combo Incandescente',
      description:
        'Primária: Ataca 3 vezes causando 4 de dano por golpe (12 total). Secundário: Gera +2 Frutas imediatamente.',
      primaryDescription:
        'Desfere 3 golpes consecutivos de 4 de dano cada (12 de dano total).',
      secondaryDescription: 'Concede +2 Frutas para acelerar novos Boosts.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [
        { type: 'multi_hit_damage', amount: 4, hits: 3 },
        { type: 'add_berries', target: 'self', amount: 2 },
      ],
    },
    passive: {
      name: 'Ressonância de Alcateia',
      description:
        'Sempre que você combina gemas da cor do seu monstro aliado, Pyroclaw recebe +1 de Mana e +1 Carga.',
      trigger: 'on_match',
      conditionElement: 'ally_element',
      effects: [
        { type: 'add_mana', amount: 1 },
        { type: 'add_charge', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Multi-Ataque', 'Velocidade', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Tigre Solar',
        primaryHue: '#EA580C',
        accentHue: '#FEF08A',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'flarelisk',
    name: 'Flarelisk',
    element: 'fire',
    species: 'Basilisco Solar',
    stage: 1,
    role: 'Manipulador',
    description:
      'Réptil reluzente que irradia calor e transmuta gemas comuns em cristais de fogo.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Olhar Solar',
      description:
        'Primária: Causa 9 de dano. Secundário: Converte 4 gemas aleatórias do tabuleiro em gemas de Fogo.',
      primaryDescription: 'Causa 9 de dano solar ao adversário.',
      secondaryDescription:
        'Converte 4 peças não-ígneas do tabuleiro em gemas de Fogo, podendo criar cascatas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'fire',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'convert_gems', toElement: 'fire', amount: 4 },
      ],
    },
    passive: {
      name: 'Escamas Fotovoltaicas',
      description:
        'Ao final do seu turno, concede +1 Mana ao outro monstro da sua equipe.',
      trigger: 'turn_end',
      effects: [{ type: 'add_mana', target: 'other_monster', amount: 1 }],
    },
    evolution: {
      monsterId: 'solarlisk',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 11, aumenta a conversão de gemas de 4 para 5 peças de Fogo e aplica Queimadura (2 por 2 turnos).',
    },
    balanceVersion: '2.0.0',
    tags: ['Conversão', 'Sinergia Fogo', 'Cascata'],
    skins: [
      {
        id: 'default',
        name: 'Ouro Ardente',
        primaryHue: '#F59E0B',
        accentHue: '#EF4444',
      },
    ],
    silhouetteType: 'serpent',
  },
  {
    id: 'solarlisk',
    name: 'Solarlisk',
    element: 'fire',
    species: 'Basilisco Solar',
    stage: 2,
    evolvesFrom: 'flarelisk',
    role: 'Manipulador',
    description:
      'Serpente coroada pelo sol que inunda o tabuleiro com cristais ígneos.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Supernova Rubra',
      description:
        'Primária: Causa 11 de dano. Secundário: Converte 5 gemas em Fogo e aplica Queimadura (2 de dano por 2 turnos).',
      primaryDescription: 'Causa 11 de dano radiante ao adversário.',
      secondaryDescription:
        'Converte 5 gemas aleatórias em Fogo e aplica Queimadura (2/turno por 2 turnos).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'fire',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'convert_gems', toElement: 'fire', amount: 5 },
        {
          type: 'apply_status',
          status: 'burn',
          duration: 2,
          value: 2,
          maxStacks: 3,
        },
      ],
    },
    passive: {
      name: 'Coroa Fotovoltaica',
      description:
        'Ao final do seu turno, concede +1 Mana ao outro monstro da sua equipe.',
      trigger: 'turn_end',
      effects: [{ type: 'add_mana', target: 'other_monster', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Conversão', 'Sinergia Fogo', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Ouro Ardente',
        primaryHue: '#D97706',
        accentHue: '#DC2626',
      },
    ],
    silhouetteType: 'serpent',
  },
  {
    id: 'cindrake',
    name: 'Cindrake',
    element: 'fire',
    species: 'Draco Cinzas',
    stage: 1,
    role: 'Atacante',
    description:
      'Acumula cargas térmicas a cada ativação e turno para liberar explosões calibradas.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 4,
    ability: {
      name: 'Fôlego Crescente',
      description:
        'Primária: Causa 9 de dano base + 3 por Carga acumulada (com retornos decrescentes). Secundário: Consome as cargas liberando energia.',
      primaryDescription:
        'Causa 9 de dano base acrescido de +3 de dano para cada Carga térmica.',
      secondaryDescription:
        'Adiciona +1 Carga térmica antes do disparo (limite de 4 cargas).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [{ type: 'damage_per_charge', amount: 9, value: 3 }],
    },
    passive: {
      name: 'Acúmulo de Brasas',
      description:
        'No início do seu turno, acumula +1 Carga térmica automaticamente (máx. 4).',
      trigger: 'turn_start',
      effects: [{ type: 'add_charge', amount: 1 }],
    },
    evolution: {
      monsterId: 'ashdragon',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o limite para 5 Cargas, eleva o dano para 11 + 4 por Carga e drena 2 de mana do inimigo a cada disparo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Escalonamento', 'Cargas', 'Late Game'],
    skins: [
      {
        id: 'default',
        name: 'Cinza Vulcânica',
        primaryHue: '#B91C1C',
        accentHue: '#F97316',
      },
    ],
    silhouetteType: 'drake',
  },
  {
    id: 'ashdragon',
    name: 'Ashdragon',
    element: 'fire',
    species: 'Draco Cinzas',
    stage: 2,
    evolvesFrom: 'cindrake',
    role: 'Atacante',
    description:
      'Dragão ancestral cujas escamas guardam o calor de todas as chamas da batalha.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 5,
    ability: {
      name: 'Julgamento das Cinzas',
      description:
        'Primária: Causa 11 de dano base + 4 por Carga. Secundário: Gera +1 Carga (máx. 5) e remove 2 de mana do adversário.',
      primaryDescription:
        'Causa 11 de dano base + 4 de dano adicional por Carga acumulada.',
      secondaryDescription:
        'Acumula +1 Carga (máx. 5) e queima 2 de mana dos monstros inimigos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'fire',
      effects: [
        { type: 'damage_per_charge', amount: 11, value: 4 },
        { type: 'remove_mana', amount: 1 },
      ],
    },
    passive: {
      name: 'Núcleo de Cinzas',
      description:
        'No início do seu turno, acumula +1 Carga térmica automaticamente.',
      trigger: 'turn_start',
      effects: [{ type: 'add_charge', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Escalonamento', 'Cargas', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Cinza Vulcânica',
        primaryHue: '#991B1B',
        accentHue: '#FB923C',
      },
    ],
    silhouetteType: 'drake',
  },
  {
    id: 'blazebun',
    name: 'Blazebun',
    element: 'fire',
    species: 'Coelho Faísca',
    stage: 1,
    role: 'Suporte',
    description:
      'Coelho saltitante que compartilha energia térmica para carregar rapidamente o aliado.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Impulso Caloroso',
      description:
        'Primária: Causa 7 de dano ao inimigo. Secundário: Concede +3 de Mana para o outro monstro da sua equipe.',
      primaryDescription: 'Causa 7 de dano rápido ao adversário.',
      secondaryDescription:
        'Transfere +3 de Mana diretamente para o seu monstro parceiro.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'support',
      effects: [
        { type: 'damage', amount: 7 },
        { type: 'add_mana', target: 'other_monster', amount: 3 },
      ],
    },
    passive: {
      name: 'Passo Saltitante',
      description:
        'Ao evoluir qualquer monstro da equipe, concede +2 de Escudo imediato.',
      trigger: 'on_evolve',
      effects: [{ type: 'add_shield', target: 'self', amount: 2 }],
    },
    evolution: {
      monsterId: 'inferabbit',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 9, eleva a recarga do parceiro de +3 para +4 de Mana e gera +1 Fruta por ativação.',
    },
    balanceVersion: '2.0.0',
    tags: ['Bateria de Mana', 'Suporte', 'Combo'],
    skins: [
      {
        id: 'default',
        name: 'Pelo Carmesim',
        primaryHue: '#F43F5E',
        accentHue: '#FBBF24',
      },
    ],
    silhouetteType: 'rabbit',
  },
  {
    id: 'inferabbit',
    name: 'Inferabbit',
    element: 'fire',
    species: 'Coelho Faísca',
    stage: 2,
    evolvesFrom: 'blazebun',
    role: 'Suporte',
    description:
      'Lebre incandescente que alimenta instantaneamente o parceiro de equipe com energia pura.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Ignição Dupla',
      description:
        'Primária: Causa 9 de dano ao inimigo. Secundário: Concede +4 de Mana ao parceiro de equipe e +1 Fruta.',
      primaryDescription: 'Causa 9 de dano ígneo ao adversário.',
      secondaryDescription:
        'Concede +4 de Mana para o outro monstro da equipe e gera +1 Fruta.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'support',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'add_mana', target: 'other_monster', amount: 4 },
        { type: 'add_berries', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Salto Piroclástico',
      description:
        'Ao combinar gemas de Fogo, concede +1 de Escudo para a sua equipe.',
      trigger: 'on_match',
      conditionElement: 'fire',
      effects: [{ type: 'add_shield', target: 'self', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Bateria de Mana', 'Suporte', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Pelo Carmesim',
        primaryHue: '#E11D48',
        accentHue: '#FDE047',
      },
    ],
    silhouetteType: 'rabbit',
  },

  // ============================================================================
  // ÁGUA (6 espécies base + 6 evoluções = 12 formas)
  // ============================================================================
  {
    id: 'bubblin',
    name: 'Bubblin',
    element: 'water',
    species: 'Espírito das Fontes',
    stage: 1,
    role: 'Suporte',
    description:
      'Alterna entre a Postura da Fonte (cura + jato de espuma) e a Postura da Ressaca (onda ofensiva + conversão para o aliado).',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    specialMechanic: 'stance_toggle',
    ability: {
      name: 'Maré Alternante',
      description:
        'Postura Suporte: Cura 8 PV, causa 6 de dano e converte 3 gemas em Água. Postura Ofensiva: Causa 11 de dano, converte 3 gemas para o elemento aliado e gera 2 de Escudo. Alterna a postura após ativar.',
      primaryDescription:
        'Causa 6 de dano + cura 8 PV (Postura Suporte) OU causa 11 de dano direto (Postura Ofensiva).',
      secondaryDescription:
        'Converte 3 gemas no tabuleiro e alterna automaticamente entre Postura Suporte e Postura Ofensiva.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'heal_aura',
      soundCue: 'water',
      effects: [
        { type: 'heal', target: 'self', amount: 6, stanceOnly: 'support' },
        { type: 'damage', amount: 7, stanceOnly: 'support' },
        {
          type: 'convert_gems',
          toElement: 'water',
          amount: 3,
          stanceOnly: 'support',
        },
        { type: 'damage', amount: 11, stanceOnly: 'offensive' },
        {
          type: 'convert_to_ally_element',
          amount: 3,
          stanceOnly: 'offensive',
        },
        {
          type: 'add_shield',
          target: 'self',
          amount: 2,
          stanceOnly: 'offensive',
        },
        { type: 'toggle_stance' },
      ],
    },
    passive: {
      name: 'Orvalho Nutritivo',
      description: 'Sempre que você coleta Frutas, restaura +2 PV adicionais.',
      trigger: 'on_berry_collect',
      conditionElement: 'berry',
      effects: [{ type: 'heal', target: 'self', amount: 2 }],
    },
    evolution: {
      monsterId: 'aquarion',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva a Postura Suporte para 8 PV de cura + 9 de dano + Purificação, e a Postura Ofensiva para 14 de dano + 3 gemas para o aliado + 2 de Escudo.',
    },
    balanceVersion: '3.0.0',
    tags: ['Alternância de Postura', 'Cura e Pressão', 'Conversão Aliada'],
    skins: [
      {
        id: 'default',
        name: 'Água Marinha',
        primaryHue: '#0EA5E9',
        accentHue: '#38BDF8',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'aquarion',
    name: 'Aquarion',
    element: 'water',
    species: 'Espírito das Fontes',
    stage: 2,
    evolvesFrom: 'bubblin',
    role: 'Suporte',
    description:
      'Guardião oceânico que alterna entre águas sagradas purificadoras e maremotos ofensivos sincronizados com o aliado.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    specialMechanic: 'stance_toggle',
    ability: {
      name: 'Dilúvio Bipolar',
      description:
        'Postura Suporte: Cura 8 PV, causa 9 de dano, purifica status negativos e converte 3 gemas em Água. Postura Ofensiva: Causa 14 de dano, converte 3 gemas para o elemento aliado e gera 2 de Escudo. Alterna a postura.',
      primaryDescription:
        'Causa 9 de dano + cura 8 PV (Postura Suporte) OU causa 14 de dano de maremoto (Postura Ofensiva).',
      secondaryDescription:
        'Purifica status e gera Água (Suporte) ou converte 3 gemas para o elemento aliado e gera 2 de Escudo (Ofensiva). Alterna a postura.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'heal_aura',
      soundCue: 'water',
      effects: [
        { type: 'heal', target: 'self', amount: 8, stanceOnly: 'support' },
        { type: 'damage', amount: 9, stanceOnly: 'support' },
        { type: 'cleanse_status', target: 'self', stanceOnly: 'support' },
        {
          type: 'convert_gems',
          toElement: 'water',
          amount: 3,
          stanceOnly: 'support',
        },
        { type: 'damage', amount: 14, stanceOnly: 'offensive' },
        {
          type: 'convert_to_ally_element',
          amount: 3,
          stanceOnly: 'offensive',
        },
        {
          type: 'add_shield',
          target: 'self',
          amount: 2,
          stanceOnly: 'offensive',
        },
        { type: 'toggle_stance' },
      ],
    },
    passive: {
      name: 'Fonte Eterna',
      description: 'Sempre que você coleta Frutas, restaura +3 PV adicionais.',
      trigger: 'on_berry_collect',
      conditionElement: 'berry',
      effects: [{ type: 'heal', target: 'self', amount: 3 }],
    },
    balanceVersion: '3.0.0',
    tags: ['Alternância de Postura', 'Purificação', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Água Marinha',
        primaryHue: '#0284C7',
        accentHue: '#7DD3FC',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'krakenit',
    name: 'Krakenit',
    element: 'water',
    species: 'Polvo Abissal',
    stage: 1,
    role: 'Controle',
    description:
      'Pequeno cefalópode das profundezas que usa seus tentáculos para drenar a mana inimiga.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Tentáculo Drenante',
      description:
        'Primária: Causa 10 de dano. Secundário: Remove 3 de Mana de cada monstro do adversário.',
      primaryDescription: 'Causa 10 de dano abissal ao alvo.',
      secondaryDescription:
        'Drena até 3 unidades de Mana de todos os monstros do adversário selecionado.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 10 },
        { type: 'remove_mana', amount: 3 },
      ],
    },
    passive: {
      name: 'Sabotagem Abissal',
      description:
        'Sempre que você combina gemas da cor de um monstro inimigo para negá-las, Krakenit recebe +1 de Mana.',
      trigger: 'on_match',
      conditionElement: 'enemy_element',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    evolution: {
      monsterId: 'abysskraken',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 13, aumenta a drenagem para 4 de Mana dos monstros inimigos e congela 2 gemas do tabuleiro.',
    },
    balanceVersion: '2.0.0',
    tags: ['Drenagem de Mana', 'Controle', 'Disrupção'],
    skins: [
      {
        id: 'default',
        name: 'Abismo Azul',
        primaryHue: '#1D4ED8',
        accentHue: '#60A5FA',
      },
    ],
    silhouetteType: 'kraken',
  },
  {
    id: 'abysskraken',
    name: 'Abysskraken',
    element: 'water',
    species: 'Polvo Abissal',
    stage: 2,
    evolvesFrom: 'krakenit',
    role: 'Controle',
    description:
      'Terror das fossas oceânicas que esvazia as reservas místicas do oponente.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Vórtice das Profundezas',
      description:
        'Primária: Causa 13 de dano. Secundário: Drena 4 de Mana dos monstros adversários e congela 2 gemas.',
      primaryDescription: 'Causa 13 de dano esmagador ao adversário.',
      secondaryDescription:
        'Remove 4 de Mana de cada monstro inimigo e congela 2 gemas por 1 turno.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 13 },
        { type: 'remove_mana', amount: 4 },
        { type: 'freeze_gems', amount: 2, duration: 1 },
      ],
    },
    passive: {
      name: 'Usurpação das Fossas',
      description:
        'Sempre que você combina gemas da cor de um monstro inimigo, Abysskraken recebe +1 de Mana e +1 de Escudo.',
      trigger: 'on_match',
      conditionElement: 'enemy_element',
      effects: [
        { type: 'add_mana', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Drenagem de Mana', 'Controle', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Abismo Azul',
        primaryHue: '#1E40AF',
        accentHue: '#93C5FD',
      },
    ],
    silhouetteType: 'kraken',
  },
  {
    id: 'mistfin',
    name: 'Mistfin',
    element: 'water',
    species: 'Serpente de Bruma',
    stage: 1,
    role: 'Tanque',
    description:
      'Golpeia com uma correnteza fria enquanto envolve a equipe em uma névoa densa que amortece ataques.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Véu de Bruma Cortante',
      description:
        'Primária: Causa 5 de dano gélido e concede 5 de Escudo. Secundário: Aplica Redução de Dano de 20% por 2 turnos.',
      primaryDescription:
        'Causa 5 de dano gélido ao adversário e gera 5 pontos de Escudo.',
      secondaryDescription:
        'Ativa Redução de Dano reduzindo o dano sofrido em 20% por 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 6 },
        { type: 'add_shield', target: 'self', amount: 4 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'damage_reduction',
          duration: 2,
          value: 20,
          maxStacks: 1,
        },
      ],
    },
    passive: {
      name: 'Condensação',
      description: 'No início de cada turno seu, gera +1 de Escudo passivo.',
      trigger: 'turn_start',
      effects: [{ type: 'add_shield', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'oceanveil',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 8, aumenta o Escudo para 5, amplia a Redução de Dano para 25% por 2 turnos e gera +1 Escudo e +1 PV no início do turno.',
    },
    balanceVersion: '3.0.0',
    tags: ['Dano e Escudo', 'Redução de Dano', 'Defesa Ativa'],
    skins: [
      {
        id: 'default',
        name: 'Névoa Safira',
        primaryHue: '#38BDF8',
        accentHue: '#E0F2FE',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'oceanveil',
    name: 'Oceanveil',
    element: 'water',
    species: 'Serpente de Bruma',
    stage: 2,
    evolvesFrom: 'mistfin',
    role: 'Tanque',
    description:
      'Leviatã etéreo cujo jato abissal pressiona o inimigo enquanto seu manto líquido amortece investidas.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Santuário Pressurizado',
      description:
        'Primária: Causa 8 de dano e concede 5 de Escudo. Secundário: Aplica Redução de Dano de 25% por 2 turnos.',
      primaryDescription:
        'Causa 8 de dano abissal ao inimigo e gera 5 pontos de Escudo.',
      secondaryDescription:
        'Reduz todo dano recebido em 25% durante 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 8 },
        { type: 'add_shield', target: 'self', amount: 5 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'damage_reduction',
          duration: 2,
          value: 25,
          maxStacks: 1,
        },
      ],
    },
    passive: {
      name: 'Manto Oceânico',
      description: 'No início do seu turno, gera +1 de Escudo e +1 PV.',
      trigger: 'turn_start',
      effects: [
        { type: 'add_shield', target: 'self', amount: 1 },
        { type: 'heal', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '3.0.0',
    tags: ['Dano e Escudo', 'Redução de Dano', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Névoa Safira',
        primaryHue: '#0369A1',
        accentHue: '#BAE6FD',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'droplet',
    name: 'Droplet',
    element: 'water',
    species: 'Elemental de Onda',
    stage: 1,
    role: 'Manipulador',
    description:
      'Gota viva cheia de pressão que varre linhas inteiras do tabuleiro com um jato de água.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Vórtice Coletor 2×2',
      description:
        'Primária: Causa 10 de dano. Secundário: Coleta uma área 2×2 do tabuleiro (gerando mana e frutas) e adiciona +1 Fruta.',
      primaryDescription: 'Causa 10 de dano hidráulico ao inimigo.',
      secondaryDescription:
        'Extrai e coleta um bloco 2×2 do tabuleiro e colhe +1 Fruta.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 10 },
        { type: 'collect_region_2x2' },
        { type: 'add_berries', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Correnteza Fluida',
      description:
        'Em cascatas de combo, concede +1 de Mana para o outro monstro da equipe.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'add_mana', target: 'other_monster', amount: 1 }],
    },
    evolution: {
      monsterId: 'tsunamorph',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 14, passa a varrer 2 linhas inteiras do tabuleiro, colhe +1 Fruta e concede +1 Mana ao aliado e +1 Carga em cascatas.',
    },
    balanceVersion: '2.0.0',
    tags: ['Remoção de Linha', 'Tabuleiro', 'Coleta'],
    skins: [
      {
        id: 'default',
        name: 'Cristal Líquido',
        primaryHue: '#2563EB',
        accentHue: '#38BDF8',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'tsunamorph',
    name: 'Tsunamorph',
    element: 'water',
    species: 'Elemental de Onda',
    stage: 2,
    evolvesFrom: 'droplet',
    role: 'Manipulador',
    description:
      'Titã das marés que invoca um maremoto capaz de varrer duas linhas do campo de batalha.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Tsunami Coletor 3×2',
      description:
        'Primária: Causa 13 de dano. Secundário: Coleta uma região 3×2 inteira do tabuleiro e gera +1 Fruta.',
      primaryDescription: 'Causa 13 de dano de maremoto ao inimigo.',
      secondaryDescription:
        'Extrai e coleta uma região 3×2 do tabuleiro e gera +1 Fruta.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 13 },
        { type: 'collect_region_3x2' },
        { type: 'add_berries', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Maré Crescente',
      description:
        'Em cascatas de combo, concede +1 de Mana ao outro monstro da equipe e +1 Carga.',
      trigger: 'on_combo_cascade',
      effects: [
        { type: 'add_mana', target: 'other_monster', amount: 1 },
        { type: 'add_charge', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Remoção de Linha', 'Tabuleiro', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Cristal Líquido',
        primaryHue: '#1D4ED8',
        accentHue: '#7DD3FC',
      },
    ],
    silhouetteType: 'aquatic',
  },
  {
    id: 'shelloo',
    name: 'Shelloo',
    element: 'water',
    species: 'Quelônio Coral',
    stage: 1,
    role: 'Tanque',
    description:
      'Tartaruga blindada que se protege em seu casco e contra-ataca quem ousar golpeá-la.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Casco de Riposta',
      description:
        'Primária: Concede 7 de Escudo e causa 5 de dano. Secundário: Ativa Reflexão/Espinhos (2 de dano refletido por 2 turnos).',
      primaryDescription:
        'Concede 7 de Escudo à equipe e causa 5 de dano ao inimigo.',
      secondaryDescription:
        'Ativa Contra-Ataque que reflete 2 de dano sempre que você for atingido por 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'water',
      effects: [
        { type: 'add_shield', target: 'self', amount: 7 },
        { type: 'damage', amount: 5 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 2,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Carapaça Calcária',
      description: 'Ao sofrer dano, recebe +1 de Escudo de reforço.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'tidalguard',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o Escudo para 9, o dano para 6 e a Reflexão para 3 de dano por 2 turnos, além de gerar +2 de Escudo passivo ao sofrer dano.',
    },
    balanceVersion: '2.0.0',
    tags: ['Escudo', 'Contra-Ataque', 'Defesa'],
    skins: [
      {
        id: 'default',
        name: 'Coral Azul',
        primaryHue: '#0284C7',
        accentHue: '#2DD4BF',
      },
    ],
    silhouetteType: 'shell',
  },
  {
    id: 'tidalguard',
    name: 'Tidalguard',
    element: 'water',
    species: 'Quelônio Coral',
    stage: 2,
    evolvesFrom: 'shelloo',
    role: 'Tanque',
    description:
      'Fortaleza marinha ambulante cujos gêiseres pressurizados punem qualquer atacante.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Bastião Oceânico',
      description:
        'Primária: Concede 9 de Escudo e causa 6 de dano. Secundário: Ativa Reflexão (3 de dano refletido por 2 turnos).',
      primaryDescription: 'Concede 9 de Escudo e causa 6 de dano direto.',
      secondaryDescription:
        'Reflete 3 de dano por golpe recebido durante 2 turnos (acumula até 2 vezes).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'water',
      effects: [
        { type: 'add_shield', target: 'self', amount: 9 },
        { type: 'damage', amount: 6 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 3,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Fortaleza de Coral',
      description: 'Ao sofrer dano, recebe +2 de Escudo de reforço.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 2 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Escudo', 'Contra-Ataque', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Coral Azul',
        primaryHue: '#0369A1',
        accentHue: '#5EEAD4',
      },
    ],
    silhouetteType: 'shell',
  },
  {
    id: 'frostip',
    name: 'Frostip',
    element: 'water',
    species: 'Raposa Polar',
    stage: 1,
    role: 'Controle',
    description:
      'Criatura glacial que congela peças do tabuleiro, impedindo o adversário de movê-las.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Sopro Boreal',
      description:
        'Primária: Causa 11 de dano. Secundário: Congela 4 gemas no tabuleiro por 1 turno.',
      primaryDescription: 'Causa 11 de dano gélido ao adversário.',
      secondaryDescription:
        'Congela 4 peças do tabuleiro por 1 turno, impedindo que sejam trocadas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'freeze_gems', amount: 4, duration: 1 },
      ],
    },
    passive: {
      name: 'Brisa Ártica',
      description:
        'Ao final do seu turno, causa 1 de dano gélido adicional ao inimigo.',
      trigger: 'turn_end',
      effects: [{ type: 'damage', amount: 1 }],
    },
    evolution: {
      monsterId: 'glacior',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 14, congela 5 gemas por 2 turnos e adiciona +1 de Escudo passivo ao final do turno.',
    },
    balanceVersion: '2.0.0',
    tags: ['Congelamento', 'Bloqueio', 'Controle'],
    skins: [
      {
        id: 'default',
        name: 'Geada Ártica',
        primaryHue: '#38BDF8',
        accentHue: '#F0F9FF',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'glacior',
    name: 'Glacior',
    element: 'water',
    species: 'Raposa Polar',
    stage: 2,
    evolvesFrom: 'frostip',
    role: 'Controle',
    description:
      'Senhor do inverno eterno que paralisa grande parte do tabuleiro em gelo inquebrável.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Era Glacial',
      description:
        'Primária: Causa 14 de dano. Secundário: Congela 5 gemas no tabuleiro por 2 turnos.',
      primaryDescription: 'Causa 14 de dano glacial ao inimigo.',
      secondaryDescription:
        'Congela 5 gemas do tabuleiro por 2 turnos completos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'water',
      effects: [
        { type: 'damage', amount: 13 },
        { type: 'freeze_gems', amount: 4, duration: 2 },
      ],
    },
    passive: {
      name: 'Zero Absoluto',
      description:
        'Ao final do seu turno, causa 1 de dano gélido ao adversário.',
      trigger: 'turn_end',
      effects: [{ type: 'damage', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Congelamento', 'Bloqueio', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Geada Ártica',
        primaryHue: '#0284C7',
        accentHue: '#E0F2FE',
      },
    ],
    silhouetteType: 'beast',
  },

  // ============================================================================
  // TERRA (6 espécies base + 6 evoluções = 12 formas)
  // ============================================================================
  {
    id: 'mossling',
    name: 'Mossling',
    element: 'earth',
    species: 'Guardião do Bosque',
    stage: 1,
    role: 'Suporte',
    description:
      'Brotinho silvestre que chicoteia o inimigo com raízes espinhosas enquanto canaliza seiva regeneradora.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Cipó de Seiva Viva',
      description:
        'Primária: Causa 5 de dano de raízes e cura 5 PV imediatamente. Secundário: Aplica Regeneração (2 PV por turno durante 2 turnos).',
      primaryDescription:
        'Causa 5 de dano ao adversário e restaura 5 PV imediatos para sua equipe.',
      secondaryDescription:
        'Concede Regeneração de 2 PV no início de cada turno por 2 turnos (acumula até 2x).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'heal_aura',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 6 },
        { type: 'heal', target: 'self', amount: 4 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'regen',
          duration: 2,
          value: 2,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Raízes Fotossintéticas',
      description: 'No início do seu turno, restaura +1 PV passivamente.',
      trigger: 'turn_start',
      effects: [{ type: 'heal', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'elderroot',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 9, a cura imediata para 5 PV, a Regeneração para 2 PV/turno (máx. 2 acúmulos) e gera +1 Fruta.',
    },
    balanceVersion: '3.0.0',
    tags: ['Dano e Cura', 'Regeneração', 'Sustentação Ativa'],
    skins: [
      {
        id: 'default',
        name: 'Musgo Vivo',
        primaryHue: '#10B981',
        accentHue: '#84CC16',
      },
    ],
    silhouetteType: 'flora',
  },
  {
    id: 'elderroot',
    name: 'Elderroot',
    element: 'earth',
    species: 'Guardião do Bosque',
    stage: 2,
    evolvesFrom: 'mossling',
    role: 'Suporte',
    description:
      'Ent ancestral cujas raízes esmagam as defesas inimigas enquanto nutrem a vitalidade da equipe.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Julgamento da Floresta',
      description:
        'Primária: Causa 9 de dano e cura 5 PV imediatamente. Secundário: Aplica Regeneração (2 PV por 2 turnos) e gera +1 Fruta.',
      primaryDescription:
        'Causa 9 de dano telúrico ao inimigo e restaura 5 PV imediatos para sua equipe.',
      secondaryDescription:
        'Aplica Regeneração (2 PV/turno por 2 turnos, máx. 2 acúmulos) e gera +1 Fruta.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'heal_aura',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'heal', target: 'self', amount: 5 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'regen',
          duration: 2,
          value: 2,
          maxStacks: 2,
        },
        { type: 'add_berries', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Santuário Arbóreo',
      description: 'No início do seu turno, restaura +1 PV passivamente.',
      trigger: 'turn_start',
      effects: [{ type: 'heal', target: 'self', amount: 1 }],
    },
    balanceVersion: '3.0.0',
    tags: ['Dano e Cura', 'Regeneração', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Musgo Vivo',
        primaryHue: '#059669',
        accentHue: '#A3E635',
      },
    ],
    silhouetteType: 'flora',
  },
  {
    id: 'pebblor',
    name: 'Pebblor',
    element: 'earth',
    species: 'Golem de Granito',
    stage: 1,
    role: 'Tanque',
    description:
      'Pequeno sentinela rochoso que ergue muralhas de pedra maciça para absorver dano.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Muralha Quebra-Escudo',
      description:
        'Primária: Concede 8 de Escudo e causa 5 de dano sísmico. Secundário: Causa +3 de dano bônus se o alvo tiver Escudo ativo.',
      primaryDescription: 'Ergue 8 pontos de Escudo e causa 5 de dano sísmico.',
      secondaryDescription:
        'Causa +3 de dano perfurante adicional caso o inimigo esteja protegido por Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'earth',
      effects: [
        { type: 'add_shield', target: 'self', amount: 8 },
        { type: 'damage', amount: 5 },
        { type: 'bonus_damage_if_shielded', amount: 3 },
      ],
    },
    passive: {
      name: 'Pele de Rocha',
      description:
        'Sempre que você combina gemas de Terra, gera +1 de Escudo.',
      trigger: 'on_match',
      conditionElement: 'earth',
      effects: [{ type: 'add_shield', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'titanrock',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o Escudo de 10 para 13 PV, aumenta o dano secundário para 7 e gera +2 de Escudo ao combinar Terra.',
    },
    balanceVersion: '2.0.0',
    tags: ['Escudo Forte', 'Tanque', 'Defesa'],
    skins: [
      {
        id: 'default',
        name: 'Pedra Esmeralda',
        primaryHue: '#16A34A',
        accentHue: '#4ADE80',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'titanrock',
    name: 'Titanrock',
    element: 'earth',
    species: 'Golem de Granito',
    stage: 2,
    evolvesFrom: 'pebblor',
    role: 'Tanque',
    description:
      'Monólito vivo indestrutível que blinda toda a equipe sob uma montanha de cristal.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Égide Tectônica',
      description:
        'Primária: Concede 11 de Escudo e causa 7 de dano ao adversário. Secundário: Causa +4 de dano bônus se o alvo tiver Escudo ativo.',
      primaryDescription: 'Concede 11 pontos de Escudo e causa 7 de dano direto.',
      secondaryDescription:
        'Desfere +4 de dano bônus caso o adversário possua Escudo ativo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'earth',
      effects: [
        { type: 'add_shield', target: 'self', amount: 11 },
        { type: 'damage', amount: 7 },
        { type: 'bonus_damage_if_shielded', amount: 4 },
      ],
    },
    passive: {
      name: 'Baluarte Tectônico',
      description:
        'Sempre que você combina gemas de Terra, gera +2 de Escudo.',
      trigger: 'on_match',
      conditionElement: 'earth',
      effects: [{ type: 'add_shield', target: 'self', amount: 2 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Escudo Forte', 'Tanque', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Pedra Esmeralda',
        primaryHue: '#15803D',
        accentHue: '#86EFAC',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'thornip',
    name: 'Thornip',
    element: 'earth',
    species: 'Ouriço Espinhoso',
    stage: 1,
    role: 'Tanque',
    description:
      'Criatura coberta de espinhos afiados que devolve parte do dano recebido ao agressor.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Coroa de Espinhos',
      description:
        'Primária: Causa 6 de dano. Secundário: Ativa Espinhos (reflete 3 de dano por ataque recebido durante 2 turnos).',
      primaryDescription: 'Dispara espinhos causando 6 de dano ao inimigo.',
      secondaryDescription:
        'Ativa Reflexão que devolve 3 de dano a cada ataque sofrido por 2 turnos (acumula até 2x).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 6 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 3,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Espinhos Reativos',
      description:
        'Ao sofrer dano, revida instantaneamente causando 1 de dano ao agressor.',
      trigger: 'damage_taken',
      effects: [{ type: 'damage', amount: 1 }],
    },
    evolution: {
      monsterId: 'briarhorn',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 8, eleva a reflexão de Espinhos para 4 por 2 turnos, concede +2 de Escudo e aumenta o revide passivo para 2.',
    },
    balanceVersion: '2.0.0',
    tags: ['Reflexão', 'Espinhos', 'Anti-Agressão'],
    skins: [
      {
        id: 'default',
        name: 'Espinho Verde',
        primaryHue: '#65A30D',
        accentHue: '#BEF264',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'briarhorn',
    name: 'Briarhorn',
    element: 'earth',
    species: 'Ouriço Espinhoso',
    stage: 2,
    evolvesFrom: 'thornip',
    role: 'Tanque',
    description:
      'Besta encouraçada em roseiras bravas cujos espinhos perfuram qualquer atacante.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Jardim de Lâminas',
      description:
        'Primária: Causa 8 de dano e gera 2 de Escudo. Secundário: Ativa Espinhos (reflete 4 de dano por 2 turnos).',
      primaryDescription:
        'Causa 8 de dano perfurante e concede 2 de Escudo.',
      secondaryDescription:
        'Ativa Espinhos refletindo 4 de dano por golpe sofrido durante 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 8 },
        { type: 'add_shield', target: 'self', amount: 2 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 4,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Armadura de Roseira',
      description:
        'Ao sofrer dano, revida instantaneamente causando 1 de dano ao inimigo.',
      trigger: 'damage_taken',
      effects: [{ type: 'damage', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Reflexão', 'Espinhos', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Espinho Verde',
        primaryHue: '#4D7C0F',
        accentHue: '#D9F99D',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'sproutle',
    name: 'Sproutle',
    element: 'earth',
    species: 'Fada Pomar',
    stage: 1,
    role: 'Suporte',
    description:
      'Faz florescer frutas silvestres diretamente no inventário e no tabuleiro.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Colheita Farta',
      description:
        'Primária: Gera +2 Frutas diretamente no inventário. Secundário: Causa 7 de dano e converte 2 gemas em Frutas.',
      primaryDescription:
        'Adiciona +2 Frutas diretamente ao seu estoque para Evolução ou Boost.',
      secondaryDescription:
        'Causa 7 de dano ao inimigo e transforma 2 gemas do tabuleiro em Frutas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'support',
      effects: [
        { type: 'add_berries', target: 'self', amount: 2 },
        { type: 'damage', amount: 7 },
        { type: 'convert_gems', toElement: 'berry', amount: 2 },
      ],
    },
    passive: {
      name: 'Semente da Abundância',
      description:
        'Ao final do seu turno, se você evoluiu um monstro ou fez combo, cura +1 PV.',
      trigger: 'turn_end',
      effects: [{ type: 'heal', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'arborion',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva a geração imediata para +3 Frutas, causa 9 de dano, converte 2 gemas em Frutas e restaura +2 PV ao final do turno.',
    },
    balanceVersion: '2.0.0',
    tags: ['Geração de Frutas', 'Evolução Rápida', 'Economia'],
    skins: [
      {
        id: 'default',
        name: 'Flor de Maçã',
        primaryHue: '#22C55E',
        accentHue: '#F472B6',
      },
    ],
    silhouetteType: 'flora',
  },
  {
    id: 'arborion',
    name: 'Arborion',
    element: 'earth',
    species: 'Fada Pomar',
    stage: 2,
    evolvesFrom: 'sproutle',
    role: 'Suporte',
    description:
      'Árvore sagrada da abundância que abastece continuamente os aliados com frutas para boosts.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Pomar Ancestral',
      description:
        'Primária: Adiciona +3 Frutas ao seu inventário. Secundário: Causa 9 de dano e converte 2 gemas em Frutas.',
      primaryDescription:
        'Gera +3 Frutas instantaneamente no seu inventário.',
      secondaryDescription:
        'Causa 9 de dano ao adversário e transforma 2 peças do tabuleiro em Frutas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'support',
      effects: [
        { type: 'add_berries', target: 'self', amount: 3 },
        { type: 'damage', amount: 9 },
        { type: 'convert_gems', toElement: 'berry', amount: 2 },
      ],
    },
    passive: {
      name: 'Colheita Perpétua',
      description:
        'Ao final de cada turno seu, restaura +2 PV da sua equipe.',
      trigger: 'turn_end',
      effects: [{ type: 'heal', target: 'self', amount: 2 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Geração de Frutas', 'Boost Rápido', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Flor de Maçã',
        primaryHue: '#16A34A',
        accentHue: '#FB7185',
      },
    ],
    silhouetteType: 'flora',
  },
  {
    id: 'mudmunch',
    name: 'Mudmunch',
    element: 'earth',
    species: 'Sapo Argila',
    stage: 1,
    role: 'Manipulador',
    description:
      'Engole gemas indesejadas e as transforma em cristais férteis de Terra.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Pântano Fértil',
      description:
        'Primária: Causa 9 de dano. Secundário: Transforma 4 gemas aleatórias em gemas de Terra.',
      primaryDescription: 'Causa 9 de dano telúrico ao adversário.',
      secondaryDescription:
        'Transforma 4 gemas de outros elementos em gemas de Terra.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'convert_gems', toElement: 'earth', amount: 4 },
      ],
    },
    passive: {
      name: 'Absorção de Argila',
      description:
        'Em cascatas de combo, restaura +2 PV da sua equipe.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'heal', target: 'self', amount: 2 }],
    },
    evolution: {
      monsterId: 'terragolem',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 11, converte 5 gemas em Terra, concede +3 de Escudo e restaura +3 PV em cascatas.',
    },
    balanceVersion: '2.0.0',
    tags: ['Transformação', 'Tabuleiro', 'Sinergia Terra'],
    skins: [
      {
        id: 'default',
        name: 'Argila Verde',
        primaryHue: '#15803D',
        accentHue: '#A3E635',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'terragolem',
    name: 'Terragolem',
    element: 'earth',
    species: 'Sapo Argila',
    stage: 2,
    evolvesFrom: 'mudmunch',
    role: 'Manipulador',
    description:
      'Colosso tectônico que remodela a geografia do tabuleiro em favor da natureza.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Terraformação',
      description:
        'Primária: Causa 11 de dano. Secundário: Transforma 5 gemas em Terra e concede +3 de Escudo.',
      primaryDescription: 'Causa 11 de dano tectônico ao inimigo.',
      secondaryDescription:
        'Converte 5 gemas aleatórias em Terra e ergue +3 de Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'convert_gems', toElement: 'earth', amount: 5 },
        { type: 'add_shield', target: 'self', amount: 3 },
      ],
    },
    passive: {
      name: 'Ressurgimento Tectônico',
      description: 'Em cascatas de combo, restaura +3 PV da sua equipe.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'heal', target: 'self', amount: 3 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Transformação', 'Tabuleiro', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Argila Verde',
        primaryHue: '#166534',
        accentHue: '#BEF264',
      },
    ],
    silhouetteType: 'golem',
  },
  {
    id: 'fungaloo',
    name: 'Fungaloo',
    element: 'earth',
    species: 'Cogumelo Esporo',
    stage: 1,
    role: 'Atacante',
    description:
      'Libera nuvens de esporos tóxicos que acumulam veneno persistente no adversário.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 4,
    ability: {
      name: 'Nuvem de Esporos',
      description:
        'Primária: Causa 6 de dano direto. Secundário: Aplica Veneno acumulativo (3 de dano/turno por 2 turnos, máx. 4 acúmulos).',
      primaryDescription: 'Causa 6 de dano tóxico imediato ao alvo.',
      secondaryDescription:
        'Aplica Veneno causando 3 de dano por turno durante 2 turnos (acumula até 4 vezes).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 6 },
        {
          type: 'apply_status',
          status: 'poison',
          duration: 2,
          value: 3,
          maxStacks: 4,
        },
      ],
    },
    passive: {
      name: 'Micélio Contagioso',
      description:
        'Ao final do seu turno, aplica +1 acúmulo leve de Veneno (1 de dano por 2 turnos) no alvo.',
      trigger: 'turn_end',
      effects: [
        {
          type: 'apply_status',
          status: 'poison',
          duration: 2,
          value: 1,
          maxStacks: 4,
        },
      ],
    },
    evolution: {
      monsterId: 'mycorrex',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano direto para 8, aumenta o Veneno para 4 de dano/turno por 2 turnos (até 5 acúmulos) e drena 1 de mana do inimigo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Veneno', 'Acumulativo', 'Dano Periódico'],
    skins: [
      {
        id: 'default',
        name: 'Esporo Neon',
        primaryHue: '#10B981',
        accentHue: '#A855F7',
      },
    ],
    silhouetteType: 'fungi',
  },
  {
    id: 'mycorrex',
    name: 'Mycorrex',
    element: 'earth',
    species: 'Cogumelo Esporo',
    stage: 2,
    evolvesFrom: 'fungaloo',
    role: 'Atacante',
    description:
      'Rei fúngico cujas toxinas se multiplicam rapidamente a cada ciclo de combate.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 5,
    ability: {
      name: 'Praga Micelial',
      description:
        'Primária: Causa 8 de dano direto. Secundário: Aplica Veneno severo (4/turno por 2 turnos, máx. 5 acúmulos) e remove 1 de mana inimiga.',
      primaryDescription: 'Causa 8 de dano direto ao adversário.',
      secondaryDescription:
        'Aplica Veneno severo (4/turno por 2 turnos, até 5 acúmulos) e corrói 1 de mana do alvo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'earth',
      effects: [
        { type: 'damage', amount: 8 },
        {
          type: 'apply_status',
          status: 'poison',
          duration: 2,
          value: 4,
          maxStacks: 5,
        },
        { type: 'remove_mana', amount: 1 },
      ],
    },
    passive: {
      name: 'Soberania Fúngica',
      description:
        'Ao final do seu turno, espalha Veneno (1 de dano por 2 turnos) no adversário.',
      trigger: 'turn_end',
      effects: [
        {
          type: 'apply_status',
          status: 'poison',
          duration: 2,
          value: 1,
          maxStacks: 5,
        },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Veneno', 'Acumulativo', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Esporo Neon',
        primaryHue: '#059669',
        accentHue: '#C084FC',
      },
    ],
    silhouetteType: 'fungi',
  },

  // ============================================================================
  // ELÉTRICO (6 espécies base + 6 evoluções = 12 formas)
  // ============================================================================
  {
    id: 'sparkyx',
    name: 'Sparkyx',
    element: 'electric',
    species: 'Lince Relâmpago',
    stage: 1,
    role: 'Atacante',
    description:
      'Dispara arcos voltaicos que saltam entre os adversários na arena.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Raio em Cadeia',
      description:
        'Primária: Causa 12 de dano ao alvo principal. Secundário: Salta causando 65% do dano a todos os outros inimigos vivos e marca 2 gemas.',
      primaryDescription: 'Causa 12 de dano elétrico ao alvo selecionado.',
      secondaryDescription:
        'O arco voltaico salta para os demais inimigos vivos (65% de dano) e eletriza 2 gemas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'aoe_wave',
      soundCue: 'electric',
      effects: [
        { type: 'chain_damage', amount: 12 },
        { type: 'create_board_markers', amount: 2 },
      ],
    },
    passive: {
      name: 'Pelo Estático',
      description:
        'Sempre que você combina gemas Elétricas, causa 1 de dano de faísca ao alvo.',
      trigger: 'on_match',
      conditionElement: 'electric',
      effects: [{ type: 'damage', amount: 1 }],
    },
    evolution: {
      monsterId: 'thunderix',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano em cadeia de 12 para 15, eletriza 3 gemas e dobra o dano passivo ao combinar Elétrico para 2.',
    },
    balanceVersion: '2.0.0',
    tags: ['Dano em Cadeia', 'Multiplayer', 'Área'],
    skins: [
      {
        id: 'default',
        name: 'Volt Dourado',
        primaryHue: '#EAB308',
        accentHue: '#FEF08A',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'thunderix',
    name: 'Thunderix',
    element: 'electric',
    species: 'Lince Relâmpago',
    stage: 2,
    evolvesFrom: 'sparkyx',
    role: 'Atacante',
    description:
      'Fera tempestuosa cujo rugido desencadeia relâmpagos em cadeia por toda a arena.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Tempestade em Cadeia',
      description:
        'Primária: Causa 15 de dano ao alvo principal. Secundário: Salta para todos os demais inimigos vivos e marca 3 gemas.',
      primaryDescription: 'Causa 15 de dano elétrico ao alvo selecionado.',
      secondaryDescription:
        'Salta para todos os outros adversários vivos (10 de dano em área) e eletriza 3 gemas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'aoe_wave',
      soundCue: 'electric',
      effects: [
        { type: 'chain_damage', amount: 15 },
        { type: 'create_board_markers', amount: 3 },
      ],
    },
    passive: {
      name: 'Sobrecarga Felina',
      description:
        'Sempre que você combina gemas Elétricas, causa 2 de dano de faísca ao inimigo.',
      trigger: 'on_match',
      conditionElement: 'electric',
      effects: [{ type: 'damage', amount: 2 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Dano em Cadeia', 'Multiplayer', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Volt Dourado',
        primaryHue: '#CA8A04',
        accentHue: '#FEF9C3',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'voltik',
    name: 'Voltik',
    element: 'electric',
    species: 'Falcão Centelha',
    stage: 1,
    role: 'Velocista',
    description:
      'Ave elétrica ultrarrápida que acelera o tempo do jogador, concedendo jogadas extras.',
    unlockedByDefault: true,
    manaCost: 7,
    maxCharges: 3,
    ability: {
      name: 'Sobrecarga Temporal',
      description:
        'Primária: Concede +1 Jogada Extra imediata neste turno. Secundário: Causa 10 de dano elétrico ao adversário.',
      primaryDescription:
        'Concede +1 Jogada adicional imediata no turno atual.',
      secondaryDescription:
        'Mergulha em alta velocidade causando 10 de dano ao inimigo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [
        { type: 'damage', amount: 10 },
        { type: 'add_extra_moves', amount: 1, immediateMove: true },
      ],
    },
    passive: {
      name: 'Vento de Cauda',
      description:
        'Ao evoluir para Stormagon, aumenta a capacidade máxima de jogadas por turno em +1 (até 3 jogadas/turno).',
      trigger: 'on_evolve',
      effects: [{ type: 'increase_move_capacity', amount: 1 }],
    },
    evolution: {
      monsterId: 'stormagon',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 11, concede +1 jogada imediata E +1 jogada agendada para o próximo turno, além de aumentar sua capacidade base de jogadas.',
    },
    balanceVersion: '2.0.0',
    tags: ['Jogada Extra', 'Velocidade', 'Combo'],
    skins: [
      {
        id: 'default',
        name: 'Asa de Trovão',
        primaryHue: '#FACC15',
        accentHue: '#38BDF8',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'stormagon',
    name: 'Stormagon',
    element: 'electric',
    species: 'Falcão Centelha',
    stage: 2,
    evolvesFrom: 'voltik',
    role: 'Velocista',
    description:
      'Dragão alado das tempestades que dobra a velocidade de reação do seu invocador.',
    unlockedByDefault: true,
    manaCost: 7,
    maxCharges: 3,
    ability: {
      name: 'Velocidade da Luz',
      description:
        'Primária: Concede +1 jogada imediata e +1 jogada bônus no próximo turno. Secundário: Causa 11 de dano.',
      primaryDescription:
        'Concede +1 jogada imediata agora e agenda +1 jogada extra para o seu próximo turno.',
      secondaryDescription:
        'Causa 11 de dano supersônico ao adversário selecionado.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'add_extra_moves', amount: 1, immediateMove: true },
        { type: 'add_extra_moves', amount: 1, immediateMove: false },
      ],
    },
    passive: {
      name: 'Asas Supersônicas',
      description:
        'Em cascatas de combo, recebe +1 de Mana para recarregar mais rápido.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Jogada Extra', 'Velocidade', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Asa de Trovão',
        primaryHue: '#EAB308',
        accentHue: '#7DD3FC',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'zappit',
    name: 'Zappit',
    element: 'electric',
    species: 'Lebre Magnética',
    stage: 1,
    role: 'Manipulador',
    description:
      'Atrai magneticamente gemas do tabuleiro, coletando-as sem precisar alinhá-las.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Pulso Magnético',
      description:
        'Primária: Causa 10 de dano. Secundário: Coleta magneticamente 4 gemas aleatórias do tabuleiro.',
      primaryDescription: 'Causa 10 de dano magnético ao adversário.',
      secondaryDescription:
        'Extrai e coleta 4 gemas aleatórias do tabuleiro, alimentando mana e frutas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'electric',
      effects: [
        { type: 'damage', amount: 10 },
        { type: 'collect_element_gems', amount: 4 },
      ],
    },
    passive: {
      name: 'Polo Atrator',
      description:
        'Ao coletar Frutas, concede +1 de Mana para o outro monstro da equipe.',
      trigger: 'on_berry_collect',
      conditionElement: 'berry',
      effects: [{ type: 'add_mana', target: 'other_monster', amount: 1 }],
    },
    evolution: {
      monsterId: 'boltrabbit',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Reduz o custo de mana de 6 para 5, aumenta o dano para 11 e coleta 5 gemas do tabuleiro por disparo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Coleta Automática', 'Mana Rápida', 'Tabuleiro'],
    skins: [
      {
        id: 'default',
        name: 'Ímã Dourado',
        primaryHue: '#F59E0B',
        accentHue: '#FDE047',
      },
    ],
    silhouetteType: 'rabbit',
  },
  {
    id: 'boltrabbit',
    name: 'Boltrabbit',
    element: 'electric',
    species: 'Lebre Magnética',
    stage: 2,
    evolvesFrom: 'zappit',
    role: 'Manipulador',
    description:
      'Dínamo vivo que suga cristais de energia de todo o tabuleiro em um piscar de olhos.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Atração Eletromagnética',
      description:
        'Primária: Causa 11 de dano (custo reduzido para 5 Mana). Secundário: Coleta automaticamente 5 gemas do tabuleiro.',
      primaryDescription: 'Causa 11 de dano eletromagnético ao inimigo.',
      secondaryDescription:
        'Extrai 5 gemas do tabuleiro, gerando mana, frutas e novas quedas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'electric',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'collect_element_gems', amount: 5 },
      ],
    },
    passive: {
      name: 'Dínamo Magnético',
      description:
        'Ao coletar Frutas, concede +1 de Mana para o outro monstro da equipe e +1 de Escudo.',
      trigger: 'on_berry_collect',
      conditionElement: 'berry',
      effects: [
        { type: 'add_mana', target: 'other_monster', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Coleta Automática', 'Mana Rápida', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Ímã Dourado',
        primaryHue: '#D97706',
        accentHue: '#FEF08A',
      },
    ],
    silhouetteType: 'rabbit',
  },
  {
    id: 'electroo',
    name: 'Electroo',
    element: 'electric',
    species: 'Canguru Dínamo',
    stage: 1,
    role: 'Atacante',
    description:
      'Quanto maior a ressonância de cascatas no ciclo, mais forte é seu golpe elétrico.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Impacto Amplificado',
      description:
        'Primária: Causa 10 de dano base. Secundário: Adiciona +3 de dano extra com base nos combos acumulados no ciclo (com retornos decrescentes).',
      primaryDescription: 'Causa 10 de dano cinético base ao alvo.',
      secondaryDescription:
        'Escala com combos em cascata (+3 de dano por nível de combo acumulado no ciclo).',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [{ type: 'damage_combo_scaled', amount: 10, value: 3 }],
    },
    passive: {
      name: 'Salto Cinético',
      description:
        'Sempre que ocorre uma cascata de combo, Electroo recebe +1 de Mana.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    evolution: {
      monsterId: 'ampstrike',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano base para 12, o bônus por combo para +4 e converte 3 gemas em Elétrico.',
    },
    balanceVersion: '2.0.0',
    tags: ['Amplificação por Combo', 'Dano Alto', 'Sinergia'],
    skins: [
      {
        id: 'default',
        name: 'Choque Âmbar',
        primaryHue: '#FBBF24',
        accentHue: '#F97316',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'ampstrike',
    name: 'Ampstrike',
    element: 'electric',
    species: 'Canguru Dínamo',
    stage: 2,
    evolvesFrom: 'electroo',
    role: 'Atacante',
    description:
      'Guerreiro cinético que converte a ressonância dos combos em trovões demolidores.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Trovão Ressonante',
      description:
        'Primária: Causa 12 de dano base + 4 por combo no ciclo. Secundário: Converte 3 gemas em Elétrico.',
      primaryDescription:
        'Causa 12 de dano base + 4 de dano por combo acumulado no ciclo.',
      secondaryDescription:
        'Converte 3 gemas aleatórias do tabuleiro em gemas Elétricas.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [
        { type: 'damage_combo_scaled', amount: 12, value: 4 },
        { type: 'convert_gems', toElement: 'electric', amount: 2 },
      ],
    },
    passive: {
      name: 'Ressonância Cinética',
      description:
        'Sempre que ocorre uma cascata de combo, recebe +1 de Mana.',
      trigger: 'on_combo_cascade',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Amplificação por Combo', 'Dano Alto', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Choque Âmbar',
        primaryHue: '#F59E0B',
        accentHue: '#EA580C',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'nimbus',
    name: 'Nimbus',
    element: 'electric',
    species: 'Espírito Nuvem',
    stage: 1,
    role: 'Atacante',
    description:
      'Pequena nuvem carregada que lança descargas elétricas precisas sobre o campo e inimigos.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Descarga Controlada',
      description:
        'Primária: Dispara 2 raios de 5 de dano (10 total). Secundário: Marca 2 gemas do tabuleiro com carga elétrica.',
      primaryDescription: 'Ataca com 2 relâmpagos consecutivos de 5 de dano.',
      secondaryDescription:
        'Eletriza 2 gemas no tabuleiro com marcadores de carga.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [
        { type: 'multi_hit_damage', amount: 5, hits: 2 },
        { type: 'create_board_markers', amount: 2 },
      ],
    },
    passive: {
      name: 'Nuvem Ionizada',
      description: 'No início do seu turno, recebe +1 de Mana automaticamente.',
      trigger: 'turn_start',
      effects: [{ type: 'add_mana', amount: 1 }],
    },
    evolution: {
      monsterId: 'tempestral',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta para 3 raios de 4 de dano (12 total), marca 3 gemas no tabuleiro e concede +1 de Mana e +1 de Escudo no início do turno.',
    },
    balanceVersion: '2.0.0',
    tags: ['Descargas', 'Marcadores', 'Pressão'],
    skins: [
      {
        id: 'default',
        name: 'Céu de Trovoada',
        primaryHue: '#EAB308',
        accentHue: '#93C5FD',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'tempestral',
    name: 'Tempestral',
    element: 'electric',
    species: 'Espírito Nuvem',
    stage: 2,
    evolvesFrom: 'nimbus',
    role: 'Atacante',
    description:
      'Senhor dos cumulonimbus que bombardeia a arena com múltiplos relâmpagos dirigidos.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Bombardeio de Raios',
      description:
        'Primária: Dispara 3 raios de 4 de dano (12 total). Secundário: Marca 3 gemas com carga elétrica.',
      primaryDescription: 'Dispara 3 relâmpagos de 4 de dano cada (12 total).',
      secondaryDescription: 'Eletriza 3 gemas no tabuleiro com carga ativa.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'electric',
      effects: [
        { type: 'multi_hit_damage', amount: 4, hits: 3 },
        { type: 'create_board_markers', amount: 3 },
      ],
    },
    passive: {
      name: 'Frente de Tempestade',
      description:
        'No início do seu turno, concede +1 de Mana para si e +1 de Escudo.',
      trigger: 'turn_start',
      effects: [
        { type: 'add_mana', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Descargas', 'Marcadores', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Céu de Trovoada',
        primaryHue: '#CA8A04',
        accentHue: '#60A5FA',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'coilit',
    name: 'Coilit',
    element: 'electric',
    species: 'Serpente Bobina',
    stage: 1,
    role: 'Tanque',
    description:
      'Armazena cargas estáticas em suas espirais metálicas para eletrocutar quem atacar.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 4,
    ability: {
      name: 'Campo Estático',
      description:
        'Primária: Causa 7 de dano (+2 por Carga). Secundário: Ganha +1 Carga e ativa Reflexão Elétrica (2 de dano por 2 turnos).',
      primaryDescription:
        'Causa 7 de dano base + 2 de dano por Carga acumulada.',
      secondaryDescription:
        'Acumula +1 Carga (máx. 4) e reflete 2 de dano por ataque sofrido durante 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'electric',
      effects: [
        { type: 'damage_per_charge', amount: 7, value: 2 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 2,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Indução Eletromagnética',
      description: 'Ao sofrer dano, acumula +1 Carga elétrica (máx. 4).',
      trigger: 'damage_taken',
      effects: [{ type: 'add_charge', amount: 1 }],
    },
    evolution: {
      monsterId: 'teslorex',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta para 8 de dano (+2 por Carga, máx. 5 Cargas), eleva a Reflexão para 3 de dano por 2 turnos e gera +2 de Escudo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Cargas Elétricas', 'Contra-Ataque', 'Defesa'],
    skins: [
      {
        id: 'default',
        name: 'Bobina de Cobre',
        primaryHue: '#F59E0B',
        accentHue: '#38BDF8',
      },
    ],
    silhouetteType: 'serpent',
  },
  {
    id: 'teslorex',
    name: 'Teslorex',
    element: 'electric',
    species: 'Serpente Bobina',
    stage: 2,
    evolvesFrom: 'coilit',
    role: 'Tanque',
    description:
      'Titã eletromagnético envolto por uma gaiola de Faraday que fulmina agressores.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 5,
    ability: {
      name: 'Bobina Detonadora',
      description:
        'Primária: Causa 7 de dano (+2 por Carga) e consome marcadores do tabuleiro (+3 de dano por marcador). Secundário: Concede 2 de Escudo e Reflexão Elétrica (3 por 2 turnos).',
      primaryDescription:
        'Causa 7 de dano base + 2 por Carga e detona marcadores do tabuleiro para +3 de dano cada.',
      secondaryDescription:
        'Gera 2 de Escudo e reflete 3 de dano por ataque recebido durante 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'shield_barrier',
      soundCue: 'electric',
      effects: [
        { type: 'damage_per_charge', amount: 7, value: 2 },
        { type: 'consume_markers_for_damage', value: 2 },
        { type: 'add_shield', target: 'self', amount: 2 },
        {
          type: 'apply_status',
          target: 'self',
          status: 'thorns',
          duration: 2,
          value: 3,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Gaiola de Faraday',
      description:
        'Ao sofrer dano, acumula +1 Carga elétrica e gera +1 de Escudo.',
      trigger: 'damage_taken',
      effects: [
        { type: 'add_charge', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Cargas Elétricas', 'Contra-Ataque', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Bobina de Cobre',
        primaryHue: '#D97706',
        accentHue: '#60A5FA',
      },
    ],
    silhouetteType: 'serpent',
  },

  // ============================================================================
  // PSÍQUICO (6 espécies base + 6 evoluções = 12 formas)
  // ============================================================================
  {
    id: 'mindle',
    name: 'Mindle',
    element: 'psychic',
    species: 'Orbe Telepata',
    stage: 1,
    role: 'Controle',
    description:
      'Criatura psíquica que lê a mente adversária e sifona sua mana diretamente para sua equipe.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Sifão Mental',
      description:
        'Primária: Causa 9 de dano. Secundário: Rouba até 2 de Mana no total dos monstros inimigos e transfere para o seu aliado.',
      primaryDescription: 'Causa 9 de dano psíquico ao adversário.',
      secondaryDescription:
        'Rouba até 2 de Mana do oponente e entrega ao seu outro monstro.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'steal_mana', amount: 2 },
      ],
    },
    passive: {
      name: 'Telepatia Canalizada',
      description:
        'Sempre que você combina gemas Psíquicas, concede +1 de Mana ao seu outro monstro.',
      trigger: 'on_match',
      conditionElement: 'psychic',
      effects: [{ type: 'add_mana', target: 'other_monster', amount: 1 }],
    },
    evolution: {
      monsterId: 'cerebron',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 11, aumenta o roubo de mana para até 3 e concede +1 Mana ao parceiro e +1 de Escudo ao combinar Psíquico.',
    },
    balanceVersion: '2.0.0',
    tags: ['Roubo de Mana', 'Controle', 'Vantagem'],
    skins: [
      {
        id: 'default',
        name: 'Ametista',
        primaryHue: '#A855F7',
        accentHue: '#E879F9',
      },
    ],
    silhouetteType: 'astral',
  },
  {
    id: 'cerebron',
    name: 'Cerebron',
    element: 'psychic',
    species: 'Orbe Telepata',
    stage: 2,
    evolvesFrom: 'mindle',
    role: 'Controle',
    description:
      'Intelecto transcendente que usurpa a energia arcana dos oponentes para alimentar seus próprios feitiços.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Usurpação Astral',
      description:
        'Primária: Causa 11 de dano. Secundário: Rouba até 3 de Mana do adversário e transfere ao seu aliado.',
      primaryDescription: 'Causa 11 de dano mental ao adversário.',
      secondaryDescription:
        'Rouba até 3 de Mana dos monstros inimigos e carrega seu parceiro.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'steal_mana', amount: 3 },
      ],
    },
    passive: {
      name: 'Onisciência Arcana',
      description:
        'Sempre que você combina gemas Psíquicas, concede +1 de Mana ao seu outro monstro e +1 de Escudo.',
      trigger: 'on_match',
      conditionElement: 'psychic',
      effects: [
        { type: 'add_mana', target: 'other_monster', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Roubo de Mana', 'Controle', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Ametista',
        primaryHue: '#9333EA',
        accentHue: '#F0ABFC',
      },
    ],
    silhouetteType: 'astral',
  },
  {
    id: 'phantix',
    name: 'Phantix',
    element: 'psychic',
    species: 'Espectro Sombrio',
    stage: 1,
    role: 'Controle',
    description:
      'Assombração travessa que lança maldições que amplificam o dano sofrido pelo alvo.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Marca Maldita',
      description:
        'Primária: Causa 6 de dano + 2 por status ativo no inimigo. Secundário: Aplica Maldição (+15% de dano recebido e 2 de dano/turno por 2 turnos).',
      primaryDescription:
        'Causa 6 de dano espectral + 2 de dano extra para cada status ativo no alvo.',
      secondaryDescription:
        'Aplica Maldição que aumenta o dano recebido pelo alvo em +15% e causa 2 de dano/turno por 2 turnos.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 6 },
        { type: 'bonus_damage_per_status', value: 2 },
        {
          type: 'apply_status',
          status: 'curse',
          duration: 2,
          value: 2,
          maxStacks: 2,
        },
      ],
    },
    passive: {
      name: 'Aura Assombrada',
      description:
        'Ao final do seu turno, causa 1 de dano espiritual ao inimigo.',
      trigger: 'turn_end',
      effects: [{ type: 'damage', amount: 1 }],
    },
    evolution: {
      monsterId: 'spectragon',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 9, eleva a Maldição para 3 de dano/turno por 2 turnos (até 3 acúmulos), tranca 2 peças do tabuleiro e gera +1 de Escudo passivo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Maldição', 'Debuff', 'Dano Amplificado'],
    skins: [
      {
        id: 'default',
        name: 'Sombra Violeta',
        primaryHue: '#7E22CE',
        accentHue: '#C084FC',
      },
    ],
    silhouetteType: 'phantom',
  },
  {
    id: 'spectragon',
    name: 'Spectragon',
    element: 'psychic',
    species: 'Espectro Sombrio',
    stage: 2,
    evolvesFrom: 'phantix',
    role: 'Controle',
    description:
      'Dragão fantasma do além que condena as defesas inimigas à ruína espiritual.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Sentença Espectral',
      description:
        'Primária: Causa 8 de dano + 2 por status ativo no inimigo. Secundário: Aplica Maldição profunda (3 de dano/turno e +15% vulnerabilidade por 2 turnos) e sela 2 gemas.',
      primaryDescription:
        'Causa 8 de dano espectral + 2 de dano extra por status ativo no adversário.',
      secondaryDescription:
        'Aplica Maldição (3 de dano/turno + 15% vulnerabilidade por 2 turnos) e bloqueia 2 peças.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 8 },
        { type: 'bonus_damage_per_status', value: 2 },
        {
          type: 'apply_status',
          status: 'curse',
          duration: 2,
          value: 3,
          maxStacks: 3,
        },
        { type: 'lock_gems', amount: 2, duration: 1 },
      ],
    },
    passive: {
      name: 'Eco do Além',
      description:
        'Ao final do seu turno, causa 1 de dano espiritual ao adversário e gera +1 de Escudo.',
      trigger: 'turn_end',
      effects: [
        { type: 'damage', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Maldição', 'Debuff', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Sombra Violeta',
        primaryHue: '#6B21A8',
        accentHue: '#D8B4FE',
      },
    ],
    silhouetteType: 'phantom',
  },
  {
    id: 'dreamlet',
    name: 'Dreamlet',
    element: 'psychic',
    species: 'Carneiro Onírico',
    stage: 1,
    role: 'Controle',
    description:
      'Induz um torpor hipnótico que reduz as ações disponíveis do adversário no próximo turno.',
    unlockedByDefault: true,
    manaCost: 7,
    maxCharges: 3,
    ability: {
      name: 'Poeira dos Sonhos',
      description:
        'Primária: Causa 10 de dano. Secundário: Aplica Sono (reduz 1 jogada do adversário no próximo turno dele).',
      primaryDescription: 'Causa 10 de dano onírico ao alvo.',
      secondaryDescription:
        'Aplica Sono por 1 turno, reduzindo em 1 o número de jogadas do oponente.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'projectile',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 10 },
        {
          type: 'apply_status',
          status: 'sleep',
          duration: 1,
          value: 1,
          maxStacks: 1,
        },
      ],
    },
    passive: {
      name: 'Transe Reparador',
      description: 'No início do seu turno, restaura +1 PV e gera +1 Escudo.',
      trigger: 'turn_start',
      effects: [
        { type: 'heal', target: 'self', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    evolution: {
      monsterId: 'hypnox',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Reduz o custo de mana de 7 para 6, eleva o dano para 11, mantém Sono (-1 jogada inimiga) e adiciona drenagem de 2 de Mana.',
    },
    balanceVersion: '2.0.0',
    tags: ['Sono', 'Controle de Turno', 'Tático'],
    skins: [
      {
        id: 'default',
        name: 'Nuvem Lilás',
        primaryHue: '#C084FC',
        accentHue: '#F472B6',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'hypnox',
    name: 'Hypnox',
    element: 'psychic',
    species: 'Carneiro Onírico',
    stage: 2,
    evolvesFrom: 'dreamlet',
    role: 'Controle',
    description:
      'Mestre do mundo onírico que aprisiona a mente inimiga em um pesadelo paralisante.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Pesadelo Profundo',
      description:
        'Primária: Causa 11 de dano (custo reduzido para 6 Mana). Secundário: Aplica Sono (-1 jogada inimiga) e drena 2 de Mana.',
      primaryDescription: 'Causa 11 de dano psíquico ao adversário.',
      secondaryDescription:
        'Aplica Sono (-1 movimento no próximo turno do alvo) e remove 2 de Mana de seus monstros.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 11 },
        {
          type: 'apply_status',
          status: 'sleep',
          duration: 1,
          value: 1,
          maxStacks: 1,
        },
        { type: 'remove_mana', amount: 2 },
      ],
    },
    passive: {
      name: 'Domínio Onírico',
      description: 'No início do seu turno, restaura +1 PV e gera +1 Escudo.',
      trigger: 'turn_start',
      effects: [
        { type: 'heal', target: 'self', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Sono', 'Controle de Turno', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Nuvem Lilás',
        primaryHue: '#9333EA',
        accentHue: '#F43F5E',
      },
    ],
    silhouetteType: 'beast',
  },
  {
    id: 'orbiton',
    name: 'Orbiton',
    element: 'psychic',
    species: 'Astrolábio Vivo',
    stage: 1,
    role: 'Manipulador',
    description:
      'Altera a gravidade e reorganiza as posições das gemas no tabuleiro por telecinese.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Órbita Telecinética',
      description:
        'Primária: Causa 9 de dano. Secundário: Troca 4 pares de posições no tabuleiro e converte 3 gemas em Psíquico.',
      primaryDescription: 'Causa 9 de dano gravitacional ao inimigo.',
      secondaryDescription:
        'Reorganiza 4 pares de gemas por telecinese e converte 3 peças em Psíquico.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 9 },
        { type: 'swap_board_positions', amount: 4 },
        { type: 'convert_gems', toElement: 'psychic', amount: 3 },
      ],
    },
    passive: {
      name: 'Convergência Multicolor',
      description:
        'Sempre que você combina gemas de um elemento diferente de Psíquico, Orbiton gera +1 Fruta cósmica.',
      trigger: 'on_match',
      conditionElement: 'non_self_element',
      effects: [{ type: 'add_berries', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'cosmoracle',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano para 11, reorganiza 5 pares de gemas, converte 4 gemas em Psíquico e concede +2 de Escudo.',
    },
    balanceVersion: '2.0.0',
    tags: ['Telecinese', 'Tabuleiro', 'Conversão'],
    skins: [
      {
        id: 'default',
        name: 'Anel Cósmico',
        primaryHue: '#8B5CF6',
        accentHue: '#FBBF24',
      },
    ],
    silhouetteType: 'astral',
  },
  {
    id: 'cosmoracle',
    name: 'Cosmoracle',
    element: 'psychic',
    species: 'Astrolábio Vivo',
    stage: 2,
    evolvesFrom: 'orbiton',
    role: 'Manipulador',
    description:
      'Oráculo estelar que alinha constelações inteiras de gemas psíquicas no campo.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Alinhamento Planetário',
      description:
        'Primária: Causa 11 de dano. Secundário: Reorganiza 5 pares de gemas, converte 4 em Psíquico e concede +2 de Escudo.',
      primaryDescription: 'Causa 11 de dano cósmico ao adversário.',
      secondaryDescription:
        'Manipula 5 posições do tabuleiro, converte 4 gemas em Psíquico e gera +2 de Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 11 },
        { type: 'swap_board_positions', amount: 5 },
        { type: 'convert_gems', toElement: 'psychic', amount: 3 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    passive: {
      name: 'Profecia Multicolor',
      description:
        'Sempre que você combina gemas de um elemento diferente de Psíquico, Cosmoracle gera +1 Fruta e +1 de Mana.',
      trigger: 'on_match',
      conditionElement: 'non_self_element',
      effects: [
        { type: 'add_berries', target: 'self', amount: 1 },
        { type: 'add_mana', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Telecinese', 'Tabuleiro', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Anel Cósmico',
        primaryHue: '#7C3AED',
        accentHue: '#FDE047',
      },
    ],
    silhouetteType: 'astral',
  },
  {
    id: 'illusip',
    name: 'Illusip',
    element: 'psychic',
    species: 'Mariposa Miragem',
    stage: 1,
    role: 'Controle',
    description:
      'Cria espelhos ilusórios que confundem o adversário e bloqueiam peças do tabuleiro.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Véu de Ilusão',
      description:
        'Primária: Causa 7 de dano. Secundário: Aplica Confusão por 2 turnos e sela 3 gemas do tabuleiro por 1 turno.',
      primaryDescription: 'Causa 7 de dano psíquico ao alvo.',
      secondaryDescription:
        'Aplica Confusão por 2 turnos e bloqueia 3 peças do tabuleiro com selo psíquico.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 7 },
        {
          type: 'apply_status',
          status: 'confusion',
          duration: 2,
          value: 2,
          maxStacks: 1,
        },
        { type: 'lock_gems', amount: 3, duration: 1 },
      ],
    },
    passive: {
      name: 'Pó de Espelho',
      description: 'Ao sofrer dano, gera +2 de Escudo ilusório.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 2 }],
    },
    evolution: {
      monsterId: 'miragion',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Eleva o dano para 9, mantém Confusão por 2 turnos, sela 4 peças por 1 turno e concede +3 de Escudo na ativação.',
    },
    balanceVersion: '2.0.0',
    tags: ['Confusão', 'Ilusão', 'Bloqueio'],
    skins: [
      {
        id: 'default',
        name: 'Prisma',
        primaryHue: '#D946EF',
        accentHue: '#38BDF8',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'miragion',
    name: 'Miragion',
    element: 'psychic',
    species: 'Mariposa Miragem',
    stage: 2,
    evolvesFrom: 'illusip',
    role: 'Controle',
    description:
      'Soberano das miragens que distorce a percepção inimiga e tranca o tabuleiro.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Labirinto de Espelhos',
      description:
        'Primária: Causa 9 de dano. Secundário: Aplica Confusão por 2 turnos, bloqueia 4 peças por 1 turno e gera 3 de Escudo.',
      primaryDescription: 'Causa 9 de dano prismático ao adversário.',
      secondaryDescription:
        'Aplica Confusão (2 turnos), bloqueia 4 peças do tabuleiro (1 turno) e concede +3 de Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'board_manip',
      soundCue: 'psychic',
      effects: [
        { type: 'damage', amount: 9 },
        {
          type: 'apply_status',
          status: 'confusion',
          duration: 2,
          value: 3,
          maxStacks: 2,
        },
        { type: 'lock_gems', amount: 4, duration: 1 },
        { type: 'add_shield', target: 'self', amount: 3 },
      ],
    },
    passive: {
      name: 'Reflexo Prismático',
      description: 'Ao sofrer dano, gera +3 de Escudo ilusório.',
      trigger: 'damage_taken',
      effects: [{ type: 'add_shield', target: 'self', amount: 3 }],
    },
    balanceVersion: '2.0.0',
    tags: ['Confusão', 'Ilusão', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Prisma',
        primaryHue: '#C026D3',
        accentHue: '#7DD3FC',
      },
    ],
    silhouetteType: 'avian',
  },
  {
    id: 'voidling',
    name: 'Voidling',
    element: 'psychic',
    species: 'Entidade do Vazio',
    stage: 1,
    role: 'Atacante',
    description:
      'Absorve energia vital do oponente e a converte em cura e escudo para o seu próprio time.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Singularidade',
      description:
        'Primária: Causa 8 de dano vampírico. Secundário: Converte a energia absorvida em 4 PV de cura e 3 de Escudo.',
      primaryDescription: 'Drena 8 PV diretamente do adversário selecionado.',
      secondaryDescription:
        'Restaura 4 PV da sua equipe e gera 3 pontos de Escudo.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'psychic',
      effects: [
        { type: 'absorb_energy', amount: 8, value: 4 },
        { type: 'add_shield', target: 'self', amount: 3 },
      ],
    },
    passive: {
      name: 'Horizonte Faminto',
      description:
        'Sempre que você combina gemas Psíquicas, restaura +1 PV.',
      trigger: 'on_match',
      conditionElement: 'psychic',
      effects: [{ type: 'heal', target: 'self', amount: 1 }],
    },
    evolution: {
      monsterId: 'astravoid',
      berriesRequired: 4,
      movesRequired: 1,
      evolutionBonusSummary:
        'Aumenta o dano absorvido para 10 PV, a cura para 5 PV, o Escudo para 4 e rouba 1 de Mana do adversário.',
    },
    balanceVersion: '2.0.0',
    tags: ['Absorção', 'Vampirismo', 'Sustentação'],
    skins: [
      {
        id: 'default',
        name: 'Horizonte de Eventos',
        primaryHue: '#6D28D9',
        accentHue: '#F43F5E',
      },
    ],
    silhouetteType: 'phantom',
  },
  {
    id: 'astravoid',
    name: 'Astravoid',
    element: 'psychic',
    species: 'Entidade do Vazio',
    stage: 2,
    evolvesFrom: 'voidling',
    role: 'Atacante',
    description:
      'Avatar cósmico do horizonte de eventos que consome a matéria e reconstrói a vitalidade aliada.',
    unlockedByDefault: true,
    manaCost: 6,
    maxCharges: 3,
    ability: {
      name: 'Colapso Estelar',
      description:
        'Primária: Absorve 10 PV do inimigo. Secundário: Cura 5 PV, gera 4 de Escudo e rouba 1 de Mana.',
      primaryDescription: 'Drena 10 PV do adversário selecionado.',
      secondaryDescription:
        'Restaura 5 PV da equipe, concede 4 de Escudo e rouba 1 de Mana para o aliado.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      animationType: 'mana_drain',
      soundCue: 'psychic',
      effects: [
        { type: 'absorb_energy', amount: 10, value: 5 },
        { type: 'add_shield', target: 'self', amount: 4 },
        { type: 'steal_mana', amount: 1 },
      ],
    },
    passive: {
      name: 'Vórtice Cósmico',
      description:
        'Sempre que você combina gemas Psíquicas, restaura +1 PV e gera +1 de Escudo.',
      trigger: 'on_match',
      conditionElement: 'psychic',
      effects: [
        { type: 'heal', target: 'self', amount: 1 },
        { type: 'add_shield', target: 'self', amount: 1 },
      ],
    },
    balanceVersion: '2.0.0',
    tags: ['Absorção', 'Vampirismo', 'Evoluído'],
    skins: [
      {
        id: 'default',
        name: 'Horizonte de Eventos',
        primaryHue: '#5B21B6',
        accentHue: '#FB7185',
      },
    ],
    silhouetteType: 'phantom',
  },
];

// Mapa rápido + suporte a registro dinâmico pelo Editor Administrativo
const customMonstersMap = new Map<string, MonsterDefinition>();

export function getAllMonsters(): MonsterDefinition[] {
  const baseIds = new Set(INITIAL_MONSTER_CATALOG.map((m) => m.id));
  const merged = INITIAL_MONSTER_CATALOG.map(
    (m) => customMonstersMap.get(m.id) || m
  );
  for (const [id, def] of customMonstersMap.entries()) {
    if (!baseIds.has(id)) {
      merged.push(def);
    }
  }
  return merged;
}

export function getBaseMonsters(): MonsterDefinition[] {
  return getAllMonsters().filter((m) => m.stage === 1);
}

export function getMonsterById(id: string): MonsterDefinition | undefined {
  return (
    customMonstersMap.get(id) ||
    INITIAL_MONSTER_CATALOG.find((m) => m.id === id)
  );
}

export function registerOrUpdateMonster(def: MonsterDefinition): void {
  customMonstersMap.set(def.id, def);
}

export function resetCustomMonsters(): void {
  customMonstersMap.clear();
}

export const MONSTER_CATALOG = INITIAL_MONSTER_CATALOG;
export const getStage1Monsters = getBaseMonsters;

