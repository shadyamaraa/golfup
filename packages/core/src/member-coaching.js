// Coaching as a member meets it on its first page, apart from any screen:
// the lessons they have booked that are still to come and what can be done
// with each, the programs they asked to join, the programs on offer, and
// the coaches with the next time each has open — and the three changes a
// member makes there: cancelling a lesson, taking back a request to move
// one, and taking a lesson whose time the coach withdrew off the list.
//
// The arithmetic is coaching.js's and coaching-programs.js's, which V1 runs
// too, and this file asks them. What it adds is what V1's page does around
// them inline (src/coaching-page.js: renderHome; src/coaching-program-page.js:
// programCardHTML; src/app.js: coachNotify; src/store.js: the coaching
// writes) — V1 is not rewired to this file. The V2 app runs it, and
// scripts/test-member-coaching.mjs keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. A record is read as far as it can be, and copied before a rule reads
//      it. A coach, a time, a lesson and a program are taken in only where
//      each is a record kept under a key that can stand in an address; a
//      moment and an amount only where each is one (V1 reads the figures of
//      whatever is written: an amount below nought reads there as above
//      it); a length that is neither thirty minutes nor sixty reads as
//      sixty; a place, a title and a price's name are cut to their lengths;
//      a level that is none of the four is «all» (V1's row says «Бүх
//      түвшин» for it, and nothing for «all»); and a picture longer than a
//      thumbnail may be is none.
//   2. A lesson that names a coach or a time that cannot stand in an address
//      is a lesson whose time cannot be found: it is shown as withdrawn, and
//      all that can be done with it is to take it off the list.
//   3. So many are listed and no more: sixty coaches (the first by key), a
//      hundred lessons (the soonest) and sixty programs in each of the two
//      lists (the newest); and of one coach's times the soonest two
//      thousand are read, with any beyond them that a lesson of the
//      member's names. V1 lists all there are.
//   4. A time that began more than an hour ago is not read: no lesson is
//      longer than an hour, so it can no longer lie across one still to
//      come (V1 reads every time there has ever been).
//   5. Where V1 leaves an order to the database it is set here: of two
//      lessons at one moment the earlier key comes first; of two programs
//      made — or asked for — at one moment, the earlier key; and of two
//      coaches with the same next time, or none, the one whose name comes
//      first, the name being the one the caller shows (V1: the username),
//      then the earlier key.
//   6. A program the member's list names twice is listed once.
//   7. A change is checked before it is sent. Nothing is written for a
//      lesson the page did not offer the change for, and a lesson is not
//      cancelled once it is too late by the clock handed in — the
//      database's, where the caller has it (V1 goes by what its page showed
//      when it was drawn, sends the cancel, and is refused).
//
// Kept as V1 has them: which lessons are still to come and when one is left
// behind by a withdrawn time (myLessons), until when a player may cancel
// (canPlayerCancel), which times are open (openSlots), who is listed as a
// coach (switched on, and with a member's record), which programs are on
// offer (allPrograms) and which the member asked to join (hidden since or
// not), what a program's price line says (from the lowest price, where it
// has more than one), the three writes, and the notice a coach is sent —
// only after a cancel, in V1's record.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import {
  SLOT_MINUTES, canPlayerCancel, cancelWrites, dropChangeWrites, isCoach, myLessons, openSlots, priceOf, slotId, slotList,
} from './coaching.js';
import { LEVELS, MAX_OPTIONS, THUMB_MAX_CHARS, allPrograms, fromPrice, optionList } from './coaching-programs.js';
import { quietly } from './game-join.js';
import { isMap, numberOf } from './record-kinds.js';

// ---- What a record may hold ----

/**
 * Whether a word can stand in an address of the database: a key of letters,
 * figures, «_» and «-», as every member, time and program is kept under.
 * Nothing else is put into the address of a read or a write — a slash would
 * name a place inside another record — and a name every object answers to
 * is no key either.
 */
export const isAddress = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) && !(v in Object.prototype);

/** The last moment a calendar has. */
const LAST_MOMENT = 8.64e15;
/** An amount is read no higher than this; the rules it is handed to hold it lower still. */
const MOST_AMOUNT = 1e12;

/** A moment a calendar has, as a number or written out in figures; null for anything else. */
const momentOf = (v) => {
  const n = numberOf(v);
  return n > 0 && n <= LAST_MOMENT ? n : null;
};

