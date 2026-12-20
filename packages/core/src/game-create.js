// What making a game means, apart from any screen: the rules V1's create page
// applies between its form and the database (src/app.js, renderCreateGame),
// written out so the V2 app's wizard saves the record V1 saves, books the tee
// time the way V1 books it and tells the same people. Pure: the clock, the
// games, the booking calls and the database writes are passed in.
//
// V1's page still carries these rules inline — it is frozen for bug fixes
// while V2 is built — so a rule changed there is changed here too.
// scripts/test-game-create.mjs holds what V1 saved and asked of the booking
// system on 2026-12-07, and checks this file against it.

import { APP_CONFIG, MTBOGD_CONFIG } from './config.js';
import { ensureGroups, gameStartMs } from './game-time.js';
import { AUDIENCE_FOLLOWERS, userCommunityIds } from './game-list.js';
import { bookingPlayer, bookingReason, logEntry } from './booking-sync.js';
import { memberName } from './member-record.js';
import { FLIGHT_COUNT_MAX } from './game-roster.js';

// ---- What the form offers ----

/** The start times a course that keeps no tee sheet in the app can be given. */
export const CREATE_HOURS = ['06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'];
export const CREATE_MINUTES = ['00', '10', '20', '30', '40', '50'];

/**
 * What a new game opens on. The club plays its casual rounds as the
 * competition format — front 9, back 9 and the 18 as three contests — so
 * that is the scoring a stroke play game starts with.
 */
export const CREATE_DEFAULTS = { time: '08:00', holes: 'full18', format: 'stroke', scoreMode: 'comp', groupSize: 4 };

/** The course whose tee times are booked through the app (the club's own). */
export const isBookableCourse = (location) => String(location ?? '').trim() === MTBOGD_CONFIG.locationName;

/** The back nine alone («Value9») is sold for tee times from this hour on. */
export const VALUE9_FROM_HOUR = 16;

/**
 * Which rounds a tee time can be: the 18, the front nine, and from 16:00 the back nine.
 * @param {string} [time] 'HH:MM'
 * @returns {('full18' | 'front9' | 'back9')[]}
 */
export function holesChoices(time) {
  const hour = parseInt(String(time ?? '').split(':')[0], 10);
  return hour >= VALUE9_FROM_HOUR ? ['full18', 'front9', 'back9'] : ['full18', 'front9'];
}

/**
 * The round kept when the time changes: one no longer offered falls back to the 18.
 * @param {string} holes
 * @param {string} [time]
 * @returns {'full18' | 'front9' | 'back9'}
 */
export function holesAt(holes, time) {
  const offered = holesChoices(time);
  return offered.find(h => h === holes) || 'full18';
}

/** How the tee sheet counts a round: 18 holes or 9. */
export const teeSheetHoles = (holes) => (holes === 'full18' ? 18 : 9);

/**
 * 9/9 is a stroke play idea: another format scores the plain way.
 * @param {string} format
 * @param {string} [strokeMode] what stroke play was last set to
 * @returns {'normal' | 'comp'}
 */
export const scoreModeFor = (format, strokeMode) => (format === 'stroke' && strokeMode !== 'normal' ? 'comp' : 'normal');

/**
 * The largest group a game can be given: four, or — with a tee time picked —
 * the seats that tee time still has (the club's own flight size on an empty
 * one), never past the app's limit.
 * @param {{ spotsLeft?: number } | null} [slot]
 */
export function groupSizeMax(slot) {
  const cap = Number(slot?.spotsLeft) || 0;
  return Math.max(1, Math.min(APP_CONFIG.maxGroupSize, cap > 0 ? cap : CREATE_DEFAULTS.groupSize));
}

/** @param {{ spotsLeft?: number } | null} [slot] @returns {number[]} */
export const groupSizeChoices = (slot) => Array.from({ length: groupSizeMax(slot) }, (_, i) => i + 1);

/**
 * How many flights a new game can be given (the owner's word of 2026-12-21).
 * At the club's own course the tee sheet decides: a tee time is one flight,
 * its seats are the flight's, and each player pays for their own seat — so
 * one. Anywhere else the organiser says: one up to FLIGHT_COUNT_MAX.
 * @param {string} [location]
 * @returns {number[]}
 */
