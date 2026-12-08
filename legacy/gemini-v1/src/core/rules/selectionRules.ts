import {
  DEFAULT_CLASSIC_RULES,
  ElementType,
  MatchRulesConfig,
  MonsterDefinition,
} from './types';
import {
  getMonsterById,
  getStage1Monsters,
  MONSTER_CATALOG,
} from '../../content/monsters/catalog';

/**
 * Returns the canonical evolutionary family ID (base stage-1 species ID)
 * for any monster definition or monster ID, preventing duplicate-species
 * bypass via skins or evolved stage-2 forms (§19).
 */
export function getMonsterFamilyId(
  monsterOrId: string | MonsterDefinition
): string {
  const def =
    typeof monsterOrId === 'string' ? getMonsterById(monsterOrId) : monsterOrId;
  if (!def) {
    return typeof monsterOrId === 'string' ? monsterOrId : '';
  }
  if (def.familyId) {
    return def.familyId;
  }
  if (def.stage === 1) {
    return def.id;
  }
  if (def.evolvesFrom) {
    const parent = getMonsterById(def.evolvesFrom);
    return parent ? parent.id : def.evolvesFrom;
  }
  return def.id;
}

export interface SelectionValidationResult {
  valid: boolean;
  feasible?: boolean;
  reason?: string;
  code?:
    | 'INVALID_COUNT'
    | 'UNKNOWN_MONSTER'
    | 'STAGE_2_DIRECT_PICK_FORBIDDEN'
    | 'BANNED_MONSTER'
    | 'DUPLICATE_IN_OWN_TEAM'
    | 'SAME_ELEMENT_IN_OWN_TEAM'
    | 'DUPLICATE_SPECIES_ACROSS_PLAYERS'
    | 'DUPLICATE_SPECIES_IN_ALLIANCE'
    | 'DRAFT_ELEMENT_ALREADY_TAKEN'
    | 'CATALOG_INFEASIBLE';
  conflictingMonsterId?: string;
}

export interface PlayerSelectionInput {
  playerId: string;
  teamId?: number;
  monsterIds: string[];
}

/**
 * Validates a single player's team selection or a full match roster
 * against Classic Mode & Expanded Multiplayer rules (§19 & §20).
 */
