// Editing a game and deleting it, apart from any screen: what V1's edit page
// and its game page do between the button and the database (src/app.js:
// renderEditGame's submit, reflowGroupsBySize, fillFromWaitingList,
// handleDelete), written out so the V2 app changes the same things, tells
// the same people and treats the club's tee-time booking the same way. Pure:
// the clock, the database writes and the club's booking system are passed in
// (`io`).
//
// V1's pages still carry their own lines for both — V1 is frozen for bug
// fixes while V2 is built. Where this file is stricter than those pages, it
// is on purpose.
//
// An edit:
//
//   · Only what the organiser changed is written, and on the database's own
//     copy of the game at the moment of writing (io.changeGame, a
//     transaction). V1 writes back the whole game as its page read it, so a
//     member who joined in the meantime is written out of it again.
//   · What changed is worked out against that same copy: nothing changed,
//     nothing written, nobody told. V1 compares with what the record happened
//     to hold, so a game that never had notes has always «changed» them, and
//     so has one that never stored a flight size or who may see it.
//   · The flights are dealt again only when the flight size changes. V1 deals
//     them again on every save, which closes every gap an organiser left
//     between them.
//   · When that gives a waiting member a seat on a booked tee time, the club
//     is given the game's players, as it is when a seat changes hands any
//     other way (game-join.js). V1 tells the club nothing after an edit.
//   · A game moved to another course does not keep the first one's rating:
//     the course's numbers go unless new ones come with the change. V1 keeps
//     whatever its form still shows.
//   · Who may see the game is set to one of two things, everyone or the
//     organiser's followers (the owner's decision, 2026-11-29), and setting
//     it clears whatever said otherwise before — the circles, the older
//     single circle, «invited only». That it changed is said to the players
//     whenever it did; V1 does not count a change of circles.
//   · An hour after the tee time the game is closed to an admin as well, as
//     V1's own Edit link is. V1's page, opened by its address, lets an admin
//     move a game of any age to a time still to come.
//   · The club's booking is asked about only while the club still holds it.
//     V1 asks whenever the game carries a booking code.
//
// What is left as V1 has it: an edit never books a tee time, moves one or
// cancels one — the organiser is asked whether they know, and that is all.
// A game is not saved with a tee time already gone, touched or not. The
// round (18 or 9) is not changed after a game is made, and nobody is invited
// here. Those in the game are told of a new day, time, course, flight size,
// notes and audience, in V1's own Mongolian lines, and of nothing else: not
// of the format, the scoring or the tee. Nobody's other games are checked
// when a game is moved.
//
// A delete:
//
//   · The game is read again before anything is done, and judged as the
//     database has it. V1 goes by what its page last read.
//   · The club is asked to cancel only a booking it still holds. V1 asks
//     whenever the game has a booking id, cancelled before or not.
//   · The game is marked deleted on the database's own copy, and only a game
//     that is there and not deleted already. V1 writes the mark whatever is
//     there.
//   · A cancel the club did not answer can be tried again for the deleted
//     game (retryCancel), and a delete that could not be written after the
//     club had cancelled is tried again without asking the club twice.
//
// What is left as V1 has it: the club's booking first, then the game, then
// the notices. A booking that could not be cancelled does not keep the game:
// it is deleted all the same and marked for the admin's list, and the
// organiser is told to call the club. Before the tee time the organiser or
// an admin may delete; after it only an admin, and only a game nobody ever
// scored. The record stays in the database, marked. And a booking is
// cancelled by its number: a game that carries the booking's code alone has
// nothing cancelled, which is the screen's to say before the delete (V1's
// question says such a booking is cancelled too).
//
// scripts/test-game-edit.mjs keeps V1's own lines as they stood on
// 2026-12-07 — who may, the record after a save, the flights dealt again,
// the lines the players are sent, the booking's log — and checks this file
// against them.

