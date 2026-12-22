// Joining a game and leaving it, apart from any screen: what V1's game page
// does between the button and the database (src/app.js: handleJoin,
// handleLeave, syncBookingPlayers, removeFromConflictingWaitlists), written
// out so the V2 app seats the same player in the same place, tells the same
// people and keeps the club's tee-time booking in step the same way. Pure:
// the clock, the games, the database writes and the club's booking system are
// passed in (`io`).
//
// V1's page still carries its own lines for the order of things — it is
// frozen for bug fixes while V2 is built — and takes only the two moves from
// game-roster.js. Where this file is stricter than that page, it is on
// purpose:
//
//   · The roster is changed on the database's own copy of the game, at the
//     moment of writing (io.changeRoster, a transaction). V1 writes back the
//     roster it last saw, so of two members who join at once one can be lost.
//   · The players sent to the club are named from their own records, read
//     then and there. If a record cannot be read, nothing is sent: the club
//     knows a seat by its phone number, a list sent replaces the one the club
//     holds, and a player sent without a number is a guest paying the guest's
//     price. V1 sends whatever names the page happens to have.
//   · Once the list is sent the game is read again, and if someone else has
//     joined or left in the meantime the list is sent again: two lists sent
//     at nearly the same time reach the club in either order.
//   · A member the roster names twice is one player to the club.
//   · A booking the club has cancelled is sent nothing.
//   · Leaving a waiting list changes no flight, so it sends the club nothing.
//
// scripts/test-game-join.mjs keeps V1's own lines as they stood on 2026-12-07
// — the roster entry, the notice, who is told, the list the club is sent, the
// log line — and checks this file against them.

import { ensureArray, gameStartMs } from './game-time.js';
import { CONFLICT_WINDOW_MS, bookingPlayerOf, escapeHtml, storedUsername, timeConflict } from './game-create.js';
import { logEntry } from './booking-sync.js';
import { memberName } from './member-record.js';
import { joinVerdict, leaveVerdict, othersIn, rosterOf, seatedIds } from './game-roster.js';
import { bookingTargets, emptyBookedFlights, flightBookingOf, releasedBookingsOf, withoutFlight, withoutReleased } from './flight-booking.js';

// ---- What is written ----

/**
 * A member as a game's roster holds them: their full name, made safe for a
 * page the way V1 stores it (V1 prints it from there as it is), and when
 * they joined. A booked tee time's joiner also carries how they mean to pay.
 * @param {any} member
 * @param {number} [now]
 * @param {string | null} [paymentMethod] 'clubhouse' | 'qpay'
 */
export function rosterPlayer(member, now = Date.now(), paymentMethod = null) {
  return {
    id: member.id,
    name: escapeHtml(memberName(member) || '-'),
    joinedAt: now,
    ...(paymentMethod ? { paymentMethod } : {}),
  };
}

/**
 * What the others in a game are told when a member joins or leaves it — and,
 * the record being the same but for its kind, what a member invited to it is
 * told (game-manage.js), and what those in a game are told when it is edited
 * or deleted (game-edit.js; an edit adds what changed).
 * @param {'player_joined' | 'player_left' | 'invite' | 'game_updated' | 'game_deleted'} type
 * @param {any} game
 * @param {string} from the member's stored username
 */
export function rosterNotice(type, game, from) {
  const notice = { type, from, gameId: game.id, gameDate: game.date, gameTime: game.time, gameLocation: game.location };
  // The database refuses a record with a field that is not there.
  return Object.fromEntries(Object.entries(notice).filter(([, v]) => v !== undefined));
}

/**
 * The other games on whose waiting list a member still stands, within two
 * hours of the one they now have a seat in: they could not play both, so
 * they are taken off those lists (V1: removeFromConflictingWaitlists).
 * @param {any[]} games
 * @param {string} memberId
 * @param {{ id?: string, date?: string, time?: string }} joinedGame
 * @returns {any[]}
 */
export function waitlistConflicts(games, memberId, joinedGame) {
  const start = gameStartMs(joinedGame);
  return (games || []).filter(g => g && g.status !== 'deleted' && g.id !== joinedGame.id
    && ensureArray(g.waitingList).some(p => p && p.id === memberId)
    && Math.abs(start - gameStartMs(g)) < CONFLICT_WINDOW_MS);
}

