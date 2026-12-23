// A game's record, as far as it can be read.
//
// The rules that work a game out — who is in it, its card, its format's
// matches and skins and points, its booking with the club (game-*.js,
// booking-*.js and the files that stand on them) — trust what they are
// handed: a stroke is a whole number, a flight is a list of players, a
// player has an id. V1's own pages write a game that way. A record mended by
// hand in the database is held to nothing, and one wrong place in it must
// not take a page down, nor be added up as though it were a number. So the V2
// app reads every game through this file, once, where it takes it from the
// database (apps/mobile: src/data/game-read.ts): what is not what it should
// be is read as though it were not there, and the rest reads as before. The
// same two steps as a tournament's (tournament-record.js): the copy every
// record gets (sound-copy.js), then the places the rules read held to their
// kind (record-kinds.js).
//
// A record that holds what it should comes back equal to what went in, but
// for the log of who entered what (`scoreAudit`): no page of the app reads
// it, it is most of a game that has been played, and it is left out. And a
// stroke written out in figures («5») is read as the number it says: the
// rules add strokes up, and are handed numbers to add.
//
// Pure, and the record it is given is not changed: it gets back a copy.

import { soundCopy } from './sound-copy.js';
import { FLIGHT_COUNT_MAX } from './game-roster.js';
import { soundShotsRecord } from './game-shots.js';
import { SP_HOLES } from './strokeplay.js';
import { MOST_STROKES, MOST_RATING, LAST_MOMENT, MOST_KEY_LETTERS } from './tournament-record.js';
import { MOST_HCP, isMap, isWord, isShort, isCount, isUpTo, numberOf, keep } from './record-kinds.js';

export { MOST_STROKES, MOST_HCP, MOST_RATING, LAST_MOMENT, MOST_KEY_LETTERS };

/** The most players a flight is read to have. V1's form offers eight. */
export const MOST_A_FLIGHT = 99;
/** The most a sum of money is read to be: a booking's whole price, a seat's. */
export const MOST_MONEY = 1e12;

/** Whether a word can be the key something is kept under — a member, a team, a pair. */
const isKey = (v) => typeof v === 'string' && v !== '' && v.length <= MOST_KEY_LETTERS && !(v in Object.prototype);
/** A moment, as the clock tells one: a number of milliseconds. */
const isMoment = isUpTo(LAST_MOMENT);
/** A sum of money or a count of seats, as the club tells one: a number, none below nought. */
const isMoney = (v) => typeof v === 'number' && v >= 0 && v <= MOST_MONEY;
/** A handicap the organiser set for the game: a number, as V2 reads one. */
const isGameHcp = (v) => typeof v === 'number' && Math.abs(v) <= MOST_HCP;
/** What the club may leave unsaid: null, or what `ok` takes. */
const orNone = (ok) => (v) => v === null || ok(v);

/** Runs `read` over a place the copy has, and takes the place out when `read` says it is not what it should be. */
function part(out, key, read) {
  if (out[key] !== undefined && !read(out[key])) delete out[key];
}

/**
 * A place that keeps things by key or in a list: the entries `ok` does not take, and any under no key, are taken out.
 * (A list's places are keys too: «0», «1» …)
 */
function entries(place, ok) {
  if (!place || typeof place !== 'object') return false;
  for (const key of Object.keys(place)) {
    if (!isKey(key) || !ok(place[key], key)) delete place[key];
  }
  return true;
}

/** A place that keeps things by key only. */
const keyed = (place, ok) => isMap(place) && entries(place, ok);

/**
 * The holes of a card, 1 … 18, as a list or a map: a stroke is a whole number
 * from 1 to MOST_STROKES, as a number or written out, and is kept as the
 * number. Anything else, and anything kept under what is no hole, is taken
 * out.
 */