import { APP_CONFIG } from './config.js';
import { gameStartMs } from './game-time.js';
import { AUDIENCE_FOLLOWERS, gameCommunityIds, isFollowersOnly } from './game-list.js';
import { FORMATS, gameFormat, gameUntouched } from './game-formats.js';
import { logEntry } from './booking-sync.js';
import { isBookableCourse, storedUsername } from './game-create.js';
import { flightCountOf, flightSize, othersIn, rosterLocked, rosterOf } from './game-roster.js';
import { hasLiveBooking, quietly, rosterNotice, syncBooking } from './game-join.js';
import { flightBookingsOf, flightKey, liveBooking, releasedBookingsOf } from './flight-booking.js';
import { managesGame } from './game-manage.js';

const isGame = (game) => !!game && typeof game === 'object' && game.status !== 'deleted';

/** Whether the game has teed off: its start can be read, and has gone by (V1: isPast). */
function teedOff(game, now) {
  const start = gameStartMs(game);
  return !isNaN(start) && start < now;
}

// ---- Who may, and until when ----

/**
 * May this viewer edit the game now? Its organiser or an admin, until an
 * hour after its tee time (V1: renderGameView, the Edit link).
 * @param {any} game
 * @param {any} viewer
 */
export const canEditGame = (game, viewer, now = Date.now()) => isGame(game) && managesGame(game, viewer) && !rosterLocked(game, now);

/**
 * May this viewer delete the game now? Until it tees off, its organiser or
 * an admin. A game that has teed off is somebody's round and stays — but for
 * one nobody ever scored, which an admin may still remove (V1: renderGameView,
 * the Delete button, and handleDelete).
 * @param {any} game
 * @param {any} viewer
 */
export const canDeleteGame = (game, viewer, now = Date.now()) => deleteVerdict(game, viewer, now).ok;

// ---- What a game is, as an edit sees it ----

/**
 * Who may see the game, as one word — in the order V1's edit form reads it:
 * the invited only, then its circles, then the organiser's followers, then
 * everyone. The circles are read as the games list reads them
 * (game-list.js, gameCommunityIds): the older single circle counts, and
 * «all» is no circle.
 * @param {any} game
 * @returns {'private' | 'circles' | 'followers' | 'public'}
 */
export function visibilityOf(game) {
  if (game?.isPrivate) return 'private';
  if (gameCommunityIds(game).length > 0) return 'circles';
  return isFollowersOnly(game) ? 'followers' : 'public';
}

/** The largest flight an edit can set: the app's own limit (V1's edit form stops there too). */
export const EDIT_SIZE_MAX = APP_CONFIG.maxGroupSize;

/**
 * A tee-time booking the club may still hold for the game: one it has not
 * cancelled, known by its id or by the code the clubhouse asks for.
 * @param {any} game
 */
export const heldBooking = (game) => (!!game?.bookingId || !!game?.bookingCode) && game.bookingCancelled !== true;

/**
 * The course record a game keeps: whole — its name and all three numbers —
 * or not at all (V1: renderEditGame's submit, and game-create.js, newGame).
 * @param {any} input { rating, slope, par, tee } as a form holds them
 * @param {string} location
 */
function courseRecord(input, location) {
  if (!input || typeof input !== 'object') return null;
  const rating = parseFloat(String(input.rating ?? ''));
  const slope = parseInt(String(input.slope ?? ''), 10);
  const par = parseInt(String(input.par ?? ''), 10);
  return rating && slope && par ? { name: location, rating, slope, par, tee: input.tee || null } : null;
}

const sameCourse = (a, b) => (!a || !b
  ? !a && !b
  : a.name === b.name && a.rating === b.rating && a.slope === b.slope && a.par === b.par && (a.tee || null) === (b.tee || null));

/**
 * The game's players dealt into flights of a new size, by V1's two steps
 * (reflowGroupsBySize, fillFromWaitingList): everyone seated, in the order
 * they sit, is dealt out again from the first flight on; then each seat
 * still free goes to whoever has waited longest. `promoted` are the ones who
 * came off the waiting list. No flight is made for those who still wait.
 * @param {any} game
 * @param {number} size
 * @returns {{ groups: any[][], waitingList: any[], promoted: any[] }}
 */
