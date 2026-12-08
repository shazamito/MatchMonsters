import type { RngState } from './types.ts';

/**
 * xoshiro128** determinístico (estado de 128 bits) semeado por splitmix32.
 * A semente secreta vem de fonte segura (crypto.getRandomValues) no servidor;
 * o estado vive somente no servidor durante a partida.
 */

function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
}

/** Deriva o estado inicial a partir de 4 palavras de 32 bits (semente de 128 bits). */
export function rngFromSeed(seed: readonly number[]): RngState {
  const words: number[] = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const sm = splitmix32(((seed[i] ?? 0) ^ Math.imul(i + 1, 0x27d4eb2d)) >>> 0);
    words[i] = sm() ^ sm();
  }
  if ((words[0]! | words[1]! | words[2]! | words[3]!) === 0) words[0] = 1;
  return { s: [words[0]! >>> 0, words[1]! >>> 0, words[2]! >>> 0, words[3]! >>> 0] };
}

/** Converte uma string (ex.: semente de teste) em 4 palavras via FNV-1a encadeado. */
export function seedFromString(text: string): number[] {
  const out: number[] = [];
  let h = 0x811c9dc5;
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= k + 1;
    h = Math.imul(h, 0x01000193) >>> 0;
    out.push(h >>> 0);
  }
  return out;
}

const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;

/** Gerador mutável sobre um RngState (o motor clona o estado antes de resolver). */
export class Rng {
  constructor(private readonly st: RngState) {}

  nextU32(): number {
    const s = this.st.s;
    const result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] = (s[2] ^ s[0]) >>> 0;
    s[3] = (s[3] ^ s[1]) >>> 0;
    s[1] = (s[1] ^ s[2]) >>> 0;
    s[0] = (s[0] ^ s[3]) >>> 0;
    s[2] = (s[2] ^ t) >>> 0;
    s[3] = rotl(s[3], 11);
    return result;
  }

  /** Float uniforme em [0, 1). */
  next(): number {
    return this.nextU32() / 4294967296;
  }

  /** Inteiro uniforme em [min, max] inclusivo, sem viés de módulo (rejeição). */
  int(min: number, max: number): number {
    const span = max - min + 1;
    if (span <= 1) return min;
    const limit = Math.floor(4294967296 / span) * span;
    let x = this.nextU32();
    while (x >= limit) x = this.nextU32();
    return min + (x % span);
  }

  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) throw new Error('Rng.pick em array vazio');
    return arr[this.int(0, arr.length - 1)]!;
  }

  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
    return arr;
  }
}