/** An amount above nought, whole; 0 for anything else. */
export const amountOf = (v) => {
  const n = Math.round(numberOf(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, MOST_AMOUNT) : 0;
};

/** A lesson is thirty minutes or sixty: what says neither is sixty, as V1 reads what says nothing. */
const minutesOf = (v) => (SLOT_MINUTES.includes(numberOf(v)) ? numberOf(v) : 60);

/**
 * Words as they are shown: no space around them, and no longer than `most`
 * letters. What is not a word is none.
 */
export const wordOf = (v, most) => {
  if (typeof v !== 'string') return '';
  // Twice the letters is room enough for any that are written in two halves,
  // counted from the first that is no space: so a letter is never cut in two,
  // whatever stands in front.
  return Array.from(v.trimStart().slice(0, most * 2)).slice(0, most).join('').trim();
};

/** The order of two keys, as the database keeps them. */
export const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// ---- The coaches ----

/** More coaches than this are not listed: the first of them by key. */
export const MOST_COACHES = 60;
/** The longest a coach's place is shown (the database holds it to the same). */
export const MOST_PLACE = 120;

/**
 * coaches/* as far as it can be read: for each key that can stand in an
 * address and holds a record, whether the coach is switched on, where they
 * teach and what a lesson of each length costs — 0 where no price is set.
 */
export function soundCoaches(raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const id of Object.keys(raw)) {
    const c = raw[id];
    if (!isAddress(id) || !isMap(c)) continue;
    out[id] = { active: c.active === true, place: wordOf(c.place, MOST_PLACE), price30: amountOf(c.price30), price60: amountOf(c.price60) };
  }
  return out;
}

/** The coaches taking bookings (soundCoaches), by key — MOST_COACHES of them at most. */
const activeCoaches = (profiles) => Object.keys(profiles).filter(id => isCoach(profiles, id)).sort(byKey).slice(0, MOST_COACHES);

// ---- A coach's times ----

/**
 * More times of one coach than this are not read: the soonest of them. A
 * coach who opens every half hour of every day for twelve weeks has some
 * thirteen hundred.
 */
export const MOST_SLOTS = 2000;
/**
 * How far back a coach's times are read. No lesson is longer than an hour,
 * so a time that began before that is over — it can neither be booked nor
 * lie across one that still can.
 */
export const SLOTS_BACK_MS = 60 * 60 * 1000;

/**
 * The key a read of a coach's times starts from at `now`: times are kept
 * under 's<start>' (coaching.js: slotId), so a key is also a moment, and the
 * database hands over those from a key on.
 */
export const slotsFrom = (now) => slotId(Math.max(0, now - SLOTS_BACK_MS));

/**
 * coachSlots/{coachId} as far as it can be read: for each key that can
 * stand in an address, a time that says when it begins, with its length,
 * whether it is 'open' or 'booked' (null for anything else — a time that is
 * there and can be neither taken nor kept) and its price. Those that began
 * before `since` are left out, and of the rest the soonest MOST_SLOTS are
 * kept — and, past those, any kept under one of the keys in `named` (a
 * Set): a time a lesson of the member's names is never one too many.
 */
export function soundSlots(raw, since = 0, named = null) {
  const all = [];
  if (isMap(raw)) {
    for (const id of Object.keys(raw)) {
      const s = raw[id];
      if (!isAddress(id) || !isMap(s)) continue;
      const start = momentOf(s.start);
      if (start === null || start < since) continue;
      all.push([id, {
        start, minutes: minutesOf(s.minutes), status: s.status === 'open' || s.status === 'booked' ? s.status : null, price: amountOf(s.price),
      }]);
    }
  }
  all.sort((a, b) => a[1].start - b[1].start || byKey(a[0], b[0]));
  return Object.fromEntries(all.filter(([id], i) => i < MOST_SLOTS || (!!named && named.has(id))));
}

// ---- The member's lessons ----

/** More lessons than this are not listed: the soonest of them. */
export const MOST_LESSONS = 100;

/**
 * playerLessons/{playerId} as far as it can be read: the lessons still to
 * come at `now`, each under its own key — the coach and the time it names
 * (each '' where what is written cannot stand in an address), when it
 * begins and how long it is. The soonest MOST_LESSONS are kept.
 */
