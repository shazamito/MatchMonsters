import {
  AIDifficulty,
  BattleState,
  BotAgentArchetype,
  GameAction,
  GemCategory,
} from '../core/rules/types';
import {
  findAllValidSwaps,
  findMatches,
  cloneBoard,
} from '../core/board/boardEngine';
import {
  applyBattleAction,
  getActivePlayer,
  getEffectiveBoostCost,
  getEffectiveEvolutionCost,
} from '../core/combat/battleEngine';
import { getMonsterById, getBaseMonsters } from '../content/monsters/catalog';
import { getMonsterFamilyId } from '../core/rules/selectionRules';
import { SeededRNG } from '../core/random/prng';

function getArchetypePreferenceScore(
  monsterId: string,
  role: string,
  archetype: BotAgentArchetype
): number {
  switch (archetype) {
    case 'attacker':
      return role === 'Atacante' ? 30 : role === 'Velocista' ? 22 : 5;
    case 'defensive':
      return role === 'Tanque' ? 30 : role === 'Suporte' ? 24 : 5;
    case 'stalling_specialist': {
      const stallPreferred = new Set([
        'bubblin',
        'mistfin',
        'mossling',
        'shelloo',
        'pebblor',
        'voidling',
        'dreamlet',
      ]);
      return stallPreferred.has(monsterId)
        ? 40
        : role === 'Tanque' || role === 'Suporte'
        ? 22
        : 4;
    }
    case 'berry_specialist': {
      const berryPreferred = new Set([
        'sproutle',
        'emberpaw',
        'bubblin',
        'blazebun',
        'orbiton',
        'zappit',
      ]);
      return berryPreferred.has(monsterId) ? 35 : 8;
    }
    case 'combo_specialist': {
      const comboPreferred = new Set([
        'voltik',
        'electroo',
        'flarelisk',
        'magmuru',
        'droplet',
        'ignix',
      ]);
      return comboPreferred.has(monsterId)
        ? 35
        : role === 'Manipulador' || role === 'Velocista'
        ? 22
        : 6;
    }
    case 'controller':
      return role === 'Controle' ? 35 : role === 'Manipulador' ? 18 : 5;
    case 'tactical_search':
    case 'balanced':
    default:
      return 15;
  }
}

/**
 * Seleciona os monstros Estágio 1 para um Bot no início da partida garantindo:
 * - Elementos distintos dentro da própria equipe
 * - Respeito a elementos proibidos (ex.: Classic Draft 4 elementos distintos)
 * - Respeito a famílias evolutivas já escolhidas (exclusividade de espécie no Modo Clássico)
 * - Preferência opcional por arquétipo tático (§22, §23)
 */
export function selectBotMonsters(
  _difficulty: AIDifficulty,
  count = 2,
  seed = Date.now(),
  forbiddenElements: string[] = [],
  excludedMonsterOrFamilyIds: string[] = [],
  archetype: BotAgentArchetype = 'balanced'
): string[] {
  const rng = new SeededRNG(seed);
  const forbiddenFamilies = new Set(
    excludedMonsterOrFamilyIds.map((id) => getMonsterFamilyId(id))
  );

  const availableBase = getBaseMonsters().filter(
    (m) =>
      !forbiddenElements.includes(m.element) &&
      !forbiddenFamilies.has(getMonsterFamilyId(m.id))
  );

  // Caso o pool filtrado seja menor que count (ex.: 6 jogadores com restrições relaxadas), faz fallback gradual
  const pool =
    availableBase.length >= count
      ? availableBase
      : getBaseMonsters().filter((m) => !forbiddenFamilies.has(getMonsterFamilyId(m.id)));

  const finalPool = pool.length >= count ? pool : getBaseMonsters();

  const shuffled = rng.shuffle([...finalPool]);
  if (archetype !== 'balanced') {
    shuffled.sort(
      (a, b) =>
        getArchetypePreferenceScore(b.id, b.role, archetype) -
        getArchetypePreferenceScore(a.id, a.role, archetype)
    );
  }

  const chosen: string[] = [];
  const usedElements = new Set<string>(forbiddenElements);
  const usedFamilies = new Set<string>(forbiddenFamilies);

  for (const m of shuffled) {
    const fam = getMonsterFamilyId(m.id);
    if (!usedElements.has(m.element) && !usedFamilies.has(fam)) {
      chosen.push(m.id);
      usedElements.add(m.element);
      usedFamilies.add(fam);
      if (chosen.length >= count) break;
    }
  }

  // Fallback se ainda faltarem slots (garantindo sempre elementos distintos na própria equipe)
  if (chosen.length < count) {
    const ownElements = new Set(
      chosen.map((id) => getMonsterById(id)?.element).filter(Boolean)
    );
    for (const m of shuffled) {
      if (!chosen.includes(m.id) && !ownElements.has(m.element)) {
        chosen.push(m.id);
        ownElements.add(m.element);
        if (chosen.length >= count) break;
      }
    }
  }

  while (chosen.length < count && shuffled.length > 0) {
    const candidate = shuffled[chosen.length % shuffled.length].id;
    if (!chosen.includes(candidate)) {
      chosen.push(candidate);
    } else {
      break;
    }
  }

  return chosen;
}

