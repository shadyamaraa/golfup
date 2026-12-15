// A booked tee time's money, between a game's page and the club: when the
// page asks the club what the booking costs and who has paid, and what the
// answer changes on the game. It is what V1's game page does (src/app.js: the
// condition in front of bookingPriceDue, bookingPriceDue, refreshBookingMoney,
// bookingSeatPlayers, bookingMoneyHTML), written out so the V2 app keeps the
// same record on the game — `bookingQuote`, and the paid flag that follows
// the club both ways — and both apps go on showing one state. Pure: the
// clock, the club's booking system and the database are passed in (`io`).
//
// V1's page still carries its own lines — it is frozen for bug fixes while
// V2 is built. Where this file parts from them, it is on purpose:
//
//   · When the players change. V1 asks again two and a half seconds after
//     the number of players changed, hoping its list has reached the club by
//     then. Every list that does reach the club leaves a line on the game's
//     booking log (players_sync_ok — from V1 and from the app alike), so here
//     a change of players asks the club when that line appears: once it has
//     them, not on a guess at how long the list takes. An answer about a
//     list the club has not been given yet names nobody's new seat, and can
//     hand a newcomer the seat of the player they replaced. (The question
//     put every half minute can still fall between a change and its list,
//     here as in V1; the next answer puts it right.)
//   · What is written is decided on the game as the database holds it when
//     the club's answer is in, not as the page saw it when it asked — and
//     nothing is written for a game that is gone by then, or whose booking
//     has been cancelled or is another one.
//   · The quote and the paid flag are written together, in one write; V1
//     makes two.
//   · The seats are told apart by the members' own records, read then and
//     there. If they cannot be read nothing is written: a seat matched on a
//     guess is somebody else's payment shown as one's own.
//   · A newer question takes over from one still waiting for its answer, so
//     an old answer that arrives late is not written over a newer one.
//
// scripts/test-booking-money.mjs keeps V1's own lines as they stood on
// 2026-12-07 and checks this file against them.

import { bookingQuoteOf, sameQuote } from './booking-sync.js';
import { bookingPlayerOf } from './game-create.js';
import { hasLiveBooking } from './game-join.js';
import { rosterLocked, rosterOf, seatedIds } from './game-roster.js';
import { isPlayerInGame } from './game-time.js';

/** With nothing new to ask about, the club is asked at most this often from one phone (V1: 30 seconds). */
export const MONEY_ASK_EVERY_MS = 30 * 1000;

// ---- When the club is asked ----

/**
 * Whether this member's page of this game asks the club about the booking's
 * money at all (V1: renderGameView, the condition in front of
 * bookingPriceDue): the game has a booking the club still holds; the member
 * made the game, is in it — seated or waiting — or is an admin; and the
 * roster is still open. A game that has locked is asked only while it has no
 * price at all.
 * @param {any} game
 * @param {{ id?: string, role?: string } | null | undefined} viewer
 */
export function asksBookingMoney(game, viewer, now = Date.now()) {
  if (!hasLiveBooking(game) || !viewer?.id) return false;
  if (!(game.createdBy === viewer.id || isPlayerInGame(game, viewer.id) || viewer.role === 'admin')) return false;
  return !rosterLocked(game, now) || (!game.bookingPaid && !game.bookingQuote?.amount);
}

/**
 * The last time the club was given the game's players, as the game's booking
 * log names it: the key of the last players_sync_ok line, '' when there is
 * none. The database makes a log's keys in the order its lines are written,
 * so a later list has a greater key.
 * @param {any} game
 */
export function clubTold(game) {
  const log = game?.bookingLog && typeof game.bookingLog === 'object' ? game.bookingLog : {};
  let last = '';
  for (const [key, line] of Object.entries(log)) {
    if (line && typeof line === 'object' && line.event === 'players_sync_ok' && key > last) last = key;
  }
  return last;
}

/**
 * When the club was last given the game's players, by the clock of the phone
 * that sent the list: the latest time on a players_sync_ok line, 0 when
 * there is none. Whatever the game holds of the booking's money from before
 * then is from before that list — a seat taken since has no price in it.
 * @param {any} game
 */
