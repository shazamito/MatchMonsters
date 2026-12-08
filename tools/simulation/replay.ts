/**
 * Replay/auditoria determinística.
 *
 *   npm run replay -- --export match-monsters-ABC234-1.json
 *       Histórico exportado pela tela de resultado (semente revelada + entradas públicas reconstruídas).
 *       Reexecuta o motor e confere vida final, resultado e versão de estado.
 *   npm run replay -- --journal diario.json
 *       Diário do servidor { seed: hex|number[], config, picks, firstSeat, inputs: [{k:'a',seat,intent}|{k:'s',input}] }.
 *   npm run replay -- --sim reports/tmp/smoke.matches.jsonl --match duel-12
 *       Partida do simulador (gerada com --matches-jsonl): reexecuta e compara o hash final.
 */
import { readFileSync } from 'node:fs';
import { CATALOG } from '@mm/content';
import { ENGINE_VERSION, replayMatch, seedFromHex, type MatchConfig, type MatchResult, type ReplayInput } from '@mm/engine';
import { hashState, playMatch, type MatchRecord } from './lib/match.ts';

const args = process.argv.slice(2);
const opt = (k: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const seedOf = (s: unknown): number[] => (typeof s === 'string' ? seedFromHex(s) : Array.isArray(s) ? s.map((x) => Number(x) >>> 0) : fail('semente ausente'));

if (opt('export')) {
  const data = JSON.parse(readFileSync(opt('export')!, 'utf8')) as {
    matchId: string;
    versions: { engine: string };
    config: MatchConfig;
    revealedSeed: string | null;
    result: MatchResult;
    replay: { matchId: string; picks: Record<number, string[]>; firstSeatObserved: number; inputs: ReplayInput[]; complete: boolean } | null;
    final?: { stateVersion: number; hp: number[] };
  };
  if (!data.revealedSeed) fail('exportação sem semente revelada (a semente só é revelada após o fim)');
  if (!data.replay) fail('exportação sem entradas de replay (versão antiga do cliente)');
  if (!data.replay.complete) console.warn('! o cliente não presenciou todos os eventos (entrou no meio ou reconectou); o replay pode divergir');
  if (data.versions.engine !== ENGINE_VERSION) console.warn(`! versão do motor difere: partida ${data.versions.engine}, local ${ENGINE_VERSION}`);
  const seed = seedFromHex(data.revealedSeed);
  // O servidor sorteia o primeiro jogador pelo RNG da partida quando a seleção não define; tenta ambos.
  let chosen = null;
  for (const firstSeat of [null, data.replay.firstSeatObserved]) {
    const out = replayMatch({ matchId: data.matchId, config: data.config, picks: data.replay.picks, firstSeat, seed, inputs: data.replay.inputs }, CATALOG);
    const hp = out.state.players.map((p) => p.hp);
    const ok = out.failures.length === 0 && JSON.stringify(out.state.result) === JSON.stringify(data.result) && (!data.final || JSON.stringify(hp) === JSON.stringify(data.final.hp));
    if (ok) {
      chosen = { out, firstSeat };
      break;
    }
    chosen ??= { out, firstSeat };
  }
  const { out } = chosen!;
  const hp = out.state.players.map((p) => p.hp);
  console.log(`partida ${data.matchId}: ${data.replay.inputs.length} entradas, ${out.applied} aplicadas, falhas ${out.failures.length}`);
  console.log(`resultado exportado: ${JSON.stringify(data.result)}`);
  console.log(`resultado do replay:  ${JSON.stringify(out.state.result)}`);
  console.log(`vida final exportada ${JSON.stringify(data.final?.hp ?? null)} | replay ${JSON.stringify(hp)} | hash ${hashState(out.state)}`);
  const same = out.failures.length === 0 && JSON.stringify(out.state.result) === JSON.stringify(data.result) && (!data.final || JSON.stringify(hp) === JSON.stringify(data.final.hp));
  if (!same) fail('replay DIVERGENTE');
  console.log('✓ replay idêntico ao resultado exportado');
} else if (opt('journal')) {
  const j = JSON.parse(readFileSync(opt('journal')!, 'utf8')) as { matchId?: string; config: MatchConfig; picks: Record<number, string[]>; firstSeat: number | null; seed: unknown; inputs: ReplayInput[] };
  const out = replayMatch({ matchId: j.matchId ?? 'journal', config: j.config, picks: j.picks, firstSeat: j.firstSeat, seed: seedOf(j.seed), inputs: j.inputs }, CATALOG);
  console.log(`${out.applied}/${j.inputs.length} entradas aplicadas; falhas ${JSON.stringify(out.failures)}`);
  console.log(`resultado ${JSON.stringify(out.state.result)} hash ${hashState(out.state)}`);
  if (out.failures.length) process.exit(1);
} else if (opt('sim')) {
  const id = opt('match') ?? fail('informe --match <id>');
  const line = readFileSync(opt('sim')!, 'utf8')
    .split('\n')
    .find((l) => l.includes(`"id":"${id}"`));
  if (!line) fail(`partida ${id} não encontrada`);
  const rec = JSON.parse(line) as MatchRecord;
  const again = playMatch(rec.spec);
  console.log(`${id}: hash original ${rec.finalHash} | replay ${again.finalHash} | resultado ${JSON.stringify(again.result)}`);
  if (again.finalHash !== rec.finalHash) fail('replay DIVERGENTE');
  console.log('✓ determinístico');
} else {
  console.log('Uso: npm run replay -- --export <arquivo.json> | --journal <arquivo.json> | --sim <arquivo.jsonl> --match <id>');
  process.exit(2);
}
