// Games, read live from games/ the way V1's home does (store.onAllGamesChanged),
// a new game written the way V1's store writes one, and a game's roster, its
// own fields and its deletion written on the database's own copy of it.
import { get, onValue, push, ref, runTransaction, update } from 'firebase/database';
import { ensureArray } from '@ubgolf/core/game-time';
import { soundGame } from '@ubgolf/core/game-record';
import { db } from './firebase';
import { gameOf, gamesOf } from './game-read.ts';

export type Player = { id?: string; name?: string; joinedAt?: number; paymentMethod?: string };
/** Who is in a game: its flights, and those waiting for a seat. */
export type Roster = { groups: Player[][]; waitingList: Player[]; flightCount?: number };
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
  flightCount?: number;     // flights the organiser asked for, empty ones too (@ubgolf/core/game-roster, flightCountOf)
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
  // Match play and the team formats: a flight's order of play (V1: pairing), and a match's holes set by hand, under the pair's key.
  pairing?: Record<string, string[] | Record<string, string>>;
  holeOverrides?: Record<string, Record<string, string>>;
  // Scramble and foursome: a team's one ball, under the team's key (its two players' ids, sorted, joined by «+»).
  teamScores?: Record<string, { holes?: Record<string, number> }>;
  // A player's shots on a hole, marked on the course map: [lon, lat] each, in order (@ubgolf/core/game-shots).
  shots?: Record<string, Record<string, number[][]>>;
  // Who enters their own score alone: a player's id, with when they chose it (@ubgolf/core/game-card ownScoreOf).
  ownScore?: Record<string, number | true>;
  bookingId?: string | number;
  bookingCode?: string | number;                          // what the clubhouse asks the organiser for
  bookingCancelled?: boolean;
  bookingQuote?: BookingQuote;
  bookingPaid?: boolean;                                  // the club says every seat is paid
  paidAt?: string | null;
  paidAmount?: number | null;
  // At the club's own course, the flights past the first on tee times of their own, by «f2» … (@ubgolf/core/flight-booking).
  flightBookings?: Record<string, FlightBooking>;
  [k: string]: unknown;
};

/** One flight's own tee-time booking, its money kept as the game keeps its own. */
export type FlightBooking = {
  bookingId?: string | number;
  bookingCode?: string | number;
  bookingSlotId?: string | number;
  time?: string;
  teeLabel?: string;
  bookingCancelled?: boolean;
  bookingQuote?: BookingQuote;
  bookingPaid?: boolean;
  paidAt?: string | null;
  paidAmount?: number | null;
};

/**
 * A tee-time booking's money as the club last told it, kept on the game so
 * that every player's page shows it (@ubgolf/core/booking-sync,
 * bookingQuoteOf). The database keeps no null and no empty map: any part the
 * club did not say is simply not there.
 */
export type BookingQuote = {
  amount?: number;                    // the club's total
  unit?: number | null;               // one seat, and a club member's seat
  memberUnit?: number | null;
  seats?: number | null;
  customerType?: string | null;       // whose rate the booker has: 'member' | 'guest'
  paidSeats?: number | null;
  balanceDue?: number | null;
  allPaid?: boolean;
  due?: Record<string, number>;       // what each player owes, by member id
  paid?: Record<string, boolean>;     // who has paid
  at?: number;                        // when the club was asked
};

/** Every game, live, each read soundly (game-read.ts): no deleted one, nothing that is no game. */
export function onGames(cb: (games: Game[]) => void) {
  return onValue(ref(db, 'games'), (snap) => cb(gamesOf(snap.val())));
}

/** One game, live. `null`: there is no such game, or it was deleted. */
export function onGame(id: string, cb: (game: Game | null) => void) {
  return onValue(ref(db, `games/${id}`), (snap) => cb(gameOf(id, snap.val())));
}

/** Every game, read once: what a new game's time is checked against (V1: store.loadAllGames). */
export async function loadGamesOnce(): Promise<Game[]> {
  return gamesOf((await get(ref(db, 'games'))).val());
}

