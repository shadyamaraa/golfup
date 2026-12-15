// A coach's own page, a lesson booked from it and a lesson moved to another
// time, apart from any screen: what the page of one coach shows — who they
// are, their programs, their times to come day by day and which of those a
// member can take — what booking a time offers (the time once, or the same
// hour week after week), what moving a lesson offers (the coach's open
// times, or a time to ask for), and the two changes themselves: a lesson
// booked, and a lesson moved or asked to be moved.
//
// The arithmetic is coaching.js's and coaching-programs.js's, which V1 runs
// too, and this file asks them. What it adds is what V1's page does around
// them inline (src/coaching-page.js: renderCoach, bookDialog, changeDialog;
// src/store.js: bookCoachSlot, bookCoachSlots, moveCoachBooking,
// askCoachChange; src/app.js: coachNotify) — V1 is not rewired to this
// file. The V2 app runs it, and scripts/test-lesson-booking.mjs keeps V1's
// own lines beside it.
//
// Where the rules here are not V1's:
//   1. A coach's record, times and programs are read as member-coaching.js
//      reads them (its rules 1, 3 and 4): as far as each can be, the times
//      from an hour back and the soonest two thousand, sixty programs. What
//      a coach says of themselves is cut to the six hundred letters the
//      database holds it to.
//   2. Where V1 leaves an order to the database it is set here: of two
//      programs made at one moment the earlier key comes first.
//   3. A booking is checked before it is sent, against the coach and the
//      times as they are read at the press and by the clock handed in — the
//      database's, where the caller has it. Nothing is written for a coach
//      who is not listed (switched off since, or with no member's record),
//      for a time that is no longer to come, or for one that is no longer
//      open; and nobody is booked with themselves. V1 writes what its page
//      showed when it was drawn, and is refused.
//   4. A lesson is repeated for one of V1's own choices of weeks (1, 2, 3,
//      4, 6, 8, 12); anything else is once — and so is a series that would
//      run past the last moment a calendar has.
//   5. The first week of a series is the time that was pressed, whenever it
//      begins. V1 looks the first week up by the minute too, so a time that
//      does not begin on a whole minute is told there as taken.
//   6. A note is cut between two letters, never inside one, to the three
//      hundred the database holds it to; half a letter is left out (V1 cuts
//      at three hundred wherever that falls).
//   7. `bookedAt`, and a request's `at`, are the moment by the clock handed
//      in (V1: the phone's own).
//   8. When nothing was booked, why is told as far as it is known: the time
//      was taken or withdrawn only where the database says so when it is
//      asked again; otherwise the booking was refused, or could not be
//      sent (V1 says somebody took the time, whatever the reason).
//   9. A lesson is moved only where the page offers it: one whose time
//      stands, still to come, with no request waiting (V1's page offers
//      «Цаг солих» for the same lessons; its store asks nothing).
//  10. What the member was shown is what is sent. A lesson that could be
//      moved at once when the step was drawn and can no longer be at the
//      press is not moved and not asked about: it is told as too late (V1
//      decides once, when its dialog opens, sends the move and is refused).
//      An open time is looked up at the press among those open then.
//
// Kept as V1 has them: which times a coach's page shows (all that are to
// come) and which of them can be taken (openSlots); the series (the same
// weekday and hour on the phone's own calendar, a time of the same length,
// open); each week its own write, in order, one that fails undoing none of
// the others; the three writes themselves (bookingWrites, moveWrites,
// changeRequestWrites); that a lesson moves at once only onto an open time
// and only while the member may still cancel it, and is a request
// otherwise; that a request may name any time to come but the lesson's own
// — open or not, and whoever else has a lesson then — and that an open
// time at the lesson's own moment is none to move to; and the notices a
// coach is sent, after the write and not waited for.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import {
  REPEAT_WEEKS, SLOT_MINUTES, bookingWrites, byDay, canPlayerCancel, changeRequestWrites, isCoach, lessonKey, moveWrites, openSlots, priceOf,
  slotList, upcoming, weeklySeries,
} from './coaching.js';
import { programList } from './coaching-programs.js';
import { quietly } from './game-join.js';
import {
  MOST_NOTICE, MOST_PROGRAMS, SLOTS_BACK_MS, byKey, coachNotice, coachingHub, isAddress, programRow, soundCoaches, soundPrograms, soundSlots,
  standing, wordOf,
} from './member-coaching.js';
import { isMap } from './record-kinds.js';

