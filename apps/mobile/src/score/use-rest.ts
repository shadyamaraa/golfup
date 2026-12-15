// A rest for the keys of a match's score entry (11). What a key acts on can
// change under a finger that is already on its way: another phone enters the
// hole, and the keys are the next hole's; a request is answered elsewhere,
// and the band under the button is another request's. A press names what it
// was made on, so one that lands on what is no longer there does nothing
// (@ubgolf/core/match-score) — but one that lands on what has just come
// would be taken for it. So when what the keys act on changes, they rest a
// moment: long enough for the eye to see that it has.
//
// The member's own tap changes it too — the hole is in, and the keys are the
// next hole's — so a second tap that follows the first at once is not taken
// for the next hole.
import { useEffect, useState } from 'react';

/** How long the keys rest after what they act on has changed. */
export const REST_MS = 800;

/**
 * Whether the keys rest. `mark`: what they act on, as one word (score/
 * match-score-model: rest); it changes whenever that does. Nothing rests
 * when the screen opens.
 */
export function useRest(mark: string, ms: number = REST_MS): boolean {
  const [rest, setRest] = useState({ mark, on: false });
  // Told while it is drawn, not after: the keys are never drawn awake over what has just changed.
  if (rest.mark !== mark) setRest({ mark, on: true });
  useEffect(() => {
    if (!rest.on) return;
    // A change during the rest begins it again: `rest` is then another.
    const timer = setTimeout(() => setRest(now => (now === rest ? { mark: now.mark, on: false } : now)), ms);
    return () => clearTimeout(timer);
  }, [rest, ms]);
  return rest.on || rest.mark !== mark;
}
