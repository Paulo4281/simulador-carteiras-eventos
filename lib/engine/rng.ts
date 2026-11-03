/**
 * Gerador pseudoaleatório com seed (mulberry32).
 *
 * O estado é um inteiro de 32 bits guardado no SimState. Cada passo da
 * simulação cria um RandomStream a partir dele e grava o estado final de
 * volta, então o mesmo estado sempre produz a mesma sequência.
 */

/** Espalha os bits da seed para que seeds vizinhas gerem sequências diferentes. */
export function seedToState(seed: number): number {
  let h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export class RandomStream {
  #state: number;

  constructor(state: number) {
    this.#state = state >>> 0;
  }

  get state(): number {
    return this.#state;
  }

  /** Número em [0, 1). */
  next(): number {
    const a = (this.#state + 0x6d2b79f5) | 0;
    this.#state = a >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('pick: lista vazia');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  weighted<T>(items: readonly T[], weights: readonly number[]): T {
    if (items.length === 0 || items.length !== weights.length) {
      throw new Error('weighted: itens e pesos incompatíveis');
    }
    const total = weights.reduce((sum, w) => sum + w, 0);
    let target = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      target -= weights[i] as number;
      if (target < 0) return items[i] as T;
    }
    return items[items.length - 1] as T;
  }

  /** Valor da grade min, min + step, …, max, sorteado com chances iguais. */
  steps(min: number, max: number, step: number): number {
    const count = Math.round((max - min) / step);
    const k = Math.floor(this.next() * (count + 1));
    return roundTo(min + k * step, 10);
  }
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
