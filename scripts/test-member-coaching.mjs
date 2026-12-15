// packages/core/src/member-coaching.js — coaching as a member meets it on its
// first page, apart from any screen. V1's page (src/coaching-page.js:
// renderHome; src/coaching-program-page.js: programCardHTML; src/app.js:
// coachNotify; src/store.js: the coaching writes) still carries these rules
// inline, around the arithmetic of coaching.js and coaching-programs.js; the
// V2 app runs them from here. So this file keeps V1's own lines as they stood
// on 2026-12-10 — which lessons a member is shown and what can be done with
// each, the programs asked for and on offer, the coaches and the order they
// come in, a program's price line, a coach's prices, the three writes and
// the notice a coach is sent — and holds the shared rules to them. The first
// test reads V1's four files and fails when one of those lines is no longer
// there: whoever changed it carries the change into the shared file, and
// into the lines kept here.
//
// Nothing here touches a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CANCEL_MS, SLOT_MINUTES, applyWrites, bookingWrites, canPlayerCancel, cancelWrites, changeRequestWrites, dropChangeWrites,
  isCoach, lessonKey, myLessons, openSlots, priceOf, slotId, slotList,
} from '../packages/core/src/coaching.js';
import { allPrograms, enrollKey, fromPrice, optionList, THUMB_MAX_CHARS } from '../packages/core/src/coaching-programs.js';
import {
  MOST_COACHES, MOST_LABEL, MOST_LESSONS, MOST_NOTICE, MOST_PLACE, MOST_PROGRAMS, MOST_SLOTS, MOST_TITLE, SLOTS_BACK_MS,
  cancelLesson, coachNotice, coachingHub, dropLesson, dropLessonWrites, hubNeeds, isAddress, programPrice, slotsFrom,
  soundCoaches, soundLessons, soundPrograms, soundSlots, takeBackRequest, wantedStart,
} from '../packages/core/src/member-coaching.js';

// ---- V1's own lines, as its four files had them on 2026-12-10 ----

/** coaching-page.js: the key a coach's row is ordered by where two have the same next time. */
const v1ListKey = (u) => String(u?.username || u?.name || '').toLowerCase();

/**
 * renderHome: what it makes of what it read. `changes` stands for
 * store.loadMyChange, by 'coachId/slotId'.
 */
function v1Home({ coaches, users, allSlots, lessons, byCoach, joined, changes, me, now }) {
  const byId = new Map((users || []).map(u => [u.id, u]));
  const mineP = Object.values(joined || {})
    .map(j => ({ j, p: j && ((byCoach || {})[j.coachId] || {})[j.programId] }))
    .filter(x => x.p && x.p.title)
    .sort((a, b) => (Number(b.j.at) || 0) - (Number(a.j.at) || 0))
    .map(x => ({ coachId: x.j.coachId, id: x.j.programId, ...x.p }));
  const programs = allPrograms(byCoach, (id) => isCoach(coaches, id) && byId.has(id));
  const mine = myLessons(lessons, allSlots, now);
  const asked = mine.map(l => (l.gone ? null : ((changes || {})[`${l.coachId}/${l.slotId}`] ?? null)));
  mine.forEach((l, i) => { l.want = asked[i] && Number(asked[i].wantStart) > 0 ? asked[i] : null; });
  const active = Object.keys(coaches || {}).filter(id => isCoach(coaches, id) && byId.has(id))
    .map(id => {
      const open = openSlots(slotList(allSlots[id]), now);
      return { id, user: byId.get(id), profile: coaches[id], next: open[0] || null, open: open.length };
    })
    .sort((a, b) => (a.next ? a.next.start : Infinity) - (b.next ? b.next.start : Infinity)
      || v1ListKey(a.user).localeCompare(v1ListKey(b.user)));
  return { mineP, programs, mine, active, desk: isCoach(coaches, me.id) };
}

/** renderHome: what a lesson's row offers — a hint or a button for each. */
const v1Offers = (l, now) => (l.gone
  ? ['coRemove']
  : [l.want ? 'coMoveUnask' : 'coMove', canPlayerCancel(l.start, now) ? 'coCancelLesson' : 'coTooLate']);

/** programCardHTML: a program's price line, as the word it is said with and the amount. */
function v1ProgramPrice(p) {
  const from = fromPrice(p);
  return from ? (optionList(p).length > 1 ? ['cpFrom', from] : ['', from]) : ['coPriceAsk', 0];
}

/** pricesText: the lengths a coach names a price for. */
const v1Prices = (profile) => SLOT_MINUTES.map(m => (priceOf(profile, m) ? [m, priceOf(profile, m)] : null)).filter(Boolean);

/** app.js, coachNotify: who is sent a notice and the record of it; null where V1 sends none. */
function v1CoachNotify(memberId, title, body, currentUser, link = '#/coaching') {
  if (!memberId || memberId === currentUser?.id) return null;
  return { to: memberId, record: { type: 'tn_sched', kind: 'coach', title, body, link } };
}

// ---- A club's coaching ----

