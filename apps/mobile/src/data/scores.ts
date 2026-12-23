// A hole's strokes, a team's ball's strokes, a player's handicap for one
// game, the game's end, a match's hole set by hand and a flight's split into
// matches, written where V1's store writes them (src/store.js:
// saveGameScoreHole, saveGameTeamScoreHole, saveGamePlayerHcp,
// saveGameFinished, saveGameHoleOverride, saveGamePairing) — so a stroke
// entered here is on V1's scorer and boards at once, and one entered there
// is here.
//
// These write real games: the app has no test database. Each promise
// settles when the database has taken the write. With no connection it stays
// open — the phone shows the new value at once and sends it when the
// connection is back, for as long as the app stays open. The Firebase JS SDK
// keeps what is unsent in memory only; closing the app loses it.
import { push, ref, remove, set, update } from 'firebase/database';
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

export type TeamHoleWrite = Omit<HoleWrite, 'playerId'> & {
  /** The team's key (score-model's EntryRow.id): its two players' ids, sorted, joined by «+». */
  teamKey: string;
};

/**
 * One hole of a team's ball, in scramble and foursome — a team plays one
 * ball and no player has a card of their own. The audit line is V1's,
 * marked kind 'team'.
 */
export function saveTeamScoreHole({ gameId, teamKey, hole, strokes, prev, by }: TeamHoleWrite): Promise<void> {
  const holeRef = ref(db, `games/${gameId}/teamScores/${teamKey}/holes/${hole}`);
  const done = strokes === null ? remove(holeRef) : set(holeRef, strokes);
  done
    .then(() => push(ref(db, `games/${gameId}/scoreAudit`), { at: Date.now(), by: by || null, kind: 'team', teamKey, hole, value: strokes, prev }))
    .catch(() => {});
  return unsent.track(done);
}

/**
 * A player's shots on a hole, marked on the course map (step 92):
 * games/{id}/shots/{playerId}/{hole}, each the spot it was played from as
 * [lon, lat]; an empty list takes them away. V1 keeps them as they are
 * (src/store.js saveGame leaves `shots` alone). The hole's strokes they make
 * go through saveScoreHole, with its audit line.
 */
export function saveShotsHole({ gameId, playerId, hole, shots }: { gameId: string; playerId: string; hole: number; shots: number[][] }): Promise<void> {
  const holeRef = ref(db, `games/${gameId}/shots/${playerId}/${hole}`);
  return unsent.track(shots.length ? set(holeRef, shots) : remove(holeRef));
}

/**
 * A player entering their own score alone, or no longer (step 92):
 * games/{id}/ownScore/{playerId} holds when they chose it. Nobody else marks
 * them while it is there (@ubgolf/core/game-card ownScoreOf) — V1 reads the
 * same rule. The player, the game's creator or an official takes it off.
 */
export function saveOwnScore(gameId: string, playerId: string, on: boolean): Promise<void> {
  const lockRef = ref(db, `games/${gameId}/ownScore/${playerId}`);
  return unsent.track(on ? set(lockRef, Date.now()) : remove(lockRef));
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

export type HandSetWrite = {
  gameId: string;
  /** The pair's key (format-model's MatchCard.key): the two sides' ids, sorted, joined by «+». */
  key: string;
  hole: number;
  /** The side's id that won the hole, 'h' for halved; null: back to what the strokes say. */
  value: string | null;
  prev: string | null;
  by: string | null;
};

/**
 * A match's hole set by hand — a conceded hole — or given back to the
 * strokes. The audit line is V1's, marked kind 'override'; V1 reads the hole
 * first to learn what it held, and here that comes from the game on the
 * screen.
 */
export function saveHoleOverride({ gameId, key, hole, value, prev, by }: HandSetWrite): Promise<void> {
  const holeRef = ref(db, `games/${gameId}/holeOverrides/${key}/${hole}`);
  const done = value === null ? remove(holeRef) : set(holeRef, value);
  done
    .then(() => push(ref(db, `games/${gameId}/scoreAudit`), { at: Date.now(), by: by || null, kind: 'override', pairKey: key, hole, value, prev }))
    .catch(() => {});
  return unsent.track(done);
}

/** The order a flight is split into matches by, (1st v 2nd), (3rd v 4th); V1 counts flights from 0. */
export function saveGamePairing(gameId: string, flight: number, order: string[]): Promise<void> {
  return unsent.track(set(ref(db, `games/${gameId}/pairing/${flight - 1}`), order));
}

/** Whether the phone reaches the database just now: told at once, and again whenever it changes. */
export { onConnected } from './connection';