export function validateMatchSelections(
  selections: PlayerSelectionInput[],
  partialRules?: Partial<MatchRulesConfig>
): SelectionValidationResult {
  const rules: MatchRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...partialRules,
  };

  const isClassicMode =
    rules.mode === 'classic_duel' ||
    rules.mode === 'vs_ai' ||
    rules.mode === 'tournament';

  const disallowCrossPlayerDuplicateSpecies =
    rules.allowDuplicateSpeciesAcrossPlayers !== undefined
      ? !rules.allowDuplicateSpeciesAcrossPlayers
      : isClassicMode || !rules.allowDuplicateMonsters;

  const enforceDraftElementExclusivity =
    rules.selectionMode === 'classic_draft' &&
    (rules.classicDraftElementExclusivity ?? true);

  const globalSeenFamilies = new Map<string, string>(); // familyId -> playerId
  const allianceSeenFamilies = new Map<string, string>(); // `${teamId}:${familyId}` -> playerId
  const globalSeenElements = new Map<ElementType, string>(); // element -> playerId

  for (const sel of selections) {
    if (sel.monsterIds.length !== rules.monstersPerPlayer) {
      return {
        valid: false,
        code: 'INVALID_COUNT',
        reason: `O jogador ${sel.playerId} deve selecionar exatamente ${rules.monstersPerPlayer} monstros (recebido: ${sel.monsterIds.length}).`,
      };
    }

    const ownFamilies = new Set<string>();
    const ownElements = new Set<ElementType>();

    for (const rawId of sel.monsterIds) {
      const def = getMonsterById(rawId);
      if (!def) {
        return {
          valid: false,
          code: 'UNKNOWN_MONSTER',
          conflictingMonsterId: rawId,
          reason: `Monstro desconhecido: ${rawId}.`,
        };
      }

      if (def.stage !== 1) {
        return {
          valid: false,
          code: 'STAGE_2_DIRECT_PICK_FORBIDDEN',
          conflictingMonsterId: def.id,
          reason: `Não é permitido selecionar a forma evoluída (${def.name}) diretamente antes da partida.`,
        };
      }

      if (rules.bannedMonsterIds.includes(def.id)) {
        return {
          valid: false,
          code: 'BANNED_MONSTER',
          conflictingMonsterId: def.id,
          reason: `O monstro ${def.name} está banido nesta configuração de partida.`,
        };
      }

      const familyId = getMonsterFamilyId(def);

      if (ownFamilies.has(familyId)) {
        return {
          valid: false,
          code: 'DUPLICATE_IN_OWN_TEAM',
          conflictingMonsterId: def.id,
          reason: `Não é permitido selecionar dois monstros da mesma espécie (${def.name}) na mesma equipe.`,
        };
      }
      ownFamilies.add(familyId);

      if (!rules.allowSameElementInTeam && ownElements.has(def.element)) {
        return {
          valid: false,
          code: 'SAME_ELEMENT_IN_OWN_TEAM',
          conflictingMonsterId: def.id,
          reason: `A dupla de um jogador deve conter 2 elementos diferentes (elemento repetido: ${def.element}).`,
        };
      }
      ownElements.add(def.element);

      if (disallowCrossPlayerDuplicateSpecies) {
        const existingOwner = globalSeenFamilies.get(familyId);
        if (existingOwner && existingOwner !== sel.playerId) {
          return {
            valid: false,
            code: 'DUPLICATE_SPECIES_ACROSS_PLAYERS',
            conflictingMonsterId: def.id,
            reason: `A espécie ${def.name} já foi escolhida por outro jogador nesta partida clássica.`,
          };
        }
        globalSeenFamilies.set(familyId, sel.playerId);
      }

      if (rules.allySpeciesExclusivity && sel.teamId !== undefined) {
        const allianceKey = `${sel.teamId}:${familyId}`;
        const existingAlly = allianceSeenFamilies.get(allianceKey);
        if (existingAlly && existingAlly !== sel.playerId) {
          return {
            valid: false,
            code: 'DUPLICATE_SPECIES_IN_ALLIANCE',
            conflictingMonsterId: def.id,
            reason: `A espécie ${def.name} já foi escolhida por um aliado na mesma equipe.`,
          };
        }
        allianceSeenFamilies.set(allianceKey, sel.playerId);
      }

      if (
        enforceDraftElementExclusivity ||
        rules.allowSameElementAcrossPlayers === false
      ) {
        const existingElementOwner = globalSeenElements.get(def.element);
        if (existingElementOwner) {
          return {
            valid: false,
            code: 'DRAFT_ELEMENT_ALREADY_TAKEN',
            conflictingMonsterId: def.id,
            reason: `No modo Draft Clássico, o elemento ${def.element} já foi escolhido na partida e não pode ser repetido.`,
          };
        }
        globalSeenElements.set(def.element, sel.playerId);
      }
    }
  }

  return { valid: true };
}

/**
 * Validates a single incremental pick during Classic Draft (`A1 -> B1 -> B2 -> A2`).
 * In Classic Draft:
 * - Total 4 picks across 2 players must have 4 distinct elements.
 * - No species can be repeated.
 * - Only stage-1 monsters can be picked.
 */
