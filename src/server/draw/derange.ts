import { randomInt } from "node:crypto";

/**
 * Uniformly random derangement of 0..n-1: result[i] is the index of i's receiver.
 * Every index gives once, receives once, never to itself.
 *
 * Method: Fisher–Yates shuffle (uniform over all permutations) and reject any
 * permutation with a fixed point. Rejection keeps the result uniform over
 * derangements; the expected number of shuffles is about e ≈ 2.72.
 * `randInt(max)` must return an integer in [0, max); defaults to crypto.randomInt.
 */
export function derange(n: number, randInt: (max: number) => number = randomInt): number[] {
  if (!Number.isInteger(n) || n < 3) {
    throw new RangeError(`derange needs an integer n >= 3, got ${n}`);
  }
  const p = new Array<number>(n);
  for (;;) {
    for (let i = 0; i < n; i++) p[i] = i;
    for (let i = n - 1; i > 0; i--) {
      const j = randInt(i + 1);
      const t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    let ok = true;
    for (let i = 0; i < n; i++) {
      if (p[i] === i) {
        ok = false;
        break;
      }
    }
    if (ok) return p.slice();
  }
}
