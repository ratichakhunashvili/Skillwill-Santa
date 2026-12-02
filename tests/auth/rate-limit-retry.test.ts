import { describe, expect, it, vi } from "vitest";
import { withRateLimitRetry } from "@/lib/rate-limit-retry";

const limited = { error: { status: 429 } };
const wrong = { error: { status: 401 } };
const ok = { error: null, data: { user: 1 } };
const noSleep = () => Promise.resolve();

describe("withRateLimitRetry", () => {
  it("returns the first answer when it is not rate limited", async () => {
    const call = vi.fn().mockResolvedValue(ok);
    expect(await withRateLimitRetry(call, { sleep: noSleep })).toBe(ok);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("does not retry other errors (wrong password stays wrong)", async () => {
    const call = vi.fn().mockResolvedValue(wrong);
    expect(await withRateLimitRetry(call, { sleep: noSleep })).toBe(wrong);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("retries on 429 until it goes through, counting down each second", async () => {
    const call = vi.fn().mockResolvedValueOnce(limited).mockResolvedValueOnce(limited).mockResolvedValueOnce(ok);
    const waits: number[] = [];
    const result = await withRateLimitRetry(call, {
      sleep: noSleep,
      random: () => 0, // shortest wait: 4 s
      onWait: (left) => waits.push(left),
    });
    expect(result).toBe(ok);
    expect(call).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([4, 3, 2, 1, 4, 3, 2, 1]);
  });

  it("gives up after maxAttempts and returns the last 429", async () => {
    const call = vi.fn().mockResolvedValue(limited);
    expect(await withRateLimitRetry(call, { sleep: noSleep, maxAttempts: 3 })).toBe(limited);
    expect(call).toHaveBeenCalledTimes(3);
  });

  it("spreads the wait between min and max so people do not retry in lockstep", async () => {
    const waitsFor = async (r: number) => {
      const waits: number[] = [];
      await withRateLimitRetry(vi.fn().mockResolvedValueOnce(limited).mockResolvedValueOnce(ok), {
        sleep: noSleep,
        random: () => r,
        onWait: (left) => waits.push(left),
      });
      return waits[0];
    };
    expect(await waitsFor(0)).toBe(4);
    expect(await waitsFor(0.999)).toBe(12);
  });
});
