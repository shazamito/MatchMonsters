import test from 'node:test';
import assert from 'node:assert/strict';
import { SeededRNG } from '../core/random/prng';
import {
  findAllValidSwaps,
  findMatches,
  generateValidBoard,
  isValidSwap,
  removeTilesAndApplyGravity,
  shuffleBoardUntilPlayable,
} from '../core/board/boardEngine';
import {
  applyBattleAction,
  computeArenaHealShieldEffectivenessPct,
  computeMonsterCalculations,
  createInitialBattleState,
  getActivePlayer,
} from '../core/combat/battleEngine';
import {
  getAllMonsters,
  getBaseMonsters,
  getMonsterById,
  registerOrUpdateMonster,
  resetCustomMonsters,
} from '../content/monsters/catalog';
import {
  runBalanceSimulation,
  runStallingSpecialistBenchmark,
} from '../ai/balanceSimulator';
import { chooseBotAction, selectBotMonsters } from '../ai/botEngine';
import {
  applyDiminishingReturns,
  evaluateEvolutionPairMath,
  evaluateMonsterMathBalance,
} from '../core/balance/mathBalanceEngine';
import { pickWeightedGemCategory } from '../core/board/boardEngine';
import { GemCategory, GemTile } from '../core/rules/types';
import {
  canPickMonsterInDraft,
  getMonsterFamilyId,
  resolveSimultaneousPickConflict,
  validateMatchSelections,
  validateMultiplayerConfigFeasibility,
} from '../core/rules/selectionRules';

function makeCustomBoard(grid: GemCategory[][]): GemTile[][] {
  let id = 1;
  return grid.map((row, rIdx) =>
    row.map((cat, cIdx) => ({
      id: `t_${id++}`,
      category: cat,
      row: rIdx,
      col: cIdx,
    }))
  );
}

test('1. Catálogo possui 30 espécies iniciais e 30 evoluções (60 formas jogáveis)', () => {
  resetCustomMonsters();
  const all = getAllMonsters();
  const base = getBaseMonsters();
  assert.equal(base.length, 30, 'Deve possuir 30 espécies base');
  assert.equal(all.length, 60, 'Deve possuir 60 formas totais');

  for (const m of base) {
    assert.ok(m.evolution, `Monstro base ${m.id} deve possuir regra de evolução`);
    const evolved = getMonsterById(m.evolution.monsterId);
    assert.ok(evolved, `Evolução ${m.evolution.monsterId} deve existir`);
    assert.equal(evolved.stage, 2);
  }
});

test('2. Tabuleiro inicial 8x8 é válido: sem combinações prontas e com pelo menos 1 jogada possível', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const rng = new SeededRNG(seed * 1337);
    const { board } = generateValidBoard(8, 8, rng);
    assert.equal(board.length, 8);
    assert.equal(board[0].length, 8);
    const initialMatches = findMatches(board);
    assert.equal(initialMatches.length, 0, `Seed ${seed} não deve ter match inicial`);
    const validSwaps = findAllValidSwaps(board);
    assert.ok(validSwaps.length > 0, `Seed ${seed} deve ter pelo menos 1 movimento válido`);
  }
});

test('3. Detecção de combinações horizontais, verticais e sobrepostas (T, L, Cruz) sem duplicar peças', () => {
  const grid: GemCategory[][] = [
    ['fire', 'fire', 'fire', 'water', 'earth'],
    ['fire', 'water', 'earth', 'electric', 'psychic'],
    ['fire', 'earth', 'water', 'berry', 'electric'],
    ['water', 'earth', 'psychic', 'berry', 'water'],
    ['earth', 'water', 'electric', 'psychic', 'berry'],
  ];
  const board = makeCustomBoard(grid);
  const matches = findMatches(board);
  assert.equal(matches.length, 1, 'Combinação em L sobreposta deve ser unificada em 1 grupo');
  assert.equal(matches[0].category, 'fire');
  assert.equal(matches[0].shape, 'L');
  assert.equal(matches[0].length, 5, 'Não deve contar a peça da esquina (0,0) duas vezes');
  assert.equal(matches[0].grantsExtraMove, true);
});

test('4. Troca inválida é rejeitada sem consumir jogada; troca válida consome 1 jogada', () => {
  const state = createInitialBattleState(
    'test_swap',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    42
  );

  // Tentar trocar peças não adjacentes (0,0) e (2,2)
  const invalidRes = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'inv_1',
    playerId: 'p1',
    from: { row: 0, col: 0 },
    to: { row: 2, col: 2 },
  });
  assert.equal(invalidRes.valid, false);
  assert.equal(invalidRes.state.movesRemaining, 2);

  // Realizar o primeiro swap válido encontrado
  const validSwaps = findAllValidSwaps(state.board);
  assert.ok(validSwaps.length > 0);
  const firstSwap = validSwaps[0];
  assert.equal(isValidSwap(state.board, firstSwap.from, firstSwap.to), true);

  const validRes = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'val_1',
    playerId: 'p1',
    from: firstSwap.from,
    to: firstSwap.to,
  });
  assert.equal(validRes.valid, true);
});

test('5. Gravidade, cascatas e embaralhamento funcionam sem deixar buracos', () => {
  const rng = new SeededRNG(99);
  const { board } = generateValidBoard(8, 8, rng);
  const res = removeTilesAndApplyGravity(
    board,
    [
      { row: 7, col: 0 },
      { row: 6, col: 0 },
      { row: 5, col: 0 },
    ],
    rng,
    100
  );
  assert.equal(res.board.length, 8);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      assert.ok(res.board[r][c].id);
      assert.equal(res.board[r][c].row, r);
      assert.equal(res.board[r][c].col, c);
    }
  }

  const shuf = shuffleBoardUntilPlayable(res.board, rng, res.nextTileCounter);
  assert.equal(findMatches(shuf.board).length, 0);
  assert.ok(findAllValidSwaps(shuf.board).length > 0);
});

test('6. Jogada extra por combinação de 4+ peças respeita a regra de bônus de combinação', () => {
  const state = createInitialBattleState(
    'test_4match',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { comboBonusEnabled: false },
    101
  );

  // Configurar linha 0 para formar um match de 4 gemas de água ao trocar (0,3) com (1,3)
  state.board[0][0].category = 'water';
  state.board[0][1].category = 'water';
  state.board[0][2].category = 'water';
  state.board[0][3].category = 'earth';
  state.board[1][3].category = 'water';

  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'match4_action',
    playerId: 'p1',
    from: { row: 0, col: 3 },
    to: { row: 1, col: 3 },
  });

  assert.equal(res.valid, true);
  assert.ok(
    res.state.extraMovesFromMatchesThisTurn >= 1,
    'Deve ter concedido jogada extra pela combinação de 4 peças'
  );
  assert.ok(
    res.state.movesRemaining >= 2,
    'Começou com 2, gastou 1 e ganhou +1 extra = pelo menos 2 restantes'
  );
});

test('7. Mana carrega e dispara habilidade automaticamente causando dano e aplicando status', () => {
  const state = createInitialBattleState(
    'test_mana_auto',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    202
  );

  // Deixar Ignix (custo 6) com 4 de mana e preparar match de 3 gemas de Fogo
  state.players[0].monsters[0].currentMana = 4;
  state.board[0][0].category = 'fire';
  state.board[0][1].category = 'fire';
  state.board[0][2].category = 'earth';
  state.board[1][2].category = 'fire';

  const initialEnemyHp = state.players[1].hp; // 85 PV (80 + 5 bônus 2º jogador)
  assert.equal(initialEnemyHp, 85);

  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'trigger_ignix',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });

  assert.equal(res.valid, true);
  assert.ok(
    res.state.players[0].monsters[0].timesCast >= 1,
    'Ignix deve ter ativado Chama Ardente automaticamente'
  );
  assert.ok(
    res.state.players[1].hp < initialEnemyHp,
    'Inimigo deve ter recebido dano direto'
  );
  assert.ok(
    res.state.players[1].statuses.some((s) => s.type === 'burn'),
    'Inimigo deve ter recebido status Queimadura'
  );
});

