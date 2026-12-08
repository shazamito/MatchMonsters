import type { Catalog, Effect, FormDef } from './types.ts';
import { ELEMENTS } from './types.ts';

const KNOWN_EFFECTS = new Set<Effect['k']>([
  'damage',
  'heal',
  'shield',
  'status',
  'mana',
  'drain_mana',
  'fruits',
  'steal_fruits',
  'charges',
  'extra_action',
  'convert',
  'collect',
  'destroy_region',
  'freeze',
  'plant',
  'purify_target_buffs',
  'retaliate',
  'chance',
]);

const posInt = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n > 0;

function checkEffect(e: Effect, where: string, out: string[]): void {
  if (!KNOWN_EFFECTS.has(e.k)) {
    out.push(`${where}: efeito desconhecido ${(e as { k: string }).k}`);
    return;
  }
  switch (e.k) {
    case 'damage':
      if (e.randomRange) {
        if (!(e.randomRange[0] > 0 && e.randomRange[1] >= e.randomRange[0])) out.push(`${where}: faixa de dano inválida`);
      } else if (!posInt(e.amount)) out.push(`${where}: dano deve ser inteiro positivo`);
      if (e.hits !== undefined && !posInt(e.hits)) out.push(`${where}: hits inválido`);
      return;
    case 'heal':
    case 'fruits':
    case 'steal_fruits':
    case 'drain_mana':
    case 'retaliate':
    case 'mana':
      if (!posInt(e.amount)) out.push(`${where}: quantidade deve ser inteiro positivo`);
      return;
    case 'shield':
      if (!posInt(e.amount) || !posInt(e.turns)) out.push(`${where}: escudo inválido`);
      return;
    case 'status':
      if (!posInt(e.magnitude) || !posInt(e.turns)) out.push(`${where}: status com magnitude/duração inválida`);
      if (e.charges !== undefined && !posInt(e.charges)) out.push(`${where}: cargas inválidas`);
      return;
    case 'charges':
      if (!posInt(e.amount) || !posInt(e.max)) out.push(`${where}: cargas inválidas`);
      return;
    case 'convert':
    case 'freeze':
    case 'plant':
      if (!posInt(e.count)) out.push(`${where}: contagem inválida`);
      if ((e.k === 'freeze' || e.k === 'plant') && !posInt(e.turns)) out.push(`${where}: duração inválida`);
      return;
    case 'collect':
      if (e.shape === 'region' && (!posInt(e.w) || !posInt(e.h) || e.w * e.h > 12)) out.push(`${where}: região inválida (máx. 12 células)`);
      return;
    case 'destroy_region':
      if (!posInt(e.w) || !posInt(e.h) || e.w * e.h > 12) out.push(`${where}: região inválida (máx. 12 células)`);
      if (!(e.dmgPerSelfTile >= 0)) out.push(`${where}: dano por gema inválido`);
      return;
    case 'purify_target_buffs':
      if (!posInt(e.count)) out.push(`${where}: contagem inválida`);
      return;
    case 'extra_action':
      return;
    case 'chance':
      if (!(e.p > 0 && e.p <= 1)) out.push(`${where}: probabilidade fora de (0,1]`);
      if (!e.then.length) out.push(`${where}: chance sem efeitos`);
      e.then.forEach((x, i) => checkEffect(x, `${where}.then[${i}]`, out));
      return;
  }
}

function checkForm(f: FormDef, cat: Catalog, out: string[]): void {
  const w = `forma ${f.id}`;
  if (!ELEMENTS.includes(f.element)) out.push(`${w}: elemento inválido`);
  if (!posInt(f.primary.manaCost)) out.push(`${w}: custo de mana deve ser inteiro positivo`);
  if (f.primary.effects.length === 0) out.push(`${w}: primária sem efeitos`);
  // [R] Primária convencional: dano direto positivo e somente dano (sem buff/cura/recurso escondidos).
  for (const [i, e] of f.primary.effects.entries()) {
    if (e.k !== 'damage') out.push(`${w}: primária contém efeito não-dano (${(e as Effect).k})`);
    checkEffect(e, `${w}.primary[${i}]`, out);
  }
  const keys = new Set<string>();
  for (const a of f.abilities) {
    if (keys.has(a.key)) out.push(`${w}: chave de habilidade duplicada ${a.key}`);
    keys.add(a.key);
    // [R] Todo benefício recorrente não primário tem recarga positiva.
    if (!posInt(a.cooldown)) out.push(`${w}.${a.key}: recarga deve ser inteiro positivo`);
    if (a.effects.length === 0) out.push(`${w}.${a.key}: sem efeitos`);
    a.effects.forEach((e, i) => checkEffect(e, `${w}.${a.key}[${i}]`, out));
  }
  if (f.stage === 1) {
    if (!f.evolvesTo) out.push(`${w}: espécie inicial sem evolução`);
    else {
      const ev = cat.forms[f.evolvesTo];
      if (!ev) out.push(`${w}: evolução ausente ${f.evolvesTo}`);
      else {
        if (ev.stage !== 2) out.push(`${w}: evolução não é estágio 2`);
        if (ev.familyId !== f.familyId) out.push(`${w}: evolução de outra família`);
        if (ev.evolvesFrom !== f.id) out.push(`${w}: evolução não aponta de volta`);
        for (const a of f.abilities) {
          if (!ev.abilities.some((x) => x.key === a.key)) out.push(`${w}: evolução não preserva a família de habilidade ${a.key}`);
        }
      }
    }
  } else if (!f.evolvesFrom || !cat.forms[f.evolvesFrom]) out.push(`${w}: forma evoluída sem origem válida`);
  if (!f.art || !f.art.body) out.push(`${w}: sem arte definida`);
}

/** Validação do catálogo (build, testes e servidor). Retorna lista de problemas; vazia = válido. */
export function validateCatalog(cat: Catalog): string[] {
  const out: string[] = [];
  const names = new Set<string>();
  for (const [id, f] of Object.entries(cat.forms)) {
    if (id !== f.id) out.push(`chave ${id} difere do id ${f.id}`);
    if (names.has(f.name.toLowerCase())) out.push(`nome duplicado ${f.name}`);
    names.add(f.name.toLowerCase());
    checkForm(f, cat, out);
  }
  for (const id of cat.baseFormIds) {
    const f = cat.forms[id];
    if (!f) out.push(`baseFormIds referencia forma ausente ${id}`);
    else if (f.stage !== 1) out.push(`baseFormIds contém evolução ${id}`);
  }
  return out;
}

export function buildCatalog(version: string, forms: FormDef[]): Catalog {
  const map: Record<string, FormDef> = {};
  for (const f of forms) {
    if (map[f.id]) throw new Error(`ID duplicado ${f.id}`);
    map[f.id] = f;
  }
  return { version, forms: map, baseFormIds: forms.filter((f) => f.stage === 1).map((f) => f.id) };
}