export function canPickMonsterInDraft(
  candidateMonsterId: string,
  pickingPlayerCurrentIds: string[],
  allLockedMonsterIdsAcrossPlayers: string[],
  partialRules?: Partial<MatchRulesConfig>
): SelectionValidationResult {
  const rules: MatchRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...partialRules,
  };
  const def = getMonsterById(candidateMonsterId);
  if (!def) {
    return {
      valid: false,
      code: 'UNKNOWN_MONSTER',
      reason: `Monstro inválido: ${candidateMonsterId}`,
    };
  }
  if (def.stage !== 1) {
    return {
      valid: false,
      code: 'STAGE_2_DIRECT_PICK_FORBIDDEN',
      reason: 'Formas evoluídas de Estágio 2 não podem ser escolhidas no draft.',
    };
  }
  if (rules.bannedMonsterIds.includes(def.id)) {
    return {
      valid: false,
      code: 'BANNED_MONSTER',
      reason: `${def.name} está banido.`,
    };
  }

  const candidateFamily = getMonsterFamilyId(def);
  for (const lockedId of allLockedMonsterIdsAcrossPlayers) {
    const lockedDef = getMonsterById(lockedId);
    if (!lockedDef) continue;
    if (getMonsterFamilyId(lockedDef) === candidateFamily) {
      return {
        valid: false,
        code: 'DUPLICATE_SPECIES_ACROSS_PLAYERS',
        conflictingMonsterId: def.id,
        reason: `${def.name} já foi selecionado nesta partida.`,
      };
    }
    if (
      (rules.selectionMode === 'classic_draft' &&
        (rules.classicDraftElementExclusivity ?? true)) ||
      rules.allowSameElementAcrossPlayers === false
    ) {
      if (lockedDef.element === def.element) {
        return {
          valid: false,
          code: 'DRAFT_ELEMENT_ALREADY_TAKEN',
          conflictingMonsterId: def.id,
          reason: `O elemento ${def.element} já foi selecionado no Draft Clássico.`,
        };
      }
    }
  }

  if (!rules.allowSameElementInTeam) {
    for (const ownId of pickingPlayerCurrentIds) {
      const ownDef = getMonsterById(ownId);
      if (ownDef && ownDef.element === def.element) {
        return {
          valid: false,
          code: 'SAME_ELEMENT_IN_OWN_TEAM',
          conflictingMonsterId: def.id,
          reason: `Sua dupla já possui um monstro do elemento ${def.element}.`,
        };
      }
    }
  }

  return { valid: true };
}

export interface BlindPickConflictResolution {
  hasConflict: boolean;
  conflictingFamilyIds: string[];
  playerRequiredToRepickId?: string;
  replacedMonsterId?: string;
  suggestedReplacementId?: string;
  resolvedSelections: PlayerSelectionInput[];
}

/**
 * Deterministically and impartially resolves simultaneous blind pick (`all_pick`)
 * species collisions between players (§19).
 * Uses a deterministic hash of `(matchSeed, familyId)` so neither player is
 * systematically favored, and replaces or requests a re-pick for the conflicting slot
 * without leaking the opponent's non-conflicting secret pick.
 */
export function resolveSimultaneousPickConflict(
  selections: PlayerSelectionInput[],
  matchSeed: number,
  partialRules?: Partial<MatchRulesConfig>
): BlindPickConflictResolution {
  const rules: MatchRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...partialRules,
  };
  if (rules.allowDuplicateSpeciesAcrossPlayers) {
    return {
      hasConflict: false,
      conflictingFamilyIds: [],
      resolvedSelections: selections,
    };
  }

  const cloned: PlayerSelectionInput[] = selections.map((s) => ({
    ...s,
    monsterIds: [...s.monsterIds],
  }));

  const familyOwners = new Map<
    string,
    { playerIndex: number; slotIndex: number; monsterId: string }[]
  >();

  cloned.forEach((sel, pIdx) => {
    sel.monsterIds.forEach((mId, sIdx) => {
      const fam = getMonsterFamilyId(mId);
      const list = familyOwners.get(fam) || [];
      list.push({ playerIndex: pIdx, slotIndex: sIdx, monsterId: mId });
      familyOwners.set(fam, list);
    });
  });

  const conflictingFamilyIds: string[] = [];
  let playerRequiredToRepickId: string | undefined;
  let replacedMonsterId: string | undefined;
  let suggestedReplacementId: string | undefined;

  const usedFamilies = new Set<string>(familyOwners.keys());
  const stage1Pool = getStage1Monsters().filter(
    (m) => !rules.bannedMonsterIds.includes(m.id)
  );

  for (const [famId, occurrences] of familyOwners.entries()) {
    if (occurrences.length <= 1) continue;
    conflictingFamilyIds.push(famId);

    // Deterministic impartial priority using seed + familyId char sum
    const charSum = famId
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const keepOccurrenceIdx = Math.abs(matchSeed + charSum) % occurrences.length;

    for (let i = 0; i < occurrences.length; i++) {
      if (i === keepOccurrenceIdx) continue;
      const loser = occurrences[i];
      const playerSel = cloned[loser.playerIndex];
      const originalDef = getMonsterById(loser.monsterId);
      playerRequiredToRepickId = playerSel.playerId;
      replacedMonsterId = loser.monsterId;

      const partnerElements = new Set<ElementType>();
      playerSel.monsterIds.forEach((id, idx) => {
        if (idx !== loser.slotIndex) {
          const d = getMonsterById(id);
          if (d) partnerElements.add(d.element);
        }
      });

      // Prefer a stage-1 monster of the same element first so the player's elemental plan stays intact
      const replacement =
        stage1Pool.find(
          (m) =>
            !usedFamilies.has(getMonsterFamilyId(m)) &&
            originalDef &&
            m.element === originalDef.element &&
            (rules.allowSameElementInTeam || !partnerElements.has(m.element))
        ) ||
        stage1Pool.find(
          (m) =>
            !usedFamilies.has(getMonsterFamilyId(m)) &&
            (rules.allowSameElementInTeam || !partnerElements.has(m.element))
        );

      if (replacement) {
        playerSel.monsterIds[loser.slotIndex] = replacement.id;
        usedFamilies.add(getMonsterFamilyId(replacement));
        suggestedReplacementId = replacement.id;
      }
    }
  }

  return {
    hasConflict: conflictingFamilyIds.length > 0,
    conflictingFamilyIds,
    playerRequiredToRepickId,
    replacedMonsterId,
    suggestedReplacementId,
    resolvedSelections: cloned,
  };
}

