// packages/core/src/coach-desk.js — a coach's own desk, apart from any
// screen: the times to come with who booked which, the requests to move a
// lesson, the coach's programs with who asked to join each, the coach's own
// words — and the changes a coach makes there. V1's page
// (src/coaching-page.js: renderDesk; src/coaching-program-page.js:
// deskProgramsHTML, wireDeskPrograms; src/store.js: the coaching writes;
// src/app.js: coachNotify) still carries these rules inline, around the
// arithmetic of coaching.js and coaching-programs.js; the V2 app runs them
// from here. So this file keeps V1's own lines as they stood on 2026-12-16
// — what the desk lists and counts, what «Нээх» opens and says, what each
// button writes and whom it tells — and holds the shared rules to them. The
// first test reads V1's four files and fails when one of those lines is no
// longer there: whoever changed it carries the change into the shared
// file, and into the lines kept here.
//
// Nothing here touches a database: a tree in memory stands in for it, with
// the refusals of the database's that a coach's own writes can meet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GAP_MINUTES, MAX_REPEAT_SLOTS, REPEAT_WEEKS, SLOT_MINUTES, applyWrites, approveChangeWrites, byDay, cancelWrites, changeTarget, cleanProfile,
  dayKey, dropChangeWrites, isCoach, lessonKey, newSlotsRepeat, priceOf, slotId, slotList, slotWrites, upcoming,
} from '../packages/core/src/coaching.js';
import {
  enrollKey, enrollmentList, programList, publishWrites, removeProgramWrites, unenrollWrites,
} from '../packages/core/src/coaching-programs.js';
import { MOST_BIO, MOST_NOTE } from '../packages/core/src/lesson-booking.js';
import { MOST_PLACE, MOST_SLOTS, coachNotice, slotsFrom } from '../packages/core/src/member-coaching.js';
import {
  DAY_SHAPE, cancelByCoach, coachDesk, declineRequest, dropRequest, grantRequest, openTimes, openingOffer, ownWords, removeProgram, removeTime,
  saveProfile, showProgram, soundAsked, soundBookings, soundRequests, soundShape,
} from '../packages/core/src/coach-desk.js';

// ---- V1's own lines, as its files had them on 2026-12-16 ----

/** renderDesk: what it makes of what it read; null where it says «Та дасгалжуулагчаар бүртгэгдээгүй байна». */
function v1Desk({ coaches, slotMap, bookings, programMap, asked, changes, me, now }) {
  if (!isCoach(coaches, me)) return null;
  const profile = coaches[me];
  const all = slotList(slotMap);
  const days = byDay(upcoming(all, now));
  const booked = upcoming(all, now).filter(s => s.status === 'booked').length;
  const wantOf = (s) => {
    const c = (changes || {})[s.id];
    const b = (bookings || {})[s.id];
    return c && b && c.playerId === b.playerId && Number(c.wantStart) > 0 ? c : null;
  };
  const waiting = upcoming(all, now).filter(s => s.status === 'booked' && wantOf(s)).length;
  // deskProgramsHTML: the programs, and under each who asked to join it.
  const programs = programList(programMap, { all: true }).map(p => ({ id: p.id, title: p.title, active: p.active, who: enrollmentList((asked || {})[p.id]) }));
  return { profile, all, days, booked, waiting, wantOf, programs };
}

/** renderDesk, «Нээх»: what it says (the words by their keys) and what it hands the store. `now` stands for the phone's clock. */
async function v1Open(io, { profile, all, me, date, from, to, minutes, gap, lunchFrom, lunchTo, weeks, chips, now }) {
  const days = weeks ? chips : [];
  if (weeks && !days.length) return { toast: 'coNeedDay' };
  const shape = { from, to, minutes, gap: Number(gap) || 0, lunchFrom, lunchTo };
  const out = newSlotsRepeat({ ...shape, date, price: priceOf(profile, minutes), existing: all, days, weeks: weeks || 1, now });
  if (out.error) return { toast: { time: 'coErrTime', range: 'coErrRange', many: 'coErrMany', lunch: 'coErrLunch' }[out.error] || 'coErrTime' };
  if (!out.slots.length) return { toast: 'coNothingOpened' };
  // store.js, addCoachSlots.
  try { await io.write(slotWrites(me, out.slots)); } catch { return { toast: 'coSaveFailed' }; }
  return { toast: ['coOpened', out.slots.length, out.past + out.overlap], shape };
}

/** renderDesk, the «✕» of an open time; store.js, removeCoachSlot. */
async function v1Remove(io, me, id) {
  try { await io.write({ [`coachSlots/${me}/${id}`]: null }); } catch { return { toast: 'coSaveFailed' }; }
  return { toast: null };
}

/** renderDesk, «Зөвшөөрөх» and «Татгалзах». */
async function v1Answer(io, { all, bookings, wantOf, me, id, yes, now }) {
  const slot = all.find(s => s.id === id);
  const want = slot && wantOf(slot);
  if (!want) return { toast: null };
  const b = (bookings || {})[slot.id];
  const line = { from: slot.start, to: want.wantStart };
  if (!yes) {
    try { await io.write(dropChangeWrites(me, slot.id)); } catch { return { toast: 'coSaveFailed' }; }
    io.notify(want.playerId, { title: 'coNtfDeclined', ...line });
    return { toast: 'coChDeclined' };
  }
  const target = changeTarget(all, slot, want.wantStart, now);
  if (target.error) return { toast: target.error === 'busy' ? 'coChBusy' : 'coChPast' };
  try {
    await io.write(approveChangeWrites(me, slot, want, { slot: target.slot, note: b?.note || '', slots: all, now }));
  } catch { return { toast: 'coSaveFailed' }; }
  io.notify(want.playerId, { title: 'coNtfMoved', ...line });
  return { toast: 'coChDone' };
}

/** renderDesk, «Цуцлах», once the coach has said yes to its question. */
async function v1Cancel(io, { all, bookings, me, id }) {
  const slot = all.find(s => s.id === id);
  const b = (bookings || {})[id];
  try {
    // A booked slot with no booking to be found: just open it again.
    if (b) await io.write(cancelWrites(me, id, b.playerId));
    else await io.write({ [`coachSlots/${me}/${id}/status`]: 'open' });
  } catch { return { toast: 'coSaveFailed' }; }
  if (b && slot) io.notify(b.playerId, { title: 'coNtfCancelled', start: slot.start });
  return { toast: 'coCancelled' };
}

/** renderDesk, «Хадгалах»; store.js, saveCoachProfile. `now` stands for the phone's clock. */
async function v1Save(io, me, input, now) {
  const p = cleanProfile(input);
  try {
    await io.write({
      [`coaches/${me}/bio`]: p.bio,
      [`coaches/${me}/place`]: p.place,
      [`coaches/${me}/price30`]: p.price30,
      [`coaches/${me}/price60`]: p.price60,
      [`coaches/${me}/updatedAt`]: now,
    });
  } catch { return { toast: 'coSaveFailed' }; }
  return { toast: 'coSaved' };
}

/** wireDeskPrograms, «Нуух» and «Нийтлэх»; store.js, publishCoachProgram. `on` is what the button's row said. */
async function v1Toggle(io, me, id, on, now) {
  try { await io.write(publishWrites(me, id, !on, now)); } catch { return { toast: 'coSaveFailed' }; }
  return { toast: null };
}

/** wireDeskPrograms, «Устгах», once the coach has said yes; store.js, removeCoachProgram. */
async function v1Delete(io, { programs, asked, me, id }) {
  const who = enrollmentList((asked || {})[id]);
  const title = String((programs || {})[id]?.title || '');
  try {
    const kept = await io.readAsked(me, id);
    await io.write(removeProgramWrites(me, id, Object.keys(kept || {})));
  } catch { return { toast: 'coSaveFailed' }; }
  for (const e of who) io.notify(e.playerId, { title: 'cpNtfRemoved', body: title });
  return { toast: 'cpDeleted' };
}

/** wireDeskPrograms, the «✕» of a request, once the coach has said yes; store.js, leaveProgram. */
async function v1Drop(io, { programs, me, id, player }) {
  try { await io.write(unenrollWrites(me, id, player)); } catch { return { toast: 'coSaveFailed' }; }
  io.notify(player, { title: 'cpNtfDropped', body: String((programs || {})[id]?.title || '') });
  return { toast: 'cpDropped' };
}

// ---- A coach's own coaching ----

// The phone's own clock, whatever zone the test runs in: 15 May 2026 is a Friday.
const at = (day, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const BAYAR = 'u_1770000000001_bayar1';
const TEMUULEN = 'u_1778000000000_temuu';
const SARNAI = 'u_1778000000005_sarnai';
const OTHER = 'u_1778000000009_other';
const OFF = 'u_1770000000003_off003';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

const COACH = { active: true, bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 };
const COACH_OFF = { active: false, place: 'Sky Resort', price30: 40000, price60: 70000 };
const slot = (start, minutes = 60, status = 'open', price = 80000) => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(14, 10), 60, 'booked'),                  // yesterday's: kept by the database, read by nobody
  slot(at(15, 13), 60, 'booked'),                  // began half an hour ago: not listed, and still in the way
  slot(at(15, 15)),
  slot(at(16, 10), 60, 'booked'),                  // Temuulen's, asked to be moved onto Monday's open two o'clock
  slot(at(16, 11), 30, 'open', 50000),
  slot(at(16, 12), 60, 'booked'),                  // Sarnai's, asked to be moved to a moment with no time at it
  slot(at(18, 10), 60, 'booked'),                  // Other's, nothing asked
  slot(at(18, 14)),
  slot(at(18, 14, 30), 30, 'open', 50000),         // open, and in the way of a lesson moved to two o'clock
  slot(at(18, 15)),
  slot(at(19, 9), 60, 'booked'),                   // booked, with no booking to be found
  slot(at(19, 11), 60, 'held'),                    // neither open nor booked
  slot(at(20, 10), 60, 'booked'),                  // Temuulen's, with a request that is somebody else's
  slot(at(21, 10), 60, 'booked'),                  // Other's, asked onto Monday's ten o'clock, where a lesson is
  slot(at(22, 10), 60, 'booked'),                  // Sarnai's, asked for this afternoon at two
]);
const id = (day, h = 0, m = 0) => slotId(at(day, h, m));
const BOOKINGS = {
  [id(14, 10)]: { playerId: OTHER, bookedAt: 1 },
  [id(15, 13)]: { playerId: OTHER, bookedAt: 1 },
  [id(16, 10)]: { playerId: TEMUULEN, bookedAt: 1, note: 'Драйвер цохилтоо засмаар байна' },
  [id(16, 12)]: { playerId: SARNAI, bookedAt: 1 },
  [id(18, 10)]: { playerId: OTHER, bookedAt: 1, note: 'Анх удаа' },
  [id(20, 10)]: { playerId: TEMUULEN, bookedAt: 1 },
  [id(21, 10)]: { playerId: OTHER, bookedAt: 1 },
  [id(22, 10)]: { playerId: SARNAI, bookedAt: 1 },
};
const CHANGES = {
  [id(16, 10)]: { playerId: TEMUULEN, wantStart: at(18, 14), note: 'Ажилтай болчихлоо', at: 1 },
  [id(16, 12)]: { playerId: SARNAI, wantStart: at(20, 9), at: 1 },
  [id(20, 10)]: { playerId: SARNAI, wantStart: at(23, 10), at: 1 },
  [id(21, 10)]: { playerId: OTHER, wantStart: at(18, 10, 30), at: 1 },
  [id(22, 10)]: { playerId: SARNAI, wantStart: at(15, 14), at: 1 },
};
const lessonOf = (playerId, start, minutes = 60) => [playerId, lessonKey(BAYAR, slotId(start)), { coachId: BAYAR, slotId: slotId(start), start, minutes }];
const program = (title, more = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
const PROGRAMS = {
  p_begin: program('Анхан шатны багц сургалт', { level: 'beginner', thumb: PIC, hasPoster: true, createdAt: at(10), options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }] }),
  p_kids: program('Хүүхдийн зуны сургалт', { createdAt: at(2), options: [{ label: 'Үнэ тохирно', price: 0 }] }),
  p_draft: program('Ноорог', { active: false, createdAt: at(13) }),
};
const ASKED = {
  p_begin: {
    [TEMUULEN]: { option: '0', label: '10 хичээл', price: 1200000, at: at(12), note: 'Оройн цагаар' },
    [SARNAI]: { option: '1', label: '4 хичээл', price: 480000, at: at(13) },
  },
  p_draft: { [OTHER]: { option: '0', label: 'Туршилт', price: 0, at: at(14) } },
};

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[COACH, COACH_OFF, SLOTS, BOOKINGS, CHANGES, PROGRAMS, ASKED].forEach(deepFreeze);