/** One game as the database has it now. `null`: there is no such game, or it was deleted. */
export async function loadGame(id: string): Promise<Game | null> {
  return gameOf(id, (await get(ref(db, `games/${id}`))).val());
}

/**
 * Change who is in a game — on the database's own copy of it, all or nothing.
 *
 * `change` is handed the game as the database holds it, read soundly
 * (game-read.ts), and answers with the new flights and waiting list, or null
 * to leave the game alone; a deleted game is left alone without asking. The
 * database may ask it more than once: if anything in the game changes while
 * the answer is on its way — another member joining, a stroke entered — the
 * change is worked out again on the new game, so nobody's place and nobody's
 * score is written over. V1 writes back the roster its page last saw
 * (store.saveGame), which is how two members joining at once can lose one.
 *
 * Resolves with the game as saved, read soundly, or null when nothing was
 * written: there is no such game, or `change` left it alone. It rejects when the database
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
    const game = gameOf(gameId, cur);
    const next = game && change(game);
    if (!next) return undefined;                             // deleted, or refused: nothing is written
    // The count of flights only when the change says it: a join or a leave leaves it as it was.
    return { ...cur, groups: next.groups, waitingList: next.waitingList, ...(next.flightCount ? { flightCount: next.flightCount } : {}) };
  }, { applyLocally: false });
  return result.committed ? gameOf(gameId, result.snapshot.val()) : null;
}

/**
 * Change the list of the members a game has invited (`invitedIds`), on the
 * database's own copy of the game: `changeRoster` for that list, and all
 * that is said of it there holds here. `change` answers with the whole new
 * list, or null to leave the game alone; nothing but the list is written.
 * V1 writes back the whole game as its page last saw it (store.saveGame).
 *
 * This changes a real game: the app has no test database.
 */
export async function changeInvited(gameId: string, change: (game: Game) => string[] | null): Promise<Game | null> {
  const result = await runTransaction(ref(db, `games/${gameId}`), (cur: Game | null) => {
    if (cur === null || cur === undefined) return cur;       // not read yet, or no such game: the database says which
    const game = gameOf(gameId, cur);
    const next = game && change(game);
    if (!next) return undefined;                             // deleted, refused, or nobody new: nothing is written
    return { ...cur, invitedIds: next };
  }, { applyLocally: false });
  return result.committed ? gameOf(gameId, result.snapshot.val()) : null;
}

/**
 * Change a game's own fields — its day, time and course, the size of its
 * flights and the flights dealt again, its format, its notes, who may see
 * it — on the database's own copy of the game: `changeRoster` for those
 * fields, and all that is said of it there holds here. `change` answers with
 * the fields to write over the game, or null to leave it alone; a field
 * answered as null, or as an empty list, comes off the record (the database
 * keeps neither). Nothing else of the game is touched: V1 writes back the
 * whole game as its edit page last saw it (store.saveGame).
 *
 * This changes a real game: the app has no test database.
 */
export async function changeGame(gameId: string, change: (game: Game) => Record<string, unknown> | null): Promise<Game | null> {
  const result = await runTransaction(ref(db, `games/${gameId}`), (cur: Game | null) => {
    if (cur === null || cur === undefined) return cur;       // not read yet, or no such game: the database says which
    const game = gameOf(gameId, cur);
    const fields = game && change(game);
    if (!fields) return undefined;                           // deleted, refused, or nothing to change: nothing is written
    return { ...cur, ...fields };
  }, { applyLocally: false });
  return result.committed ? gameOf(gameId, result.snapshot.val()) : null;
}

/**
 * Mark a game deleted, the way V1's store does (deleteGame: `status` and
 * `deletedAt`; the record stays, and an admin can bring it back on V1's
 * admin page) — but on the database's own copy, and only a game that is
 * there and not deleted already. V1 writes the mark whatever is there.
 * The time is when the mark is written, as in V1's store, and not when the
 * delete was asked: the club may have been waited for in between.
 * Resolves with the record as saved, read soundly, or null when there was
 * nothing to mark.
 * It rejects when the database refuses; with no connection it waits, as
 * `changeRoster` does.
 *
 * This deletes a real game for everyone in it: the app has no test database.
 */