// The phone's own clock, whatever zone the test runs in: 15 May 2026 is a Friday.
const at = (day, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';
const ALTAN = 'u_1770000000002_altan2';
const OFF = 'u_1770000000003_off003';
const NOBODY = 'u_1770000000004_nobody';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

const USERS = [
  { id: ME, username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат' },
  { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' },
  { id: ALTAN, username: 'altan', firstName: 'Алтангэрэл', lastName: 'Очир' },
  { id: OFF, username: 'zorig', firstName: 'Зориг', lastName: 'Дорж' },
];
const COACHES = {
  [BAYAR]: { active: true, bio: 'PGA', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 },
  [ALTAN]: { active: true, place: '', price30: 0, price60: 0 },
  [OFF]: { active: false, place: 'Sky Resort', price30: 40000, price60: 70000 },
  // Switched on, and with no member's record: not a coach anybody is shown.
  [NOBODY]: { active: true, place: 'Somewhere', price30: 1000, price60: 2000 },
};
const slot = (start, minutes = 60, status = 'open', price = 80000) => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = {
  [BAYAR]: Object.fromEntries([
    slot(at(14, 10), 60, 'booked'),                  // yesterday's: kept by the database, read by nobody
    slot(at(16, 10)), slot(at(16, 11)), slot(at(16, 12), 30, 'open', 50000), slot(at(17, 10)), slot(at(17, 11)), slot(at(19, 10)),
    slot(at(18, 10), 60, 'booked'),                  // mine
    slot(at(20, 9), 60, 'booked'),                   // somebody else's
  ]),
  [ALTAN]: Object.fromEntries([
    slot(at(15, 18), 60, 'booked', 70000),           // mine, tonight
  ]),
  [OFF]: Object.fromEntries([
    slot(at(21, 10), 60, 'booked', 70000),           // mine, with a coach switched off since
    slot(at(22, 10), 60, 'open', 70000),
  ]),
  [NOBODY]: Object.fromEntries([slot(at(16, 8))]),
};
const lesson = (coachId, start, minutes = 60) => [lessonKey(coachId, slotId(start)), { coachId, slotId: slotId(start), start, minutes }];
const LESSONS = Object.fromEntries([
  lesson(BAYAR, at(18, 10)),
  lesson(ALTAN, at(15, 18)),
  lesson(OFF, at(21, 10)),
  lesson(BAYAR, at(14, 10)),                         // yesterday's: over
  lesson(BAYAR, at(25, 10)),                         // the coach withdrew the time since
]);
const CHANGES = {
  [`${OFF}/${slotId(at(21, 10))}`]: { playerId: ME, wantStart: at(22, 10), at: at(15, 9), note: 'Ажилтай' },
};
const program = (title, more = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
const PROGRAMS = {
  [BAYAR]: {
    p_begin: program('Анхан шатны багц сургалт', { level: 'beginner', thumb: PIC, createdAt: at(10), options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }] }),
    p_kids: program('Хүүхдийн зуны сургалт', { createdAt: at(2), options: [{ label: 'Үнэ тохирно', price: 0 }] }),
    p_draft: program('Ноорог', { active: false, createdAt: at(12) }),
  },
  [ALTAN]: {
    p_short: program('Богино тоглолтын сургалт', { level: 'intermediate', createdAt: at(8), options: [{ label: '1 сар', price: 350000 }] }),
    p_hidden: program('Өвлийн сургалт', { level: 'advanced', active: false, createdAt: at(1), options: { 0: { label: 'Сар', price: 200000 }, 2: { label: 'Улирал', price: 500000 } } }),
  },
  [OFF]: { p_off: program('Свингийн үндэс', { createdAt: at(11), options: [{ label: 'Багц', price: 600000 }] }) },
  [NOBODY]: { p_nobody: program('Хэний ч биш', { createdAt: at(13) }) },
};
const joinedTo = (coachId, id, when) => [enrollKey(coachId, id), { coachId, programId: id, at: when }];
const JOINED = Object.fromEntries([
  joinedTo(ALTAN, 'p_short', at(12)),
  joinedTo(ALTAN, 'p_hidden', at(13)),                // hidden since: still mine to see
  joinedTo(OFF, 'p_off', at(11)),                     // its coach switched off since: still mine to see
  joinedTo(BAYAR, 'p_gone', at(14)),                  // removed since
]);

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[USERS, COACHES, SLOTS, LESSONS, CHANGES, PROGRAMS, JOINED].forEach(deepFreeze);

const byId = new Map(USERS.map(u => [u.id, u]));
/** The page for a member, from the club above with whatever is put in its place. */
const hub = (more = {}) => coachingHub({
  coaches: COACHES, slots: SLOTS, lessons: LESSONS, programs: PROGRAMS, joined: JOINED, memberId: ME, now: NOW,
  // A lesson's request is handed over under the lesson's own key.
  changes: Object.fromEntries(Object.entries(CHANGES).map(([name, c]) => [name.replace('/', '_'), c])),
  isMember: id => byId.has(id), nameOf: id => v1ListKey(byId.get(id)),
  ...more,
});
const ids = (list) => list.map(x => x.id);
const keys = (list) => list.map(x => x.key);

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const file = (name) => flat(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'));
  const kept = {
    'coaching-page.js': [
      "const nameOf = (u) => store.memberName(u) || u?.username || u?.name || '—';",
      "const listKey = (u) => String(u?.username || u?.name || '').toLowerCase();",
      'const whenText = (ctx, start) => `${ctx.formatDate(dayKey(start))} ${timeText(start)}`;',
      "const pricesText = (profile) => SLOT_MINUTES .map(m => (priceOf(profile, m) ? `${minText(m)} ${money(priceOf(profile, m))}` : '')) .filter(Boolean).join(' · ');",
      'const [coaches, users, allSlots, lessons, byCoach, joined] = await Promise.all([ store.loadCoaches(), store.loadAllUsers(), store.loadAllCoachSlots(), store.loadPlayerLessons(me.id), store.loadAllCoachPrograms(), store.loadPlayerPrograms(me.id), ]);',
      'const byId = new Map((users || []).map(u => [u.id, u]));',
      'const mineP = Object.values(joined || {}) .map(j => ({ j, p: j && ((byCoach || {})[j.coachId] || {})[j.programId] })) .filter(x => x.p && x.p.title) .sort((a, b) => (Number(b.j.at) || 0) - (Number(a.j.at) || 0)) .map(x => ({ coachId: x.j.coachId, id: x.j.programId, ...x.p }));',
      'const programs = allPrograms(byCoach, (id) => isCoach(coaches, id) && byId.has(id));',
      'const mine = myLessons(lessons, allSlots, now);',
      'const asked = await Promise.all(mine.map(l => (l.gone ? null : store.loadMyChange(l.coachId, l.slotId))));',
      'mine.forEach((l, i) => { l.want = asked[i] && Number(asked[i].wantStart) > 0 ? asked[i] : null; });',
      "const what = `${esc(whenText(ctx, l.start))} · ${minText(l.minutes)}${l.price ? ' · ' + money(l.price) : ''}`;",
      "const action = l.gone ? `<div class=\"co-hint\">${t('coGone')}</div> <button class=\"btn btn-outline btn-sm co-drop\" data-key=\"${esc(l.key)}\">${t('coRemove')}</button>`",
      ": `${l.want ? `<div class=\"co-hint co-wide\">${t('coMovePending').replace('{w}', esc(whenText(ctx, l.want.wantStart)))}</div> <button class=\"btn btn-outline btn-sm co-unask\" ${at}>${t('coMoveUnask')}</button>`",
      ": `<button class=\"btn btn-outline btn-sm co-move\" ${at}>${t('coMove')}</button>`}",
      "${canPlayerCancel(l.start, now) ? `<button class=\"btn btn-ghost btn-sm co-cancel\" ${at}>${t('coCancelLesson')}</button>`",
      ": `<div class=\"co-hint co-wide\">${t('coTooLate')}${coach?.phone ? ` <a href=\"tel:${esc(coach.phone)}\">${esc(coach.phone)}</a>` : ''}</div>`}`;",
      'const active = Object.keys(coaches || {}).filter(id => isCoach(coaches, id) && byId.has(id)) .map(id => { const open = openSlots(slotList(allSlots[id]), now); return { id, user: byId.get(id), profile: coaches[id], next: open[0] || null, open: open.length }; })',
      '.sort((a, b) => (a.next ? a.next.start : Infinity) - (b.next ? b.next.start : Infinity) || listKey(a.user).localeCompare(listKey(b.user)));',
      "<div class=\"lr-sub\">${esc([c.profile.place, pricesText(c.profile)].filter(Boolean).join(' · ') || t('coPriceAsk'))}</div>",
      "? `${t('coNextFree')}: ${esc(whenText(ctx, c.next.start))}${c.open > 1 ? ` <span class=\"co-more\">+${c.open - 1}</span>` : ''}` : t('coNoFree')}</div>",
      '${isCoach(coaches, me.id) ? ` <a href="#/coaching/me" class="list-row co-desk-link">',
      '${lessonsHTML} ${joinedHTML} ${programsHTML} <h3 class="section-title" style="margin:18px 0 10px;">${t(\'coCoaches\')}</h3> ${coachesHTML}',
      "if (!confirm(t('coCancelConfirm'))) return;",
      'await store.cancelCoachBooking(coach, slot, me.id);',
      "ctx.showToast(t('coCancelFailed'), 'error');",
      "ctx.showToast(t('coCancelled'), 'success');",
      "if (lesson) ctx.notify(coach, t('coNtfCancelled'), `${nameOf(me)} · ${whenText(ctx, lesson.start)}`);",
      "try { await store.dropCoachChange(btn.dataset.coach, btn.dataset.slot); } catch (err) { console.warn('take back request:', err?.message || err); }",
      "try { await store.dropPlayerLesson(me.id, btn.dataset.key); } catch (err) { console.warn('drop lesson:', err?.message || err); }",
    ],
    'coaching-program-page.js': [
      'const from = fromPrice(p);',
      "const sub = [coach ? ctx.displayUsername(coach) : '', p.level && p.level !== 'all' ? esc(levelText(p.level)) : ''] .filter(Boolean).join(' · ');",
      "${validImageData(p.thumb) ? `<img src=\"${p.thumb}\" alt=\"\" loading=\"lazy\" />` : icon('bookings', { size: 26 })}",
      "<div class=\"co-prog-price\">${from ? (optionList(p).length > 1 ? t('cpFrom').replace('{p}', money(from)) : money(from)) : t('coPriceAsk')}</div>",
    ],
    'app.js': [
      "function coachNotify(memberId, title, body, link = '#/coaching') { if (!memberId || memberId === currentUser?.id) return; store.saveNotification(memberId, { type: 'tn_sched', kind: 'coach', title, body, link })",
    ],
    'store.js': [
      'if (useFirebase && db) { await update(ref(db), writes); return; }',
      "export const loadAllCoachSlots = () => coachingReadOr('coachSlots', {});",
      'await coachingWrite(cancelWrites(coachId, id, playerId, { removeSlot }));',
      'await coachingWrite({ [`playerLessons/${playerId}/${key}`]: null });',
      'export const loadMyChange = (coachId, id) => coachingReadOr(`coachChanges/${coachId}/${id}`, null);',
      'await coachingWrite(dropChangeWrites(coachId, id));',
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = file(name);
    for (const line of lines) assert.ok(text.includes(flat(line)), `src/${name} no longer has: ${line}`);
  }
});

// ---- The page ----

test('the page: the lessons to come, the programs asked for, those on offer, the coaches', () => {
  assert.deepEqual(hub(), {
    desk: false,
    lessons: [
      // Tonight's: inside the twelve hours, so no longer the member's to cancel.
      { key: lessonKey(ALTAN, slotId(at(15, 18))), coachId: ALTAN, slotId: slotId(at(15, 18)), start: at(15, 18), minutes: 60, price: 70000, gone: false, want: null, mayCancel: false },
      { key: lessonKey(BAYAR, slotId(at(18, 10))), coachId: BAYAR, slotId: slotId(at(18, 10)), start: at(18, 10), minutes: 60, price: 80000, gone: false, want: null, mayCancel: true },
      // With a coach switched off since: still a lesson, and it has a request waiting.
      { key: lessonKey(OFF, slotId(at(21, 10))), coachId: OFF, slotId: slotId(at(21, 10)), start: at(21, 10), minutes: 60, price: 70000, gone: false, want: at(22, 10), mayCancel: true },
      // Its time is no longer among the coach's.
      { key: lessonKey(BAYAR, slotId(at(25, 10))), coachId: BAYAR, slotId: slotId(at(25, 10)), start: at(25, 10), minutes: 60, price: 0, gone: true, want: null, mayCancel: false },
    ],
    joined: [
      { coachId: ALTAN, id: 'p_hidden', title: 'Өвлийн сургалт', level: 'advanced', thumb: null, price: { kind: 'from', amount: 200000 } },
      { coachId: ALTAN, id: 'p_short', title: 'Богино тоглолтын сургалт', level: 'intermediate', thumb: null, price: { kind: 'one', amount: 350000 } },
      { coachId: OFF, id: 'p_off', title: 'Свингийн үндэс', level: 'all', thumb: null, price: { kind: 'one', amount: 600000 } },
    ],
    programs: [
      { coachId: BAYAR, id: 'p_begin', title: 'Анхан шатны багц сургалт', level: 'beginner', thumb: PIC, price: { kind: 'from', amount: 480000 } },
      { coachId: ALTAN, id: 'p_short', title: 'Богино тоглолтын сургалт', level: 'intermediate', thumb: null, price: { kind: 'one', amount: 350000 } },
      { coachId: BAYAR, id: 'p_kids', title: 'Хүүхдийн зуны сургалт', level: 'all', thumb: null, price: { kind: 'ask', amount: 0 } },
    ],
    coaches: [
      { id: BAYAR, place: 'MT Bogd, driving range', prices: [{ minutes: 30, price: 50000 }, { minutes: 60, price: 80000 }], next: at(16, 10), more: 5 },
      { id: ALTAN, place: '', prices: [], next: null, more: 0 },
    ],
  });
});

test('the page says what V1\'s lines say of the same club, at any hour', () => {
  const worlds = [
    {},
    { now: at(14, 9) },                                                   // yesterday morning: one more lesson to come
    { now: at(15, 6) - 1 }, { now: at(15, 6) },                           // either side of twelve hours before tonight's
    { now: at(17, 22) - 1 }, { now: at(17, 22) },                         // either side of twelve hours before Monday's
    { now: at(18, 10) }, { now: at(26) },                                 // as a lesson begins; after the last
    { coaches: { ...COACHES, [OFF]: { ...COACHES[OFF], active: true } } },
    { coaches: { ...COACHES, [ME]: { active: true, place: 'Range', price30: 0, price60: 90000 } } },
    { coaches: {} }, { slots: {} }, { lessons: {} }, { programs: {} }, { joined: {} }, { changes: {} },
    { users: USERS.filter(u => u.id !== ALTAN) },
    { slots: { ...SLOTS, [ALTAN]: Object.fromEntries([slot(at(16, 10)), slot(at(15, 18), 60, 'booked', 70000)]) } },   // the same next time as Баярсайхан
    { changes: { ...CHANGES, [`${BAYAR}/${slotId(at(18, 10))}`]: { playerId: ME, wantStart: at(19, 10), at: 5 } } },
    { changes: { [`${OFF}/${slotId(at(21, 10))}`]: { playerId: ME, wantStart: 0, at: 5 } } },                          // names no time: no request
  ];
  for (const w of worlds) {
    const now = w.now ?? NOW;
    const users = w.users ?? USERS;
    const has = new Map(users.map(u => [u.id, u]));
    const changes = w.changes ?? CHANGES;
    const world = {
      coaches: w.coaches ?? COACHES, slots: w.slots ?? SLOTS, lessons: w.lessons ?? LESSONS,
      programs: w.programs ?? PROGRAMS, joined: w.joined ?? JOINED,
    };
    const v1 = v1Home({ coaches: world.coaches, users, allSlots: world.slots, lessons: world.lessons, byCoach: world.programs, joined: world.joined, changes, me: { id: ME }, now });
    const v2 = coachingHub({
      ...world, now, memberId: ME, isMember: id => has.has(id), nameOf: id => v1ListKey(has.get(id)),
      changes: Object.fromEntries(Object.entries(changes).map(([name, c]) => [name.replace('/', '_'), c])),
    });
    const told = JSON.stringify(w).slice(0, 80);

    assert.equal(v2.desk, v1.desk, told);
    assert.deepEqual(keys(v2.lessons), keys(v1.mine), told);
    v1.mine.forEach((l, i) => {
      const mine = v2.lessons[i];
      assert.deepEqual(
        { coachId: mine.coachId, slotId: mine.slotId, start: mine.start, minutes: mine.minutes, price: mine.price, gone: mine.gone, want: mine.want },
        { coachId: l.coachId, slotId: l.slotId, start: l.start, minutes: l.minutes, price: l.price, gone: l.gone, want: l.want ? l.want.wantStart : null },
        told,
      );
      const offers = mine.gone ? ['coRemove'] : [mine.want !== null ? 'coMoveUnask' : 'coMove', mine.mayCancel ? 'coCancelLesson' : 'coTooLate'];
      assert.deepEqual(offers, v1Offers(l, now), told);
    });
    const row = (p) => [p.coachId, p.id, p.title, p.level, p.thumb ?? null];
    assert.deepEqual(v2.joined.map(row), v1.mineP.map(row), told);
    assert.deepEqual(v2.programs.map(row), v1.programs.map(row), told);
    [...v1.mineP, ...v1.programs].forEach((p, i) => {
      const mine = [...v2.joined, ...v2.programs][i];
      const [word, amount] = v1ProgramPrice(p);
      assert.deepEqual([mine.price.kind, mine.price.amount], [word === 'cpFrom' ? 'from' : word === 'coPriceAsk' ? 'ask' : 'one', amount], told);
    });
    assert.deepEqual(ids(v2.coaches), ids(v1.active), told);
    v1.active.forEach((c, i) => {
      const mine = v2.coaches[i];
      assert.equal(mine.next, c.next ? c.next.start : null, told);
      assert.equal(mine.more, Math.max(0, c.open - 1), told);
      assert.equal(mine.place, c.profile.place, told);
      assert.deepEqual(mine.prices.map(p => [p.minutes, p.price]), v1Prices(c.profile), told);
    });
  }
});

test('a member who is a coach taking bookings has a desk; one switched off has none', () => {
  assert.equal(hub({ memberId: BAYAR }).desk, true);
  assert.equal(hub({ memberId: OFF }).desk, false);
  assert.equal(hub({ memberId: ME }).desk, false);
  for (const who of ['', null, undefined, 'constructor', '__proto__', {}, 7]) assert.equal(hub({ memberId: who }).desk, false);
});

test('a coach is listed while switched on and with a member\'s record; their programs go as they go', () => {
  assert.deepEqual(ids(hub().coaches), [BAYAR, ALTAN]);
  // Switched on again: listed, with the time they have open, and their program is on offer.
  const on = hub({ coaches: { ...COACHES, [OFF]: { ...COACHES[OFF], active: true } } });
  assert.deepEqual(ids(on.coaches), [BAYAR, OFF, ALTAN]);
  assert.deepEqual(on.coaches[1], { id: OFF, place: 'Sky Resort', prices: [{ minutes: 30, price: 40000 }, { minutes: 60, price: 70000 }], next: at(22, 10), more: 0 });
  assert.ok(on.programs.some(p => p.id === 'p_off'));
  // No member's record: neither the coach nor what they offer.
  const none = hub({ isMember: id => byId.has(id) && id !== BAYAR });
  assert.deepEqual(ids(none.coaches), [ALTAN]);
  assert.deepEqual(ids(none.programs), ['p_short']);
  // …and a lesson with them is still a lesson.
  assert.equal(none.lessons.length, 4);
  for (const active of ['true', 1, {}, null, undefined, 'yes']) {
    assert.deepEqual(ids(hub({ coaches: { ...COACHES, [ALTAN]: { ...COACHES[ALTAN], active } } }).coaches), [BAYAR], String(active));
  }
});

test('the next open time: not one that has begun, nor one that lies across a booked lesson', () => {
  const only = (list) => hub({ slots: { ...SLOTS, [BAYAR]: Object.fromEntries(list) } }).coaches.find(c => c.id === BAYAR);
  assert.deepEqual([only([]).next, only([]).more], [null, 0]);
  assert.equal(only([slot(NOW)]).next, null, 'beginning this very moment');
  assert.equal(only([slot(NOW + 1)]).next, NOW + 1);
  assert.equal(only([slot(at(16, 10), 60, 'booked')]).next, null);
  // A booked hour from 10:00 takes the open half hour at 10:30 with it, and leaves 11:00.
  const across = only([slot(at(16, 10), 60, 'booked'), slot(at(16, 10, 30), 30), slot(at(16, 11), 30)]);
  assert.deepEqual([across.next, across.more], [at(16, 11), 0]);
  // A lesson that began forty minutes ago still lies across the open half hour that begins in ten.
  const running = only([slot(NOW - 40 * MIN, 60, 'booked'), slot(NOW + 10 * MIN, 30), slot(NOW + 30 * MIN, 30)]);
  assert.deepEqual([running.next, running.more], [NOW + 30 * MIN, 0]);
  // Neither open nor booked: there, and nobody's to take.
  assert.equal(only([slot(at(16, 10), 60, 'held'), slot(at(16, 12), 60, null), slot(at(16, 14), 60, 'Open')]).next, null);
});

test('coaches come by their next open time; with the same one, or none, by the name the page shows, then by key', () => {
  const coaches = Object.fromEntries(['c_a', 'c_b', 'c_c', 'c_d', 'c_e'].map(id => [id, { active: true }]));
  const slots = {
    c_a: Object.fromEntries([slot(at(17, 10))]),
    c_b: Object.fromEntries([slot(at(16, 10))]),
    c_c: Object.fromEntries([slot(at(16, 10))]),
    c_d: {}, c_e: {},
  };
  const names = { c_a: 'Ану', c_b: 'Цэцэг', c_c: 'Бат', c_d: 'Дорж', c_e: 'Дорж' };
  const order = (nameOf) => ids(coachingHub({ coaches, slots, lessons: {}, changes: {}, programs: {}, joined: {}, memberId: ME, isMember: () => true, nameOf, now: NOW }).coaches);
  assert.deepEqual(order(id => names[id]), ['c_c', 'c_b', 'c_a', 'c_d', 'c_e']);
  // Named another way, the same hour is ordered another way: the name is the caller's.
  assert.deepEqual(order(id => ({ ...names, c_b: 'Ариун' })[id]), ['c_b', 'c_c', 'c_a', 'c_d', 'c_e']);
  // No name at all: by key, and no throw.
  for (const nameOf of [() => '', () => null, () => undefined, () => 5]) assert.deepEqual(order(nameOf), ['c_b', 'c_c', 'c_a', 'c_d', 'c_e']);
});

test('a lesson is to come while it has not begun; one left behind by a withdrawn time is told apart', () => {
  assert.deepEqual(keys(hub({ now: at(15, 18) - 1 }).lessons).length, 4);
  assert.deepEqual(keys(hub({ now: at(15, 18) }).lessons).length, 3, 'begun: no longer to come');
  const gone = (slots) => hub({ slots }).lessons.find(l => l.key === lessonKey(BAYAR, slotId(at(18, 10))));
  assert.equal(gone(SLOTS).gone, false);
  // The time is there and open again, or neither open nor booked, or its coach's times were not handed over.
  assert.equal(gone({ ...SLOTS, [BAYAR]: Object.fromEntries([slot(at(18, 10))]) }).gone, true);
  assert.equal(gone({ ...SLOTS, [BAYAR]: Object.fromEntries([slot(at(18, 10), 60, 'held')]) }).gone, true);
  assert.equal(gone({ [ALTAN]: SLOTS[ALTAN] }).gone, true);
  assert.deepEqual([gone({}).price, gone({}).want, gone({}).mayCancel], [0, null, false]);
});

test('a lesson may be cancelled by the member until twelve hours before it, to the millisecond', () => {
  const monday = (now) => hub({ now }).lessons.find(l => l.start === at(18, 10));
  assert.equal(monday(at(18, 10) - CANCEL_MS).mayCancel, true);
  assert.equal(monday(at(18, 10) - CANCEL_MS + 1).mayCancel, false);
  assert.equal(monday(at(18, 10) - 1).mayCancel, false);
});

test('a request to move a lesson is the lesson\'s own, and counts where it names a moment', () => {
  const key = lessonKey(BAYAR, slotId(at(18, 10)));
  const want = (changes) => hub({ changes }).lessons.find(l => l.key === key).want;
  assert.equal(want({ [key]: { playerId: ME, wantStart: at(19, 10), at: 1 } }), at(19, 10));
  assert.equal(want({ [key]: { playerId: ME, wantStart: String(at(19, 10)), at: 1 } }), at(19, 10));
  // A time gone by since is still the request the member sent (V1).
  assert.equal(want({ [key]: { playerId: ME, wantStart: at(14), at: 1 } }), at(14));
  for (const none of [null, undefined, {}, [], 'x', 7, { wantStart: 0 }, { wantStart: -5 }, { wantStart: 'soon' }, { wantStart: {} }, { wantStart: 9e15 }]) {
    assert.equal(want({ [key]: none }), null, JSON.stringify(none));
  }
  for (const changes of [null, undefined, 'x', [], 7]) assert.equal(want(changes), null);
  // Kept under another lesson's key, or under a name every object answers to: not this lesson's.
  assert.equal(want({ [lessonKey(ALTAN, slotId(at(15, 18)))]: { wantStart: at(19, 10) } }), null);
  // A lesson whose time is gone has no request to show, whatever is handed over for it.
  const left = lessonKey(BAYAR, slotId(at(25, 10)));
  assert.equal(hub({ changes: { [left]: { wantStart: at(26, 10) } } }).lessons.find(l => l.key === left).want, null);
});

test('the programs a member asked to join: the last asked first, hidden or not, and each once', () => {
  assert.deepEqual(ids(hub().joined), ['p_hidden', 'p_short', 'p_off']);
  // Asked the same moment: by the coach's key, then the program's.
  const same = Object.fromEntries([joinedTo(OFF, 'p_off', 5), joinedTo(ALTAN, 'p_short', 5), joinedTo(ALTAN, 'p_hidden', 5)]);
  assert.deepEqual(ids(hub({ joined: same }).joined), ['p_hidden', 'p_short', 'p_off']);
  // Named twice over: once, where the later of the two stands.
  const twice = { ...JOINED, again: { coachId: OFF, programId: 'p_off', at: at(14) } };
  assert.deepEqual(ids(hub({ joined: twice }).joined), ['p_off', 'p_hidden', 'p_short']);
  // No time on it: after all that have one.
  assert.deepEqual(ids(hub({ joined: { ...JOINED, [enrollKey(ALTAN, 'p_short')]: { coachId: ALTAN, programId: 'p_short' } } }).joined), ['p_hidden', 'p_off', 'p_short']);
  // A coach or a program named by what is no word is not gone looking for — a list of one word, or a number, would find one.
  const numbered = { ...PROGRAMS, 7: { 5: program('Five') } };
  for (const [coachId, programId] of [[[ALTAN], 'p_short'], [ALTAN, ['p_short']], [7, '5'], ['7', 5], [null, 'p_short'], [ALTAN, undefined], [{}, {}]]) {
    assert.deepEqual(hub({ programs: numbered, joined: { one: { coachId, programId, at: 5 } } }).joined, [], JSON.stringify([coachId, programId]));
  }
  assert.deepEqual(ids(hub({ programs: numbered, joined: { one: { coachId: '7', programId: '5', at: 5 } } }).joined), ['5']);
});

test('the programs on offer: published, of a listed coach, the newest first', () => {
  assert.deepEqual(ids(hub().programs), ['p_begin', 'p_short', 'p_kids']);
  const made = (createdAt) => ({ ...PROGRAMS, [BAYAR]: { ...PROGRAMS[BAYAR], p_kids: { ...PROGRAMS[BAYAR].p_kids, createdAt } } });
  assert.deepEqual(ids(hub({ programs: made(at(11)) }).programs), ['p_kids', 'p_begin', 'p_short']);
  // Made the same moment: by the coach's key, then the program's.
  assert.deepEqual(ids(hub({ programs: made(at(8)) }).programs), ['p_begin', 'p_kids', 'p_short']);
  // …whatever order the database hands them over in.
  const turned = { [ALTAN]: { p_z: program('Z', { createdAt: 5 }), p_a: program('A', { createdAt: 5 }) }, [BAYAR]: { p_m: program('M', { createdAt: 5 }) } };
  assert.deepEqual(hub({ programs: turned }).programs.map(p => [p.coachId, p.id]), [[BAYAR, 'p_m'], [ALTAN, 'p_a'], [ALTAN, 'p_z']]);
  // Published is `true` and nothing else.
  for (const active of ['true', 1, {}, null, undefined]) {
    const one = { ...PROGRAMS, [ALTAN]: { p_short: { ...PROGRAMS[ALTAN].p_short, active } } };
    assert.deepEqual(ids(hub({ programs: one }).programs), ['p_begin', 'p_kids'], String(active));
  }
});

test('a program\'s price line: from the lowest of several, the one price, or to be asked', () => {
  const price = (options) => programPrice({ title: 'x', options });
  assert.deepEqual(price([{ label: 'a', price: 1200000 }, { label: 'b', price: 480000 }]), { kind: 'from', amount: 480000 });
  assert.deepEqual(price([{ label: 'a', price: 350000 }]), { kind: 'one', amount: 350000 });
  assert.deepEqual(price([]), { kind: 'ask', amount: 0 });
  assert.deepEqual(price([{ label: 'a', price: 0 }, { label: 'b', price: 0 }]), { kind: 'ask', amount: 0 });
  // One of two has a price: still «from» (V1 counts the names, not the prices).
  assert.deepEqual(price([{ label: 'a', price: 0 }, { label: 'b', price: 90000 }]), { kind: 'from', amount: 90000 });
  for (const p of [null, undefined, {}, 'x', 7, []]) assert.deepEqual(programPrice(p), { kind: 'ask', amount: 0 });
});

// ---- What the page has to read ----

test('what the page has to read: the records of the coaches it names, and the times of those it shows', () => {
  const needs = hubNeeds({ coaches: COACHES, lessons: LESSONS, programs: PROGRAMS, joined: JOINED, now: NOW });
  // Every coach switched on (a record tells which of them is listed), every coach of a lesson to come, every coach of a program asked for.
  assert.deepEqual(needs.members, [BAYAR, ALTAN, OFF, NOBODY].sort());
  assert.deepEqual(needs.slots, [BAYAR, ALTAN, OFF, NOBODY].sort());
  // With no lesson and nothing asked for: the coaches switched on alone.
  assert.deepEqual(hubNeeds({ coaches: COACHES, lessons: {}, programs: PROGRAMS, joined: {}, now: NOW }), { members: [BAYAR, ALTAN, NOBODY].sort(), slots: [BAYAR, ALTAN, NOBODY].sort() });
  // A program asked for names its coach, and needs none of their times.
  const asked = hubNeeds({ coaches: {}, lessons: {}, programs: PROGRAMS, joined: JOINED, now: NOW });
  assert.deepEqual(asked, { members: [ALTAN, OFF].sort(), slots: [] });
  // A lesson to come names its coach and needs their times, listed or not.
  assert.deepEqual(hubNeeds({ coaches: {}, lessons: LESSONS, programs: {}, joined: {}, now: NOW }), { members: [BAYAR, ALTAN, OFF].sort(), slots: [BAYAR, ALTAN, OFF].sort() });
  // A lesson that is over needs nothing.
  assert.deepEqual(hubNeeds({ coaches: {}, lessons: LESSONS, programs: {}, joined: {}, now: at(26) }), { members: [], slots: [] });
  // Nor does one that names no coach one can go to: nothing is read for a name that is none.
  for (const coachId of ['', 'a/b', 'constructor', undefined, 5]) {
    assert.deepEqual(hubNeeds({ coaches: {}, lessons: { odd: { coachId, slotId: 's1', start: at(18, 10), minutes: 60 } }, programs: {}, joined: {}, now: NOW }), { members: [], slots: [] }, String(coachId));
  }
  for (const junk of [null, undefined, 'x', 7, []]) {
    assert.deepEqual(hubNeeds({ coaches: junk, lessons: junk, programs: junk, joined: junk, now: NOW }), { members: [], slots: [] });
  }
});

test('a coach\'s times are read from an hour back, by key', () => {
  assert.equal(SLOTS_BACK_MS, HOUR);
  assert.equal(slotsFrom(NOW), slotId(NOW - HOUR));
  assert.ok(slotId(NOW - HOUR) >= slotsFrom(NOW) && slotId(NOW - HOUR - 1) < slotsFrom(NOW));
  assert.equal(slotsFrom(5), 's0');
});

// ---- A record, read soundly ----

test('a key that can stand in an address: letters, figures, «_» and «-», and no name every object has', () => {
  for (const ok of ['a', 'u_1778000000000_me01', 's1778823000000', 'p_begin', 'pmb3x9k2a7', 'A-b_9', 'x'.repeat(64)]) assert.equal(isAddress(ok), true, ok);
  for (const no of ['', 'x'.repeat(65), 'a/b', 'a.b', 'a b', 'a#b', 'a$b', 'a[b]', 'ө', 'a\n', '../x', 'constructor', '__proto__', 'toString',
    'hasOwnProperty', 'valueOf', 5, null, undefined, {}, [], true, ['a']]) assert.equal(isAddress(no), false, String(no));
});

test('coaches, read soundly', () => {
  assert.deepEqual(soundCoaches(COACHES)[BAYAR], { active: true, place: 'MT Bogd, driving range', price30: 50000, price60: 80000 });
  for (const junk of [null, undefined, 'x', 7, [], [{ active: true }], true]) assert.deepEqual(soundCoaches(junk), {});
  const read = soundCoaches({
    ok: { active: true, place: '  Range  ', price30: '50000', price60: 80000.4 },
    'not/one': { active: true }, constructor: { active: true }, '': { active: true },
    list: [true], word: 'yes', none: null, num: 5,
    odd: { active: 'true', place: 7, price30: -50000, price60: 'free' },
    long: { active: true, place: 'я'.repeat(500), price30: {}, price60: [80000] },
    big: { active: true, price30: 1e300, price60: Infinity },
    half: { active: true, price30: 49999.5, price60: 0.4 },
  });
  assert.deepEqual(Object.keys(read).sort(), ['big', 'half', 'long', 'odd', 'ok']);
  assert.deepEqual(read.ok, { active: true, place: 'Range', price30: 50000, price60: 80000 });
  assert.deepEqual(read.odd, { active: false, place: '', price30: 0, price60: 0 });
  assert.equal(read.long.place.length, MOST_PLACE);
  assert.deepEqual([read.long.price30, read.long.price60], [0, 0]);
  // An amount is whole, to the nearer side; and what rounds to nought is none.
  assert.deepEqual([read.half.price30, read.half.price60], [50000, 0]);
  // Read no higher than a million million; what has no end is none.
  assert.deepEqual([read.big.price30, read.big.price60], [1e12, 0]);
  // Whatever is written, the price a row shows is one V1's own rule would show.
  assert.deepEqual([priceOf(read.big, 30), priceOf(read.big, 60)], [10000000, 0]);
});

test('a word is cut by the letter, and no space is left around it', () => {
  const place = (v) => soundCoaches({ c: { active: true, place: v } }).c.place;
  assert.equal(place(`${'я'.repeat(MOST_PLACE - 1)} я`), 'я'.repeat(MOST_PLACE - 1), 'a space at the cut');
  assert.equal(place(`   ${'я'.repeat(MOST_PLACE + 9)}`), 'я'.repeat(MOST_PLACE), 'spaces in front take none of the room');
  assert.equal(place(`${' '.repeat(900)}Range`), 'Range');
  // A letter written in two halves is one letter, and is not cut in two — whatever stands in front of it.
  assert.equal(place('😀'.repeat(MOST_PLACE + 9)), '😀'.repeat(MOST_PLACE));
  assert.equal(place(`   ${'😀'.repeat(MOST_PLACE + 9)}`), '😀'.repeat(MOST_PLACE));
  assert.equal(place(`я${'😀'.repeat(MOST_PLACE + 9)}`), `я${'😀'.repeat(MOST_PLACE - 1)}`);
});

test('the numbers the rules name, and the lengths the database holds a word to', () => {
  // Sixty coaches, a hundred lessons, sixty programs in a list, two thousand times of one coach.
  assert.deepEqual([MOST_COACHES, MOST_LESSONS, MOST_PROGRAMS, MOST_SLOTS], [60, 100, 60, 2000]);
  // A notice's heading and its line: two hundred letters each.
  assert.equal(MOST_NOTICE, 200);
  // A place, a title and a price's name are cut where the database would refuse a longer one.
  const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules;
  const most = (rule) => Number(/\.length <= (\d+)$/.exec(rule['.validate'])[1]);
  const program = rules.coachPrograms.$coachId.$programId;
  assert.deepEqual([most(rules.coaches.$coachId.place), most(program.title), most(program.options.$i.label)], [MOST_PLACE, MOST_TITLE, MOST_LABEL]);
  assert.deepEqual([MOST_PLACE, MOST_TITLE, MOST_LABEL], [120, 80, 40]);
});

test('a coach\'s times, read soundly', () => {
  const read = soundSlots({
    ...Object.fromEntries([slot(at(16, 10)), slot(at(16, 11), 30, 'booked', 50000)]),
    'bad/key': { start: at(16, 12), minutes: 60, status: 'open' },
    toString: { start: at(16, 12), minutes: 60, status: 'open' },
    s_none: null, s_word: 'open', s_list: [at(16, 12)], s_nostart: { minutes: 60, status: 'open' },
    s_text: { start: 'tomorrow', minutes: 60, status: 'open' },
    s_far: { start: 9e15, minutes: 60, status: 'open' },
    s_neg: { start: -1, minutes: 60, status: 'open' },
    s_figures: { start: String(at(16, 13)), minutes: '30', status: 'open', price: '50000' },
    s_odd: { start: at(16, 14), minutes: 45, status: 'taken', price: -80000 },
    s_bare: { start: at(16, 15) },
  });
  assert.deepEqual(read, {
    [slotId(at(16, 10))]: { start: at(16, 10), minutes: 60, status: 'open', price: 80000 },
    [slotId(at(16, 11))]: { start: at(16, 11), minutes: 30, status: 'booked', price: 50000 },
    s_figures: { start: at(16, 13), minutes: 30, status: 'open', price: 50000 },
    s_odd: { start: at(16, 14), minutes: 60, status: null, price: 0 },
    s_bare: { start: at(16, 15), minutes: 60, status: null, price: 0 },
  });
  for (const junk of [null, undefined, 'x', 7, [], [{ start: at(16, 10) }], true]) assert.deepEqual(soundSlots(junk), {});
  // From a moment on: one that begins at it is in, one a millisecond before it is out.
  const from = soundSlots(Object.fromEntries([slot(NOW - 1), slot(NOW), slot(NOW + 1)]), NOW);
  assert.deepEqual(Object.keys(from), [slotId(NOW), slotId(NOW + 1)]);
});

test('of a coach\'s times the soonest are read, and with them any a lesson names', () => {
  const many = Object.fromEntries(Array.from({ length: MOST_SLOTS + 50 }, (_, i) => slot(at(16, 0) + i * 30 * MIN, 30)));
  const far = slotId(at(16, 0) + (MOST_SLOTS + 40) * 30 * MIN);
  assert.equal(Object.keys(soundSlots(many)).length, MOST_SLOTS);
  assert.equal(soundSlots(many)[far], undefined);
  const kept = soundSlots(many, 0, new Set([far, 'no-such-time']));
  assert.equal(Object.keys(kept).length, MOST_SLOTS + 1);
  assert.equal(kept[far].start, at(16, 0) + (MOST_SLOTS + 40) * 30 * MIN);
  // The soonest, whatever order they are kept in.
  const jumbled = Object.fromEntries(Object.entries(many).reverse());
  assert.deepEqual(Object.keys(soundSlots(jumbled)).slice(0, 3), [slotId(at(16, 0)), slotId(at(16, 0, 30)), slotId(at(16, 1))]);
  // Of two at one moment where the count runs out: the earlier key, whichever the database handed over first.
  const last = { start: at(16, 0) + MOST_SLOTS * 30 * MIN, minutes: 30, status: 'open', price: 0 };
  const tied = { s_b: last, ...Object.fromEntries(Object.entries(many).slice(0, MOST_SLOTS - 1)), s_a: last };
  assert.deepEqual([Object.keys(soundSlots(tied)).length, Object.keys(soundSlots(tied)).at(-1), soundSlots(tied).s_b], [MOST_SLOTS, 's_a', undefined]);

  // On the page: a lesson far down a long list of times is still a lesson, not one left behind.
  const booked = { ...many, [far]: { ...many[far], status: 'booked' } };
  const page = hub({ slots: { [BAYAR]: booked }, lessons: Object.fromEntries([lesson(BAYAR, at(16, 0) + (MOST_SLOTS + 40) * 30 * MIN, 30)]) });
  assert.deepEqual([page.lessons[0].gone, page.lessons[0].price], [false, 80000]);
  assert.equal(page.coaches.find(c => c.id === BAYAR).more, MOST_SLOTS - 1);

  // Times long over take none of the room: after two thousand of them, the one open tomorrow is still the next.
  const over = Object.fromEntries(Array.from({ length: MOST_SLOTS }, (_, i) => slot(NOW - 2 * HOUR - i * 30 * MIN, 30)));
  const after = hub({ slots: { [BAYAR]: { ...over, ...Object.fromEntries([slot(at(16, 10))]) } }, lessons: {} });
  assert.deepEqual([after.coaches.find(c => c.id === BAYAR).next, after.coaches.find(c => c.id === BAYAR).more], [at(16, 10), 0]);
});

test('a member\'s lessons, read soundly', () => {
  const key = lessonKey(BAYAR, slotId(at(18, 10)));
  const read = (record, k = key) => soundLessons({ [k]: record }, NOW);
  assert.deepEqual(read(LESSONS[key]), { [key]: { coachId: BAYAR, slotId: slotId(at(18, 10)), start: at(18, 10), minutes: 60 } });
  assert.deepEqual(read({ ...LESSONS[key], start: String(at(18, 10)), minutes: '30' })[key], { coachId: BAYAR, slotId: slotId(at(18, 10)), start: at(18, 10), minutes: 30 });
  // No lesson: not a record, no moment, a moment gone by, or a key that cannot stand in an address.
  for (const none of [null, undefined, 'x', 7, [], [at(18, 10)], true, {}, { coachId: BAYAR, slotId: 's1' }, { ...LESSONS[key], start: 'soon' },
    { ...LESSONS[key], start: {} }, { ...LESSONS[key], start: [at(18, 10)] }, { ...LESSONS[key], start: NOW }, { ...LESSONS[key], start: 9e15 }, { ...LESSONS[key], start: -1 }]) {
    assert.deepEqual(read(none), {}, JSON.stringify(none));
  }
  for (const k of ['a/b', 'constructor', '__proto__', 'a b', '', 'ө_1']) assert.deepEqual(soundLessons(JSON.parse(`{${JSON.stringify(k)}:${JSON.stringify(LESSONS[key])}}`), NOW), {}, k);
  // A lesson that names no coach or no time one can go to: listed, and found nowhere.
  for (const [coachId, id] of [[undefined, 's1'], [BAYAR, undefined], ['a/b', 's1'], [BAYAR, '../x'], ['constructor', 's1'], [BAYAR, 'toString'], [5, 's1'], [{}, []], ['', '']]) {
    assert.deepEqual(read({ coachId, slotId: id, start: at(18, 10), minutes: 60 })[key], { coachId: '', slotId: '', start: at(18, 10), minutes: 60 });
  }
  // A length that is neither thirty nor sixty is sixty.
  for (const minutes of [45, 0, -30, 600, 'long', null, {}, [30], 30.5]) assert.equal(read({ ...LESSONS[key], minutes })[key].minutes, 60, String(minutes));
  for (const junk of [null, undefined, 'x', 7, [], true]) assert.deepEqual(soundLessons(junk, NOW), {});
  // Of two at one moment where the count runs out: the earlier key, whichever the database handed over first.
  const end = { coachId: BAYAR, slotId: 's1', start: at(30), minutes: 60 };
  const tied = { l_b: end, ...Object.fromEntries(Array.from({ length: MOST_LESSONS - 1 }, (_, i) => lesson(BAYAR, at(16, 0) + i * HOUR))), l_a: end };
  assert.deepEqual([Object.keys(soundLessons(tied, NOW)).length, Object.keys(soundLessons(tied, NOW)).at(-1), soundLessons(tied, NOW).l_b], [MOST_LESSONS, 'l_a', undefined]);
});

test('a lesson that names a coach or a time that is no address is shown as left behind, to be taken off the list', () => {
  const page = hub({ lessons: { odd_one: { coachId: 'constructor', slotId: 'name', start: at(18, 10), minutes: 60 }, odd_two: { coachId: BAYAR, slotId: `${slotId(at(18, 10))}/status`, start: at(19, 10), minutes: 30 } } });
  assert.deepEqual(page.lessons, [
    { key: 'odd_one', coachId: null, slotId: null, start: at(18, 10), minutes: 60, price: 0, gone: true, want: null, mayCancel: false },
    { key: 'odd_two', coachId: null, slotId: null, start: at(19, 10), minutes: 30, price: 0, gone: true, want: null, mayCancel: false },
  ]);
});

test('programs, read soundly', () => {
  const read = soundPrograms({
    [BAYAR]: {
      ok: program('  Анхан шат  ', { level: 'beginner', thumb: PIC, createdAt: 77, options: [{ label: ' 10 хичээл ', price: '1200000' }, { label: '', price: 5 }, null, 'x', { price: 9 }, { label: 'Нэг', price: -5 }] }),
      odd: { title: 'Odd', level: 'expert', options: 'many', thumb: 7, active: 'true', createdAt: 'yesterday' },
      map: program('Map', { options: { 0: { label: 'a', price: 1 }, 3: { label: 'b', price: 2 } } }),
      many: program('Many', { options: Array.from({ length: 9 }, (_, i) => ({ label: `o${i}`, price: i })) }),
      long: program('т'.repeat(300), { options: [{ label: 'л'.repeat(100), price: 1 }], thumb: `data:image/png;base64,${'A'.repeat(THUMB_MAX_CHARS)}` }),
      untitled: program(''), spaces: program('   '), numbered: program(5), none: null, word: 'x', list: [program('In a list')],
      'bad/key': program('Bad key'), constructor: program('Constructor'),
      edge: program('Edge', { thumb: 'A'.repeat(THUMB_MAX_CHARS), createdAt: 8.64e15 }),
      pics: program('Pics', { thumb: [PIC], createdAt: 9e15 }),
      shaped: program('Shaped', { thumb: { length: 3 }, createdAt: -5 }),
    },
    'bad/coach': { p: program('x') }, toString: { p: program('x') }, [ALTAN]: 'none', [OFF]: [program('x')], [NOBODY]: { untitled: program('') },
  });
  assert.deepEqual(Object.keys(read), [BAYAR]);
  assert.deepEqual(Object.keys(read[BAYAR]).sort(), ['edge', 'long', 'many', 'map', 'odd', 'ok', 'pics', 'shaped']);
  // A picture as long as a thumbnail may be is one, and so is the last moment a calendar has; a picture that is no word is none, nor is a moment past the last or before nought one.
  assert.deepEqual([read[BAYAR].edge.thumb.length, read[BAYAR].edge.createdAt], [THUMB_MAX_CHARS, 8.64e15]);
  assert.deepEqual([read[BAYAR].pics.thumb, read[BAYAR].pics.createdAt, read[BAYAR].shaped.thumb, read[BAYAR].shaped.createdAt], [null, 0, null, 0]);
  assert.deepEqual(read[BAYAR].ok, { title: 'Анхан шат', level: 'beginner', options: [{ label: '10 хичээл', price: 1200000 }, { label: 'Нэг', price: 0 }], thumb: PIC, active: true, createdAt: 77 });
  assert.deepEqual(read[BAYAR].odd, { title: 'Odd', level: 'all', options: [], thumb: null, active: false, createdAt: 0 });
  assert.deepEqual(read[BAYAR].map.options, [{ label: 'a', price: 1 }, { label: 'b', price: 2 }]);
  assert.equal(read[BAYAR].many.options.length, 6);
  assert.deepEqual([read[BAYAR].long.title.length, read[BAYAR].long.options[0].label.length, read[BAYAR].long.thumb], [MOST_TITLE, MOST_LABEL, null]);
  for (const junk of [null, undefined, 'x', 7, [], true]) assert.deepEqual(soundPrograms(junk), {});
});

test('a level that is none of the four is «all»', () => {
  for (const level of ['expert', '', null, undefined, 5, {}, 'Beginner']) {
    const page = hub({ programs: { [ALTAN]: { p_short: { ...PROGRAMS[ALTAN].p_short, level } } }, joined: {} });
    assert.equal(page.programs[0].level, 'all', String(level));
  }
});

test('wantedStart: the moment a request asks for', () => {
  assert.equal(wantedStart({ playerId: ME, wantStart: at(19, 10), at: 1 }), at(19, 10));
  for (const none of [null, undefined, 'x', 7, [], {}, { wantStart: 0 }, { wantStart: NaN }, { wantStart: '' }, { wantStart: true }]) assert.equal(wantedStart(none), null);
  // The last moment a calendar has is one, and the millisecond after it is none.
  assert.deepEqual([wantedStart({ wantStart: 8.64e15 }), wantedStart({ wantStart: 8.64e15 + 1 })], [8.64e15, null]);
});

test('so many are listed and no more', () => {
  const now = NOW;
  // Handed over the last first: it is the key that tells which sixty.
  const coaches = Object.fromEntries(Array.from({ length: MOST_COACHES + 5 }, (_, i) => [`c_${String(i).padStart(3, '0')}`, { active: true }]).reverse());
  const programs = { c_000: Object.fromEntries(Array.from({ length: MOST_PROGRAMS + 7 }, (_, i) => [`p_${String(i).padStart(3, '0')}`, program(`P${i}`, { createdAt: 1000 + i })])) };
  const joined = Object.fromEntries(Object.keys(programs.c_000).map((id, i) => joinedTo('c_000', id, 500 + i)));
  const lessons = Object.fromEntries(Array.from({ length: MOST_LESSONS + 9 }, (_, i) => lesson('c_000', at(16, 0) + i * HOUR)));
  const page = coachingHub({ coaches, slots: {}, lessons, changes: {}, programs, joined, memberId: ME, isMember: () => true, nameOf: () => '', now });
  assert.equal(page.coaches.length, MOST_COACHES);
  assert.deepEqual([page.coaches[0].id, page.coaches.at(-1).id], ['c_000', `c_${String(MOST_COACHES - 1).padStart(3, '0')}`], 'the first by key');
  assert.equal(page.programs.length, MOST_PROGRAMS);
  assert.equal(page.programs[0].id, `p_${String(MOST_PROGRAMS + 6).padStart(3, '0')}`, 'the newest');
  assert.equal(page.joined.length, MOST_PROGRAMS);
  assert.equal(page.joined[0].id, `p_${String(MOST_PROGRAMS + 6).padStart(3, '0')}`, 'the last asked for');
  assert.equal(page.lessons.length, MOST_LESSONS);
  assert.deepEqual([page.lessons[0].start, page.lessons.at(-1).start], [at(16, 0), at(16, 0) + (MOST_LESSONS - 1) * HOUR], 'the soonest');
  // What the page is to read is held to the same.
  const needs = hubNeeds({ coaches, lessons, programs, joined, now });
  assert.equal(needs.slots.length, MOST_COACHES);
  // The sixty are counted among the coaches switched on, whoever else is kept there.
  const mixed = { ...Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`a_${i}`, { active: false }])), ...coaches };
  assert.equal(coachingHub({ coaches: mixed, slots: {}, lessons: {}, changes: {}, programs: {}, joined: {}, memberId: ME, isMember: () => true, nameOf: () => '', now }).coaches.length, MOST_COACHES);
});