/** What the desk reads, with whatever is put in its place. */
const read = (more = {}) => ({
  coach: COACH, coachId: BAYAR, slots: SLOTS, bookings: BOOKINGS, changes: CHANGES, programs: PROGRAMS, enrollments: ASKED, now: NOW, ...more,
});
const desk = (more = {}) => coachDesk(read(more));
const rowsOf = (d) => d.days.flatMap(day => day.times);
const rowAt = (d, slot) => rowsOf(d).find(r => r.id === slot);
/** V1's desk from the same readings. */
const v1 = (r) => v1Desk({
  coaches: { [r.coachId]: r.coach }, slotMap: r.slots, bookings: r.bookings, programMap: r.programs, asked: r.enrollments, changes: r.changes, me: r.coachId, now: r.now,
});

// ---- A database in memory ----

const exists = (v) => v !== null && v !== undefined && !(typeof v === 'object' && Object.keys(v).length === 0);
const valueAt = (tree, path) => {
  const v = path.split('/').reduce((node, key) => (node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : null), tree);
  return exists(v) ? v : null;
};
const onlyKeys = (record, allowed) => Object.keys(record).every(k => allowed.includes(k));
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Why the database would turn a coach's write away — what database.rules.json
 * says of each place such a write names, told from the tree before it and
 * the tree as it would be after; null where it lets the whole write
 * through. `me` is who writes.
 */
function ruling(before, after, writes, me, clock) {
  const isActive = (coachId) => valueAt(before, `coaches/${coachId}/active`) === true;
  const slotStands = (c, s) => {
    const rec = valueAt(after, `coachSlots/${c}/${s}`);
    const was = valueAt(before, `coachSlots/${c}/${s}`);
    if (!rec || !['start', 'minutes', 'status'].every(k => exists(rec[k]))) return 'a time with a part missing';
    if (!onlyKeys(rec, ['start', 'minutes', 'status', 'price', 'createdAt'])) return 'a time with a part that is none';
    if (s !== `s${rec.start}`) return 'a time under another key than its start';
    if ((rec.status === 'booked') !== !!valueAt(after, `coachBookings/${c}/${s}`)) return 'a time and its booking that do not agree';
    if (!isNumber(rec.start) || !(rec.start > 0) || (was ? rec.start !== was.start : !(rec.start > clock))) return 'a time that has begun, or was moved';
    if (![30, 60].includes(rec.minutes) || (was && rec.minutes !== was.minutes)) return 'a length that is none, or was changed';
    if (rec.status !== 'open' && rec.status !== 'booked') return 'a status that is none';
    if (exists(rec.price) && !(isNumber(rec.price) && rec.price >= 0 && rec.price <= 10000000)) return 'a price that is none';
    if (exists(rec.createdAt) && !isNumber(rec.createdAt)) return 'a moment that is none';
    return null;
  };
  for (const [path, value] of Object.entries(writes)) {
    const keys = path.split('/');
    const [node, a, b, c] = keys;
    if (node === 'coachSlots' && (keys.length === 3 || (keys.length === 4 && c === 'status'))) {
      if (a !== me || !isActive(a)) return 'not this coach\'s time';
      if (keys.length === 3 && value === null) {
        if (valueAt(after, `coachBookings/${a}/${b}`)) return 'a time withdrawn while its booking stands';
      } else {
        const why = slotStands(a, b);
        if (why) return why;
      }
    } else if (node === 'coachBookings' && keys.length === 3) {
      const was = valueAt(before, path);
      if (value === null) {
        if (!was) return 'no booking to remove';
        if (a !== me) return 'not this coach\'s booking';
        if (valueAt(after, `playerLessons/${was.playerId}/${a}_${b}`)) return 'a booking removed with the lesson left on the list';
        if (valueAt(after, `coachChanges/${a}/${b}`)) return 'a booking removed with its request left';
        if (valueAt(after, `coachSlots/${a}/${b}/status`) === 'booked') return 'a booking removed with the time left booked';
      } else {
        if (was) return 'a booking written over another';
        if (a !== me || typeof value.movedFrom !== 'string') return 'a booking only its member makes';
        const asked = valueAt(before, `coachChanges/${a}/${value.movedFrom}`);
        const to = valueAt(after, `coachSlots/${a}/${b}`);
        if (!asked || asked.playerId !== value.playerId) return 'no request of that member\'s';
        if (!to || asked.wantStart !== to.start || !(to.start > clock)) return 'not the moment asked for, or one gone by';
        if (valueAt(after, `coachBookings/${a}/${value.movedFrom}`)) return 'the old booking left';
        if (to.status !== 'booked') return 'the new time left open';
        if (!valueAt(after, `playerLessons/${value.playerId}/${a}_${b}`)) return 'the lesson left off the list';
        if (!onlyKeys(value, ['playerId', 'bookedAt', 'note', 'movedFrom']) || !isNumber(value.bookedAt)) return 'a booking with a part that is none';
        if (typeof value.playerId !== 'string' || !valueAt(before, `users/${value.playerId}`)) return 'a booking for nobody';
        if (exists(value.note) && !(typeof value.note === 'string' && value.note.length <= 300)) return 'a note that is none';
        if (value.movedFrom.length > 40) return 'a key too long';
      }
    } else if (node === 'playerLessons' && keys.length === 3) {
      const was = valueAt(before, path);
      if (value === null) {
        if (!was) return 'no lesson to remove';
        if (was.coachId !== me) return 'not this coach\'s lesson';
        const kept = valueAt(after, `coachBookings/${was.coachId}/${was.slotId}`);
        if (kept && kept.playerId === a) return 'a lesson removed while its booking stands';
      } else {
        if (value.coachId !== me) return 'a lesson only its two make';
        const kept = valueAt(after, `coachBookings/${value.coachId}/${value.slotId}`);
        if (!kept || kept.playerId !== a) return 'a lesson with no booking';
        if (!onlyKeys(value, ['coachId', 'slotId', 'start', 'minutes']) || b !== `${value.coachId}_${value.slotId}`) return 'a lesson under another key';
        if (!isNumber(value.start) || !isNumber(value.minutes)) return 'a lesson with a part that is none';
      }
    } else if (node === 'coachChanges' && keys.length === 3 && value === null) {
      if (a !== me) return 'not this coach\'s request';
    } else if (node === 'coaches' && keys.length === 3 && ['bio', 'place', 'price30', 'price60', 'updatedAt'].includes(b)) {
      if (a !== me || !isActive(a)) return 'not this coach\'s own record';
      if (b === 'bio' && !(typeof value === 'string' && value.length <= 600)) return 'words that are none';
      if (b === 'place' && !(typeof value === 'string' && value.length <= 120)) return 'a place that is none';
      if ((b === 'price30' || b === 'price60') && !(isNumber(value) && value >= 0 && value <= 10000000)) return 'a price that is none';
      if (b === 'updatedAt' && !isNumber(value)) return 'a moment that is none';
    } else if (node === 'coachPrograms' && (keys.length === 3 || (keys.length === 4 && ['active', 'updatedAt'].includes(c)))) {
      if (a !== me || !isActive(a)) return 'not this coach\'s program';
      if (keys.length === 3 && value === null) {
        if (valueAt(after, `coachEnrollments/${a}/${b}`)) return 'a program removed with a request left';
        if (valueAt(after, `coachPosters/${a}/${b}`)) return 'a program removed with its poster left';
      } else {
        const rec = valueAt(after, `coachPrograms/${a}/${b}`);
        if (!rec || !['title', 'active', 'hasPoster', 'createdAt', 'updatedAt'].every(k => exists(rec[k]))) return 'a program with a part missing';
        if (rec.hasPoster !== !!valueAt(after, `coachPosters/${a}/${b}`)) return 'a program and its poster that do not agree';
        if (typeof rec.active !== 'boolean' || !isNumber(rec.updatedAt)) return 'a program with a part that is none';
      }
    } else if (node === 'coachPosters' && keys.length === 3 && value === null) {
      if (a !== me || !isActive(a)) return 'not this coach\'s poster';
      if (valueAt(after, `coachPrograms/${a}/${b}/hasPoster`) === true) return 'a poster removed from a program that says it has one';
    } else if (node === 'coachEnrollments' && keys.length === 4 && value === null) {
      if (!valueAt(before, path)) return 'no request to remove';
      if (a !== me) return 'not this coach\'s request';
      if (valueAt(after, `playerPrograms/${c}/${a}_${b}`)) return 'a request removed with the program left on the list';
    } else if (node === 'playerPrograms' && keys.length === 3 && value === null) {
      const was = valueAt(before, path);
      if (!was) return 'no entry to remove';
      if (was.coachId !== me) return 'not this coach\'s program';
      if (valueAt(after, `coachEnrollments/${was.coachId}/${was.programId}/${a}`)) return 'an entry removed while its request stands';
    } else {
      return `no rule lets a coach write ${path}`;
    }
  }
  return null;
}

/**
 * A database in memory: the tree, every write and notice it was sent, and
 * the database's own say on each write (ruling). `clock` is the database's
 * own; `refuse` turns away every write it answers true for, whatever it is.
 */
