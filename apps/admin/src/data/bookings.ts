// What «Захиалгын тайлан» stands on: games/, whole, at once and at every
// change (a booking made, changed or cancelled is on the page as it is
// stored), and users/, whole, read once for the names when the watch starts.
// Read only.
// Never read the real games or users from a dev container: try the page
// with a stand-in for this module.
import { get, onValue, ref } from 'firebase/database';
import { db } from './firebase';

/**
 * users/ once, then games/ now and at every change, each time with those
 * users; `failed` when either cannot be read. Hands back the way to stop.
 */
export function watchBookings(cb: (read: { games: unknown; users: unknown }) => void, failed: () => void): () => void {
  let stop: (() => void) | null = null;
  let over = false;
  get(ref(db, 'users')).then((users) => {
    if (over) return;
    stop = onValue(ref(db, 'games'), games => cb({ games: games.val(), users: users.val() }), failed);
  }, () => { if (!over) failed(); });
  return () => { over = true; stop?.(); };
}