export function reflowRoster(game, size) {
  const roster = rosterOf(game);
  const players = roster.groups.flat();
  /** @type {any[][]} */
  const groups = [];
  for (let i = 0; i < players.length; i += size) groups.push(players.slice(i, i + size));
  // The flights the organiser asked for stay, empty or not (game-roster.js, flightCountOf).
  while (groups.length < flightCountOf(game)) groups.push([]);
  const waitingList = roster.waitingList;
  const promoted = [];
  for (const grp of groups) {
    while (grp.length < size && waitingList.length > 0) {
      const next = waitingList.shift();
      grp.push(next);
      promoted.push(next);
    }
  }
  return { groups, waitingList, promoted };
}

// ---- The verdict on an edit ----

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^\d{2}:\d{2}$/;

/**
 * What the organiser changed, and nothing else: a field left out is left as
 * the database has it.
 *   `scoreMode`   what stroke play is to be scored as; any other format
 *                 scores the plain way, whatever is asked
 *   `course`      the tee's numbers as a form holds them, saved whole or not
 *                 at all; null takes the course record off the game
 *   `visibility`  everyone, or the organiser's followers
 * @typedef {{
 *   date?: string, time?: string, location?: string, description?: string, groupSize?: number,
 *   format?: string, scoreMode?: 'comp' | 'normal',
 *   course?: { rating?: number | string, slope?: number | string, par?: number | string, tee?: string | null } | null,
 *   visibility?: 'public' | 'followers' | 'private',
 * }} EditPatch
 *
 * @typedef {'date' | 'time' | 'location' | 'groupSize' | 'description' | 'visibility' | 'format' | 'scoreMode' | 'course'} EditField
 */

/**
 * May this viewer make this change, and what is written then? Asked of the
 * game as it stands — on the screen before anything is sent, and again on
 * the database's own copy at the moment of writing.
 *   'gone'     there is no such game any more
 *   'denied'   the viewer is neither its organiser nor an admin
 *   'locked'   it teed off more than an hour ago
 *   'invalid'  the change asks for something a game cannot be
 *   'past'     with the change, the game's tee time has already gone by
 *
 * `fields` is what is written over the game's record (null takes a key off
 * it); `changed` names what differs from the game as it stands, and
 * `nothing` is true when none does. `changes` are the lines the players are
 * sent, V1's own; `promoted` those the new flight size took off the waiting
 * list; `bookingAffected` says the day, the time or the course of a game
 * with a tee time the club still holds is changing — which the club's
 * booking will not follow.
 *
 * @param {any} game
 * @param {any} viewer
 * @param {EditPatch} patch
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'locked' | 'invalid' | 'past' }
 *   | { ok: true, nothing: boolean, fields: Record<string, any>, changed: EditField[], changes: string[],
 *       promoted: string[], bookingAffected: boolean }}
 */