export function soundLessons(raw, now) {
  const all = [];
  if (isMap(raw)) {
    for (const key of Object.keys(raw)) {
      const l = raw[key];
      if (!isAddress(key) || !isMap(l)) continue;
      const start = momentOf(l.start);
      if (start === null || !(start > now)) continue;
      const found = isAddress(l.coachId) && isAddress(l.slotId);
      all.push([key, { coachId: found ? l.coachId : '', slotId: found ? l.slotId : '', start, minutes: minutesOf(l.minutes) }]);
    }
  }
  all.sort((a, b) => a[1].start - b[1].start || byKey(a[0], b[0]));
  return Object.fromEntries(all.slice(0, MOST_LESSONS));
}

/**
 * The moment a request to move a lesson asks for, from the record kept at
 * coachChanges/{coachId}/{slotId}; null where there is no request, or one
 * that names no moment (V1: a request counts where its time is above nought).
 */
export function wantedStart(raw) {
  return isMap(raw) ? momentOf(raw.wantStart) : null;
}

// ---- Programs ----

/** More programs than this are not listed, in either list: the newest of them. */
export const MOST_PROGRAMS = 60;
/** The longest a program's title and a price's name are shown (the database holds them to the same). */
export const MOST_TITLE = 80;
export const MOST_LABEL = 40;

/** One program as far as it can be read; null for what has no title, which is no program (V1). */
function soundProgram(p) {
  if (!isMap(p)) return null;
  const title = wordOf(p.title, MOST_TITLE);
  if (!title) return null;
  const options = [];
  const kept = p.options;
  // The database hands a list back as a map once a place in it was emptied.
  for (const o of Array.isArray(kept) ? kept : isMap(kept) ? Object.values(kept) : []) {
    if (options.length >= MAX_OPTIONS) break;
    const label = isMap(o) ? wordOf(o.label, MOST_LABEL) : '';
    if (label) options.push({ label, price: amountOf(o.price) });
  }
  const created = numberOf(p.createdAt);
  return {
    title,
    level: LEVELS.includes(p.level) ? p.level : 'all',
    options,
    thumb: typeof p.thumb === 'string' && p.thumb.length <= THUMB_MAX_CHARS ? p.thumb : null,
    active: p.active === true,
    createdAt: created > 0 && created <= LAST_MOMENT ? created : 0,
  };
}

/**
 * coachPrograms/* as far as it can be read: { coachId: { programId:
 * { title, level, options: [{ label, price }], thumb, active, createdAt } } },
 * for the coaches and the programs kept under keys that can stand in an
 * address. `thumb` is the picture as it is kept, or null.
 */
export function soundPrograms(raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const coachId of Object.keys(raw)) {
    const map = raw[coachId];
    if (!isAddress(coachId) || !isMap(map)) continue;
    const mine = {};
    for (const id of Object.keys(map)) {
      const program = isAddress(id) ? soundProgram(map[id]) : null;
      if (program) mine[id] = program;
    }
    if (Object.keys(mine).length) out[coachId] = mine;
  }
  return out;
}

/**
 * What a program's price line says (V1: programCardHTML): 'from' the lowest
 * price where it has more than one, the 'one' price where it has one, and
 * 'ask' where no price is set.
 */
export function programPrice(program) {
  const amount = fromPrice(program);
  if (!amount) return { kind: 'ask', amount: 0 };
  return { kind: optionList(program).length > 1 ? 'from' : 'one', amount };
}

/** A program as a row lists it (soundPrograms' record, under its coach and its key). */
export const programRow = (coachId, id, p) => ({ coachId, id, title: p.title, level: p.level, thumb: p.thumb, price: programPrice(p) });

/**
 * The programs the member asked to join (playerPrograms/{playerId}) that
 * are still there, hidden since or not, the last asked for first.
 */
function joinedPrograms(rawJoined, programs) {
  const found = new Map();
  if (isMap(rawJoined)) {
    for (const key of Object.keys(rawJoined)) {
      const j = rawJoined[key];
      if (!isMap(j) || !isAddress(j.coachId) || !isAddress(j.programId)) continue;
      const p = Object.hasOwn(programs, j.coachId) && Object.hasOwn(programs[j.coachId], j.programId) ? programs[j.coachId][j.programId] : null;
      if (!p) continue;
      const at = numberOf(j.at) > 0 ? numberOf(j.at) : 0;
      const name = `${j.coachId}/${j.programId}`;
      const was = found.get(name);
      if (!was || at > was.at) found.set(name, { at, coachId: j.coachId, id: j.programId, p });
    }
  }
  return [...found.values()]
    .sort((a, b) => b.at - a.at || byKey(a.coachId, b.coachId) || byKey(a.id, b.id))
    .slice(0, MOST_PROGRAMS);
}

// ---- The page ----

