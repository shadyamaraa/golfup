// The club's tee sheet and the booking of a tee time, through the function
// V1's site calls for them (functions/index.js, mtbogdProxy): the same
// requests, sent to the function's own address — the app is not served from
// the site whose rewrites V1 relies on.
//
// A booking is real. A hold and a confirmation made here are a tee time at
// the club in the member's name: there is no test system behind this address.
import { confirmBooking, createHold, getTeeTimes, setBookingApi } from '@ubgolf/core/booking';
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
