// The club's tee sheet and the booking of a tee time, through the function
// V1's site calls for them (functions/index.js, mtbogdProxy): the same
// requests, sent to the function's own address — the app is not served from
// the site whose rewrites V1 relies on.
//
// A booking is real. A hold and a confirmation made here are a tee time at
// the club in the member's name, a list of players sent here replaces the
// one the club holds for a booking, and a cancel asked here gives the tee
// time up for good: there is no test system behind this address.
import { cancelBooking, confirmBooking, createHold, getBooking, getQpayStatus, getTeeTimes, setBookingApi, updateBookingPlayers } from '@ubgolf/core/booking';
import { bookingPrice } from '@ubgolf/core/booking-sync';
import { FUNCTIONS_URL } from './firebase';
import { within } from './within';

setBookingApi({
  proxy: `${FUNCTIONS_URL}/mtbogdProxy`,
  syncPlayers: `${FUNCTIONS_URL}/syncBookingPlayers`,
  cancel: `${FUNCTIONS_URL}/cancelGameBooking`,
});

/** A tee time on the club's sheet, as the booking system gives it. */
export type TeeSlot = {
  slotId: string | number;
  time: string;              // 'HH:MM'
  status?: string;           // 'available', or taken
  unavailableReason?: string;
  teeLabel?: string;         // «T1», «T10»
  startTee?: number | string;
  price?: number;            // one player's green fee for the round asked for
  spotsLeft?: number;
};

// How long an answer is waited for. The function behind these calls answers
// within a minute or is cut off, so past that none is coming; a tee sheet is
// only read, and is asked for again sooner.
const SHEET_WAIT_MS = 30 * 1000;
const BOOKING_WAIT_MS = 70 * 1000;

// A sheet is asked for once a minute at most, as V1 does: the picker opens at once.
const KEEP_MS = 60 * 1000;
const sheets = new Map<string, { at: number; promise: Promise<TeeSlot[]> }>();

/**
 * A day's tee times for a round of 18 or of 9 — free and taken, each with its
 * price and the seats it has left. One seat is asked for: the organiser's
 * own, so a tee time another party has half filled is still open.
 */
export function loadTeeSheet(date: string, holes: 18 | 9, now = Date.now()): Promise<TeeSlot[]> {
  const key = `${date}|${holes}`;
  const hit = sheets.get(key);
  if (hit && now - hit.at < KEEP_MS) return hit.promise;
  const promise = within(SHEET_WAIT_MS, getTeeTimes(date, 1, holes) as Promise<{ times?: TeeSlot[] } | null>)
    .then(data => (Array.isArray(data?.times) ? data.times : []))
    .catch((err) => { sheets.delete(key); throw err; });
  sheets.set(key, { at: now, promise });
  return promise;
}

/** A booking was tried: the sheet is no longer what was read, so the next look asks the club again. */
export function forgetTeeSheets() {
  sheets.clear();
}

/** Hold a tee time for a moment, before confirming it. */
export const holdTeeTime = (slotId: string | number, players: number, holes: number): Promise<{ holdId?: string | number }> =>
  within(BOOKING_WAIT_MS, createHold(slotId, players, holes));

/**
 * Confirm a held tee time in the booker's name. With no answer in time it
 * is not known whether the club made the booking: the refusal carries no
 * status, and the screen says exactly that.
 */
export const confirmTeeTime = (holdId: string | number, customer: object, players: object[]): Promise<{ bookingCode?: string | number; bookingId?: string | number }> =>
  within(BOOKING_WAIT_MS, confirmBooking(holdId, customer, players));

/**
 * Give a game's tee-time booking its players: the list the club holds is
 * replaced by this one (V1: syncBookingPlayers). The function behind it finds
 * the booking from the game, so only a game that has one can be sent; with
 * `flight` («f2» …) it is that flight's own booking. With
 * no answer in time it is not known whether the club took the list; sending
 * the same list again does no harm.
 */
export const sendBookingPlayers = (gameId: string, players: { name: string; phone?: string }[], flight?: string): Promise<unknown> =>
  within(BOOKING_WAIT_MS, updateBookingPlayers(gameId, players, flight ?? null));

/**
 * Ask the club to cancel the tee time booked for a game (V1: cancelBooking,
 * when a game is deleted). The function behind it finds the booking from the
 * game, so only a game that has one can be asked about; with `flight`, one
 * flight's own booking (@ubgolf/core/flight-booking). A cancel cannot be
 * taken back: the tee time goes to whoever books it next. It rejects when
 * the club refuses; with no answer in time it is not known whether the club
 * cancelled, and the refusal carries no status.
 */
export const cancelTeeTime = (gameId: string, flight?: string): Promise<unknown> =>
  within(BOOKING_WAIT_MS, cancelBooking(gameId, flight ?? null));

/** What a booking costs, as the club says it: one seat, a club member's seat, the seats, the whole. */
export type SeatPrice = { unit: number | null; memberUnit: number | null; seats: number | null; total: number | null };

/**
 * What a seat on a booked tee time costs, asked of the club now, the way
 * V1's payment step asks (renderJoinPay): the booking's own record, and its
 * payment status when the record names no price. Nothing is changed by
 * asking. `null`: the club answered and named no price. It rejects only when
 * the club could not be asked at all.
 */
export async function loadSeatPrice(bookingId: string | number): Promise<SeatPrice | null> {
  const [status, booking] = await Promise.allSettled([
    within(SHEET_WAIT_MS, getQpayStatus(bookingId)),
    within(SHEET_WAIT_MS, getBooking(bookingId)),
  ]);
  if (status.status === 'rejected' && booking.status === 'rejected') throw booking.reason;
  return (bookingPrice(booking.status === 'fulfilled' ? booking.value : null)
    || bookingPrice(status.status === 'fulfilled' ? status.value : null)) as SeatPrice | null;
}

/** What the club answers about a booking's money: each half null when that question went unanswered. */
export type BookingMoney = { status: object | null; booking: object | null };

/**
 * What the club says of a booking's money, asked now, the way V1's game page
 * asks (refreshBookingMoney): its payment status — what each seat costs and
 * which are paid — and its own record of the booking. Either half is null
 * when that question got no answer in time, or an answer that is no record;
 * this never rejects.
 *
 * Nothing in the app's database is changed by asking. At the club, being
 * asked for the status makes it look at its own payments again.
 */
export async function loadBookingMoney(bookingId: string | number): Promise<BookingMoney> {
  const [status, booking] = await Promise.allSettled([
    within(SHEET_WAIT_MS, getQpayStatus(bookingId)),
    within(SHEET_WAIT_MS, getBooking(bookingId)),
  ]);
  const said = (answer: PromiseSettledResult<unknown>) =>
    (answer.status === 'fulfilled' && answer.value && typeof answer.value === 'object' ? answer.value : null);
  return { status: said(status), booking: said(booking) };
}
