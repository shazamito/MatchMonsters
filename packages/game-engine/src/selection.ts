import { MODES } from './config.ts';
import type { Catalog, Mode } from './types.ts';

export type PickMode = 'free' | 'draft';

export interface SelectionOptions {
  mode: Mode;
  pickMode: PickMode;
  /** Somente FFA/2x2 em sala personalizada: permite espécies repetidas entre jogadores diferentes. */
  allowDuplicates: boolean;
}

export interface SelectionProblem {
  seat: number | null;
  code:
    | 'WRONG_COUNT'
    | 'UNKNOWN_FORM'
    | 'EVOLVED_FORM'
    | 'SAME_ELEMENT'
    | 'SAME_SPECIES_IN_TEAM'
    | 'FAMILY_TAKEN_BY_OPPONENT'
    | 'SPECIES_TAKEN'
    | 'DRAFT_ELEMENT_TAKEN';
  formId?: string;
  message: string;
}

/** Valida a equipe de um jogador: 2 formas base, elementos iniciais diferentes, espécies diferentes. */
export function validateTeam(catalog: Catalog, seat: number | null, formIds: readonly string[]): SelectionProblem[] {
  const out: SelectionProblem[] = [];
  if (formIds.length !== 2) {
    out.push({ seat, code: 'WRONG_COUNT', message: 'Escolha exatamente dois monstros.' });
    return out;
  }
  const forms = formIds.map((id) => catalog.forms[id]);
  forms.forEach((f, i) => {
    if (!f) out.push({ seat, code: 'UNKNOWN_FORM', formId: formIds[i], message: 'Monstro desconhecido.' });
    else if (f.stage !== 1) out.push({ seat, code: 'EVOLVED_FORM', formId: f.id, message: 'Evoluções não podem ser escolhidas diretamente.' });
  });
  if (out.length) return out;
  if (forms[0]!.familyId === forms[1]!.familyId) {
    out.push({ seat, code: 'SAME_SPECIES_IN_TEAM', message: 'Os dois monstros devem ser de espécies diferentes.' });
  }
  if (forms[0]!.element === forms[1]!.element) {
    out.push({ seat, code: 'SAME_ELEMENT', message: 'Os dois monstros devem ter elementos iniciais diferentes.' });
  }
  return out;
}

/**
 * Valida o conjunto de seleções da partida (servidor antes de iniciar).
 * Duelo [R]: proíbe a mesma família evolutiva entre adversários (independe de skin/forma).
 * Draft de duelo [REF]: quatro elementos distintos globalmente.
 * FFA/2x2 [D]: espécies únicas globalmente por padrão; duplicatas apenas por opção explícita.
 */
export function validateSelections(
  catalog: Catalog,
  opts: SelectionOptions,
  picks: ReadonlyMap<number, readonly string[]>,
): SelectionProblem[] {
  const out: SelectionProblem[] = [];
  const info = MODES[opts.mode];
  for (const [seat, ids] of picks) out.push(...validateTeam(catalog, seat, ids));
  if (out.length) return out;
  const seats = [...picks.keys()].sort((a, b) => a - b);
  for (let i = 0; i < seats.length; i++) {
    for (let j = i + 1; j < seats.length; j++) {
      const a = seats[i]!;
      const b = seats[j]!;
      const famA = picks.get(a)!.map((id) => catalog.forms[id]!.familyId);
      const famB = picks.get(b)!.map((id) => catalog.forms[id]!.familyId);
      const shared = famA.filter((f) => famB.includes(f));
      if (shared.length === 0) continue;
      const opponents = info.teams[a] !== info.teams[b];
      if (opts.mode === 'duel' && opponents) {
        out.push({ seat: b, code: 'FAMILY_TAKEN_BY_OPPONENT', message: 'No clássico a mesma espécie não pode estar nos dois lados.' });
      } else if (opts.mode !== 'duel' && !opts.allowDuplicates) {
        out.push({ seat: b, code: 'SPECIES_TAKEN', message: 'Espécie já escolhida por outro jogador (espécies únicas nesta sala).' });
      } else if (!opponents) {
        out.push({ seat: b, code: 'SPECIES_TAKEN', message: 'Aliados não podem repetir espécie.' });
      }
    }
  }
  if (opts.mode === 'duel' && opts.pickMode === 'draft') {
    const els = [...picks.values()].flat().map((id) => catalog.forms[id]!.element);
    if (new Set(els).size !== els.length) {
      out.push({ seat: null, code: 'DRAFT_ELEMENT_TAKEN', message: 'No Draft clássico os quatro elementos devem ser distintos.' });
    }
  }
  return out;
}