/**
 * Validates before starting a match whether the catalog has enough eligible Stage-1 species
 * and elements to satisfy the chosen multiplayer configuration (2 to 6 players, §20).
 */
export function validateMultiplayerConfigFeasibility(
  playerCount: number,
  partialRules?: Partial<MatchRulesConfig>
): SelectionValidationResult {
  const rules: MatchRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...partialRules,
  };
  const availableStage1 = MONSTER_CATALOG.filter(
    (m) => m.stage === 1 && !rules.bannedMonsterIds.includes(m.id)
  );
  const totalSlotsNeeded = playerCount * rules.monstersPerPlayer;

  const disallowCrossPlayerDuplicates =
    rules.allowDuplicateSpeciesAcrossPlayers !== undefined
      ? !rules.allowDuplicateSpeciesAcrossPlayers
      : !rules.allowDuplicateMonsters;

  if (
    disallowCrossPlayerDuplicates &&
    availableStage1.length < totalSlotsNeeded
  ) {
    return {
      valid: false,
      feasible: false,
      code: 'CATALOG_INFEASIBLE',
      reason: `O catálogo possui apenas ${availableStage1.length} espécies elegíveis de Estágio 1, mas a partida exige ${totalSlotsNeeded} escolhas exclusivas.`,
    };
  }

  const distinctElementsAvailable = new Set(
    availableStage1.map((m) => m.element)
  ).size;

  if (
    !rules.allowSameElementInTeam &&
    distinctElementsAvailable < rules.monstersPerPlayer
  ) {
    return {
      valid: false,
      feasible: false,
      code: 'CATALOG_INFEASIBLE',
      reason: `Cada equipe exige ${rules.monstersPerPlayer} elementos distintos, mas apenas ${distinctElementsAvailable} elementos estão disponíveis após banimentos.`,
    };
  }

  if (
    (rules.selectionMode === 'classic_draft' &&
      (rules.classicDraftElementExclusivity ?? true)) ||
    rules.allowSameElementAcrossPlayers === false
  ) {
    if (distinctElementsAvailable < totalSlotsNeeded) {
      return {
        valid: false,
        feasible: false,
        code: 'CATALOG_INFEASIBLE',
        reason: `Exclusividade global de elementos exige ${totalSlotsNeeded} elementos distintos, mas o jogo possui ${distinctElementsAvailable} elementos (${playerCount} jogadores × ${rules.monstersPerPlayer} monstros). Desative a exclusividade global de elementos para 3+ jogadores.`,
      };
    }
  }

  return { valid: true, feasible: true };
}