// ---- The club's booking ----

/** A tee time booked for the game that the club still holds. */
export const hasLiveBooking = (game) => !!game?.bookingId && game.bookingCancelled !== true;

/**
 * The list the club's booking is given: the players in the game's flights,
 * one seat each, named and phoned from their own records. A player whose
 * record is not among `people` goes by the name the game carries, with no
 * phone — which is all V1 knows of them too.
 * @param {any} game
 * @param {Record<string, any>} [people] members' records by id, both halves
 * @returns {{ name: string, phone?: string }[]}
 */
export function bookingPlayersFor(game, people = {}) {
  const seen = new Set();
  const out = [];
  for (const p of rosterOf(game).groups.flat()) {
    if (p.id) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
    }
    out.push(bookingPlayerOf(people?.[p.id] || p));
  }
  return out;
}

/**
 * Whether the club is behind on this game's players: the last list sent to it
 * did not get there — by the game's own booking log, on which every such
 * sending writes a line, from V1 and from the app alike. `{ at, by }`: when
 * that was, and whose changes have gone unsent since the last list that did
 * arrive (the latest first, each member once). null: the last one arrived,
 * none was ever sent, or the game has no booking the club still holds.
 * @param {any} game
 * @returns {{ at: number | null, by: string[] } | null}
 */
export function bookingSyncFailed(game) {
  if (!hasLiveBooking(game)) return null;
  const log = game.bookingLog && typeof game.bookingLog === 'object' ? game.bookingLog : {};
  // The log's keys are made by the database in the order the lines were written.
  const lines = Object.entries(log)
    .filter(([, e]) => e && typeof e === 'object' && (e.event === 'players_sync_ok' || e.event === 'players_sync_failed'))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, e]) => e);
  const last = lines[lines.length - 1];
  if (!last || last.event !== 'players_sync_failed') return null;
  /** @type {string[]} */
  const by = [];
  for (let i = lines.length - 1; i >= 0 && lines[i].event === 'players_sync_failed'; i--) {
    const id = lines[i].by;
    if (typeof id === 'string' && id && !by.includes(id)) by.push(id);
  }
  return { at: Number(last.at) || null, by };
}

// ---- Doing it ----

/**
 * @typedef {{
 *   loadGames: () => Promise<any[]>,
 *   loadGame: (gameId: string) => Promise<any | null>,
 *   changeRoster: (gameId: string, change: (game: any) => { groups: any[][], waitingList: any[], flightCount?: number } | null) => Promise<any | null>,
 *   bookingPeople: (memberIds: string[]) => Promise<Record<string, any>>,
 *   syncPlayers: (gameId: string, players: { name: string, phone?: string }[], flight?: string) => Promise<any>,
 *   cancelFlight?: (gameId: string, flight: string) => Promise<any>,
 *   dropFlight?: (gameId: string, change: (game: any) => Record<string, any> | null) => Promise<any | null>,
 *   appendLog: (gameId: string, entry: any) => Promise<any>,
 *   sendNotice: (memberId: string, notice: any) => Promise<any>,
 *   leaveWaitingList: (gameId: string, memberId: string) => Promise<any>,
 * }} RosterIo
 *
 * `changeRoster` applies `change` to the game as the database holds it, all
 * or nothing: it is given that game and answers with the new lists, or null
 * to leave the game alone (it may be asked more than once). It resolves with
 * the game as saved, or null when nothing was written — no such game, or the
 * change refused — and rejects when the database could not be reached.
 *
 * `bookingPeople` reads both halves of each member's record and rejects if
 * one of them could not be read; a member with no record is simply absent.
 *
 * `syncPlayers` gives a booking its players: the game's own, or with
 * `flight` («f2» …) that flight's own (flight-booking.js). `cancelFlight`
 * asks the club to cancel a booking set aside when its flight came off
 * (`flight` is then its «r…» key). `dropFlight` writes what
 * `change` answers with over the game as the database holds it, as
 * `changeRoster` does; null leaves it alone. Without the last two an
 * emptied flight keeps its booking.
 *
 * What the club's booking was told after a change:
 *   'none'    nothing to tell — no booking, or no seat changed hands
 *   'ok'      the club has the game's players
 *   'failed'  it does not: the game is changed, the booking is not
 * @typedef {'none' | 'ok' | 'failed'} BookingSync
 */

