// A hole's strokes on a card of a tournament, written where V1's store
// writes them (src/store.js: saveTnSpScore) — so a stroke entered here is on
// V1's scorer, its boards and the app's own at once, and one entered there is
// here.
//
// These write real tournaments: the app has no test database. A hole is its
// own place in the record, so two members marking two cards never write over
// each other. Each promise settles when the database has taken the write.
// With no connection it stays open — the phone shows the new value at once
// and sends it when the connection is back, for as long as the app stays
// open. The Firebase JS SDK keeps what is unsent in memory only; closing the
// app loses it.
//
// The database takes a tournament's strokes from a phone it has in the club's
// list of devices: src/data/device lists it, and score entry waits for that.
import { push, ref, remove, set, update } from 'firebase/database';
import { db } from './firebase';
import { openWrites } from './open-writes';

// Every stroke is counted until the database has answered it — across the
// app, not a screen: one entered with no connection is still unsent after
// score entry is left and opened again.
const unsent = openWrites();
/** How many strokes the database has not answered yet: told at once, and whenever it changes. */
export const onUnsentStrokes = unsent.watch;

export type StrokeWrite = {
  tournamentId: string;
  /** The card: a player's key in the roster, or a team's. */
  pid: string;
  round: number;
  /** The hole as the course numbers it, 1 to 18. */
  hole: number;
  /** null empties the hole. */
  strokes: number | null;
  /** Who entered it. */
  by: string | null;
  /**
   * The phone is listed as an admin's: the tournament's «last changed» is
   * set as well, as V1 sets it. V1 tries that from every phone, and the
   * database takes it from an admin's alone; here the others do not ask.
   */
  stamp: boolean;
};

/**
 * One hole of one card. The line of who entered what goes in once the stroke
 * is in, as in V1, and nothing waits on it — nor on the «last changed».
 */
export function saveTournamentStroke({ tournamentId, pid, round, hole, strokes, by, stamp }: StrokeWrite): Promise<void> {
  const at = `tournaments/${tournamentId}`;
  const holeRef = ref(db, `${at}/sp/scores/${pid}/${round}/${hole}`);
  const done = strokes === null ? remove(holeRef) : set(holeRef, strokes);
  done
    .then(() => {
      push(ref(db, `${at}/sp/audit`), { at: Date.now(), by: by || null, pid, round, hole, strokes }).then(undefined, () => {});
      if (stamp) update(ref(db, at), { updatedAt: Date.now() }).catch(() => {});
    })
    .catch(() => {});
  return unsent.track(done);
}

/** Whether the phone reaches the database just now: told at once, and again whenever it changes. */
export { onConnected } from './connection';