export function editVerdict(game, viewer, patch, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  if (rosterLocked(game, now)) return { ok: false, why: 'locked' };

  /** @type {any} */
  const p = patch && typeof patch === 'object' ? patch : {};
  const has = (/** @type {string} */ key) => p[key] !== undefined && p[key] !== null;
  /** @type {{ ok: false, why: 'invalid' }} */
  const invalid = { ok: false, why: 'invalid' };
  /** @type {Record<string, any>} */
  const fields = {};
  /** @type {EditField[]} */
  const changed = [];
  /** @type {string[]} */
  const changes = [];
  /** @type {string[]} */
  let promoted = [];

  if (has('date')) {
    if (typeof p.date !== 'string' || !DAY.test(p.date)) return invalid;
    if (p.date !== game.date) {
      changes.push(`Огноо: ${game.date} → ${p.date}`);
      fields.date = p.date;
      changed.push('date');
    }
  }
  if (has('time')) {
    if (typeof p.time !== 'string' || !CLOCK.test(p.time)) return invalid;
    if (p.time !== game.time) {
      changes.push(`Цаг: ${game.time} → ${p.time}`);
      fields.time = p.time;
      changed.push('time');
    }
  }
  if (has('location')) {
    const location = typeof p.location === 'string' ? p.location.trim() : '';
    if (!location) return invalid;
    if (location !== game.location) {
      changes.push(`Байршил: ${game.location} → ${location}`);
      fields.location = location;
      // At the club's own course a tee time is one flight: the organiser's count of flights goes.
      if (isBookableCourse(location) && flightCountOf(game) > 1) fields.flightCount = null;
      changed.push('location');
    }
  }
  if (has('groupSize')) {
    const size = Number(p.groupSize);
    if (!Number.isInteger(size) || size < 1 || size > EDIT_SIZE_MAX) return invalid;
    const was = flightSize(game);
    // Flights on tee times of their own are each booked for their own players: they are not dealt again.
    if (size !== was && [...flightBookingsOf(game).values()].some(liveBooking)) return invalid;
    if (size !== was) {
      changes.push(`Тоглогч: ${was} → ${size}`);
      const roster = reflowRoster(game, size);
      fields.groupSize = size;
      fields.groups = roster.groups;
      fields.waitingList = roster.waitingList;
      promoted = roster.promoted.map(m => m.id).filter(id => typeof id === 'string' && id);
      changed.push('groupSize');
    }
  }
  if (has('description')) {
    if (typeof p.description !== 'string') return invalid;
    const text = p.description.trim();
    if (text !== (typeof game.description === 'string' ? game.description.trim() : '')) {
      changes.push('Тайлбар өөрчлөгдлөө');
      fields.description = text;
      changed.push('description');
    }
  }
  if (has('visibility')) {
    if (p.visibility !== 'public' && p.visibility !== 'followers' && p.visibility !== 'private') return invalid;
    if (p.visibility !== visibilityOf(game)) {
      changes.push('Харагдах хүрээ өөрчлөгдлөө');
      // null, and an empty list, take a key off the record: only a followers' game carries `audience`.
      Object.assign(fields, {
        // «private» (the owner's word of 2026-12-20): the invited and the players only, as V1's «Зөвхөн урьсан».
        isPrivate: p.visibility === 'private', targetCommunities: [], targetCommunity: null,
        audience: p.visibility === 'followers' ? AUDIENCE_FOLLOWERS : null,
      });
      changed.push('visibility');
    }
  }

  // The format only decides how the strokes already entered are read, so it
  // can change after a score exists. 9/9 is stroke play's.
  let format = gameFormat(game);
  if (has('format')) {
    if (!FORMATS.includes(p.format)) return invalid;
    if (p.format !== format) {
      format = p.format;
      fields.format = format;
      changed.push('format');
    }
  }
  if (has('scoreMode') && p.scoreMode !== 'comp' && p.scoreMode !== 'normal') return invalid;
  const modeWas = game.scoreMode === 'comp' ? 'comp' : 'normal';
  const mode = format !== 'stroke' ? 'normal' : has('scoreMode') ? p.scoreMode : modeWas;
  if (mode !== modeWas) {
    fields.scoreMode = mode;
    changed.push('scoreMode');
  }

  // The course record is the tee the game is played from, at the course it
  // is played on: said anew it is written whole or taken off, and a game
  // that moves to another course does not take the old one's with it.
  if (p.course !== undefined || fields.location !== undefined) {
    if (p.course !== undefined && p.course !== null && typeof p.course !== 'object') return invalid;
    const course = p.course ? courseRecord(p.course, fields.location ?? game.location) : null;
    if (!sameCourse(course, game.course)) {
      fields.course = course;
      changed.push('course');
    }
  }

  if (!changed.length) return { ok: true, nothing: true, fields, changed, changes, promoted, bookingAffected: false };
  // V1: «a game cannot be set for a time already gone» — asked of the time the game would have, touched or not.
  if (gameStartMs({ date: fields.date ?? game.date, time: fields.time ?? game.time }) < now) return { ok: false, why: 'past' };

  const moved = changed.includes('date') || changed.includes('time') || changed.includes('location');
  return { ok: true, nothing: false, fields, changed, changes, promoted, bookingAffected: moved && heldBooking(game) };
}

