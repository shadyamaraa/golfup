// Whether the phone reaches the database just now. The database's own client
// keeps the answer (.info/connected); nothing is asked of the network here.
import { onValue, ref } from 'firebase/database';
import { connectedSoon } from './connected-soon';
import { db } from './firebase';

/** Told at once, and again whenever it changes. Returns the way to stop. */
export function onConnected(cb: (connected: boolean) => void) {
  return onValue(ref(db, '.info/connected'), snap => cb(snap.val() === true));
}

/**
 * Whether there is a connection — now, or within `waitMs`. An app brought
 * back to the front takes a moment to reach the database again, and a press
 * in that moment is not a phone with no connection.
 *
 * A write that must not be left waiting asks this first: the database's
 * client holds a write made with no connection and makes it whenever the
 * connection is back — fine for a stroke the member sees on the card, wrong
 * for a seat in a game they were told nothing about.
 */
export const connectedWithin = (waitMs = 3000): Promise<boolean> => connectedSoon(onConnected, waitMs);