/** Started and left to finish by itself: a failure here undoes nothing, and nobody waits for it. */
export function quietly(work) {
  try {
    Promise.resolve(work()).catch(() => {});
  } catch { /* the same */ }
}

/** How many times the list is sent while the roster keeps changing under it. */
const SYNC_ROUNDS = 3;

/** Who sits in which flight: what the club's lists are made from. */
const flightsKey = (game) => rosterOf(game).groups.map(grp => grp.map(p => p.id).join(',')).join('|');

/**
 * A flight past the first that nobody sits in any more gives its tee time
 * back (the owner's word of 2026-12-22). The flight comes off the game first,
 * in one write that finds it still empty — the flights after it move up a
 * place — and its booking is kept aside (`releasedBookings`); then the club
 * is asked to cancel it, and once it has, the booking is let go. A booking
 * the club would not cancel stays aside and is asked about again at the next
 * change. Answers with the game as it is after.
 * @param {Pick<RosterIo, 'loadGame' | 'appendLog' | 'cancelFlight' | 'dropFlight'>} io
 * @param {any} game
 * @param {string | null} by
 */
async function dropEmptyFlights(io, game, by) {
  if (!io.cancelFlight || !io.dropFlight) return game;
  let current = game;
  for (const index of emptyBookedFlights(game)) {
    const bookingId = flightBookingOf(current, index)?.bookingId;
    // Taken off only as the database holds it, if it is still that flight and still empty.
    const saved = await io.dropFlight(game.id, (fresh) => (
      String(flightBookingOf(fresh, index)?.bookingId) === String(bookingId) ? withoutFlight(fresh, index) : null));
    if (saved) current = saved;
  }
  for (const [key, rec] of releasedBookingsOf(current)) {
    try {
      await io.cancelFlight(game.id, key);
    } catch (/** @type {any} */ err) {
      quietly(() => io.appendLog(game.id, logEntry('flight_cancel_failed', { by: by || null, detail: String(rec.bookingCode || rec.bookingId), error: String(err?.message || err), httpStatus: err?.status ?? null })));
      continue;
    }
    quietly(() => io.appendLog(game.id, logEntry('flight_cancel_ok', { by: by || null, detail: String(rec.bookingCode || rec.bookingId) })));
    const saved = await io.dropFlight(game.id, (fresh) => withoutReleased(fresh, key));
    if (saved) current = saved;
  }
  return current;
}

/**
 * Give the club's booking the game's players, and write the outcome on the
 * game's booking log as V1 does (players_sync_ok with how many were sent,
 * players_sync_failed with the refusal). A game whose flights have tee times
 * of their own gives each booking the players of its flight
 * (flight-booking.js), and a flight past the first that has emptied gives
 * its tee time back first.
 * @param {Pick<RosterIo, 'loadGame' | 'bookingPeople' | 'syncPlayers' | 'appendLog' | 'cancelFlight' | 'dropFlight'>} io
 * @param {any} game the game as saved
 * @param {string | null} by whose change it is
 * @returns {Promise<BookingSync>}
 */
export async function syncBooking(io, game, by) {
  if (!hasLiveBooking(game) && !bookingTargets(game).length && !releasedBookingsOf(game).length) return 'none';
  let current = game;
  let count = 0;
  try {
    for (let round = 0; round < SYNC_ROUNDS; round++) {
      current = await dropEmptyFlights(io, current, by);
      const seen = flightsKey(current);
      const people = await io.bookingPeople(seatedIds(current));
      count = 0;
      for (const target of bookingTargets(current)) {
        const players = bookingPlayersFor(target.game, people);
        // An emptied flight that could not give its tee time back is sent nothing: the club holds no booking with nobody.
        if (target.key && !players.length) continue;
        if (target.key) await io.syncPlayers(game.id, players, target.key);
        else await io.syncPlayers(game.id, players);
        count += players.length;
      }
      // Was that still the roster when it got there?
      let fresh = null;
      try {
        fresh = await io.loadGame(game.id);
      } catch {
        break;   // not known: what was sent was right when it was made
      }
      if (!fresh || !bookingTargets(fresh).length || flightsKey(fresh) === seen) break;
      current = fresh;
    }
  } catch (/** @type {any} */ err) {
    quietly(() => io.appendLog(game.id, logEntry('players_sync_failed', { by: by || null, error: String(err?.message || err), httpStatus: err?.status ?? null })));
    return 'failed';
  }
  quietly(() => io.appendLog(game.id, logEntry('players_sync_ok', { by: by || null, detail: count })));
  return 'ok';
}