// ---- Editing it ----

/**
 * @typedef {import('./game-join.js').RosterIo} RosterIo
 * @typedef {import('./game-join.js').BookingSync} BookingSync
 *
 * @typedef {Pick<RosterIo, 'loadGame' | 'bookingPeople' | 'syncPlayers' | 'appendLog' | 'sendNotice'> & {
 *   changeGame: (gameId: string, change: (game: any) => Record<string, any> | null) => Promise<any | null>,
 * }} EditIo
 *
 * `changeGame` applies `change` to the game as the database holds it, all or
 * nothing: it is given that game and answers with the fields to write over
 * it (null takes a key off the record), or null to leave the game alone. It
 * may be asked more than once. It resolves with the game as saved, or null
 * when nothing was written — no such game, or the change refused — and
 * rejects when the database could not be reached.
 */

/**
 * Save an edit, by V1's steps (renderEditGame, the form's submit): the
 * change is checked, the organiser of a game with a tee time the club holds
 * is asked whether they know the club's booking stays as it is, the game is
 * written, and those in it are told what changed.
 *
 * `game` is the game as the screen shows it; what changes is decided on the
 * database's copy. With nothing to change nothing is written and nobody is
 * told. `bookingKnown` is the organiser's yes to that question: without it a
 * change of day, time or course on such a game is not made ('askBooking').
 *
 * @param {{ io: EditIo, me: any, game: any, patch: EditPatch, bookingKnown?: boolean, now?: number, onSaved?: (game: any) => void }} input
 *   `onSaved` is called once the game is written, with the game as saved,
 *   before the club is told of a seat that changed hands: its answer can be
 *   long in coming.
 * @returns {Promise<
 *   { ok: true, game: any, changed: EditField[], told: number, promoted: string[], sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'denied' | 'locked' | 'invalid' | 'past' | 'askBooking' }
 * >}
 */
export async function editGame({ io, me, game, patch, bookingKnown = false, now = Date.now(), onSaved }) {
  const seen = editVerdict(game, me, patch, now);
  if (!seen.ok) return { ok: false, why: seen.why };
  if (seen.nothing) return { ok: true, game, changed: [], told: 0, promoted: [], sync: 'none' };
  if (seen.bookingAffected && !bookingKnown) return { ok: false, why: 'askBooking' };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeGame(game.id, (current) => {
    verdict = editVerdict(current, me, patch, now);
    if (!verdict.ok || verdict.nothing) return null;
    return verdict.bookingAffected && !bookingKnown ? null : verdict.fields;
  });
  if (verdict && !verdict.ok) return { ok: false, why: verdict.why };
  if (!saved) {
    // Nothing written. The game as last asked already was what the organiser
    // wanted, or has a booking they were not asked about; a write that was
    // meant and did not happen is a game that has gone since (the database
    // does not ask about a game it has not got).
    if (verdict?.nothing) return { ok: true, game, changed: [], told: 0, promoted: [], sync: 'none' };
    return { ok: false, why: verdict?.bookingAffected && !bookingKnown ? 'askBooking' : 'gone' };
  }

  // The game is changed from here on: nothing below undoes that.
  if (onSaved) quietly(() => onSaved(saved));
  const told = verdict.changes.length ? othersIn(saved, me.id) : [];
  if (told.length) {
    const notice = { ...rosterNotice('game_updated', saved, storedUsername(me)), changes: verdict.changes.join(', ') };
    for (const id of told) quietly(() => io.sendNotice(id, notice));
  }
  const sync = verdict.promoted.length ? await syncBooking(io, saved, me.id) : 'none';
  return { ok: true, game: saved, changed: verdict.changed, told: told.length, promoted: verdict.promoted, sync };
}

// ---- Deleting it ----

/**
 * May this viewer delete the game, and what goes with it? `cancels`: it has
 * a tee time the club still holds, which is cancelled with it; `tells`:
 * everyone else in it, who is told; `past`: it has teed off, and is an
 * admin's to remove because nobody ever scored it.
 *   'gone'    there is no such game any more
 *   'denied'  the viewer is neither its organiser nor an admin
 *   'played'  it has teed off: it is somebody's round
 * @param {any} game
 * @param {any} viewer
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'played' }
 *   | { ok: true, past: boolean, cancels: boolean, tells: string[] }}
 */
