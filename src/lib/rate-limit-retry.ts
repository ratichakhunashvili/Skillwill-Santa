// Client-side helper. The login service answers "too many requests" (HTTP 429) when many people sign in or sign up
// at the same moment: its limit is about 9 per 10 seconds per address, and the site's proxy presents every visitor
// from the same server address. Instead of showing an error that makes people press the button again (and keeps
// the queue full), wait a random few seconds and retry automatically, with a countdown.

export interface RetryOptions {
  /** Total tries, including the first. Default 6. */
  maxAttempts?: number;
  /** Random wait between tries, in seconds (spreads people out so they do not all retry at the same instant). */
  minWaitSec?: number;
  maxWaitSec?: number;
  /** Called every second while waiting. */
  onWait?: (secondsLeft: number, attempt: number) => void;
  /** Injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

type AuthResult = { error?: { status?: number | null } | null } | null | undefined;

export async function withRateLimitRetry<T extends AuthResult>(call: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 6;
  const minWait = options.minWaitSec ?? 4;
  const maxWait = options.maxWaitSec ?? 12;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const random = options.random ?? Math.random;

  let result = await call();
  for (let attempt = 1; attempt < maxAttempts && result?.error?.status === 429; attempt++) {
    const wait = Math.round(minWait + random() * (maxWait - minWait));
    for (let left = wait; left > 0; left--) {
      options.onWait?.(left, attempt);
      await sleep(1000);
    }
    result = await call();
  }
  return result;
}