/**
 * What the page has to read once it has the four lists (coaches/*, the
 * member's lessons, coachPrograms/* and the programs the member asked to
 * join): whose member's record — a coach with none is not listed, and a row
 * names its coach — and whose times. Both by key, each id once.
 */
export function hubNeeds({ coaches, lessons, programs, joined, now }) {
  const active = activeCoaches(soundCoaches(coaches));
  const taught = Object.values(soundLessons(lessons, now)).map(l => l.coachId).filter(Boolean);
  const asked = joinedPrograms(joined, soundPrograms(programs)).map(j => j.coachId);
  const once = (ids) => [...new Set(ids)].sort(byKey);
  return { members: once([...active, ...taught, ...asked]), slots: once([...active, ...taught]) };
}

/**
 * The page, from what was read.
 *
 *   coaches    coaches/*
 *   slots      { coachId: coachSlots/{coachId} } for the coaches hubNeeds
 *              names, each read from slotsFrom(now) on or from further back
 *   lessons    playerLessons/{memberId}
 *   changes    { lessonKey: coachChanges/{coachId}/{slotId} } for the lessons
 *              whose time is still there; one not read yet counts as none
 *   programs   coachPrograms/*
 *   joined     playerPrograms/{memberId}
 *   isMember   (id) => whether that member's record is there
 *   nameOf     (id) => the name the page shows for that coach
 *
 * It answers with
 *
 *   desk      whether the member is a coach taking bookings themselves
 *   lessons   [{ key, coachId, slotId, start, minutes, price, gone, want,
 *             mayCancel }], the soonest first — `gone` where the coach
 *             withdrew the time and the entry was left behind (`coachId`
 *             and `slotId` null where they cannot be told), `want` the
 *             moment the member asked to move it to, or null, `mayCancel`
 *             whether the member may still cancel it themselves
 *   joined    the programs the member asked to join, the last asked first
 *   programs  the programs on offer, the newest first — each of the two
 *             [{ coachId, id, title, level, thumb, price: { kind, amount } }]
 *   coaches   [{ id, place, prices: [{ minutes, price }], next, more }], the
 *             one with the soonest open time first — `next` when that time
 *             begins, or null, and `more` how many open times come after it
 */
export function coachingHub({ coaches, slots, lessons, changes, programs, joined, memberId, isMember, nameOf, now }) {
  const profiles = soundCoaches(coaches);
  const listed = activeCoaches(profiles).filter(id => isMember(id));
  const offered = new Set(listed);
  const mine = soundLessons(lessons, now);

  // The times of every coach the page shows a row or a lesson of; which of them the lessons name, coach by coach.
  const named = new Map();
  for (const l of Object.values(mine)) {
    if (!l.coachId) continue;
    if (!named.has(l.coachId)) named.set(l.coachId, new Set());
    named.get(l.coachId).add(l.slotId);
  }
  const times = {};
  for (const id of new Set([...listed, ...named.keys()])) {
    times[id] = soundSlots(isMap(slots) && Object.hasOwn(slots, id) ? slots[id] : null, now - SLOTS_BACK_MS, named.get(id) || null);
  }

  const lessonRows = myLessons(mine, times, now)
    .sort((a, b) => a.start - b.start || byKey(a.key, b.key))
    .map((l) => {
      const want = !l.gone && isMap(changes) && Object.hasOwn(changes, l.key) ? wantedStart(changes[l.key]) : null;
      return {
        key: l.key, coachId: l.coachId || null, slotId: l.slotId || null, start: l.start, minutes: l.minutes, price: l.price,
        gone: l.gone, want, mayCancel: !l.gone && canPlayerCancel(l.start, now),
      };
    });

  const all = soundPrograms(programs);
  const programRows = allPrograms(all, id => offered.has(id))
    .sort((a, b) => b.createdAt - a.createdAt || byKey(a.coachId, b.coachId) || byKey(a.id, b.id))
    .slice(0, MOST_PROGRAMS)
    .map(p => programRow(p.coachId, p.id, p));

  // The name the page shows for each, to order those by whose next time is the same.
  const names = new Map(listed.map(id => [id, String(nameOf(id) ?? '')]));
  const coachRows = listed.map((id) => {
    const open = openSlots(slotList(times[id]), now);
    return {
      id,
      place: profiles[id].place,
      prices: SLOT_MINUTES.map(minutes => ({ minutes, price: priceOf(profiles[id], minutes) })).filter(p => p.price),
      next: open.length ? open[0].start : null,
      more: Math.max(0, open.length - 1),
    };
  }).sort((a, b) => {
    // The soonest open time first; a coach with none after all who have one.
    if (a.next !== b.next) return a.next === null ? 1 : b.next === null ? -1 : a.next - b.next;
    return names.get(a.id).localeCompare(names.get(b.id)) || byKey(a.id, b.id);
  });

  return {
    desk: isCoach(profiles, memberId),
    lessons: lessonRows,
    joined: joinedPrograms(joined, all).map(j => programRow(j.coachId, j.id, j.p)),
    programs: programRows,
    coaches: coachRows,
  };
}