// ---- What a record may hold ----

/** The longest a coach's words about themselves are shown (the database holds them to the same). */
export const MOST_BIO = 600;
/** The longest a note left for a coach is sent (the database holds it to the same). */
export const MOST_NOTE = 300;

/** The page of V1 a notice about a moved lesson opens: the coach's own desk (V1: changeDialog). */
const MOVE_LINK = '#/coaching/me';

/** The last moment a calendar has. */
const LAST_MOMENT = 8.64e15;

/** A moment a calendar has, to the millisecond; null for anything else. */
const momentAt = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= LAST_MOMENT ? Math.round(v) : null);

const isHalfLetter = (letter) => letter.length === 1 && letter >= '\uD800' && letter <= '\uDFFF';

/**
 * A note a member leaves a coach, as it is sent: no space around it, and no
 * longer than MOST_NOTE as the database counts — cut between two letters,
 * with half a letter left out. What is not a word is no note.
 */
export function lessonNote(v) {
  if (typeof v !== 'string') return '';
  let out = '';
  // Letter by letter from the first that is no space: a letter written in two halves is taken whole or not at all.
  for (const letter of v.trimStart()) {
    if (isHalfLetter(letter)) continue;
    if (out.length + letter.length > MOST_NOTE) break;
    out += letter;
  }
  return out.trim();
}

/** A time as a page lists it. */
const timeOf = (s) => ({ id: s.id, start: s.start, minutes: s.minutes, price: s.price });

/** One coach's times from an hour before `now` on, soundly read, the soonest first. */
const timesOf = (slots, now) => slotList(soundSlots(slots, now - SLOTS_BACK_MS));

/** One coach's record soundly read, where it is that of a coach taking bookings; null otherwise. */
function listedCoach(coach, coachId, hasMember) {
  if (!isAddress(coachId) || hasMember !== true || !isMap(coach)) return null;
  const profiles = soundCoaches({ [coachId]: coach });
  return isCoach(profiles, coachId) ? profiles[coachId] : null;
}

// ---- A coach's page ----

/**
 * The page of one coach, from what was read.
 *
 *   coach      coaches/{coachId}
 *   hasMember  whether that member's record is there
 *   slots      coachSlots/{coachId}, read from slotsFrom(now) on or from
 *              further back
 *   programs   coachPrograms/{coachId}
 *
 * It answers with null where there is no such coach to show — one switched
 * off, or with no member's record (V1: «Ийм дасгалжуулагч олдсонгүй») —
 * and otherwise with
 *
 *   own       whether the member looking is this coach: nothing is booked
 *             from one's own page
 *   place     where they teach; '' where they have not said
 *   prices    [{ minutes, price }] for the lengths a price is set for
 *   bio       what they say of themselves; '' for nothing
 *   programs  their published programs, the newest first:
 *             [{ coachId, id, title, level, thumb, price: { kind, amount } }]
 *   days      their times still to come, day by day on the phone's own
 *             calendar: [{ day: 'YYYY-MM-DD', times: [{ id, start, minutes,
 *             price, free }] }] — `free` where a member can take the time:
 *             open, and not across a lesson somebody has booked
 */
export function coachPage({ coach, hasMember, slots, programs, coachId, memberId, now }) {
  const profile = listedCoach(coach, coachId, hasMember);
  if (!profile) return null;
  const times = timesOf(slots, now);
  const free = new Set(openSlots(times, now).map(s => s.id));
  const sound = soundPrograms(isMap(programs) ? { [coachId]: programs } : null);
  return {
    own: coachId === memberId,
    place: profile.place,
    prices: SLOT_MINUTES.map(minutes => ({ minutes, price: priceOf(profile, minutes) })).filter(p => p.price),
    bio: wordOf(coach.bio, MOST_BIO),
    programs: programList(Object.hasOwn(sound, coachId) ? sound[coachId] : null)
      .sort((a, b) => b.createdAt - a.createdAt || byKey(a.id, b.id))
      .slice(0, MOST_PROGRAMS)
      .map(p => programRow(coachId, p.id, p)),
    days: byDay(upcoming(times, now)).map(d => ({ day: d.day, times: d.slots.map(s => ({ ...timeOf(s), free: free.has(s.id) })) })),
  };
}