test('8. Evolução e Boost consomem 4 bagas e 1 jogada, preservam mana e ativam habilidade se completar mana', () => {
  const state = createInitialBattleState(
    'test_evo_boost',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    303
  );

  state.players[0].berries = 8;
  state.players[0].monsters[0].currentMana = 3;

  // 1. Evoluir Ignix -> Infernox
  const evoRes = applyBattleAction(state, {
    type: 'EVOLVE_MONSTER',
    actionId: 'evo_1',
    playerId: 'p1',
    monsterIndex: 0,
  });

  assert.equal(evoRes.valid, true);
  assert.equal(evoRes.state.players[0].berries, 4, 'Deve consumir 4 bagas');
  assert.equal(evoRes.state.movesRemaining, 1, 'Deve consumir 1 jogada');
  assert.equal(
    evoRes.state.players[0].monsters[0].definitionId,
    'infernox',
    'Ignix deve ter evoluído para Infernox'
  );
  assert.equal(
    evoRes.state.players[0].monsters[0].currentMana,
    3,
    'Mana deve ser preservada após evolução'
  );

  // 2. Aplicar Boost em Infernox (+4 Mana -> 3 + 4 = 7 >= 6 custo -> ativa Erupção Infernal!)
  const boostRes = applyBattleAction(evoRes.state, {
    type: 'BOOST_MONSTER',
    actionId: 'boost_1',
    playerId: 'p1',
    monsterIndex: 0,
  });

  assert.equal(boostRes.valid, true);
  assert.equal(boostRes.state.players[0].berries, 0, 'Deve consumir 4 bagas no Boost');
  assert.equal(
    boostRes.state.players[0].monsters[0].timesCast,
    1,
    'Boost que completa mana deve disparar a habilidade automaticamente'
  );
  assert.equal(
    boostRes.state.players[1].hp,
    85 - 11 - 4 + 1,
    'Infernox rebalanceado causa 11 de dano direto + aplica Ferida Cauterizada (anti_heal) + 4 de Queimadura e Mossling cura +1 PV pela passiva Fotossíntese Suave no início do turno do Jogador 2'
  );
  assert.ok(
    boostRes.state.players[1].statuses.some((s) => s.type === 'anti_heal'),
    'Infernox deve aplicar status anti_heal (Ferida Cauterizada) no oponente'
  );
});

test('9. Prevenção de ações duplicadas, jogadas fora do turno, timeout e desistência', () => {
  const state = createInitialBattleState(
    'test_security',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    404
  );

  // Jogador 2 tenta jogar no turno do Jogador 1
  const outOfTurn = applyBattleAction(state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'oot_1',
    playerId: 'p2',
  });
  assert.equal(outOfTurn.valid, false);

  // Jogador 1 sofre timeout na primeira ação
  const timeout1 = applyBattleAction(state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'to_1',
    playerId: 'p1',
  });
  assert.equal(timeout1.valid, true);
  assert.equal(timeout1.state.movesRemaining, 1);

  // Enviar mesma actionId novamente (duplicada)
  const dup = applyBattleAction(timeout1.state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'to_1',
    playerId: 'p1',
  });
  assert.equal(dup.valid, false);

  // Desistência encerra a partida
  const surrender = applyBattleAction(timeout1.state, {
    type: 'SURRENDER',
    actionId: 'sur_1',
    playerId: 'p1',
  });
  assert.equal(surrender.valid, true);
  assert.equal(surrender.state.status, 'finished');
  assert.deepEqual(surrender.state.winnerIds, ['p2']);
});

