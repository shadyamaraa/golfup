// A coach's own desk, apart from any screen: what «Миний хуваарь» shows —
// the coach's times to come day by day, who booked which and what they
// wrote, the requests to move a lesson, the coach's programs with who asked
// to join each, and what the coach says of themselves — and the changes a
// coach makes there: opening times, taking back a time nobody has,
// cancelling a lesson, granting a request to move one or turning it down,
// saving their own words and prices, showing or hiding a program, removing
// one, and taking a member's request off one.
//
// The arithmetic and the writes are coaching.js's and coaching-programs.js's,
// which V1 runs too, and this file asks them. What it adds is what V1's page
// does around them inline (src/coaching-page.js: renderDesk;
// src/coaching-program-page.js: deskProgramsHTML, wireDeskPrograms;
// src/store.js: the coaching writes; src/app.js: coachNotify) — V1 is not
// rewired to this file. The V2 app runs it, and scripts/test-coach-desk.mjs
// keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. A record is read as far as it can be, and copied before a rule reads
//      it, as member-coaching.js reads one (its rule 1). Besides what is
//      read there: a booking and a request are taken in only where each is
//      a record kept under a key that can stand in an address; who booked
//      is told only where that can stand in an address too (a lesson that
//      names nobody is listed with no name, and cannot be cancelled from
//      here); a request counts where it names a moment and the member
//      whose lesson it is; a note, a price's name and a coach's own words
//      are cut to the lengths the database holds them to.
//   2. A time that began more than an hour ago is not read, and neither is
//      what is kept for it (member-coaching.js, its rule 4). Of the times
//      that are read none is left out: they are the coach's own, and a time
//      is opened, and a lesson moved, only where every time in its way is
//      known.
//   3. Where V1 leaves an order to the database it is set here: of two
//      times at one moment the earlier key comes first; of two programs
//      made at one moment, and of two requests made at one, the earlier key.
//   4. A change is checked before it is sent, against the desk as it is
//      read at the press and by the clock handed in — the database's, where
//      the caller has it. Nothing is written for a member who is no longer
//      a coach taking bookings; for a time that is no longer on the desk,
//      or that somebody has booked since; for a lesson that is no longer
//      the lesson the coach was shown — another member's, or with another
//      time asked for; or for a request that is no longer there. V1 sends
//      what its page showed when it was drawn.
//   5. The times a day's shape comes to are counted by the clock handed in,
//      and a time is made, a lesson moved and the coach's words saved at
//      that moment (V1: the phone's own clock).
//   6. A day is repeated for one of V1's own choices of weeks (1, 2, 3, 4,
//      6, 8, 12) and the rest between two lessons is one of V1's own
//      choices of minutes; anything else is the day once, and no rest.
//   7. A coach's words and the place they teach at are cut between two
//      letters, never inside one (V1 cuts at the length wherever that
//      falls).
//   8. A program is removed with every request that is kept for it when
//      the button is pressed, and it is the members whose requests went
//      with it who are told. V1 reads the requests again at the press too,
//      and tells those its page listed when it was drawn.
//   9. A program that already stands as the press asks — shown, or hidden —
//      is left as it is, and nothing is written.
//  10. When nothing was done, why is told as far as it is known (V1 has
//      one line for all).
//
// Kept as V1 has them: which times the desk lists (every one still to
// come) and how many lessons and requests it counts; that a time counts as
// a lesson where it says it is booked, whatever is kept beside it; which
// times a day's shape opens, which it leaves out and what it says is wrong
// with a shape (newSlotsRepeat), and that a day repeated needs a weekday;
// the writes themselves (slotWrites, cancelWrites, approveChangeWrites,
// dropChangeWrites, publishWrites, removeProgramWrites, unenrollWrites, and
// the five places a coach's own words are kept at); that a lesson with no
// booking to be found is opened again; that a request is granted only
// where no other lesson is in its way, onto the open time that is there or
// a new one (changeTarget); that taking back an open time asks nothing;
// and the notices — which, to whom, after the write and not waited for.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import {
  GAP_MINUTES, REPEAT_WEEKS, SLOT_MINUTES, approveChangeWrites, byDay, cancelWrites, changeTarget, cleanProfile, dropChangeWrites, isCoach,
  momentOf, newSlotsRepeat, priceOf, slotList, slotWrites, upcoming,
} from './coaching.js';
import { programList, publishWrites, removeProgramWrites, unenrollWrites } from './coaching-programs.js';
import { quietly } from './game-join.js';
import { MOST_BIO, lessonNote } from './lesson-booking.js';
import {
  MOST_LABEL, MOST_NOTICE, MOST_PLACE, SLOTS_BACK_MS, amountOf, byKey, coachNotice, isAddress, programRow, soundCoaches, soundPrograms,
  soundSlots, wantedStart, wordOf,
} from './member-coaching.js';
import { isMap, numberOf } from './record-kinds.js';

