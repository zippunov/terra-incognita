export interface PRNG {
  next(): number;          // [0, 1)
  nextInt(n: number): number; // [0, n)
  shuffle<T>(arr: T[]): T[];
}

export function makePRNG(seed: number): PRNG {
  let s = seed >>> 0;

  function next(): number {
    s += 0x6d2b79f5;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    z = (z ^ (z >>> 14)) >>> 0;
    return z / 0x100000000;
  }

  function nextInt(n: number): number {
    return Math.floor(next() * n);
  }

  function shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = nextInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  return { next, nextInt, shuffle };
}
