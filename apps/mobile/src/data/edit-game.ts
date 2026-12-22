// A game edited and a game deleted, for real: the shared rules
// (@ubgolf/core/game-edit, which hold V1's order — an edit is checked,
// written, and those in the game are told; a delete cancels the club's tee
// time, marks the game, and tells them) with this app's database and the
// club's booking system behind them.
//
// Both change a real game for everyone in it, and the notices are pushed to
// real phones. A delete asks the club to cancel a real tee-time booking,
// which cannot be taken back. The app has no test database and the club no
// test system: none of this is to be tried against a game someone is in.
import { deleteGame, editGame, retryCancel } from '@ubgolf/core/game-edit';
import { cancelTeeTime, forgetTeeSheets, sendBookingPlayers } from './booking';
import { connectedWithin } from './connection';
import { appendBookingLog, changeFlights, changeGame, loadGame, markBookingCancelled, markDeleted, saveBookingState, type Game } from './games';
import { loadBookingPeople } from './members';
import { sendNotice } from './notifications';
import { oneAtATime, type NotNow } from './roster';
import type { Member } from './session';
import { within } from './within';

// A read that gets no answer is given up, and nothing has been written or
// asked of the club by then. A write is never given up on (see changeGame).
const READ_WAIT_MS = 30 * 1000;

const editIo = {
  loadGame,
  changeGame,
  bookingPeople: loadBookingPeople,
  syncPlayers: sendBookingPlayers,
  cancelFlight: (id: string, flight: string) => cancelTeeTime(id, flight).finally(forgetTeeSheets),
  dropFlight: changeFlights,
  appendLog: appendBookingLog,
  sendNotice,
};

const deleteIo = {
  loadGame: (id: string) => within(READ_WAIT_MS, loadGame(id)),
  // Cancelled or refused, the club's sheet for that day is no longer what was read.
  cancelBooking: (id: string, flight?: string) => cancelTeeTime(id, flight).finally(forgetTeeSheets),
  markBookingCancelled,
  saveBookingState: (id: string, partial: Record<string, unknown>) => saveBookingState(id, partial),
  appendLog: appendBookingLog,
  markDeleted,
  sendNotice,
};

type EditInput = Parameters<typeof editGame>[0];
type DeleteInput = Parameters<typeof deleteGame>[0];
/** What the organiser changed, and nothing else (@ubgolf/core/game-edit, EditPatch). */
export type EditPatch = EditInput['patch'];
/** What a delete that could not be written had got to; given back, the club is not asked twice. */
export type DeleteResume = NonNullable<DeleteInput['resume']>;
export type Edited = Awaited<ReturnType<typeof editGame>> | NotNow;
export type Deleted = Awaited<ReturnType<typeof deleteGame>> | NotNow;
/** What became of the club's booking: there was none to cancel, cancelled, or not cancelled. */
export type BookingCancel = 'none' | 'ok' | 'failed';

/**
 * Save an edit: only what the organiser changed is written, on the
 * database's own copy of the game; those in it are told what changed; and
 * when a new flight size seats somebody who waited, a booked tee time is
 * given the game's players. The club's booking is not moved by an edit: with a
 * change of day, time or course on a game whose booking the club holds, this
 * answers 'askBooking' until `bookingKnown` says the organiser knows.
 *
 * `onSaved` is called once the game is written. The club is told after
 * that, and the next change to the game need not wait for its answer.
 */
export function saveEdit({ onSaved, ...input }: {
  me: Member; game: Game; patch: EditPatch; bookingKnown?: boolean; onSaved?: (saved: Game) => void;
}): Promise<Edited> {
  return oneAtATime(input.game.id, written => editGame({
    io: editIo, ...input, onSaved: (saved: Game) => { written(); onSaved?.(saved); },
  }));
}

/**
 * Delete a game: a tee time the club still holds for it is cancelled, the
 * game is marked deleted, and everyone else in it is told. `onStep` says
 * what is being waited for: the club ('cancel'), then the database
 * ('delete'). A booking the club would not cancel does not keep the game:
 * the answer then carries `cancel: 'failed'`, and the organiser has to be
 * told to try again or call the club.
 */
export function removeGame(input: {
  me: Member; game: Game; resume?: DeleteResume | null; onStep?: (step: 'cancel' | 'delete') => void;
}): Promise<Deleted> {
  return oneAtATime(input.game.id, () => deleteGame({ io: deleteIo, ...input }));
}

/**
 * Ask the club once more to cancel the tee time of a game that is deleted
 * already, after a cancel it did not make. `game` is the deleted game's
 * record, as removeGame answered with it.
 */
export async function cancelAgain(input: { me: Member; game: Game }): Promise<BookingCancel | 'offline'> {
  if (!(await connectedWithin())) return 'offline';
  return retryCancel({ io: deleteIo, ...input });
}