export function clubToldAt(game) {
  const log = game?.bookingLog && typeof game.bookingLog === 'object' ? game.bookingLog : {};
  let at = 0;
  for (const line of Object.values(log)) {
    if (line && typeof line === 'object' && line.event === 'players_sync_ok' && Number(line.at) > at) at = Number(line.at);
  }
  return at;
}

/**
 * Whether the club is asked now. `last` is this phone's last question about
 * the game — { told, at }: what clubTold said then, and when — or nothing if
 * it has asked none. The first look asks; so does a list of players that has
 * reached the club since; otherwise it is V1's rule, once in 30 seconds
 * (V1: bookingPriceDue). A clock that has been set back does not silence it.
 * @param {{ told: string, at: number } | null | undefined} last
 * @param {string} told clubTold(game), now
 */
export function bookingMoneyDue(last, told, now = Date.now()) {
  if (!last || last.told !== told) return true;
  const since = now - last.at;
  return !(since >= 0 && since < MONEY_ASK_EVERY_MS);
}

// ---- What the answer says ----

/**
 * The game's seated players with their ids, named and phoned from their own
 * records, for telling whose seat on the booking is whose (V1:
 * bookingSeatPlayers). A player whose record is not among `people` goes by
 * the name the game carries, with no phone.
 * @param {any} game
 * @param {Record<string, any>} [people] members' records by id, both halves
 * @returns {{ id: any, name: string, phone?: string }[]}
 */
export function bookingSeatPlayers(game, people = {}) {
  return rosterOf(game).groups.flat().map(p => ({ id: p.id, ...bookingPlayerOf(people?.[p.id] || p) }));
}

/**
 * What the club's answer changes on the game (V1: refreshBookingMoney).
 * `status` is its payment status for the booking and `booking` its record of
 * it — either may be missing, when that question went unanswered.
 *
 * `quote` is the booking's money as the answer has it. `fields` is what to
 * write at games/{id}, or null when the game already says all of it:
 *   bookingQuote                      when it says something else than the game's (with `at`, when it was taken)
 *   bookingPaid, paidAt, paidAmount   when the club's «paid in full» and the game's flag disagree — either way round:
 *                                     a booking paid in full goes back to unpaid when another player joins it
 *
 * null: there is nothing to go by. Without the payment status there is
 * nothing new to say about who paid — the booking's record alone only fills
 * in a price the game does not have yet — and an answer that names no price
 * is no answer.
 * @param {any} game the game as the database holds it
 * @param {any} status
 * @param {any} booking
 * @param {{ id: any, name: string, phone?: string }[]} players bookingSeatPlayers(game, people)
 * @returns {{ quote: any, fields: Record<string, any> | null } | null}
 */
export function bookingMoneyUpdate(game, status, booking, players, now = Date.now()) {
  const s = status && typeof status === 'object' ? status : null;
  const b = booking && typeof booking === 'object' ? booking : null;
  if (!s && (!b || game?.bookingQuote?.amount)) return null;
  const quote = bookingQuoteOf(b, s, players);
  if (!quote) return null;
  /** @type {Record<string, any>} */
  const fields = {};
  if (s) {
    if (quote.allPaid && !game?.bookingPaid) {
      Object.assign(fields, { bookingPaid: true, paidAt: new Date(now).toISOString(), paidAmount: s.paidAmount || s.amount || null });
    } else if (!quote.allPaid && game?.bookingPaid) {
      Object.assign(fields, { bookingPaid: false, paidAt: null, paidAmount: null });
    }
  }
  if (!sameQuote(game?.bookingQuote, quote)) fields.bookingQuote = { ...quote, at: now };
  return { quote, fields: Object.keys(fields).length ? fields : null };
}

/**
 * What the organiser is told of the booking's money, as far as the game
 * knows it (V1: bookingMoneyHTML with bookingPriceText):
 *   total   the club's total
 *   split   what it is made of, when the club named a seat's price: how many
 *           seats, and one seat's price when they all cost the same — members
 *           and guests on one booking pay different seats, and then only the
 *           number of seats is said (`each` is null)
 *   rate    whose rate it is ('member' | 'guest'), said while the booker is
 *           the only seat — after that every seat has its own
 *   paid    how many of the seats are paid, when the club said
 * null: no price is known yet.
 * @param {any} game
 * @returns {{
 *   total: number,
 *   split: { seats: number, each: number | null } | null,
 *   rate: 'member' | 'guest' | null,
 *   paid: { seats: number, of: number } | null,
 * } | null}
 */