// ---- What a record may hold ----

/** The last moment a calendar has. */
const LAST_MOMENT = 8.64e15;

/** Whether anything is kept at a place: the database hands over null for nothing. */
const isThere = (v) => v !== null && v !== undefined;

const isHalfLetter = (letter) => letter.length === 1 && letter >= '\uD800' && letter <= '\uDFFF';

/**
 * Words as a coach writes them of themselves, as they are saved: no space
 * around them, and no longer than `most` as the database counts — cut
 * between two letters, with half a letter left out. What is not a word is
 * none.
 */
export function ownWords(v, most) {
  if (typeof v !== 'string') return '';
  let out = '';
  // Letter by letter from the first that is no space: a letter written in two halves is taken whole or not at all.
  for (const letter of v.trimStart()) {
    if (isHalfLetter(letter)) continue;
    if (out.length + letter.length > most) break;
    out += letter;
  }
  return out.trim();
}

/**
 * The coach's own record soundly read, where the member is a coach taking
 * bookings; null otherwise. `bio` and `place` are their words as they are
 * kept, each cut to its length; `price30` and `price60` what a lesson of
 * each length costs, 0 where none is set.
 */
function ownProfile(coach, coachId) {
  if (!isAddress(coachId) || !isMap(coach)) return null;
  const profiles = soundCoaches({ [coachId]: coach });
  if (!isCoach(profiles, coachId)) return null;
  const read = profiles[coachId];
  return { bio: wordOf(coach.bio, MOST_BIO), place: read.place, price30: priceOf(read, 30), price60: priceOf(read, 60) };
}

/**
 * Every time of the coach's from an hour before `now` on, soundly read, the
 * soonest first and of two at one moment the earlier key: of one's own
 * times none is one too many.
 */
const timesOf = (slots, now) => slotList(soundSlots(slots, now - SLOTS_BACK_MS, isMap(slots) ? new Set(Object.keys(slots)) : null));

/**
 * coachBookings/{coachId} as far as it can be read: for each key that can
 * stand in an address and holds a record, who booked — null where what is
 * written cannot stand in an address — and the note they left.
 */
export function soundBookings(raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const id of Object.keys(raw)) {
    const b = raw[id];
    if (!isAddress(id) || !isMap(b)) continue;
    out[id] = { playerId: isAddress(b.playerId) ? b.playerId : null, note: lessonNote(b.note) };
  }
  return out;
}

/**
 * coachChanges/{coachId} as far as it can be read: for each key that can
 * stand in an address, a request that names the member who asks and the
 * moment asked for, with the note left with it.
 */
export function soundRequests(raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const id of Object.keys(raw)) {
    const c = raw[id];
    if (!isAddress(id) || !isMap(c) || !isAddress(c.playerId)) continue;
    const start = wantedStart(c);
    if (start !== null) out[id] = { playerId: c.playerId, wantStart: start, note: lessonNote(c.note) };
  }
  return out;
}

/**
 * coachEnrollments/{coachId} as far as it can be read: for each program
 * kept under a key that can stand in an address, the members who asked to
 * join it — [{ playerId, label, price, note, at }], the last to ask first
 * and of two who asked at one moment the earlier key. `label` and `price`
 * are the price each asked for as the request carries it, `at` when they
 * asked, 0 where the request does not say.
 */