export async function markDeleted(gameId: string): Promise<Game | null> {
  const result = await runTransaction(ref(db, `games/${gameId}`), (cur: Game | null) => {
    if (cur === null || cur === undefined) return cur;       // not read yet, or no such game: the database says which
    if (cur.status === 'deleted') return undefined;          // deleted already: nothing is written
    return { ...cur, status: 'deleted', deletedAt: Date.now() };
  }, { applyLocally: false });
  const saved = result.committed ? soundGame(result.snapshot.val()) as Game | null : null;
  return saved ? { ...saved, id: gameId } : null;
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

/** What the club says of a game's booking, as the game keeps it: the quote, and the paid flag with its two fields. */
export type BookingMoneyFields = Partial<Pick<Game, 'bookingQuote' | 'bookingPaid' | 'paidAt' | 'paidAmount'>>;
const MONEY_FIELDS = ['bookingQuote', 'bookingPaid', 'paidAt', 'paidAmount'] as const;

/**
 * Keep on a game what the club says of its booking's money — where V1 keeps
 * it, in one write (V1: store.saveBookingQuote, markBookingPaid,
 * markBookingUnpaid). Those four fields and no other: whatever else it is
 * handed is left out, and the rest of the game is not touched.
 *
 * This writes on a real game: the app has no test database.
 */
export function saveBookingMoney(gameId: string, fields: BookingMoneyFields, flight?: string): Promise<void> {
  const kept = Object.fromEntries(MONEY_FIELDS.filter(key => fields[key] !== undefined).map(key => [key, fields[key]]));
  return Object.keys(kept).length ? update(ref(db, at(gameId, flight)), kept) : Promise.resolve();
}

/** Where a booking's own fields are kept: on the game, or with `flight` («f2» …) on that flight's booking. */
function at(gameId: string, flight?: string): string {
  return flight && /^f[2-9]$/.test(flight) ? `games/${gameId}/flightBookings/${flight}` : `games/${gameId}`;
}

/**
 * Change a game's flights together with their own bookings — the flights,
 * the waiting list, the count of flights and `flightBookings` — on the
 * database's own copy of the game: `changeRoster` for those fields, and all
 * that is said of it there holds here. `change` answers with the fields to
 * write, or null to leave the game alone; a field answered as null comes off
 * the record.
 *
 * This changes a real game: the app has no test database.
 */
export async function changeFlights(gameId: string, change: (game: Game) => Record<string, unknown> | null): Promise<Game | null> {
  const FIELDS = ['groups', 'waitingList', 'flightCount', 'flightBookings', 'releasedBookings'];
  const result = await runTransaction(ref(db, `games/${gameId}`), (cur: Game | null) => {
    if (cur === null || cur === undefined) return cur;       // not read yet, or no such game: the database says which
    const game = gameOf(gameId, cur);
    const next = game && change(game);
    if (!next) return undefined;                             // deleted, or refused: nothing is written
    const out: Record<string, unknown> = { ...cur };
    for (const key of FIELDS) {
      if (!(key in next)) continue;
      if (next[key] === null) delete out[key];
      else out[key] = next[key];
    }
    return out;
  }, { applyLocally: false });
  return result.committed ? gameOf(gameId, result.snapshot.val()) : null;
}

/**
 * The club has cancelled a game's tee time: said on the game, where V1 says
 * it (store.markBookingCancelled). The booking's id and code stay, so the
 * page can still show which booking it was.
 */
export function markBookingCancelled(gameId: string, flight?: string): Promise<void> {
  return update(ref(db, at(gameId, flight)), { bookingCancelled: true });
}

/**
 * How a game's booking stands with the club, as V1 keeps it for its admin's
 * list of bookings (store.saveBookingState: games/{id}/booking, with the
 * time of writing): 'cancel_failed' after a cancel the club did not make,
 * 'cancelled' once it has.
 */
export function saveBookingState(gameId: string, partial: Record<string, unknown>, now = Date.now()): Promise<void> {
  return update(ref(db, `games/${gameId}/booking`), { ...partial, updatedAt: now });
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
