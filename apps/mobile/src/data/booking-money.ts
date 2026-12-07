// The money of a game's tee-time booking, asked of the club and kept on the
// game: the shared rule (@ubgolf/core/booking-money, which holds what V1's
// game page does — refreshBookingMoney) with the club's booking system and
// this app's database behind it. It is how «Таны green fee» comes to stand
// on a game's page after a seat is taken in the app: until a page has asked,
// the game does not know what each player owes.
//
// Asking is real. The questions go to the club's booking system — there is
// no test system behind that address — and what comes back is written on the
// game in the production database, where every player's page reads it, V1's
// too: the booking's quote, and the paid flag that follows the club. None of
// this is to be tried against a game someone is in.
import { refreshBookingMoney } from '@ubgolf/core/booking-money';
import { loadBookingMoney } from './booking';
import { loadGame, saveBookingMoney } from './games';
import { loadBookingPeople } from './members';
import { createMoneyAsks } from './money-asks';
import { within } from './within';

// The game is read once more when the club has answered. A read that gets no
// answer is given up, and nothing has been written by then.
const READ_WAIT_MS = 30 * 1000;

const io = {
  askClub: loadBookingMoney,
  bookingPeople: loadBookingPeople,
  loadGame: (gameId: string) => within(READ_WAIT_MS, loadGame(gameId)),
  saveMoney: saveBookingMoney,
};

/** This phone's questions to the club about games' bookings: one book of them for every screen. */
export const moneyAsks = createMoneyAsks((game, isLatest) => refreshBookingMoney({ io, game, isLatest }));