export function soundAsked(raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const programId of Object.keys(raw)) {
    const map = raw[programId];
    if (!isAddress(programId) || !isMap(map)) continue;
    const list = [];
    for (const playerId of Object.keys(map)) {
      const e = map[playerId];
      if (!isAddress(playerId) || !isMap(e)) continue;
      const at = numberOf(e.at);
      list.push({
        playerId, label: wordOf(e.label, MOST_LABEL), price: amountOf(e.price), note: lessonNote(e.note), at: at > 0 && at <= LAST_MOMENT ? at : 0,
      });
    }
    list.sort((a, b) => b.at - a.at || byKey(a.playerId, b.playerId));
    if (list.length) out[programId] = list;
  }
  return out;
}

// ---- The desk ----

/**
 * The desk, from what was read.
 *
 *   coach        coaches/{coachId}: the member's own record among the coaches
 *   slots        coachSlots/{coachId}, read from slotsFrom(now) on or from
 *                further back
 *   bookings     coachBookings/{coachId}, read from the same key on
 *   changes      coachChanges/{coachId}, read from the same key on
 *   programs     coachPrograms/{coachId}
 *   enrollments  coachEnrollments/{coachId}
 *
 * It answers with null where the member is not a coach taking bookings
 * (V1: «Та дасгалжуулагчаар бүртгэгдээгүй байна») and otherwise with
 *
 *   profile   { bio, place, price30, price60 }: what the coach says of
 *             themselves, where they teach and what a lesson of each length
 *             costs — 0 where no price is set
 *   booked    how many lessons are to come
 *   waiting   how many of them have a request to move them waiting
 *   days      the coach's times still to come, day by day on the phone's
 *             own calendar: [{ day: 'YYYY-MM-DD', times: [{ id, start,
 *             minutes, price, status, found, playerId, note, want }] }] —
 *             `status` 'open', 'booked' or null (a time that is there and
 *             says neither); and of a booked one, `found` whether its
 *             booking is there, `playerId` who booked (null where that
 *             cannot be told), `note` what they wrote, and `want` the
 *             request to move it, { start, note }, or null
 *   programs  the coach's programs, hidden ones too, the published first
 *             and of those the newest: [{ coachId, id, title, level, thumb,
 *             price: { kind, amount }, active, asked }] — `asked` the
 *             members who asked to join, as soundAsked lists them
 *   people    whose name the desk says: the members who booked a lesson
 *             still to come and those who asked to join a program, by key,
 *             each once
 */
export function coachDesk({ coach, coachId, slots, bookings, changes, programs, enrollments, now }) {
  const profile = ownProfile(coach, coachId);
  if (!profile) return null;
  const kept = soundBookings(bookings);
  const asks = soundRequests(changes);
  const people = new Set();

  const rows = upcoming(timesOf(slots, now), now).map((s) => {
    const row = { id: s.id, start: s.start, minutes: s.minutes, price: s.price, status: s.status, found: false, playerId: null, note: '', want: null };
    if (s.status !== 'booked') return row;
    const b = Object.hasOwn(kept, s.id) ? kept[s.id] : null;
    if (!b) return row;
    row.found = true;
    row.playerId = b.playerId;
    row.note = b.note;
    if (b.playerId) people.add(b.playerId);
    // A request is this lesson's only where the member who asks is the member who booked (V1).
    const c = Object.hasOwn(asks, s.id) ? asks[s.id] : null;
    if (c && b.playerId && c.playerId === b.playerId) row.want = { start: c.wantStart, note: c.note };
    return row;
  });

  const sound = soundPrograms(isMap(programs) ? { [coachId]: programs } : null);
  const asked = soundAsked(enrollments);
  const programRows = programList(Object.hasOwn(sound, coachId) ? sound[coachId] : null, { all: true })
    .sort((a, b) => (b.active - a.active) || b.createdAt - a.createdAt || byKey(a.id, b.id))
    .map((p) => {
      const who = Object.hasOwn(asked, p.id) ? asked[p.id] : [];
      for (const e of who) people.add(e.playerId);
      return { ...programRow(coachId, p.id, p), active: p.active, asked: who };
    });

  return {
    profile,
    booked: rows.filter(r => r.status === 'booked').length,
    waiting: rows.filter(r => r.want !== null).length,
    days: byDay(rows).map(d => ({ day: d.day, times: d.slots })),
    programs: programRows,
    people: [...people].sort(byKey),
  };
}

