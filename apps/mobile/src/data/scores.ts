// A hole's strokes, a player's handicap for one game and the game's end,
// written where V1's store writes them (src/store.js: saveGameScoreHole,
// saveGamePlayerHcp, saveGameFinished) — so a stroke entered here is on V1's
// scorer and boards at once, and one entered there is here.
//
// These write real games: the app has no test database. Each promise
// settles when the database has taken the write. With no connection it stays
// open — the phone shows the new value at once and sends it when the
// connection is back, for as long as the app stays open. The Firebase JS SDK
// keeps what is unsent in memory only; closing the app loses it.
import { onValue, push, ref, remove, set, update } from 'firebase/database';
import { db } from './firebase';
import { openWrites } from './open-writes';

// Every write below is counted until the database has answered it — across
// the app, not a screen: a stroke entered with no connection is still unsent
// after score entry is left and opened again.
const unsent = openWrites();
/** How many strokes, handicaps and round ends the database has not answered yet: told at once, and whenever it changes. */
export const onUnsentScores = unsent.watch;

export type HoleWrite = {
  gameId: string;
  playerId: string;
  /** The card's hole: 1..9 or 1..18, as the game numbers it. */
  hole: number;
  /** null empties the hole. */
  strokes: number | null;
  /** What the hole held before: the audit line says a change from what to what. */
  prev: number | null;
  /** Who entered it. */
  by: string | null;
};

/**
 * One hole of one player's card. V1 keeps a line of every change
 * (games/{id}/scoreAudit) and reads the hole first to learn what it held;
 * here that comes from the game the screen already shows, so a tap is
 * written at once. The line goes in once the stroke is in, as in V1, and
 * nothing waits on it.
 */
export function saveScoreHole({ gameId, playerId, hole, strokes, prev, by }: HoleWrite): Promise<void> {
  const holeRef = ref(db, `games/${gameId}/scores/${playerId}/holes/${hole}`);
  const done = strokes === null ? remove(holeRef) : set(holeRef, strokes);
  done
    .then(() => push(ref(db, `games/${gameId}/scoreAudit`), { at: Date.now(), by: by || null, playerId, hole, value: strokes, prev }))
    .catch(() => {});
  return unsent.track(done);
}

/** The handicap a player plays this one game off, entered by hand; null takes it away. */
export function saveGameHcp(gameId: string, playerId: string, hcp: number | null): Promise<void> {
  const hcpRef = ref(db, `games/${gameId}/hcp/${playerId}`);
  return unsent.track(hcp === null ? remove(hcpRef) : set(hcpRef, hcp));
}

/** The round ended by its scorer, or opened again. */
export function saveGameFinished(gameId: string, finished: boolean): Promise<void> {
  return unsent.track(update(ref(db, `games/${gameId}`), { finishedAt: finished ? Date.now() : null }));
}

/** Whether the phone reaches the database just now: told at once, and again whenever it changes. */
export function onConnected(cb: (connected: boolean) => void) {
  return onValue(ref(db, '.info/connected'), snap => cb(snap.val() === true));
}
