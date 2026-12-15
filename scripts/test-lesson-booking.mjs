// packages/core/src/lesson-booking.js — a coach's own page, a lesson booked
// from it and a lesson moved to another time, apart from any screen. V1's
// page (src/coaching-page.js: renderCoach, bookDialog, changeDialog;
// src/store.js: bookCoachSlot, bookCoachSlots, moveCoachBooking,
// askCoachChange; src/app.js: coachNotify) still carries these rules inline,
// around the arithmetic of coaching.js and coaching-programs.js; the V2 app
// runs them from here. So this file keeps V1's own lines as they stood on
// 2026-12-10 — which coach has a page, which of their times are shown and
// which can be taken, the weeks of a series and what is sent for them, what
// a refusal is told as, when a lesson moves at once and when the coach is
// asked, and the notices — and holds the shared rules to them. The first
// test reads V1's three files and fails when one of those lines is no longer
// there: whoever changed it carries the change into the shared file, and
// into the lines kept here.
//
// Nothing here touches a database: a tree in memory stands in for it, with
// the few refusals of the database's that these writes can meet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CANCEL_MS, REPEAT_WEEKS, SLOT_MINUTES, applyWrites, bookingWrites, byDay, canPlayerCancel, changeRequestWrites, cleanNote, isCoach,
  lessonKey, momentOf, moveWrites, openSlots, priceOf, slotId, slotList, upcoming, weeklySeries,
} from '../packages/core/src/coaching.js';
import { fromPrice, optionList, programList } from '../packages/core/src/coaching-programs.js';
import { MOST_PROGRAMS, MOST_SLOTS, coachNotice, coachingHub, slotsFrom } from '../packages/core/src/member-coaching.js';
import {
  MOST_BIO, MOST_NOTE, bookLessons, bookingOffer, coachPage, lessonNote, lessonToMove, lostTime, moveLesson, moveOffer,
} from '../packages/core/src/lesson-booking.js';

// ---- V1's own lines, as its three files had them on 2026-12-10 ----

/** renderCoach: what it makes of what it read; null where it says «Ийм дасгалжуулагч олдсонгүй». */
function v1Coach({ coaches, coach, slotMap, programMap, coachId, me, now }) {
  if (!coach || !isCoach(coaches, coachId)) return null;
  const profile = coaches[coachId];
  const days = byDay(upcoming(slotList(slotMap), now));
  const free = new Set(openSlots(slotList(slotMap), now).map(s => s.id));
  const own = me.id === coachId;
  const programs = programList(programMap);
  return { profile, days, free, own, programs };
}

/** pricesText: the lengths a coach names a price for. */
const v1Prices = (profile) => SLOT_MINUTES.map(m => (priceOf(profile, m) ? [m, priceOf(profile, m)] : null)).filter(Boolean);

/** programCardHTML: a program's price line, as the word it is said with and the amount. */
function v1ProgramPrice(p) {
  const from = fromPrice(p);
  return from ? (optionList(p).length > 1 ? ['from', from] : ['one', from]) : ['ask', 0];
}

/** bookDialog: the series it lists, and what «Захиалах» hands the store. */
const v1Series = (all, slot, weeks, now) => weeklySeries(all, slot, weeks, now);
const v1Want = (series) => series.map(x => x.slot).filter(Boolean);

/** store.js, bookCoachSlot: the write, and what a refusal is told as. `now` stands for the phone's clock. */
async function v1BookCoachSlot(io, coachId, slot, playerId, note, now) {
  const taken = () => Object.assign(new Error('This slot was just taken'), { code: 'TAKEN' });
  try {
    await io.write(bookingWrites(coachId, slot, playerId, note, now));
  } catch (err) {
    // coachingReadOr: a read that cannot be made is nothing.
    const cur = await io.readSlot(coachId, slot.id).catch(() => null);
    if (!cur || cur.status !== 'open') throw taken();
    throw err;
  }
}

/** store.js, bookCoachSlots. */
async function v1BookCoachSlots(io, coachId, slots, playerId, note, now) {
  const booked = [];
  const missed = [];
  for (const slot of slots || []) {
    try { await v1BookCoachSlot(io, coachId, slot, playerId, note, now); booked.push(slot); } catch { missed.push(slot); }
  }
  return { booked, missed };
}

/** bookDialog, «Захиалах»: what the member is told, and what the coach is sent (the words by their keys). */
async function v1Book(io, { coachId, all, slot, weeks, me, note, now }) {
  const series = v1Series(all, slot, weeks, now);
  const { booked, missed } = await v1BookCoachSlots(io, coachId, v1Want(series), me, note, now);
  if (!booked.length) return { toast: 'coJustTaken', booked, missed };
  const lost = series.length - booked.length;
  io.notify(coachId, { title: 'coNtfBooked', first: booked[0].start, minutes: slot.minutes, n: booked.length });
  return { toast: series.length > 1 ? ['coBookedN', booked.length, lost] : 'coBooked', booked, missed };
}

/** changeDialog: what it offers when it opens. */
function v1ChangeOffer(slots, lesson, now) {
  return { free: byDay(openSlots(slots.filter(s => s.id !== lesson.slotId), now)), own: canPlayerCancel(lesson.start, now) };
}

/** changeDialog, the press: `picked` an open slot or null, `date` and `time` what was typed; `own` as the dialog had it when it opened. */
async function v1Change(io, { lesson, picked, date, time, own, me, note, now }) {
  const direct = !!picked && own;
  const want = picked ? picked.start : momentOf(date, time);
  if (!Number.isFinite(want)) return { toast: 'coMoveNeed' };
  if (!(want > now) || want === lesson.start) return { toast: 'coErrTime' };
  const taken = () => Object.assign(new Error('This slot was just taken'), { code: 'TAKEN' });
  try {
    if (direct) {
      // store.js, moveCoachBooking.
      try {
        await io.write(moveWrites(lesson.coachId, lesson.slotId, picked, me, note, now));
      } catch (err) {
        const cur = await io.readSlot(lesson.coachId, picked.id).catch(() => null);
        if (!cur || cur.status !== 'open') throw taken();
        throw err;
      }
    } else {
      // store.js, askCoachChange.
      await io.write(changeRequestWrites(lesson.coachId, lesson.slotId, me, want, note, now));
    }
  } catch (err) {
    return { toast: err?.code === 'TAKEN' ? 'coJustTaken' : 'coMoveFailed' };
  }
  io.notify(lesson.coachId, { title: direct ? 'coNtfMoved' : 'coNtfAsk', from: lesson.start, to: want, link: '#/coaching/me' });
  return { toast: direct ? 'coMoved' : 'coMoveSent' };
}

// ---- A club's coaching ----

// The phone's own clock, whatever zone the test runs in: 15 May 2026 is a Friday.
const at = (day, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const ME = 'u_1778000000000_me01';
const OTHER = 'u_1778000000009_other';
const BAYAR = 'u_1770000000001_bayar1';
const OFF = 'u_1770000000003_off003';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

const COACH = { active: true, bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 };
const COACH_OFF = { active: false, place: 'Sky Resort', price30: 40000, price60: 70000 };
const slot = (start, minutes = 60, status = 'open', price = 80000) => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(14, 10), 60, 'booked'),                  // yesterday's: kept by the database, read by nobody
  slot(at(15, 13), 60, 'open'),                    // began half an hour ago
  slot(at(15, 13, 30), 30, 'open', 50000),         // begins this moment: no longer to come
  slot(at(16, 10)), slot(at(16, 11)), slot(at(16, 12), 30, 'open', 50000),
  slot(at(17, 10)), slot(at(17, 11)),
  slot(at(18, 10), 60, 'booked'),                  // mine
  slot(at(19, 10)),
  slot(at(20, 9), 60, 'booked'),                   // somebody else's
  slot(at(20, 9, 30), 30, 'open', 50000),          // open, and across that lesson: not one to take
  slot(at(21, 10), 60, 'held'),                    // neither open nor booked
  // The Saturdays after the 16th, at ten:
  slot(at(23, 10)),                                // open
  slot(at(30, 10), 60, 'booked'),                  // somebody else's
  slot(at(37, 10), 30, 'open', 50000),             // 6 June: open, and half the length
  slot(at(44, 10), 60, 'open', 90000),             // 13 June: open, at another price
]);
const lesson = (coachId, start, minutes = 60) => [lessonKey(coachId, slotId(start)), { coachId, slotId: slotId(start), start, minutes }];
const LESSONS = Object.fromEntries([lesson(BAYAR, at(18, 10)), lesson(BAYAR, at(14, 10))]);
const program = (title, more = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
const PROGRAMS = {
  p_begin: program('Анхан шатны багц сургалт', { level: 'beginner', thumb: PIC, createdAt: at(10), options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }] }),
  p_kids: program('Хүүхдийн зуны сургалт', { createdAt: at(2), options: [{ label: 'Үнэ тохирно', price: 0 }] }),
  p_short: program('Богино тоглолт', { level: 'intermediate', createdAt: at(12), options: [{ label: '1 сар', price: 350000 }] }),
  p_draft: program('Ноорог', { active: false, createdAt: at(13) }),
};

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[COACH, COACH_OFF, SLOTS, LESSONS, PROGRAMS].forEach(deepFreeze);