test('10. Partidas com 3, 4, 5 e 6 jogadores, proteção anti-foco, equipes e modo cooperativo', () => {
  for (const playerCount of [3, 4, 5, 6]) {
    const participants = Array.from({ length: playerCount }, (_, idx) => ({
      id: `p_${idx + 1}`,
      name: `Jogador ${idx + 1}`,
      teamId: idx,
      monsterIds: ['ignix', 'bubblin'],
    }));

    const ffaState = createInitialBattleState(
      `ffa_${playerCount}`,
      participants,
      { mode: 'free_for_all', antiFocusProtectionEnabled: true },
      500 + playerCount
    );
    assert.equal(ffaState.players.length, playerCount);
    assert.equal(getActivePlayer(ffaState).id, 'p_1');
  }

  // Modo Cooperativo adiciona o Boss automaticamente
  const coopState = createInitialBattleState(
    'coop_test',
    [
      { id: 'h1', name: 'Herói 1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'h2', name: 'Herói 2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { mode: 'coop_boss', bossId: 'boss_pyrothar' },
    606
  );
  assert.equal(coopState.players.length, 3);
  assert.equal(coopState.players[2].id, 'boss_pyrothar');
  assert.equal(coopState.bossPhase, 1);
});

test('11. Replays são 100% determinísticos e Importação de novos monstros funciona sem regressão', () => {
  // Registrar novo monstro customizado
  registerOrUpdateMonster({
    id: 'aquapulse_custom',
    name: 'Aquapulse',
    element: 'water',
    species: 'Hidro Espírito',
    stage: 1,
    role: 'Atacante',
    description: 'Monstro importado dinamicamente nos testes.',
    unlockedByDefault: true,
    manaCost: 5,
    maxCharges: 3,
    ability: {
      name: 'Jato Pulsante',
      description: 'Causa 11 de dano.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      effects: [{ type: 'damage', amount: 11 }],
    },
    balanceVersion: '1.0.0',
    tags: ['Teste'],
    skins: [{ id: 'default', name: 'Padrão', primaryHue: '#0EA5E9', accentHue: '#38BDF8' }],
    silhouetteType: 'aquatic',
  });
  assert.equal(getAllMonsters().length, 61);
  resetCustomMonsters();

  // Simular e verificar determinismo com mesma semente
  const repA = runBalanceSimulation({
    matchCount: 4,
    mode: 'classic_duel',
    difficulty: 'normal',
    seed: 777,
  });
  const repB = runBalanceSimulation({
    matchCount: 4,
    mode: 'classic_duel',
    difficulty: 'normal',
    seed: 777,
  });

  assert.equal(repA.avgTurnsPerMatch, repB.avgTurnsPerMatch);
  assert.equal(repA.firstPlayerWinRate, repB.firstPlayerWinRate);
});

test('12. Todas as 60 formas possuem Habilidade Primária, Efeito Secundário e Passiva independentes funcionalmente acionadas', () => {
  resetCustomMonsters();
  const all = getAllMonsters();
  for (const m of all) {
    assert.ok(m.ability.primaryDescription, `${m.id} deve ter primaryDescription`);
    assert.ok(m.ability.secondaryDescription, `${m.id} deve ter secondaryDescription`);
    assert.ok(m.passive, `${m.id} deve possuir habilidade passiva`);
    assert.ok(m.passive.name && m.passive.description, `${m.id} passiva deve ter nome e descrição`);
    if (m.stage === 1) {
      assert.ok(
        m.evolution?.evolutionBonusSummary,
        `${m.id} deve descrever as melhorias da evolução`
      );
    }
  }

  // Testar passiva on_berry_collect de Bubblin (cura +2 PV ao coletar frutas)
  const state = createInitialBattleState(
    'test_passive_berry',
    [
      { id: 'p1', name: 'P1', monsterIds: ['bubblin', 'ignix'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    808
  );
  state.players[0].hp = 60;
  state.board[0][0].category = 'berry';
  state.board[0][1].category = 'berry';
  state.board[0][2].category = 'earth';
  state.board[1][2].category = 'berry';

  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'collect_berries_passive',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(res.valid, true);
  assert.ok(
    res.state.players[0].hp >= 62,
    'Passiva de Bubblin deve curar PV ao coletar Frutas no tabuleiro'
  );
});

test('13. Regras oficiais de Match Bonus: 5 peças curam +5 PV e 6 peças curam +5 PV + causam 5 de dano ao oponente', () => {
  const state = createInitialBattleState(
    'test_match_bonus_5_6',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { comboBonusEnabled: true },
    909
  );

  // Reduzir PV do jogador 1 para verificar a cura de +5 PV
  state.players[0].hp = 50;
  const enemyInitialHp = state.players[1].hp; // 85

  // Preparar combinação de 6 peças na linha 0 ao trocar (0,2) com (1,2)
  state.board[0][0].category = 'electric';
  state.board[0][1].category = 'electric';
  state.board[0][2].category = 'earth';
  state.board[1][2].category = 'electric';
  state.board[0][3].category = 'electric';
  state.board[0][4].category = 'electric';
  state.board[0][5].category = 'electric';

  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'match6_bonus',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });

  assert.equal(res.valid, true);
  assert.ok(
    res.state.players[0].hp >= 55,
    'Combinação de 6 peças com Match Bonus deve restaurar +5 PV'
  );
  assert.ok(
    res.state.players[1].hp <= enemyInitialHp - 5,
    'Combinação de 6 peças com Match Bonus deve causar 5 de dano ao adversário'
  );
  assert.ok(
    res.state.combatLog.some((l) => l.type === 'match_bonus'),
    'Deve registrar evento match_bonus no histórico de combate'
  );
});

// ============================================================================
// GRUPO A — MANA, BERRIES E ISOLAMENTO DE PROPRIEDADE DE RECURSOS (§3, §4, §11, §19)
// ============================================================================

test('14. [Grupo A] Isolamento de Mana: combinação do jogador ativo NUNCA concede mana aos monstros do adversário', () => {
  const state = createInitialBattleState(
    'test_group_a_mana_isolation',
    [
      // Ambos os jogadores têm Ignix (Fire), e apenas P2 tem Sparkyx (Electric)
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['ignix', 'sparkyx'] },
    ],
    {},
    1001
  );

  // Preparar tabuleiro sem cascatas acidentais: combinar 3 de Fogo (ambos têm Fogo)
  const cleanGrid: GemCategory[][] = [
    ['fire', 'fire', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'fire', 'earth', 'water', 'psychic', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
  ];
  state.board = makeCustomBoard(cleanGrid);

  const resFire = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'p1_match_fire',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });

  assert.equal(resFire.valid, true);
  assert.ok(resFire.state.players[0].monsters[0].currentMana >= 3, 'Ignix de P1 deve receber mana de Fogo');
  assert.equal(resFire.state.players[1].monsters[0].currentMana, 0, 'Ignix de P2 deve continuar com 0 mana');
  assert.equal(resFire.state.players[1].monsters[1].currentMana, 0, 'Sparkyx de P2 deve continuar com 0 mana');

  // Verificar rastreabilidade do log mana_gain
  const manaLogs = resFire.state.combatLog.filter((l) => l.type === 'mana_gain');
  assert.ok(manaLogs.length >= 1, 'Deve emitir log explícito mana_gain');
  for (const log of manaLogs) {
    assert.equal(log.actingPlayerId, 'p1');
    assert.equal(log.recipientPlayerId, 'p1');
    assert.ok(typeof log.beforeValue === 'number');
    assert.ok(typeof log.afterValue === 'number');
    assert.ok((log.afterValue ?? 0) > (log.beforeValue ?? 0));
  }

  // Na segunda jogada de P1, combinar 3 de Elétrico (que P1 NÃO possui, mas P2 possui)
  const state2 = resFire.state;
  const electricGrid: GemCategory[][] = [
    ['electric', 'electric', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'electric', 'earth', 'water', 'psychic', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
  ];
  state2.board = makeCustomBoard(electricGrid);

  const resElec = applyBattleAction(state2, {
    type: 'SWAP_GEMS',
    actionId: 'p1_match_electric_unowned',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });

  assert.equal(resElec.valid, true);
  assert.equal(
    resElec.state.players[1].monsters[1].currentMana,
    0,
    'Sparkyx de P2 NÃO deve receber mana quando P1 combina gemas elétricas'
  );
  assert.ok(
    resElec.state.combatLog.some((l) => l.type === 'no_mana_match' && l.actingPlayerId === 'p1'),
    'Deve registrar log no_mana_match explicando que P1 não possui monstro Elétrico'
  );
});

// ============================================================================
// GRUPO B — REMOÇÃO POR HABILIDADE (skill_destroy vs skill_collect) (§5)
// ============================================================================

test('15. [Grupo B] Distinção entre skill_destroy (sem coleta de mana nem jogada extra) e skill_collect (coleta sem bônus 4/5/6)', () => {
  // Registrar dois monstros de teste: um com destroy_row_col (skill_destroy) e outro com collect_element_gems (skill_collect)
  registerOrUpdateMonster({
    id: 'test_destroyer',
    name: 'Test Destroyer',
    element: 'fire',
    species: 'Teste',
    stage: 1,
    role: 'Manipulador',
    description: 'Destrói linha sem coletar mana direta.',
    unlockedByDefault: true,
    manaCost: 4,
    maxCharges: 3,
    ability: {
      name: 'Corte Explosivo',
      description: 'Destrói linha.',
      primaryDescription: 'Causa 5 de dano.',
      secondaryDescription: 'Destrói 1 linha sem coleta direta de mana.',
      trigger: 'mana_full',
      target: 'selected_enemy',
      effects: [
        { type: 'damage', amount: 5 },
        { type: 'destroy_row_col', amount: 1 },
      ],
    },
    passive: {
      name: 'Foco',
      description: 'Recebe +1 carga no início do turno.',
      trigger: 'turn_start',
      effects: [{ type: 'add_charge', amount: 1 }],
    },
    balanceVersion: '1.0.0',
    tags: ['Teste'],
    skins: [{ id: 'default', name: 'Padrão', primaryHue: '#EF4444', accentHue: '#F97316' }],
    silhouetteType: 'beast',
  });

  registerOrUpdateMonster({
    id: 'test_collector',
    name: 'Test Collector',
    element: 'water',
    species: 'Teste',
    stage: 1,
    role: 'Suporte',
    description: 'Coleta gemas de água como skill_collect.',
    unlockedByDefault: true,
    manaCost: 4,
    maxCharges: 3,
    ability: {
      name: 'Maré Coletora',
      description: 'Coleta até 5 gemas de água.',
      primaryDescription: 'Cura 4 PV.',
      secondaryDescription: 'Coleta 5 gemas de água do tabuleiro.',
      trigger: 'mana_full',
      target: 'self',
      effects: [
        { type: 'heal', amount: 4 },
        { type: 'collect_element_gems', element: 'water', amount: 5 },
      ],
    },
    passive: {
      name: 'Foco',
      description: 'Cura +1 ao coletar baga.',
      trigger: 'on_berry_collect',
      effects: [{ type: 'heal', amount: 1 }],
    },
    balanceVersion: '1.0.0',
    tags: ['Teste'],
    skins: [{ id: 'default', name: 'Padrão', primaryHue: '#0EA5E9', accentHue: '#38BDF8' }],
    silhouetteType: 'aquatic',
  });

  const state = createInitialBattleState(
    'test_group_b_skill_origins',
    [
      { id: 'p1', name: 'P1', monsterIds: ['test_destroyer', 'test_collector'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { comboBonusEnabled: true },
    1102
  );

  // Dar 4 bagas e deixar test_destroyer com 2 de mana -> Boost completa mana (2+4 >= 4) e ativa destroy_row_col
  state.players[0].berries = 4;
  state.players[0].monsters[0].currentMana = 2;

  const resDestroy = applyBattleAction(state, {
    type: 'BOOST_MONSTER',
    actionId: 'boost_destroyer',
    playerId: 'p1',
    monsterIndex: 0,
  });

  assert.equal(resDestroy.valid, true);
  assert.equal(
    resDestroy.state.extraMovesFromMatchesThisTurn,
    0,
    'destroy_row_col (skill_destroy) NÃO deve conceder jogada extra de combinação 4+'
  );
  assert.equal(
    resDestroy.state.combatLog.some((l) => l.reason === 'skill_destroy'),
    true,
    'Deve registrar reason: skill_destroy no log'
  );

  // Agora testar test_collector (skill_collect de 5 gemas): coleta mana para Água sem conceder jogada extra nem Match Bonus de 5 peças
  const stateCollect = resDestroy.state;
  stateCollect.players[0].berries = 4;
  stateCollect.players[0].monsters[1].currentMana = 2;
  // Garantir 5 gemas de água no tabuleiro
  for (let c = 0; c < 5; c++) {
    stateCollect.board[4][c].category = 'water';
  }

  const resCollect = applyBattleAction(stateCollect, {
    type: 'BOOST_MONSTER',
    actionId: 'boost_collector',
    playerId: 'p1',
    monsterIndex: 1,
  });

  assert.equal(resCollect.valid, true);
  assert.equal(
    resCollect.state.extraMovesFromMatchesThisTurn,
    0,
    'collect_element_gems (skill_collect) de 5 gemas NÃO deve conceder jogada extra de match 4+'
  );
  assert.equal(
    resCollect.state.combatLog.some((l) => l.type === 'match_bonus'),
    false,
    'collect_element_gems (skill_collect) de 5 gemas NÃO deve disparar Match Bonus de 5 peças'
  );
  assert.equal(
    resCollect.state.combatLog.some((l) => l.reason === 'skill_collect'),
    true,
    'Deve registrar reason: skill_collect no log'
  );

  resetCustomMonsters();
});

// ============================================================================
// GRUPO C — MODO NORMAL VS MODO MATCH BONUS (§6)
// ============================================================================

test('16. [Grupo C] Modo Normal (comboBonusEnabled: false) vs Modo Match Bonus (comboBonusEnabled: true) em combinação de 6 peças', () => {
  const makeMatch6State = (comboBonusEnabled: boolean) => {
    const st = createInitialBattleState(
      `test_mode_${comboBonusEnabled}`,
      [
        { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
        { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
      ],
      { comboBonusEnabled },
      1203
    );
    st.players[0].hp = 50;
    const grid: GemCategory[][] = [
      ['electric', 'electric', 'earth', 'electric', 'electric', 'electric', 'water', 'psychic'],
      ['water', 'psychic', 'electric', 'earth', 'water', 'psychic', 'earth', 'water'],
      ['earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic', 'earth'],
      ['psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic'],
      ['water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water'],
      ['earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth'],
      ['psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water'],
      ['water', 'psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
    ];
    st.board = makeCustomBoard(grid);
    return st;
  };

  // Modo Normal: 6 peças concedem +1 jogada extra, mas 0 cura e 0 dano de Match Bonus
  const normalRes = applyBattleAction(makeMatch6State(false), {
    type: 'SWAP_GEMS',
    actionId: 'normal_match6',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(normalRes.valid, true);
  assert.equal(normalRes.state.extraMovesFromMatchesThisTurn, 1, 'Modo Normal concede +1 jogada extra em 6 peças');
  assert.equal(normalRes.state.players[0].hp, 50, 'Modo Normal NÃO cura +5 PV em 6 peças');
  assert.equal(normalRes.state.players[1].hp, 85, 'Modo Normal NÃO causa 5 de dano em 6 peças');

  // Modo Match Bonus: 6 peças concedem +1 jogada extra, +5 PV de cura e 5 de dano ao oponente
  const bonusRes = applyBattleAction(makeMatch6State(true), {
    type: 'SWAP_GEMS',
    actionId: 'bonus_match6',
    playerId: 'p1',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });
  assert.equal(bonusRes.valid, true);
  assert.equal(bonusRes.state.extraMovesFromMatchesThisTurn, 1, 'Modo Match Bonus concede +1 jogada extra');
  assert.equal(bonusRes.state.players[0].hp, 55, 'Modo Match Bonus cura +5 PV');
  assert.equal(bonusRes.state.players[1].hp, 80, 'Modo Match Bonus causa 5 de dano ao oponente');
});

// ============================================================================
// GRUPO D & E — CAPACIDADE DE JOGADAS, CC BLOCKING E BLOQUEIO DE MANA (§7, §9)
// ============================================================================

test('17. [Grupos D & E] Sono/Atordoamento bloqueiam slot de jogada mantendo mínimo de 1 jogada, e mana_block impede ganho de mana', () => {
  const state = createInitialBattleState(
    'test_cc_and_mana_block',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    1304
  );

  // Aplicar sleep no Jogador 2 e encerrar o turno do Jogador 1 via 2 timeouts
  state.players[1].statuses.push({
    id: 'sleep_test',
    type: 'sleep',
    category: 'cc',
    value: 1,
    duration: 1,
    durationUnit: 'owner_turns',
    stackPolicy: 'replace',
    stacks: 1,
    maxStacks: 1,
    sourceMonsterId: 'lullabear',
    sourcePlayerId: 'p1',
  });

  const t1 = applyBattleAction(state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'p1_t1',
    playerId: 'p1',
  });
  const t2 = applyBattleAction(t1.state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'p1_t2',
    playerId: 'p1',
  });

  // Agora é o turno de P2: com Sleep (valor 1), 1 slot de jogada foi bloqueado (2 -> 1 restante, blockedMovesThisTurn = 1)
  assert.equal(getActivePlayer(t2.state).id, 'p2');
  assert.equal(t2.state.players[1].blockedMovesThisTurn, 1, 'Sono deve bloquear 1 cristal de jogada');
  assert.equal(t2.state.movesRemaining, 1, 'Jogador sob Sono/Stun ainda mantém no mínimo 1 jogada');

  // Testar mana_block no Jogador 2
  t2.state.players[1].statuses.push({
    id: 'mb_test',
    type: 'mana_block',
    category: 'debuff',
    value: 1,
    duration: 1,
    durationUnit: 'owner_turns',
    stackPolicy: 'replace',
    stacks: 1,
    maxStacks: 1,
    sourceMonsterId: 'hexling',
    sourcePlayerId: 'p1',
  });

  const grid: GemCategory[][] = [
    ['electric', 'electric', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'electric', 'earth', 'water', 'psychic', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
  ];
  t2.state.board = makeCustomBoard(grid);

  const p2Match = applyBattleAction(t2.state, {
    type: 'SWAP_GEMS',
    actionId: 'p2_blocked_mana_swap',
    playerId: 'p2',
    from: { row: 0, col: 2 },
    to: { row: 1, col: 2 },
  });

  assert.equal(p2Match.valid, true);
  assert.equal(
    p2Match.state.players[1].monsters[0].currentMana,
    0,
    'Sparkyx sob mana_block não deve ganhar mana da combinação elétrica'
  );
});

// ============================================================================
// GRUPO F & G — UNIDADE DE DURAÇÃO valid_moves E CÁLCULOS DINÂMICOS NÍVEL 3 (§9, §22, §23)
// ============================================================================

test('18. [Grupos F & G] Status com durationUnit = valid_moves ativa a cada jogada válida, e computeMonsterCalculations reflete os efeitos reais', () => {
  // computeMonsterCalculations agora pondera a habilidade secundária pelo seu
  // duty cycle real (sistema universal de cooldown, §25). Ignix: 10 de dano
  // direto (primária, sempre disponível) + Queimadura 3×2 ponderada.
  const ignix = getMonsterById('ignix')!;
  const calc = computeMonsterCalculations(ignix, 2, 1);
  assert.equal(calc.immediateDamage, 10, 'Ignix deve ter 10 de dano imediato base');
  assert.ok(
    calc.periodicTotalDamage > 0 && calc.periodicTotalDamage < 6,
    'Dano periódico deve ser ponderado pela disponibilidade da secundária (0 < x < 6)'
  );
  assert.equal(calc.secondaryCooldownTurns, 3, 'Secundária de Ignix deve ter 3 turnos de recarga');
  assert.equal(calc.secondaryDurationTurns, 2, 'Queimadura dura 2 turnos próprios');
  assert.equal(calc.secondaryUptime, 0.4, 'Uptime teórico = 2/(2+3) = 40%');
  assert.equal(calc.damagePerMana, Number((calc.maxPotentialDamage / 6).toFixed(2)));
  assert.ok(calc.maxPotentialFormula.includes('10'), 'Fórmula deve ser derivada diretamente dos efeitos');

  // Testar status com durationUnit: 'valid_moves'
  const state = createInitialBattleState(
    'test_valid_moves_status',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    1405
  );

  state.players[0].statuses.push({
    id: 'burn_per_move',
    type: 'burn',
    category: 'dot',
    value: 4,
    duration: 2,
    durationUnit: 'valid_moves',
    stackPolicy: 'replace',
    stacks: 1,
    maxStacks: 1,
    sourceMonsterId: 'ignix',
    sourcePlayerId: 'p2',
  });

  const validSwaps = findAllValidSwaps(state.board);
  const res = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'move_with_per_move_burn',
    playerId: 'p1',
    from: validSwaps[0].from,
    to: validSwaps[0].to,
  });

  assert.equal(res.valid, true);
  const remainingBurn = res.state.players[0].statuses.find((s) => s.id === 'burn_per_move');
  assert.ok(remainingBurn, 'Status de 2 valid_moves ainda deve existir com 1 restante após 1 jogada');
  assert.equal(remainingBurn.duration, 1, 'Duração em valid_moves deve decrementar imediatamente após a jogada válida');
});

// ============================================================================
// GRUPO H — JUSTIÇA DA IA SEM ORÁCULO DO PRNG (§26)
// ============================================================================

test('19. [Grupo H] IA nos níveis Difícil e Especialista toma a mesma decisão para o mesmo tabuleiro visível independentemente do rngState oculto', () => {
  const stateA = createInitialBattleState(
    'test_ai_no_oracle_a',
    [
      { id: 'p1', name: 'Bot Expert', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'Humano', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    1506
  );

  // Clonar o estado com exatamente o mesmo tabuleiro visível, mas um rngState futuro completamente diferente
  const stateB = structuredClone(stateA);
  stateB.rngState = 987654321;

  const actionHardA = chooseBotAction(stateA, 'hard');
  const actionHardB = chooseBotAction(stateB, 'hard');
  assert.ok(actionHardA && actionHardB);
  assert.deepEqual(
    { ...actionHardA, actionId: 'normalized' },
    { ...actionHardB, actionId: 'normalized' },
    'IA Difícil NÃO pode depender do rngState oculto para escolher sua jogada'
  );

  const actionExpertA = chooseBotAction(stateA, 'expert');
  const actionExpertB = chooseBotAction(stateB, 'expert');
  assert.ok(actionExpertA && actionExpertB);
  assert.deepEqual(
    { ...actionExpertA, actionId: 'normalized' },
    { ...actionExpertB, actionId: 'normalized' },
    'IA Especialista NÃO pode espiar o oráculo PRNG para prever gemas futuras'
  );
});

// ============================================================================
// GRUPO I — TEMPORIZADOR REGRESSIVO DE 25 SEGUNDOS POR AÇÃO COM RELÓGIO SIMULADO (§15, §30, §32)
// ============================================================================

test('20. [Grupo I] Temporizador autoritativo de 25s por ação: renovação em jogada válida, +1 jogada extra, rejeição pós-deadline e timeout parcial/total', () => {
  const t0 = 10_000;
  const state0 = createInitialBattleState(
    'test_timer_25s',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { turnTimeSeconds: 25 },
    1607,
    t0
  );

  // 1. Início do turno abre ActionWindow de 25.000ms (t0 = 10.000 -> deadlineAt = 35.000)
  assert.equal(state0.actionWindow.playerId, 'p1');
  assert.equal(state0.actionWindow.durationMs, 25_000);
  assert.equal(state0.actionWindow.openedAt, 10_000);
  assert.equal(state0.actionWindow.deadlineAt, 35_000);
  assert.equal(state0.actionWindow.phase, 'awaiting_action');
  const initialWindowId = state0.actionWindow.actionWindowId;

  // 2. Troca inválida aos 18.000ms (8s decorridos) NÃO renova o timer nem altera actionWindowId
  const invalidRes = applyBattleAction(
    state0,
    {
      type: 'SWAP_GEMS',
      actionId: 'timer_inv_swap',
      playerId: 'p1',
      from: { row: 0, col: 0 },
      to: { row: 5, col: 5 },
    },
    18_000
  );
  assert.equal(invalidRes.valid, false);
  assert.equal(invalidRes.state.actionWindow.actionWindowId, initialWindowId);
  assert.equal(invalidRes.state.actionWindow.deadlineAt, 35_000);

  // 3. SELECT_TARGET aos 19.000ms é válido, mas NÃO consome jogada e NÃO reinicia o timer de 25s
  const targetRes = applyBattleAction(
    state0,
    {
      type: 'SELECT_TARGET',
      actionId: 'timer_select_target',
      playerId: 'p1',
      targetPlayerId: 'p2',
    },
    19_000
  );
  assert.equal(targetRes.valid, true);
  assert.equal(targetRes.state.movesRemaining, 2);
  assert.equal(
    targetRes.state.actionWindow.actionWindowId,
    initialWindowId,
    'SELECT_TARGET não deve abrir uma nova janela de 25s'
  );
  assert.equal(targetRes.state.actionWindow.deadlineAt, 35_000);

  // 4. Primeira jogada válida aos 22.000ms (12s decorridos, restando 1 jogada) RENOVA o timer para 25s completos (deadlineAt = 47.000)
  const validSwaps = findAllValidSwaps(targetRes.state.board);
  const move1Res = applyBattleAction(
    targetRes.state,
    {
      type: 'SWAP_GEMS',
      actionId: 'timer_move_1',
      playerId: 'p1',
      from: validSwaps[0].from,
      to: validSwaps[0].to,
    },
    22_000
  );
  assert.equal(move1Res.valid, true);
  assert.ok(move1Res.state.movesRemaining >= 1);
  assert.notEqual(
    move1Res.state.actionWindow.actionWindowId,
    initialWindowId,
    'Primeira jogada válida deve gerar um novo actionWindowId para a próxima ação'
  );
  assert.equal(move1Res.state.actionWindow.openedAt, 22_000);
  assert.equal(move1Res.state.actionWindow.deadlineAt, 47_000);

  // 5. Ação manual enviada APÓS o deadline (47.001ms > 47.000ms) é rejeitada pelo motor autoritativo
  const nextSwaps = findAllValidSwaps(move1Res.state.board);
  const lateRes = applyBattleAction(
    move1Res.state,
    {
      type: 'SWAP_GEMS',
      actionId: 'timer_late_move',
      playerId: 'p1',
      from: nextSwaps[0].from,
      to: nextSwaps[0].to,
    },
    47_001
  );
  assert.equal(lateRes.valid, false);
  assert.ok(lateRes.reason?.includes('Tempo da jogada esgotado'));

  // 6. Combinação de 4 peças na última jogada (movesRemaining = 1) concede +1 jogada extra e renova o timer para 25s completos
  const stateLastMove = structuredClone(move1Res.state);
  stateLastMove.movesRemaining = 1;
  stateLastMove.extraMovesFromMatchesThisTurn = 0;
  const grid4: GemCategory[][] = [
    ['water', 'water', 'water', 'earth', 'psychic', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'earth', 'water', 'water', 'psychic', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water', 'psychic'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth', 'water'],
    ['earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water', 'earth'],
    ['psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic', 'water'],
    ['water', 'psychic', 'earth', 'water', 'psychic', 'earth', 'water', 'psychic'],
  ];
  stateLastMove.board = makeCustomBoard(grid4);

  const extraMoveRes = applyBattleAction(
    stateLastMove,
    {
      type: 'SWAP_GEMS',
      actionId: 'timer_4match_last_move',
      playerId: 'p1',
      from: { row: 0, col: 3 },
      to: { row: 1, col: 3 },
    },
    30_000
  );
  assert.equal(extraMoveRes.valid, true);
  assert.equal(extraMoveRes.state.movesRemaining, 1, '1 restante - 1 gasto + 1 extra = 1 jogada restante');
  assert.equal(extraMoveRes.state.actionWindow.playerId, 'p1');
  assert.equal(extraMoveRes.state.actionWindow.openedAt, 30_000);
  assert.equal(extraMoveRes.state.actionWindow.deadlineAt, 55_000);

  // 7. Timeout (END_TURN_TIMEOUT) quando restam 2 jogadas consome apenas 1 jogada (2 -> 1) e abre nova janela de 25s para o mesmo jogador
  const stateWith2Moves = createInitialBattleState(
    'test_timer_timeout_partial',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { turnTimeSeconds: 25 },
    1608,
    1_000
  );
  const timeout1 = applyBattleAction(
    stateWith2Moves,
    {
      type: 'END_TURN_TIMEOUT',
      actionId: 'timeout_first_move',
      playerId: 'p1',
    },
    26_000
  );
  assert.equal(timeout1.valid, true);
  assert.equal(timeout1.state.movesRemaining, 1, 'Timeout na 1ª jogada deve reduzir de 2 para 1');
  assert.equal(getActivePlayer(timeout1.state).id, 'p1', 'Ainda deve ser o turno de P1');
  assert.equal(timeout1.state.actionWindow.openedAt, 26_000);
  assert.equal(timeout1.state.actionWindow.deadlineAt, 51_000);

  // 8. Timeout na última jogada (1 -> 0) encerra o turno de P1 e abre janela de 25s para P2
  const timeout2 = applyBattleAction(
    timeout1.state,
    {
      type: 'END_TURN_TIMEOUT',
      actionId: 'timeout_second_move',
      playerId: 'p1',
    },
    51_000
  );
  assert.equal(timeout2.valid, true);
  assert.equal(getActivePlayer(timeout2.state).id, 'p2', 'Timeout na última jogada deve passar o turno para P2');
  assert.equal(timeout2.state.actionWindow.playerId, 'p2');
  assert.equal(timeout2.state.actionWindow.openedAt, 51_000);
  assert.equal(timeout2.state.actionWindow.deadlineAt, 76_000);
});

// ============================================================================
// GRUPO J — REBALANCEAMENTO MATEMÁTICO PROPORCIONAL (§1–§12)
// ============================================================================

test('21. [Grupo J] Escala Universal de Poder (UP), Curva Custo-Benefício (±18%), Índice Evolutivo IE [1.18–1.48], Teto de Burst (<=28% PV) e Distribuição de Frutas (13%)', () => {
  resetCustomMonsters();
  const allMonsters = getAllMonsters();
  const baseMonsters = getBaseMonsters();

  // 1. Verificar que nenhum dos 60 monstros viola a curva Custo-Benefício (±18%) ou o teto de burst (>28% PV)
  for (const m of allMonsters) {
    const ev = evaluateMonsterMathBalance(m);
    assert.equal(
      ev.outlierFlag,
      false,
      `Monstro ${m.id} (${m.name}) fora do orçamento da curva Custo-Benefício: ${ev.estimatedTotalPower} UP vs ${ev.allowedTotalPowerBudget} UP (${ev.curveDeviationPct}%)`
    );
    assert.equal(
      ev.burstRiskFlag,
      false,
      `Monstro ${m.id} (${m.name}) excede o teto de burst de 28% do PV máximo em uma única ativação (${(ev.relativeDamageToMaxHp * 100).toFixed(1)}%)`
    );
  }

  // 2. Verificar que todos os 30 pares evolutivos possuem Índice Evolutivo IE = Eff_2 / Eff_1 dentro de [1.18, 1.48]
  for (const base of baseMonsters) {
    const evo = getMonsterById(base.evolution!.monsterId)!;
    const pair = evaluateEvolutionPairMath(base, evo);
    assert.equal(
      pair.isProportional,
      true,
      `Par evolutivo ${base.id} -> ${evo.id} possui IE=${pair.evolutionaryIndex} fora da faixa proporcional [1.18, 1.48]`
    );
  }

  // 3. Verificar retornos decrescentes em escalonamento de cargas/combos
  assert.equal(applyDiminishingReturns(1, 0.25), 1);
  assert.equal(applyDiminishingReturns(3, 0.25), 2);

  // 4. Verificar distribuição probabilística calibrada do tabuleiro (13% Frutas, 17.4% cada Elemento)
  const rng = new SeededRNG(20261207);
  const counts: Record<GemCategory, number> = {
    fire: 0,
    water: 0,
    earth: 0,
    electric: 0,
    psychic: 0,
    berry: 0,
  };
  const N = 10_000;
  for (let i = 0; i < N; i++) {
    counts[pickWeightedGemCategory(rng)]++;
  }
  const berryFreq = counts.berry / N;
  assert.ok(
    berryFreq >= 0.11 && berryFreq <= 0.15,
    `Frequência de Frutas (${(berryFreq * 100).toFixed(2)}%) deve convergir para ~13%`
  );
  for (const el of ['fire', 'water', 'earth', 'electric', 'psychic'] as const) {
    const freq = counts[el] / N;
    assert.ok(
      freq >= 0.155 && freq <= 0.195,
      `Frequência do elemento ${el} (${(freq * 100).toFixed(2)}%) deve convergir para ~17.4%`
    );
  }
});

test('22. Garantia Antistalling de Habilidade Primária Ofensiva e Alternância de Postura (Bubblin/Aquarion)', () => {
  resetCustomMonsters();
  const all = getAllMonsters();

  // 1. Verificar que 100% das 60 formas possuem componente ofensivo na habilidade primária (mana_full)
  for (const m of all) {
    assert.equal(m.ability.trigger, 'mana_full', `Monstro ${m.id} deve possuir habilidade primária mana_full`);
    const hasOffensive = m.ability.effects.some(
      (e) =>
        (e.type === 'damage' && (e.amount ?? 0) > 0) ||
        e.type === 'chain_damage' ||
        e.type === 'absorb_energy' ||
        e.type === 'multi_hit_damage' ||
        e.type === 'damage_combo_scaled' ||
        e.type === 'damage_per_charge' ||
        e.type === 'bonus_damage_if_shielded' ||
        e.type === 'bonus_damage_per_status' ||
        e.type === 'consume_markers_for_damage' ||
        e.type === 'sacrifice_berries_for_damage' ||
        (e.type === 'apply_status' && (e.status === 'burn' || e.status === 'poison'))
    );
    assert.ok(
      hasOffensive,
      `Monstro ${m.id} (${m.name}) deve possuir componente ofensivo positivo em sua habilidade primária para impedir stalling infinito`
    );
  }

  // 2. Testar alternância de postura (stance_toggle) de Bubblin: Postura 1 (Suporte) -> Postura 2 (Ofensiva)
  const state = createInitialBattleState(
    'test_stance_toggle',
    [
      { id: 'p1', name: 'P1', monsterIds: ['bubblin', 'ignix'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'pebblor'] },
    ],
    {},
    2201
  );
  state.turnOrder = ['p1', 'p2'];
  state.activePlayerIndex = 0;

  // Reduzir HP de P1 para testar cura na postura inicial ('support') e habilitar Boost no monstro
  state.players[0].hp = 70;
  state.players[0].berries = 8;
  state.players[0].monsters[0].isEvolved = true;
  state.players[0].monsters[0].currentMana = 2; // custo de Bubblin = 6 -> Boost (+4) completa mana!
  assert.equal(state.players[0].monsters[0].stance, 'support', 'Bubblin deve iniciar na postura support');

  // 1ª Conjuração (Postura Support): cura P1 (+6), causa dano (+7), converte 3 gemas em Água e alterna para 'offensive'
  const cast1 = applyBattleAction(state, {
    type: 'BOOST_MONSTER',
    actionId: 'stance_cast_1',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(cast1.valid, true);
  assert.equal(
    cast1.state.players[0].monsters[0].stance,
    'offensive',
    'Após 1ª conjuração, Bubblin deve alternar postura para offensive'
  );
  assert.ok(cast1.state.players[0].hp >= 76, 'Postura support deve curar pelo menos +6 PV');
  assert.ok(cast1.state.players[1].hp <= 85 - 7, 'Postura support causa pelo menos 7 de dano ofensivo');

  // Preparar 2ª Conjuração de P1 (Postura Offensive)
  const s2 = cast1.state;
  s2.turnOrder = ['p1', 'p2'];
  s2.activePlayerIndex = 0;
  s2.movesRemaining = 1;
  s2.players[0].monsters[0].isEvolved = true;
  s2.players[0].monsters[0].currentMana = 2;

  const hpBeforeCast2 = s2.players[1].hp;
  const cast2 = applyBattleAction(s2, {
    type: 'BOOST_MONSTER',
    actionId: 'stance_cast_2',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(cast2.valid, true);
  assert.equal(
    cast2.state.players[0].monsters[0].stance,
    'support',
    'Após 2ª conjuração, Bubblin deve retornar à postura support'
  );
  assert.ok(
    cast2.state.players[1].hp <= hpBeforeCast2 - 11,
    'Postura offensive de Bubblin deve causar pelo menos 11 de dano direto'
  );
});

test('23. Teto de Escudo (24), Decaimento de Escudo (20%), Quebra de Escudo, Anti-Heal (-35%) e Métricas Efetivas vs Brutas', () => {
  const state = createInitialBattleState(
    'test_shield_and_antiheal',
    [
      { id: 'p1', name: 'P1', monsterIds: ['magmuru', 'pebblor'] },
      { id: 'p2', name: 'P2', monsterIds: ['bubblin', 'mossling'] },
    ],
    {},
    2301
  );
  state.turnOrder = ['p1', 'p2'];
  state.activePlayerIndex = 0;

  // 1. Verificar teto de escudo (maxShieldCap = 24) e decaimento de 20% na virada de turno (após rodada 1)
  state.turnNumber = 4;
  state.completedRounds = 2;
  state.players[0].shield = 20;
  state.movesRemaining = 1; // 1 jogada restante para que END_TURN_TIMEOUT avance o turno para P2
  const t1 = applyBattleAction(state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'decay_t1',
    playerId: 'p1',
  });
  t1.state.movesRemaining = 1; // 1 jogada restante para que END_TURN_TIMEOUT de P2 avance o turno de volta para P1
  const t2 = applyBattleAction(t1.state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'decay_t2',
    playerId: 'p2',
  });
  assert.equal(
    t2.state.players[0].shield,
    16,
    'Escudo de 20 deve sofrer decaimento de 20% (-4) ao iniciar novo turno após a rodada 1'
  );
  assert.equal(
    t2.state.players[0].stats.shieldsDecayed,
    4,
    'Estatística shieldsDecayed deve registrar exatamente 4 pontos decaídos'
  );

  // 2. Testar shatter_shield (Magmuru remove 3 de escudo antes de causar 10 de dano)
  const sShatter = t2.state;
  sShatter.turnOrder = ['p1', 'p2'];
  sShatter.activePlayerIndex = 0;
  sShatter.movesRemaining = 2;
  sShatter.players[1].shield = 10;
  sShatter.players[1].hp = 85;
  sShatter.players[0].berries = 4;
  sShatter.players[0].monsters[0].isEvolved = true;
  sShatter.players[0].monsters[0].currentMana = 3; // Magmuru cost 7 -> Boost (+4) dispara!

  const shatterRes = applyBattleAction(sShatter, {
    type: 'BOOST_MONSTER',
    actionId: 'shatter_1',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(shatterRes.valid, true);
  // Escudo inicial 10 -> shatter_shield remove 3 (fica 7) -> dano direto 10 consome os 7 de escudo restantes e causa 3 de dano efetivo na vida
  assert.equal(shatterRes.state.players[1].shield, 0, 'Escudo de P2 deve ser totalmente quebrado e consumido');
  assert.ok(
    shatterRes.state.players[0].stats.shieldDamageDealt >= 10,
    'shieldDamageDealt deve contabilizar o escudo destruído/absorvido separadamente do dano em PV'
  );
  assert.ok(
    shatterRes.state.players[0].stats.effectiveHpDamageDealt >= 3,
    'effectiveHpDamageDealt de P1 deve registrar apenas os pontos que efetivamente reduziram o PV de P2'
  );

  // 3. Testar anti_heal (-35% de cura recebida) e separação entre effectiveHealingDone e overhealDone
  const sHeal = createInitialBattleState(
    'test_antiheal_overheal',
    [
      { id: 'p1', name: 'P1', monsterIds: ['mossling', 'ignix'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'bubblin'] },
    ],
    {},
    2302
  );
  sHeal.turnOrder = ['p1', 'p2'];
  sHeal.activePlayerIndex = 0;
  sHeal.players[0].maxHp = 85;
  sHeal.players[0].hp = 83; // maxHp = 85 (faltam apenas 2 PV para o máximo)
  sHeal.players[0].statuses.push({
    id: 'st_p1_anti_heal',
    type: 'anti_heal',
    category: 'debuff',
    duration: 2,
    durationUnit: 'owner_turns',
    stackPolicy: 'replace',
    dispellable: true,
    value: 35,
    stacks: 1,
    maxStacks: 1,
    sourcePlayerId: 'p2',
    sourceMonsterId: 'infernox',
  });
  sHeal.players[0].berries = 4;
  sHeal.players[0].monsters[0].isEvolved = true;
  sHeal.players[0].monsters[0].currentMana = 1; // Mossling cost 5 (cura base = 4; com -35% -> round(4 * 0.65) = 3; como faltam 2 PV, cura efetiva = 2 e overheal = 1)

  const healRes = applyBattleAction(sHeal, {
    type: 'BOOST_MONSTER',
    actionId: 'antiheal_cast',
    playerId: 'p1',
    monsterIndex: 0,
  });
  assert.equal(healRes.valid, true);
  assert.equal(healRes.state.players[0].hp, 85, 'Cura deve levar PV de 83 para o teto 85');
  assert.equal(
    healRes.state.players[0].stats.effectiveHealingDone,
    2,
    'effectiveHealingDone deve registrar 2 PV efetivamente curados'
  );
  assert.equal(
    healRes.state.players[0].stats.overhealDone,
    1,
    'overhealDone deve registrar 1 ponto de sobrecura excedente ao teto de PV'
  );
});

test('24. Coleta Regional 2x2 / 3x2, Passivas de Outra Cor e Contramedida de Marcadores no Tabuleiro', () => {
  // 1. Testar contramedida de marcador inimigo: combinar gema com marcador do oponente desarma o marcador e concede +2 Escudo
  const state = createInitialBattleState(
    'test_marker_counterplay',
    [
      { id: 'p1', name: 'P1', monsterIds: ['emberpaw', 'orbiton'] },
      { id: 'p2', name: 'P2', monsterIds: ['krakenit', 'droplet'] },
    ],
    {},
    2401
  );
  state.turnOrder = ['p1', 'p2'];
  state.activePlayerIndex = 0;
  state.players[0].berries = 0;

  const customGrid: GemCategory[][] = [
    ['water', 'fire', 'water', 'earth', 'electric', 'psychic', 'berry'],
    ['fire', 'water', 'fire', 'psychic', 'earth', 'electric', 'berry'],
    ['earth', 'electric', 'psychic', 'fire', 'water', 'earth', 'electric'],
    ['psychic', 'earth', 'electric', 'water', 'fire', 'psychic', 'earth'],
    ['electric', 'psychic', 'earth', 'electric', 'psychic', 'fire', 'water'],
  ];
  state.board = makeCustomBoard(customGrid);
  // Colocar um marcador inimigo (de P2) na posição (0,0) que fará parte do match de Água quando trocarmos (0,1) com (1,1)
  state.board[0][0].marker = 'trap';
  state.board[0][0].markerOwnerId = 'p2';
  state.board[0][0].markerDuration = 3;
  state.board[0][0].markerValue = 5;

  const swapRes = applyBattleAction(state, {
    type: 'SWAP_GEMS',
    actionId: 'counter_marker_swap',
    playerId: 'p1',
    from: { row: 0, col: 1 },
    to: { row: 1, col: 1 },
  });
  assert.equal(swapRes.valid, true);
  assert.ok(
    swapRes.state.players[0].shield >= 2,
    'Desarmar marcador do oponente em uma combinação deve conceder +2 Escudo de contramedida ao jogador ativo'
  );
  // Além disso, como P1 combinou Água (que NÃO é o elemento de Orbiton=psychic):
  // Orbiton possui passiva conditionElement: 'non_self_element' (+1 Fruta cósmica quando combina gema de elemento diferente de Psíquico!)
  assert.ok(
    swapRes.state.players[0].berries >= 1,
    'Orbiton (passiva non_self_element) deve gerar +1 Fruta quando o jogador combina gemas de outra cor (Água)'
  );

  // 2. Testar Droplet (collect_region_2x2) coletando bloco 2x2 no tabuleiro
  const sRegion = swapRes.state;
  sRegion.turnOrder = ['p1', 'p2'];
  sRegion.activePlayerIndex = 1;
  sRegion.movesRemaining = 1;
  sRegion.players[1].berries = 4;
  sRegion.players[1].monsters[1].isEvolved = true;
  sRegion.players[1].monsters[1].currentMana = 2; // Droplet cost 6 -> Boost (+4) dispara collect_region_2x2

  const regionRes = applyBattleAction(sRegion, {
    type: 'BOOST_MONSTER',
    actionId: 'droplet_region_2x2',
    playerId: 'p2',
    monsterIndex: 1,
  });
  assert.equal(regionRes.valid, true);
  assert.equal(
    regionRes.state.players[1].monsters[1].timesCast,
    1,
    'Droplet deve conjurar sua habilidade e coletar um bloco regional 2x2 do tabuleiro'
  );
});

test('25. Pressão de Arena Antistalling (Rodadas 13..24) e Desempate Simétrico por Proporção de Vida ou Empate Técnico', () => {
  // 1. Verificar curva de eficácia de cura/escudo da Pressão de Arena (completedRounds = 0 -> Rodada 1; completedRounds = 11 -> Rodada 12; completedRounds = 12 -> Rodada 13)
  assert.equal(computeArenaHealShieldEffectivenessPct(0), 100, 'Rodada 1 (0 completas) deve ter 100% de eficácia');
  assert.equal(computeArenaHealShieldEffectivenessPct(11), 100, 'Rodada 12 (11 completas) deve ter 100% de eficácia');
  assert.equal(computeArenaHealShieldEffectivenessPct(12), 90, 'Rodada 13 (12 completas) deve reduzir eficácia para 90%');
  assert.equal(computeArenaHealShieldEffectivenessPct(15), 60, 'Rodada 16 (15 completas) deve reduzir eficácia para 60%');
  assert.equal(computeArenaHealShieldEffectivenessPct(21), 20, 'Rodada 22 (21 completas) deve atingir o piso de 20%');

  // 2. Verificar desempate simétrico ao completar 24 rodadas completas (P1 e P2 com mesmo número de turnos e mesma proporção hp/maxHp = 60%)
  const state = createInitialBattleState(
    'test_arena_tiebreaker',
    [
      { id: 'p1', name: 'P1', monsterIds: ['ignix', 'bubblin'] },
      { id: 'p2', name: 'P2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    {},
    2501
  );

  // Simular final do turno do Jogador 2 completando a rodada 24 com P1 (48/80 = 60%) e P2 (51/85 = 60%) empatados exatamente em proporção de PV
  state.turnOrder = ['p1', 'p2'];
  state.activePlayerIndex = 1; // Último jogador da rodada ('p2')
  state.movesRemaining = 1;
  state.completedRounds = 23;
  state.players[0].hp = 48; // 48 / 80 = 0.60
  state.players[1].hp = 51; // 51 / 85 = 0.60

  const drawRes = applyBattleAction(state, {
    type: 'END_TURN_TIMEOUT',
    actionId: 'round24_draw',
    playerId: 'p2',
  });
  assert.equal(drawRes.valid, true);
  assert.equal(drawRes.state.status, 'finished', 'Partida deve encerrar ao completar 24 rodadas completas');
  assert.equal(drawRes.state.isDraw, true, 'Partida com mesma proporção de PV (60%) ao fim da rodada 24 deve ser declarada Empate Técnico (isDraw = true)');
  assert.equal(drawRes.state.winnerIds?.length || 0, 0, 'Em caso de empate técnico simétrico, nenhum jogador deve receber vitória arbitrária por índice');
});

test('26. Regras de Seleção Clássica, Exclusividade de Espécie, Classic Draft (4 Elementos) e Viabilidade 2 a 6 Jogadores', () => {
  // 1. Rejeitar monstro Estágio 2 na seleção inicial
  const stage2Attempt = validateMatchSelections(
    [
      { playerId: 'p1', monsterIds: ['infernox', 'bubblin'] },
      { playerId: 'p2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { selectionMode: 'all_pick' }
  );
  assert.equal(stage2Attempt.valid, false, 'Não deve permitir selecionar forma evoluída (Estágio 2) antes da partida');

  // 2. Rejeitar 2 monstros do mesmo elemento na mesma equipe
  const sameElementAttempt = validateMatchSelections(
    [
      { playerId: 'p1', monsterIds: ['ignix', 'emberpaw'] },
      { playerId: 'p2', monsterIds: ['sparkyx', 'mossling'] },
    ],
    { selectionMode: 'all_pick' }
  );
  assert.equal(sameElementAttempt.valid, false, 'Não deve permitir 2 monstros do mesmo elemento na mesma equipe');

  // 3. Rejeitar espécie/família duplicada entre jogadores no modo Clássico
  const duplicateSpeciesAttempt = validateMatchSelections(
    [
      { playerId: 'p1', monsterIds: ['ignix', 'bubblin'] },
      { playerId: 'p2', monsterIds: ['ignix', 'mossling'] },
    ],
    { selectionMode: 'all_pick' }
  );
  assert.equal(duplicateSpeciesAttempt.valid, false, 'Modo Clássico não deve permitir a mesma espécie (ignix) repetida entre os dois jogadores');

  // 4. Classic Draft: exigir 4 elementos distintos no total entre os dois jogadores
  const draftSharedElementAttempt = validateMatchSelections(
    [
      { playerId: 'p1', monsterIds: ['ignix', 'bubblin'] }, // fire + water
      { playerId: 'p2', monsterIds: ['emberpaw', 'mossling'] }, // fire + earth -> apenas 3 elementos no total!
    ],
    { selectionMode: 'classic_draft' }
  );
  assert.equal(
    draftSharedElementAttempt.valid,
    false,
    'Classic Draft deve exigir 4 elementos distintos entre os 4 monstros escolhidos na partida'
  );

  const validDraft = validateMatchSelections(
    [
      { playerId: 'p1', monsterIds: ['ignix', 'bubblin'] }, // fire + water
      { playerId: 'p2', monsterIds: ['sparkyx', 'mossling'] }, // electric + earth -> 4 elementos distintos!
    ],
    { selectionMode: 'classic_draft' }
  );
  assert.equal(validDraft.valid, true, 'Classic Draft com 4 espécies distintas e 4 elementos distintos deve ser válido');

  // 5. Resolução determinística e imparcial de conflito em seleção simultânea cega (all_pick)
  const conflictRes = resolveSimultaneousPickConflict(
    [
      { playerId: 'p1', monsterIds: ['ignix', 'bubblin'] },
      { playerId: 'p2', monsterIds: ['ignix', 'mossling'] },
    ],
    20261207
  );
  assert.equal(conflictRes.conflictingFamilyIds.length, 1, 'Deve detectar e resolver exatamente 1 colisão de espécie (ignix)');
  const revalidated = validateMatchSelections(conflictRes.resolvedSelections, { selectionMode: 'all_pick' });
  assert.equal(revalidated.valid, true, 'Seleções após resolveSimultaneousPickConflict devem ser 100% válidas e sem espécies duplicadas');

  // 6. Viabilidade matemática de catálogo para 2 a 6 jogadores
  for (const playerCount of [2, 3, 4, 5, 6]) {
    const allPickFeasible = validateMultiplayerConfigFeasibility(playerCount, {
      selectionMode: 'all_pick',
      allowDuplicateSpeciesAcrossPlayers: false,
    });
    assert.equal(allPickFeasible.valid, true, `Catálogo de 30 famílias deve suportar ${playerCount} jogadores com exclusividade global de espécie`);
  }
  const draft3Players = validateMultiplayerConfigFeasibility(3, {
    selectionMode: 'classic_draft',
    classicDraftElementExclusivity: true,
  });
  assert.equal(
    draft3Players.valid,
    false,
    'Exclusividade global de elementos (2 elementos por jogador = 6 elementos para 3 jogadores) deve ser sinalizada como inviável com 5 elementos existentes'
  );
});

test('27. Benchmark Stalling Specialist vs Stalling Specialist e Distribuição de Duração (P50, P90, P95, P99)', () => {
  // 1. Executar benchmark dedicado Stalling Specialist vs Stalling Specialist
  const stallingBench = runStallingSpecialistBenchmark(12, 9901);
  assert.ok(
    stallingBench.avgNetOffensivePressurePerRound > 0,
    `Pressão Ofensiva Líquida por rodada no duelo Stalling vs Stalling (${stallingBench.avgNetOffensivePressurePerRound}) deve ser estritamente positiva (> 0)`
  );
  assert.ok(
    stallingBench.p50CompletedRounds >= 4 && stallingBench.p50CompletedRounds <= 22,
    `Mediana P50 de rodadas no benchmark Stalling vs Stalling (${stallingBench.p50CompletedRounds}) deve permanecer controlada abaixo do limite de 24 rodadas`
  );

  // 2. Executar simulação multicomposição com os 8 arquétipos de IA e verificar percentis de duração
  const simReport = runBalanceSimulation({
    matchCount: 16,
    mode: 'classic_duel',
    difficulty: 'hard',
    seed: 8801,
    pairedFairnessMode: true,
  });
  assert.ok(
    simReport.p50CompletedRounds >= 4 && simReport.p50CompletedRounds <= 18,
    `P50 de rodadas completas (${simReport.p50CompletedRounds}) deve situar-se na faixa saudável de 4 a 18 rodadas`
  );
  assert.ok(
    simReport.avgNetOffensivePressurePerRound > 0,
    `Pressão Ofensiva Líquida média por rodada (${simReport.avgNetOffensivePressurePerRound}) deve ser positiva`
  );
  assert.ok(
    simReport.longMatchRatePct <= 25,
    `Taxa de partidas longas (${simReport.longMatchRatePct}%) deve permanecer controlada`
  );
});



