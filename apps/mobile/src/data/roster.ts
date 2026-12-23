// Who is in a game, changed for real: a member joining it and leaving it
// (@ubgolf/core/game-join, which holds V1's order — the member's other games
// are checked, the roster is changed, the others are told, the club's
// booking is given the players), and its organiser adding a member to a
// flight, removing a player and inviting members (@ubgolf/core/game-manage),
// with this app's database and the club's booking system behind them.
//
// These change real games and real tee-time bookings, and an invitation is a
// notice on a member's own phone. The app has no test database, and the list
// of players sent after a change replaces the one the club holds: none of
// this is to be tried against a game someone is in.
import { joinGame, leaveGame, resyncBooking } from '@ubgolf/core/game-join';
import { addBookedFlight, addPlayer, changeFlights, inviteMembers, movePlayer, removePlayer } from '@ubgolf/core/game-manage';
import { cancelTeeTime, confirmTeeTime, forgetTeeSheets, holdTeeTime, sendBookingPlayers, type TeeSlot } from './booking';
import { connectedWithin } from './connection';
import { appendBookingLog, changeFlights as changeGameFlights, changeInvited, changeRoster, leaveWaitingList, loadGame, loadGamesOnce, type Game } from './games';
import { loadBookingPeople, type PublicMember } from './members';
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
  // An emptied flight's own tee time given back (@ubgolf/core/game-join, syncBooking).
  cancelFlight: (gameId: string, flight: string) => cancelTeeTime(gameId, flight).finally(forgetTeeSheets),
  dropFlight: changeGameFlights,
  appendLog: appendBookingLog,
  sendNotice,
  leaveWaitingList,
  // A flight booked on a tee time of its own (@ubgolf/core/game-manage, addBookedFlight).
  createHold: holdTeeTime,
  confirmBooking: (holdId: string | number, customer: object, players: object[]) => confirmTeeTime(holdId, customer, players).finally(forgetTeeSheets),
  changeFlights: changeGameFlights,
};

/** Refusals of this phone's own: no connection, or a change to that game still on its way. */
export type NotNow = { ok: false; why: 'offline' | 'busy' };
export type Joined = Awaited<ReturnType<typeof joinGame>> | NotNow;
export type Left = Awaited<ReturnType<typeof leaveGame>> | NotNow;
export type Added = Awaited<ReturnType<typeof addPlayer>> | NotNow;
export type Removed = Awaited<ReturnType<typeof removePlayer>> | NotNow;
export type Invited = Awaited<ReturnType<typeof inviteMembers>> | NotNow;
export type Moved = Awaited<ReturnType<typeof movePlayer>> | NotNow;
export type FlightsChanged = Awaited<ReturnType<typeof changeFlights>> | NotNow;
export type FlightBooked = Awaited<ReturnType<typeof addBookedFlight>> | NotNow;
/** What the club's booking was told: nothing to tell, told, or not told. */
export type BookingSync = 'none' | 'ok' | 'failed';

// One change to a game at a time from this phone — to who is in it, and to
// the game itself (data/edit-game.ts). A second press — from another screen,
// even — while the first is on its way is not a second change; the first
// will be made, however long the connection takes.
const changing = new Set<string>();

/**
 * `work` is handed `written`: called, it lets the next change to the game
 * begin though this one is not answered yet — for a change whose last step
 * is telling the club, which takes as long as the club takes and which a
 * second change on its heels does not spoil (the list of players is sent
 * again when the roster has moved under it: @ubgolf/core/game-join,
 * syncBooking).
 */
export async function oneAtATime<T>(gameId: string, work: (written: () => void) => Promise<T>): Promise<T | NotNow> {
  if (changing.has(gameId)) return { ok: false, why: 'busy' };
  changing.add(gameId);
  let held = true;
  // Let go once, and only of what this change holds: by the time it is answered another may be on its way.
  const letGo = () => { if (held) { held = false; changing.delete(gameId); } };
  try {
    // A change made with no connection would wait and be made later, unseen.
    if (!(await connectedWithin())) return { ok: false, why: 'offline' };
    return await work(letGo);
  } finally {
    letGo();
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

// ---- The organiser's hand on the players ----

/**
 * Put a member into a flight of a game: `flight` is its number on the
 * organiser's page and `beside` the players it showed there, by which the
 * flight is found again on the database's copy. The member comes off the
 * waiting list of any other game at that time, and a booked tee time is
 * given the game's players. Nobody is sent a notice (as on V1's page).
 *
 * `onSaved` is called once the seat is written. The club is told after
 * that, and the next change to the game need not wait for its answer.
 */
export function addToFlight({ onSaved, ...input }: {
  me: Member; game: Game; member: PublicMember; flight: number; beside: string[]; onSaved?: () => void;
}): Promise<Added> {
  return oneAtATime(input.game.id, written => addPlayer({ io, ...input, onSaved: () => { written(); onSaved?.(); } }));
}

/**
 * Take a player out of a game: their seat goes to whoever has waited
 * longest, and a seat that changed hands is changed on the tee-time booking.
 * Nobody is sent a notice (as on V1's page). `onSaved` as in addToFlight.
 */
export function removeFromGame({ onSaved, ...input }: { me: Member; game: Game; playerId: string; onSaved?: () => void }): Promise<Removed> {
  return oneAtATime(input.game.id, written => removePlayer({ io, ...input, onSaved: () => { written(); onSaved?.(); } }));
}

/**
 * Move a player into another flight, or off the waiting list into a flight
 * with a free seat (@ubgolf/core/game-manage, movePlayer). `flight` and
 * `beside` as in addToFlight. One off the waiting list is given to the
 * tee-time booking. `onSaved` as in addToFlight.
 */
export function moveInGame({ onSaved, ...input }: {
  me: Member; game: Game; playerId: string; flight: number; beside: string[]; swapId?: string | null; onSaved?: () => void;
}): Promise<Moved> {
  return oneAtATime(input.game.id, written => movePlayer({ io, ...input, onSaved: () => { written(); onSaved?.(); } }));
}

/** Add a flight to a game, or take its empty last one away (@ubgolf/core/game-manage, changeFlights). */
export function flightsOfGame(input: { me: Member; game: Game; what: 'add' | 'drop' }): Promise<FlightsChanged> {
  return oneAtATime(input.game.id, () => changeFlights({ io, ...input }));
}

/**
 * At the club's own course, add a flight on a tee time of its own for players
 * from the waiting list (@ubgolf/core/game-manage, addBookedFlight): the
 * club books that tee time for them, the organiser as the booker, and they
 * move into the new flight. This makes a REAL booking at the club.
 */
export function bookFlight(input: { me: Member; game: Game; slot: TeeSlot; ids: string[] }): Promise<FlightBooked> {
  return oneAtATime(input.game.id, () => addBookedFlight({ io, ...input }));
}

/**
 * Invite members to a game: they go on its list of the invited, and each one
 * this call put there is sent the invitation — a notice the server passes on
 * to their phone.
 */
export function invite(input: { me: Member; game: Game; ids: string[] }): Promise<Invited> {
  return oneAtATime(input.game.id, () => inviteMembers({ io: { changeInvited, sendNotice }, ...input }));
}

/** Send the club the game's players once more, after a sending that failed. */
export async function resendPlayers(input: { me: Member; game: Game }): Promise<BookingSync | 'offline'> {
  if (!(await connectedWithin())) return 'offline';
  return resyncBooking({ io, game: input.game, by: input.me.id });
}