export const flightCountChoices = (location) => (isBookableCourse(location)
  ? [1]
  : Array.from({ length: FLIGHT_COUNT_MAX }, (_, i) => i + 1));

/**
 * The flights the form asks for, as the record keeps them: one at the club's
 * course whatever was asked, and never past the limit.
 * @param {{ flightCount?: number | string }} form
 * @param {string} location
 */
export function flightsAsked(form, location) {
  const n = Math.trunc(Number(form?.flightCount));
  return isBookableCourse(location) || !(n > 1) ? 1 : Math.min(n, FLIGHT_COUNT_MAX);
}

// ---- The tee sheet ----

/**
 * @typedef {{ slotId: string | number, time: string, status?: string, unavailableReason?: string,
 *   teeLabel?: string, startTee?: number | string, price?: number, spotsLeft?: number }} TeeSlot
 */

/** «T1», «T10»: the tee a slot goes off, as the club names it. @param {TeeSlot | null | undefined} slot */
export const slotTeeLabel = (slot) => (slot ? String(slot.teeLabel || `T${slot.startTee}`) : '');

/**
 * The free tee times of a day, as the picker shows them: morning and
 * afternoon, each time once with the tees that go off at it.
 * @param {TeeSlot[] | null | undefined} times the tee sheet's answer
 * @returns {{ am: { time: string, tees: TeeSlot[] }[], pm: { time: string, tees: TeeSlot[] }[], count: number }}
 */
export function teeSheet(times) {
  const free = (times || []).filter(s => s && s.status === 'available');
  const hourOf = (s) => parseInt(String(s.time || '0').split(':')[0], 10);
  const part = (list) => [...new Set(list.map(s => s.time))].sort()
    .map(time => ({ time, tees: list.filter(s => s.time === time) }));
  return { am: part(free.filter(s => hourOf(s) < 12)), pm: part(free.filter(s => hourOf(s) >= 12)), count: free.length };
}

/**
 * Why a day has no tee time to book, from what the club says of its taken
 * ones: the day is too near, the round (18 or 9) is not sold then, or it is
 * simply full.
 * @param {TeeSlot[] | null | undefined} times
 * @returns {'tooSoon' | 'holesRestricted' | 'none'}
 */
export function noSlotsWhy(times) {
  /** @type {Record<string, number>} */
  const reasons = {};
  (times || []).forEach((s) => {
    if (s && s.status !== 'available') reasons[s.unavailableReason || '?'] = (reasons[s.unavailableReason || '?'] || 0) + 1;
  });
  const top = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top === 'booking_too_soon') return 'tooSoon';
  if (top === 'holes_time_restricted') return 'holesRestricted';
  return 'none';
}

/**
 * The tee time picked earlier, as today's sheet has it — its price and its
 * seats are for the round the sheet was asked for. null when it is no longer
 * free (or not sold for that round).
 * @param {TeeSlot[] | null | undefined} times
 * @param {TeeSlot | null | undefined} slot
 * @returns {TeeSlot | null}
 */
export function sameSlot(times, slot) {
  if (!slot) return null;
  return (times || []).find(s => s && s.status === 'available' && String(s.slotId) === String(slot.slotId)) || null;
}

// ---- When ----

/** A tee time that has already passed cannot be given to a new game. */
export function startsInPast(when, now = Date.now()) {
  return gameStartMs(when) < now;
}

/** How near two of a member's games may be: closer than this and the second is refused. */
export const CONFLICT_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * The game of this member's that the new one would run into: one they play
 * in (a place on a waiting list does not count) within two hours of it.
 * @param {any[]} games
 * @param {string} memberId
 * @param {{ id?: string, date: string, time: string }} when
 * @returns {any | null}
 */
export function timeConflict(games, memberId, when) {
  const start = gameStartMs(when);
  for (const g of games || []) {
    if (!g || g.status === 'deleted' || g.id === when.id) continue;
    const plays = ensureGroups(g.groups)
      .some(grp => (Array.isArray(grp) ? grp : Object.values(grp || {})).some(p => p && p.id === memberId));
    if (plays && Math.abs(start - gameStartMs(g)) < CONFLICT_WINDOW_MS) return g;
  }
  return null;
}

// ---- Names, as they are stored ----