test('whatever is handed over is read without a throw, and nothing handed over is changed', () => {
  const junk = [null, undefined, 0, 7, -1, NaN, '', 'x', true, false, [], [1, 2], {}, { a: 1 }, { constructor: 1 }, [null], [{ start: 5 }], '__proto__'];
  const places = ['coaches', 'slots', 'lessons', 'changes', 'programs', 'joined'];
  let read = 0;
  for (const place of places) {
    for (const value of junk) {
      const page = hub({ [place]: value });
      assert.ok(Array.isArray(page.lessons) && Array.isArray(page.coaches) && Array.isArray(page.programs) && Array.isArray(page.joined));
      read += 1;
    }
  }
  // Junk one level down: under a coach, under a lesson, under a program.
  for (const value of junk) {
    hub({ coaches: { [BAYAR]: value, [ALTAN]: COACHES[ALTAN] } });
    hub({ slots: { [BAYAR]: value } });
    hub({ slots: { [BAYAR]: { [slotId(at(18, 10))]: value } } });
    hub({ lessons: { [lessonKey(BAYAR, slotId(at(18, 10)))]: value } });
    hub({ changes: { [lessonKey(BAYAR, slotId(at(18, 10)))]: value } });
    hub({ programs: { [BAYAR]: value } });
    hub({ programs: { [BAYAR]: { p_begin: value } } });
    hub({ programs: { [BAYAR]: { p_begin: { ...PROGRAMS[BAYAR].p_begin, options: value } } } });
    hub({ joined: { some: value } });
    read += 9;
  }
  assert.equal(read, places.length * junk.length + 9 * junk.length);
  // The club above is frozen through and through: a rule that wrote to it would have thrown by now.
  assert.ok(Object.isFrozen(COACHES[BAYAR]) && Object.isFrozen(SLOTS[BAYAR]) && Object.isFrozen(PROGRAMS[BAYAR].p_begin.options));
});