// ---- Booking a time ----

/**
 * What booking one of a coach's times offers, from the coach's times as
 * they are read (coachSlots/{coachId}).
 *
 * It answers with null where the time is not among those still to come —
 * withdrawn, or begun — and otherwise with
 *
 *   time    the time itself: { id, start, minutes, price }
 *   open    whether a member can take it now
 *   weeks   how many weeks the lesson is asked for: `weeks` where that is
 *           one of V1's choices (coaching.js: REPEAT_WEEKS) and every week
 *           of it is a moment a calendar has, else 1
 *   series  one entry a week, the time itself first: [{ start, time }] —
 *           the same weekday and hour on the phone's own calendar, with the
 *           coach's open time of the same length at that moment, or null
 *           where there is none to take (V1: weeklySeries)
 */
export function bookingOffer({ slots, slotId, weeks, now }) {
  const times = timesOf(slots, now);
  const first = upcoming(times, now).find(s => s.id === slotId);
  if (!first) return null;
  const open = openSlots(times, now).some(s => s.id === first.id);
  const asked = REPEAT_WEEKS.includes(weeks) ? weeks : 1;
  const weekly = weeklySeries(times, first, asked, now);
  // A week past the last moment a calendar has is none: such a series is not offered, and the lesson is once.
  const count = weekly.every(week => Number.isFinite(week.start)) ? asked : 1;
  const series = weekly.slice(0, count).map((week, i) => {
    // The first week is the time that was pressed, whenever it begins.
    if (i === 0) return { start: first.start, time: open ? timeOf(first) : null };
    return { start: week.start, time: week.slot ? timeOf(week.slot) : null };
  });
  return { time: timeOf(first), open, weeks: count, series };
}

/**
 * @typedef {object} BookingIo
 * @property {(writes: Record<string, unknown>) => Promise<unknown>} write  One write to several places, all or none; rejects when the database refuses it.
 * @property {(memberId: string, notice: object) => unknown} sendNotice  The record under that member's notifications.
 * @property {(coachId: string, slotId: string) => Promise<unknown>} readSlot  coachSlots/{coachId}/{slotId} as it is kept now, null where there is none; rejects when it cannot be read.
 */

/**
 * Why a write that took a time was not let through, as far as the database
 * says when it is asked again: 'gone' where the time is no longer there,
 * 'taken' where it is there and not open, and 'refused' where it is open
 * still or cannot be read — the write itself was turned down, or never
 * arrived.
 */
async function whyNot(io, coachId, slotId) {
  let raw;
  try {
    raw = await io.readSlot(coachId, slotId);
  } catch {
    return 'refused';
  }
  if (raw === null || raw === undefined) return 'gone';
  return isMap(raw) && raw.status === 'open' ? 'refused' : 'taken';
}

/** A coach is told, where there is something to tell them: started and not waited for (V1). */
function tell(io, coachId, make, link) {
  quietly(() => {
    const notice = make();
    if (!notice || !wordOf(notice.title, MOST_NOTICE)) return undefined;
    return io.sendNotice(coachId, link ? coachNotice(notice.title, notice.body, link) : coachNotice(notice.title, notice.body));
  });
}

/**
 * Book a lesson, by V1's steps (bookDialog, «Захиалах»; store.bookCoachSlots):
 * for each week of the series that has an open time, one write — the time
 * taken, the booking saying who, the lesson on the member's own list
 * (bookingWrites) — in order, a week that is refused undoing none of the
 * others; then the coach is told once, of what was booked. The notice is
 * started and not waited for, and one that cannot be written undoes nothing
 * (V1).
 *
 * `coach`, `hasMember` and `slots` are as coachPage takes them, read at the
 * press; `slotId` the time pressed, `weeks` how many weeks it is asked for,
 * `note` what the member wrote for the coach, `now` the moment by the clock
 * a time is told to be still to come on. `notice(booked)` answers with the
 * heading and the line the coach is sent, from the times that were booked.
 *
 * @param {{ io: BookingIo, coach: unknown, hasMember: boolean, coachId: string, memberId: string, slots: unknown, slotId: string,
 *   weeks?: number, note?: unknown, now: number,
 *   notice?: (booked: { id: string, start: number, minutes: number, price: number }[]) => ({ title: string, body: string } | null) }} input
 * @returns {Promise<{ ok: true, booked: { id: string, start: number, minutes: number, price: number }[], missed: number[] }
 *   | { ok: false, why: 'not' | 'gone' | 'taken' | 'refused' }>}
 *   `booked`: the times taken, the soonest first; `missed`: when each week
 *   that was not booked would have begun. 'not': nothing here to book — no
 *   such coach, or the member's own page; 'gone': the time is no longer to
 *   come; 'taken': it is no longer open; 'refused': the database took none
 *   of it
 */
