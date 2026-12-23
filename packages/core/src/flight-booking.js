// A game at the club's own course with more than one booked tee time: each
// flight past the first has a tee time of its own, booked with the club on
// its own, and each of its players pays for their own seat on it (the
// owner's word of 2026-12-20 and 2026-12-22). Pure: no database, no club.
//
// How the record keeps it:
//   · The first flight is the game's own booking, as it always was:
//     bookingId, bookingCode, bookingSlotId and time at the top of the game,
//     and its money (bookingQuote, bookingPaid …) beside them.
//   · Every other flight's booking is under flightBookings, keyed by «f2»,
//     «f3» … — the flight's number. (Not by a bare number: the database
//     turns keys that are mostly whole numbers into a list.) Each holds the
//     same fields as the top of the game does for the first one — bookingId,
//     bookingCode, bookingSlotId, time, teeLabel, and its money — so a flight
//     can be read as a game of its own (flightGame) by every rule that reads
//     one booking.
//   · A game with flight bookings counts its flights in flightCount, so an
//     emptied flight keeps its place until its booking is cancelled and the
//     flight taken out (withoutFlight), and the keys stay the flights'
//     numbers.

import { MTBOGD_CONFIG } from './config.js';
import { FLIGHT_COUNT_MAX, flightSize, rosterLocked, rosterOf } from './game-roster.js';

/** The key a flight's booking is kept under: «f2» for the second flight. @param {number} index from 0 */
export const flightKey = (index) => `f${index + 1}`;

/** The flight a key is for, from 0; -1 for what is no flight's key. @param {string} key */
export function flightIndexOfKey(key) {
  const m = /^f([1-9])$/.exec(String(key ?? ''));
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= FLIGHT_COUNT_MAX ? n - 1 : -1;
}

/** A booking the club still holds. */
export const liveBooking = (rec) => !!rec?.bookingId && rec.bookingCancelled !== true;

const MONEY = ['bookingQuote', 'bookingPaid', 'paidAt', 'paidAmount'];
const OWN = ['bookingId', 'bookingCode', 'bookingSlotId', 'bookingCancelled', ...MONEY];

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * The bookings of the flights past the first, by the flight's place (from
 * 1). A record under a key that is no flight's, or that names no booking, is
 * not one.
 * @param {any} game
 * @returns {Map<number, any>}
 */
export function flightBookingsOf(game) {
  const out = new Map();
  const all = isMap(game?.flightBookings) ? game.flightBookings : {};
  for (const [key, rec] of Object.entries(all)) {
    const index = flightIndexOfKey(key);
    if (index >= 1 && isMap(rec) && (rec.bookingId || rec.bookingCode)) out.set(index, rec);
  }
  return out;
}

/** Whether a flight past the first has a booking of its own. */
export const hasFlightBookings = (game) => flightBookingsOf(game).size > 0;

/**
 * The booking a flight is played on, as the game keeps it: the game's own for
 * the first flight, the flight's own for another. null: none.
 * @param {any} game
 * @param {number} index from 0
 */
export function flightBookingOf(game, index) {
  if (!game) return null;
  if (index === 0) {
    if (!game.bookingId && !game.bookingCode) return null;
    return { ...Object.fromEntries(OWN.filter(k => game[k] !== undefined).map(k => [k, game[k]])), time: game.time };
  }
  return flightBookingsOf(game).get(index) || null;
}

/** When a flight tees off: its own tee time, or the game's. */
export function flightTimeOf(game, index) {
  const rec = index > 0 ? flightBookingsOf(game).get(index) : null;
  return String(rec?.time || game?.time || '');
}

/**
 * One flight read as a game of its own, for the rules that read one booking
 * and its players — what the club is sent, what the booking costs and who
 * has paid: the game, with that flight alone as its flights, no waiting
 * list, and that flight's booking and money in the places the game keeps its
 * own. `flightKey` says which flight it is; `moneyKey` tells its questions
 * about money apart from the other flights'.
 * @param {any} game
 * @param {number} index from 0
 */
export function flightGame(game, index) {
  const { groups } = rosterOf(game);
  const rec = index > 0 ? (flightBookingsOf(game).get(index) || {}) : null;
  const view = { ...game, groups: [groups[index] || []], waitingList: [], flightCount: 1, flightKey: flightKey(index), moneyKey: `${game?.id}:${flightKey(index)}` };
  delete view.flightBookings;
  if (rec) {
    for (const k of OWN) delete view[k];
    for (const k of OWN) if (rec[k] !== undefined) view[k] = rec[k];
    if (rec.time) view.time = rec.time;
  }
  return view;
}