function strokes(holes) {
  if (!holes || typeof holes !== 'object') return false;
  for (const key of Object.keys(holes)) {
    const n = Number(key);
    const at = Number.isInteger(n) && n >= 1 && n <= SP_HOLES && String(n) === key;
    if (at && isCount(MOST_STROKES)(holes[key])) holes[key] = numberOf(holes[key]);
    else delete holes[key];
  }
  return true;
}

/** A card kept under a member's or a team's key: its holes. */
function card(c) {
  if (!isMap(c)) return false;
  part(c, 'holes', strokes);
  return true;
}

/** A player in a flight or waiting for a seat. One with no id is nobody. */
function player(p) {
  if (!isMap(p) || !isKey(p.id)) return false;
  keep(p, 'name', isWord);
  keep(p, 'joinedAt', isMoment);
  keep(p, 'paymentMethod', isShort);
  return true;
}

/** A flight, or the waiting list: players, as a list or by key. */
const players = (place) => entries(place, player);

/**
 * The flights: a list of them, or a map once the database has handed one
 * back so. A flight that is no flight is read as an empty one, so that the
 * flights after it keep their numbers.
 */
function flights(groups) {
  if (!groups || typeof groups !== 'object') return false;
  for (const key of Object.keys(groups)) {
    if (!players(groups[key])) groups[key] = [];
  }
  return true;
}

/** The order a flight plays in, under the flight's place: members' keys. */
function pairing(place) {
  if (!place || typeof place !== 'object') return false;
  for (const key of Object.keys(place)) {
    const n = Number(key);
    const at = Number.isInteger(n) && n >= 0 && String(n) === key;
    if (!at || !entries(place[key], isKey)) delete place[key];
  }
  return true;
}

/** A match's holes set by hand: under the hole, the side that took it, or a half. A blank is a hole set back. */
function overrides(holes) {
  if (!holes || typeof holes !== 'object') return false;
  for (const key of Object.keys(holes)) {
    const n = Number(key);
    const at = Number.isInteger(n) && n >= 1 && n <= SP_HOLES && String(n) === key;
    const v = holes[key];
    if (!at || !(v === null || v === '' || isKey(v))) delete holes[key];
  }
  return true;
}

/** The tee the game is played from, as the wizard saves it. */
function course(c) {
  if (!isMap(c)) return false;
  keep(c, 'name', isWord);
  keep(c, 'tee', orNone(isShort));
  ['rating', 'slope', 'par'].forEach(key => keep(c, key, isUpTo(MOST_RATING)));
  return true;
}

/** What the club last said of the booking's money. */
function quote(q) {
  if (!isMap(q)) return false;
  ['amount', 'unit', 'memberUnit', 'seats', 'paidSeats', 'balanceDue'].forEach(key => keep(q, key, orNone(isMoney)));
  keep(q, 'customerType', orNone(isShort));
  keep(q, 'at', isMoment);
  part(q, 'due', (due) => keyed(due, isMoney));
  part(q, 'paid', (paid) => keyed(paid, () => true));
  return true;
}

/** How the booking stands with the club, as V1's admin keeps it. */
function booking(b) {
  if (!isMap(b)) return false;
  keep(b, 'status', isShort);
  keep(b, 'verifiedAt', isMoment);
  keep(b, 'updatedAt', isMoment);
  part(b, 'mtbogd', (m) => {
    if (!isMap(m)) return false;
    keep(m, 'status', isShort);
    return true;
  });
  return true;
}

/** A line of the booking's log: what happened, who did it, when. */
function logLine(line) {
  if (!isMap(line)) return false;
  keep(line, 'event', isShort);
  keep(line, 'by', isKey);
  keep(line, 'at', isMoment);
  return true;
}

/**
 * A flight's own booking, past the first (flight-booking.js): what the club
 * knows it by, when it tees off, and its money as the game's own is kept.
 */