function database(start, { clock = NOW, refuse = () => false, me = BAYAR } = {}) {
  const db = { tree: JSON.parse(JSON.stringify(start)), writes: [], refused: [], notices: [] };
  db.io = {
    write: async (writes) => {
      const refusal = refuse(writes, db) ? 'switched to refuse' : ruling(db.tree, applyWrites(db.tree, writes), writes, me, clock);
      if (refusal) { db.refused.push({ writes, refusal }); throw Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' }); }
      db.writes.push(writes);
      db.tree = applyWrites(db.tree, writes);
    },
    sendNotice: (memberId, notice) => { db.notices.push({ to: memberId, notice }); },
    // V1's ctx.notify, which this file keeps by its keys, and its read of a program's requests at the press.
    notify: (memberId, what) => { if (memberId && memberId !== me) db.notices.push({ to: memberId, what }); },
    readAsked: async (coachId, programId) => valueAt(db.tree, `coachEnrollments/${coachId}/${programId}`),
  };
  return db;
}
const lessons = (list) => {
  const out = {};
  for (const [playerId, key, record] of list) (out[playerId] ||= {})[key] = record;
  return out;
};
const joined = (asked) => {
  const out = {};
  for (const [programId, who] of Object.entries(asked)) {
    for (const [playerId, e] of Object.entries(who)) (out[playerId] ||= {})[enrollKey(BAYAR, programId)] = { coachId: BAYAR, programId, at: e.at };
  }
  return out;
};
/** The club as the database keeps it. */
const club = (more = {}) => ({
  users: Object.fromEntries([BAYAR, TEMUULEN, SARNAI, OTHER, OFF].map(m => [m, { id: m, name: m }])),
  coaches: { [BAYAR]: COACH, [OFF]: COACH_OFF },
  coachSlots: { [BAYAR]: SLOTS },
  coachBookings: { [BAYAR]: BOOKINGS },
  coachChanges: { [BAYAR]: CHANGES },
  playerLessons: lessons(Object.entries(BOOKINGS).map(([slot, b]) => lessonOf(b.playerId, SLOTS[slot].start, SLOTS[slot].minutes))),
  coachPrograms: { [BAYAR]: PROGRAMS },
  coachPosters: { [BAYAR]: { p_begin: PIC } },
  coachEnrollments: { [BAYAR]: ASKED },
  playerPrograms: joined(ASKED),
  ...more,
});
/** What the desk reads of a database as it stands. */
const readOf = (db, more = {}) => ({
  coach: valueAt(db.tree, `coaches/${BAYAR}`), coachId: BAYAR, slots: valueAt(db.tree, `coachSlots/${BAYAR}`), bookings: valueAt(db.tree, `coachBookings/${BAYAR}`),
  changes: valueAt(db.tree, `coachChanges/${BAYAR}`), programs: valueAt(db.tree, `coachPrograms/${BAYAR}`),
  enrollments: valueAt(db.tree, `coachEnrollments/${BAYAR}`), now: NOW, ...more,
});
const settle = () => new Promise(resolve => setImmediate(resolve));
const NOTICE = { title: 'Хичээл цуцлагдлаа', body: 'Баярсайхан · 5-р сарын 16 · Бямба 10:00' };

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const file = (name) => flat(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'));
  const kept = {
    'coaching-page.js': [
      "const FORM_DEFAULT = { from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '' };",
      "const clock = (v, fallback) => (/^\\d{1,2}:\\d{2}$/.test(String(v || '')) ? String(v) : fallback);",
      'minutes: SLOT_MINUTES.includes(Number(kept.minutes)) ? Number(kept.minutes) : FORM_DEFAULT.minutes,',
      'gap: GAP_MINUTES.includes(Number(kept.gap)) ? Number(kept.gap) : FORM_DEFAULT.gap,',
      "lunchFrom: clock(kept.lunchFrom, ''), lunchTo: clock(kept.lunchTo, ''),",
      'store.loadCoaches(), store.loadCoachSlots(me.id), store.loadCoachBookings(me.id), store.loadAllUsers(), store.loadCoachPrograms(me.id), store.loadCoachEnrollments(me.id), store.loadCoachChanges(me.id),',
      'if (!isCoach(coaches, me.id)) {',
      "<div class=\"empty-state\"><p>${icon('handicap', { size: 40 })}</p><p>${t('coNotCoachMe')}</p></div></div>`;",
      'const profile = coaches[me.id];',
      'const all = slotList(slotMap);',
      'const days = byDay(upcoming(all, now));',
      "const booked = upcoming(all, now).filter(s => s.status === 'booked').length;",
      'return c && b && c.playerId === b.playerId && Number(c.wantStart) > 0 ? c : null;',
      "const waiting = upcoming(all, now).filter(s => s.status === 'booked' && wantOf(s)).length;",
      "if (s.status !== 'booked') {",
      "<span class=\"co-row-what\">${minText(s.minutes)}${s.price ? ' · ' + money(s.price) : ''} · ${t('coOpen')}</span>",
      "<b>${esc(p ? nameOf(p) : t('coBusy'))}</b>${p?.phone ? ` · <a href=\"tel:${esc(p.phone)}\">${esc(p.phone)}</a>` : ''}",
      "${b?.note ? `<span class=\"co-note\">«${esc(b.note)}»</span>` : ''}</span>",
      "<span>${t('coChAsk')}: <b>${esc(whenText(ctx, want.wantStart))}</b>${want.note ? ` <span class=\"co-note\">«${esc(want.note)}»</span>` : ''}</span>",
      "<p class=\"page-sub\">${t('coDeskSub').replace('{n}', booked)}${waiting ? ` · <b>${t('coChN').replace('{n}', waiting)}</b>` : ''}</p>",
      "${d.slots.map(rowHTML).join('')}",
      "</div>`).join('') : `<div class=\"co-hint\" style=\"margin-bottom:14px;\">${t('coNoSlotsYet')}</div>`}",
      '${deskProgramsHTML(programMap, asked, byId, ctx)}',
      "<textarea id=\"co-bio\" rows=\"3\" maxlength=\"600\" class=\"co-textarea\">${esc(profile.bio || '')}</textarea></div>",
      "<input type=\"text\" id=\"co-place\" maxlength=\"120\" value=\"${esc(profile.place || '')}\" placeholder=\"${esc(t('coPlacePh'))}\" /></div>",
      "bio: view.querySelector('#co-bio').value, place: view.querySelector('#co-place').value, price60: view.querySelector('#co-p60').value, price30: view.querySelector('#co-p30').value,",
      "ctx.showToast(t('coSaved'), 'success');",
      "const days = weeks ? dayChips.filter(b => b.classList.contains('active')).map(b => Number(b.dataset.day)) : [];",
      "if (weeks && !days.length) { ctx.showToast(t('coNeedDay'), 'error'); return; }",
      "gap: Number(view.querySelector('#co-gap').value) || 0,",
      "...shape, date: view.querySelector('#co-date').value, price: priceOf(profile, minutes), existing: all, days, weeks: weeks || 1,",
      "ctx.showToast(t({ time: 'coErrTime', range: 'coErrRange', many: 'coErrMany', lunch: 'coErrLunch' }[out.error] || 'coErrTime'), 'error');",
      "if (!out.slots.length) { ctx.showToast(t('coNothingOpened'), 'info'); return; }",
      "try { await store.addCoachSlots(me.id, out.slots); } catch (err) { return refused('open slots:', err); }",
      'keepForm(shape);',
      'const left = out.past + out.overlap;',
      "ctx.showToast(t('coOpened').replace('{n}', out.slots.length) + (left ? ' ' + t('coSkipped').replace('{n}', left) : ''), 'success');",
      "try { await store.removeCoachSlot(me.id, btn.dataset.slot); } catch (err) { return refused('remove slot:', err); }",
      'const want = slot && wantOf(slot);',
      'if (!want) return again();',
      'const line = `${whenText(ctx, slot.start)} → ${whenText(ctx, want.wantStart)}`;',
      "try { await store.dropCoachChange(me.id, slot.id); } catch (err) { return refused('decline change:', err); }",
      "ctx.notify(want.playerId, t('coNtfDeclined'), `${nameOf(me)} · ${line}`);",
      'const target = changeTarget(all, slot, want.wantStart);',
      "if (target.error) { ctx.showToast(t(target.error === 'busy' ? 'coChBusy' : 'coChPast'), 'error'); return; }",
      "await store.approveCoachChange(me.id, slot, want, { slot: target.slot, note: b?.note || '', slots: all });",
      "ctx.notify(want.playerId, t('coNtfMoved'), `${nameOf(me)} · ${line}`);",
      "if (!confirm(t('coCancelByCoach'))) return;",
      'if (b) await store.cancelCoachBooking(me.id, id, b.playerId);',
      'else await store.reopenCoachSlot(me.id, id);',
      "if (b && slot) ctx.notify(b.playerId, t('coNtfCancelled'), `${nameOf(me)} · ${whenText(ctx, slot.start)}`);",
      "const refused = (what, err) => { console.warn(what, err?.message || err); ctx.showToast(t('coSaveFailed'), 'error'); };",
    ],
    'coaching-program-page.js': [
      'const list = programList(programs, { all: true });',
      'const who = enrollmentList((asked || {})[p.id]);',
      "<span class=\"cp-pill ${p.active ? 'on' : 'off'}\">${t(p.active ? 'cpShown' : 'cpHidden')}</span>",
      "<div class=\"co-hint\">${t('cpAsked').replace('{n}', who.length)}</div>",
      "· ${esc(e.label)}${e.price ? ' · ' + money(e.price) : ''}${e.at ? ` · ${esc(ctx.formatDate(dayKey(e.at)))}` : ''}",
      "try { await store.publishCoachProgram(me.id, btn.dataset.id, btn.dataset.on !== '1'); } catch (err) { return refused('publish program:', err); }",
      "if (!confirm(t('cpDeleteConfirm').replace('{t}', titleOf(id)).replace('{n}', who.length))) return;",
      "try { await store.removeCoachProgram(me.id, id); } catch (err) { return refused('remove program:', err); }",
      "for (const e of who) ctx.notify(e.playerId, t('cpNtfRemoved'), titleOf(id));",
      "if (!confirm(t('cpDropConfirm').replace('{n}', u ? fullName(u) : player))) return;",
      "try { await store.leaveProgram(me.id, id, player); } catch (err) { return refused('drop request:', err); }",
      "ctx.notify(player, t('cpNtfDropped'), titleOf(id));",
    ],
    'store.js': [
      'const p = cleanProfile(input); await coachingWrite({ [`coaches/${coachId}/bio`]: p.bio, [`coaches/${coachId}/place`]: p.place, [`coaches/${coachId}/price30`]: p.price30, [`coaches/${coachId}/price60`]: p.price60, [`coaches/${coachId}/updatedAt`]: Date.now(), });',
      'if (slots && slots.length) await coachingWrite(slotWrites(coachId, slots));',
      'await coachingWrite({ [`coachSlots/${coachId}/${id}`]: null });',
      'await coachingWrite(cancelWrites(coachId, id, playerId, { removeSlot }));',
      "await coachingWrite({ [`coachSlots/${coachId}/${id}/status`]: 'open' });",
      'await coachingWrite(dropChangeWrites(coachId, id));',
      'await coachingWrite(approveChangeWrites(coachId, from, request, opts));',
      'await coachingWrite(publishWrites(coachId, id, active));',
      'const asked = await coachingRead(`coachEnrollments/${coachId}/${id}`); await coachingWrite(removeProgramWrites(coachId, id, Object.keys(asked || {})));',
      'await coachingWrite(unenrollWrites(coachId, id, playerId));',
    ],
    'app.js': [
      "function coachNotify(memberId, title, body, link = '#/coaching') { if (!memberId || memberId === currentUser?.id) return; store.saveNotification(memberId, { type: 'tn_sched', kind: 'coach', title, body, link })",
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = file(name);
    for (const line of lines) assert.ok(text.includes(flat(line)), `src/${name} no longer has: ${line}`);
  }
});

// ---- The desk ----

test('the desk: the coach\'s own words, the counts, the times day by day and the programs', () => {
  const d = desk();
  assert.deepEqual(d.profile, { bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 });
  assert.deepEqual(d.days.map(day => [day.day, day.times.map(r => r.id)]), [
    ['2026-05-15', [id(15, 15)]],
    ['2026-05-16', [id(16, 10), id(16, 11), id(16, 12)]],
    ['2026-05-18', [id(18, 10), id(18, 14), id(18, 14, 30), id(18, 15)]],
    ['2026-05-19', [id(19, 9), id(19, 11)]],
    ['2026-05-20', [id(20, 10)]],
    ['2026-05-21', [id(21, 10)]],
    ['2026-05-22', [id(22, 10)]],
  ]);
  assert.equal(d.booked, 7);
  assert.equal(d.waiting, 4);
  assert.deepEqual(rowAt(d, id(16, 10)), {
    id: id(16, 10), start: at(16, 10), minutes: 60, price: 80000, status: 'booked', found: true, playerId: TEMUULEN,
    note: 'Драйвер цохилтоо засмаар байна', want: { start: at(18, 14), note: 'Ажилтай болчихлоо' },
  });
  assert.deepEqual(rowAt(d, id(16, 11)), {
    id: id(16, 11), start: at(16, 11), minutes: 30, price: 50000, status: 'open', found: false, playerId: null, note: '', want: null,
  });
  // Booked, and no booking to be found: a lesson all the same, with nobody to name.
  assert.deepEqual(rowAt(d, id(19, 9)), {
    id: id(19, 9), start: at(19, 9), minutes: 60, price: 80000, status: 'booked', found: false, playerId: null, note: '', want: null,
  });
  // Neither open nor booked: there, and saying neither.
  assert.equal(rowAt(d, id(19, 11)).status, null);
  // A request by somebody other than the member who booked is not this lesson's.
  assert.equal(rowAt(d, id(20, 10)).want, null);
  assert.deepEqual(d.programs.map(p => [p.id, p.active, p.asked.map(e => e.playerId)]), [
    ['p_begin', true, [SARNAI, TEMUULEN]],
    ['p_kids', true, []],
    ['p_draft', false, [OTHER]],
  ]);
  assert.deepEqual(d.programs[0], {
    coachId: BAYAR, id: 'p_begin', title: 'Анхан шатны багц сургалт', level: 'beginner', thumb: PIC, price: { kind: 'from', amount: 480000 }, active: true,
    asked: [
      { playerId: SARNAI, label: '4 хичээл', price: 480000, note: '', at: at(13) },
      { playerId: TEMUULEN, label: '10 хичээл', price: 1200000, note: 'Оройн цагаар', at: at(12) },
    ],
  });
  assert.deepEqual(d.people, [TEMUULEN, SARNAI, OTHER].sort());
});

test('the desk says what V1\'s lines say of the same coach, at any hour', () => {
  let rows = 0;
  for (let now = at(13, 0); now <= at(23, 0); now += 25 * MIN) {
    const r = read({ now });
    const mine = coachDesk(r);
    const theirs = v1(r);
    assert.deepEqual(mine.days.map(d => [d.day, d.times.map(s => s.id)]), theirs.days.map(d => [d.day, d.slots.map(s => s.id)]), `the days at ${new Date(now)}`);
    assert.equal(mine.booked, theirs.booked);
    assert.equal(mine.waiting, theirs.waiting);
    for (const s of theirs.days.flatMap(d => d.slots)) {
      const row = rowAt(mine, s.id);
      const b = s.status === 'booked' ? BOOKINGS[s.id] : null;
      const want = s.status === 'booked' ? theirs.wantOf(s) : null;
      assert.deepEqual(
        [row.start, row.minutes, row.price, row.status === 'booked', row.playerId, row.note, row.want ? row.want.start : null, row.want ? row.want.note : null],
        [s.start, s.minutes, s.price, s.status === 'booked', b ? b.playerId : null, b?.note || '', want ? want.wantStart : null, want ? want.note || '' : null],
      );
      rows += 1;
    }
    assert.deepEqual(mine.programs.map(p => [p.id, p.title, p.active, p.asked]), theirs.programs.map(p => [p.id, p.title, p.active, p.who]));
  }
  assert.ok(rows > 3000, `${rows} rows were held to V1's`);
});

test('no desk: a member who is no coach, one switched off, a key that is none, a record that is none', () => {
  assert.equal(desk({ coach: null }), null);
  assert.equal(desk({ coach: COACH_OFF }), null);
  assert.equal(desk({ coach: { ...COACH, active: 'yes' } }), null);
  assert.equal(desk({ coach: 'a coach' }), null);
  assert.equal(desk({ coachId: 'a/b' }), null);
  assert.equal(desk({ coachId: '' }), null);
  assert.equal(desk({ coachId: 'constructor' }), null);
  // V1 says the same of each that it can be asked about.
  assert.equal(v1(read({ coach: COACH_OFF })), null);
  assert.equal(v1(read({ coach: null })), null);
});

test('a coach with nothing yet: no times, no programs, nobody to name', () => {
  const d = desk({ slots: null, bookings: null, changes: null, programs: null, enrollments: null });
  assert.deepEqual([d.booked, d.waiting, d.days, d.programs, d.people], [0, 0, [], [], []]);
  assert.deepEqual(desk({ coach: { active: true } }).profile, { bio: '', place: '', price30: 0, price60: 0 });
});

test('what a record should not hold is read as far as it can be', () => {
  const d = desk({
    coach: { active: true, bio: 42, place: ['x'], price30: -5, price60: '90000', extra: 'x' },
    slots: {
      ...SLOTS,
      'a.b': { start: at(17, 9), minutes: 60, status: 'open' },
      [id(17, 10)]: 'a time',
      [id(17, 11)]: { start: 'soon', minutes: 60, status: 'open' },
      [id(17, 12)]: { start: at(17, 12), minutes: 45, status: 'booked', price: -1 },
      [id(17, 13)]: { start: String(at(17, 13)), minutes: '30', status: 'open', price: '50000' },
    },
    bookings: {
      ...BOOKINGS,
      [id(16, 10)]: { playerId: 'a/b', note: 7 },
      [id(16, 12)]: 'somebody',
      [id(17, 12)]: { playerId: SARNAI, note: `  ${'ё'.repeat(400)}  ` },
      [id(18, 10)]: { playerId: OTHER, note: ['x'] },
    },
    changes: {
      ...CHANGES,
      [id(17, 12)]: { playerId: SARNAI, wantStart: 'tomorrow' },
      [id(21, 10)]: { playerId: OTHER, wantStart: -5 },
      [id(22, 10)]: { playerId: SARNAI, wantStart: String(at(23, 9)), note: 9 },
      [id(18, 10)]: 'a request',
    },
    programs: { ...PROGRAMS, 'a.b': program('Цэгтэй'), p_none: { title: '' }, p_word: 'a program' },
    enrollments: {
      p_begin: { [TEMUULEN]: 'asked', 'a.b': { label: 'x', price: 1, at: 1 }, [SARNAI]: { label: 7, price: '480000', at: 'then', note: ['x'] } },
      p_gone: { [OTHER]: { label: 'x', price: 1, at: 1 } },
      p_kids: 'everyone',
    },
  });
  assert.deepEqual(d.profile, { bio: '', place: '', price30: 0, price60: 90000 });
  // A key that cannot stand in an address, a time that is no record and one that says no moment are none.
  assert.deepEqual(d.days.find(day => day.day === '2026-05-17').times.map(r => [r.id, r.minutes, r.price, r.status]), [
    [id(17, 12), 60, 0, 'booked'], [id(17, 13), 30, 50000, 'open'],
  ]);
  // Who booked is told only where it can stand in an address; the lesson is one all the same.
  assert.deepEqual([rowAt(d, id(16, 10)).found, rowAt(d, id(16, 10)).playerId, rowAt(d, id(16, 10)).note, rowAt(d, id(16, 10)).want], [true, null, '', null]);
  assert.deepEqual([rowAt(d, id(16, 12)).found, rowAt(d, id(16, 12)).playerId], [false, null]);
  assert.equal(rowAt(d, id(18, 10)).note, '');
  // A note is cut to its length, a request counts where it names a moment.
  assert.equal(rowAt(d, id(17, 12)).note, 'ё'.repeat(MOST_NOTE));
  assert.equal(rowAt(d, id(17, 12)).want, null);
  assert.equal(rowAt(d, id(21, 10)).want, null);
  assert.deepEqual(rowAt(d, id(22, 10)).want, { start: at(23, 9), note: '' });
  assert.deepEqual(d.programs.map(p => p.id), ['p_begin', 'p_kids', 'p_draft']);
  assert.deepEqual(d.programs[0].asked, [{ playerId: SARNAI, label: '', price: 480000, note: '', at: 0 }]);
  assert.deepEqual(d.programs[1].asked, []);
  // Whoever the desk names, once each: nobody by a key that cannot stand in an address.
  assert.deepEqual(d.people, [TEMUULEN, SARNAI, OTHER]);
  // And nobody for a program that is no longer there, nor for a lesson that has begun.
  const few = desk({
    bookings: { [id(15, 13)]: { playerId: OTHER, bookedAt: 1 }, [id(16, 10)]: { playerId: 'a/b', bookedAt: 1 } },
    changes: null,
    enrollments: { p_begin: { 'a.b': { label: 'x', price: 1, at: 1 }, [SARNAI]: { label: 'x', price: 1, at: 1 } }, p_gone: { [OTHER]: { label: 'x', price: 1, at: 1 } } },
  });
  assert.deepEqual(few.people, [SARNAI]);
  assert.deepEqual(soundBookings('x'), {});
  assert.deepEqual(soundRequests(['x']), {});
  assert.deepEqual(soundAsked(null), {});
});

test('what is kept for a coach is read by itself as far as it can be', () => {
  // A booking: a record, under a key that can stand in an address; who booked only where that can too.
  assert.deepEqual(soundBookings({
    'a.b': { playerId: SARNAI }, constructor: { playerId: SARNAI }, s1: 'somebody', s2: { playerId: 'a/b', note: ' x ' }, s3: { playerId: SARNAI, note: 7 }, s4: null,
  }), { s2: { playerId: null, note: 'x' }, s3: { playerId: SARNAI, note: '' } });
  // A request: by a member who can be named, for a moment that is one.
  assert.deepEqual(soundRequests({
    'a.b': { playerId: SARNAI, wantStart: 5 }, s1: { playerId: 'a/b', wantStart: 5 }, s2: { playerId: SARNAI, wantStart: 0 }, s3: { playerId: SARNAI, wantStart: 5, note: ' n ' },
    s4: 'x', s5: { wantStart: 5 }, s6: { playerId: SARNAI, wantStart: String(at(23, 9)) },
  }), { s3: { playerId: SARNAI, wantStart: 5, note: 'n' }, s6: { playerId: SARNAI, wantStart: at(23, 9), note: '' } });
  // Requests to join: a program and a member each under a key that can stand in an address, a record each.
  assert.deepEqual(soundAsked({
    'a.b': { [SARNAI]: { label: 'x', price: 1, at: 1 } },
    p_1: {
      [SARNAI]: { label: `  ${'ц'.repeat(50)}`, price: -5, at: -1, note: ` ${'т'.repeat(400)}` },
      [OTHER]: { label: 7, price: 2e12, at: 9e15 },
      [TEMUULEN]: { label: 'Сард', price: '150000.4', at: String(at(12)), note: 'Оройн' },
      'a/b': { label: 'x', price: 1, at: 1 },
      [OFF]: 'asked',
    },
    p_2: {}, p_3: 'everyone', p_4: { 'a.b': { label: 'x', price: 1, at: 1 } },
  }), {
    p_1: [
      { playerId: TEMUULEN, label: 'Сард', price: 150000, note: 'Оройн', at: at(12) },
      { playerId: SARNAI, label: 'ц'.repeat(40), price: 0, note: 'т'.repeat(MOST_NOTE), at: 0 },
      { playerId: OTHER, label: '', price: 1e12, note: '', at: 0 },
    ],
  });
});

test('a time is a lesson where it says it is booked, whatever is kept beside it', () => {
  // Open, with a booking and a request still kept under its key: an open time, and nobody is named for it (V1).
  const d = desk({
    bookings: { [id(16, 11)]: { playerId: OTHER, bookedAt: 1, note: 'x' } }, changes: { [id(16, 11)]: { playerId: OTHER, wantStart: at(23, 9) } }, programs: null, enrollments: null,
  });
  assert.deepEqual(rowAt(d, id(16, 11)), { id: id(16, 11), start: at(16, 11), minutes: 30, price: 50000, status: 'open', found: false, playerId: null, note: '', want: null });
  // Booked as the times say, with no booking read for any: seven lessons, nobody to name, nothing waiting.
  assert.deepEqual([d.booked, d.waiting, d.people], [7, 0, []]);
  assert.deepEqual([v1(read({ bookings: null, changes: null })).booked, v1(read({ bookings: null, changes: null })).waiting], [7, 0]);
  // The coach's words are read to their own length, the place to its own.
  const long = desk({ coach: { ...COACH, bio: `  ${'я'.repeat(MOST_BIO + 100)}`, place: 'б'.repeat(MOST_PLACE + 100) } }).profile;
  assert.deepEqual([long.bio, long.place], ['я'.repeat(MOST_BIO), 'б'.repeat(MOST_PLACE)]);
});

test('every time of the coach\'s own is listed, however many there are — and none that began over an hour ago', () => {
  const many = Object.fromEntries(Array.from({ length: MOST_SLOTS + 150 }, (_, i) => slot(NOW + (i + 1) * 30 * MIN, 30)));
  const d = desk({ slots: { ...many, ...Object.fromEntries([slot(NOW - 61 * MIN), slot(NOW - 59 * MIN), slot(NOW)]) }, bookings: null, changes: null });
  assert.equal(rowsOf(d).length, MOST_SLOTS + 150);
  assert.equal(rowsOf(d)[0].start, NOW + 30 * MIN);
  // The key a read of the times starts from is an hour back: nothing the desk lists, and nothing in a lesson's way, lies before it.
  assert.equal(slotsFrom(NOW), slotId(NOW - HOUR));
});

test('the orders the database leaves open are set', () => {
  const twins = { [slotId(at(17, 9))]: { start: at(17, 9), minutes: 60, status: 'open' }, s_b: { start: at(17, 9), minutes: 30, status: 'open' }, s_a: { start: at(17, 9), minutes: 30, status: 'open' } };
  assert.deepEqual(desk({ slots: twins }).days[0].times.map(r => r.id), [slotId(at(17, 9)), 's_a', 's_b'].sort());
  const d = desk({
    programs: { p_b: program('Б', { createdAt: 5 }), p_a: program('А', { createdAt: 5 }), p_c: program('В', { createdAt: 9, active: false }), p_d: program('Г', { createdAt: 7 }) },
    enrollments: { p_a: { u_b: { label: 'x', price: 1, at: 5 }, u_a: { label: 'x', price: 1, at: 5 }, u_c: { label: 'x', price: 1, at: 9 } } },
  });
  // The published first, of those the newest, and of two made at one moment the earlier key.
  assert.deepEqual(d.programs.map(p => p.id), ['p_d', 'p_a', 'p_b', 'p_c']);
  assert.deepEqual(d.programs[1].asked.map(e => e.playerId), ['u_c', 'u_a', 'u_b']);
});

test('the desk changes nothing it is given', () => {
  // Every reading above was frozen; so are these.
  const r = deepFreeze(JSON.parse(JSON.stringify(read())));
  const before = JSON.stringify(r);
  coachDesk(r);
  openingOffer({ ...r, shape: deepFreeze({ date: dayKey(at(25)), from: '10:00', to: '12:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '', weeks: 2, days: [1, 3] }) });
  assert.equal(JSON.stringify(r), before);
});

// ---- A day's shape ----

test('the day a form starts from is V1\'s, and a shape kept on the phone is read soundly', () => {
  assert.deepEqual(DAY_SHAPE, { from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '' });
  assert.throws(() => { DAY_SHAPE.from = '09:00'; });
  assert.deepEqual(soundShape(null), DAY_SHAPE);
  assert.deepEqual(soundShape('x'), DAY_SHAPE);
  const kept = { from: '9:00', to: '18:30', minutes: 30, gap: 0, lunchFrom: '12:00', lunchTo: '13:00', date: '2026-05-16', weeks: 4 };
  assert.deepEqual(soundShape(kept), { from: '9:00', to: '18:30', minutes: 30, gap: 0, lunchFrom: '12:00', lunchTo: '13:00' });
  // Each part by itself: what is none of the form's is the form's own.
  assert.deepEqual(soundShape({ from: '25:00', to: 16, minutes: 45, gap: 7, lunchFrom: 'noon', lunchTo: '13:60' }), DAY_SHAPE);
  assert.deepEqual(soundShape({ ...kept, minutes: '30', gap: '0' }), { ...soundShape(kept), minutes: 60, gap: 10 });
  for (const gap of GAP_MINUTES) assert.equal(soundShape({ gap }).gap, gap);
  for (const minutes of SLOT_MINUTES) assert.equal(soundShape({ minutes }).minutes, minutes);
});

// ---- Opening times ----

const shapeOf = (more = {}) => ({ date: dayKey(at(25)), ...DAY_SHAPE, weeks: 0, days: [], ...more });
const offer = (more = {}, readings = {}) => openingOffer({ ...read(readings), shape: shapeOf(more) });

test('opening times: the times a shape comes to, at the coach\'s price for their length', () => {
  const out = offer();
  assert.equal(out.ok, true);
  // From ten to four, an hour each, ten minutes between: five lessons, the last ending at 15:40.
  assert.deepEqual(out.slots.map(s => [s.id, s.start, s.minutes, s.status, s.price, s.createdAt]), [10, 11, 12, 13, 14].map((h, i) => {
    const start = at(25, h, i * 10);
    return [slotId(start), start, 60, 'open', 80000, NOW];
  }));
  assert.deepEqual([out.past, out.overlap], [0, 0]);
  assert.equal(offer({ minutes: 30 }).slots[0].price, 50000);
  assert.equal(offer({}, { coach: { active: true } }).slots[0].price, 0);
});

test('opening times is V1\'s arithmetic, for every choice of weeks, rest and length, and at any hour', () => {
  const all = (r) => slotList(r.slots);
  let held = 0;
  for (const now of [NOW, at(16, 10, 5), at(18, 13, 59), at(18, 14)]) {
    for (const weeks of [0, ...REPEAT_WEEKS]) {
      for (const minutes of SLOT_MINUTES) {
        for (const gap of GAP_MINUTES) {
          for (const [date, from, to, lunchFrom, lunchTo, days] of [
            [dayKey(at(16)), '09:00', '18:00', '', '', [6]],
            [dayKey(at(16)), '09:00', '18:00', '12:00', '13:00', [1, 3, 6]],
            [dayKey(at(18)), '10:00', '16:00', '13:00', '13:30', [1]],
            [dayKey(at(18)), '08:00', '20:00', '', '', [0, 1, 2, 3, 4, 5, 6]],
          ]) {
            const r = read({ now });
            const mine = openingOffer({ ...r, shape: { date, from, to, minutes, gap, lunchFrom, lunchTo, weeks, days } });
            const theirs = newSlotsRepeat({
              from, to, minutes, gap, lunchFrom, lunchTo, date, price: priceOf(COACH, minutes), existing: all(r), days: weeks ? days : [], weeks: weeks || 1, now,
            });
            if (theirs.error) assert.deepEqual(mine, { ok: false, why: theirs.error });
            else if (!theirs.slots.length) assert.deepEqual(mine, { ok: false, why: 'none', past: theirs.past, overlap: theirs.overlap });
            else assert.deepEqual(mine, { ok: true, slots: theirs.slots, past: theirs.past, overlap: theirs.overlap });
            held += 1;
          }
        }
      }
    }
  }
  assert.equal(held, 4 * 8 * 2 * 6 * 4);
});

test('what is wrong with a shape is told as V1 tells it, in V1\'s order', () => {
  assert.deepEqual(offer({ weeks: 4, days: [] }), { ok: false, why: 'day' });
  assert.deepEqual(offer({ weeks: 4, days: [7, -1, 1.5, '1'] }), { ok: false, why: 'day' });
  assert.deepEqual(offer({ weeks: 4, days: 'Mon' }), { ok: false, why: 'day' });
  // A day repeated with no weekday is told before anything else about the shape.
  assert.deepEqual(offer({ weeks: 4, days: [], date: 'x' }), { ok: false, why: 'day' });
  assert.deepEqual(offer({ minutes: 45 }), { ok: false, why: 'minutes' });
  assert.deepEqual(offer({ date: '2026-02-31' }), { ok: false, why: 'time' });
  assert.deepEqual(offer({ date: undefined }), { ok: false, why: 'time' });
  assert.deepEqual(offer({ from: '25:00' }), { ok: false, why: 'time' });
  assert.deepEqual(offer({ from: '15:30' }), { ok: false, why: 'range' });
  assert.deepEqual(offer({ from: '00:00', to: '24:00', minutes: 30 }), { ok: false, why: 'many' });
  assert.deepEqual(offer({ lunchFrom: '12:00' }), { ok: false, why: 'lunch' });
  assert.deepEqual(offer({ lunchFrom: '13:00', lunchTo: '12:00' }), { ok: false, why: 'lunch' });
  // More than four hundred over the weeks.
  assert.deepEqual(offer({ from: '06:00', to: '22:00', minutes: 30, gap: 0, weeks: 12, days: [0, 1, 2, 3, 4, 5, 6] }), { ok: false, why: 'many' });
  assert.ok(MAX_REPEAT_SLOTS < 32 * 84);
  // Every time the shape names has begun, or lies across one the coach has.
  // (Nine and ten past ten: with ten minutes between, a third would end after twelve.)
  assert.deepEqual(offer({ date: dayKey(at(15)), from: '09:00', to: '12:00' }), { ok: false, why: 'none', past: 2, overlap: 0 });
  assert.deepEqual(offer({ date: dayKey(at(15)), from: '09:00', to: '12:00', gap: 0 }), { ok: false, why: 'none', past: 3, overlap: 0 });
  assert.deepEqual(offer({ date: dayKey(at(18)), from: '14:00', to: '15:00' }), { ok: false, why: 'none', past: 0, overlap: 1 });
  assert.deepEqual(offer({}, { coach: COACH_OFF }), { ok: false, why: 'not' });
  assert.deepEqual(openingOffer({ ...read(), shape: null }), { ok: false, why: 'not' });
  assert.deepEqual(openingOffer({ ...read({ now: NaN }), shape: shapeOf() }), { ok: false, why: 'not' });
});

test('a number of weeks or a rest that is none of V1\'s choices is the day once, with no rest', () => {
  for (const weeks of [5, 13, -1, 1.5, '4', null, undefined, NaN]) {
    assert.deepEqual(offer({ weeks, days: [1, 2, 3] }), offer({ weeks: 0 }), `weeks ${weeks}`);
  }
  for (const gap of [7, 120, -10, '10', null]) assert.deepEqual(offer({ gap }), offer({ gap: 0 }), `gap ${gap}`);
  // A weekday named twice is one weekday.
  assert.deepEqual(offer({ weeks: 2, days: [1, 1, 1] }), offer({ weeks: 2, days: [1] }));
  assert.equal(offer({ weeks: 2, days: [1] }).slots.length, 10);
});

test('a time that has begun by the clock handed in is left out, and one made is made at that moment', () => {
  const morning = { date: dayKey(at(17)), from: '10:00', to: '13:00', gap: 0 };
  assert.deepEqual(offer(morning, { now: at(17, 9, 59) }).slots.map(s => s.start), [at(17, 10), at(17, 11), at(17, 12)]);
  assert.deepEqual([offer(morning, { now: at(17, 10) }).slots.map(s => s.start), offer(morning, { now: at(17, 10) }).past], [[at(17, 11), at(17, 12)], 1]);
  assert.equal(offer(morning, { now: at(17, 10, 30) }).slots[0].createdAt, at(17, 10, 30));
});

test('times opened: V1\'s one write, and what was opened read back', async () => {
  const db = database(club());
  const out = await openTimes({ io: db.io, ...readOf(db), shape: shapeOf({ lunchFrom: '12:00', lunchTo: '13:00' }) });
  // Ten; ten past eleven would run into lunch, so on from one; ten past two; one at twenty past three would end after four.
  const starts = [at(25, 10), at(25, 13), at(25, 14, 10)];
  assert.deepEqual(out, { ok: true, opened: starts.map((start) => ({ id: slotId(start), start, minutes: 60, price: 80000 })), past: 0, overlap: 0 });
  assert.deepEqual(db.writes, [Object.fromEntries(starts.map((start) => [`coachSlots/${BAYAR}/${slotId(start)}`, { start, minutes: 60, status: 'open', price: 80000, createdAt: NOW }]))]);
  assert.deepEqual(db.notices, []);
});

test('what is opened, and what is said of it, is what V1\'s steps come to', async () => {
  const shapes = [
    shapeOf(),
    shapeOf({ date: dayKey(at(18)), from: '09:00', to: '18:00', minutes: 30, gap: 5, lunchFrom: '12:00', lunchTo: '13:00' }),
    shapeOf({ date: dayKey(at(16)), from: '09:00', to: '14:00', weeks: 3, days: [6, 1] }),
    shapeOf({ date: dayKey(at(15)), from: '09:00', to: '12:00' }),
    shapeOf({ weeks: 2, days: [] }),
    shapeOf({ to: '09:00' }),
    shapeOf({ lunchTo: '13:00' }),
  ];
  const said = [];
  for (const shape of shapes) {
    const mine = database(club());
    const theirs = database(club());
    const out = await openTimes({ io: mine.io, ...readOf(mine), shape });
    const told = await v1Open(theirs.io, { profile: COACH, all: slotList(SLOTS), me: BAYAR, ...shape, chips: shape.days, now: NOW });
    assert.deepEqual(mine.tree, theirs.tree);
    assert.deepEqual(mine.writes, theirs.writes);
    // What V1 says, from what the rule answered.
    const words = out.ok ? ['coOpened', out.opened.length, out.past + out.overlap]
      : { day: 'coNeedDay', time: 'coErrTime', range: 'coErrRange', many: 'coErrMany', lunch: 'coErrLunch', none: 'coNothingOpened', minutes: 'coErrTime' }[out.why];
    assert.deepEqual(words, told.toast);
    said.push(Array.isArray(words) ? words[0] : words);
  }
  assert.deepEqual(said, ['coOpened', 'coOpened', 'coOpened', 'coNothingOpened', 'coNeedDay', 'coErrRange', 'coErrLunch']);
});

test('nothing is opened that the database would not take, and a refusal is told as one', async () => {
  // A time the desk has not read stands where one would be opened: the database turns the whole write away.
  const db = database(club({ coachSlots: { [BAYAR]: { ...SLOTS, ...Object.fromEntries([slot(at(25, 10), 30, 'booked')]) } }, coachBookings: { [BAYAR]: { ...BOOKINGS, [id(25, 10)]: { playerId: OTHER, bookedAt: 1 } } } }));
  const stale = await openTimes({ io: db.io, ...readOf(db, { slots: SLOTS }), shape: shapeOf() });
  assert.deepEqual(stale, { ok: false, why: 'refused' });
  assert.equal(db.writes.length, 0);
  assert.equal(db.refused.length, 1);
  // Read as it stands, the time in the way is left out and the rest is opened.
  const fresh = await openTimes({ io: db.io, ...readOf(db), shape: shapeOf() });
  assert.deepEqual([fresh.ok, fresh.opened.map(s => s.start), fresh.overlap], [true, [at(25, 11, 10), at(25, 12, 20), at(25, 13, 30), at(25, 14, 40)], 1]);
  // What a shape cannot come to writes nothing at all.
  const none = database(club());
  for (const shape of [shapeOf({ weeks: 4 }), shapeOf({ minutes: 45 }), shapeOf({ date: 'x' }), shapeOf({ date: dayKey(at(15)), from: '09:00', to: '12:00' })]) {
    assert.equal((await openTimes({ io: none.io, ...readOf(none), shape })).ok, false);
  }
  assert.deepEqual([none.writes.length, none.refused.length], [0, 0]);
  const off = database(club({ coaches: { [BAYAR]: COACH_OFF } }));
  assert.deepEqual(await openTimes({ io: off.io, ...readOf(off), shape: shapeOf() }), { ok: false, why: 'not' });
  assert.deepEqual([off.writes.length, off.refused.length], [0, 0]);
});

// ---- A time taken back ----

test('an open time taken back: V1\'s write, and nobody is told', async () => {
  const mine = database(club());
  const theirs = database(club());
  assert.deepEqual(await removeTime({ io: mine.io, ...readOf(mine), slotId: id(16, 11) }), { ok: true });
  assert.deepEqual(await v1Remove(theirs.io, BAYAR, id(16, 11)), { toast: null });
  assert.deepEqual(mine.writes, [{ [`coachSlots/${BAYAR}/${id(16, 11)}`]: null }]);
  assert.deepEqual(mine.tree, theirs.tree);
  assert.deepEqual(mine.notices, []);
  // A time that says it is neither open nor booked can be taken back too.
  assert.deepEqual(await removeTime({ io: mine.io, ...readOf(mine), slotId: id(19, 11) }), { ok: true });
  assert.equal(valueAt(mine.tree, `coachSlots/${BAYAR}/${id(19, 11)}`), null);
});

test('a time is not taken back where the desk no longer offers it', async () => {
  const db = database(club());
  const take = (slotId, more = {}) => removeTime({ io: db.io, ...readOf(db), slotId, ...more });
  assert.deepEqual(await take(id(16, 10)), { ok: false, why: 'taken' });
  assert.deepEqual(await take(id(19, 9)), { ok: false, why: 'taken' });
  // Open as the time says, and a booking is kept for it all the same.
  assert.deepEqual(await take(id(16, 11), { bookings: { ...BOOKINGS, [id(16, 11)]: { playerId: OTHER, bookedAt: 1 } } }), { ok: false, why: 'taken' });
  assert.deepEqual(await take(id(16, 11), { bookings: { ...BOOKINGS, [id(16, 11)]: 'somebody' } }), { ok: false, why: 'taken' });
  assert.deepEqual(await take(id(17, 9)), { ok: false, why: 'gone' });
  assert.deepEqual(await take(id(16, 11), { now: at(16, 11) }), { ok: false, why: 'gone' });
  assert.deepEqual(await take('a/b'), { ok: false, why: 'gone' });
  assert.deepEqual(await take(undefined), { ok: false, why: 'gone' });
  assert.deepEqual(await take(id(16, 11), { coach: COACH_OFF }), { ok: false, why: 'not' });
  assert.deepEqual([db.writes.length, db.refused.length], [0, 0]);
  const shut = database(club(), { refuse: () => true });
  assert.deepEqual(await removeTime({ io: shut.io, ...readOf(shut), slotId: id(16, 11) }), { ok: false, why: 'refused' });
  assert.ok(valueAt(shut.tree, `coachSlots/${BAYAR}/${id(16, 11)}`));
});

// ---- A lesson cancelled by its coach ----

const cancelOf = (db, slot, more = {}) => cancelByCoach({ io: db.io, ...readOf(db), slotId: slot, shown: { playerId: BOOKINGS[slot]?.playerId ?? null }, notice: NOTICE, ...more });

test('a lesson cancelled by its coach: V1\'s one write — the time opens again — and the member is told', async () => {
  const db = database(club());
  assert.deepEqual(await cancelOf(db, id(16, 10)), { ok: true, told: true });
  assert.deepEqual(db.writes, [{
    [`coachBookings/${BAYAR}/${id(16, 10)}`]: null,
    [`playerLessons/${TEMUULEN}/${lessonKey(BAYAR, id(16, 10))}`]: null,
    [`coachChanges/${BAYAR}/${id(16, 10)}`]: null,
    [`coachSlots/${BAYAR}/${id(16, 10)}/status`]: 'open',
  }]);
  await settle();
  assert.deepEqual(db.notices, [{ to: TEMUULEN, notice: coachNotice(NOTICE.title, NOTICE.body) }]);
  assert.deepEqual(db.notices[0].notice, { type: 'tn_sched', kind: 'coach', title: NOTICE.title, body: NOTICE.body, link: '#/coaching' });
  const after = coachDesk(readOf(db));
  assert.deepEqual([rowAt(after, id(16, 10)).status, after.booked, after.waiting], ['open', 6, 3]);
});

test('a lesson with no booking to be found is only opened again, and nobody is told', async () => {
  const db = database(club());
  assert.deepEqual(await cancelOf(db, id(19, 9)), { ok: true, told: false });
  assert.deepEqual(db.writes, [{ [`coachSlots/${BAYAR}/${id(19, 9)}/status`]: 'open' }]);
  await settle();
  assert.deepEqual(db.notices, []);
});

test('what a cancel writes, and whom it tells, is what V1\'s steps come to', async () => {
  for (const slot of [id(16, 10), id(16, 12), id(18, 10), id(19, 9), id(20, 10), id(22, 10)]) {
    const mine = database(club());
    const theirs = database(club());
    const out = await cancelOf(mine, slot);
    const r = v1(read());
    const told = await v1Cancel(theirs.io, { all: r.all, bookings: BOOKINGS, me: BAYAR, id: slot });
    await settle();
    assert.deepEqual([out.ok, told.toast], [true, 'coCancelled']);
    assert.deepEqual(mine.tree, theirs.tree, slot);
    assert.deepEqual(mine.writes, theirs.writes);
    assert.deepEqual(mine.notices.map(n => n.to), theirs.notices.map(n => n.to));
  }
});

test('a lesson is not cancelled where it is no longer the lesson the coach was shown', async () => {
  const db = database(club());
  // Temuulen cancelled and Sarnai took the time while the coach looked at Temuulen's name.
  assert.deepEqual(await cancelOf(db, id(16, 10), { bookings: { ...BOOKINGS, [id(16, 10)]: { playerId: SARNAI, bookedAt: 2 } } }), { ok: false, why: 'changed' });
  assert.deepEqual(await cancelOf(db, id(19, 9), { shown: { playerId: OTHER } }), { ok: false, why: 'changed' });
  assert.deepEqual(await cancelOf(db, id(16, 10), { shown: { playerId: null } }), { ok: false, why: 'changed' });
  // Open again by now, begun, or never there.
  assert.deepEqual(await cancelOf(db, id(16, 11), { shown: { playerId: null } }), { ok: false, why: 'gone' });
  assert.deepEqual(await cancelOf(db, id(16, 10), { now: at(16, 10) }), { ok: false, why: 'gone' });
  assert.deepEqual(await cancelOf(db, id(17, 9)), { ok: false, why: 'gone' });
  // A booking that names nobody who can be reached: nothing of that member's can be written.
  const nameless = { bookings: { ...BOOKINGS, [id(16, 10)]: { playerId: 'a/b', bookedAt: 1 } }, shown: { playerId: null } };
  assert.deepEqual(await cancelOf(db, id(16, 10), nameless), { ok: false, why: 'not' });
  assert.deepEqual(await cancelOf(db, id(16, 10), { coach: COACH_OFF }), { ok: false, why: 'not' });
  assert.deepEqual(await cancelOf(db, id(16, 10), { shown: null }), { ok: false, why: 'not' });
  await settle();
  assert.deepEqual([db.writes.length, db.refused.length, db.notices.length], [0, 0, 0]);
});

test('a cancel the database turns down tells nobody; a notice that fails undoes nothing; none goes out with no heading', async () => {
  const shut = database(club(), { refuse: () => true });
  assert.deepEqual(await cancelOf(shut, id(16, 10)), { ok: false, why: 'refused' });
  await settle();
  assert.deepEqual(shut.notices, []);
  const mute = database(club());
  mute.io.sendNotice = () => { throw new Error('PERMISSION_DENIED'); };
  assert.deepEqual(await cancelOf(mute, id(16, 10)), { ok: true, told: true });
  const slow = database(club());
  slow.io.sendNotice = () => Promise.reject(new Error('offline'));
  assert.deepEqual(await cancelOf(slow, id(16, 12)), { ok: true, told: true });
  await settle();
  for (const notice of [null, undefined, { title: '', body: 'x' }, { title: '   ', body: 'x' }, { body: 'x' }]) {
    const db = database(club());
    assert.equal((await cancelOf(db, id(16, 10), { notice })).ok, true);
    await settle();
    assert.deepEqual(db.notices, []);
  }
});

// ---- A request to move a lesson ----

const SHOWN = (slot) => ({ playerId: CHANGES[slot]?.playerId ?? null, want: CHANGES[slot]?.wantStart ?? null });
const MOVED = { title: 'Хичээлийн цаг солигдлоо', body: 'Баярсайхан · 5-р сарын 16 · Бямба 10:00 → 5-р сарын 18 · Даваа 14:00' };
const grantOf = (db, slot, more = {}) => grantRequest({ io: db.io, ...readOf(db), slotId: slot, shown: SHOWN(slot), notice: MOVED, ...more });
const declineOf = (db, slot, more = {}) => declineRequest({ io: db.io, ...readOf(db), slotId: slot, shown: SHOWN(slot), notice: MOVED, ...more });

test('a request granted onto an open time: V1\'s one write — the old time opens, the new one is taken, what is in its way goes', async () => {
  const db = database(club());
  assert.deepEqual(await grantOf(db, id(16, 10)), { ok: true, start: at(18, 14), minutes: 60 });
  assert.deepEqual(db.writes, [{
    [`coachBookings/${BAYAR}/${id(16, 10)}`]: null,
    [`playerLessons/${TEMUULEN}/${lessonKey(BAYAR, id(16, 10))}`]: null,
    [`coachChanges/${BAYAR}/${id(16, 10)}`]: null,
    [`coachSlots/${BAYAR}/${id(16, 10)}/status`]: 'open',
    [`coachBookings/${BAYAR}/${id(18, 14)}`]: { playerId: TEMUULEN, bookedAt: NOW, movedFrom: id(16, 10), note: 'Драйвер цохилтоо засмаар байна' },
    [`playerLessons/${TEMUULEN}/${lessonKey(BAYAR, id(18, 14))}`]: { coachId: BAYAR, slotId: id(18, 14), start: at(18, 14), minutes: 60 },
    [`coachSlots/${BAYAR}/${id(18, 14)}/status`]: 'booked',
    // The half hour that began inside the lesson's new hour is withdrawn with it.
    [`coachSlots/${BAYAR}/${id(18, 14, 30)}`]: null,
  }]);
  await settle();
  assert.deepEqual(db.notices, [{ to: TEMUULEN, notice: coachNotice(MOVED.title, MOVED.body) }]);
  const after = coachDesk(readOf(db));
  assert.deepEqual([rowAt(after, id(16, 10)).status, rowAt(after, id(18, 14)).playerId, rowAt(after, id(18, 14)).note, rowAt(after, id(18, 14, 30))], ['open', TEMUULEN, 'Драйвер цохилтоо засмаар байна', undefined]);
});

test('a request granted for a moment with no time at it: a time is made for the lesson, at the old one\'s length and price', async () => {
  const db = database(club());
  assert.deepEqual(await grantOf(db, id(16, 12)), { ok: true, start: at(20, 9), minutes: 60 });
  assert.deepEqual(db.writes[0][`coachSlots/${BAYAR}/${id(20, 9)}`], { start: at(20, 9), minutes: 60, status: 'booked', price: 80000, createdAt: NOW });
  assert.deepEqual(db.writes[0][`coachBookings/${BAYAR}/${id(20, 9)}`], { playerId: SARNAI, bookedAt: NOW, movedFrom: id(16, 12) });
  assert.equal(db.writes[0][`coachSlots/${BAYAR}/${id(16, 12)}/status`], 'open');
});

test('a lesson moved to a moment inside its own hour: the old time goes, for the lesson still lies across it', async () => {
  const changes = { ...CHANGES, [id(16, 12)]: { playerId: SARNAI, wantStart: at(16, 12, 30), at: 1 } };
  const db = database(club({ coachChanges: { [BAYAR]: changes } }));
  assert.deepEqual(await grantOf(db, id(16, 12), { shown: { playerId: SARNAI, want: at(16, 12, 30) } }), { ok: true, start: at(16, 12, 30), minutes: 60 });
  assert.equal(db.writes[0][`coachSlots/${BAYAR}/${id(16, 12)}`], null);
  assert.equal(Object.hasOwn(db.writes[0], `coachSlots/${BAYAR}/${id(16, 12)}/status`), false);
  assert.equal(valueAt(db.tree, `coachSlots/${BAYAR}/${id(16, 12, 30)}/status`), 'booked');
});

test('a lesson moved onto an open time takes that time\'s length; and it is moved at a whole moment', async () => {
  // Sarnai's hour at twelve, asked onto the open half hour at eleven.
  const changes = { ...CHANGES, [id(16, 12)]: { playerId: SARNAI, wantStart: at(16, 11), at: 1 } };
  const mine = database(club({ coachChanges: { [BAYAR]: changes } }));
  const theirs = database(club({ coachChanges: { [BAYAR]: changes } }));
  const out = await grantOf(mine, id(16, 12), { shown: { playerId: SARNAI, want: at(16, 11) }, now: NOW + 0.4 });
  assert.deepEqual(out, { ok: true, start: at(16, 11), minutes: 30 });
  assert.deepEqual(valueAt(mine.tree, `playerLessons/${SARNAI}/${lessonKey(BAYAR, id(16, 11))}`), { coachId: BAYAR, slotId: id(16, 11), start: at(16, 11), minutes: 30 });
  assert.deepEqual(valueAt(mine.tree, `coachBookings/${BAYAR}/${id(16, 11)}`), { playerId: SARNAI, bookedAt: NOW, movedFrom: id(16, 12) });
  assert.equal(valueAt(mine.tree, `coachSlots/${BAYAR}/${id(16, 12)}/status`), 'open');
  // V1's steps come to the same.
  const r = v1(read({ changes }));
  await v1Answer(theirs.io, { all: r.all, bookings: BOOKINGS, wantOf: r.wantOf, me: BAYAR, id: id(16, 12), yes: true, now: NOW });
  assert.deepEqual(mine.tree, theirs.tree);
  // A time made for a lesson is made at a whole moment too.
  const made = database(club());
  await grantOf(made, id(16, 12), { now: NOW + 0.4 });
  assert.equal(valueAt(made.tree, `coachSlots/${BAYAR}/${id(20, 9)}/createdAt`), NOW);
});

test('a request is not granted where another lesson is in its way, where its moment has gone by, or where it is the lesson\'s own', async () => {
  const db = database(club());
  // Monday's ten o'clock lesson lies across half past ten.
  assert.deepEqual(await grantOf(db, id(21, 10)), { ok: false, why: 'busy' });
  // Asked for two o'clock today, and it is half past two by the database's clock: the lesson that began at one is no longer in its way, the moment itself is gone.
  assert.deepEqual(await grantOf(db, id(22, 10), { now: at(15, 14, 30) }), { ok: false, why: 'past' });
  // At half past one two o'clock is still to come — and today's lesson, which began at one, has not ended by then.
  assert.deepEqual(await grantOf(db, id(22, 10)), { ok: true, start: at(15, 14), minutes: 60 });
  const begun = database(club({ coachChanges: { [BAYAR]: { ...CHANGES, [id(22, 10)]: { playerId: SARNAI, wantStart: at(15, 13, 45), at: 1 } } } }));
  assert.deepEqual(await grantOf(begun, id(22, 10), { shown: { playerId: SARNAI, want: at(15, 13, 45) } }), { ok: false, why: 'busy' });
  const own = database(club({ coachChanges: { [BAYAR]: { ...CHANGES, [id(22, 10)]: { playerId: SARNAI, wantStart: at(22, 10), at: 1 } } } }));
  assert.deepEqual(await grantOf(own, id(22, 10), { shown: { playerId: SARNAI, want: at(22, 10) } }), { ok: false, why: 'same' });
  await settle();
  assert.deepEqual([db.writes.length, begun.writes.length + own.writes.length, begun.notices.length + own.notices.length], [1, 0, 0]);
});

test('what granting and turning down write, and whom they tell, is what V1\'s steps come to', async () => {
  const toasts = [];
  for (const yes of [true, false]) {
    for (const slot of Object.keys(CHANGES)) {
      const mine = database(club());
      const theirs = database(club());
      const r = v1(read());
      const out = yes ? await grantOf(mine, slot) : await declineOf(mine, slot);
      const told = await v1Answer(theirs.io, { all: r.all, bookings: BOOKINGS, wantOf: r.wantOf, me: BAYAR, id: slot, yes, now: NOW });
      await settle();
      assert.deepEqual(mine.tree, theirs.tree, `${slot} ${yes}`);
      assert.deepEqual(mine.writes, theirs.writes);
      assert.deepEqual(mine.notices.map(n => n.to), theirs.notices.map(n => n.to));
      // What V1 says, from what the rule answered.
      const words = out.ok ? (yes ? 'coChDone' : 'coChDeclined') : { busy: 'coChBusy', past: 'coChPast', same: 'coChPast', gone: null }[out.why];
      assert.equal(words, told.toast, `${slot} ${yes}`);
      toasts.push(words);
    }
  }
  assert.deepEqual(toasts, ['coChDone', 'coChDone', null, 'coChBusy', 'coChDone', 'coChDeclined', 'coChDeclined', null, 'coChDeclined', 'coChDeclined']);
});

test('a request turned down: V1\'s write — the request alone — and the member is told', async () => {
  const db = database(club());
  assert.deepEqual(await declineOf(db, id(16, 10)), { ok: true });
  assert.deepEqual(db.writes, [{ [`coachChanges/${BAYAR}/${id(16, 10)}`]: null }]);
  await settle();
  assert.deepEqual(db.notices, [{ to: TEMUULEN, notice: coachNotice(MOVED.title, MOVED.body) }]);
  const after = coachDesk(readOf(db));
  assert.deepEqual([rowAt(after, id(16, 10)).playerId, rowAt(after, id(16, 10)).want, after.waiting], [TEMUULEN, null, 3]);
});

test('a request is answered only while it is the request the coach was shown', async () => {
  const db = database(club());
  for (const answer of [grantOf, declineOf]) {
    // Taken back and asked again for another time while the coach looked at the first.
    const again = { changes: { ...CHANGES, [id(16, 10)]: { playerId: TEMUULEN, wantStart: at(18, 15), at: 2 } } };
    assert.deepEqual(await answer(db, id(16, 10), again), { ok: false, why: 'changed' });
    assert.deepEqual(await answer(db, id(16, 10), { shown: { playerId: SARNAI, want: at(18, 14) } }), { ok: false, why: 'changed' });
    assert.deepEqual(await answer(db, id(16, 10), { shown: { playerId: TEMUULEN } }), { ok: false, why: 'changed' });
    // Taken back; cancelled; begun; a request that is somebody else's; a lesson with none; a time that is none.
    assert.deepEqual(await answer(db, id(16, 10), { changes: null }), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, id(16, 10), { bookings: null }), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, id(16, 10), { now: at(16, 10) }), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, id(20, 10)), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, id(18, 10), { shown: { playerId: OTHER, want: at(19, 10) } }), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, 'a/b', { shown: { playerId: OTHER, want: at(19, 10) } }), { ok: false, why: 'gone' });
    assert.deepEqual(await answer(db, id(16, 10), { coach: COACH_OFF }), { ok: false, why: 'not' });
    assert.deepEqual(await answer(db, id(16, 10), { shown: undefined }), { ok: false, why: 'not' });
  }
  await settle();
  assert.deepEqual([db.writes.length, db.refused.length, db.notices.length], [0, 0, 0]);
  const shut = database(club(), { refuse: () => true });
  assert.deepEqual(await grantOf(shut, id(16, 10)), { ok: false, why: 'refused' });
  assert.deepEqual(await declineOf(shut, id(16, 10)), { ok: false, why: 'refused' });
  await settle();
  assert.deepEqual(shut.notices, []);
});