// V1 writes a name into a game and a notification already made safe for a
// page, and prints it from there as it is. A name saved by the mobile app is
// read by those same pages, so it is saved the same way.
export function escapeHtml(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The name a game and a notification carry for a member: their username. */
export const storedUsername = (member) => escapeHtml(member?.username || member?.name || '-');

/**
 * The booker as the club's booking system takes them. Named and phoned
 * exactly as the player sync sends them later, so the seat — and a payment
 * made on it — stays this player's. The club code lets the club give its own
 * member the member's rate without matching by phone.
 */
export function bookingCustomer(member) {
  return {
    firstName: memberName(member) || storedUsername(member),
    phone: member?.phone || '',
    ...(member?.mtbogdCode ? { clubCode: member.mtbogdCode } : {}),
  };
}

/** One player on the booking: their full name, and their phone when known. */
export const bookingPlayerOf = (member) => bookingPlayer(memberName(member) || '-', member?.phone);

// ---- The record ----

/** A new game's id, as V1 makes it. */
export const newGameId = (now = Date.now(), random = Math.random) => `g_${now}_${random().toString(36).slice(2, 6)}`;

/**
 * @typedef {{
 *   date: string, time: string, location: string, description?: string,
 *   groupSize: number, holes: string, format: string, scoreMode: string,
 *   course?: { rating?: number | string, slope?: number | string, par?: number | string, tee?: string | null } | null,
 *   isPrivate?: boolean, targetCommunities?: string[], audience?: string | null, invitedIds?: string[],
 *   flightCount?: number,
 * }} GameForm
 */

/**
 * The record a new game is saved as: the organiser alone in its first group.
 * Course rating, slope and par go in only when all three are there — a game
 * without them still scores, it just gives no differential.
 * @param {{ id: string, now: number, organiser: any, form: GameForm,
 *   booked?: { bookingCode?: any, bookingId?: any, bookingSlotId?: any } | null,
 *   booking?: { status: string, reason?: string, source: string } | null }} input
 */
export function newGame({ id, now, organiser, form, booked = null, booking = null }) {
  const name = storedUsername(organiser);
  const location = String(form.location ?? '').trim();
  const rating = parseFloat(String(form.course?.rating ?? ''));
  const slope = parseInt(String(form.course?.slope ?? ''), 10);
  const par = parseInt(String(form.course?.par ?? ''), 10);
  return {
    id,
    createdBy: organiser.id,
    creatorName: name,
    date: form.date,
    time: form.time,
    location,
    description: String(form.description ?? '').trim(),
    groupSize: Number(form.groupSize),
    holes: form.holes,
    scoreMode: form.scoreMode,
    format: form.format,
    ...(rating && slope && par ? { course: { name: location, rating, slope, par, tee: form.course?.tee || null } } : {}),
    groups: [[{ id: organiser.id, name, joinedAt: now }]],
    waitingList: [],
    // Flights the organiser asked for, on a course not booked through the app (game-roster.js, flightCountOf).
    ...(flightsAsked(form, location) > 1 ? { flightCount: flightsAsked(form, location) } : {}),
    createdAt: now,
    status: 'open',
    isPrivate: !!form.isPrivate,
    targetCommunities: Array.isArray(form.targetCommunities) ? form.targetCommunities : [],
    invitedIds: [...(form.invitedIds || [])],
    // Only a game for the organiser's followers carries the field.
    ...(form.audience === AUDIENCE_FOLLOWERS ? { audience: AUDIENCE_FOLLOWERS } : {}),
    ...(booked?.bookingCode ? { bookingCode: booked.bookingCode, bookingId: booked.bookingId ?? null, bookingSlotId: booked.bookingSlotId ?? null } : {}),
    ...(booking ? { booking } : {}),
  };
}

/**
 * Who is told of a new game, and how: each invited member gets an
 * invitation; unless the game is for the invited only, the organiser's
 * followers get «a new game» — all of them, or with circles on the game,
 * those in one of its circles, and then every member of those circles too.
 * @param {{ game: any, from: string, followerIds?: string[], members?: any[] }} input
 *   `members` is only read for a game with circles.
 * @returns {[string, { type: 'invite' | 'new_game', gameId: string, from: string, gameDate: string, gameTime: string, gameLocation: string }][]}
 */
export function createNotices({ game, from, followerIds = [], members = [] }) {
  const payload = { gameId: game.id, from, gameDate: game.date, gameTime: game.time, gameLocation: game.location };
  const organiser = game.createdBy;
  const circles = Array.isArray(game.targetCommunities) ? game.targetCommunities : [];
  const byId = Object.fromEntries(members.filter(Boolean).map(m => [m.id, m]));
  /** @type {Map<string, any>} */
  const out = new Map();
  for (const id of game.invitedIds || []) {
    if (id && id !== organiser) out.set(id, { type: 'invite', ...payload });
  }
  if (!game.isPrivate) {
    for (const id of followerIds) {
      if (!id || out.has(id) || id === organiser) continue;
      if (circles.length === 0 || circles.some(c => userCommunityIds(byId[id]).includes(c))) out.set(id, { type: 'new_game', ...payload });
    }
    if (circles.length > 0) {
      for (const m of members) {
        if (!m || out.has(m.id) || m.id === organiser || m.status === 'hold') continue;
        if (circles.some(c => userCommunityIds(m).includes(c))) out.set(m.id, { type: 'new_game', ...payload });
      }
    }
  }
  return [...out.entries()];
}

/**
 * A notice as it is stored under notifications/{memberId}/{id}: V1's id and
 * its own time on it.
 * @param {object} notice
 */
export function noticeRecord(notice, now = Date.now(), random = Math.random) {
  const id = `n_${now}_${random().toString(36).slice(2, 6)}`;
  return { ...notice, id, createdAt: now };
}

/**
 * Who a member can invite: everyone but themselves, a member on hold and the
 * system's own admin record — by username, as V1 lists them.
 * @param {any[]} members
 * @param {string} memberId
 */
export function invitableMembers(members, memberId) {
  const named = (m) => String(m.username || m.name || '-');
  return (members || [])
    .filter(m => m && m.id && m.status !== 'hold' && m.id !== memberId && m.id !== 'admin_uid')
    .sort((a, b) => named(a).localeCompare(named(b)));
}

// ---- Making it ----

/**
 * @typedef {{
 *   loadGames: () => Promise<any[]>,
 *   createHold: (slotId: any, players: number, holes: number) => Promise<any>,
 *   confirmBooking: (holdId: any, customer: any, players: any[]) => Promise<any>,
 *   logAttempt: (entry: any) => Promise<any>,
 *   saveGame: (game: any) => Promise<any>,
 *   appendLog: (gameId: string, entry: any) => Promise<any>,
 *   followerIds: (memberId: string) => Promise<string[]>,
 *   sendNotice: (memberId: string, notice: any) => Promise<any>,
 * }} CreateIo
 *
 * What a game that could not be saved had got to: its id and time, and the
 * booking made for it.
 * @typedef {{ id: string, now: number, log: any[],
 *   booked: { bookingCode: any, bookingId: any, bookingSlotId: any } | null,
 *   booking: { status: string, reason?: string, source: string } | null }} CreateResume
 */

/**
 * Make a game, in V1's order: the time is checked, the tee time is held and
 * confirmed in the organiser's name (one seat, their own — whoever joins is
 * added to the booking later and pays their own), the game is saved with the
 * booking on it, and the invited and the followers are told.
 *
 * A game at the bookable course with no tee time is almost always a tee time
 * that a changed date silently dropped, so it is refused ('needSlot') until
 * the organiser says they mean it (`allowNoSlot`); the game then records why
 * it has no booking.
 *
 * A booking the club refuses stops everything — no game is saved — and is
 * logged for the admin, since there is no game to log it under. `status` is
 * the club's answer; none means the request never got one (the network), and
 * at the 'confirm' step that leaves it unknown whether the booking was made.
 * So does a 5xx there: it says only that the club's system, or the function
 * that passes the request on to it, failed.
 *
 * A game that cannot be saved once its tee time is booked ('save') leaves a
 * booking at the club with no game. The answer carries what was booked
 * (`resume`): given back, the same game is saved again without booking a
 * second time. That, too, is logged for the admin.
 *
 * @param {{ io: CreateIo, me: any, form: GameForm, slot?: TeeSlot | null, slotEverPicked?: boolean,
 *   allowNoSlot?: boolean, now?: number, random?: () => number, resume?: CreateResume | null }} input
 * @returns {Promise<
 *   { ok: true, game: any, bookingCode: string | null, noticesFailed: number }
 *   | { ok: false, why: 'past' }
 *   | { ok: false, why: 'conflict', game: any }
 *   | { ok: false, why: 'needSlot', lost: boolean }
 *   | { ok: false, why: 'booking', step: 'hold' | 'confirm', message: string, code: string | null, status: number | null }
 *   | { ok: false, why: 'save', message: string, bookingCode: string | null, resume: CreateResume }
 * >}
 */
export async function createGame({ io, me, form, slot = null, slotEverPicked = false, allowNoSlot = false, now = Date.now(), random = Math.random, resume = null }) {
  let booking = resume?.booking ?? null;
  let booked = resume?.booked ?? null;
  const log = resume?.log ?? [];

  if (!resume) {
    if (startsInPast(form, now)) return { ok: false, why: 'past' };
    const conflict = timeConflict(await io.loadGames(), me.id, form);
    if (conflict) return { ok: false, why: 'conflict', game: conflict };

    // A tee time belongs to the bookable course alone.
    const picked = isBookableCourse(form.location) ? slot : null;

    if (isBookableCourse(form.location) && !picked) {
      if (!allowNoSlot) return { ok: false, why: 'needSlot', lost: !!slotEverPicked };
      booking = { status: 'none', reason: bookingReason(slotEverPicked), source: 'app' };
      log.push(logEntry('no_slot', { at: now, by: me.id, detail: booking.reason }));
    }

    if (picked) {
      /** @type {'hold' | 'confirm'} */
      let step = 'hold';
      try {
        const hold = await io.createHold(picked.slotId, 1, teeSheetHoles(form.holes));
        log.push(logEntry('hold_ok', { at: now, by: me.id, detail: hold?.holdId ?? null }));
        step = 'confirm';
        const confirmed = await io.confirmBooking(hold.holdId, bookingCustomer(me), [bookingPlayerOf(me)]);
        booked = { bookingCode: confirmed?.bookingCode || null, bookingId: confirmed?.bookingId || null, bookingSlotId: picked.slotId };
        booking = { status: 'confirmed', source: 'app' };
        log.push(logEntry('confirm_ok', { at: now, by: me.id, detail: booked.bookingCode || booked.bookingId || null }));
      } catch (/** @type {any} */ err) {
        const message = String(err?.message || err);
        io.logAttempt(logEntry(`${step}_failed`, {
          at: now, by: me.id, userId: me.id, date: form.date, slotId: picked.slotId, step, error: message, httpStatus: err?.status ?? null,
        })).catch(() => {});
        return { ok: false, why: 'booking', step, message, code: err?.code || null, status: err?.status ?? null };
      }
    }
  }

  const id = resume?.id ?? newGameId(now, random);
  const game = newGame({ id, now: resume?.now ?? now, organiser: me, form, booked, booking });
  try {
    await io.saveGame(game);
  } catch (/** @type {any} */ err) {
    const message = String(err?.message || err);
    if (booked) {
      io.logAttempt(logEntry('save_failed', {
        at: now, by: me.id, userId: me.id, gameId: id, date: form.date, slotId: booked.bookingSlotId ?? null, step: 'save',
        error: message, detail: booked.bookingCode || booked.bookingId || null,
      })).catch(() => {});
    }
    return {
      ok: false, why: 'save', message, bookingCode: booked?.bookingCode ? String(booked.bookingCode) : null,
      resume: { id, now: resume?.now ?? now, booked, booking, log },
    };
  }
  log.forEach(entry => io.appendLog(game.id, entry).catch(() => {}));

  // The game exists from here on: a notice that could not be sent does not undo it.
  let noticesFailed = 0;
  try {
    const followerIds = game.isPrivate ? [] : await io.followerIds(me.id);
    const notices = createNotices({ game, from: storedUsername(me), followerIds });
    const sent = await Promise.allSettled(notices.map(([memberId, notice]) => io.sendNotice(memberId, notice)));
    noticesFailed = sent.filter(r => r.status === 'rejected').length;
  } catch {
    noticesFailed = -1;   // the followers could not be read at all
  }
  return { ok: true, game, bookingCode: booked?.bookingCode ? String(booked.bookingCode) : null, noticesFailed };
}
