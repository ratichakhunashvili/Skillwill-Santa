import { describe, expect, it } from "vitest";
import { derange } from "@/server/draw/derange";

function isPermutation(p: number[], n: number): boolean {
  if (p.length !== n) return false;
  const seen = new Set(p);
  return seen.size === n && p.every((v) => Number.isInteger(v) && v >= 0 && v < n);
}

function hasMutualPair(p: number[]): boolean {
  return p.some((r, g) => p[r] === g);
}

describe("derange", () => {
  it("returns a permutation with no fixed points for n = 3..12 (2000 runs each)", () => {
    for (let n = 3; n <= 12; n++) {
      for (let run = 0; run < 2000; run++) {
        const p = derange(n);
        expect(isPermutation(p, n)).toBe(true);
        for (let i = 0; i < n; i++) {
          if (p[i] === i) throw new Error(`fixed point at ${i} for n=${n}: ${p.join(",")}`);
        }
      }
    }
  });

  it("never produces a mutual pair when n = 3", () => {
    for (let run = 0; run < 2000; run++) {
      expect(hasMutualPair(derange(3))).toBe(false);
    }
  });

  it("allows mutual pairs when n = 4", () => {
    let mutual = 0;
    for (let run = 0; run < 2000; run++) {
      if (hasMutualPair(derange(4))) mutual++;
    }
    expect(mutual).toBeGreaterThan(0);
  });

  it("covers every derangement of 4 (uniform support)", () => {
    const seen = new Set<string>();
    for (let run = 0; run < 2000; run++) seen.add(derange(4).join(","));
    expect(seen.size).toBe(9); // D(4) = 9
  });

  it("throws for n < 3", () => {
    expect(() => derange(2)).toThrow();
    expect(() => derange(1)).toThrow();
    expect(() => derange(0)).toThrow();
    expect(() => derange(-1)).toThrow();
    expect(() => derange(3.5)).toThrow();
  });

  it("uses the injected random source and retries until there is no fixed point", () => {
    // Fisher–Yates with randInt(max) returning max - 1 is the identity (rejected),
    // so the source must be consulted again; the second pass yields a derangement.
    const script = [
      // pass 1 (n = 3): i = 2 -> 2, i = 1 -> 1  => identity, rejected
      2, 1,
      // pass 2: i = 2 -> 0 (swap 2,0 => [2,1,0]), i = 1 -> 0 (swap 1,0 => [1,2,0])
      0, 0,
    ];
    let k = 0;
    const calls: number[] = [];
    const p = derange(3, (max) => {
      calls.push(max);
      const v = script[k++];
      if (v === undefined || v >= max) throw new Error("script exhausted");
      return v;
    });
    expect(p).toEqual([1, 2, 0]);
    expect(calls).toEqual([3, 2, 3, 2]);
  });
});