test('a time the desk had not read stands where a lesson would be moved to: the database turns the move away whole', async () => {
  // Booked a moment ago by another member; the desk's own reading still has it open.
  const tree = club();
  tree.coachSlots[BAYAR] = { ...SLOTS, [id(18, 14)]: { ...SLOTS[id(18, 14)], status: 'booked' } };
  tree.coachBookings[BAYAR] = { ...BOOKINGS, [id(18, 14)]: { playerId: OTHER, bookedAt: 2 } };
  const db = database(tree);
  assert.deepEqual(await grantOf(db, id(16, 10), { slots: SLOTS, bookings: BOOKINGS }), { ok: false, why: 'refused' });
  assert.equal(valueAt(db.tree, `coachBookings/${BAYAR}/${id(16, 10)}`).playerId, TEMUULEN);
  // Read as it stands, it is told as what it is.
  assert.deepEqual(await grantOf(db, id(16, 10)), { ok: false, why: 'busy' });
});

// ---- The coach's own words ----

test('the coach\'s own words saved: V1\'s five places, at the moment handed in', async () => {
  const mine = database(club());
  const theirs = database(club());
  const input = { bio: '  Шинэ танилцуулга.\nХоёр дахь мөр.  ', place: ' Sky Resort ', price30: '60000', price60: '95,000' };
  assert.deepEqual(await saveProfile({ io: mine.io, coach: COACH, coachId: BAYAR, input, now: NOW + 0.4 }), {
    ok: true, profile: { bio: 'Шинэ танилцуулга.\nХоёр дахь мөр.', place: 'Sky Resort', price30: 60000, price60: 95000 },
  });
  assert.deepEqual(await v1Save(theirs.io, BAYAR, input, NOW), { toast: 'coSaved' });
  assert.deepEqual(mine.writes, theirs.writes);
  assert.deepEqual(Object.keys(mine.writes[0]), ['bio', 'place', 'price30', 'price60', 'updatedAt'].map(k => `coaches/${BAYAR}/${k}`));
  // What an admin wrote of the coach stays.
  assert.deepEqual([valueAt(mine.tree, `coaches/${BAYAR}/active`), valueAt(mine.tree, `coaches/${BAYAR}/approvedBy`)], [true, 'admin_uid']);
  // Emptied, each is nothing and nought: no price is «ask the coach».
  const none = database(club());
  assert.deepEqual((await saveProfile({ io: none.io, coach: COACH, coachId: BAYAR, input: { bio: '', place: '', price30: '', price60: null }, now: NOW })).profile, { bio: '', place: '', price30: 0, price60: 0 });
});