/** The coach's page for the member, from the club above with whatever is put in its place. */
const page = (more = {}) => coachPage({ coach: COACH, hasMember: true, slots: SLOTS, programs: PROGRAMS, coachId: BAYAR, memberId: ME, now: NOW, ...more });
const ids = (list) => list.map(x => x.id);
const SAT = slotId(at(16, 10));
const time = (start, minutes = 60, price = 80000) => ({ id: slotId(start), start, minutes, price });

/**
 * A database in memory: the tree, every write and notice it was sent, and
 * the refusals these writes can meet — a time that is not open or has
 * begun, a lesson moved by its own player inside the twelve hours, a
 * request for a lesson that is not the member's. `clock` is the database's
 * own. `refuse` turns away every write it answers true for, whatever it is.
 */
function database(start, { clock = NOW, refuse = () => false, unreadable = false } = {}) {
  const db = { tree: JSON.parse(JSON.stringify(start)), writes: [], refused: [], notices: [], reads: [] };
  const valueAt = (path) => path.split('/').reduce((node, key) => (node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : null), db.tree);
  const why = (writes) => {
    for (const [path, value] of Object.entries(writes)) {
      const taking = /^coachBookings\/([^/]+)\/([^/]+)$/.exec(path);
      if (taking && value !== null) {
        const cur = valueAt(`coachSlots/${taking[1]}/${taking[2]}`);
        if (!cur || cur.status !== 'open') return 'not open';
        if (!(cur.start > clock)) return 'begun';
      }
      if (taking && value === null) {
        const cur = valueAt(`coachSlots/${taking[1]}/${taking[2]}`);
        if (!cur || !(cur.start - clock >= CANCEL_MS)) return 'inside the twelve hours';
      }
      const asking = /^coachChanges\/([^/]+)\/([^/]+)$/.exec(path);
      if (asking && value !== null) {
        const booking = valueAt(`coachBookings/${asking[1]}/${asking[2]}`);
        if (!booking || booking.playerId !== value.playerId) return 'not their lesson';
        if (!(value.wantStart > clock)) return 'a time gone by';
      }
    }
    return null;
  };
  db.io = {
    write: async (writes) => {
      const refusal = refuse(writes, db) ? 'switched to refuse' : why(writes);
      if (refusal) { db.refused.push({ writes, refusal }); throw Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' }); }
      db.writes.push(writes);
      db.tree = applyWrites(db.tree, writes);
    },
    readSlot: async (coachId, id) => {
      db.reads.push(`${coachId}/${id}`);
      if (unreadable) throw new Error('PERMISSION_DENIED');
      return valueAt(`coachSlots/${coachId}/${id}`);
    },
    sendNotice: (memberId, notice) => { db.notices.push({ to: memberId, notice }); },
    // V1's ctx.notify, which this file keeps by its keys.
    notify: (memberId, what) => { db.notices.push({ to: memberId, what }); },
  };
  return db;
}
/** The club as the database keeps it, with the member's Monday lesson booked. */
const club = (more = {}) => ({
  coaches: { [BAYAR]: COACH, [OFF]: COACH_OFF },
  coachSlots: { [BAYAR]: SLOTS },
  coachBookings: { [BAYAR]: { [slotId(at(18, 10))]: { playerId: ME, bookedAt: 1 }, [slotId(at(20, 9))]: { playerId: OTHER, bookedAt: 1 }, [slotId(at(30, 10))]: { playerId: OTHER, bookedAt: 1 } } },
  playerLessons: { [ME]: LESSONS },
  ...more,
});
/** A booking of the member's, with whatever is put in its place. */
const book = (db, more = {}) => bookLessons({
  io: db.io, coach: COACH, hasMember: true, coachId: BAYAR, memberId: ME, slots: SLOTS, slotId: SAT, weeks: 1, note: '', now: NOW,
  notice: booked => ({ title: 'Шинэ хичээлийн захиалга', body: `Тэмүүлэн · ${booked[0].start} · ${booked.length}` }),
  ...more,
});
const settle = () => new Promise(resolve => setImmediate(resolve));

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const file = (name) => flat(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'));
  const kept = {
    'coaching-page.js': [
      'const [coaches, coach, slotMap, programMap] = await Promise.all([ store.loadCoaches(), store.loadUserById(coachId), store.loadCoachSlots(coachId), store.loadCoachPrograms(coachId), ]);',
      'if (!coach || !isCoach(coaches, coachId)) {',
      'const days = byDay(upcoming(slotList(slotMap), now));',
      'const free = new Set(openSlots(slotList(slotMap), now).map(s => s.id));',
      'const own = me.id === coachId;',
      'const programs = programList(programMap);',
      "<button class=\"co-slot${free.has(s.id) ? '' : ' taken'}\" data-slot=\"${esc(s.id)}\" ${free.has(s.id) && !own ? '' : 'disabled'}>",
      "<b>${timeText(s.start)}</b><span>${free.has(s.id) ? `${minText(s.minutes)}${s.price ? ' · ' + money(s.price) : ''}` : t('coTaken')}</span>",
      "<div class=\"co-head-sub\">${esc([profile.place, pricesText(profile)].filter(Boolean).join(' · ') || t('coPriceAsk'))}</div>",
      "${profile.bio ? `<p class=\"co-bio\">${esc(profile.bio)}</p>` : ''}",
      "${programs.map(p => programCardHTML({ coachId, ...p }, null, ctx)).join('')}` : ''}",
      'if (slot) bookDialog(ctx, coachId, coach, slot, all);',
      "${REPEAT_WEEKS.filter(n => n > 1).map(n => `<option value=\"${n}\">${t('coSeriesWeekly').replace('{n}', n)}</option>`).join('')}",
      "<input type=\"text\" id=\"co-note\" maxlength=\"300\" placeholder=\"${esc(t('coNotePh'))}\" />",
      "<p class=\"co-pay-note\">${t('coPayNote')} ${t('coCancelRule').replace('{h}', CANCEL_HOURS)}</p>",
      'let series = weeklySeries(all, slot, 1);',
      "series = weeklySeries(all, slot, Number(modal.querySelector('#co-series').value) || 1);",
      'const want = series.map(x => x.slot).filter(Boolean);',
      "const { booked, missed } = await store.bookCoachSlots(coachId, want, me.id, modal.querySelector('#co-note').value);",
      "if (!booked.length) { ctx.showToast(t('coJustTaken'), 'error');",
      'const lost = series.length - booked.length;',
      "? t('coBookedN').replace('{n}', booked.length) + (lost ? ' ' + t('coMissedN').replace('{n}', lost) : '') : t('coBooked'), missed.length ? 'info' : 'success');",
      "ctx.notify(coachId, t('coNtfBooked'), `${nameOf(me)} · ${whenText(ctx, booked[0].start)} · ${minText(slot.minutes)}` + (booked.length > 1 ? ` · ${t('coSeriesNtf').replace('{n}', booked.length)}` : ''));",
      "location.hash = '#/coaching';",
      'const free = byDay(openSlots(slots.filter(s => s.id !== lesson.slotId), now));',
      'const own = canPlayerCancel(lesson.start, now);',
      'const direct = () => !!picked && own;',
      "const want = picked ? picked.start : momentOf($('#cm-date').value, $('#cm-time').value);",
      "if (!Number.isFinite(want)) { ctx.showToast(t('coMoveNeed'), 'error'); return; }",
      "if (!(want > Date.now()) || want === lesson.start) { ctx.showToast(t('coErrTime'), 'error'); return; }",
      'const line = `${nameOf(me)}: ${whenText(ctx, lesson.start)} → ${whenText(ctx, want)}`;',
      'if (direct()) await store.moveCoachBooking(lesson.coachId, lesson.slotId, picked, me.id, note);',
      'else await store.askCoachChange(lesson.coachId, lesson.slotId, me.id, want, note);',
      "ctx.showToast(t(err?.code === 'TAKEN' ? 'coJustTaken' : 'coMoveFailed'), 'error');",
      "ctx.showToast(t(direct() ? 'coMoved' : 'coMoveSent'), 'success');",
      "ctx.notify(lesson.coachId, t(direct() ? 'coNtfMoved' : 'coNtfAsk'), line, '#/coaching/me');",
    ],
    'store.js': [
      'await coachingWrite(bookingWrites(coachId, slot, playerId, note));',
      'const now = await coachingReadOr(`coachSlots/${coachId}/${slot.id}`, null);',
      "if (!now || now.status !== 'open') throw taken();",
      'try { await bookCoachSlot(coachId, slot, playerId, note); booked.push(slot); }',
      "catch (err) { console.warn('book slot:', err?.message || err); missed.push(slot); }",
      'await coachingWrite(moveWrites(coachId, fromId, toSlot, playerId, note));',
      'const now = await coachingReadOr(`coachSlots/${coachId}/${toSlot.id}`, null);',
      'await coachingWrite(changeRequestWrites(coachId, id, playerId, wantStart, note));',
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

// ---- A coach's page ----

test('the page: who the coach is, their programs, their times day by day and which can be taken', () => {
  assert.deepEqual(page(), {
    own: false,
    place: 'MT Bogd, driving range',
    prices: [{ minutes: 30, price: 50000 }, { minutes: 60, price: 80000 }],
    bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.',
    programs: [
      { coachId: BAYAR, id: 'p_short', title: 'Богино тоглолт', level: 'intermediate', thumb: null, price: { kind: 'one', amount: 350000 } },
      { coachId: BAYAR, id: 'p_begin', title: 'Анхан шатны багц сургалт', level: 'beginner', thumb: PIC, price: { kind: 'from', amount: 480000 } },
      { coachId: BAYAR, id: 'p_kids', title: 'Хүүхдийн зуны сургалт', level: 'all', thumb: null, price: { kind: 'ask', amount: 0 } },
    ],
    days: [
      { day: '2026-05-16', times: [{ ...time(at(16, 10)), free: true }, { ...time(at(16, 11)), free: true }, { ...time(at(16, 12), 30, 50000), free: true }] },
      { day: '2026-05-17', times: [{ ...time(at(17, 10)), free: true }, { ...time(at(17, 11)), free: true }] },
      // Booked — by the member, as it happens: the page does not say by whom.
      { day: '2026-05-18', times: [{ ...time(at(18, 10)), free: false }] },
      { day: '2026-05-19', times: [{ ...time(at(19, 10)), free: true }] },
      // Somebody's lesson, and an open half hour that lies across it.
      { day: '2026-05-20', times: [{ ...time(at(20, 9)), free: false }, { ...time(at(20, 9, 30), 30, 50000), free: false }] },
      // Neither open nor booked: there, and not to be taken.
      { day: '2026-05-21', times: [{ ...time(at(21, 10)), free: false }] },
      { day: '2026-05-23', times: [{ ...time(at(23, 10)), free: true }] },
      { day: '2026-05-30', times: [{ ...time(at(30, 10)), free: false }] },
      { day: '2026-06-06', times: [{ ...time(at(37, 10), 30, 50000), free: true }] },
      { day: '2026-06-13', times: [{ ...time(at(44, 10), 60, 90000), free: true }] },
    ],
  });
});

test('the page says what V1\'s lines say of the same coach, at any hour', () => {
  const sound = { ...SLOTS };
  delete sound[slotId(at(21, 10))];                                       // V1 reads a status as it is written; the rest is sound
  const worlds = [
    {}, { now: at(14, 9) }, { now: at(15, 13) - 1 }, { now: at(15, 13) }, { now: at(16, 10) - 1 }, { now: at(16, 10) },
    { now: at(20, 9) }, { now: at(30, 10) }, { now: at(44, 10) }, { now: at(50) },
    { coach: COACH_OFF }, { coach: null }, { hasMember: false }, { memberId: BAYAR },
    { coach: { active: true } }, { coach: { ...COACH, bio: '' } }, { slots: null }, { slots: {} }, { programs: null }, { programs: {} },
  ];
  for (const w of worlds) {
    const now = w.now ?? NOW;
    const coach = 'coach' in w ? w.coach : COACH;
    const slots = 'slots' in w ? w.slots : sound;
    const programs = 'programs' in w ? w.programs : PROGRAMS;
    const memberId = w.memberId ?? ME;
    const hasMember = w.hasMember ?? true;
    const told = JSON.stringify(w).slice(0, 80);
    const v1 = v1Coach({
      coaches: coach ? { [BAYAR]: coach } : {}, coach: hasMember ? { id: BAYAR } : null, slotMap: slots, programMap: programs, coachId: BAYAR,
      me: { id: memberId }, now,
    });
    // The app reads a coach's times from an hour back, as the database hands them over from a key on.
    const from = slotsFrom(now);
    const read = slots && Object.fromEntries(Object.entries(slots).filter(([id]) => id >= from));
    const v2 = coachPage({ coach, hasMember, slots: read, programs, coachId: BAYAR, memberId, now });
    assert.equal(v2 === null, v1 === null, told);
    if (!v1) continue;
    assert.equal(v2.own, v1.own, told);
    assert.equal(v2.place, v1.profile.place || '', told);
    assert.equal(v2.bio, v1.profile.bio || '', told);
    assert.deepEqual(v2.prices.map(p => [p.minutes, p.price]), v1Prices(v1.profile), told);
    assert.deepEqual(v2.days.map(d => [d.day, ids(d.times)]), v1.days.map(d => [d.day, ids(d.slots)]), told);
    v1.days.flatMap(d => d.slots).forEach((s, i) => {
      const mine = v2.days.flatMap(d => d.times)[i];
      assert.deepEqual([mine.start, mine.minutes, mine.price, mine.free], [s.start, s.minutes, s.price, v1.free.has(s.id)], told);
    });
    assert.deepEqual(ids(v2.programs), ids(v1.programs), told);
    v1.programs.forEach((p, i) => {
      const mine = v2.programs[i];
      assert.deepEqual([mine.title, mine.level, mine.thumb ?? null, mine.price.kind, mine.price.amount], [p.title, p.level, p.thumb ?? null, ...v1ProgramPrice(p)], told);
    });
  }
});

test('no page: a coach switched off, one with no member\'s record, a key that is none, a record that is none', () => {
  assert.equal(page({ coach: COACH_OFF }), null);
  assert.equal(page({ coach: { ...COACH, active: 'yes' } }), null);
  assert.equal(page({ hasMember: false }), null);
  assert.equal(page({ hasMember: 'yes' }), null);
  assert.equal(page({ coach: null }), null);
  assert.equal(page({ coach: 'a coach' }), null);
  assert.equal(page({ coach: [COACH] }), null);
  for (const coachId of ['', 'a/b', '../x', '__proto__', 'constructor', 7, null]) assert.equal(page({ coachId }), null, String(coachId));
});

test('a coach looking at their own page: the same page, marked as their own', () => {
  const own = page({ memberId: BAYAR });
  assert.equal(own.own, true);
  assert.deepEqual({ ...own, own: false }, page());
});

test('what a record should not hold is read as far as it can be', () => {
  const odd = page({
    coach: { active: true, place: 42, price30: '50000', price60: -80000, bio: { a: 1 } },
    slots: {
      ...Object.fromEntries([slot(at(16, 10), 45, 'open', -1), slot(at(16, 11), 30, 'held', 1e15), slot(at(18, 10), 60, 'booked', '80000')]),
      s_text: 'soon', s_null: null, s1: { start: 'tomorrow', minutes: 60, status: 'open' }, 'a b': { start: at(17, 10), minutes: 60, status: 'open' },
      [slotId(at(16, 12))]: { start: at(16, 12) },
    },
    programs: {
      p1: program('   '), p2: 'a program', p3: program('Зураг нь урт', { thumb: 'x'.repeat(200000), createdAt: 3, options: [{ label: 7, price: '100' }, null, { label: 'ok', price: 2e12 }] }),
      'a/b': program('Түлхүүр нь буруу'), p4: program('Түвшин нь буруу', { level: 'expert', createdAt: 'now' }),
    },
  });
  assert.deepEqual({ place: odd.place, prices: odd.prices, bio: odd.bio }, { place: '', prices: [{ minutes: 30, price: 50000 }], bio: '' });
  assert.deepEqual(odd.days, [
    { day: '2026-05-16', times: [
      // A length that is neither is sixty; an amount below nought is none; a status that is neither is not open.
      { id: slotId(at(16, 10)), start: at(16, 10), minutes: 60, price: 0, free: true },
      { id: slotId(at(16, 11)), start: at(16, 11), minutes: 30, price: 1e12, free: false },
      { id: slotId(at(16, 12)), start: at(16, 12), minutes: 60, price: 0, free: false },
    ] },
    { day: '2026-05-18', times: [{ id: slotId(at(18, 10)), start: at(18, 10), minutes: 60, price: 80000, free: false }] },
  ]);
  assert.deepEqual(odd.programs.map(p => [p.id, p.title, p.level, p.thumb, p.price]), [
    // A price is said no higher than a program's price may be (coaching-programs.js).
    ['p3', 'Зураг нь урт', 'all', null, { kind: 'one', amount: 100000000 }],
    ['p4', 'Түвшин нь буруу', 'all', null, { kind: 'ask', amount: 0 }],
  ]);
});

test('what a coach says of themselves is cut to its length, between two letters', () => {
  assert.equal(page({ coach: { ...COACH, bio: `  ${'я'.repeat(700)}  ` } }).bio, 'я'.repeat(MOST_BIO));
  assert.equal(page({ coach: { ...COACH, bio: '🏌️'.repeat(400) } }).bio.length <= MOST_BIO * 2, true);
  assert.equal(Array.from(page({ coach: { ...COACH, bio: '😀'.repeat(700) } }).bio).length, MOST_BIO);
  assert.equal(page({ coach: { ...COACH, bio: '   ' } }).bio, '');
  assert.equal(MOST_BIO, 600);
});

test('programs: the published ones, the newest first, the earlier key first of two made at one moment, sixty at most', () => {
  const same = { b: program('B', { createdAt: 5 }), a: program('A', { createdAt: 5 }), c: program('C', { createdAt: 9 }), d: program('D', { createdAt: 5, active: false }) };
  assert.deepEqual(ids(page({ programs: same }).programs), ['c', 'a', 'b']);
  const many = Object.fromEntries(Array.from({ length: MOST_PROGRAMS + 15 }, (_, i) => [`p${String(i).padStart(3, '0')}`, program(`P${i}`, { createdAt: i + 1 })]));
  const listed = page({ programs: many }).programs;
  assert.equal(listed.length, MOST_PROGRAMS);
  assert.equal(listed[0].id, `p${MOST_PROGRAMS + 14}`.replace(/^p(\d\d)$/, 'p0$1'));
  assert.equal(listed[MOST_PROGRAMS - 1].id, 'p015');
});

test('times: from an hour back, the soonest two thousand, and none that has begun', () => {
  const many = Object.fromEntries(Array.from({ length: MOST_SLOTS + 50 }, (_, i) => slot(at(16, 6) + i * 30 * MIN, 30)));
  const listed = page({ slots: many }).days.flatMap(d => d.times);
  assert.equal(listed.length, MOST_SLOTS);
  assert.equal(listed[0].start, at(16, 6));
  assert.equal(listed[MOST_SLOTS - 1].start, at(16, 6) + (MOST_SLOTS - 1) * 30 * MIN);
  // A lesson booked an hour ago and running still does not hide a time; one that began under an hour ago does.
  const running = Object.fromEntries([slot(NOW - 20 * MIN, 60, 'booked'), slot(NOW + 10 * MIN, 30), slot(NOW + 40 * MIN, 30)]);
  assert.deepEqual(page({ slots: running }).days.flatMap(d => d.times).map(t => [t.start - NOW, t.free]), [[10 * MIN, false], [40 * MIN, true]]);
  assert.deepEqual(page({ slots: Object.fromEntries([slot(NOW), slot(NOW + 1)]) }).days.flatMap(d => d.times).map(t => t.start), [NOW + 1]);
  // Two thousand that began over an hour ago are not among the two thousand that are read: the one to come is.
  const past = Array.from({ length: MOST_SLOTS }, (_, i) => slot(NOW - 61 * MIN - i * 1000, 30));
  assert.deepEqual(page({ slots: Object.fromEntries([...past, slot(at(16, 10))]) }).days.flatMap(d => d.times).map(t => t.start), [at(16, 10)]);
  assert.equal(bookingOffer({ slots: Object.fromEntries([...past, slot(at(16, 10))]), slotId: SAT, weeks: 1, now: NOW }).open, true);
});

test('the page changes nothing it is given', () => {
  // Every fixture is frozen: a write to one would have thrown above. Here, the same answer twice.
  assert.deepEqual(page(), page());
});

// ---- A note ----

test('a note: no space around it, three hundred at most as the database counts, cut between two letters', () => {
  assert.equal(lessonNote('  Драйвераа засмаар байна \n'), 'Драйвераа засмаар байна');
  assert.equal(lessonNote('a'.repeat(400)).length, MOST_NOTE);
  assert.equal(lessonNote(`${'a'.repeat(299)}😀b`), 'a'.repeat(299));            // the letter of two halves would be cut in two: left out
  assert.equal(lessonNote(`${'a'.repeat(298)}😀b`), `${'a'.repeat(298)}😀`);
  assert.equal(lessonNote('😀'.repeat(200)), '😀'.repeat(150));
  assert.equal(lessonNote(`${'a'.repeat(299)} b`), 'a'.repeat(299));              // not left ending in a space
  assert.equal(lessonNote(`${' '.repeat(10)}${'a'.repeat(300)}`), 'a'.repeat(300)); // the space in front takes none of the room
  assert.equal(lessonNote('a\uD83Db\uDE00c'), 'abc');                             // half a letter is none
  for (const v of [undefined, null, 7, {}, ['x'], true, '   ', '']) assert.equal(lessonNote(v), '', String(v));
  assert.equal(MOST_NOTE, 300);
  // What is sent passes through V1's own cut unchanged.
  for (const v of ['  x  ', 'a'.repeat(400), '😀'.repeat(200), `${'a'.repeat(299)}😀b`, 'мөр\nмөр']) assert.equal(cleanNote(lessonNote(v)), lessonNote(v));
});

// ---- Booking: what is offered ----

test('booking a time: the time, whether it is open, and the weeks of a series', () => {
  assert.deepEqual(bookingOffer({ slots: SLOTS, slotId: SAT, weeks: 1, now: NOW }), {
    time: time(at(16, 10)), open: true, weeks: 1, series: [{ start: at(16, 10), time: time(at(16, 10)) }],
  });
  assert.deepEqual(bookingOffer({ slots: SLOTS, slotId: SAT, weeks: 6, now: NOW }), {
    time: time(at(16, 10)), open: true, weeks: 6,
    series: [
      { start: at(16, 10), time: time(at(16, 10)) },
      { start: at(23, 10), time: time(at(23, 10)) },
      { start: at(30, 10), time: null },                                  // somebody's lesson
      { start: at(37, 10), time: null },                                  // open, and half the length
      { start: at(44, 10), time: time(at(44, 10), 60, 90000) },           // at its own price
      { start: at(51, 10), time: null },                                  // the coach has no time then
    ],
  });
});

test('the series is V1\'s, for every one of its choices of weeks and at any hour', () => {
  for (const now of [NOW, at(14, 9), at(16, 10) - 1, at(23, 9)]) {
    const all = slotList(Object.fromEntries(Object.entries(SLOTS).filter(([id]) => id >= slotsFrom(now) && id !== slotId(at(21, 10)))));
    for (const first of openSlots(all, now)) {
      for (const weeks of REPEAT_WEEKS) {
        const v1 = v1Series(all, first, weeks, now);
        const v2 = bookingOffer({ slots: SLOTS, slotId: first.id, weeks, now });
        assert.equal(v2.open, true);
        assert.deepEqual(v2.series.map(w => [w.start, w.time ? w.time.id : null]), v1.map(w => [w.start, w.slot ? w.slot.id : null]), `${first.id} × ${weeks}`);
      }
    }
  }
});

test('a number of weeks that is none of V1\'s choices is once', () => {
  for (const weeks of [0, -4, 5, 7, 13, 52, 2.5, '4', NaN, Infinity, null, undefined, {}, [4]]) {
    const offer = bookingOffer({ slots: SLOTS, slotId: SAT, weeks, now: NOW });
    assert.deepEqual([offer.weeks, offer.series.length], [1, 1], String(weeks));
  }
  assert.deepEqual(REPEAT_WEEKS, [1, 2, 3, 4, 6, 8, 12]);
  // A series that would run past the last moment a calendar has is none: the lesson is once, with no week that has no day.
  const END = 8.64e15;
  const last = Object.fromEntries([slot(END)]);
  for (const weeks of [2, 12]) {
    assert.deepEqual(bookingOffer({ slots: last, slotId: slotId(END), weeks, now: NOW }), { time: time(END), open: true, weeks: 1, series: [{ start: END, time: time(END) }] }, String(weeks));
  }
  // One whose every week a calendar still has is a series.
  const near = Object.fromEntries([slot(END - 8 * 24 * HOUR)]);
  assert.deepEqual(bookingOffer({ slots: near, slotId: slotId(END - 8 * 24 * HOUR), weeks: 2, now: NOW }).series.map(w => Number.isFinite(w.start)), [true, true]);
  assert.equal(bookingOffer({ slots: near, slotId: slotId(END - 8 * 24 * HOUR), weeks: 3, now: NOW }).weeks, 1);
});

test('a time that is not open is offered to nobody; one that is not to come is none', () => {
  for (const start of [at(18, 10), at(20, 9), at(20, 9, 30), at(21, 10), at(30, 10)]) {
    const offer = bookingOffer({ slots: SLOTS, slotId: slotId(start), weeks: 4, now: NOW });
    assert.equal(offer.open, false, String(start));
    assert.equal(offer.series[0].time, null);
  }
  for (const id of [slotId(at(14, 10)), slotId(at(15, 13)), slotId(at(15, 13, 30)), slotId(at(60, 10)), 's1', '', 'a/b', '__proto__', null, 7]) {
    assert.equal(bookingOffer({ slots: SLOTS, slotId: id, weeks: 1, now: NOW }), null, String(id));
  }
  assert.equal(bookingOffer({ slots: null, slotId: SAT, weeks: 1, now: NOW }), null);
});

test('a time that does not begin on a whole minute is still its own first week', () => {
  const odd = at(16, 10) + 30500;
  const slots = Object.fromEntries([slot(odd), slot(at(23, 10))]);
  const offer = bookingOffer({ slots, slotId: slotId(odd), weeks: 2, now: NOW });
  assert.deepEqual(offer.series, [{ start: odd, time: time(odd) }, { start: at(23, 10), time: time(at(23, 10)) }]);
  // V1 looks the first week up by the minute, and finds none.
  assert.equal(v1Series(slotList(slots), slotList(slots)[0], 2, NOW)[0].slot, null);
});

// ---- Booking: the write ----

test('a lesson booked: V1\'s write, and the coach is told once', async () => {
  const db = database(club());
  const out = await book(db, { note: '  Драйвер  ' });
  assert.deepEqual(out, { ok: true, booked: [time(at(16, 10))], missed: [] });
  assert.deepEqual(db.writes, [bookingWrites(BAYAR, { id: SAT, start: at(16, 10), minutes: 60 }, ME, 'Драйвер', NOW)]);
  assert.deepEqual(db.writes[0], {
    [`coachSlots/${BAYAR}/${SAT}/status`]: 'booked',
    [`coachBookings/${BAYAR}/${SAT}`]: { playerId: ME, bookedAt: NOW, note: 'Драйвер' },
    [`playerLessons/${ME}/${lessonKey(BAYAR, SAT)}`]: { coachId: BAYAR, slotId: SAT, start: at(16, 10), minutes: 60 },
  });
  await settle();
  assert.deepEqual(db.notices, [{ to: BAYAR, notice: coachNotice('Шинэ хичээлийн захиалга', `Тэмүүлэн · ${at(16, 10)} · 1`) }]);
  assert.equal(db.notices[0].notice.link, '#/coaching');
  assert.deepEqual(db.reads, []);
  // The note is cut here before V1's write cuts it: half a letter is never sent.
  const long = database(club());
  assert.equal((await book(long, { note: `${'a'.repeat(299)}😀b` })).ok, true);
  assert.equal(long.writes[0][`coachBookings/${BAYAR}/${SAT}`].note, 'a'.repeat(299));
});

test('a series: each week that has an open time is its own write, in order; the others are told as missed', async () => {
  const db = database(club());
  const out = await book(db, { weeks: 6 });
  assert.deepEqual(out, { ok: true, booked: [time(at(16, 10)), time(at(23, 10)), time(at(44, 10), 60, 90000)], missed: [at(30, 10), at(37, 10), at(51, 10)] });
  assert.deepEqual(db.writes, [at(16, 10), at(23, 10), at(44, 10)].map(start => bookingWrites(BAYAR, { id: slotId(start), start, minutes: 60 }, ME, '', NOW)));
  await settle();
  assert.deepEqual(db.notices.map(n => n.notice.body), [`Тэмүүлэн · ${at(16, 10)} · 3`]);
});

test('what is booked, and what the member and the coach are told, is what V1\'s steps come to — also when another member is quicker', async () => {
  const all = slotList(SLOTS);
  const first = all.find(s => s.id === SAT);
  // What happened since the page was read: nothing; the first week taken; a later week taken; every week taken.
  const since = [
    [], [at(16, 10)], [at(23, 10)], [at(16, 10), at(23, 10), at(44, 10)],
  ];
  for (const taken of since) {
    for (const weeks of REPEAT_WEEKS) {
      const start = club();
      for (const s of taken) {
        start.coachSlots[BAYAR] = { ...start.coachSlots[BAYAR], [slotId(s)]: { ...SLOTS[slotId(s)], status: 'booked' } };
        start.coachBookings[BAYAR] = { ...start.coachBookings[BAYAR], [slotId(s)]: { playerId: OTHER, bookedAt: 2 } };
      }
      const a = database(start);
      const b = database(start);
      const v1 = await v1Book(a.io, { coachId: BAYAR, all, slot: first, weeks, me: ME, note: 'x', now: NOW });
      const v2 = await book(b, { weeks, note: 'x', notice: booked => ({ title: 'coNtfBooked', body: JSON.stringify({ first: booked[0].start, minutes: 60, n: booked.length }) }) });
      await settle();
      const told = `${taken.length} taken, ${weeks} weeks`;
      assert.deepEqual(b.tree, a.tree, told);
      assert.deepEqual(b.writes, a.writes, told);
      if (v1.toast === 'coJustTaken') {
        assert.deepEqual(v2, { ok: false, why: 'taken' }, told);
        assert.deepEqual(b.notices, [], told);
        continue;
      }
      assert.deepEqual(ids(v2.booked), ids(v1.booked), told);
      // V1 counts as lost every week of the series that was not booked.
      if (Array.isArray(v1.toast)) assert.deepEqual([v2.booked.length, v2.missed.length], [v1.toast[1], v1.toast[2]], told);
      else assert.deepEqual(v2.missed, [], told);
      assert.deepEqual(b.notices.map(n => [n.to, n.notice.title, JSON.parse(n.notice.body)]), a.notices.map(n => [n.to, n.what.title, { first: n.what.first, minutes: n.what.minutes, n: n.what.n }]), told);
    }
  }
});

test('a week that is refused undoes none of the others', async () => {
  const db = database(club(), { refuse: writes => Object.hasOwn(writes, `coachBookings/${BAYAR}/${slotId(at(23, 10))}`) });
  const out = await book(db, { weeks: 6 });
  assert.deepEqual(out, { ok: true, booked: [time(at(16, 10)), time(at(44, 10), 60, 90000)], missed: [at(23, 10), at(30, 10), at(37, 10), at(51, 10)] });
  assert.equal(db.tree.coachSlots[BAYAR][SAT].status, 'booked');
  assert.equal(db.tree.coachSlots[BAYAR][slotId(at(23, 10))].status, 'open');
  assert.deepEqual(db.reads, []);                                         // something was booked: nothing is asked again
});

test('nothing is written where the page would not offer the booking', async () => {
  const no = async (more, why) => {
    const db = database(club());
    assert.deepEqual(await book(db, more), { ok: false, why }, JSON.stringify(more).slice(0, 60));
    assert.deepEqual([db.writes, db.refused, db.notices, db.reads], [[], [], [], []]);
  };
  await no({ memberId: BAYAR }, 'not');                                   // nobody is booked with themselves
  await no({ coach: COACH_OFF }, 'not');                                  // switched off since the page was drawn
  await no({ coach: null }, 'not');
  await no({ hasMember: false }, 'not');
  for (const coachId of ['', 'a/b', '__proto__', null]) await no({ coachId }, 'not');
  for (const memberId of ['', 'a/b', '__proto__', null, undefined]) await no({ memberId }, 'not');
  for (const now of [NaN, Infinity, undefined, null, '5']) await no({ now }, 'not');
  await no({ slotId: slotId(at(18, 10)) }, 'taken');                      // booked as the page reads it
  await no({ slotId: slotId(at(20, 9, 30)) }, 'taken');                   // across somebody's lesson
  await no({ slotId: slotId(at(21, 10)) }, 'taken');
  await no({ slotId: slotId(at(15, 13)) }, 'gone');                       // begun
  await no({ slotId: slotId(at(60, 10)) }, 'gone');                       // no such time
  await no({ slotId: SAT, now: at(16, 10) }, 'gone');                     // it begins this moment
  await no({ slots: null }, 'gone');
});

test('nothing booked: why, as far as the database says when it is asked again', async () => {
  // Another member took the time a moment before.
  let db = database(club({ coachSlots: { [BAYAR]: { ...SLOTS, [SAT]: { ...SLOTS[SAT], status: 'booked' } } } }));
  assert.deepEqual(await book(db), { ok: false, why: 'taken' });
  assert.deepEqual(db.reads, [`${BAYAR}/${SAT}`]);
  // The coach withdrew it.
  const without = { ...SLOTS };
  delete without[SAT];
  db = database(club({ coachSlots: { [BAYAR]: without } }));
  assert.deepEqual(await book(db), { ok: false, why: 'gone' });
  // It is open still: the write itself was turned down.
  db = database(club(), { refuse: () => true });
  assert.deepEqual(await book(db), { ok: false, why: 'refused' });
  assert.equal(db.refused.length, 1);
  // It cannot be read: nothing is known, and nothing is said of anybody taking it.
  db = database(club(), { refuse: () => true, unreadable: true });
  assert.deepEqual(await book(db), { ok: false, why: 'refused' });
  // A record there that is no record.
  db = database(club(), { refuse: () => true });
  db.io.readSlot = async () => 'open';
  assert.deepEqual(await book(db), { ok: false, why: 'taken' });
  // Read back as nothing at all: it is no longer there.
  db = database(club(), { refuse: () => true });
  db.io.readSlot = async () => undefined;
  assert.deepEqual(await book(db), { ok: false, why: 'gone' });
  // There, and neither open nor booked: not one to take (V1 says taken of any time that is not open).
  db = database(club(), { refuse: () => true });
  db.io.readSlot = async () => ({ ...SLOTS[SAT], status: 'held' });
  assert.deepEqual(await book(db), { ok: false, why: 'taken' });
  for (const d of [db]) { await settle(); assert.deepEqual(d.notices, []); }
});

test('a series of which nothing was booked asks after the time that was pressed, once', async () => {
  const db = database(club(), { refuse: () => true });
  assert.deepEqual(await book(db, { weeks: 12 }), { ok: false, why: 'refused' });
  assert.equal(db.refused.length, 3);
  assert.deepEqual(db.reads, [`${BAYAR}/${SAT}`]);
});

test('the notice: what the caller makes of what was booked; none with no heading; one that fails undoes nothing', async () => {
  let db = database(club());
  assert.equal((await book(db, { notice: () => ({ title: '   ', body: 'x' }) })).ok, true);
  await settle();
  assert.deepEqual(db.notices, []);
  db = database(club());
  assert.equal((await book(db, { notice: () => null })).ok, true);
  assert.equal((await book(database(club()), { notice: undefined })).ok, true);
  db = database(club());
  assert.equal((await book(db, { notice: () => { throw new Error('no words'); } })).ok, true);
  db = database(club());
  db.io.sendNotice = () => Promise.reject(new Error('refused'));
  assert.deepEqual(await book(db), { ok: true, booked: [time(at(16, 10))], missed: [] });
  db = database(club());
  db.io.sendNotice = () => { throw new Error('refused'); };
  assert.deepEqual(await book(db), { ok: true, booked: [time(at(16, 10))], missed: [] });
  await settle();
  // Its words are held to their length.
  db = database(club());
  await book(db, { notice: () => ({ title: 'т'.repeat(500), body: 'б'.repeat(500) }) });
  await settle();
  assert.deepEqual([db.notices[0].notice.title.length, db.notices[0].notice.body.length], [200, 200]);
});

test('the moment a booking is made is the clock\'s that was handed in', async () => {
  const db = database(club(), { clock: NOW + 2 * HOUR });
  await book(db, { now: NOW + 2 * HOUR });
  assert.equal(db.tree.coachBookings[BAYAR][SAT].bookedAt, NOW + 2 * HOUR);
});

// ---- Moving: the lesson, and what is offered ----

const MON = slotId(at(18, 10));
const myLesson = (more = {}) => lessonToMove({ lessons: LESSONS, slots: SLOTS, change: null, coachId: BAYAR, slotId: MON, now: NOW, ...more });

test('the lesson to move is the lesson the coaching page lists', () => {
  const change = { playerId: ME, wantStart: at(19, 10), at: 5 };
  for (const now of [NOW, at(17, 22) - 1, at(17, 22), at(18, 10) - 1]) {
    for (const ask of [null, change]) {
      const hub = coachingHub({
        coaches: { [BAYAR]: COACH }, slots: { [BAYAR]: SLOTS }, lessons: LESSONS, changes: { [lessonKey(BAYAR, MON)]: ask }, programs: null, joined: null,
        memberId: ME, isMember: () => true, nameOf: () => '', now,
      });
      assert.deepEqual(myLesson({ now, change: ask }), hub.lessons.find(l => l.key === lessonKey(BAYAR, MON)));
    }
  }
  assert.deepEqual(myLesson(), {
    key: lessonKey(BAYAR, MON), coachId: BAYAR, slotId: MON, start: at(18, 10), minutes: 60, price: 80000, gone: false, want: null, mayCancel: true,
  });
});

test('no lesson to move: one that has begun, one the list does not have, an entry that names another coach or time', () => {
  assert.equal(myLesson({ now: at(18, 10) }), null);
  assert.equal(myLesson({ slotId: slotId(at(16, 10)) }), null);
  assert.equal(myLesson({ slotId: slotId(at(14, 10)) }), null);            // yesterday's
  assert.equal(myLesson({ lessons: null }), null);
  assert.equal(myLesson({ lessons: 'lessons' }), null);
  const key = lessonKey(BAYAR, MON);
  assert.equal(myLesson({ lessons: { [key]: { ...LESSONS[key], coachId: OFF } } }), null);
  assert.equal(myLesson({ lessons: { [key]: { ...LESSONS[key], slotId: 's1' } } }), null);
  assert.equal(myLesson({ lessons: { [key]: 'a lesson' } }), null);
  for (const coachId of ['', 'a/b', '__proto__', null]) assert.equal(myLesson({ coachId }), null);
  for (const id of ['', 'a/b', '__proto__', null]) assert.equal(myLesson({ slotId: id }), null);
  // Not even where the list has an entry under such a key that names it.
  const kept = (coachId, id) => Object.defineProperty({}, lessonKey(coachId, id), { value: { coachId, slotId: id, start: at(18, 10), minutes: 60 }, enumerable: true });
  for (const coachId of ['', 'a/b', '__proto__']) {
    assert.equal(lessonToMove({ lessons: kept(coachId, MON), slots: SLOTS, change: null, coachId, slotId: MON, now: NOW }), null, `coach «${coachId}»`);
  }
  for (const id of ['', 'a/b', '__proto__']) {
    assert.equal(lessonToMove({ lessons: kept(BAYAR, id), slots: SLOTS, change: null, coachId: BAYAR, slotId: id, now: NOW }), null, `time «${id}»`);
  }
  // A key every object answers to is no lesson's.
  assert.equal(lessonToMove({ lessons: { ['__proto__']: { coachId: '_', slotId: 'proto__', start: at(18, 10), minutes: 60 } }, slots: SLOTS, change: null, coachId: '_', slotId: 'proto__', now: NOW }), null);
});

test('a lesson whose time the coach withdrew is told as gone, and one with a request names what it asks for', () => {
  const without = { ...SLOTS };
  delete without[MON];
  assert.deepEqual([myLesson({ slots: without }).gone, myLesson({ slots: without }).mayCancel], [true, false]);
  assert.equal(myLesson({ change: { playerId: ME, wantStart: at(19, 10), at: 5 } }).want, at(19, 10));
  assert.equal(myLesson({ change: { playerId: ME, wantStart: 'next week', at: 5 } }).want, null);
});

test('moving offers V1\'s open times and V1\'s say on whether it is at once, at any hour', () => {
  for (const now of [NOW, at(16, 10) - 1, at(16, 10), at(17, 22) - 1, at(17, 22), at(18, 9)]) {
    const mine = myLesson({ now });
    const all = slotList(Object.fromEntries(Object.entries(SLOTS).filter(([id]) => id >= slotsFrom(now) && id !== slotId(at(21, 10)))));
    const v1 = v1ChangeOffer(all, mine, now);
    const v2 = moveOffer({ slots: SLOTS, lesson: mine, now });
    assert.equal(v2.direct, v1.own, String(now));
    assert.deepEqual(v2.days.map(d => [d.day, ids(d.times)]), v1.free.map(d => [d.day, ids(d.slots)]), String(now));
  }
  // Twelve hours before the lesson, to the millisecond.
  assert.equal(moveOffer({ slots: SLOTS, lesson: myLesson(), now: at(17, 22) }).direct, true);
  assert.equal(moveOffer({ slots: SLOTS, lesson: myLesson(), now: at(17, 22) + 1 }).direct, false);
});

test('a time that lies across the lesson\'s own alone is one to move it to', () => {
  const slots = Object.fromEntries([slot(at(18, 10), 60, 'booked'), slot(at(18, 10, 30), 30), slot(at(20, 9), 60, 'booked'), slot(at(20, 9, 30), 30)]);
  const mine = myLesson({ slots });
  assert.deepEqual(moveOffer({ slots, lesson: mine, now: NOW }).days, [{ day: '2026-05-18', times: [time(at(18, 10, 30), 30)] }]);
});

test('a time that is not one to take: taken where it is still to come, gone where it is not', () => {
  const lost = (start, more = {}) => lostTime({ slots: SLOTS, slotId: slotId(start), now: NOW, ...more });
  assert.equal(lost(at(20, 9)), 'taken');                                  // somebody's lesson
  assert.equal(lost(at(20, 9, 30)), 'taken');                              // open, across that lesson
  assert.equal(lost(at(21, 10)), 'taken');                                 // neither open nor booked
  assert.equal(lost(at(18, 10)), 'taken');                                 // the member's own
  assert.equal(lost(at(15, 13)), 'gone');                                  // begun
  assert.equal(lost(at(15, 13, 30)), 'gone');                              // begins this moment
  assert.equal(lost(at(14, 10)), 'gone');                                  // long past
  assert.equal(lost(at(60, 10)), 'gone');                                  // never there
  for (const slotId of ['', 'a/b', '__proto__', null, undefined, 7]) assert.equal(lostTime({ slots: SLOTS, slotId, now: NOW }), 'gone', String(slotId));
  for (const slots of [null, undefined, 'x', 7, []]) assert.equal(lostTime({ slots, slotId: SAT, now: NOW }), 'gone', String(slots));
  // It is the same say as a booking's and a move's: a time booking offers to nobody is taken, one it does not know is gone.
  for (const [id] of Object.entries(SLOTS)) {
    const offer = bookingOffer({ slots: SLOTS, slotId: id, weeks: 1, now: NOW });
    if (!offer) assert.equal(lostTime({ slots: SLOTS, slotId: id, now: NOW }), 'gone', id);
    else if (!offer.open) assert.equal(lostTime({ slots: SLOTS, slotId: id, now: NOW }), 'taken', id);
  }
  // It is asked only of a time that is not one to take, and does not look whether it is: to come is all it tells apart.
  assert.equal(lost(at(16, 10), { now: at(16, 10) - 1 }), 'taken');
  assert.equal(lost(at(16, 10), { now: at(16, 10) }), 'gone');
});

// ---- Moving: the write ----

/** A move of the member's Monday lesson, with whatever is put in its place. */
const move = (db, more = {}) => moveLesson({
  io: db.io, lesson: myLesson(), memberId: ME, slots: SLOTS, to: { slotId: slotId(at(19, 10)) }, as: 'move', note: '', now: NOW,
  notice: (did, start) => ({ title: did === 'moved' ? 'Хичээлийн цаг солигдлоо' : 'Цаг солих хүсэлт', body: `Тэмүүлэн: ${at(18, 10)} → ${start}` }),
  ...more,
});

test('a lesson moved at once: V1\'s one write — the old time opens, the new one is taken — and the coach is told', async () => {
  const db = database(club());
  const out = await move(db, { note: ' Ажилтай ' });
  assert.deepEqual(out, { ok: true, did: 'moved', start: at(19, 10), minutes: 60, price: 80000 });
  const to = slotId(at(19, 10));
  assert.deepEqual(db.writes, [moveWrites(BAYAR, MON, { id: to, start: at(19, 10), minutes: 60 }, ME, 'Ажилтай', NOW)]);
  assert.deepEqual(db.writes[0], {
    [`coachBookings/${BAYAR}/${MON}`]: null,
    [`playerLessons/${ME}/${lessonKey(BAYAR, MON)}`]: null,
    [`coachChanges/${BAYAR}/${MON}`]: null,
    [`coachSlots/${BAYAR}/${MON}/status`]: 'open',
    [`coachSlots/${BAYAR}/${to}/status`]: 'booked',
    [`coachBookings/${BAYAR}/${to}`]: { playerId: ME, bookedAt: NOW, note: 'Ажилтай' },
    [`playerLessons/${ME}/${lessonKey(BAYAR, to)}`]: { coachId: BAYAR, slotId: to, start: at(19, 10), minutes: 60 },
  });
  await settle();
  assert.deepEqual(db.notices, [{ to: BAYAR, notice: coachNotice('Хичээлийн цаг солигдлоо', `Тэмүүлэн: ${at(18, 10)} → ${at(19, 10)}`, '#/coaching/me') }]);
  assert.equal(db.notices[0].notice.link, '#/coaching/me');
  // What is answered is the new time's own length and price, not the lesson's.
  const short = database(club());
  assert.deepEqual(await move(short, { to: { slotId: slotId(at(16, 12)) } }), { ok: true, did: 'moved', start: at(16, 12), minutes: 30, price: 50000 });
  // The note is cut here before V1's write cuts it: half a letter is never sent.
  const long = database(club());
  assert.equal((await move(long, { note: `${'a'.repeat(299)}😀b` })).ok, true);
  assert.equal(long.writes[0][`coachBookings/${BAYAR}/${to}`].note, 'a'.repeat(299));
});

test('the coach asked: V1\'s request — for an open time once it is too late to move, or for any other time', async () => {
  // Inside the twelve hours an open time is asked for.
  let db = database(club(), { clock: at(18, 1) });
  let out = await move(db, { lesson: myLesson({ now: at(18, 1) }), as: 'ask', now: at(18, 1), note: 'x' });
  assert.deepEqual(out, { ok: true, did: 'asked', start: at(19, 10) });
  assert.deepEqual(db.writes, [changeRequestWrites(BAYAR, MON, ME, at(19, 10), 'x', at(18, 1))]);
  assert.deepEqual(db.writes[0], { [`coachChanges/${BAYAR}/${MON}`]: { playerId: ME, wantStart: at(19, 10), at: at(18, 1), note: 'x' } });
  await settle();
  assert.deepEqual(db.notices, [{ to: BAYAR, notice: coachNotice('Цаг солих хүсэлт', `Тэмүүлэн: ${at(18, 10)} → ${at(19, 10)}`, '#/coaching/me') }]);
  // Another time: asked for whenever it is, open or not, and whoever has a lesson then.
  for (const start of [at(19, 15), at(20, 9), at(16, 10), at(400, 7), NOW + 1]) {
    db = database(club());
    out = await move(db, { to: { start }, as: 'ask' });
    assert.deepEqual(out, { ok: true, did: 'asked', start }, String(start));
    assert.deepEqual(db.writes, [changeRequestWrites(BAYAR, MON, ME, start, '', NOW)]);
  }
  // A moment between two milliseconds is the nearest one.
  db = database(club());
  assert.deepEqual(await move(db, { to: { start: at(19, 15) + 0.4 }, as: 'ask' }), { ok: true, did: 'asked', start: at(19, 15) });
  db = database(club());
  assert.deepEqual(await move(db, { to: { start: at(19, 15) + 0.6 }, as: 'ask' }), { ok: true, did: 'asked', start: at(19, 15) + 1 });
  // The last moment a calendar has is one.
  db = database(club());
  assert.deepEqual(await move(db, { to: { start: 8.64e15 }, as: 'ask' }), { ok: true, did: 'asked', start: 8.64e15 });
  // Nought and what lies before it are none, whatever the clock says.
  for (const start of [0, -5]) {
    db = database(club(), { clock: -10 });
    assert.deepEqual(await move(db, { to: { start }, as: 'ask', now: -10 }), { ok: false, why: 'time' }, String(start));
    assert.deepEqual([db.writes, db.refused], [[], []]);
  }
  // A key that is no word names no time: the moment beside it is what is asked for. One that is a word names a time, whatever stands beside it.
  db = database(club());
  assert.deepEqual(await move(db, { to: { slotId: 7, start: at(19, 15) }, as: 'ask' }), { ok: true, did: 'asked', start: at(19, 15) });
  db = database(club());
  assert.deepEqual(await move(db, { to: { slotId: '', start: at(19, 15) }, as: 'ask' }), { ok: false, why: 'gone' });
  assert.deepEqual(db.writes, []);
  // The note is cut here before V1's write cuts it: half a letter is never sent.
  db = database(club());
  assert.equal((await move(db, { to: { start: at(19, 15) }, as: 'ask', note: `${'a'.repeat(299)}😀b` })).ok, true);
  assert.equal(db.writes[0][`coachChanges/${BAYAR}/${MON}`].note, 'a'.repeat(299));
  // An open time kept with half a millisecond: the request is answered with the moment it writes, and the coach is told that one.
  const to = slotId(at(19, 10));
  const half = { ...SLOTS, [to]: { ...SLOTS[to], start: at(19, 10) + 0.5 } };
  db = database(club({ coachSlots: { [BAYAR]: half } }));
  assert.deepEqual(await move(db, { slots: half, as: 'ask' }), { ok: true, did: 'asked', start: at(19, 10) + 1 });
  assert.equal(db.writes[0][`coachChanges/${BAYAR}/${MON}`].wantStart, at(19, 10) + 1);
  await settle();
  assert.equal(db.notices[0].notice.body, `Тэмүүлэн: ${at(18, 10)} → ${at(19, 10) + 1}`);
});

test('what is moved or asked, and what is told, is what V1\'s steps come to', async () => {
  const all = slotList(SLOTS);
  const cases = [
    { picked: slotId(at(19, 10)) }, { picked: slotId(at(16, 12)) }, { picked: slotId(at(44, 10)) },
    { date: '2026-05-19', time: '15:00' }, { date: '2026-05-20', time: '09:00' }, { date: '2026-05-16', time: '10:00' },
    { date: '2026-05-18', time: '10:00' },                                // the lesson's own time
    { date: '2026-05-15', time: '09:00' },                                // gone by
    { date: '', time: '' }, { date: '2026-05-19', time: '' },
    { picked: slotId(at(19, 10)), taken: true },                          // taken since the page was read
  ];
  for (const now of [NOW, at(18, 1)]) {
    for (const c of cases) {
      const start = club();
      if (c.taken) {
        start.coachSlots[BAYAR] = { ...start.coachSlots[BAYAR], [c.picked]: { ...SLOTS[c.picked], status: 'booked' } };
        start.coachBookings[BAYAR] = { ...start.coachBookings[BAYAR], [c.picked]: { playerId: OTHER, bookedAt: 2 } };
      }
      const a = database(start, { clock: now });
      const b = database(start, { clock: now });
      const mine = myLesson({ now });
      const picked = c.picked ? all.find(s => s.id === c.picked) : null;
      // V1's dialog lists the open times still to come: one gone by is not there to pick.
      if (picked && !(picked.start > now)) continue;
      const own = canPlayerCancel(mine.start, now);
      const v1 = await v1Change(a.io, { lesson: mine, picked, date: c.date, time: c.time, own, me: ME, note: 'x', now });
      const v2 = await move(b, {
        lesson: mine, now, note: 'x', as: picked && own ? 'move' : 'ask',
        to: picked ? { slotId: picked.id } : { start: momentOf(c.date, c.time) },
        notice: (did, to) => ({ title: did === 'moved' ? 'coNtfMoved' : 'coNtfAsk', body: JSON.stringify({ from: mine.start, to }) }),
      });
      await settle();
      const told = `${JSON.stringify(c)} at ${now}`;
      assert.deepEqual(b.tree, a.tree, told);
      assert.deepEqual(b.writes, a.writes, told);
      const toast = v2.ok ? (v2.did === 'moved' ? 'coMoved' : 'coMoveSent')
        : v2.why === 'time' ? (Number.isFinite(momentOf(c.date, c.time)) ? 'coErrTime' : 'coMoveNeed') : v2.why === 'taken' ? 'coJustTaken' : 'coMoveFailed';
      assert.equal(toast, v1.toast, told);
      assert.deepEqual(
        b.notices.map(n => [n.to, n.notice.title, JSON.parse(n.notice.body), n.notice.link]),
        a.notices.map(n => [n.to, n.what.title, { from: n.what.from, to: n.what.to }, n.what.link]), told,
      );
    }
  }
});

test('what the member was shown is what is sent: a move that has become too late is not turned into a request', async () => {
  const db = database(club(), { clock: at(17, 22) + 1 });
  // The step was drawn while the lesson could still be moved; the press comes a moment too late.
  const out = await move(db, { lesson: myLesson({ now: at(17, 22) }), now: at(17, 22) + 1 });
  assert.deepEqual(out, { ok: false, why: 'late' });
  assert.deepEqual([db.writes, db.refused, db.notices, db.reads], [[], [], [], []]);
  // To the millisecond it is still the member's own to move.
  const on = database(club(), { clock: at(17, 22) });
  assert.equal((await move(on, { lesson: myLesson({ now: at(17, 22) }), now: at(17, 22) })).ok, true);
  // And a request is a request, though the lesson could be moved at once.
  const ask = database(club());
  assert.deepEqual(await move(ask, { as: 'ask' }), { ok: true, did: 'asked', start: at(19, 10) });
  assert.deepEqual(ask.writes, [changeRequestWrites(BAYAR, MON, ME, at(19, 10), '', NOW)]);
});

test('nothing is written where the page would not offer the move', async () => {
  const no = async (more, why) => {
    const db = database(club());
    assert.deepEqual(await move(db, more), { ok: false, why }, JSON.stringify(more).slice(0, 70));
    assert.deepEqual([db.writes, db.refused, db.notices, db.reads], [[], [], [], []]);
  };
  const mine = myLesson();
  await no({ lesson: null }, 'not');
  await no({ lesson: { ...mine, gone: true } }, 'not');                   // its time was withdrawn
  await no({ lesson: { ...mine, want: at(19, 10) } }, 'not');             // a request waits: it is taken back first
  await no({ lesson: { ...mine, want: undefined } }, 'not');
  await no({ lesson: { ...mine, coachId: 'a/b' } }, 'not');
  await no({ lesson: { ...mine, slotId: null } }, 'not');
  await no({ lesson: { ...mine, coachId: ME } }, 'not');
  await no({ lesson: mine, now: at(18, 10) }, 'not');                     // begun
  for (const memberId of ['', 'a/b', '__proto__', null]) await no({ memberId }, 'not');
  for (const now of [NaN, Infinity, undefined, '5']) await no({ now }, 'not');
  for (const as of ['', 'cancel', undefined, null, true]) await no({ as }, 'not');
  for (const to of [null, undefined, 'tomorrow', 7, [1]]) await no({ to }, 'not');
  await no({ to: { start: at(19, 15) } }, 'not');                         // a time that is not an open one cannot be taken at once
  for (const start of [NaN, Infinity, -5, 0, 9e15, '1779000000000', null, undefined, NOW, NOW - 1, at(18, 10)]) await no({ to: { start }, as: 'ask' }, 'time');
  // To the millisecond: what rounds to this moment, or to the lesson's own, is that moment.
  for (const start of [NOW + 0.4, at(18, 10) + 0.4, at(18, 10) - 0.4]) await no({ to: { start }, as: 'ask' }, 'time');
  await no({ to: {} , as: 'ask' }, 'time');
  await no({ to: { slotId: slotId(at(20, 9)) } }, 'taken');               // somebody's lesson
  await no({ to: { slotId: slotId(at(20, 9, 30)) } }, 'taken');           // across it
  await no({ to: { slotId: slotId(at(21, 10)) } }, 'taken');
  await no({ to: { slotId: MON } }, 'taken');                             // its own time is none to move to
  // An open time at the lesson's own moment, kept under another key, is none to move to or to ask for (V1 says so of a time chosen as of one typed).
  const twin = { ...SLOTS, s_twin: { start: at(18, 10), minutes: 60, status: 'open', price: 80000 } };
  assert.equal(moveOffer({ slots: twin, lesson: mine, now: NOW }).days.flatMap(d => d.times).some(s => s.id === 's_twin'), true);
  await no({ slots: twin, to: { slotId: 's_twin' } }, 'time');
  await no({ slots: twin, to: { slotId: 's_twin' }, as: 'ask' }, 'time');
  await no({ to: { slotId: slotId(at(15, 13)) } }, 'gone');               // begun
  await no({ to: { slotId: slotId(at(60, 10)) } }, 'gone');
  await no({ to: { slotId: 'a/b' }, as: 'ask' }, 'gone');
});

test('a move the database turns down: why, as far as it says when it is asked again', async () => {
  const to = slotId(at(19, 10));
  let db = database(club({ coachSlots: { [BAYAR]: { ...SLOTS, [to]: { ...SLOTS[to], status: 'booked' } } } }));
  assert.deepEqual(await move(db), { ok: false, why: 'taken' });
  assert.deepEqual(db.reads, [`${BAYAR}/${to}`]);
  const without = { ...SLOTS };
  delete without[to];
  db = database(club({ coachSlots: { [BAYAR]: without } }));
  assert.deepEqual(await move(db), { ok: false, why: 'gone' });
  db = database(club(), { refuse: () => true });
  assert.deepEqual(await move(db), { ok: false, why: 'refused' });
  db = database(club(), { refuse: () => true, unreadable: true });
  assert.deepEqual(await move(db), { ok: false, why: 'refused' });
  // A request that is turned down is asked after nowhere: there is no time to have been taken.
  db = database(club(), { refuse: () => true });
  assert.deepEqual(await move(db, { as: 'ask', to: { start: at(19, 15) } }), { ok: false, why: 'refused' });
  assert.deepEqual(db.reads, []);
  await settle();
  assert.deepEqual(db.notices, []);
  // Whatever was turned down, the lesson stands where it stood.
  assert.deepEqual(db.tree, club());
});

test('a notice after a move: none with no heading, and one that fails undoes nothing', async () => {
  let db = database(club());
  assert.equal((await move(db, { notice: () => ({ title: '', body: 'x' }) })).ok, true);
  await settle();
  assert.deepEqual(db.notices, []);
  db = database(club());
  db.io.sendNotice = () => Promise.reject(new Error('refused'));
  assert.equal((await move(db)).ok, true);
  db = database(club());
  assert.equal((await move(db, { notice: () => { throw new Error('no words'); } })).ok, true);
  assert.equal((await move(database(club()), { notice: undefined, as: 'ask' })).ok, true);
  await settle();
});
