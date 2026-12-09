// A step of a match's score entry (11) — a hole's result, a hole taken away,
// a change asked of whoever entered a hole, its answer, a match stopped for a
// while — written where V1's store writes it (src/store.js: saveTnMatchHole,
// proposeTnHoleChange, resolveTnHoleChange, setTnMatchSuspended): under the
// match's own place in the tournament. So a hole entered here is on V1's
// scorer, its Match Center and the app's own at once, and one entered there
// is here. Which places a step takes, and what each holds, is the shared
// rules' to say (@ubgolf/core/match-score: matchWrites); this file sends them.
//
// These write real tournaments: the app has no test database. And a hole can
// be the one that decides its match: the server then sends the result to
// every member who asked for the tournament's notices.
//
// The places of a step go in one write: a hole with the name of who entered
// it, an approval with the request it answers — together, or not at all. V1
// writes each place by itself, one after another. The promise settles when
// the database has taken the write. With no connection it stays open — the
// phone shows the step at once and sends it when the connection is back, for
// as long as the app stays open: the Firebase JS SDK keeps what is unsent in
// memory only, and closing the app loses it.
//
// The database takes a match's holes from a phone it has in the club's list
// of devices: src/data/device lists it, and score entry waits for that.
import { push, ref, update } from 'firebase/database';
import { db } from './firebase';
import { openWrites } from './open-writes';

// Every step is counted until the database has answered it — across the app,
// not a screen: one made with no connection is still unsent after score entry
// is left and opened again, and the screen takes no other meanwhile.
const unsent = openWrites();
/** How many steps the database has not answered yet: told at once, and whenever it changes. */
export const onUnsentHoles = unsent.watch;

export type MatchStep = {
  tournamentId: string;
  /** The key the tournament keeps the match under. */
  matchId: string;
  /** The places under the match's own, each with what it takes; null takes a place away. */
  paths: Record<string, unknown>;
  /** The line for the tournament's log of who entered what. */
  line: Record<string, unknown>;
  /**
   * The phone is listed as an admin's: the tournament's «last changed» is
   * set as well, as V1 sets it after every step. V1 tries that from every
   * phone, and the database takes it from an admin's alone; here the others
   * do not ask.
   */
  stamp: boolean;
};

/**
 * One step of one match. The line of who entered what goes in once the step
 * is in, as in V1, and nothing waits on it — nor on the «last changed».
 */
export function saveMatchStep({ tournamentId, matchId, paths, line, stamp }: MatchStep): Promise<void> {
  const at = `tournaments/${tournamentId}`;
  const done = update(ref(db, `${at}/mp/matches/${matchId}`), paths);
  done
    .then(() => {
      push(ref(db, `${at}/mp/audit`), line).then(undefined, () => {});
      if (stamp) update(ref(db, at), { updatedAt: Date.now() }).catch(() => {});
    })
    .catch(() => {});
  return unsent.track(done);
}

/** Whether the phone reaches the database just now: told at once, and again whenever it changes. */
export { onConnected } from './connection';