test('a coach\'s words are cut to their lengths between two letters, and a price is held to its most', async () => {
  const db = database(club());
  const out = await saveProfile({
    io: db.io, coach: COACH, coachId: BAYAR, now: NOW,
    input: { bio: `${'я'.repeat(MOST_BIO - 1)}😀 цааш`, place: `  ${'б'.repeat(MOST_PLACE - 1)}😀`, price30: 99999999, price60: 'үнэгүй' },
  });
  assert.deepEqual(out.profile, { bio: 'я'.repeat(MOST_BIO - 1), place: 'б'.repeat(MOST_PLACE - 1), price30: 10000000, price60: 0 });
  assert.equal(db.refused.length, 0);
  assert.equal(ownWords(`${'я'.repeat(MOST_BIO - 2)}😀😀`, MOST_BIO), `${'я'.repeat(MOST_BIO - 2)}😀`);
  assert.equal(ownWords(`a\uD83Db`, 10), 'ab');
  assert.equal(ownWords('   ', 10), '');
  assert.equal(ownWords('  ab cd  ', 3), 'ab');
  assert.equal(ownWords('ab cd  ', 10), 'ab cd');
  assert.equal(ownWords(42, 10), '');
  // V1 cuts at the length wherever that falls: half a letter is left at the end.
  assert.notEqual(cleanProfile({ bio: `${'я'.repeat(MOST_BIO - 1)}😀` }).bio, 'я'.repeat(MOST_BIO - 1));
});