// ---- The three changes ----

/** The database, as far as a change needs one: what was written, in order, and who was told. */
function standIn({ refuse = false, noticeFails = false } = {}) {
  const done = [];
  return {
    done,
    io: {
      write: async (writes) => { done.push(['write', writes]); if (refuse) throw new Error('PERMISSION_DENIED'); },
      sendNotice: (memberId, notice) => {
        done.push(['notice', memberId, notice]);
        if (noticeFails === 'throws') throw new Error('no');
        return noticeFails ? Promise.reject(new Error('no')) : Promise.resolve();
      },
    },
  };
}
const NOTICE = { title: 'Хичээл цуцлагдлаа', body: 'Тэмүүлэн Бат · 5-р сарын 18 · Даваа 10:00' };
const monday = () => hub().lessons.find(l => l.start === at(18, 10));
const tonight = () => hub().lessons.find(l => l.start === at(15, 18));
const asked = () => hub().lessons.find(l => l.coachId === OFF);
const left = () => hub().lessons.find(l => l.gone);

test('the notice a coach is sent is V1\'s record', () => {
  assert.deepEqual(coachNotice('Хичээл цуцлагдлаа', 'Бат · Маргааш · Бямба 10:00'), v1CoachNotify(BAYAR, 'Хичээл цуцлагдлаа', 'Бат · Маргааш · Бямба 10:00', { id: ME }).record);
  assert.deepEqual(coachNotice('a', 'b', '#/coaching/me'), v1CoachNotify(BAYAR, 'a', 'b', { id: ME }, '#/coaching/me').record);
  // Words only, and no longer than a notice is.
  assert.deepEqual(coachNotice({}, ['x']), { type: 'tn_sched', kind: 'coach', title: '', body: '', link: '#/coaching' });
  assert.equal(coachNotice('x'.repeat(900), 'y'.repeat(900)).body.length, MOST_NOTICE);
});