export function deleteVerdict(game, viewer, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  const past = teedOff(game, now);
  if (past && !(viewer.role === 'admin' && gameUntouched(game))) return { ok: false, why: 'played' };
  return { ok: true, past, cancels: hasLiveBooking(game) || liveFlightKeys(game).length > 0, tells: othersIn(game, viewer.id) };
}

/**
 * @typedef {{
 *   loadGame: (gameId: string) => Promise<any | null>,
 *   cancelBooking: (gameId: string, flight?: string) => Promise<any>,
 *   markBookingCancelled: (gameId: string, flight?: string) => Promise<any>,
 *   saveBookingState: (gameId: string, partial: Record<string, any>) => Promise<any>,
 *   appendLog: (gameId: string, entry: any) => Promise<any>,
 *   markDeleted: (gameId: string) => Promise<any | null>,
 *   sendNotice: (memberId: string, notice: any) => Promise<any>,
 * }} DeleteIo
 *
 * `cancelBooking` asks the club to cancel the tee time booked for the game,
 * and rejects when the club refuses or does not answer. `markDeleted` marks
 * the game deleted on the database's own copy, with the time it does so (the
 * club may have taken a minute over the booking first), and resolves with
 * the record as saved, or with null when there was nothing to mark: no such
 * game, or one deleted already.
 *
 * What became of the club's booking:
 *   'none'    there was none the club still held
 *   'ok'      the club has cancelled it
 *   'failed'  it has not: the club refused, or did not answer
 * @typedef {'none' | 'ok' | 'failed'} BookingCancel
 */

/**
 * Ask the club to cancel the game's tee time, and write down how it went
 * where V1 does: cancelled, on the game and its booking log; not cancelled,
 * as the state the admin's list looks for, and on the log with the refusal.
 * A flight's own booking (`flight`, «f2» …: flight-booking.js) is cancelled
 * and marked the same way, on its own record; the log line names it.
 * @param {Pick<DeleteIo, 'cancelBooking' | 'markBookingCancelled' | 'saveBookingState' | 'appendLog'>} io
 * @param {string} gameId
 * @param {string | null} by
 * @param {string | null} [flight]
 * @returns {Promise<'ok' | 'failed'>}
 */
async function cancelAtClub(io, gameId, by, flight = null) {
  const which = flight ? { detail: flight } : {};
  try {
    if (flight) await io.cancelBooking(gameId, flight);
    else await io.cancelBooking(gameId);
  } catch (/** @type {any} */ err) {
    quietly(() => io.saveBookingState(gameId, { status: 'cancel_failed' }));
    quietly(() => io.appendLog(gameId, logEntry('cancel_failed', { by, ...which, error: String(err?.message || err), httpStatus: err?.status ?? null })));
    return 'failed';
  }
  // A booking set aside when its flight came off («r…») has no record of its own to mark.
  if (!flight) quietly(() => io.markBookingCancelled(gameId));
  else if (flight.startsWith('f')) quietly(() => io.markBookingCancelled(gameId, flight));
  quietly(() => io.appendLog(gameId, logEntry('cancel_ok', { by, ...which })));
  return 'ok';
}

/** The flights past the first whose own booking the club still holds, by key, and bookings set aside to cancel («r…»). */
function liveFlightKeys(game) {
  return [
    ...[...flightBookingsOf(game).entries()].filter(([, rec]) => liveBooking(rec)).map(([i]) => flightKey(i)),
    ...releasedBookingsOf(game).map(([key]) => key),
  ];
}

/**
 * Cancel every booking of the game the club still holds: the game's own and
 * each flight's. 'failed' when any one of them was not cancelled.
 * @returns {Promise<BookingCancel>}
 */