/** Which flight a member sits in, from 0; -1 when they sit in none. */
export function flightIndexOf(game, memberId) {
  if (!memberId) return -1;
  return rosterOf(game).groups.findIndex(grp => grp.some(p => p && p.id === memberId));
}

/**
 * The bookings the club is to be given players for, each with the flight it
 * is for (null: the game's own booking, for all its players — a game with no
 * flight booked apart) and that flight read as a game (flightGame).
 * @param {any} game
 * @returns {{ index: number | null, key: string | null, game: any }[]}
 */
export function bookingTargets(game) {
  if (!hasFlightBookings(game)) return liveBooking(game) ? [{ index: null, key: null, game }] : [];
  const out = [];
  const count = rosterOf(game).groups.length;
  for (let i = 0; i < count; i++) {
    const view = flightGame(game, i);
    if (liveBooking(view)) out.push({ index: i, key: i ? flightKey(i) : null, game: view });
  }
  return out;
}

/** The flights past the first whose booking the club still holds and in which nobody sits now, the last first. */
export function emptyBookedFlights(game) {
  const { groups } = rosterOf(game);
  return [...flightBookingsOf(game).entries()]
    .filter(([i, rec]) => liveBooking(rec) && !(groups[i] || []).length)
    .map(([i]) => i)
    .sort((a, b) => b - a);
}

// ---- A flight added on a tee time of its own ----

const isGame = (game) => !!game && typeof game === 'object' && game.status !== 'deleted';
const isBookable = (game) => String(game?.location ?? '').trim() === MTBOGD_CONFIG.locationName;
const manages = (game, viewer) => !!viewer?.id && (game.createdBy === viewer.id || viewer.role === 'admin');

/**
 * May this member add a flight on a tee time of its own, for the players on
 * the waiting list?
 *   'gone'       no such game
 *   'course'     not the club's own course: there a flight is added without a booking (game-manage.js)
 *   'denied'     not the game's organiser, nor an admin
 *   'locked'     it teed off over an hour ago
 *   'noBooking'  the game has no tee time the club holds: a flight of its own is booked beside that one
 *   'most'       it has as many flights as a game can
 *   'nobody'     nobody is waiting
 * @param {any} game
 * @param {{ id?: string, role?: string } | null | undefined} viewer
 * @returns {{ ok: false, why: 'gone' | 'course' | 'denied' | 'locked' | 'noBooking' | 'most' | 'nobody' }
 *   | { ok: true, index: number, waiting: any[], most: number }}
 */
export function addFlightVerdict(game, viewer, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!isBookable(game)) return { ok: false, why: 'course' };
  if (!manages(game, viewer)) return { ok: false, why: 'denied' };
  if (rosterLocked(game, now)) return { ok: false, why: 'locked' };
  if (!liveBooking(game)) return { ok: false, why: 'noBooking' };
  const { groups, waitingList } = rosterOf(game);
  if (groups.length >= FLIGHT_COUNT_MAX) return { ok: false, why: 'most' };
  const waiting = waitingList.filter(p => typeof p.id === 'string' && p.id);
  if (!waiting.length) return { ok: false, why: 'nobody' };
  return { ok: true, index: groups.length, waiting, most: Math.min(flightSize(game), waiting.length) };
}

/**
 * The tee times of the game's day a new flight can be booked on, earliest
 * first: free ones with room for `players`, that none of the game's flights
 * is booked on already.
 * @param {any[] | null | undefined} times the club's tee sheet for the day
 * @param {any} game
 * @param {number} [players]
 */
export function flightSlots(times, game, players = 1) {
  const used = new Set();
  if (game?.bookingSlotId != null) used.add(String(game.bookingSlotId));
  for (const rec of flightBookingsOf(game).values()) if (rec.bookingSlotId != null) used.add(String(rec.bookingSlotId));
  return (times || [])
    .filter(s => s && s.status === 'available' && s.slotId != null && !used.has(String(s.slotId)))
    .filter(s => s.spotsLeft == null || Number(s.spotsLeft) >= players)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));
}

/**
 * The game with a new flight at its end, booked on its own tee time, for
 * the players picked from the waiting list — those of them still waiting, in
 * the order they waited. What to write: the flights, the waiting list, the
 * count of flights and the flights' bookings. null: none of them is waiting
 * any more, or the game has as many flights as it can.
 * @param {any} game the game as the database holds it
 * @param {{ ids: string[], booking: { bookingId: any, bookingCode?: any }, slot: { slotId: any, time?: string, teeLabel?: string } }} input
 * @returns {{ index: number, moved: any[], fields: { groups: any[][], waitingList: any[], flightCount: number, flightBookings: Record<string, any> } } | null}
 */
