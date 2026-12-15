// A wait the member can see has gone on long: the screen says the network is
// slow, so a button that still turns is not taken for one that has stopped.
import { useEffect, useState } from 'react';

/** Waiting this long on the database or the club, a screen says the network is slow. */
export const SLOW_AFTER_MS = 8000;

/**
 * True once a wait has lasted SLOW_AFTER_MS. `run` names the wait — each
 * press that starts one gives it a new number — so a new wait does not start
 * out slow because the last one was.
 */
export function useSlow(waiting: boolean, run: number): boolean {
  const [slowRun, setSlowRun] = useState(-1);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlowRun(run), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waiting, run]);
  return waiting && slowRun === run;
}
