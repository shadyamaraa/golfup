// The database's clock, as far as the phone can tell. A phone's own clock is
// whatever its owner set it to; anything the app removes by the passing of
// time is removed by this one.
import { onValue, ref } from 'firebase/database';
import { db } from './firebase';

/**
 * Told how many milliseconds the database's clock is ahead of the phone's
 * (behind, when negative) — once the app has heard from the database, and
 * again whenever the estimate changes. Not told anything before that.
 */
export function onServerClock(cb: (aheadMs: number) => void) {
  return onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    const v = snap.val();
    if (typeof v === 'number' && Number.isFinite(v)) cb(v);
  });
}