export async function bookLessons({ io, coach, hasMember, coachId, memberId, slots, slotId, weeks, note, now, notice }) {
  if (!isAddress(memberId) || coachId === memberId || !Number.isFinite(now)) return { ok: false, why: 'not' };
  if (!listedCoach(coach, coachId, hasMember)) return { ok: false, why: 'not' };
  const offer = bookingOffer({ slots, slotId, weeks, now });
  if (!offer) return { ok: false, why: 'gone' };
  if (!offer.open) return { ok: false, why: 'taken' };

  const text = lessonNote(note);
  const booked = [];
  const missed = [];
  for (const week of offer.series) {
    if (!week.time) { missed.push(week.start); continue; }
    try {
      await io.write(bookingWrites(coachId, week.time, memberId, text, now));
      booked.push(week.time);
    } catch {
      missed.push(week.start);
    }
  }
  if (!booked.length) return { ok: false, why: await whyNot(io, coachId, offer.time.id) };
  if (notice) tell(io, coachId, () => notice(booked));
  return { ok: true, booked, missed };
}

// ---- Moving a lesson ----

/**
 * One lesson of the member's as the coaching page lists it
 * (member-coaching.js: coachingHub), from the member's own list, the
 * coach's times and the request kept for the lesson: { key, coachId,
 * slotId, start, minutes, price, gone, want, mayCancel }. Null where the
 * list has no such lesson still to come.
 *
 *   lessons  playerLessons/{memberId}
 *   slots    coachSlots/{coachId}
 *   change   coachChanges/{coachId}/{slotId}; null for none, or not read yet
 */
export function lessonToMove({ lessons, slots, change, coachId, slotId, now }) {
  if (!isAddress(coachId) || !isAddress(slotId)) return null;
  const key = lessonKey(coachId, slotId);
  const entry = isMap(lessons) && Object.hasOwn(lessons, key) ? lessons[key] : null;
  // The entry is the lesson asked after only where it names this coach and this time itself.
  if (!isMap(entry) || entry.coachId !== coachId || entry.slotId !== slotId) return null;
  const hub = coachingHub({
    coaches: null, slots: { [coachId]: slots }, lessons: { [key]: entry }, changes: { [key]: change }, programs: null, joined: null,
    memberId: '', isMember: () => false, nameOf: () => '', now,
  });
  return hub.lessons.find(l => l.key === key) ?? null;
}

/**
 * What moving a lesson offers (V1: changeDialog), from the coach's times as
 * they are read:
 *
 *   direct  whether an open time is taken at once: only while the member
 *           may still cancel the lesson themselves. Otherwise — and for any
 *           other time — the coach is asked.
 *   days    the coach's open times day by day, [{ day, times: [{ id, start,
 *           minutes, price }] }]. The lesson's own time is left out before
 *           the open ones are told: moving frees it, so a time that lies
 *           across it alone is one to take.
 */
export function moveOffer({ slots, lesson, now }) {
  const open = openSlots(timesOf(slots, now).filter(s => s.id !== lesson.slotId), now);
  return {
    direct: canPlayerCancel(lesson.start, now),
    days: byDay(open).map(d => ({ day: d.day, times: d.slots.map(timeOf) })),
  };
}

/**
 * Why a time that is not one to take cannot be taken, from the coach's
 * times as they are read: 'taken' where it is still among those to come —
 * somebody has it, or a lesson lies across it — and 'gone' where it is not:
 * withdrawn, or begun. A step that showed the time says which, where the
 * time is lost while the member looks at it. It is asked only of a time
 * that is not one to take, and does not look whether it is.
 */