test('cancelling a lesson: V1\'s one write, then the coach is told', async () => {
  const db = standIn();
  assert.deepEqual(await cancelLesson({ io: db.io, lesson: monday(), memberId: ME, notice: NOTICE, now: NOW }), { ok: true });
  assert.deepEqual(db.done, [
    ['write', cancelWrites(BAYAR, slotId(at(18, 10)), ME)],
    ['notice', BAYAR, { type: 'tn_sched', kind: 'coach', title: NOTICE.title, body: NOTICE.body, link: '#/coaching' }],
  ]);
  // The four places of V1's write, spelt out.
  assert.deepEqual(db.done[0][1], {
    [`coachBookings/${BAYAR}/${slotId(at(18, 10))}`]: null,
    [`playerLessons/${ME}/${BAYAR}_${slotId(at(18, 10))}`]: null,
    [`coachChanges/${BAYAR}/${slotId(at(18, 10))}`]: null,
    [`coachSlots/${BAYAR}/${slotId(at(18, 10))}/status`]: 'open',
  });
  // Who V1 tells, and with what.
  assert.deepEqual({ to: db.done[1][1], record: db.done[1][2] }, v1CoachNotify(BAYAR, NOTICE.title, NOTICE.body, { id: ME }));
});

test('cancelling: twelve hours before is the last moment, by the clock handed in', async () => {
  const start = at(18, 10);
  const edge = standIn();
  assert.deepEqual(await cancelLesson({ io: edge.io, lesson: monday(), memberId: ME, notice: NOTICE, now: start - CANCEL_MS }), { ok: true });
  assert.equal(edge.done.length, 2);
  for (const now of [start - CANCEL_MS + 1, start - 1, start, start + HOUR]) {
    const db = standIn();
    assert.deepEqual(await cancelLesson({ io: db.io, lesson: monday(), memberId: ME, notice: NOTICE, now }), { ok: false, why: 'late' });
    assert.deepEqual(db.done, [], 'nothing is sent');
  }
  // The page may have shown the button a while ago: it is the moment of the press that counts.
  const stale = { ...tonight(), mayCancel: true };
  const db = standIn();
  assert.deepEqual(await cancelLesson({ io: db.io, lesson: stale, memberId: ME, notice: NOTICE, now: NOW }), { ok: false, why: 'late' });
  assert.deepEqual(db.done, []);
});