/**
 * Escolhe a melhor ação (Evolução, Boost, Seleção de Alvo ou Troca de Gemas)
 * para o bot ativo usando heurísticas do motor de jogo e arquétipos táticos (§22).
 */
export function chooseBotAction(
  state: BattleState,
  difficulty: AIDifficulty = 'normal',
  archetype: BotAgentArchetype = 'balanced'
): GameAction | null {
  if (state.status !== 'playing') return null;
  const bot = getActivePlayer(state);
  if (!bot || bot.isEliminated) return null;

  const actionId = `bot_${bot.id}_t${state.turnNumber}_m${state.movesRemaining}_v${state.version}`;

  // 1. Em partidas com múltiplos inimigos, selecionar o melhor alvo (menor vida efetiva)
  const enemies = state.players.filter(
    (p) => !p.isEliminated && p.id !== bot.id && p.teamId !== bot.teamId
  );
  if (enemies.length > 1 && (difficulty === 'hard' || difficulty === 'expert')) {
    const sortedEnemies = [...enemies].sort(
      (a, b) => a.hp + a.shield * 0.7 - (b.hp + b.shield * 0.7)
    );
    const bestTarget = sortedEnemies[0];
    if (bestTarget && bot.selectedTargetId !== bestTarget.id) {
      return {
        type: 'SELECT_TARGET',
        actionId: `${actionId}_target`,
        playerId: bot.id,
        targetPlayerId: bestTarget.id,
      };
    }
  }

  // 2. Avaliar Evolução ou Boost (Normal, Difícil, Especialista)
  if (difficulty !== 'easy') {
    const evoCost = getEffectiveEvolutionCost(state);
    if (
      bot.berries >= evoCost &&
      state.movesRemaining >= state.rules.evolutionMovesCost
    ) {
      for (let i = 0; i < bot.monsters.length; i++) {
        const m = bot.monsters[i];
        const def = getMonsterById(m.definitionId);
        if (def?.evolution) {
          return {
            type: 'EVOLVE_MONSTER',
            actionId,
            playerId: bot.id,
            monsterIndex: i,
          };
        }
      }
    }

    const boostCost = getEffectiveBoostCost(state);
    if (
      bot.berries >= boostCost &&
      state.movesRemaining >= state.rules.boostMovesCost
    ) {
      for (let i = 0; i < bot.monsters.length; i++) {
        const m = bot.monsters[i];
        const def = getMonsterById(m.definitionId);
        if (!def || !m.isEvolved) continue;
        if (m.currentMana >= def.manaCost) continue;
        // §29: o Boost só compensa quando REALMENTE completa a mana e dispara
        // a habilidade primária; caso contrário desperdiça uma jogada sem
        // qualquer efeito (a primária independe de cooldown, mas o Reforço
        // não pode ser usado para "queimar" ação).
        const completesMana =
          m.currentMana + state.rules.boostManaAmount >= def.manaCost;
        if (completesMana) {
          return {
            type: 'BOOST_MONSTER',
            actionId,
            playerId: bot.id,
            monsterIndex: i,
          };
        }
      }
    }
  }

  // 3. Avaliar todos os swaps válidos no tabuleiro
  const validSwaps = findAllValidSwaps(state.board);
  if (validSwaps.length === 0) {
    return {
      type: 'END_TURN_TIMEOUT',
      actionId,
      playerId: bot.id,
    };
  }

  if (difficulty === 'easy') {
    const pickIdx = (state.turnNumber + state.version) % validSwaps.length;
    const chosen = validSwaps[pickIdx];
    return {
      type: 'SWAP_GEMS',
      actionId,
      playerId: bot.id,
      from: chosen.from,
      to: chosen.to,
    };
  }

  const wantedElements = new Set<GemCategory>();
  for (const m of bot.monsters) {
    const def = getMonsterById(m.definitionId);
    if (def) wantedElements.add(def.element);
  }

  const enemyElements = new Set<GemCategory>();
  for (const enemy of enemies) {
    for (const em of enemy.monsters) {
      const def = getMonsterById(em.definitionId);
      if (def) enemyElements.add(def.element);
    }
  }

  let bestSwap = validSwaps[0];
  let bestScore = -Infinity;

  // Pesos modulados pelo arquétipo tático (§22)
  const wHpDamage =
    archetype === 'attacker'
      ? 25
      : archetype === 'stalling_specialist' || archetype === 'defensive'
      ? 16
      : 20;
  const wShieldDamage = archetype === 'attacker' ? 14 : 11;
  const wEffectiveHeal =
    archetype === 'stalling_specialist' || archetype === 'defensive' ? 19 : 14;
  const wShieldGain =
    archetype === 'stalling_specialist' || archetype === 'defensive' ? 12 : 8;
  const wMana = archetype === 'controller' ? 12 : 9;
  const wBerry = archetype === 'berry_specialist' ? 16 : 10;
  const wExtraMove = archetype === 'combo_specialist' ? 75 : 60;

  for (const swap of validSwaps) {
    let score = 0;

    if (difficulty === 'normal') {
      const testBoard = cloneBoard(state.board);
      const tA = testBoard[swap.from.row][swap.from.col];
      const tB = testBoard[swap.to.row][swap.to.col];
      testBoard[swap.from.row][swap.from.col] = {
        ...tB,
        row: swap.from.row,
        col: swap.from.col,
      };
      testBoard[swap.to.row][swap.to.col] = {
        ...tA,
        row: swap.to.row,
        col: swap.to.col,
      };

      const matches = findMatches(testBoard);
      for (const m of matches) {
        if (m.grantsExtraMove) score += 48;
        if (wantedElements.has(m.category)) {
          score += m.length * 14;
        } else if (m.category === 'berry') {
          score += m.length * (archetype === 'berry_specialist' ? 16 : 11);
        } else if (enemyElements.has(m.category)) {
          // Negar cor do oponente também tem valor tático
          score += m.length * (archetype === 'controller' ? 9 : 6);
        } else {
          score += m.length * 4;
        }
      }
    } else {
      // Hard, Expert & Tactical Search: simula a ação usando APENAS o tabuleiro visível
      // e uma semente hipotética independente (NUNCA lê state.rngState real — §22)
      const blindState = {
        ...state,
        rngState:
          ((state.turnNumber * 9973 +
            state.version * 313 +
            swap.from.row * 71 +
            swap.from.col * 17 +
            swap.to.row * 13 +
            swap.to.col * 7) %
            2147483646) +
          1,
      };
      const simAction: GameAction = {
        type: 'SWAP_GEMS',
        actionId: `sim_${swap.from.row}_${swap.from.col}_${swap.to.row}_${swap.to.col}`,
        playerId: bot.id,
        from: swap.from,
        to: swap.to,
      };
      const simRes = applyBattleAction(blindState, simAction);
      if (simRes.valid) {
        const simBot = simRes.state.players.find((p) => p.id === bot.id)!;
        const hpDamageDelta =
          simBot.stats.effectiveHpDamageDealt - bot.stats.effectiveHpDamageDealt;
        const shieldDamageDelta =
          simBot.stats.shieldDamageDealt - bot.stats.shieldDamageDealt;
        const effectiveHealDelta =
          simBot.stats.effectiveHealingDone - bot.stats.effectiveHealingDone;
        const overhealDelta =
          simBot.stats.overhealDone - bot.stats.overhealDone;
        const shieldGainDelta = Math.max(0, simBot.shield - bot.shield);
        const manaDelta = simBot.stats.manaCollected - bot.stats.manaCollected;
        const berryDelta =
          simBot.stats.berriesCollected - bot.stats.berriesCollected;
        const extraMovesDelta =
          simBot.stats.extraMovesEarned - bot.stats.extraMovesEarned;
        // §29: valoriza ações que efetivamente ativam a habilidade secundária
        // (respeitando cooldown) em vez de apenas gerar recursos.
        const secondaryCastDelta =
          (simBot.stats.secondaryCasts || 0) - (bot.stats.secondaryCasts || 0);
        const abilityBlockedDelta =
          (simBot.stats.abilityBlocks || 0) - (bot.stats.abilityBlocks || 0);

        score += hpDamageDelta * wHpDamage;
        score += shieldDamageDelta * wShieldDamage;
        score += effectiveHealDelta * wEffectiveHeal;
        score -= overhealDelta * 3; // Penaliza desperdício de cura em vida cheia
        score += shieldGainDelta * wShieldGain;
        score += manaDelta * wMana;
        score += berryDelta * wBerry;
        score += extraMovesDelta * wExtraMove;
        score += secondaryCastDelta * 26;
        // Ativações bloqueadas por recarga não são erro tático: apenas não
        // somam valor. Um pequeno bônus evita que o bot evite combos úteis.
        score -= Math.max(0, abilityBlockedDelta) * 0.5;

        // Recompensa letal imediato
        const simEnemy = simRes.state.players.find(
          (p) => p.id !== bot.id && p.teamId !== bot.teamId
        );
        if (simEnemy && (simEnemy.hp <= 0 || simEnemy.isEliminated)) {
          score += 1000;
        }

        if (difficulty === 'expert' || archetype === 'tactical_search') {
          const nextEnemy = enemies[0];
          if (nextEnemy) {
            const oppSwaps = findAllValidSwaps(simRes.state.board);
            let maxEnemyThreat = 0;
            const inspectLimit = archetype === 'tactical_search' ? 18 : 12;
            for (const os of oppSwaps.slice(0, inspectLimit)) {
              const tb = cloneBoard(simRes.state.board);
              const a = tb[os.from.row][os.from.col];
              const b = tb[os.to.row][os.to.col];
              tb[os.from.row][os.from.col] = {
                ...b,
                row: os.from.row,
                col: os.from.col,
              };
              tb[os.to.row][os.to.col] = {
                ...a,
                row: os.to.row,
                col: os.to.col,
              };
              const ms = findMatches(tb);
              for (const m of ms) {
                if (m.grantsExtraMove)
                  maxEnemyThreat = Math.max(maxEnemyThreat, 38);
                if (enemyElements.has(m.category)) {
                  maxEnemyThreat = Math.max(maxEnemyThreat, m.length * 9);
                }
              }
            }
            score -= maxEnemyThreat;
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestSwap = swap;
    }
  }

  return {
    type: 'SWAP_GEMS',
    actionId,
    playerId: bot.id,
    from: bestSwap.from,
    to: bestSwap.to,
  };
}