export function withNewFlight(game, { ids, booking, slot }) {
  const { groups, waitingList } = rosterOf(game);
  if (groups.length >= FLIGHT_COUNT_MAX) return null;
  const want = new Set(ids);
  const moved = waitingList.filter(p => want.has(p.id)).slice(0, flightSize(game));
  if (!moved.length) return null;
  const index = groups.length;
  const rest = waitingList.filter(p => !moved.includes(p));
  const flightBookings = { ...(isMap(game.flightBookings) ? game.flightBookings : {}) };
  flightBookings[flightKey(index)] = {
    bookingId: booking.bookingId,
    ...(booking.bookingCode ? { bookingCode: booking.bookingCode } : {}),
    bookingSlotId: slot.slotId,
    ...(slot.time ? { time: String(slot.time) } : {}),
    ...(slot.teeLabel ? { teeLabel: String(slot.teeLabel) } : {}),
  };
  return {
    index,
    moved,
    fields: { groups: [...groups, moved], waitingList: rest, flightCount: index + 1, flightBookings },
  };
}

/**
 * The key a released booking is kept under until the club has cancelled it
 * (withoutFlight): «r» and the booking's id, made safe for a database key.
 * @param {any} bookingId
 */
export const releasedKey = (bookingId) => `r${String(bookingId ?? '').replace(/[^\w-]/g, '_').slice(0, 40)}`;

/**
 * Bookings of flights that came off the game and that the club has not been
 * got to cancel yet, by key («r…»).
 * @param {any} game
 * @returns {[string, any][]}
 */
export function releasedBookingsOf(game) {
  const all = isMap(game?.releasedBookings) ? game.releasedBookings : {};
  return Object.entries(all).filter(([key, rec]) => /^r[\w-]{1,40}$/.test(key) && isMap(rec) && rec.bookingId != null);
}

/**
 * The game without one of its flights past the first, nobody sitting in it:
 * the flights after it move up a place, and their bookings with them. Its own
 * booking moves to `releasedBookings`, to be cancelled with the club: the
 * flight is gone first, in the same write that finds it empty, so nobody can
 * be seated on a tee time that is being given back. null: there is no such
 * flight, or somebody sits in it.
 * @param {any} game
 * @param {number} index from 1
 * @returns {{ groups: any[][], flightCount: number, flightBookings: Record<string, any> | null, releasedBookings?: Record<string, any> } | null}
 */
export function withoutFlight(game, index) {
  const { groups } = rosterOf(game);
  if (!(index >= 1 && index < groups.length) || groups[index].length) return null;
  const gone = flightBookingsOf(game).get(index);
  const kept = flightBookingsOf(game);
  /** @type {Record<string, any>} */
  const flightBookings = {};
  for (const [i, rec] of kept) {
    if (i === index) continue;
    flightBookings[flightKey(i > index ? i - 1 : i)] = rec;
  }
  const left = groups.filter((_, i) => i !== index);
  return {
    groups: left,
    flightCount: left.length,
    flightBookings: Object.keys(flightBookings).length ? flightBookings : null,
    ...(liveBooking(gone) ? {
      releasedBookings: {
        ...(isMap(game.releasedBookings) ? game.releasedBookings : {}),
        [releasedKey(gone.bookingId)]: { bookingId: gone.bookingId, ...(gone.bookingCode ? { bookingCode: gone.bookingCode } : {}) },
      },
    } : {}),
  };
}

/**
 * The game with a released booking no longer kept: the club has cancelled it.
 * @param {any} game
 * @param {string} key
 * @returns {{ releasedBookings: Record<string, any> | null } | null}
 */
export function withoutReleased(game, key) {
  const all = isMap(game?.releasedBookings) ? { ...game.releasedBookings } : {};
  if (!(key in all)) return null;
  delete all[key];
  return { releasedBookings: Object.keys(all).length ? all : null };
}

/**
 * Which bookings a member's page of the game asks the club about the money
 * of: the game's own, for a game with no flight booked apart; otherwise
 * their own flight's (the first flight's when they sit in none), and the
 * organiser or an admin every flight's. `main` is the one their own seat and
 * the page's «asking» are told by.
 * @param {any} game
 * @param {{ id?: string, role?: string } | null | undefined} viewer
 * @returns {{ main: any, all: any[] }}
 */
export function moneyViews(game, viewer) {
  if (!hasFlightBookings(game)) return { main: game, all: [game] };
  const own = Math.max(0, flightIndexOf(game, viewer?.id));
  const main = flightGame(game, own);
  if (!(viewer?.id && (game.createdBy === viewer.id || viewer.role === 'admin'))) return { main, all: [main] };
  const all = bookingTargets(game).map(t => t.game);
  return { main, all: all.some(v => v.flightKey === main.flightKey) ? all : [main, ...all] };
}