export const lostTime = ({ slots, slotId, now }) => (timesOf(slots, now).some(s => s.id === slotId && s.start > now) ? 'taken' : 'gone');

/**
 * Move a lesson, or ask the coach to, by V1's steps (changeDialog; store:
 * moveCoachBooking, askCoachChange).
 *
 *   as 'move'  the lesson leaves its time, which opens again, and takes
 *              the open time `to` names — one write (moveWrites). The
 *              member's own to make only while they may still cancel the
 *              lesson.
 *   as 'ask'   a request is left for the coach (changeRequestWrites), who
 *              grants it or turns it down. It names the open time `to`
 *              names, or the moment it gives.
 *
 * Then the coach is told, as after a booking. `as` is what the member was
 * shown the press would do, and nothing else is done in its place.
 *
 * `lesson` is the lesson as the page lists it (lessonToMove), `slots` the
 * coach's times read at the press, `to` either { slotId } — one of the
 * coach's open times — or { start }, a moment to ask for; `now` the moment
 * by the clock the twelve hours are counted on. `notice(did, start)`
 * answers with the heading and the line the coach is sent.
 *
 * @param {{ io: BookingIo, lesson: any, memberId: string, slots: unknown, to: { slotId: string } | { start: number },
 *   as: 'move' | 'ask', note?: unknown, now: number,
 *   notice?: (did: 'moved' | 'asked', start: number) => ({ title: string, body: string } | null) }} input
 * @returns {Promise<{ ok: true, did: 'moved', start: number, minutes: number, price: number } | { ok: true, did: 'asked', start: number }
 *   | { ok: false, why: 'not' | 'time' | 'late' | 'gone' | 'taken' | 'refused' }>}
 *   `start`: when the lesson now begins, or the moment asked for. 'not':
 *   the page did not offer it for this lesson; 'time': the moment asked
 *   for is none, is not to come, or is the lesson's own; 'late': the
 *   lesson can no longer be moved without asking; 'gone', 'taken': the
 *   open time named is no longer there, or no longer open; 'refused': the
 *   database did not take it
 */
export async function moveLesson({ io, lesson, memberId, slots, to, as, note, now, notice }) {
  if (!standing(lesson, memberId) || lesson.coachId === memberId || !Number.isFinite(now)) return { ok: false, why: 'not' };
  if (lesson.want !== null || !(lesson.start > now) || (as !== 'move' && as !== 'ask') || !isMap(to)) return { ok: false, why: 'not' };
  const { coachId } = lesson;
  const offer = moveOffer({ slots, lesson, now });
  const text = lessonNote(note);

  // One of the coach's open times, looked up among those open now; or a moment to ask for.
  let target = null;
  let want;
  if (typeof to.slotId === 'string') {
    target = offer.days.flatMap(d => d.times).find(s => s.id === to.slotId) ?? null;
    if (!target) return { ok: false, why: lostTime({ slots, slotId: to.slotId, now }) };
    want = target.start;
  } else {
    want = momentAt(to.start);
  }
  // Still to come, and not the lesson's own moment: V1 says so of a time chosen as of one typed.
  if (want === null || !(want > now) || want === lesson.start) return { ok: false, why: 'time' };

  if (as === 'move') {
    if (!target) return { ok: false, why: 'not' };
    if (!offer.direct) return { ok: false, why: 'late' };
    try {
      await io.write(moveWrites(coachId, lesson.slotId, target, memberId, text, now));
    } catch {
      return { ok: false, why: await whyNot(io, coachId, target.id) };
    }
    if (notice) tell(io, coachId, () => notice('moved', target.start), MOVE_LINK);
    return { ok: true, did: 'moved', start: target.start, minutes: target.minutes, price: target.price };
  }

  // A request names its moment to the millisecond, as the write keeps it.
  const named = Math.round(want);
  try {
    await io.write(changeRequestWrites(coachId, lesson.slotId, memberId, named, text, now));
  } catch {
    return { ok: false, why: 'refused' };
  }
  if (notice) tell(io, coachId, () => notice('asked', named), MOVE_LINK);
  return { ok: true, did: 'asked', start: named };
}