test('cancelling: refused by the database, nobody is told; a notice that fails undoes nothing', async () => {
  const refused = standIn({ refuse: true });
  assert.deepEqual(await cancelLesson({ io: refused.io, lesson: monday(), memberId: ME, notice: NOTICE, now: NOW }), { ok: false, why: 'refused' });
  assert.deepEqual(refused.done.map(d => d[0]), ['write']);
  for (const noticeFails of [true, 'throws']) {
    const db = standIn({ noticeFails });
    assert.deepEqual(await cancelLesson({ io: db.io, lesson: monday(), memberId: ME, notice: NOTICE, now: NOW }), { ok: true });
    assert.deepEqual(db.done.map(d => d[0]), ['write', 'notice']);
  }
  // No heading, no notice — and the lesson is cancelled all the same.
  for (const notice of [null, undefined, {}, { title: '   ', body: 'x' }, { title: 7 }]) {
    const db = standIn();
    assert.deepEqual(await cancelLesson({ io: db.io, lesson: monday(), memberId: ME, notice, now: NOW }), { ok: true });
    assert.deepEqual(db.done.map(d => d[0]), ['write']);
  }
  // A coach is not told of what they did themselves (V1).
  const own = standIn();
  assert.deepEqual(await cancelLesson({ io: own.io, lesson: { ...monday(), coachId: ME }, memberId: ME, notice: NOTICE, now: NOW }), { ok: true });
  assert.deepEqual(own.done.map(d => d[0]), ['write']);
});

