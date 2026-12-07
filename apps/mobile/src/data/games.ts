// Games, read live from games/ the way V1's home does (store.onAllGamesChanged),
// a new game written the way V1's store writes one, and a game's roster
// changed on the database's own copy of it.
import { get, onValue, push, ref, runTransaction, update } from 'firebase/database';
import { ensureArray } from '@ubgolf/core/game-time';
import { db } from './firebase';

export type Player = { id?: string; name?: string; joinedAt?: number; paymentMethod?: string };
/** Who is in a game: its flights, and those waiting for a seat. */
export type Roster = { groups: Player[][]; waitingList: Player[] };
export type Game = {
  id: string;
  date?: string;
  time?: string;
  location?: string;
  description?: string;
  creatorName?: string;
  createdBy?: string;
  createdAt?: number;
  groupSize?: number;
  groups?: Player[][] | Record<string, Player[] | Record<string, Player>>;
  waitingList?: Player[] | Record<string, Player>;
  status?: string;
  finishedAt?: number;
  holes?: string;           // 'full18' | 'front9' | 'back9'
  format?: string;          // stroke, match, skins, stableford, scramble, fourball, foursome
  scoreMode?: string;       // 'comp' = the club's 9/9
  isPrivate?: boolean;
  targetCommunities?: string[];
  targetCommunity?: string;
  invitedIds?: string[];
  hcp?: Record<string, number>;                          // hand-entered, for this game only
  // The tee the game is played from, saved whole or not at all (the wizard's third step).
  course?: { name?: string; tee?: string | null; rating?: number; slope?: number; par?: number };
  scores?: Record<string, { holes?: Record<string, number> }>;
  bookingId?: string | number;
  bookingCode?: string | number;                          // what the clubhouse asks the organiser for
  bookingCancelled?: boolean;
  bookingQuote?: { due?: Record<string, number>; paid?: Record<string, boolean> };
  [k: string]: unknown;
};

export function onGames(cb: (games: Game[]) => void) {
  return onValue(ref(db, 'games'), (snap) => {
    const data = snap.val() || {};
    cb((Object.values(data) as Game[]).filter(g => g && g.status !== 'deleted'));
  });
}

/** One game, live. `null`: there is no such game, or it was deleted. */
export function onGame(id: string, cb: (game: Game | null) => void) {
  return onValue(ref(db, `games/${id}`), (snap) => {
    const g = snap.val() as Game | null;
    cb(g && g.status !== 'deleted' ? g : null);
  });
}

/** Every game, read once: what a new game's time is checked against (V1: store.loadAllGames). */
export async function loadGamesOnce(): Promise<Game[]> {
  const snap = await get(ref(db, 'games'));
  return snap.exists() ? (Object.values(snap.val() as object) as Game[]).filter(g => g && g.status !== 'deleted') : [];
}

/** One game as the database has it now. `null`: there is no such game, or it was deleted. */
export async function loadGame(id: string): Promise<Game | null> {
  const g = (await get(ref(db, `games/${id}`))).val() as Game | null;
  return g && g.status !== 'deleted' ? g : null;
}

/**
 * Change who is in a game — on the database's own copy of it, all or nothing.
 *
 * `change` is handed the game as the database holds it and answers with the
 * new flights and waiting list, or null to leave the game alone. The
 * database may ask it more than once: if anything in the game changes while
 * the answer is on its way — another member joining, a stroke entered — the
 * change is worked out again on the new game, so nobody's place and nobody's
 * score is written over. V1 writes back the roster its page last saw
 * (store.saveGame), which is how two members joining at once can lose one.
 *
 * Resolves with the game as saved, or null when nothing was written: there
 * is no such game, or `change` left it alone. It rejects when the database
 * refuses. With no connection it does neither: the change waits, and is made
 * when the connection is back — so the one asking checks for a connection
 * first (data/connection.ts), and nothing here gives up after a time.
 *
 * Until the database has taken the change no screen is shown it: a seat in
 * a game is not drawn before it is one.
 *
 * This changes a real game: the app has no test database.
 */
export async function changeRoster(gameId: string, change: (game: Game) => Roster | null): Promise<Game | null> {
  const result = await runTransaction(ref(db, `games/${gameId}`), (cur: Game | null) => {
    if (cur === null || cur === undefined) return cur;       // not read yet, or no such game: the database says which
    const next = change(cur);
    if (!next) return undefined;                             // refused: nothing is written
    return { ...cur, groups: next.groups, waitingList: next.waitingList };
  }, { applyLocally: false });
  const saved = result.snapshot.val() as Game | null;
  return result.committed && saved ? saved : null;
}

/**
 * Take a member off one game's waiting list, if they are on it (V1:
 * removeFromConflictingWaitlists, which writes the whole game back). Only
 * the waiting list is written, on the database's own copy of it.
 */
export async function leaveWaitingList(gameId: string, memberId: string): Promise<void> {
  await runTransaction(ref(db, `games/${gameId}/waitingList`), (cur: unknown) => {
    if (cur === null || cur === undefined) return cur;       // nobody waits: nothing to do
    const list = (ensureArray(cur) as (Player | null)[]).filter(Boolean) as Player[];
    const rest = list.filter(p => p.id !== memberId);
    return rest.length === list.length ? undefined : rest;   // not on it: nothing is written
  }, { applyLocally: false });
}

/** A new game's record, written as V1 writes one: an update at games/{id}. */
export function saveNewGame(game: Game) {
  return update(ref(db, `games/${game.id}`), game);
}

/** One line on a game's booking log. The log is only ever added to. */
export async function appendBookingLog(gameId: string, entry: object) {
  await push(ref(db, `games/${gameId}/bookingLog`), entry);
}

/** A booking that failed with no game to log it on, kept for the admin (bookingAttempts). */
export async function logBookingAttempt(entry: object) {
  await push(ref(db, 'bookingAttempts'), entry);
}