function flightBooking(rec) {
  if (!isMap(rec)) return false;
  BOOKING_IDS.forEach(key => keep(rec, key, orNone(isBookingId)));
  if (rec.bookingId == null && rec.bookingCode == null) return false;
  keep(rec, 'time', isShort);
  keep(rec, 'teeLabel', isShort);
  keep(rec, 'paidAt', orNone(isShort));
  keep(rec, 'paidAmount', orNone(isMoney));
  part(rec, 'bookingQuote', quote);
  return true;
}

/** Free words: what the organiser wrote, and names. */
const WORDS = ['location', 'description', 'creatorName', 'targetCommunity'];
/** Words that are one of a few, or a day or a time: short. */
const SHORT = ['id', 'date', 'time', 'status', 'holes', 'format', 'scoreMode'];
const MOMENTS = ['createdAt', 'finishedAt', 'deletedAt'];
/** What the club knows the booking by. */
const BOOKING_IDS = ['bookingId', 'bookingCode', 'bookingSlotId'];
/**
 * One of those: a short word, or the whole number a club counts its bookings
 * by, however many it has taken. (Held to a label's four figures, a club's
 * ten-thousandth booking would be read as no booking at all.)
 */
const isBookingId = (v) => isShort(v) || (Number.isSafeInteger(v) && v >= 0);

/**
 * A game to read: a copy of the record with whatever in it is not what it
 * should be left out. A place the record does not have is not made up.
 *
 * null for what is no record at all.
 */
export function soundGame(game) {
  if (!isMap(game)) return null;
  const out = soundCopy(game);
  delete out.scoreAudit;

  WORDS.forEach(key => keep(out, key, isWord));
  SHORT.forEach(key => keep(out, key, isShort));
  MOMENTS.forEach(key => keep(out, key, isMoment));
  BOOKING_IDS.forEach(key => keep(out, key, orNone(isBookingId)));
  keep(out, 'createdBy', isKey);
  keep(out, 'groupSize', isCount(MOST_A_FLIGHT));
  keep(out, 'flightCount', isCount(FLIGHT_COUNT_MAX));
  keep(out, 'paidAt', orNone(isShort));
  keep(out, 'paidAmount', orNone(isMoney));
  // Whether it is private, cancelled with the club, paid: read for their truth alone, as V1 reads them.

  part(out, 'groups', flights);
  part(out, 'waitingList', players);
  part(out, 'invitedIds', (ids) => entries(ids, isKey));
  part(out, 'targetCommunities', (ids) => entries(ids, isKey));
  part(out, 'hcp', (hcp) => keyed(hcp, isGameHcp));
  part(out, 'course', course);
  part(out, 'scores', (scores) => keyed(scores, card));
  part(out, 'teamScores', (scores) => keyed(scores, card));
  part(out, 'pairing', pairing);
  part(out, 'holeOverrides', (all) => keyed(all, overrides));
  part(out, 'bookingQuote', quote);
  part(out, 'booking', booking);
  part(out, 'bookingLog', (log) => keyed(log, logLine));
  part(out, 'flightBookings', (all) => keyed(all, (rec, key) => /^f[2-9]$/.test(key) && flightBooking(rec)));
  part(out, 'releasedBookings', (all) => keyed(all, (rec, key) => /^r[\w-]{1,40}$/.test(key) && flightBooking(rec)));
  // Each player's shots marked on the map (game-shots.js): the spots alone, in order.
  if (out.shots !== undefined) {
    const shots = soundShotsRecord(out.shots);
    if (shots) out.shots = shots; else delete out.shots;
  }
  // Who enters their own score alone (game-card.js ownScoreOf): a player's key, with when they chose it.
  if (out.ownScore !== undefined) {
    const raw = out.ownScore;
    const locks = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [pid, at] of Object.entries(raw)) {
        if (pid && (at === true || (typeof at === 'number' && Number.isFinite(at) && at > 0))) locks[pid] = at;
      }
    }
    if (Object.keys(locks).length) out.ownScore = locks; else delete out.ownScore;
  }
  return out;
}