test('nothing is saved for a member who is no coach, and a refusal is told as one', async () => {
  const db = database(club());
  const input = { bio: 'x', place: 'y', price30: 1, price60: 2 };
  assert.deepEqual(await saveProfile({ io: db.io, coach: COACH_OFF, coachId: BAYAR, input, now: NOW }), { ok: false, why: 'not' });
  assert.deepEqual(await saveProfile({ io: db.io, coach: null, coachId: BAYAR, input, now: NOW }), { ok: false, why: 'not' });
  assert.deepEqual(await saveProfile({ io: db.io, coach: COACH, coachId: 'a/b', input, now: NOW }), { ok: false, why: 'not' });
  assert.deepEqual(await saveProfile({ io: db.io, coach: COACH, coachId: BAYAR, input: null, now: NOW }), { ok: false, why: 'not' });
  assert.deepEqual(await saveProfile({ io: db.io, coach: COACH, coachId: BAYAR, input, now: NaN }), { ok: false, why: 'not' });
  assert.deepEqual([db.writes.length, db.refused.length], [0, 0]);
  // Switched off a moment ago: the desk's reading says a coach still, the database says no.
  const off = database(club({ coaches: { [BAYAR]: COACH_OFF } }));
  assert.deepEqual(await saveProfile({ io: off.io, coach: COACH, coachId: BAYAR, input, now: NOW }), { ok: false, why: 'refused' });
  assert.equal(valueAt(off.tree, `coaches/${BAYAR}/bio`), null);
});

