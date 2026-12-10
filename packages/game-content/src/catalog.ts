import { buildCatalog, type ArtSpec, type Catalog, type DamageEffect, type Effect, type Element, type FormDef, type Role, type TriggeredDef } from '@mm/engine';

/**
 * Catálogo inicial: 30 espécies, 60 formas. Nomes da proposta do proprietário; arquétipos e números
 * são hipóteses iniciais [H] versionadas, calibradas por simulação (docs/BALANCING.md).
 * Primárias: somente dano (custo por mana). Utilidades recorrentes ficam em secundárias/passivas
 * com recarga pós-efeito > 0.
 */
export const CATALOG_VERSION = 'catalog-2.0.0-alpha.1';

const dmg = (amount: number, extra: Partial<DamageEffect> = {}): DamageEffect => ({ k: 'damage', amount, target: 'target', ...extra });

interface FormSpec {
  id: string;
  name: string;
  flavor: string;
  art: ArtSpec;
  cost: number;
  primaryName: string;
  primary: DamageEffect[];
  abilities: TriggeredDef[];
}

interface SpeciesSpec {
  element: Element;
  roles: Role[];
  base: FormSpec;
  evo: FormSpec;
}

function species(sp: SpeciesSpec): FormDef[] {
  const familyId = sp.base.id;
  const mk = (f: FormSpec, stage: 1 | 2): FormDef => ({
    id: f.id,
    speciesId: familyId,
    familyId,
    name: f.name,
    element: sp.element,
    stage,
    ...(stage === 1 ? { evolvesTo: sp.evo.id } : { evolvesFrom: sp.base.id }),
    roles: sp.roles,
    flavor: f.flavor,
    art: f.art,
    primary: { name: f.primaryName, manaCost: f.cost, effects: f.primary },
    abilities: f.abilities,
  });
  return [mk(sp.base, 1), mk(sp.evo, 2)];
}

const sec = (key: string, name: string, cooldown: number, effects: Effect[]): TriggeredDef => ({
  key,
  name,
  kind: 'secondary',
  trigger: { on: 'primary' },
  cooldown,
  effects,
});

const pas = (key: string, name: string, trigger: TriggeredDef['trigger'], cooldown: number, effects: Effect[]): TriggeredDef => ({
  key,
  name,
  kind: 'passive',
  trigger,
  cooldown,
  effects,
});

const art = (body: ArtSpec['body'], main: string, accent: string, dark: string, features: ArtSpec['features'], eyes: ArtSpec['eyes'] = 'round'): ArtSpec => ({
  body,
  main,
  accent,
  dark,
  features,
  eyes,
});