// ---- The three changes ----

/** The write that takes a lesson left behind by a withdrawn time off the member's own list (V1: store.dropPlayerLesson). */
export const dropLessonWrites = (playerId, key) => ({ [`playerLessons/${playerId}/${key}`]: null });

/** The longest a notice's heading and its line are sent. */
export const MOST_NOTICE = 200;

/**
 * A coaching notice as V1 writes it (src/app.js: coachNotify). It rides the
 * tournament notices' type because the server sends those with their own
 * words; `link` is the page of V1 it opens.
 */
export const coachNotice = (title, body, link = '#/coaching') => ({
  type: 'tn_sched', kind: 'coach', title: wordOf(title, MOST_NOTICE), body: wordOf(body, MOST_NOTICE), link,
});

/**
 * @typedef {object} CoachingIo
 * @property {(writes: Record<string, unknown>) => Promise<unknown>} write  One write to several places, all or none; rejects when the database refuses it.
 * @property {(memberId: string, notice: object) => unknown} sendNotice  The record under that member's notifications.
 */

/** Whether this is a lesson the page listed with its time still there, and a member to act for it. */
export const standing = (lesson, memberId) => !!lesson && lesson.gone === false
  && isAddress(lesson.coachId) && isAddress(lesson.slotId) && isAddress(memberId);

/**
 * Cancel a lesson, by V1's steps (renderHome, «Цуцлах»): the booking, the
 * member's own entry and any request to move it are removed and the time
 * opens again, in one write; then the coach is told. The notice is started
 * and not waited for, and one that cannot be written undoes nothing (V1).
 *
 * `lesson` is the lesson as the page lists it, `notice` the heading and the
 * line the coach is sent, `now` the moment by the clock the twelve hours are
 * counted on.
 *
 * @param {{ io: CoachingIo, lesson: any, memberId: string, notice: { title: string, body: string }, now: number }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'late' | 'refused' }>}
 *   'not': the page did not offer it for this lesson; 'late': the member may
 *   no longer cancel it themselves; 'refused': the database did not take it
 */
export async function cancelLesson({ io, lesson, memberId, notice, now }) {
  if (!standing(lesson, memberId)) return { ok: false, why: 'not' };
  if (!canPlayerCancel(lesson.start, now)) return { ok: false, why: 'late' };
  try {
    await io.write(cancelWrites(lesson.coachId, lesson.slotId, memberId));
  } catch {
    return { ok: false, why: 'refused' };
  }
  // Nobody is sent a notice about what they did themselves (V1), and none goes out with no heading.
  if (lesson.coachId !== memberId && notice && wordOf(notice.title, MOST_NOTICE)) {
    quietly(() => io.sendNotice(lesson.coachId, coachNotice(notice.title, notice.body)));
  }
  return { ok: true };
}

/**
 * Take back a request to move a lesson (V1: «Хүсэлтээ буцаах»). Nobody is
 * told, as in V1.
 *
 * @param {{ io: CoachingIo, lesson: any, memberId: string }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'refused' }>}
 */
export async function takeBackRequest({ io, lesson, memberId }) {
  if (!standing(lesson, memberId) || lesson.want === null || lesson.want === undefined) return { ok: false, why: 'not' };
  try {
    await io.write(dropChangeWrites(lesson.coachId, lesson.slotId));
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true };
}

/**
 * Take a lesson whose time the coach withdrew off the member's own list
 * (V1: «Жагсаалтаас хасах»). Nobody is told.
 *
 * @param {{ io: CoachingIo, lesson: any, memberId: string }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'refused' }>}
 */
export async function dropLesson({ io, lesson, memberId }) {
  if (!lesson || lesson.gone !== true || !isAddress(lesson.key) || !isAddress(memberId)) return { ok: false, why: 'not' };
  try {
    await io.write(dropLessonWrites(memberId, lesson.key));
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true };
}