// ---- The coach's programs ----

const programsOf = (db, more = {}) => ({ io: db.io, ...readOf(db), ...more });

test('a program shown or hidden: V1\'s write, and nothing where it stands as asked already', async () => {
  const mine = database(club());
  const theirs = database(club());
  assert.deepEqual(await showProgram({ ...programsOf(mine, { now: NOW + 0.4 }), programId: 'p_begin', show: false }), { ok: true, active: false });
  await v1Toggle(theirs.io, BAYAR, 'p_begin', true, NOW);
  assert.deepEqual(mine.writes, [{ [`coachPrograms/${BAYAR}/p_begin/active`]: false, [`coachPrograms/${BAYAR}/p_begin/updatedAt`]: NOW }]);
  assert.deepEqual(mine.tree, theirs.tree);
  // The members who asked to join stay with it.
  assert.deepEqual(coachDesk(readOf(mine)).programs.map(p => [p.id, p.active, p.asked.length]), [['p_kids', true, 0], ['p_draft', false, 1], ['p_begin', false, 2]]);
  assert.deepEqual(await showProgram({ ...programsOf(mine), programId: 'p_draft', show: true }), { ok: true, active: true });
  assert.equal(valueAt(mine.tree, `coachPrograms/${BAYAR}/p_draft/active`), true);
  // Hidden already, on another phone: the press has what it asked for.
  assert.deepEqual(await showProgram({ ...programsOf(mine), programId: 'p_begin', show: false }), { ok: true, active: false });
  assert.deepEqual(await showProgram({ ...programsOf(mine), programId: 'p_kids', show: true }), { ok: true, active: true });
  assert.equal(mine.writes.length, 2);
  assert.deepEqual(mine.notices, []);
});