/** Ordem de escolhas do draft: duelo A-B-B-A [REF]; 3–4 jogadores em serpente [D]. */
export function draftOrder(pickers: readonly number[]): number[] {
  if (pickers.length === 2) return [pickers[0]!, pickers[1]!, pickers[1]!, pickers[0]!];
  return [...pickers, ...[...pickers].reverse()];
}

/** Escolha individual no draft: verifica disponibilidade dado o que já foi escolhido. */
export function checkDraftPick(
  catalog: Catalog,
  opts: SelectionOptions,
  seat: number,
  formId: string,
  current: ReadonlyMap<number, readonly string[]>,
): SelectionProblem | null {
  const f = catalog.forms[formId];
  if (!f) return { seat, code: 'UNKNOWN_FORM', message: 'Monstro desconhecido.' };
  if (f.stage !== 1) return { seat, code: 'EVOLVED_FORM', message: 'Evoluções não podem ser escolhidas diretamente.' };
  const mine = (current.get(seat) ?? []).map((id) => catalog.forms[id]!);
  if (mine.length >= 2) return { seat, code: 'WRONG_COUNT', message: 'Equipe já completa.' };
  if (mine.some((m) => m.familyId === f.familyId)) return { seat, code: 'SAME_SPECIES_IN_TEAM', message: 'Espécie já está na sua equipe.' };
  if (mine.some((m) => m.element === f.element)) return { seat, code: 'SAME_ELEMENT', message: 'Elemento já está na sua equipe.' };
  const info = MODES[opts.mode];
  for (const [other, ids] of current) {
    if (other === seat) continue;
    const forms = ids.map((id) => catalog.forms[id]!);
    const opponents = info.teams[other] !== info.teams[seat];
    if (forms.some((x) => x.familyId === f.familyId)) {
      if (opts.mode === 'duel' && opponents) return { seat, code: 'FAMILY_TAKEN_BY_OPPONENT', message: 'Espécie já escolhida pelo adversário.' };
      if (opts.mode !== 'duel' && (!opts.allowDuplicates || !opponents)) return { seat, code: 'SPECIES_TAKEN', message: 'Espécie já escolhida.' };
    }
    if (opts.mode === 'duel' && opts.pickMode === 'draft' && forms.some((x) => x.element === f.element)) {
      return { seat, code: 'DRAFT_ELEMENT_TAKEN', message: 'Elemento já escolhido no Draft clássico.' };
    }
  }
  return null;
}

/**
 * Conflitos em escolhas simultâneas secretas: quem tem maior prioridade (ordem sorteada) mantém;
 * os demais são solicitados a escolher novamente, sem troca automática. Revela-se apenas a espécie indisponível.
 */
export function resolvePickConflicts(
  catalog: Catalog,
  opts: SelectionOptions,
  picks: ReadonlyMap<number, readonly string[]>,
  priority: readonly number[],
): Map<number, string[]> {
  const accepted = new Map<number, readonly string[]>();
  const conflicts = new Map<number, string[]>();
  for (const seat of priority) {
    const ids = picks.get(seat);
    if (!ids) continue;
    const bad: string[] = [];
    for (const id of ids) {
      const probe = new Map(accepted);
      probe.set(seat, ids.filter((x) => x !== id));
      const problem = checkDraftPick(catalog, { ...opts, pickMode: 'free' }, seat, id, probe);
      if (problem && (problem.code === 'FAMILY_TAKEN_BY_OPPONENT' || problem.code === 'SPECIES_TAKEN')) bad.push(id);
    }
    if (bad.length) conflicts.set(seat, bad);
    else accepted.set(seat, ids);
  }
  return conflicts;
}