test('nothing is written for a lesson the page did not offer the change for', async () => {
  const not = { ok: false, why: 'not' };
  for (const [lesson, memberId] of [
    [left(), ME], [null, ME], [undefined, ME], [{}, ME], [monday(), ''], [monday(), null], [monday(), 'a/b'], [monday(), 'constructor'],
    [{ ...monday(), coachId: null }, ME], [{ ...monday(), coachId: 'a/b' }, ME], [{ ...monday(), slotId: `${slotId(at(18, 10))}/status` }, ME],
    [{ ...monday(), slotId: null }, ME], [{ ...monday(), gone: undefined }, ME], [{ ...monday(), gone: 'no' }, ME],
  ]) {
    const db = standIn();
    assert.deepEqual(await cancelLesson({ io: db.io, lesson, memberId, notice: NOTICE, now: NOW }), not);
    assert.deepEqual(await takeBackRequest({ io: db.io, lesson: lesson && { ...lesson, want: at(19, 10) }, memberId }), not);
    assert.deepEqual(db.done, []);
  }
  // Taking a lesson off the list is for one left behind, under a key that can stand in an address.
  for (const [lesson, memberId] of [[monday(), ME], [null, ME], [{}, ME], [left(), ''], [left(), 'a/b'], [{ ...left(), key: 'a/b' }, ME], [{ ...left(), key: '' }, ME],
    [{ ...left(), key: null }, ME], [{ ...left(), gone: 'yes' }, ME]]) {
    const db = standIn();
    assert.deepEqual(await dropLesson({ io: db.io, lesson, memberId }), not);
    assert.deepEqual(db.done, []);
  }
});