// ---------------------------------------------------------------------------
// FOGO — agressividade, queimadura, explosões, ataques condicionais, risco/recompensa
// ---------------------------------------------------------------------------
const FIRE: SpeciesSpec[] = [
  {
    element: 'fire',
    roles: ['atacante'],
    base: {
      id: 'ignix', name: 'Ignix', flavor: 'Salamandra de brasa que deixa rastros ardentes por onde passa.',
      art: art('salamander', '#f2542d', '#ffc145', '#7a1f12', ['tail_flame', 'flame_crest']),
      cost: 6, primaryName: 'Língua de Brasa', primary: [dmg(9)],
      abilities: [
        sec('ignix.sec', 'Brasa Persistente', 2, [{ k: 'status', status: 'burn', target: 'target', magnitude: 1, turns: 1 }]),
        pas('ignix.pas', 'Fagulha', { on: 'match', element: 'any', minLine: 4 }, 2, [dmg(2)]),
      ],
    },
    evo: {
      id: 'infernox', name: 'Infernox', flavor: 'Senhor das brasas; suas chamas impedem feridas de fechar.',
      art: art('drake', '#d62828', '#ffb703', '#5c0f0f', ['wings', 'horns', 'tail_flame', 'flame_crest'], 'sharp'),
      cost: 6, primaryName: 'Rugido Infernal', primary: [dmg(12)],
      abilities: [
        sec('ignix.sec', 'Inferno Persistente', 2, [
          { k: 'status', status: 'burn', target: 'target', magnitude: 2, turns: 1 },
          { k: 'status', status: 'anti_heal', target: 'target', magnitude: 50, turns: 1 },
        ]),
        pas('ignix.pas', 'Fagulha Viva', { on: 'match', element: 'any', minLine: 4 }, 2, [dmg(3)]),
      ],
    },
  },
  {
    element: 'fire',
    roles: ['manipulador', 'atacante'],
    base: {
      id: 'magmuru', name: 'Magmuru', flavor: 'Bolota de magma que explode trechos do campo quando se irrita.',
      art: art('golem', '#e85d04', '#faa307', '#6a2c00', ['crystals'], 'sleepy'),
      cost: 7, primaryName: 'Punho de Magma', primary: [dmg(10)],
      // 2 de dano por gema própria (antes 1): a Erupção consome o próprio combustível (fogo) sem crédito; com 1/gema
      // o Magmuru venceu 44,1% (IC95 41,3–46,9%, n=1200, simulação focada). Ver docs/BALANCING.md.
      abilities: [
        sec('magmuru.sec', 'Erupção', 2, [{ k: 'destroy_region', w: 2, h: 2, select: 'densest_self', dmgPerSelfTile: 2 }]),
        pas('magmuru.pas', 'Crosta Quente', { on: 'match', element: 'earth', minLine: 3 }, 2, [{ k: 'shield', amount: 3, turns: 1 }]),
      ],
    },
    evo: {
      id: 'volcanor', name: 'Volcanor', flavor: 'Montanha viva; cada passo abre uma cratera.',
      art: art('golem', '#dc2f02', '#ffba08', '#370617', ['crystals', 'crown', 'spikes'], 'sharp'),
      cost: 7, primaryName: 'Pancada Vulcânica', primary: [dmg(13)],
      abilities: [
        sec('magmuru.sec', 'Grande Erupção', 2, [{ k: 'destroy_region', w: 3, h: 3, select: 'densest_self', dmgPerSelfTile: 2 }]),
        pas('magmuru.pas', 'Crosta Vulcânica', { on: 'match', element: 'earth', minLine: 3 }, 2, [{ k: 'shield', amount: 4, turns: 1 }]),
      ],
    },
  },
  {
    element: 'fire',
    roles: ['rapido', 'combador'],
    base: {
      id: 'emberpaw', name: 'Emberpaw', flavor: 'Filhote veloz que ataca de novo quando vê uma boa sequência de fogo.',
      art: art('cat', '#ff7b00', '#ffd166', '#6b2d00', ['ears', 'tail_flame']),
      cost: 4, primaryName: 'Arranhão Ígneo', primary: [dmg(6)],
      abilities: [
        sec('emberpaw.sec', 'Faísca Rápida', 2, [{ k: 'mana', amount: 1, to: 'self_monster' }]),
        pas('emberpaw.pas', 'Investida', { on: 'match', element: 'self', minLine: 4 }, 1, [dmg(4)]),
      ],
    },
    evo: {
      id: 'pyroclaw', name: 'Pyroclaw', flavor: 'Felino das cinzas; garras que cortam em brasa.',
      art: art('cat', '#e85d04', '#ffe066', '#4a1500', ['ears', 'claws', 'flame_crest', 'tail_flame'], 'sharp'),
      cost: 4, primaryName: 'Garra Solar', primary: [dmg(8)],
      abilities: [
        sec('emberpaw.sec', 'Faísca Solar', 2, [{ k: 'mana', amount: 2, to: 'self_monster' }]),
        pas('emberpaw.pas', 'Investida Feroz', { on: 'match', element: 'self', minLine: 4 }, 1, [dmg(6)]),
      ],
    },
  },
  {
    element: 'fire',
    roles: ['manipulador'],
    base: {
      id: 'flarelisk', name: 'Flarelisk', flavor: 'Lagarto que acende gemas próximas com o próprio sopro.',
      art: art('lizard', '#f94144', '#f9c74f', '#6d1a1b', ['spikes']),
      cost: 6, primaryName: 'Sopro Cintilante', primary: [dmg(9)],
      abilities: [
        sec('flarelisk.sec', 'Ignição', 2, [{ k: 'convert', count: 3, to: 'self_element', from: 'any_other' }]),
        pas('flarelisk.pas', 'Reflexo Solar', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 1, to: 'self_monster' }]),
      ],
    },
    evo: {
      id: 'solarlisk', name: 'Solarlisk', flavor: 'Basilisco coroado de luz solar.',
      art: art('lizard', '#ef233c', '#ffd60a', '#5a0b12', ['spikes', 'halo', 'crown'], 'sharp'),
      cost: 6, primaryName: 'Raio Solar', primary: [dmg(12)],
      abilities: [
        sec('flarelisk.sec', 'Ignição Solar', 2, [{ k: 'convert', count: 4, to: 'self_element', from: 'any_other' }]),
        pas('flarelisk.pas', 'Brilho Solar', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 2, to: 'self_monster' }]),
      ],
    },
  },
  {
    element: 'fire',
    roles: ['pesado', 'acumulador'],
    base: {
      id: 'cindrake', name: 'Cindrake', flavor: 'Dragãozinho que acumula calor antes de soltar um sopro devastador.',
      art: art('drake', '#bc4749', '#f4a261', '#3d1414', ['horns']),
      cost: 7, primaryName: 'Sopro de Cinzas', primary: [dmg(7, { perCharge: 5 })],
      abilities: [
        sec('cindrake.sec', 'Cinza Quente', 2, [{ k: 'status', status: 'burn', target: 'target', magnitude: 1, turns: 1 }]),
        pas('cindrake.pas', 'Fornalha', { on: 'match', element: 'self', minLine: 3 }, 1, [{ k: 'charges', amount: 1, max: 3 }]),
      ],
    },
    evo: {
      id: 'ashdragon', name: 'Ashdragon', flavor: 'Dragão ancestral de cinzas e paciência.',
      art: art('drake', '#9d0208', '#e76f51', '#250000', ['wings', 'horns', 'armor'], 'sharp'),
      cost: 7, primaryName: 'Cataclismo de Cinzas', primary: [dmg(9, { perCharge: 7 })],
      abilities: [
        sec('cindrake.sec', 'Cinza Ardente', 2, [{ k: 'status', status: 'burn', target: 'target', magnitude: 2, turns: 1 }]),
        pas('cindrake.pas', 'Fornalha Antiga', { on: 'match', element: 'self', minLine: 3 }, 1, [{ k: 'charges', amount: 1, max: 3 }]),
      ],
    },
  },
  {
    element: 'fire',
    roles: ['suporte', 'atacante'],
    base: {
      id: 'blazebun', name: 'Blazebun', flavor: 'Coelho festeiro que passa faíscas para o parceiro.',
      art: art('rabbit', '#ff6b35', '#ffd23f', '#73230e', ['long_ears', 'tail_flame']),
      cost: 5, primaryName: 'Chute Faiscante', primary: [dmg(7)],
      abilities: [
        sec('blazebun.sec', 'Faísca Amiga', 2, [{ k: 'mana', amount: 3, to: 'ally_monster' }]),
        pas('blazebun.pas', 'Colheita Quente', { on: 'match', element: 'fruit', minLine: 3 }, 2, [{ k: 'mana', amount: 1, to: 'ally_monster' }]),
      ],
    },
    evo: {
      id: 'inferabbit', name: 'Inferabbit', flavor: 'Lebre incandescente, sempre a um salto do combate.',
      art: art('rabbit', '#f3722c', '#ffe45e', '#5e1a07', ['long_ears', 'flame_crest', 'crown'], 'sharp'),
      cost: 5, primaryName: 'Salto Flamejante', primary: [dmg(10)],
      abilities: [
        sec('blazebun.sec', 'Fogueira Amiga', 2, [{ k: 'mana', amount: 4, to: 'ally_monster' }]),
        pas('blazebun.pas', 'Festa Quente', { on: 'match', element: 'fruit', minLine: 3 }, 2, [{ k: 'mana', amount: 2, to: 'ally_monster' }]),
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// ÁGUA — adaptação, conversão, manipulação, controle situacional, ataques com penalidade
// ---------------------------------------------------------------------------
const WATER: SpeciesSpec[] = [
  {
    element: 'water',
    roles: ['curandeiro', 'risco'],
    base: {
      id: 'bubblin', name: 'Bubblin', flavor: 'Bolinha de espuma que cura, mas fica exposta enquanto se recompõe.',
      art: art('blob', '#4cc9f0', '#bde0fe', '#1d3557', ['fins']),
      cost: 6, primaryName: 'Jato de Bolhas', primary: [dmg(9)],
      abilities: [
        sec('bubblin.sec', 'Maré Curativa', 2, [
          { k: 'heal', amount: 8 },
          { k: 'status', status: 'vulnerable', target: 'self', magnitude: 25, turns: 1 },
        ]),
        pas('bubblin.pas', 'Orvalho', { on: 'match', element: 'fruit', minLine: 3 }, 3, [{ k: 'heal', amount: 2 }]),
      ],
    },
    evo: {
      id: 'aquarion', name: 'Aquarion', flavor: 'Serpente das marés que cura com a força da correnteza.',
      art: art('serpent', '#3a86ff', '#a2d2ff', '#14213d', ['fins', 'crown']),
      cost: 6, primaryName: 'Torrente', primary: [dmg(12)],
      abilities: [
        sec('bubblin.sec', 'Maré Restauradora', 2, [
          { k: 'heal', amount: 10 },
          { k: 'status', status: 'vulnerable', target: 'self', magnitude: 25, turns: 1 },
        ]),
        pas('bubblin.pas', 'Orvalho Puro', { on: 'match', element: 'fruit', minLine: 3 }, 3, [{ k: 'heal', amount: 3 }]),
      ],
    },
  },
  {
    element: 'water',
    roles: ['atacante', 'inibidor'],
    base: {
      id: 'krakenit', name: 'Krakenit', flavor: 'Polvo travesso que surrupia frutas do rival.',
      art: art('octopus', '#4361ee', '#4cc9f0', '#1b1f5e', ['tentacles']),
      cost: 7, primaryName: 'Chicote de Tentáculo', primary: [dmg(11)],
      abilities: [
        sec('krakenit.sec', 'Pilhagem', 2, [{ k: 'steal_fruits', amount: 1 }]),
        pas('krakenit.pas', 'Tentáculo', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'drain_mana', amount: 1 }]),
      ],
    },
    evo: {
      id: 'abysskraken', name: 'Abysskraken', flavor: 'Colosso das fossas que arrasta tudo para o fundo.',
      art: art('octopus', '#3a0ca3', '#4895ef', '#10002b', ['tentacles', 'crown', 'armor'], 'sharp'),
      cost: 7, primaryName: 'Abraço Abissal', primary: [dmg(14)],
      abilities: [
        sec('krakenit.sec', 'Pilhagem Abissal', 2, [{ k: 'steal_fruits', amount: 2 }]),
        pas('krakenit.pas', 'Tentáculo Abissal', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'drain_mana', amount: 2 }]),
      ],
    },
  },
  {
    element: 'water',
    roles: ['defensor', 'atacante'],
    base: {
      id: 'mistfin', name: 'Mistfin', flavor: 'Peixe de névoa que amortece golpes logo depois de atacar.',
      art: art('fish', '#48cae4', '#caf0f8', '#023e8a', ['fins', 'mist']),
      cost: 6, primaryName: 'Lâmina de Névoa', primary: [dmg(9)],
      abilities: [
        sec('mistfin.sec', 'Véu de Névoa', 2, [{ k: 'status', status: 'mitigation', target: 'self', magnitude: 3, charges: 2, turns: 1 }]),
        pas('mistfin.pas', 'Bruma Fria', { on: 'damaged', minAmount: 8 }, 2, [{ k: 'shield', amount: 3, turns: 1 }]),
      ],
    },
    evo: {
      id: 'oceanveil', name: 'Oceanveil', flavor: 'Véu vivo do oceano; atravessá-lo cansa qualquer golpe.',
      art: art('fish', '#0096c7', '#ade8f4', '#03045e', ['fins', 'mist', 'halo']),
      cost: 6, primaryName: 'Corte Oceânico', primary: [dmg(12)],
      abilities: [
        sec('mistfin.sec', 'Véu Oceânico', 2, [{ k: 'status', status: 'mitigation', target: 'self', magnitude: 4, charges: 3, turns: 1 }]),
        pas('mistfin.pas', 'Bruma Densa', { on: 'damaged', minAmount: 8 }, 2, [{ k: 'shield', amount: 4, turns: 1 }]),
      ],
    },
  },
  {
    element: 'water',
    roles: ['manipulador', 'combador'],
    base: {
      id: 'droplet', name: 'Droplet', flavor: 'Gota inquieta que puxa uma linha inteira do tabuleiro.',
      art: art('droplet', '#00b4d8', '#90e0ef', '#03045e', []),
      cost: 6, primaryName: 'Gota Pesada', primary: [dmg(8)],
      abilities: [
        sec('droplet.sec', 'Correnteza', 2, [{ k: 'collect', shape: 'best_line' }]),
        pas('droplet.pas', 'Gota Rápida', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 1, to: 'self_monster' }]),
      ],
    },
    evo: {
      id: 'tsunamorph', name: 'Tsunamorph', flavor: 'Onda com vontade própria que prepara a próxima rebentação.',
      art: art('droplet', '#0077b6', '#48cae4', '#011f4b', ['crown', 'fins'], 'sharp'),
      cost: 6, primaryName: "Muralha d'Água", primary: [dmg(11)],
      abilities: [
        sec('droplet.sec', 'Correnteza Total', 2, [
          { k: 'collect', shape: 'best_line' },
          { k: 'convert', count: 2, to: 'self_element', from: 'any_other' },
        ]),
        pas('droplet.pas', 'Enxurrada', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 2, to: 'self_monster' }]),
      ],
    },
  },
  {
    element: 'water',
    roles: ['defensor'],
    base: {
      id: 'shelloo', name: 'Shelloo', flavor: 'Tartaruguinha que se fecha no casco quando apanha forte.',
      art: art('turtle', '#2a9d8f', '#8ecae6', '#14403b', ['shell']),
      cost: 5, primaryName: 'Casco Giratório', primary: [dmg(8)],
      abilities: [
        sec('shelloo.sec', 'Maré Protetora', 2, [{ k: 'heal', amount: 2 }]),
        pas('shelloo.pas', 'Carapaça Reflexa', { on: 'damaged', minAmount: 6 }, 2, [{ k: 'shield', amount: 6, turns: 1 }]),
      ],
    },
    evo: {
      id: 'tidalguard', name: 'Tidalguard', flavor: 'Guardião das marés; quem bate no casco leva o troco.',
      art: art('turtle', '#168aad', '#76c893', '#0b3d3a', ['shell', 'spikes', 'armor'], 'sharp'),
      cost: 5, primaryName: 'Investida das Marés', primary: [dmg(11)],
      abilities: [
        sec('shelloo.sec', 'Maré Calma', 2, [{ k: 'heal', amount: 3 }]),
        pas('shelloo.pas', 'Guarda das Marés', { on: 'damaged', minAmount: 6 }, 2, [
          { k: 'shield', amount: 8, turns: 1 },
          { k: 'retaliate', amount: 3 },
        ]),
      ],
    },
  },
  {
    element: 'water',
    roles: ['controlador'],
    base: {
      id: 'frostip', name: 'Frostip', flavor: 'Passarinho gélido que congela gemas com o bico.',
      art: art('bird', '#8ecae6', '#e0fbfc', '#264653', ['crystals']),
      cost: 6, primaryName: 'Bico Gélido', primary: [dmg(10)],
      abilities: [
        sec('frostip.sec', 'Geada', 2, [{ k: 'freeze', count: 3, turns: 1 }]),
        pas('frostip.pas', 'Frio Cortante', { on: 'match', element: 'water', minLine: 4 }, 2, [{ k: 'freeze', count: 1, turns: 1 }]),
      ],
    },
    evo: {
      id: 'glacior', name: 'Glacior', flavor: 'Ave glacial cujas asas cristalizam o campo.',
      art: art('bird', '#48cae4', '#ffffff', '#1d3557', ['wings', 'crystals', 'crown'], 'sharp'),
      cost: 6, primaryName: 'Nevasca', primary: [dmg(13)],
      abilities: [
        sec('frostip.sec', 'Era Glacial', 2, [{ k: 'freeze', count: 4, turns: 1 }]),
        pas('frostip.pas', 'Gelo Vivo', { on: 'match', element: 'water', minLine: 4 }, 2, [{ k: 'freeze', count: 2, turns: 1 }]),
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// TERRA — economia, frutas, cura, sustentação, defesa, cargas (sempre com pressão ofensiva)
// ---------------------------------------------------------------------------
const EARTH: SpeciesSpec[] = [
  {
    element: 'earth',
    roles: ['curandeiro', 'atacante'],
    base: {
      id: 'mossling', name: 'Mossling', flavor: 'Bolinho de musgo que se regenera devagar depois de atacar.',
      art: art('blob', '#6a994e', '#a7c957', '#283618', ['leaves'], 'sleepy'),
      cost: 6, primaryName: 'Chicote de Musgo', primary: [dmg(8)],
      abilities: [
        sec('mossling.sec', 'Brotar', 3, [{ k: 'status', status: 'regen', target: 'self', magnitude: 3, turns: 2 }]),
        pas('mossling.pas', 'Raiz Fértil', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'heal', amount: 2 }]),
      ],
    },
    evo: {
      id: 'elderroot', name: 'Elderroot', flavor: 'Árvore anciã com raízes que curam a terra e o dono.',
      art: art('golem', '#386641', '#a7c957', '#1b2a12', ['leaves', 'crown'], 'sleepy'),
      cost: 6, primaryName: 'Raiz Ancestral', primary: [dmg(11)],
      abilities: [
        sec('mossling.sec', 'Seiva Ancestral', 3, [{ k: 'status', status: 'regen', target: 'self', magnitude: 4, turns: 2 }]),
        pas('mossling.pas', 'Raiz Profunda', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'heal', amount: 3 }]),
      ],
    },
  },
  {
    element: 'earth',
    roles: ['defensor', 'pesado'],
    base: {
      id: 'pebblor', name: 'Pebblor', flavor: 'Pedrinha teimosa: ergue muralhas e quebra as dos outros.',
      art: art('golem', '#8d6e63', '#d7ccc8', '#3e2723', ['spikes']),
      cost: 6, primaryName: 'Pedrada', primary: [dmg(9, { bonusIfTarget: { status: 'any_buff', amount: 5 } })],
      abilities: [
        pas('pebblor.pas', 'Muralha', { on: 'turn_start' }, 2, [{ k: 'shield', amount: 5, turns: 2 }]),
        sec('pebblor.sec', 'Pele de Rocha', 2, [{ k: 'shield', amount: 3, turns: 1 }]),
      ],
    },
    evo: {
      id: 'titanrock', name: 'Titanrock', flavor: 'Titã de rocha viva, especialista em derrubar defesas.',
      art: art('golem', '#6d4c41', '#bcaaa4', '#1e110c', ['armor', 'crown', 'spikes'], 'sharp'),
      cost: 6, primaryName: 'Avalanche', primary: [dmg(12, { bonusIfTarget: { status: 'any_buff', amount: 7 } })],
      abilities: [
        pas('pebblor.pas', 'Muralha Titânica', { on: 'turn_start' }, 2, [{ k: 'shield', amount: 7, turns: 2 }]),
        sec('pebblor.sec', 'Pele de Granito', 2, [{ k: 'shield', amount: 4, turns: 1 }]),
      ],
    },
  },
  {
    element: 'earth',
    roles: ['defensor', 'atacante'],
    base: {
      id: 'thornip', name: 'Thornip', flavor: 'Lagartinho de espinhos que devolve parte da dor.',
      art: art('lizard', '#606c38', '#dda15e', '#283618', ['spikes', 'leaves']),
      cost: 6, primaryName: 'Espinhada', primary: [dmg(9)],
      abilities: [
        sec('thornip.sec', 'Espinhos', 2, [{ k: 'status', status: 'thorns', target: 'self', magnitude: 30, charges: 2, turns: 1 }]),
        pas('thornip.pas', 'Casca Dura', { on: 'damaged', minAmount: 7 }, 2, [{ k: 'retaliate', amount: 2 }]),
      ],
    },
    evo: {
      id: 'briarhorn', name: 'Briarhorn', flavor: 'Fera de sarça com chifres que punem quem se aproxima.',
      art: art('drake', '#4f772d', '#bc6c25', '#1f2a13', ['horns', 'spikes', 'leaves'], 'sharp'),
      cost: 6, primaryName: 'Chifrada Espinhosa', primary: [dmg(12)],
      abilities: [
        sec('thornip.sec', 'Couraça de Espinhos', 2, [{ k: 'status', status: 'thorns', target: 'self', magnitude: 40, charges: 2, turns: 1 }]),
        pas('thornip.pas', 'Casca Espinhosa', { on: 'damaged', minAmount: 7 }, 2, [{ k: 'retaliate', amount: 3 }]),
      ],
    },
  },
  {
    element: 'earth',
    roles: ['economia', 'suporte'],
    base: {
      id: 'sproutle', name: 'Sproutle', flavor: 'Brotinho que faz frutas aparecerem depois de cada ataque.',
      art: art('sprout', '#80b918', '#ff8fab', '#2b4a0b', ['leaves']),
      cost: 6, primaryName: 'Semente Veloz', primary: [dmg(8)],
      abilities: [
        sec('sproutle.sec', 'Colheita', 2, [{ k: 'fruits', amount: 2 }]),
        pas('sproutle.pas', 'Pomar', { on: 'match', element: 'earth', minLine: 4 }, 3, [{ k: 'fruits', amount: 1 }]),
      ],
    },
    evo: {
      id: 'arborion', name: 'Arborion', flavor: 'Guardião do pomar, generoso e de galhos pesados.',
      art: art('golem', '#55a630', '#ff8fab', '#1e3a0b', ['leaves', 'halo']),
      cost: 6, primaryName: 'Galho Açoitante', primary: [dmg(11)],
      abilities: [
        sec('sproutle.sec', 'Colheita Farta', 2, [{ k: 'fruits', amount: 3 }]),
        pas('sproutle.pas', 'Pomar Farto', { on: 'match', element: 'earth', minLine: 4 }, 2, [{ k: 'fruits', amount: 1 }]),
      ],
    },
  },
  {
    element: 'earth',
    roles: ['manipulador', 'inibidor'],
    base: {
      id: 'mudmunch', name: 'Mudmunch', flavor: 'Comilão de lama que transforma gemas rivais em terra.',
      art: art('blob', '#a0522d', '#c8a165', '#3b1f0e', ['claws']),
      cost: 6, primaryName: 'Bocada de Lama', primary: [dmg(9)],
      abilities: [
        sec('mudmunch.sec', 'Lamaçal', 2, [{ k: 'convert', count: 3, to: 'self_element', from: 'target_elements' }]),
        pas('mudmunch.pas', 'Lama Grudenta', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'drain_mana', amount: 1 }]),
      ],
    },
    evo: {
      id: 'terragolem', name: 'Terragolem', flavor: 'Golem que remodela o campo a cada passo.',
      art: art('golem', '#8b5a2b', '#d4a373', '#2b1608', ['armor', 'claws'], 'sharp'),
      cost: 6, primaryName: 'Terremoto', primary: [dmg(12)],
      abilities: [
        sec('mudmunch.sec', 'Grande Lamaçal', 2, [{ k: 'convert', count: 4, to: 'self_element', from: 'target_elements' }]),
        pas('mudmunch.pas', 'Pântano', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'drain_mana', amount: 2 }]),
      ],
    },
  },
  {
    element: 'earth',
    roles: ['marcador', 'atacante'],
    base: {
      id: 'fungaloo', name: 'Fungaloo', flavor: 'Cogumelo que espalha esporos e depois os detona.',
      art: art('mushroom', '#9c6644', '#e5989b', '#3d2314', ['cap'], 'sleepy'),
      cost: 6, primaryName: 'Nuvem de Esporos', primary: [dmg(9, { perMarker: { marker: 'spore', amount: 2 } })],
      abilities: [
        sec('fungaloo.sec', 'Esporos', 1, [{ k: 'plant', marker: 'spore', count: 3, turns: 3 }]),
        pas('fungaloo.pas', 'Micélio', { on: 'match', element: 'fruit', minLine: 3 }, 2, [{ k: 'plant', marker: 'spore', count: 1, turns: 2 }]),
      ],
    },
    evo: {
      id: 'mycorrex', name: 'Mycorrex', flavor: 'Rei do micélio; seus esporos envenenam.',
      art: art('mushroom', '#7f4f24', '#b5179e', '#2a160a', ['cap', 'crown', 'spikes'], 'sharp'),
      cost: 6, primaryName: 'Micélio Voraz', primary: [dmg(11, { perMarker: { marker: 'spore', amount: 3 } })],
      abilities: [
        sec('fungaloo.sec', 'Esporos Tóxicos', 2, [
          { k: 'plant', marker: 'spore', count: 4, turns: 3 },
          { k: 'status', status: 'poison', target: 'target', magnitude: 2, turns: 2 },
        ]),
        pas('fungaloo.pas', 'Micélio Vivo', { on: 'match', element: 'fruit', minLine: 3 }, 2, [{ k: 'plant', marker: 'spore', count: 2, turns: 2 }]),
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// ELÉTRICO — velocidade, ações extras, coleta de regiões, cadeias, aleatoriedade controlada
// ---------------------------------------------------------------------------
const ELECTRIC: SpeciesSpec[] = [
  {
    element: 'electric',
    roles: ['atacante', 'combador'],
    base: {
      id: 'sparkyx', name: 'Sparkyx', flavor: 'Morceguinho de faíscas que golpeia em sequência.',
      art: art('bat', '#ffd60a', '#fff3b0', '#5c4d00', ['bolts']),
      cost: 6, primaryName: 'Faíscas em Cadeia', primary: [dmg(3, { hits: 3 })],
      // Linha de 4 (antes 5): na simulação smoke a linha de 5 disparou ~0,02 vez/partida (passiva morta). Golpes em sequência.
      abilities: [
        sec('sparkyx.sec', 'Descarga Leve', 2, [{ k: 'mana', amount: 1, to: 'ally_monster' }]),
        pas('sparkyx.pas', 'Arco Voltaico', { on: 'match', element: 'self', minLine: 4 }, 1, [dmg(2, { hits: 2 })]),
      ],
    },
    evo: {
      id: 'thunderix', name: 'Thunderix', flavor: 'Ave-trovão cujos raios saltam de alvo em alvo.',
      art: art('bird', '#ffc300', '#fffacd', '#4d3b00', ['wings', 'bolts', 'crown'], 'sharp'),
      cost: 7, primaryName: 'Tempestade em Cadeia', primary: [dmg(4, { hits: 4 })],
      abilities: [
        sec('sparkyx.sec', 'Descarga Viva', 2, [{ k: 'mana', amount: 2, to: 'ally_monster' }]),
        pas('sparkyx.pas', 'Arco Trovejante', { on: 'match', element: 'self', minLine: 4 }, 1, [dmg(3, { hits: 2 })]),
      ],
    },
  },
  {
    element: 'electric',
    roles: ['suporte', 'rapido'],
    base: {
      id: 'voltik', name: 'Voltik', flavor: 'Orbe zumbidor que acelera o próprio time.',
      art: art('orb', '#fee440', '#fff', '#5a4a00', ['antenna', 'bolts']),
      cost: 7, primaryName: 'Pulso', primary: [dmg(9)],
      abilities: [
        sec('voltik.sec', 'Sobrecarga', 3, [{ k: 'extra_action', amount: 1 }]),
        pas('voltik.pas', 'Indução', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'mana', amount: 1, to: 'ally_monster' }]),
      ],
    },
    evo: {
      id: 'stormagon', name: 'Stormagon', flavor: 'Dragão de tempestade que não dá tempo ao rival.',
      art: art('drake', '#f9c74f', '#90e0ef', '#3a3000', ['wings', 'bolts', 'horns'], 'sharp'),
      cost: 7, primaryName: 'Descarga Tempestuosa', primary: [dmg(12)],
      abilities: [
        sec('voltik.sec', 'Sobrecarga Tempestuosa', 2, [{ k: 'extra_action', amount: 1 }]),
        pas('voltik.pas', 'Indução Alta', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'mana', amount: 2, to: 'ally_monster' }]),
      ],
    },
  },
  {
    element: 'electric',
    roles: ['rapido', 'manipulador'],
    base: {
      id: 'zappit', name: 'Zappit', flavor: 'Coelho elétrico que limpa um quadrado do campo num pulo.',
      art: art('rabbit', '#ffea00', '#ffffff', '#544a00', ['long_ears', 'bolts']),
      cost: 5, primaryName: 'Coice Elétrico', primary: [dmg(7)],
      abilities: [
        sec('zappit.sec', 'Descarga', 2, [{ k: 'collect', shape: 'region', w: 2, h: 2 }]),
        pas('zappit.pas', 'Chispa', { on: 'cascade', minDepth: 2 }, 2, [dmg(2)]),
      ],
    },
    evo: {
      id: 'boltrabbit', name: 'Boltrabbit', flavor: 'Lebre-relâmpago blindada.',
      art: art('rabbit', '#ffd000', '#fff8dc', '#3f3600', ['long_ears', 'bolts', 'armor'], 'sharp'),
      cost: 5, primaryName: 'Raio Saltitante', primary: [dmg(9)],
      abilities: [
        sec('zappit.sec', 'Grande Descarga', 2, [{ k: 'collect', shape: 'region', w: 3, h: 2 }]),
        pas('zappit.pas', 'Chispa Veloz', { on: 'cascade', minDepth: 2 }, 2, [dmg(3)]),
      ],
    },
  },
  {
    element: 'electric',
    roles: ['combador', 'atacante'],
    base: {
      id: 'electroo', name: 'Electroo', flavor: 'Gelatina condutora que se carrega com cascatas.',
      art: art('blob', '#fcbf49', '#fff1c1', '#5a3d00', ['antenna']),
      cost: 6, primaryName: 'Choque', primary: [dmg(9)],
      abilities: [
        sec('electroo.sec', 'Pulso Estático', 2, [{ k: 'drain_mana', amount: 1 }]),
        pas('electroo.pas', 'Circuito', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'status', status: 'amplify', target: 'self', magnitude: 5, turns: 1 }]),
      ],
    },
    evo: {
      id: 'ampstrike', name: 'Ampstrike', flavor: 'Golem amplificador que transforma combos em golpes.',
      art: art('golem', '#f77f00', '#fcbf49', '#3d2100', ['antenna', 'armor', 'bolts'], 'sharp'),
      cost: 6, primaryName: 'Golpe Amplificado', primary: [dmg(12)],
      abilities: [
        sec('electroo.sec', 'Pulso Forte', 2, [{ k: 'drain_mana', amount: 2 }]),
        pas('electroo.pas', 'Circuito Fechado', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'status', status: 'amplify', target: 'self', magnitude: 7, turns: 1 }]),
      ],
    },
  },
  {
    element: 'electric',
    roles: ['risco', 'atacante'],
    base: {
      id: 'nimbus', name: 'Nimbus', flavor: 'Nuvenzinha imprevisível: às vezes chuvisco, às vezes trovão.',
      art: art('ghost', '#e9ecef', '#ffd60a', '#495057', ['mist', 'bolts'], 'sleepy'),
      cost: 6, primaryName: 'Raio Errante', primary: [dmg(10, { randomRange: [6, 14] })],
      abilities: [
        sec('nimbus.sec', 'Estática', 2, [{ k: 'chance', p: 0.5, then: [{ k: 'mana', amount: 3, to: 'self_monster' }] }]),
        pas('nimbus.pas', 'Nuvem Carregada', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'mana', amount: 1, to: 'self_monster' }]),
      ],
    },
    evo: {
      id: 'tempestral', name: 'Tempestral', flavor: 'Tempestade viva coroada de relâmpagos.',
      art: art('ghost', '#adb5bd', '#ffea00', '#212529', ['mist', 'bolts', 'crown'], 'sharp'),
      cost: 6, primaryName: 'Fúria Celeste', primary: [dmg(14, { randomRange: [9, 19] })],
      abilities: [
        sec('nimbus.sec', 'Estática Celeste', 2, [{ k: 'chance', p: 0.6, then: [{ k: 'mana', amount: 3, to: 'self_monster' }] }]),
        pas('nimbus.pas', 'Tempestade Viva', { on: 'match', element: 'water', minLine: 3 }, 2, [{ k: 'mana', amount: 2, to: 'self_monster' }]),
      ],
    },
  },
  {
    element: 'electric',
    roles: ['acumulador', 'defensor'],
    base: {
      id: 'coilit', name: 'Coilit', flavor: 'Serpente-bobina que armazena a energia dos golpes que recebe.',
      art: art('serpent', '#f4d35e', '#ee964b', '#4a3b00', ['coil']),
      cost: 6, primaryName: 'Bote Elétrico', primary: [dmg(6, { perCharge: 4 })],
      abilities: [
        sec('coilit.sec', 'Escudo Magnético', 2, [{ k: 'shield', amount: 3, turns: 1 }]),
        pas('coilit.pas', 'Bobina', { on: 'damaged', minAmount: 1 }, 1, [{ k: 'charges', amount: 1, max: 3 }]),
      ],
    },
    evo: {
      id: 'teslorex', name: 'Teslorex', flavor: 'Rei-bobina: quem o atinge leva choque.',
      art: art('serpent', '#ffba08', '#faa307', '#3f2b00', ['coil', 'bolts', 'crown'], 'sharp'),
      cost: 6, primaryName: 'Descarga Tesla', primary: [dmg(8, { perCharge: 5 })],
      abilities: [
        sec('coilit.sec', 'Campo Magnético', 2, [{ k: 'shield', amount: 4, turns: 1 }]),
        pas('coilit.pas', 'Bobina de Tesla', { on: 'damaged', minAmount: 1 }, 1, [
          { k: 'charges', amount: 1, max: 3 },
          { k: 'retaliate', amount: 3 },
        ]),
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// PSÍQUICO — controle, maldições, drenagem, roubo, confusão (sem CC permanente)
// ---------------------------------------------------------------------------
const PSYCHIC: SpeciesSpec[] = [
  {
    element: 'psychic',
    roles: ['inibidor', 'atacante'],
    base: {
      id: 'mindle', name: 'Mindle', flavor: 'Orbe pensante que suga a mana alheia.',
      art: art('orb', '#9d4edd', '#e0aaff', '#240046', ['third_eye']),
      cost: 7, primaryName: 'Pontada Mental', primary: [dmg(9)],
      abilities: [
        sec('mindle.sec', 'Sifão Mental', 2, [{ k: 'drain_mana', amount: 2 }]),
        pas('mindle.pas', 'Foco Mental', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'mana', amount: 1, to: 'self_monster' }]),
      ],
    },
    evo: {
      id: 'cerebron', name: 'Cerebron', flavor: 'Mente suprema que desfaz proteções com um pensamento.',
      art: art('orb', '#7b2cbf', '#c77dff', '#10002b', ['third_eye', 'halo', 'crown'], 'triple'),
      cost: 7, primaryName: 'Colapso Mental', primary: [dmg(12)],
      abilities: [
        sec('mindle.sec', 'Sifão Total', 2, [
          { k: 'drain_mana', amount: 3 },
          { k: 'purify_target_buffs', count: 1 },
        ]),
        pas('mindle.pas', 'Foco Pleno', { on: 'match', element: 'any', minLine: 4 }, 2, [{ k: 'mana', amount: 2, to: 'self_monster' }]),
      ],
    },
  },
  {
    element: 'psychic',
    roles: ['controlador', 'atacante'],
    base: {
      id: 'phantix', name: 'Phantix', flavor: 'Fantasminha que amaldiçoa e depois cobra a conta.',
      art: art('ghost', '#b5179e', '#f72585', '#3c0d3a', ['mist']),
      cost: 6, primaryName: 'Toque Fantasma', primary: [dmg(8, { bonusIfTarget: { status: 'curse', amount: 5 } })],
      abilities: [
        sec('phantix.sec', 'Maldição', 2, [{ k: 'status', status: 'curse', target: 'target', magnitude: 20, turns: 1 }]),
        pas('phantix.pas', 'Sombra Fria', { on: 'damaged', minAmount: 8 }, 2, [{ k: 'drain_mana', amount: 1 }]),
      ],
    },
    evo: {
      id: 'spectragon', name: 'Spectragon', flavor: 'Dragão espectral, terror das almas amaldiçoadas.',
      art: art('ghost', '#7209b7', '#f72585', '#1a0026', ['mist', 'horns', 'wings'], 'sharp'),
      cost: 6, primaryName: 'Lamento Espectral', primary: [dmg(11, { bonusIfTarget: { status: 'curse', amount: 7 } })],
      abilities: [
        sec('phantix.sec', 'Maldição Antiga', 2, [{ k: 'status', status: 'curse', target: 'target', magnitude: 25, turns: 1 }]),
        pas('phantix.pas', 'Sombra Densa', { on: 'damaged', minAmount: 8 }, 2, [{ k: 'drain_mana', amount: 2 }]),
      ],
    },
  },
  {
    element: 'psychic',
    roles: ['controlador'],
    base: {
      id: 'dreamlet', name: 'Dreamlet', flavor: 'Morceguinho sonolento cuja canção rouba uma jogada.',
      art: art('bat', '#c77dff', '#ffd6ff', '#3c096c', ['halo'], 'sleepy'),
      cost: 7, primaryName: 'Canção de Ninar', primary: [dmg(7)],
      abilities: [
        sec('dreamlet.sec', 'Sono Leve', 3, [{ k: 'status', status: 'action_loss', target: 'target', magnitude: 1, turns: 1 }]),
        pas('dreamlet.pas', 'Sonho Sereno', { on: 'match', element: 'fruit', minLine: 3 }, 3, [{ k: 'shield', amount: 3, turns: 1 }]),
      ],
    },
    evo: {
      id: 'hypnox', name: 'Hypnox', flavor: 'Senhor dos pesadelos; silencia e adormece.',
      art: art('bat', '#9d4edd', '#ff99c8', '#240046', ['wings', 'third_eye'], 'triple'),
      cost: 7, primaryName: 'Hipnose', primary: [dmg(10)],
      abilities: [
        sec('dreamlet.sec', 'Sono Profundo', 4, [
          { k: 'status', status: 'action_loss', target: 'target', magnitude: 1, turns: 1 },
          { k: 'status', status: 'silence', target: 'target', magnitude: 1, turns: 1 },
        ]),
        pas('dreamlet.pas', 'Sonho Lúcido', { on: 'match', element: 'fruit', minLine: 3 }, 3, [{ k: 'shield', amount: 4, turns: 1 }]),
      ],
    },
  },
  {
    element: 'psychic',
    roles: ['manipulador', 'suporte'],
    base: {
      id: 'orbiton', name: 'Orbiton', flavor: 'Satélite psíquico que alinha gemas para o parceiro.',
      art: art('orb', '#8338ec', '#ffbe0b', '#2a0a5e', ['stars']),
      cost: 6, primaryName: 'Pulso Orbital', primary: [dmg(9)],
      abilities: [
        sec('orbiton.sec', 'Órbita', 2, [{ k: 'convert', count: 3, to: 'ally_element', from: 'any_other' }]),
        pas('orbiton.pas', 'Gravidade', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 1, to: 'ally_monster' }]),
      ],
    },
    evo: {
      id: 'cosmoracle', name: 'Cosmoracle', flavor: 'Oráculo cósmico que lê e reescreve o tabuleiro.',
      art: art('orb', '#5a189a', '#ffd60a', '#1b0536', ['stars', 'halo', 'crown'], 'triple'),
      cost: 6, primaryName: 'Oráculo Cósmico', primary: [dmg(12)],
      abilities: [
        sec('orbiton.sec', 'Alinhamento Astral', 2, [
          { k: 'convert', count: 2, to: 'ally_element', from: 'any_other' },
          { k: 'convert', count: 2, to: 'self_element', from: 'any_other' },
        ]),
        pas('orbiton.pas', 'Órbita Estável', { on: 'cascade', minDepth: 2 }, 2, [{ k: 'mana', amount: 2, to: 'ally_monster' }]),
      ],
    },
  },
  {
    element: 'psychic',
    roles: ['defensor', 'atacante'],
    base: {
      id: 'illusip', name: 'Illusip', flavor: 'Gatinho de ilusões: o golpe acerta uma cópia.',
      art: art('cat', '#e0aaff', '#7b2cbf', '#3c096c', ['ears', 'third_eye']),
      cost: 6, primaryName: 'Golpe Ilusório', primary: [dmg(9)],
      abilities: [
        sec('illusip.sec', 'Duplo Ilusório', 3, [{ k: 'status', status: 'evasion', target: 'self', magnitude: 1, charges: 1, turns: 1 }]),
        pas('illusip.pas', 'Reflexo', { on: 'match', element: 'psychic', minLine: 4 }, 2, [{ k: 'shield', amount: 3, turns: 1 }]),
      ],
    },
    evo: {
      id: 'miragion', name: 'Miragion', flavor: 'Felino-miragem que nunca está onde parece.',
      art: art('cat', '#c77dff', '#4cc9f0', '#240046', ['ears', 'third_eye', 'wings', 'mist'], 'sharp'),
      cost: 6, primaryName: 'Miragem Cortante', primary: [dmg(12)],
      abilities: [
        sec('illusip.sec', 'Miragem', 2, [{ k: 'status', status: 'evasion', target: 'self', magnitude: 1, charges: 1, turns: 1 }]),
        pas('illusip.pas', 'Reflexo Astral', { on: 'match', element: 'psychic', minLine: 4 }, 2, [{ k: 'shield', amount: 4, turns: 1 }]),
      ],
    },
  },
  {
    element: 'psychic',
    roles: ['inibidor', 'controlador'],
    base: {
      id: 'voidling', name: 'Voidling', flavor: 'Pedacinho do vazio que apaga a mana do rival.',
      art: art('blob', '#3c096c', '#9d4edd', '#10002b', ['stars'], 'single'),
      cost: 7, primaryName: 'Pulso do Vazio', primary: [dmg(8)],
      abilities: [
        sec('voidling.sec', 'Vazio', 3, [{ k: 'status', status: 'mana_block', target: 'target', magnitude: 1, turns: 1 }]),
        pas('voidling.pas', 'Eco do Vazio', { on: 'match', element: 'any', minLine: 4 }, 2, [dmg(2)]),
      ],
    },
    evo: {
      id: 'astravoid', name: 'Astravoid', flavor: 'Buraco negro com fome de recursos.',
      art: art('serpent', '#240046', '#c77dff', '#05000f', ['stars', 'halo'], 'single'),
      cost: 7, primaryName: 'Colapso Estelar', primary: [dmg(11)],
      abilities: [
        sec('voidling.sec', 'Vazio Estelar', 3, [
          { k: 'status', status: 'mana_block', target: 'target', magnitude: 1, turns: 1 },
          { k: 'steal_fruits', amount: 1 },
        ]),
        pas('voidling.pas', 'Eco Profundo', { on: 'match', element: 'any', minLine: 4 }, 2, [dmg(3)]),
      ],
    },
  },
];

export const ALL_SPECIES: SpeciesSpec[] = [...FIRE, ...WATER, ...EARTH, ...ELECTRIC, ...PSYCHIC];

export const CATALOG: Catalog = buildCatalog(CATALOG_VERSION, ALL_SPECIES.flatMap(species));