/** One of the desk's times by its key, with the time itself as the arithmetic takes it; nulls where there is none. */
function timeOnDesk(input, slotId) {
  const desk = coachDesk(input);
  if (!desk) return { desk: null, row: null, times: [], from: null };
  const row = isAddress(slotId) ? desk.days.flatMap(d => d.times).find(r => r.id === slotId) ?? null : null;
  const times = timesOf(input.slots, input.now);
  return { desk, row, times, from: row ? times.find(s => s.id === row.id) ?? null : null };
}

// ---- The changes ----

/**
 * @typedef {object} DeskIo
 * @property {(writes: Record<string, unknown>) => Promise<unknown>} write  One write to several places, all or none; rejects when the database refuses it.
 * @property {(memberId: string, notice: object) => unknown} sendNotice  The record under that member's notifications.
 */

/**
 * A member is told, where there is something to tell them: started and not
 * waited for, and a notice that cannot be written undoes nothing (V1).
 * Nobody is sent a notice about what they did themselves, and none goes out
 * with no heading.
 */
function tell(io, memberId, coachId, notice) {
  if (!isAddress(memberId) || memberId === coachId) return;
  quietly(() => (notice && wordOf(notice.title, MOST_NOTICE) ? io.sendNotice(memberId, coachNotice(notice.title, notice.body)) : undefined));
}

// ---- Opening times ----

/**
 * The day a coach's form starts from until they have opened one of their
 * own (V1: FORM_DEFAULT): from ten to four, an hour a lesson, ten minutes
 * between two, and no lunch.
 */
export const DAY_SHAPE = Object.freeze({ from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '' });

/** Whether a word is an hour of the day as a form holds one: «9:30», «16:00». */
const isClock = (v) => typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v) && Number.isFinite(momentOf('2000-01-01', v));

/**
 * The shape of a day as a phone kept it after the last opening, read
 * soundly (V1: lastForm): each part as it was kept where it is one the form
 * can hold, and the day the form starts from otherwise.
 */
export function soundShape(kept) {
  const k = isMap(kept) ? kept : {};
  const clock = (v, fallback) => (isClock(v) ? v : fallback);
  return {
    from: clock(k.from, DAY_SHAPE.from),
    to: clock(k.to, DAY_SHAPE.to),
    minutes: SLOT_MINUTES.includes(k.minutes) ? k.minutes : DAY_SHAPE.minutes,
    gap: GAP_MINUTES.includes(k.gap) ? k.gap : DAY_SHAPE.gap,
    lunchFrom: clock(k.lunchFrom, ''),
    lunchTo: clock(k.lunchTo, ''),
  };
}

/**
 * What opening times comes to, from the coach's record and times as they
 * are read and the shape the coach gave:
 *
 *   shape  { date, from, to, minutes, gap, lunchFrom, lunchTo, weeks, days }
 *          — the day ('YYYY-MM-DD') and its hours ('HH:MM') on the phone's
 *          own calendar and clock, how long a lesson is, the rest between
 *          two, lunch (both hours or neither); `weeks` for how many weeks
 *          the day is repeated, 0 for this day alone, and `days` on which
 *          weekdays (0 Sunday … 6 Saturday), read only where it is repeated
 *
 * It answers with { ok: true, slots, past, overlap } — the times that would
 * be opened, each at the coach's price for its length, and how many the
 * shape names that are left out because they have begun or lie across a
 * time the coach already has — or with { ok: false, why }:
 *
 *   'not'      the member is not a coach taking bookings
 *   'day'      the day is repeated and no weekday is chosen
 *   'minutes'  a lesson is neither thirty minutes nor sixty
 *   'time'     the day or one of its hours is none
 *   'range'    the day is shorter than one lesson
 *   'many'     more times than are opened in one go
 *   'lunch'    lunch is half given, or ends before it begins
 *   'none'     every time the shape names is left out (`past`, `overlap`
 *              say how many of each)
 */
