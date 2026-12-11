// Whether there is a connection — now, or soon. Apart from the database, so
// it can be tested without one: the watching is passed in.

/**
 * `watch` tells its listener whether the database is reached, at once and
 * again whenever that changes, and hands back the way to stop
 * (data/connection.ts). Resolves true at the first «connected», false once
 * `waitMs` have passed without one, and stops watching either way.
 */
export function connectedSoon(watch: (cb: (connected: boolean) => void) => () => void, waitMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let stop: (() => void) | null = null;
    const finish = (connected: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // The first answer can come before `watch` has handed back the way to stop.
      if (stop) stop(); else Promise.resolve().then(() => stop?.());
      resolve(connected);
    };
    const timer = setTimeout(() => finish(false), waitMs);
    stop = watch((connected) => { if (connected) finish(true); });
  });
}