test('taking a request back: V1\'s write, and nobody is told', async () => {
  const db = standIn();
  assert.deepEqual(await takeBackRequest({ io: db.io, lesson: asked(), memberId: ME }), { ok: true });
  assert.deepEqual(db.done, [['write', dropChangeWrites(OFF, slotId(at(21, 10)))]]);
  assert.deepEqual(db.done[0][1], { [`coachChanges/${OFF}/${slotId(at(21, 10))}`]: null });
  // A lesson with no request has none to take back, nor has one that says nothing of a request.
  const none = standIn();
  assert.deepEqual(await takeBackRequest({ io: none.io, lesson: monday(), memberId: ME }), { ok: false, why: 'not' });
  const { want, ...silent } = asked();
  assert.equal(want, at(22, 10));
  for (const lesson of [silent, { ...silent, want: undefined }]) assert.deepEqual(await takeBackRequest({ io: none.io, lesson, memberId: ME }), { ok: false, why: 'not' });
  assert.deepEqual(none.done, []);
  const refused = standIn({ refuse: true });
  assert.deepEqual(await takeBackRequest({ io: refused.io, lesson: asked(), memberId: ME }), { ok: false, why: 'refused' });
  // Inside the twelve hours a request can still be taken back: it is the cancel that is too late.
  const late = standIn();
  assert.deepEqual(await takeBackRequest({ io: late.io, lesson: { ...tonight(), want: at(16, 18) }, memberId: ME }), { ok: true });
});

test('taking a lesson left behind off the list: V1\'s write, and nobody is told', async () => {
  const db = standIn();
  assert.deepEqual(await dropLesson({ io: db.io, lesson: left(), memberId: ME }), { ok: true });
  assert.deepEqual(db.done, [['write', dropLessonWrites(ME, lessonKey(BAYAR, slotId(at(25, 10))))]]);
  assert.deepEqual(db.done[0][1], { [`playerLessons/${ME}/${BAYAR}_${slotId(at(25, 10))}`]: null });
  const refused = standIn({ refuse: true });
  assert.deepEqual(await dropLesson({ io: refused.io, lesson: left(), memberId: ME }), { ok: false, why: 'refused' });
  // One that names no coach one can go to is removed by its own key all the same.
  const odd = hub({ lessons: { odd_one: { coachId: 'a/b', slotId: 'x', start: at(18, 10), minutes: 60 } } }).lessons[0];
  const gone = standIn();
  assert.deepEqual(await dropLesson({ io: gone.io, lesson: odd, memberId: ME }), { ok: true });
  assert.deepEqual(gone.done[0][1], { [`playerLessons/${ME}/odd_one`]: null });
});

test('after each change the page says what the database then holds', async () => {
  // The database, whole, and a page read off it.
  let tree = { coachSlots: SLOTS, playerLessons: { [ME]: LESSONS }, coachChanges: {}, coachBookings: {} };
  for (const [name, c] of Object.entries(CHANGES)) {
    const [coachId, id] = name.split('/');
    tree = applyWrites(tree, changeRequestWrites(coachId, id, ME, c.wantStart, c.note, c.at));
  }
  for (const [, l] of Object.entries(LESSONS)) {
    if (SLOTS[l.coachId]?.[l.slotId]) tree = applyWrites(tree, { [`coachBookings/${l.coachId}/${l.slotId}`]: { playerId: ME, bookedAt: 1 } });
  }
  const io = { write: async (writes) => { tree = applyWrites(tree, writes); }, sendNotice: async () => {} };
  const page = () => coachingHub({
    coaches: COACHES, slots: tree.coachSlots, lessons: (tree.playerLessons || {})[ME], programs: PROGRAMS, joined: JOINED, memberId: ME, now: NOW,
    changes: Object.fromEntries(Object.entries(tree.coachChanges || {}).flatMap(([coachId, bySlot]) => Object.entries(bySlot).map(([id, c]) => [lessonKey(coachId, id), c]))),
    isMember: id => byId.has(id), nameOf: id => v1ListKey(byId.get(id)),
  });
  assert.deepEqual(page(), hub());

  // Cancelled: off the list, the booking gone, and the time open for the next member — one more after the coach's next.
  const before = page().coaches.find(c => c.id === BAYAR).more;
  assert.deepEqual(await cancelLesson({ io, lesson: page().lessons.find(l => l.start === at(18, 10)), memberId: ME, notice: NOTICE, now: NOW }), { ok: true });
  assert.equal(page().lessons.some(l => l.start === at(18, 10)), false);
  assert.equal(tree.coachBookings[BAYAR]?.[slotId(at(18, 10))], undefined);
  assert.equal(tree.coachSlots[BAYAR][slotId(at(18, 10))].status, 'open');
  assert.equal(page().coaches.find(c => c.id === BAYAR).more, before + 1);

  // The request taken back: the lesson stands, and asks for nothing.
  assert.equal(page().lessons.find(l => l.coachId === OFF).want, at(22, 10));
  assert.deepEqual(await takeBackRequest({ io, lesson: page().lessons.find(l => l.coachId === OFF), memberId: ME }), { ok: true });
  assert.deepEqual([page().lessons.find(l => l.coachId === OFF).want, page().lessons.find(l => l.coachId === OFF).gone], [null, false]);

  // The one left behind, taken off.
  assert.deepEqual(await dropLesson({ io, lesson: page().lessons.find(l => l.gone), memberId: ME }), { ok: true });
  assert.deepEqual(page().lessons.map(l => l.start), [at(15, 18), at(21, 10)]);

  // A lesson cancelled with a request waiting takes the request with it (V1's write).
  tree = applyWrites(tree, changeRequestWrites(OFF, slotId(at(21, 10)), ME, at(22, 10), '', 5));
  assert.deepEqual(await cancelLesson({ io, lesson: page().lessons.find(l => l.coachId === OFF), memberId: ME, notice: NOTICE, now: NOW }), { ok: true });
  assert.equal((tree.coachChanges || {})[OFF]?.[slotId(at(21, 10))], undefined);
  // …and booking it again by V1's own write puts it back as it was.
  tree = applyWrites(tree, bookingWrites(OFF, { id: slotId(at(21, 10)), start: at(21, 10), minutes: 60 }, ME, '', 9));
  assert.deepEqual(page().lessons.find(l => l.coachId === OFF), { key: lessonKey(OFF, slotId(at(21, 10))), coachId: OFF, slotId: slotId(at(21, 10)), start: at(21, 10), minutes: 60, price: 70000, gone: false, want: null, mayCancel: true });
});