export function openingOffer({ coach, coachId, slots, shape, now }) {
  const profile = ownProfile(coach, coachId);
  if (!profile || !isMap(shape) || !Number.isFinite(now)) return { ok: false, why: 'not' };
  const weeks = REPEAT_WEEKS.includes(shape.weeks) ? shape.weeks : 0;
  const days = weeks && Array.isArray(shape.days) ? [...new Set(shape.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
  if (weeks && !days.length) return { ok: false, why: 'day' };
  const word = (v) => (typeof v === 'string' ? v : '');
  const out = newSlotsRepeat({
    date: word(shape.date), from: word(shape.from), to: word(shape.to), minutes: shape.minutes,
    gap: GAP_MINUTES.includes(shape.gap) ? shape.gap : 0, lunchFrom: word(shape.lunchFrom), lunchTo: word(shape.lunchTo),
    price: priceOf(profile, shape.minutes), existing: timesOf(slots, now), now, days, weeks: weeks || 1,
  });
  if (out.error) return { ok: false, why: out.error };
  if (!out.slots.length) return { ok: false, why: 'none', past: out.past, overlap: out.overlap };
  return { ok: true, slots: out.slots, past: out.past, overlap: out.overlap };
}

/**
 * Open times, by V1's steps (renderDesk, «Нээх»; store.addCoachSlots): the
 * times the shape comes to, in one write.
 *
 * `coach` and `slots` are the coach's record and times as the desk reads
 * them at the press, `shape` as openingOffer takes it, `now` the moment by
 * the clock a time is told to have begun on.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, slots: unknown, shape: unknown, now: number }} input
 * @returns {Promise<{ ok: true, opened: { id: string, start: number, minutes: number, price: number }[], past: number, overlap: number }
 *   | { ok: false, why: 'not' | 'day' | 'minutes' | 'time' | 'range' | 'many' | 'lunch' | 'none' | 'refused', past?: number, overlap?: number }>}
 *   `opened`: the times opened, the soonest first; `past`, `overlap`: how
 *   many were left out. The reasons are openingOffer's, and 'refused': the
 *   database did not take it
 */
export async function openTimes({ io, coach, coachId, slots, shape, now }) {
  const offer = openingOffer({ coach, coachId, slots, shape, now });
  if (!offer.ok) return offer;
  try {
    await io.write(slotWrites(coachId, offer.slots));
  } catch {
    return { ok: false, why: 'refused' };
  }
  return {
    ok: true,
    opened: offer.slots.map(s => ({ id: s.id, start: s.start, minutes: s.minutes, price: s.price })),
    past: offer.past,
    overlap: offer.overlap,
  };
}

// ---- A time, a lesson, a request ----

/**
 * Take back a time nobody has booked (V1: the «✕» of an open time;
 * store.removeCoachSlot). Nothing is asked first, as in V1, and nobody is
 * told.
 *
 * What is read is as coachDesk takes it, at the press; `slotId` is the time.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, slots: unknown, bookings: unknown, slotId: string, now: number }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'gone' | 'taken' | 'refused' }>}
 *   'not': the member is not a coach taking bookings; 'gone': the time is
 *   no longer on the desk — taken back already, or begun; 'taken':
 *   somebody has booked it; 'refused': the database did not take it
 */
export async function removeTime({ io, coach, coachId, slots, bookings, slotId, now }) {
  const { desk, row } = timeOnDesk({ coach, coachId, slots, bookings, changes: null, programs: null, enrollments: null, now }, slotId);
  if (!desk) return { ok: false, why: 'not' };
  if (!row) return { ok: false, why: 'gone' };
  // A booking kept for it is somebody's lesson, whatever the time itself says: the database keeps the time while it stands.
  const booking = isMap(bookings) && Object.hasOwn(bookings, slotId) ? bookings[slotId] : null;
  if (row.status === 'booked' || isThere(booking)) return { ok: false, why: 'taken' };
  try {
    await io.write({ [`coachSlots/${coachId}/${slotId}`]: null });
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true };
}

/**
 * Cancel a lesson as its coach, by V1's steps (renderDesk, «Цуцлах»;
 * store.cancelCoachBooking, reopenCoachSlot): the booking, the lesson on
 * the member's own list and any request to move it are removed and the
 * time opens again, in one write; then the member is told. A lesson with no
 * booking to be found is only opened again, and nobody is told.
 *
 * What is read is as coachDesk takes it, at the press. `shown` is the
 * lesson as the coach was shown it: { playerId } — who booked, null where
 * the row named nobody. `notice` is the heading and the line the member is
 * sent.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, slots: unknown, bookings: unknown, changes: unknown, slotId: string,
 *   shown: { playerId: string | null }, now: number, notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true, told: boolean } | { ok: false, why: 'not' | 'gone' | 'changed' | 'refused' }>}
 *   `told`: whether there was a member to tell. 'not': the member is not a
 *   coach taking bookings, or the lesson names nobody who can be reached
 *   from here; 'gone': it is no longer a lesson to come — cancelled
 *   already, or begun; 'changed': it is another member's lesson than the
 *   coach was shown; 'refused': the database did not take it
 */
export async function cancelByCoach({ io, coach, coachId, slots, bookings, changes, slotId, shown, now, notice }) {
  const { desk, row } = timeOnDesk({ coach, coachId, slots, bookings, changes, programs: null, enrollments: null, now }, slotId);
  if (!desk || !isMap(shown)) return { ok: false, why: 'not' };
  if (!row || row.status !== 'booked') return { ok: false, why: 'gone' };
  if ((shown.playerId ?? null) !== row.playerId) return { ok: false, why: 'changed' };
  // A booking that is there and names nobody who can stand in an address: nothing of that member's can be reached.
  if (row.found && !row.playerId) return { ok: false, why: 'not' };
  try {
    await io.write(row.found ? cancelWrites(coachId, slotId, row.playerId) : { [`coachSlots/${coachId}/${slotId}/status`]: 'open' });
  } catch {
    return { ok: false, why: 'refused' };
  }
  if (row.found) tell(io, row.playerId, coachId, notice);
  return { ok: true, told: row.found && row.playerId !== coachId };
}

/** The lesson a request is answered for, where it still is the one the coach was shown; why not otherwise. */
function requestOnDesk(input, slotId, shown) {
  const { desk, row, times, from } = timeOnDesk(input, slotId);
  if (!desk || !isMap(shown)) return { why: 'not' };
  if (!row || !from || row.status !== 'booked' || !row.want) return { why: 'gone' };
  if (shown.playerId !== row.playerId || shown.want !== row.want.start) return { why: 'changed' };
  return { why: null, row, times, from };
}

/**
 * Grant a request to move a lesson, by V1's steps (renderDesk,
 * «Зөвшөөрөх»; store.approveCoachChange): the lesson leaves its time and
 * takes the one asked for — the open time that is there, or a new one —
 * with the request gone and the open times it would run into withdrawn, in
 * one write; then the member is told.
 *
 * What is read is as coachDesk takes it, at the press. `shown` is the
 * request as the coach was shown it: { playerId, want } — who asks, and the
 * moment asked for. `notice` is the heading and the line the member is sent.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, slots: unknown, bookings: unknown, changes: unknown, slotId: string,
 *   shown: { playerId: string, want: number }, now: number, notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true, start: number, minutes: number } | { ok: false, why: 'not' | 'gone' | 'changed' | 'past' | 'same' | 'busy' | 'refused' }>}
 *   `start`, `minutes`: when the lesson now begins and how long it is.
 *   'not': the member is not a coach taking bookings; 'gone': the request
 *   is no longer there — taken back, or its lesson cancelled or begun;
 *   'changed': it is no longer the request the coach was shown; 'past':
 *   the moment asked for is no longer to come; 'same': it is the lesson's
 *   own; 'busy': another lesson is there, or lies across it; 'refused': the
 *   database did not take it
 */
export async function grantRequest({ io, coach, coachId, slots, bookings, changes, slotId, shown, now, notice }) {
  const on = requestOnDesk({ coach, coachId, slots, bookings, changes, programs: null, enrollments: null, now }, slotId, shown);
  if (on.why) return { ok: false, why: on.why };
  const { row, times, from } = on;
  const target = changeTarget(times, from, row.want.start, now);
  if (target.error) return { ok: false, why: target.error };
  const request = { playerId: row.playerId, wantStart: row.want.start };
  try {
    await io.write(approveChangeWrites(coachId, from, request, { slot: target.slot, note: row.note, now: Math.round(now), slots: times }));
  } catch {
    return { ok: false, why: 'refused' };
  }
  tell(io, row.playerId, coachId, notice);
  return { ok: true, start: target.slot ? target.slot.start : Math.round(row.want.start), minutes: target.slot ? target.slot.minutes : from.minutes };
}

/**
 * Turn a request to move a lesson down (V1: «Татгалзах»;
 * store.dropCoachChange): the request is removed and the lesson stays where
 * it is; then the member is told.
 *
 * What is read, `shown` and `notice` are as grantRequest takes them.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, slots: unknown, bookings: unknown, changes: unknown, slotId: string,
 *   shown: { playerId: string, want: number }, now: number, notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'gone' | 'changed' | 'refused' }>}
 */
export async function declineRequest({ io, coach, coachId, slots, bookings, changes, slotId, shown, now, notice }) {
  const on = requestOnDesk({ coach, coachId, slots, bookings, changes, programs: null, enrollments: null, now }, slotId, shown);
  if (on.why) return { ok: false, why: on.why };
  try {
    await io.write(dropChangeWrites(coachId, slotId));
  } catch {
    return { ok: false, why: 'refused' };
  }
  tell(io, on.row.playerId, coachId, notice);
  return { ok: true };
}

// ---- The coach's own words ----

/**
 * Save what a coach says of themselves, where they teach and what a lesson
 * costs (V1: renderDesk, «Хадгалах»; store.saveCoachProfile): the five
 * places a coach may write of their own record, in one write. The prices
 * are for the times opened from then on: a time keeps the price it was
 * opened at.
 *
 * `coach` is the coach's record as the form reads it at the press, `input`
 * what was typed: { bio, place, price30, price60 }.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, input: unknown, now: number }} input
 * @returns {Promise<{ ok: true, profile: { bio: string, place: string, price30: number, price60: number } } | { ok: false, why: 'not' | 'refused' }>}
 *   `profile`: what was saved. 'not': the member is not a coach taking
 *   bookings; 'refused': the database did not take it
 */
export async function saveProfile({ io, coach, coachId, input, now }) {
  if (!ownProfile(coach, coachId) || !isMap(input) || !Number.isFinite(now)) return { ok: false, why: 'not' };
  const profile = cleanProfile({
    bio: ownWords(input.bio, MOST_BIO), place: ownWords(input.place, MOST_PLACE), price30: input.price30, price60: input.price60,
  });
  try {
    await io.write({
      [`coaches/${coachId}/bio`]: profile.bio,
      [`coaches/${coachId}/place`]: profile.place,
      [`coaches/${coachId}/price30`]: profile.price30,
      [`coaches/${coachId}/price60`]: profile.price60,
      [`coaches/${coachId}/updatedAt`]: Math.round(now),
    });
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true, profile };
}

// ---- The coach's programs ----

/** One of the desk's programs by its key; nulls where there is none. */
function programOnDesk(input, programId) {
  const desk = coachDesk({ ...input, slots: null, bookings: null, changes: null });
  if (!desk) return { desk: null, program: null };
  return { desk, program: isAddress(programId) ? desk.programs.find(p => p.id === programId) ?? null : null };
}

/**
 * Show a program to the members, or hide it (V1: «Нийтлэх», «Нуух»;
 * store.publishCoachProgram): the program stays as it is, with the members
 * who asked to join it. Nobody is told.
 *
 * `coach` and `programs` are the coach's record and programs as the desk
 * reads them at the press; `show` what the press asks for.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, programs: unknown, programId: string, show: boolean, now: number }} input
 * @returns {Promise<{ ok: true, active: boolean } | { ok: false, why: 'not' | 'gone' | 'refused' }>}
 *   'not': the member is not a coach taking bookings; 'gone': the desk has
 *   no such program; 'refused': the database did not take it
 */
export async function showProgram({ io, coach, coachId, programs, programId, show, now }) {
  const { desk, program } = programOnDesk({ coach, coachId, programs, enrollments: null, now }, programId);
  if (!desk || !Number.isFinite(now)) return { ok: false, why: 'not' };
  if (!program) return { ok: false, why: 'gone' };
  const active = show === true;
  // It stands as the press asks already: nothing to write.
  if (program.active === active) return { ok: true, active };
  try {
    await io.write(publishWrites(coachId, programId, active, Math.round(now)));
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true, active };
}

/**
 * Remove a program whole, by V1's steps (wireDeskPrograms, «Устгах»;
 * store.removeCoachProgram): the program, its poster and every request to
 * join it, each with the program on that member's own list, in one write;
 * then every member whose request went with it is told.
 *
 * `coach`, `programs` and `enrollments` are as the desk reads them at the
 * press; `notice` is the heading and the line each member is sent.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, programs: unknown, enrollments: unknown, programId: string, now: number,
 *   notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true, told: number } | { ok: false, why: 'not' | 'gone' | 'refused' }>}
 *   `told`: how many members' requests went with it. 'not': the member is
 *   not a coach taking bookings, or something is kept among the program's
 *   requests that cannot be removed from here; 'gone': the desk has no
 *   such program; 'refused': the database did not take it
 */
export async function removeProgram({ io, coach, coachId, programs, enrollments, programId, now, notice }) {
  const { desk, program } = programOnDesk({ coach, coachId, programs, enrollments, now }, programId);
  if (!desk) return { ok: false, why: 'not' };
  if (!program) return { ok: false, why: 'gone' };
  // Every request that is kept, read or not: the database lets a program go only with all of them.
  const kept = isMap(enrollments) && Object.hasOwn(enrollments, programId) ? enrollments[programId] : null;
  if (isThere(kept) && !isMap(kept)) return { ok: false, why: 'not' };
  const players = isMap(kept) ? Object.keys(kept).filter(id => isThere(kept[id])) : [];
  if (!players.every(isAddress)) return { ok: false, why: 'not' };
  try {
    await io.write(removeProgramWrites(coachId, programId, players));
  } catch {
    return { ok: false, why: 'refused' };
  }
  for (const playerId of players) tell(io, playerId, coachId, notice);
  return { ok: true, told: players.filter(id => id !== coachId).length };
}

/**
 * Take a member's request to join off a program (V1: wireDeskPrograms, the
 * «✕» of a request; store.leaveProgram): the request, and the program on
 * that member's own list, in one write; then the member is told.
 *
 * `coach`, `programs` and `enrollments` are as the desk reads them at the
 * press; `playerId` is the member whose request it is, `notice` the heading
 * and the line they are sent.
 *
 * @param {{ io: DeskIo, coach: unknown, coachId: string, programs: unknown, enrollments: unknown, programId: string, playerId: string,
 *   now: number, notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'gone' | 'refused' }>}
 *   'not': the member is not a coach taking bookings; 'gone': the desk has
 *   no such request — taken back already, or its program removed;
 *   'refused': the database did not take it
 */
export async function dropRequest({ io, coach, coachId, programs, enrollments, programId, playerId, now, notice }) {
  const { desk, program } = programOnDesk({ coach, coachId, programs, enrollments, now }, programId);
  if (!desk) return { ok: false, why: 'not' };
  if (!program || !isAddress(playerId) || !program.asked.some(e => e.playerId === playerId)) return { ok: false, why: 'gone' };
  try {
    await io.write(unenrollWrites(coachId, programId, playerId));
  } catch {
    return { ok: false, why: 'refused' };
  }
  tell(io, playerId, coachId, notice);
  return { ok: true };
}