/** Tell everyone else in the game, as V1 does: in a flight or waiting. */
function tellOthers(io, game, me, type) {
  const notice = rosterNotice(type, game, storedUsername(me));
  for (const id of othersIn(game, me.id)) quietly(() => io.sendNotice(id, notice));
}

/**
 * Join a game, by V1's steps: the member's other games are checked (one
 * within two hours refuses this one, even its waiting list), the member takes
 * the first free seat or the end of the waiting list, the others in the game
 * are told, and — with a seat — the member comes off the waiting list of any
 * other game at that time and is added to the tee-time booking. The club is
 * told last and is the one thing waited for: V1 tells the others only once
 * the club has answered, and nothing of theirs depends on that answer.
 *
 * `game` is the game as the screen shows it; where the member ends up is
 * decided on the database's copy. The answer's `game` is the game as saved.
 * A booking that could not be told ('failed') does not undo the join.
 *
 * @param {{ io: RosterIo, me: any, game: any, paymentMethod?: string | null, now?: number }} input
 * @returns {Promise<
 *   { ok: true, game: any, seated: boolean, sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'in' | 'locked' }
 *   | { ok: false, why: 'conflict', game: any }
 * >}
 */
export async function joinGame({ io, me, game, paymentMethod = null, now = Date.now() }) {
  // What the phone can already tell is not asked of the database.
  const seen = joinVerdict(game, me, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  const games = await io.loadGames();
  const conflict = timeConflict(games, me.id, games.find(g => g && g.id === game.id) || game);
  if (conflict) return { ok: false, why: 'conflict', game: conflict };

  const player = rosterPlayer(me, now, paymentMethod);
  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = joinVerdict(current, player, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };

  // The member is in the game from here on: nothing below undoes that.
  const seated = !!verdict.seated;
  tellOthers(io, saved, me, 'player_joined');
  if (seated) {
    for (const other of waitlistConflicts(games, me.id, saved)) quietly(() => io.leaveWaitingList(other.id, me.id));
  }
  const sync = seated ? await syncBooking(io, saved, me.id) : 'none';
  return { ok: true, game: saved, seated, sync };
}

/**
 * Leave a game: the member's seat goes to whoever has waited longest, those
 * still in the game are told, and a seat given up comes off the tee-time
 * booking (the one who takes it goes on).
 *
 * @param {{ io: RosterIo, me: any, game: any, now?: number }} input
 * @returns {Promise<
 *   { ok: true, game: any, was: 'group' | 'waiting', sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'out' | 'locked' }
 * >}
 */
export async function leaveGame({ io, me, game, now = Date.now() }) {
  const seen = leaveVerdict(game, me.id, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = leaveVerdict(current, me.id, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };

  const was = verdict.was === 'group' ? 'group' : 'waiting';
  tellOthers(io, saved, me, 'player_left');
  const sync = was === 'group' ? await syncBooking(io, saved, me.id) : 'none';
  return { ok: true, game: saved, was, sync };
}

/**
 * Send the club the game's players once more, after a sending that failed.
 * The list is made from the game as the database holds it now.
 * @param {{ io: RosterIo, game: { id: string }, by?: string | null }} input
 * @returns {Promise<BookingSync>}
 */
export async function resyncBooking({ io, game, by = null }) {
  let current = null;
  try {
    current = await io.loadGame(game.id);
  } catch {
    return 'failed';   // nothing was sent, so there is nothing to write down
  }
  return current ? syncBooking(io, current, by) : 'none';
}
