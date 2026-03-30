import { makePRNG } from './prng.js';

describe('makePRNG', () => {
  it('produces the same sequence for the same seed', () => {
    const r1 = makePRNG(42);
    const r2 = makePRNG(42);
    const seq1 = Array.from({ length: 10 }, () => r1.next());
    const seq2 = Array.from({ length: 10 }, () => r2.next());
    expect(seq1).toEqual(seq2);
  });

  it('produces different sequences for different seeds', () => {
    const r1 = makePRNG(1);
    const r2 = makePRNG(2);
    expect(r1.next()).not.toBe(r2.next());
  });

  it('nextInt(n) returns integers in [0, n)', () => {
    const r = makePRNG(99);
    for (let i = 0; i < 100; i++) {
      const v = r.nextInt(10);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(10);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('shuffle produces a permutation', () => {
    const r = makePRNG(7);
    const arr = [0, 1, 2, 3, 4];
    const shuffled = r.shuffle([...arr]);
    expect(shuffled.sort()).toEqual(arr);
  });
});