export function bookingMoneyLine(game) {
  const quote = game?.bookingQuote;
  if (quote?.amount) {
    const each = quote.seats && quote.unit
      ? [quote.unit, quote.memberUnit].find(u => u && u * quote.seats === quote.amount) ?? null
      : null;
    const lone = !quote.unit || !(quote.seats > 1);
    return {
      total: Number(quote.amount),
      split: quote.seats && quote.unit ? { seats: quote.seats, each } : null,
      rate: lone && (quote.customerType === 'member' || quote.customerType === 'guest') ? quote.customerType : null,
      paid: quote.paidSeats != null && quote.seats ? { seats: quote.paidSeats, of: quote.seats } : null,
    };
  }
  // A booking paid before the app kept a quote: what was paid is its price.
  if (game?.bookingPaid && game.paidAmount) return { total: Number(game.paidAmount), split: null, rate: null, paid: null };
  return null;
}

// ---- Asking ----

/**
 * @typedef {{
 *   askClub: (bookingId: string | number) => Promise<{ status: any | null, booking: any | null }>,
 *   bookingPeople: (memberIds: string[]) => Promise<Record<string, any>>,
 *   loadGame: (gameId: string) => Promise<any | null>,
 *   saveMoney: (gameId: string, fields: Record<string, any>) => any,
 * }} MoneyIo
 *
 * `askClub` puts the two questions to the club — the booking's payment
 * status, and its record — and answers with what came back, null for a
 * question that went unanswered. Asking changes nothing on the game; the
 * club looks at its own payments again when asked for the status.
 *
 * `bookingPeople` reads both halves of each member's record and rejects if
 * one of them could not be read; a member with no record is simply absent.
 *
 * `loadGame` reads the game as the database holds it now: null when there is
 * no such game, or it was deleted.
 *
 * `saveMoney` writes those fields at games/{id} and nothing else. It is not
 * waited for.
 */

/**
 * Ask the club what the game's booking costs and who has paid, and keep the
 * answer on the game so that every player's page shows it.
 *
 *   'asked'       the club said who has paid; whatever that changed is written
 *   'unanswered'  it could not be asked who has paid, or the players' records
 *                 or the game could not be read: at most a price the game did
 *                 not have was filled in
 *   'stale'       the answer is not for the game as it is now — the game is
 *                 gone, its booking was cancelled or is another one, or a
 *                 newer question has taken over: nothing is written
 *
 * `game` is the game as the page shows it; `isLatest` says whether this is
 * still the last question the phone has put about it.
 * @param {{ io: MoneyIo, game: any, isLatest?: () => boolean, now?: () => number }} input
 * @returns {Promise<'asked' | 'unanswered' | 'stale'>}
 */
export async function refreshBookingMoney({ io, game, isLatest = () => true, now = Date.now }) {
  if (!hasLiveBooking(game)) return 'stale';
  const bookingId = game.bookingId;
  /** @type {Record<string, any>} */
  let people;
  /** @type {{ status: any | null, booking: any | null }} */
  let answer;
  try {
    [people, answer] = await Promise.all([io.bookingPeople(seatedIds(game)), io.askClub(bookingId)]);
  } catch {
    return 'unanswered';
  }
  const status = answer?.status && typeof answer.status === 'object' ? answer.status : null;
  const booking = answer?.booking && typeof answer.booking === 'object' ? answer.booking : null;
  if (!status && !booking) return 'unanswered';

  let current = null;
  try {
    current = await io.loadGame(game.id);
  } catch {
    return 'unanswered';
  }
  if (!current || !hasLiveBooking(current) || String(current.bookingId) !== String(bookingId) || !isLatest()) return 'stale';

  const update = bookingMoneyUpdate(current, status, booking, bookingSeatPlayers(current, people), now());
  if (update?.fields) {
    const fields = update.fields;
    // Started and left to finish by itself: the page shows the game as the database has it.
    try {
      Promise.resolve(io.saveMoney(game.id, fields)).catch(() => {});
    } catch { /* the same */ }
  }
  return status ? 'asked' : 'unanswered';
}