async function cancelAllAtClub(io, game, by) {
  const outcomes = [];
  if (hasLiveBooking(game)) outcomes.push(await cancelAtClub(io, game.id, by));
  for (const key of liveFlightKeys(game)) outcomes.push(await cancelAtClub(io, game.id, by, key));
  return outcomes.includes('failed') ? 'failed' : outcomes.length ? 'ok' : 'none';
}

/**
 * Delete a game, by V1's steps (handleDelete): a tee time the club holds
 * for it is cancelled, the game is marked deleted, and everyone else in it
 * is told. A booking the club could not be got to cancel does not keep the
 * game: `cancel` is 'failed' then, and the organiser has to be told so.
 *
 * `game` is the game as the screen shows it; it is read again and judged as
 * the database has it before the club is asked anything.
 *
 * A delete that could not be written ('save') after the club had cancelled
 * hands back `resume`: given to the next try, the club is not asked twice.
 *
 * @param {{ io: DeleteIo, me: any, game: any, now?: number, resume?: { cancel: 'ok' } | null,
 *   onStep?: (step: 'cancel' | 'delete') => void }} input
 *   `onStep` is told what is being waited for: the club, then the database.
 * @returns {Promise<
 *   { ok: true, game: any, cancel: BookingCancel, told: number }
 *   | { ok: false, why: 'gone' | 'denied' | 'played' }
 *   | { ok: false, why: 'save', cancel: BookingCancel, resume: { cancel: 'ok' } | null }
 * >}
 */
export async function deleteGame({ io, me, game, now = Date.now(), resume = null, onStep }) {
  const seen = deleteVerdict(game, me, now);
  if (!seen.ok) return { ok: false, why: seen.why };
  const fresh = await io.loadGame(game.id);
  const verdict = deleteVerdict(fresh, me, now);
  if (!verdict.ok) return { ok: false, why: verdict.why };

  /** @type {BookingCancel} */
  let cancel = 'none';
  if (resume?.cancel === 'ok') {
    cancel = 'ok';
  } else if (verdict.cancels) {
    if (onStep) quietly(() => onStep('cancel'));
    cancel = await cancelAllAtClub(io, fresh, me.id);
  }

  if (onStep) quietly(() => onStep('delete'));
  let saved = null;
  try {
    saved = await io.markDeleted(fresh.id);
  } catch {
    return { ok: false, why: 'save', cancel, resume: cancel === 'ok' ? { cancel } : null };
  }
  // Deleted by somebody else in that moment: theirs to tell the players of.
  if (!saved) return { ok: false, why: 'gone' };

  const notice = rosterNotice('game_deleted', saved, storedUsername(me));
  const told = othersIn(saved, me.id);
  for (const id of told) quietly(() => io.sendNotice(id, notice));
  return { ok: true, game: saved, cancel, told: told.length };
}

/**
 * Ask the club once more to cancel the tee time of a game that is deleted
 * already, after a cancel it did not make. Cancelled now, the game is marked
 * so and comes off the admin's list of bookings left behind.
 * @param {{ io: Pick<DeleteIo, 'cancelBooking' | 'markBookingCancelled' | 'saveBookingState' | 'appendLog'>, me: any, game: any }} input
 *   `game` is the deleted game's record, as deleteGame answered with it.
 * @returns {Promise<BookingCancel>}
 */
export async function retryCancel({ io, me, game }) {
  if (!game?.id || !managesGame(game, me)) return 'none';
  const flights = liveFlightKeys(game);
  if (!game.bookingId && !flights.length) return 'none';
  // The game's own booking is asked again unless it is known cancelled; each flight's still held, too.
  const outcomes = [];
  if (game.bookingId && (game.bookingCancelled !== true || !flights.length)) outcomes.push(await cancelAtClub(io, game.id, me.id));
  for (const key of flights) outcomes.push(await cancelAtClub(io, game.id, me.id, key));
  const cancel = outcomes.includes('failed') ? 'failed' : 'ok';
  // The failed state is what the admin's list goes by, before anything else the game says.
  if (cancel === 'ok') quietly(() => io.saveBookingState(game.id, { status: 'cancelled' }));
  return cancel;
}