test('a program is not shown or hidden where the desk has none such', async () => {
  const db = database(club());
  assert.deepEqual(await showProgram({ ...programsOf(db), programId: 'p_gone', show: true }), { ok: false, why: 'gone' });
  assert.deepEqual(await showProgram({ ...programsOf(db), programId: 'a/b', show: true }), { ok: false, why: 'gone' });
  assert.deepEqual(await showProgram({ ...programsOf(db, { coach: COACH_OFF }), programId: 'p_begin', show: false }), { ok: false, why: 'not' });
  assert.deepEqual(await showProgram({ ...programsOf(db, { now: NaN }), programId: 'p_begin', show: false }), { ok: false, why: 'not' });
  // Anything but a yes is a no.
  assert.deepEqual(await showProgram({ ...programsOf(db), programId: 'p_draft', show: 'yes' }), { ok: true, active: false });
  assert.deepEqual([db.writes.length, db.refused.length], [0, 0]);
  const shut = database(club(), { refuse: () => true });
  assert.deepEqual(await showProgram({ ...programsOf(shut), programId: 'p_begin', show: false }), { ok: false, why: 'refused' });
});

const GONE = { title: 'Сургалт хаагдлаа', body: 'Анхан шатны багц сургалт' };

test('a program removed: V1\'s one write — itself, its poster, every request and each member\'s own entry — and each of them is told', async () => {
  const mine = database(club());
  const theirs = database(club());
  assert.deepEqual(await removeProgram({ ...programsOf(mine), programId: 'p_begin', notice: GONE }), { ok: true, told: 2 });
  assert.deepEqual(await v1Delete(theirs.io, { programs: PROGRAMS, asked: ASKED, me: BAYAR, id: 'p_begin' }), { toast: 'cpDeleted' });
  await settle();
  assert.deepEqual(mine.writes, [{
    [`coachPrograms/${BAYAR}/p_begin`]: null,
    [`coachPosters/${BAYAR}/p_begin`]: null,
    [`coachEnrollments/${BAYAR}/p_begin/${TEMUULEN}`]: null,
    [`playerPrograms/${TEMUULEN}/${enrollKey(BAYAR, 'p_begin')}`]: null,
    [`coachEnrollments/${BAYAR}/p_begin/${SARNAI}`]: null,
    [`playerPrograms/${SARNAI}/${enrollKey(BAYAR, 'p_begin')}`]: null,
  }]);
  assert.deepEqual(mine.tree, theirs.tree);
  assert.deepEqual(mine.notices.map(n => n.to).sort(), [SARNAI, TEMUULEN].sort());
  assert.deepEqual(mine.notices.map(n => n.to).sort(), theirs.notices.map(n => n.to).sort());
  assert.deepEqual(mine.notices[0].notice, coachNotice(GONE.title, GONE.body));
  // One nobody asked to join: itself and the place of its poster, and nobody to tell.
  assert.deepEqual(await removeProgram({ ...programsOf(mine), programId: 'p_kids', notice: GONE }), { ok: true, told: 0 });
  assert.deepEqual(mine.writes[1], { [`coachPrograms/${BAYAR}/p_kids`]: null, [`coachPosters/${BAYAR}/p_kids`]: null });
});

test('a program goes with every request that is kept at the press, and it is those members who are told', async () => {
  // Other asked a moment ago: the page the coach pressed on listed two, the desk's reading has three.
  const asked = { ...ASKED, p_begin: { ...ASKED.p_begin, [OTHER]: { option: '0', label: '10 хичээл', price: 1200000, at: at(15) } } };
  const tree = club({ coachEnrollments: { [BAYAR]: asked }, playerPrograms: joined(asked) });
  const db = database(tree);
  assert.deepEqual(await removeProgram({ ...programsOf(db), programId: 'p_begin', notice: GONE }), { ok: true, told: 3 });
  await settle();
  assert.deepEqual(db.notices.map(n => n.to).sort(), [OTHER, SARNAI, TEMUULEN].sort());
  assert.equal(valueAt(db.tree, `coachEnrollments/${BAYAR}/p_begin`), null);
  // With the reading the page was drawn from, the database turns the removal away whole: a request would be left.
  const stale = database(tree);
  assert.deepEqual(await removeProgram({ ...programsOf(stale, { enrollments: ASKED }), programId: 'p_begin', notice: GONE }), { ok: false, why: 'refused' });
  await settle();
  assert.deepEqual([stale.writes.length, stale.notices.length], [0, 0]);
  assert.ok(valueAt(stale.tree, `coachPrograms/${BAYAR}/p_begin`));
});

test('a program is not removed where the desk has none such, or where something among its requests cannot be removed from here', async () => {
  const db = database(club());
  const remove = (more = {}) => removeProgram({ ...programsOf(db), programId: 'p_begin', notice: GONE, ...more });
  assert.deepEqual(await remove({ programId: 'p_gone' }), { ok: false, why: 'gone' });
  assert.deepEqual(await remove({ programId: 'a/b' }), { ok: false, why: 'gone' });
  assert.deepEqual(await remove({ coach: COACH_OFF }), { ok: false, why: 'not' });
  // A request the desk does not list is kept all the same: one kept under a key that is none stops the removal.
  assert.deepEqual(await remove({ enrollments: { p_begin: { ...ASKED.p_begin, 'a.b': { label: 'x', price: 1, at: 1 } } } }), { ok: false, why: 'not' });
  assert.deepEqual(await remove({ enrollments: { p_begin: 'everyone' } }), { ok: false, why: 'not' });
  await settle();
  assert.deepEqual([db.writes.length, db.refused.length, db.notices.length], [0, 0, 0]);
  // One that is kept and is no record goes with the rest: the desk does not list it, the write names it.
  const odd = database(club());
  const out = await removeProgram({ ...programsOf(odd, { enrollments: { p_draft: { [OTHER]: 'asked' } } }), programId: 'p_draft', notice: GONE });
  assert.deepEqual(out, { ok: true, told: 1 });
  assert.equal(valueAt(odd.tree, `playerPrograms/${OTHER}/${enrollKey(BAYAR, 'p_draft')}`), null);
});

const DROPPED = { title: 'Сургалтын бүртгэл хасагдлаа', body: 'Анхан шатны багц сургалт' };

test('a member\'s request taken off a program: V1\'s write — the request and the member\'s own entry — and the member is told', async () => {
  const mine = database(club());
  const theirs = database(club());
  assert.deepEqual(await dropRequest({ ...programsOf(mine), programId: 'p_begin', playerId: TEMUULEN, notice: DROPPED }), { ok: true });
  assert.deepEqual(await v1Drop(theirs.io, { programs: PROGRAMS, me: BAYAR, id: 'p_begin', player: TEMUULEN }), { toast: 'cpDropped' });
  await settle();
  assert.deepEqual(mine.writes, [{
    [`coachEnrollments/${BAYAR}/p_begin/${TEMUULEN}`]: null,
    [`playerPrograms/${TEMUULEN}/${enrollKey(BAYAR, 'p_begin')}`]: null,
  }]);
  assert.deepEqual(mine.tree, theirs.tree);
  assert.deepEqual(mine.notices, [{ to: TEMUULEN, notice: coachNotice(DROPPED.title, DROPPED.body) }]);
  assert.deepEqual(coachDesk(readOf(mine)).programs[0].asked.map(e => e.playerId), [SARNAI]);
});

test('a request is not taken off where the desk has none such', async () => {
  const db = database(club());
  const drop = (more = {}) => dropRequest({ ...programsOf(db), programId: 'p_begin', playerId: TEMUULEN, notice: DROPPED, ...more });
  assert.deepEqual(await drop({ playerId: OTHER }), { ok: false, why: 'gone' });
  assert.deepEqual(await drop({ playerId: 'a/b' }), { ok: false, why: 'gone' });
  assert.deepEqual(await drop({ programId: 'p_gone' }), { ok: false, why: 'gone' });
  assert.deepEqual(await drop({ enrollments: null }), { ok: false, why: 'gone' });
  assert.deepEqual(await drop({ coach: COACH_OFF }), { ok: false, why: 'not' });
  await settle();
  assert.deepEqual([db.writes.length, db.refused.length, db.notices.length], [0, 0, 0]);
  const shut = database(club(), { refuse: () => true });
  assert.deepEqual(await dropRequest({ ...programsOf(shut), programId: 'p_begin', playerId: TEMUULEN, notice: DROPPED }), { ok: false, why: 'refused' });
  await settle();
  assert.deepEqual(shut.notices, []);
});

// ---- All of them ----

test('nobody is sent a notice about what they did themselves', async () => {
  // A coach cannot book their own time, and the database would not keep such a booking; were one there, they are not told of it.
  const tree = club();
  tree.coachBookings[BAYAR] = { ...BOOKINGS, [id(18, 10)]: { playerId: BAYAR, bookedAt: 1 } };
  tree.playerLessons[BAYAR] = { [lessonKey(BAYAR, id(18, 10))]: { coachId: BAYAR, slotId: id(18, 10), start: at(18, 10), minutes: 60 } };
  const db = database(tree);
  assert.deepEqual(await cancelByCoach({ io: db.io, ...readOf(db), slotId: id(18, 10), shown: { playerId: BAYAR }, notice: NOTICE }), { ok: true, told: false });
  await settle();
  assert.deepEqual(db.notices, []);
});

test('a coach\'s own request among a program\'s goes with the rest, and they are not told of it', async () => {
  const asked = { ...ASKED, p_begin: { ...ASKED.p_begin, [BAYAR]: { option: '0', label: '10 хичээл', price: 1200000, at: at(14) } } };
  const db = database(club({ coachEnrollments: { [BAYAR]: asked }, playerPrograms: joined(asked) }));
  assert.deepEqual(await removeProgram({ ...programsOf(db), programId: 'p_begin', notice: GONE }), { ok: true, told: 2 });
  await settle();
  assert.deepEqual(db.notices.map(n => n.to).sort(), [SARNAI, TEMUULEN].sort());
  assert.equal(valueAt(db.tree, `playerPrograms/${BAYAR}`), null);
  const one = database(club({ coachEnrollments: { [BAYAR]: asked }, playerPrograms: joined(asked) }));
  assert.deepEqual(await dropRequest({ ...programsOf(one), programId: 'p_begin', playerId: BAYAR, notice: DROPPED }), { ok: true });
  await settle();
  assert.deepEqual(one.notices, []);
});

test('what the changes are given is not changed', async () => {
  const db = database(club());
  const r = deepFreeze(JSON.parse(JSON.stringify(readOf(db))));
  const before = JSON.stringify(r);
  const shown = deepFreeze(SHOWN(id(16, 10)));
  await openTimes({ io: db.io, ...r, shape: deepFreeze(shapeOf()) });
  await removeTime({ io: db.io, ...r, slotId: id(16, 11) });
  await grantRequest({ io: db.io, ...r, slotId: id(16, 10), shown, notice: deepFreeze({ ...MOVED }) });
  await declineRequest({ io: db.io, ...r, slotId: id(16, 12), shown: deepFreeze(SHOWN(id(16, 12))), notice: MOVED });
  await cancelByCoach({ io: db.io, ...r, slotId: id(18, 10), shown: deepFreeze({ playerId: OTHER }), notice: NOTICE });
  await saveProfile({ io: db.io, coach: r.coach, coachId: BAYAR, input: deepFreeze({ bio: 'x', place: 'y', price30: 1, price60: 2 }), now: NOW });
  await showProgram({ io: db.io, ...r, programId: 'p_kids', show: false });
  await dropRequest({ io: db.io, ...r, programId: 'p_begin', playerId: SARNAI, notice: DROPPED });
  await removeProgram({ io: db.io, ...r, programId: 'p_draft', notice: GONE });
  await settle();
  assert.equal(JSON.stringify(r), before);
  assert.equal(db.writes.length, 9);
  assert.equal(db.refused.length, 0);
});
