import { CATALOG } from '@mm/content';
import { ELEMENT_LABEL, STATUS_INFO, type GameEvent } from '@mm/engine';

export interface HistoryEntry {
  key: string;
  turn: number;
  seat: number | null;
  kind: 'turn' | 'match' | 'ability' | 'damage' | 'heal' | 'status' | 'resource' | 'action' | 'system';
  text: string;
  /** Detalhe do cálculo (modo detalhado). */
  detail?: string;
  /** Linha relevante no modo resumido. */
  major: boolean;
}

const formName = (id: string) => CATALOG.forms[id]?.name ?? id;

/** Converte eventos reais do servidor em histórico explicável (pt-BR). */
export function describeEvents(events: readonly GameEvent[], names: (seat: number) => string, turn: number, monsterName: (seat: number, slot: number) => string): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  const push = (e: GameEvent, seat: number | null, kind: HistoryEntry['kind'], text: string, major: boolean, detail?: string) =>
    out.push({ key: `${e.root}:${e.id}`, turn, seat, kind, text, major, ...(detail ? { detail } : {}) });
  for (const e of events) {
    switch (e.type) {
      case 'TURN_STARTED':
        push(e, e.seat, 'turn', `Turno de ${names(e.seat)} (rodada ${e.round})`, true);
        break;
      case 'SWAP':
        push(e, e.seat, 'action', `${names(e.seat)} trocou (${e.a.r + 1},${e.a.c + 1}) ↔ (${e.b.r + 1},${e.b.c + 1})`, true);
        break;
      case 'ACTION_SPENT':
        push(e, e.seat, 'action', `Ação consumida (${e.reason === 'timeout' ? 'tempo esgotado' : e.reason}); restam ${e.available}`, false);
        break;
      case 'MATCH_FOUND': {
        const what = ELEMENT_LABEL[e.cat];
        const src = e.source === 'ability' ? ' (habilidade)' : e.cascade > 0 ? ` (cascata ${e.cascade})` : '';
        push(e, e.seat, 'match', `Combinação de ${e.size} ${what}${e.maxLine >= 4 ? `, linha de ${e.maxLine}` : ''}${src}`, e.maxLine >= 4 || e.cascade > 0);
        break;
      }
      case 'RESOURCE': {
        const d = e.delta;
        if (d.effective === 0 && d.requested === 0) break;
        const label = d.resource === 'mana' ? 'mana' : d.resource === 'fruits' ? 'frutas' : d.resource === 'charges' ? 'cargas' : d.resource;
        const who = d.slot !== null ? monsterName(d.seat, d.slot) : names(d.seat);
        const lost = d.requested - d.effective;
        push(e, d.seat, 'resource', `${who}: ${label} ${d.before} → ${d.after}`, false, lost > 0 ? `solicitado ${d.requested}, efetivo ${d.effective} (${d.reason}; excedente ${lost} perdido)` : d.reason);
        break;
      }
      case 'EXTRA_ACTION':
        push(e, e.seat, 'action', e.granted ? `+1 JOGADA (${e.source === 'match' ? 'combinação de 4+' : 'habilidade'}) → ${e.available}` : 'Ação extra recusada (capacidade cheia ou bônus já usado)', true);
        break;
      case 'MATCH_BONUS':
        push(e, e.seat, 'heal', `Match Bonus x${e.tier}${e.heal ? `: +${e.heal} PV` : ''}${e.damage ? `, ${e.damage} de dano` : ''}`, true);
        break;
      case 'PRIMARY':
        push(e, e.seat, 'ability', `${formName(e.formId)} usou ${e.name} (−${e.manaSpent} mana)${e.targetSeat !== null ? ` em ${names(e.targetSeat)}` : ''}`, true);
        break;
      case 'ABILITY':
        push(e, e.seat, 'ability', `${formName(e.formId)} ativou ${e.name}`, true);
        break;
      case 'ABILITY_BLOCKED':
        push(e, e.seat, 'ability', `Habilidade bloqueada: ${e.reason}`, false);
        break;
      case 'DAMAGE': {
        const parts = [`solicitado ${e.requested}`];
        if (e.mitigated) parts.push(`mitigado ${e.mitigated}`);
        if (e.absorbed) parts.push(`escudo ${e.absorbed}`);
        parts.push(`aplicado ${e.applied}`);
        push(e, e.target, 'damage', `${names(e.target)} sofreu ${e.applied} de dano (${e.label})`, true, parts.join(', '));
        break;
      }
      case 'HEAL':
        push(e, e.seat, 'heal', `${names(e.seat)} curou ${e.effective} PV (${e.label})`, true, e.wasted ? `solicitado ${e.requested}, desperdiçado ${e.wasted}` : undefined);
        break;
      case 'STATUS_APPLIED': {
        const info = STATUS_INFO[e.status.kind];
        push(e, e.status.holderSeat, 'status', `${names(e.status.holderSeat)} recebeu ${info.label}: ${info.text(e.status.magnitude, e.status.charges)}`, true);
        break;
      }
      case 'STATUS_TICK':
        push(e, e.seat, 'status', `${STATUS_INFO[e.kind].label} atuou (${e.amount})`, false);
        break;
      case 'STATUS_ENDED':
        push(e, e.seat, 'status', `${STATUS_INFO[e.kind].label} terminou em ${names(e.seat)} (${e.reason === 'expired' ? 'expirou' : e.reason === 'consumed' ? 'consumido' : e.reason === 'purified' ? 'purificado' : e.reason === 'replaced' ? 'substituído' : 'eliminação'})`, false);
        break;
      case 'CONTROL_BLOCKED':
        push(e, e.target, 'status', `${STATUS_INFO[e.kind].label} bloqueado: ${e.reason}`, true);
        break;
      case 'CONTROL_APPLIED':
        push(e, e.seat, 'action', `JOGADA BLOQUEADA: ${names(e.seat)} perdeu ${e.actionsLost} ação (restam ${e.available})`, true);
        break;
      case 'LIFECYCLE':
        if (e.to === 'COOLDOWN') push(e, e.seat, 'ability', `${monsterName(e.seat, e.slot)}: efeito encerrado, recarga de ${e.cooldownRemaining} turno(s)`, false);
        else if (e.to === 'READY' && e.from === 'COOLDOWN') push(e, e.seat, 'ability', `${monsterName(e.seat, e.slot)}: RECARGA CONCLUÍDA`, false);
        break;
      case 'EVOLVED':
        push(e, e.seat, 'action', `${formName(e.from)} evoluiu para ${formName(e.to)}!`, true);
        break;
      case 'BOOSTED':
        push(e, e.seat, 'action', `${monsterName(e.seat, e.slot)} recebeu reforço (+${e.mana} mana)`, true);
        break;
      case 'SHUFFLE':
        push(e, null, 'system', 'Sem jogadas válidas: tabuleiro embaralhado (sem consumir ação)', true);
        break;
      case 'RNG_ROLL':
        push(e, null, 'system', `Sorteio (${e.purpose}): ${e.value}${e.threshold !== null ? ` / limiar ${e.threshold}` : ''}`, false);
        break;
      case 'TIMEOUT':
        push(e, e.seat, 'system', `TEMPO ESGOTADO para ${names(e.seat)}`, true);
        break;
      case 'ACTION_CAP_REACHED':
        push(e, e.seat, 'system', 'Limite de ações manuais do turno atingido', true);
        break;
      case 'TARGET_SET':
        push(e, e.seat, 'action', `${names(e.seat)} mirou em ${names(e.target)}`, false);
        break;
      case 'ROUND_STARTED':
        if (e.pressurePct < 100) push(e, null, 'system', `Rodada ${e.round}: pressão da arena — curas e novos escudos a ${e.pressurePct}% (−${100 - e.pressurePct}%)`, true);
        break;
      case 'PLAYER_ELIMINATED':
        push(e, e.seat, 'system', `${names(e.seat)} foi eliminado (${e.reason === 'hp' ? 'sem PV' : e.reason === 'forfeit' ? 'desistência' : 'abandono'})`, true);
        break;
      case 'MATCH_ENDED':
        push(e, null, 'system', e.result.draw ? 'Partida empatada' : `Vitória de ${e.result.winners.map(names).join(' e ')}`, true);
        break;
      case 'INCIDENT':
        push(e, null, 'system', `Incidente técnico: ${e.message}`, true);
        break;
      default:
        break;
    }
  }
  return out;
}
