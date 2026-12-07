// Joining a game and leaving it for real: the shared rules
// (@ubgolf/core/game-join, which hold V1's order — the member's other games
// are checked, the roster is changed, the others are told, the club's
// booking is given the players) with this app's database and the club's
// booking system behind them.
//
// These change real games and real tee-time bookings. The app has no test
// database, and the list of players sent after a change replaces the one the
// club holds: none of this is to be tried against a game someone is in.
import { joinGame, leaveGame, resyncBooking } from '@ubgolf/core/game-join';
import { sendBookingPlayers } from './booking';
import { connectedWithin } from './connection';
import { appendBookingLog, changeRoster, leaveWaitingList, loadGame, loadGamesOnce, type Game } from './games';
import { loadBookingPeople } from './members';
import { sendNotice } from './notifications';
import type { Member } from './session';
import { within } from './within';

// A read that gets no answer is given up, and nothing has been written by
// then. The change itself is never given up on (see changeRoster).
const READ_WAIT_MS = 30 * 1000;

const io = {
  loadGames: () => within(READ_WAIT_MS, loadGamesOnce()),
  loadGame,
  changeRoster,
  bookingPeople: loadBookingPeople,
  syncPlayers: sendBookingPlayers,
  appendLog: appendBookingLog,
  sendNotice,
  leaveWaitingList,
};

/** Refusals of this phone's own: no connection, or a change to that game still on its way. */
type NotNow = { ok: false; why: 'offline' | 'busy' };
export type Joined = Awaited<ReturnType<typeof joinGame>> | NotNow;
export type Left = Awaited<ReturnType<typeof leaveGame>> | NotNow;
/** What the club's booking was told: nothing to tell, told, or not told. */
export type BookingSync = 'none' | 'ok' | 'failed';

// One change to a game's roster at a time from this phone. A second press —
// from another screen, even — while the first is on its way is not a second
// change; the first will be made, however long the connection takes.
const changing = new Set<string>();

async function oneAtATime<T>(gameId: string, work: () => Promise<T>): Promise<T | NotNow> {
  if (changing.has(gameId)) return { ok: false, why: 'busy' };
  changing.add(gameId);
  try {
    // A change made with no connection would wait and be made later, unseen.
    if (!(await connectedWithin())) return { ok: false, why: 'offline' };
    return await work();
  } finally {
    changing.delete(gameId);
  }
}

/**
 * Join a game: a seat in its first flight with room, or the end of its
 * waiting list. On a booked tee time the member is added to the booking, and
 * `paymentMethod` is kept with their place as V1 keeps it.
 */
export function join(input: { me: Member; game: Game; paymentMethod?: 'clubhouse' | 'qpay' | null }): Promise<Joined> {
  return oneAtATime(input.game.id, () => joinGame({ io, ...input }));
}

/** Leave a game: the seat goes to whoever has waited longest, and comes off the tee-time booking. */
export function leave(input: { me: Member; game: Game }): Promise<Left> {
  return oneAtATime(input.game.id, () => leaveGame({ io, ...input }));
}

/** Send the club the game's players once more, after a sending that failed. */
export async function resendPlayers(input: { me: Member; game: Game }): Promise<BookingSync | 'offline'> {
  if (!(await connectedWithin())) return 'offline';
  return resyncBooking({ io, game: input.game, by: input.me.id });
}
