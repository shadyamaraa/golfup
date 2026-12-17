import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { lessonKey, slotId } from '@ubgolf/core/coaching';
import { enrollKey } from '@ubgolf/core/coaching-programs';
import {
  COACHING_ROUTES, LISTS, NOTHING_READ, cancelAskText, cancelNotice, coachingState, phoneOf, prune, troubleOf,
  type Act, type LessonRow, type Page, type Read, type Why,
} from '../src/coaching/coaching-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';
const ALTAN = 'u_1770000000002_altan2';
const OFF = 'u_1770000000003_off003';
const NOBODY = 'u_1770000000004_nobody';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A club's coaching, as the database hands it over (the club of scripts/test-member-coaching.mjs) ----

type Raw = Record<string, unknown>;
const MEMBERS = {
  [BAYAR]: { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' },
  [ALTAN]: { id: ALTAN, username: 'altan', firstName: 'Алтангэрэл', lastName: 'Очир' },
  [OFF]: { id: OFF, username: 'zorig', firstName: 'Зориг', lastName: 'Дорж' },
  // Switched on as a coach, and no member: nobody is shown them.
  [NOBODY]: null,
};
const COACHES = {
  [BAYAR]: { active: true, bio: 'PGA', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 },
  [ALTAN]: { active: true, place: '', price30: 0, price60: 0 },
  [OFF]: { active: false, place: 'Sky Resort', price30: 40000, price60: 70000 },
  [NOBODY]: { active: true, place: 'Somewhere', price30: 1000, price60: 2000 },
};
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = {
  [BAYAR]: Object.fromEntries([
    slot(at(16, 10)), slot(at(16, 11)), slot(at(16, 12), 30, 'open', 50000), slot(at(17, 10)), slot(at(17, 11)), slot(at(19, 10)),
    slot(at(18, 10), 60, 'booked'),                  // mine
    slot(at(20, 9), 60, 'booked'),                   // somebody else's
  ]),
  [ALTAN]: Object.fromEntries([slot(at(15, 18), 60, 'booked', 70000)]),          // mine, tonight
  [OFF]: Object.fromEntries([slot(at(21, 10), 60, 'booked', 70000), slot(at(22, 10), 60, 'open', 70000)]),   // mine, with a coach switched off since
  [NOBODY]: Object.fromEntries([slot(at(16, 8))]),
};
const lesson = (coachId: string, start: number, minutes = 60): [string, Raw] =>
  [lessonKey(coachId, slotId(start)), { coachId, slotId: slotId(start), start, minutes }];
const KEY = {
  tonight: lessonKey(ALTAN, slotId(at(15, 18))),
  monday: lessonKey(BAYAR, slotId(at(18, 10))),
  moving: lessonKey(OFF, slotId(at(21, 10))),
  withdrawn: lessonKey(BAYAR, slotId(at(25, 10))),
};
const LESSONS = Object.fromEntries([
  lesson(BAYAR, at(18, 10)),
  lesson(ALTAN, at(15, 18)),
  lesson(OFF, at(21, 10)),
  lesson(BAYAR, at(14, 10)),                         // yesterday's: over
  lesson(BAYAR, at(25, 10)),                         // the coach withdrew the time since
]);
const REQUEST = { playerId: ME, wantStart: at(22, 10), at: at(15, 9), note: 'Ажилтай' };
const program = (title: string, more: Raw = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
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
const joinedTo = (coachId: string, id: string, when: number): [string, Raw] => [enrollKey(coachId, id), { coachId, programId: id, at: when }];
const JOINED = Object.fromEntries([
  joinedTo(ALTAN, 'p_short', at(12)),
  joinedTo(ALTAN, 'p_hidden', at(13)),                // hidden since: still the member's to see
  joinedTo(OFF, 'p_off', at(11)),                     // its coach switched off since: still the member's to see
  joinedTo(BAYAR, 'p_gone', at(14)),                  // removed since
]);

const LISTS_READ = { coaches: COACHES, lessons: LESSONS, programs: PROGRAMS, joined: JOINED };
/** Everything the page asks for, read. */
const WHOLE: Read = {
  ...LISTS_READ,
  slots: SLOTS,
  members: MEMBERS,
  changes: { [KEY.tonight]: null, [KEY.monday]: null, [KEY.moving]: REQUEST },
  phones: { [ALTAN]: '9911-2233' },
};
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(WHOLE);

const state = (read: Read, more: Partial<Parameters<typeof coachingState>[1]> = {}) =>
  coachingState(read, { memberId: ME, now: NOW, lang: 'mn', t, ...more });
const pageOf = (read: Read, more: Partial<Parameters<typeof coachingState>[1]> = {}): Page => {
  const { page } = state(read, more);
  assert.ok(page, 'the page is whole');
  return page;
};
const rowOf = (page: Page, key: string): LessonRow => {
  const row = page.lessons.find(l => l.key === key);
  assert.ok(row, `a lesson ${key}`);
  return row;
};
/** `read` with one part put in the place of what it has. */
const withPart = <K extends 'slots' | 'members' | 'changes' | 'phones'>(read: Read, part: K, more: Read[K]): Read => ({ ...read, [part]: { ...read[part], ...more } });
const without = <V>(map: Record<string, V>, ...keys: string[]) => Object.fromEntries(Object.entries(map).filter(([k]) => !keys.includes(k)));

// ---- What the page waits for ----

test('nothing is told until the four lists have answered', () => {
  assert.deepEqual(LISTS, ['coaches', 'lessons', 'programs', 'joined']);
  assert.deepEqual(state(NOTHING_READ), { needs: null, page: null });
  for (const missing of LISTS) {
    const read: Read = { ...WHOLE, [missing]: undefined };
    assert.deepEqual(state(read), { needs: null, page: null }, missing);
  }
});

test('a list that answered with nothing has answered: a club with no coaching is an empty page', () => {
  const read: Read = { ...NOTHING_READ, coaches: null, lessons: null, programs: null, joined: null };
  assert.deepEqual(state(read), {
    needs: { members: [], slots: [], changes: [], phones: [] },
    page: { desk: false, lessons: [], joined: [], programs: [], coaches: [] },
  });
});

test('what the page asks for, as far as what it has read tells', () => {
  // The four lists: whose record and whose times. A coach switched off is asked after for the lesson and the program the member has with them.
  let read: Read = { ...NOTHING_READ, ...LISTS_READ };
  let { needs, page } = state(read);
  assert.equal(page, null);
  assert.deepEqual(needs, { members: [BAYAR, ALTAN, OFF, NOBODY], slots: [BAYAR, ALTAN, OFF, NOBODY], changes: [], phones: [] });

  // A coach's times answer: the lesson with them is seen to stand, and its request is asked after.
  read = withPart(read, 'slots', { [BAYAR]: SLOTS[BAYAR] });
  ({ needs, page } = state(read));
  assert.equal(page, null);
  assert.deepEqual(needs?.changes, [{ key: KEY.monday, coachId: BAYAR, slotId: slotId(at(18, 10)) }]);
  assert.deepEqual(needs?.phones, []);

  // Tonight's is too late to cancel: its coach's number is asked for, and nobody else's.
  read = withPart(read, 'slots', { [ALTAN]: SLOTS[ALTAN], [OFF]: SLOTS[OFF], [NOBODY]: SLOTS[NOBODY] });
  ({ needs, page } = state(read));
  assert.equal(page, null);
  assert.deepEqual(needs?.changes.map(c => c.key), [KEY.tonight, KEY.monday, KEY.moving]);
  assert.deepEqual(needs?.phones, [ALTAN]);

  // Each of the rest holds the page back while it is missing.
  read = { ...read, members: MEMBERS, changes: WHOLE.changes, phones: WHOLE.phones };
  assert.ok(state(read).page);
  assert.equal(state({ ...read, members: without(MEMBERS, NOBODY) }).page, null, 'a member');
  assert.equal(state({ ...read, slots: without(SLOTS, NOBODY) }).page, null, 'a coach\'s times');
  assert.equal(state({ ...read, changes: without(WHOLE.changes, KEY.monday) }).page, null, 'a request');
  assert.equal(state({ ...read, phones: {} }).page, null, 'a number');
});

test('the times of a coach that answered with nothing are an answer', () => {
  // No time left: the lessons with that coach read as withdrawn, and nothing more is asked about them.
  const read = withPart(WHOLE, 'slots', { [BAYAR]: null });
  const { needs } = state(read);
  assert.deepEqual(needs?.changes.map(c => c.key), [KEY.tonight, KEY.moving]);
  const page = pageOf(read);
  assert.deepEqual(page.lessons.map(l => [l.key, l.gone]), [[KEY.tonight, false], [KEY.monday, true], [KEY.moving, false], [KEY.withdrawn, true]]);
});

test('what was asked for is not let go of while something new is on its way', () => {
  // A coach is switched on: until their record and times are read the page waits — and still asks for what it showed.
  const NEW = 'u_1770000000009_new009';
  const read: Read = { ...WHOLE, coaches: { ...COACHES, [NEW]: { active: true, place: '', price30: 0, price60: 0 } } };
  const { needs, page } = state(read);
  assert.equal(page, null);
  assert.deepEqual(needs?.members, [BAYAR, ALTAN, OFF, NOBODY, NEW]);
  assert.deepEqual(needs?.slots, [BAYAR, ALTAN, OFF, NOBODY, NEW]);
  assert.deepEqual(needs?.changes.map(c => c.key), [KEY.tonight, KEY.monday, KEY.moving]);
  assert.deepEqual(needs?.phones, [ALTAN]);
});

// ---- The page ----

test('the page: lessons, programs asked for, programs on offer, coaches', () => {
  const { needs, page } = state(WHOLE);
  assert.deepEqual(needs, {
    members: [BAYAR, ALTAN, OFF, NOBODY],
    slots: [BAYAR, ALTAN, OFF, NOBODY],
    changes: [
      { key: KEY.tonight, coachId: ALTAN, slotId: slotId(at(15, 18)) },
      { key: KEY.monday, coachId: BAYAR, slotId: slotId(at(18, 10)) },
      { key: KEY.moving, coachId: OFF, slotId: slotId(at(21, 10)) },
    ],
    phones: [ALTAN],
  });
  assert.ok(page);
  assert.equal(page.desk, false);
  assert.deepEqual(page.lessons.map(({ lesson: _, ...row }) => row), [
    {
      key: KEY.tonight, coach: 'О. Алтангэрэл', initials: 'ОА', facts: '60 мин · 70,000₮', time: '18:00', day: 'Ба 5/15',
      said: 'О. Алтангэрэл, Ба 5/15, 18:00, 60 мин · 70,000₮', gone: false, pending: null, mayCancel: false, phone: '99112233',
    },
    {
      key: KEY.monday, coach: 'Н. Баярсайхан', initials: 'НБ', facts: '60 мин · 80,000₮', time: '10:00', day: 'Да 5/18',
      said: 'Н. Баярсайхан, Да 5/18, 10:00, 60 мин · 80,000₮', gone: false, pending: null, mayCancel: true, phone: null,
    },
    {
      key: KEY.moving, coach: 'Д. Зориг', initials: 'ДЗ', facts: '60 мин · 70,000₮', time: '10:00', day: 'Пү 5/21',
      said: 'Д. Зориг, Пү 5/21, 10:00, 60 мин · 70,000₮', gone: false, pending: 'Цаг солих хүсэлт илгээсэн: Ба 5/22 · 10:00', mayCancel: true, phone: null,
    },
    {
      // Its time is no longer the coach's: no price is known for it.
      key: KEY.withdrawn, coach: 'Н. Баярсайхан', initials: 'НБ', facts: '60 мин', time: '10:00', day: 'Да 5/25',
      said: 'Н. Баярсайхан, Да 5/25, 10:00, 60 мин', gone: true, pending: null, mayCancel: false, phone: null,
    },
  ]);
  // A change is made with the lesson as the shared rule has it.
  assert.deepEqual(page.lessons.map(l => l.lesson), [
    { key: KEY.tonight, coachId: ALTAN, slotId: slotId(at(15, 18)), start: at(15, 18), minutes: 60, price: 70000, gone: false, want: null, mayCancel: false },
    { key: KEY.monday, coachId: BAYAR, slotId: slotId(at(18, 10)), start: at(18, 10), minutes: 60, price: 80000, gone: false, want: null, mayCancel: true },
    { key: KEY.moving, coachId: OFF, slotId: slotId(at(21, 10)), start: at(21, 10), minutes: 60, price: 70000, gone: false, want: at(22, 10), mayCancel: true },
    { key: KEY.withdrawn, coachId: BAYAR, slotId: slotId(at(25, 10)), start: at(25, 10), minutes: 60, price: 0, gone: true, want: null, mayCancel: false },
  ]);
  // The newest asked for first; one hidden since, and one whose coach is switched off, are still the member's to see.
  assert.deepEqual(page.joined, [
    { key: `${ALTAN}/p_hidden`, coachId: ALTAN, id: 'p_hidden', title: 'Өвлийн сургалт', sub: 'О. Алтангэрэл · Ахисан шат', price: 'Эхлэх үнэ 200,000₮', thumb: null, said: 'Өвлийн сургалт, О. Алтангэрэл · Ахисан шат, Эхлэх үнэ 200,000₮' },
    { key: `${ALTAN}/p_short`, coachId: ALTAN, id: 'p_short', title: 'Богино тоглолтын сургалт', sub: 'О. Алтангэрэл · Дунд шат', price: '350,000₮', thumb: null, said: 'Богино тоглолтын сургалт, О. Алтангэрэл · Дунд шат, 350,000₮' },
    { key: `${OFF}/p_off`, coachId: OFF, id: 'p_off', title: 'Свингийн үндэс', sub: 'Д. Зориг', price: '600,000₮', thumb: null, said: 'Свингийн үндэс, Д. Зориг, 600,000₮' },
  ]);
  // On offer: what a coach anybody is shown has published, the newest first.
  assert.deepEqual(page.programs, [
    { key: `${BAYAR}/p_begin`, coachId: BAYAR, id: 'p_begin', title: 'Анхан шатны багц сургалт', sub: 'Н. Баярсайхан · Анхан шат', price: 'Эхлэх үнэ 480,000₮', thumb: PIC, said: 'Анхан шатны багц сургалт, Н. Баярсайхан · Анхан шат, Эхлэх үнэ 480,000₮' },
    { key: `${ALTAN}/p_short`, coachId: ALTAN, id: 'p_short', title: 'Богино тоглолтын сургалт', sub: 'О. Алтангэрэл · Дунд шат', price: '350,000₮', thumb: null, said: 'Богино тоглолтын сургалт, О. Алтангэрэл · Дунд шат, 350,000₮' },
    { key: `${BAYAR}/p_kids`, coachId: BAYAR, id: 'p_kids', title: 'Хүүхдийн зуны сургалт', sub: 'Н. Баярсайхан', price: 'Үнийг дасгалжуулагчаас асууна', thumb: null, said: 'Хүүхдийн зуны сургалт, Н. Баярсайхан, Үнийг дасгалжуулагчаас асууна' },
  ]);
  // The coach with the soonest open time first; one with none after.
  assert.deepEqual(page.coaches, [
    {
      id: BAYAR, name: 'Н. Баярсайхан', initials: 'НБ', place: 'MT Bogd, driving range', prices: '30 мин 50,000₮ · 60 мин 80,000₮',
      next: 'Ойрын сул цаг: Бя 5/16 · 10:00', nextParts: ['Ойрын сул цаг:', 'Бя 5/16 · 10:00'], more: '+5',
      said: 'Н. Баярсайхан, MT Bogd, driving range, 30 мин 50,000₮ · 60 мин 80,000₮, Ойрын сул цаг: Бя 5/16 · 10:00, өөр 5 сул цаг',
    },
    {
      id: ALTAN, name: 'О. Алтангэрэл', initials: 'ОА', place: '', prices: 'Үнийг дасгалжуулагчаас асууна',
      next: 'Одоогоор сул цаг алга', nextParts: null, more: '',
      said: 'О. Алтангэрэл, Үнийг дасгалжуулагчаас асууна, Одоогоор сул цаг алга',
    },
  ]);
});

test('the page in English', () => {
  inEnglish(() => {
    const page = pageOf(WHOLE, { lang: 'en' });
    assert.deepEqual(page.lessons.map(l => [l.facts, l.day, l.time, l.pending]), [
      ['60 min · 70,000₮', 'Fri 5/15', '18:00', null],
      ['60 min · 80,000₮', 'Mon 5/18', '10:00', null],
      ['60 min · 70,000₮', 'Thu 5/21', '10:00', 'Asked to change the time: Fri 5/22 · 10:00'],
      ['60 min', 'Mon 5/25', '10:00', null],
    ]);
    assert.deepEqual(page.joined.map(p => [p.sub, p.price]), [
      ['О. Алтангэрэл · Advanced', 'From 200,000₮'], ['О. Алтангэрэл · Intermediate', '350,000₮'], ['Д. Зориг', '600,000₮'],
    ]);
    assert.deepEqual(page.programs.map(p => [p.sub, p.price]), [
      ['Н. Баярсайхан · Beginner', 'From 480,000₮'], ['О. Алтангэрэл · Intermediate', '350,000₮'], ['Н. Баярсайхан', 'Ask the coach for the price'],
    ]);
    assert.deepEqual(page.coaches.map(c => [c.prices, c.next, c.nextParts, c.more, c.said]), [
      ['30 min 50,000₮ · 60 min 80,000₮', 'Next open time: Sat 5/16 · 10:00', ['Next open time:', 'Sat 5/16 · 10:00'], '+5', 'Н. Баярсайхан, MT Bogd, driving range, 30 min 50,000₮ · 60 min 80,000₮, Next open time: Sat 5/16 · 10:00, 5 more open times'],
      ['Ask the coach for the price', 'No open times right now', null, '', 'О. Алтангэрэл, Ask the coach for the price, No open times right now'],
    ]);
  });
});

test('a member who is a coach taking bookings is shown the way to their desk', () => {
  assert.equal(pageOf(WHOLE, { memberId: BAYAR }).desk, true);
  // Switched off, or not a coach: no desk.
  assert.equal(pageOf(WHOLE, { memberId: OFF }).desk, false);
  assert.equal(pageOf(WHOLE, { memberId: ME }).desk, false);
});

test('a coach with no member\'s record is shown to nobody, and nor is what they offer', () => {
  const page = pageOf(WHOLE);
  assert.ok(!page.coaches.some(c => c.id === NOBODY));
  assert.ok(!page.programs.some(p => p.coachId === NOBODY));
  // With a record they are a coach like any other, the soonest open time first.
  const named = pageOf(withPart(WHOLE, 'members', { [NOBODY]: { id: NOBODY, username: 'nobody' } }));
  assert.deepEqual(named.coaches.map(c => [c.id, c.name, c.initials]), [[NOBODY, 'nobody', 'N'], [BAYAR, 'Н. Баярсайхан', 'НБ'], [ALTAN, 'О. Алтангэрэл', 'ОА']]);
  assert.deepEqual(named.programs.map(p => p.id), ['p_nobody', 'p_begin', 'p_short', 'p_kids']);
});

test('a lesson and a program whose coach is no member any more are still shown, the coach unnamed', () => {
  const page = pageOf(withPart(WHOLE, 'members', { [OFF]: null }));
  const row = rowOf(page, KEY.moving);
  assert.deepEqual([row.coach, row.initials, row.said], ['—', '?', '—, Пү 5/21, 10:00, 60 мин · 70,000₮']);
  const joined = page.joined.find(p => p.id === 'p_off');
  assert.deepEqual([joined?.sub, joined?.said], ['', 'Свингийн үндэс, 600,000₮']);
});

test('two coaches with the same next time, or none, come in the order of the names their rows show', () => {
  // Neither has an open time: «Н. Баярсайхан» before «О. Алтангэрэл», though the other's given name comes first in the alphabet.
  const none = pageOf(withPart(WHOLE, 'slots', { [BAYAR]: null }));
  assert.deepEqual(none.coaches.map(c => c.name), ['Н. Баярсайхан', 'О. Алтангэрэл']);
  const swapped = pageOf(withPart(withPart(WHOLE, 'slots', { [BAYAR]: null }), 'members', {
    [BAYAR]: { id: BAYAR, firstName: 'Баярсайхан', lastName: 'Яндаг' },
  }));
  assert.deepEqual(swapped.coaches.map(c => c.name), ['О. Алтангэрэл', 'Я. Баярсайхан']);
  // Names that differ only in their capitals are one name: the key decides.
  const cased = pageOf(withPart(withPart(WHOLE, 'slots', { [BAYAR]: null }), 'members', {
    [BAYAR]: { id: BAYAR, username: 'Bat' }, [ALTAN]: { id: ALTAN, username: 'bat' },
  }));
  assert.deepEqual(cased.coaches.map(c => [c.id, c.name]), [[BAYAR, 'Bat'], [ALTAN, 'bat']]);
});

test('one open time is the next one and no more; two are the next one and one more', () => {
  const one = pageOf(withPart(WHOLE, 'slots', { [ALTAN]: Object.fromEntries([slot(at(15, 18), 60, 'booked', 70000), slot(at(15, 14))]) }));
  // Altangerel's is sooner than Bayarsaikhan's now, and comes first.
  assert.deepEqual(one.coaches.map(c => [c.id, c.next, c.nextParts, c.more]), [
    [ALTAN, 'Ойрын сул цаг: Ба 5/15 · 14:00', ['Ойрын сул цаг:', 'Ба 5/15 · 14:00'], ''],
    [BAYAR, 'Ойрын сул цаг: Бя 5/16 · 10:00', ['Ойрын сул цаг:', 'Бя 5/16 · 10:00'], '+5'],
  ]);
  assert.equal(one.coaches[0].said, 'О. Алтангэрэл, Үнийг дасгалжуулагчаас асууна, Ойрын сул цаг: Ба 5/15 · 14:00');
  const two = pageOf(withPart(WHOLE, 'slots', { [ALTAN]: Object.fromEntries([slot(at(15, 14)), slot(at(15, 15))]) }));
  assert.equal(two.coaches[0].more, '+1');
  assert.equal(two.coaches[0].said, 'О. Алтангэрэл, Үнийг дасгалжуулагчаас асууна, Ойрын сул цаг: Ба 5/15 · 14:00, өөр 1 сул цаг');
});

test('a coach who names one price is shown that one', () => {
  const read: Read = { ...WHOLE, coaches: { ...COACHES, [ALTAN]: { active: true, place: 'Sky Resort', price30: 0, price60: 90000 } } };
  const row = pageOf(read).coaches.find(c => c.id === ALTAN);
  assert.deepEqual([row?.place, row?.prices], ['Sky Resort', '60 мин 90,000₮']);
});

test('a time in another year is said with its year', () => {
  const far = new Date(2027, 0, 4, 9, 30).getTime();   // a Monday
  const read: Read = {
    ...WHOLE,
    lessons: Object.fromEntries([lesson(BAYAR, far, 30)]),
    slots: { ...SLOTS, [BAYAR]: Object.fromEntries([slot(far, 30, 'booked', 50000), slot(far + 3600000)]) },
    changes: { [lessonKey(BAYAR, slotId(far))]: { playerId: ME, wantStart: far + 3600000, at: NOW } },
  };
  const page = pageOf(read);
  assert.deepEqual(page.lessons.map(l => [l.day, l.time, l.facts, l.pending]), [
    ['2027 · Да 1/4', '09:30', '30 мин · 50,000₮', 'Цаг солих хүсэлт илгээсэн: 2027 · Да 1/4 · 10:30'],
  ]);
  assert.equal(page.coaches.find(c => c.id === BAYAR)?.next, 'Ойрын сул цаг: 2027 · Да 1/4 · 10:30');
  // The line's two parts are parted before the year: the time stays whole.
  assert.deepEqual(page.coaches.find(c => c.id === BAYAR)?.nextParts, ['Ойрын сул цаг:', '2027 · Да 1/4 · 10:30']);
});

test('the hour and the day are the phone\'s own clock\'s', () => {
  // Where this test's clock can be moved, it is moved to Ulaanbaatar, eight hours ahead of the world's.
  const was = process.env.TZ;
  process.env.TZ = 'Asia/Ulaanbaatar';
  try {
    const start = Date.UTC(2026, 4, 17, 18, 5);        // Monday the 18th, 02:05 there — and still Sunday evening by the world's clock
    if (new Date(start).getHours() !== 2) return;      // a clock that cannot be moved
    const now = Date.UTC(2026, 4, 15, 5, 30);
    const read: Read = {
      ...WHOLE,
      lessons: Object.fromEntries([lesson(BAYAR, start)]),
      slots: { ...SLOTS, [BAYAR]: Object.fromEntries([slot(start, 60, 'booked'), slot(start + 3600000)]) },
      changes: { [lessonKey(BAYAR, slotId(start))]: { playerId: ME, wantStart: start + 3600000, at: now } },
    };
    const page = pageOf(read, { now });
    assert.deepEqual(page.lessons.map(l => [l.day, l.time, l.pending]), [['Да 5/18', '02:05', 'Цаг солих хүсэлт илгээсэн: Да 5/18 · 03:05']]);
    assert.equal(page.coaches.find(c => c.id === BAYAR)?.next, 'Ойрын сул цаг: Да 5/18 · 03:05');
    assert.equal(cancelNotice({ id: ME, firstName: 'Тэмүүлэн', lastName: 'Бат' }, page.lessons[0].lesson, now, 'mn', t).body, 'Тэмүүлэн Бат · 5-р сарын 18 · Даваа 02:05');
    // A visitor's phone may keep a clock half an hour off the world's: the minutes are its own too.
    process.env.TZ = 'Asia/Kolkata';
    if (new Date(start).getMinutes() !== 35) return;
    assert.deepEqual(pageOf(read, { now }).lessons.map(l => [l.day, l.time]), [['Ня 5/17', '23:35']]);
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

test('a program\'s picture is shown where it is one a phone can draw', () => {
  const thumbOf = (thumb: unknown) => pageOf({ ...WHOLE, programs: { ...PROGRAMS, [BAYAR]: { p_begin: { ...PROGRAMS[BAYAR].p_begin, thumb } } } })
    .programs.find(p => p.id === 'p_begin')?.thumb;
  assert.equal(thumbOf(PIC), PIC);
  assert.equal(thumbOf('data:image/jpeg;base64,/9j/4AAQ'), 'data:image/jpeg;base64,/9j/4AAQ');
  for (const none of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://example.com/a.png', 'javascript:alert(1)', 'iVBORw0KGgo=', '', null, 7, [PIC]]) {
    assert.equal(thumbOf(none), null, String(none));
  }
});

test('a lesson that is over asks for nothing', () => {
  // Its coach is neither listed nor named by anything still to come: nothing of theirs is read.
  const read: Read = { ...NOTHING_READ, coaches: null, lessons: Object.fromEntries([lesson(OFF, at(14, 10))]), programs: null, joined: null };
  assert.deepEqual(state(read), {
    needs: { members: [], slots: [], changes: [], phones: [] },
    page: { desk: false, lessons: [], joined: [], programs: [], coaches: [] },
  });
});

// ---- The coach's number ----

test('a phone number is figures, with a plus before them where one is written — or none', () => {
  assert.equal(phoneOf('99112233'), '99112233');
  assert.equal(phoneOf(' 9911-2233 '), '99112233');
  assert.equal(phoneOf('+976 9911 2233'), '+97699112233');
  assert.equal(phoneOf('(976) 9911.2233'), '97699112233');
  assert.equal(phoneOf(99112233), '99112233');
  assert.equal(phoneOf('123456'), '123456');
  assert.equal(phoneOf('123456789012345'), '123456789012345');
  for (const no of [
    '', ' ', '12345', '1234567890123456', '+', '++97699112233', '9911+2233', '9911 2233 ext 4', 'tel:99112233', '99112233;phone-context=x',
    '9911,2233', '９９１１２２３３', '99112233\n88001122', 'javascript:alert(1)', null, undefined, NaN, Infinity, 1.5, 99112233.5, -99112233, true, {}, ['99112233'],
  ]) assert.equal(phoneOf(no), null, String(no));
});

test('the coach\'s number stands only under a lesson that is too late to cancel, and only where it is one', () => {
  const tonight = (phone: unknown) => rowOf(pageOf(withPart(WHOLE, 'phones', { [ALTAN]: phone })), KEY.tonight).phone;
  assert.equal(tonight('+976 9911-2233'), '+97699112233');
  assert.equal(tonight(99112233), '99112233');
  for (const none of ['', null, 'асуугаарай', { phone: '99112233' }]) assert.equal(tonight(none), null, String(none));
  // A lesson that can still be cancelled shows none, whatever was read; nor does one whose time was withdrawn.
  const all = pageOf(withPart(WHOLE, 'phones', { [BAYAR]: '88001122', [OFF]: '88001133' }));
  assert.equal(rowOf(all, KEY.monday).phone, null);
  assert.equal(rowOf(all, KEY.moving).phone, null);
  assert.equal(rowOf(all, KEY.withdrawn).phone, null);
});

test('a coach\'s number is asked for once, however many late lessons they have; the coaches by key', () => {
  // Three lessons inside the twelve hours: the soonest with Алтангэрэл, whose key is the later, then two with Баярсайхан.
  const soon = [at(15, 18), at(15, 19), at(15, 20)];
  const read: Read = {
    ...WHOLE,
    lessons: Object.fromEntries([lesson(ALTAN, soon[0]), lesson(BAYAR, soon[1]), lesson(BAYAR, soon[2])]),
    slots: { ...SLOTS, [BAYAR]: Object.fromEntries([slot(soon[1], 60, 'booked'), slot(soon[2], 60, 'booked')]) },
  };
  const { needs } = state(read);
  assert.deepEqual(needs?.changes.map(c => c.coachId), [ALTAN, BAYAR, BAYAR]);
  assert.deepEqual(needs?.phones, [BAYAR, ALTAN]);
});

test('twelve hours before a lesson, to the millisecond, is the last moment to cancel it', () => {
  const start = at(18, 10);
  const edge = start - 12 * 60 * 60 * 1000;
  const whole = withPart(WHOLE, 'phones', { [BAYAR]: '88001122' });
  const before = rowOf(pageOf(whole, { now: edge }), KEY.monday);
  assert.deepEqual([before.mayCancel, before.phone], [true, null]);
  const after = rowOf(pageOf(whole, { now: edge + 1 }), KEY.monday);
  assert.deepEqual([after.mayCancel, after.phone], [false, '88001122']);
  // From then on its coach's number is asked for, and the page waits for it. (Tonight's lesson is over by then.)
  assert.deepEqual(state(WHOLE, { now: edge }).needs?.phones, []);
  assert.ok(state(WHOLE, { now: edge }).page);
  assert.deepEqual(state(WHOLE, { now: edge + 1 }).needs?.phones, [BAYAR]);
  assert.equal(state(WHOLE, { now: edge + 1 }).page, null);
});

// ---- What is no longer asked for ----

test('what the page no longer asks for is taken out of what was read; the rest is the same object', () => {
  const { needs } = state(WHOLE);
  assert.ok(needs);
  assert.equal(prune(WHOLE, needs), WHOLE);

  const GONE = 'u_1770000000008_gone08';
  const read: Read = {
    ...WHOLE,
    slots: { ...SLOTS, [GONE]: Object.fromEntries([slot(at(16, 9))]) },
    changes: { ...WHOLE.changes, [lessonKey(GONE, slotId(at(16, 9)))]: REQUEST },
    phones: { ...WHOLE.phones, [GONE]: '88001122' },
    members: { ...MEMBERS, [GONE]: { id: GONE, username: 'gone' } },
  };
  const pruned = prune(read, needs);
  assert.deepEqual(pruned.slots, WHOLE.slots);
  assert.deepEqual(pruned.changes, WHOLE.changes);
  assert.deepEqual(pruned.phones, WHOLE.phones);
  // A member's record is kept: a name does not go stale the way a request does.
  assert.equal(pruned.members, read.members);
  for (const list of LISTS) assert.equal(pruned[list], read[list], list);
  // Only what had something to take out is made anew.
  const onlyPhone = prune({ ...WHOLE, phones: { ...WHOLE.phones, [GONE]: '88001122' } }, needs);
  assert.equal(onlyPhone.slots, WHOLE.slots);
  assert.equal(onlyPhone.changes, WHOLE.changes);
  assert.deepEqual(onlyPhone.phones, WHOLE.phones);
  const onlyTimes = prune({ ...WHOLE, slots: { ...SLOTS, [GONE]: Object.fromEntries([slot(at(16, 9))]) } }, needs);
  assert.deepEqual(onlyTimes.slots, WHOLE.slots);
  assert.equal(onlyTimes.changes, WHOLE.changes);
  assert.equal(onlyTimes.phones, WHOLE.phones);
  const onlyRequest = prune({ ...WHOLE, changes: { ...WHOLE.changes, [lessonKey(GONE, slotId(at(16, 9)))]: REQUEST } }, needs);
  assert.equal(onlyRequest.slots, WHOLE.slots);
  assert.deepEqual(onlyRequest.changes, WHOLE.changes);
  assert.equal(onlyRequest.phones, WHOLE.phones);
});

test('a lesson booked again is not shown the request its earlier booking had', () => {
  // The lesson is cancelled: its request is no longer asked after, and is taken out.
  const cancelled: Read = { ...WHOLE, lessons: without(LESSONS, KEY.moving) };
  const after = state(cancelled);
  assert.ok(after.needs && after.page);
  assert.ok(!after.needs.changes.some(c => c.key === KEY.moving));
  const pruned = prune(cancelled, after.needs);
  assert.ok(!Object.hasOwn(pruned.changes, KEY.moving));
  // Its coach is switched off, and no lesson is left with them: their times are let go of too.
  assert.ok(!Object.hasOwn(pruned.slots, OFF));
  // Booked again: the page waits for the coach's times, and then to hear of a request — and shows none of its own accord.
  const again: Read = { ...pruned, lessons: LESSONS };
  assert.equal(state(again).page, null);
  assert.deepEqual(state(again).needs?.changes.map(c => c.key), [KEY.tonight, KEY.monday]);
  const timed = withPart(again, 'slots', { [OFF]: SLOTS[OFF] });
  assert.equal(state(timed).page, null);
  assert.deepEqual(state(timed).needs?.changes.map(c => c.key), [KEY.tonight, KEY.monday, KEY.moving]);
  assert.equal(rowOf(pageOf(withPart(timed, 'changes', { [KEY.moving]: null })), KEY.moving).pending, null);
});

// ---- A change, in words ----

test('the question before a cancel names the lesson and says what cancelling does', () => {
  const page = pageOf(WHOLE);
  assert.equal(cancelAskText(rowOf(page, KEY.monday), t), 'Н. Баярсайхан · Да 5/18 · 10:00. Энэ цаг дахин нээгдэж, дасгалжуулагчид мэдэгдэл очно.');
  inEnglish(() => {
    assert.equal(cancelAskText(rowOf(pageOf(WHOLE, { lang: 'en' }), KEY.monday), t), 'Н. Баярсайхан · Mon 5/18 · 10:00. The time opens again, and the coach is told.');
  });
});

test('the notice a coach is sent: V1\'s heading, the member\'s whole name and the day said whole', () => {
  const me = { id: ME, username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат' };
  const monday = rowOf(pageOf(WHOLE), KEY.monday).lesson;
  assert.deepEqual(cancelNotice(me, monday, NOW, 'mn', t), { title: 'Хичээл цуцлагдлаа', body: 'Тэмүүлэн Бат · 5-р сарын 18 · Даваа 10:00' });
  // Read on whatever day the coach opens it: no «Маргааш», and the year where it is another one.
  assert.equal(cancelNotice(me, monday, at(17, 9), 'mn', t).body, 'Тэмүүлэн Бат · 5-р сарын 18 · Даваа 10:00');
  assert.equal(cancelNotice(me, { ...monday, start: new Date(2027, 0, 4, 9, 30).getTime() }, NOW, 'mn', t).body, 'Тэмүүлэн Бат · 2027 оны 1-р сарын 4 · Даваа 09:30');
  // V1's order of names: given and family; else the whole name the record carries; else the nickname. One with nothing to go by is a dash.
  const named = (member: Record<string, unknown>) => cancelNotice({ id: ME, ...member }, monday, NOW, 'mn', t).body.replace(' · 5-р сарын 18 · Даваа 10:00', '');
  assert.equal(named({ firstName: 'Тэмүүлэн', username: 'temuulen' }), 'Тэмүүлэн');
  assert.equal(named({ lastName: 'Бат', fullName: 'Бат Тэмүүлэн' }), 'Бат');
  assert.equal(named({ fullName: ' Бат Тэмүүлэн ', name: 'Temuulen', username: 'temuulen' }), 'Бат Тэмүүлэн');
  assert.equal(named({ name: 'Temuulen', username: 'temuulen' }), 'Temuulen');
  assert.equal(named({ username: 'temuulen' }), 'temuulen');
  assert.equal(named({}), '—');
  assert.equal(cancelNotice({ id: '' }, monday, NOW, 'mn', t).body, '— · 5-р сарын 18 · Даваа 10:00');
  // What is no word is passed over, whatever a record holds in a name's place: the cancel is never stopped by it.
  for (const odd of [{ toString: 1 }, ['Бат'], 7, true, null, '   ']) {
    assert.equal(named({ firstName: odd, lastName: odd, fullName: odd, name: odd, username: 'temuulen' }), 'temuulen', JSON.stringify(odd));
    assert.equal(named({ firstName: odd, lastName: 'Бат', username: 'temuulen' }), 'Бат', JSON.stringify(odd));
    assert.equal(named({ firstName: odd, lastName: odd, fullName: odd, name: odd, username: odd }), '—', JSON.stringify(odd));
  }
  // A name is written no longer than eighty letters — a letter in two halves is one — so that the day is always there beside it.
  assert.equal(named({ firstName: 'я'.repeat(200) }), 'я'.repeat(80));
  assert.equal(named({ firstName: '😀'.repeat(200) }), '😀'.repeat(80));
  assert.equal(named({ firstName: `${'я'.repeat(79)} `, lastName: 'Бат' }), 'я'.repeat(79));
  assert.ok(cancelNotice({ id: ME, firstName: 'я'.repeat(5000) }, monday, NOW, 'mn', t).body.endsWith(' · 5-р сарын 18 · Даваа 10:00'));
  inEnglish(() => {
    assert.deepEqual(cancelNotice(me, monday, NOW, 'en', t), { title: 'Lesson cancelled', body: 'Тэмүүлэн Бат · May 18 · Monday 10:00' });
  });
});

test('why a change was not made, as the line beside its button says it', () => {
  const said: [Act, Why, string][] = [
    ['cancel', 'offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['cancel', 'busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['cancel', 'late', 'Өөрөө цуцлах хугацаа өнгөрсөн — дасгалжуулагчтайгаа холбогдоно уу.'],
    ['cancel', 'refused', 'Цуцалж чадсангүй. Дасгалжуулагчтайгаа холбогдоно уу'],
    ['cancel', 'not', 'Цуцалж чадсангүй. Дасгалжуулагчтайгаа холбогдоно уу'],
    ['unask', 'offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['unask', 'busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['unask', 'refused', 'Хүсэлтийг буцааж чадсангүй. Дахин оролдоно уу.'],
    ['unask', 'not', 'Хүсэлтийг буцааж чадсангүй. Дахин оролдоно уу.'],
    ['unask', 'late', 'Хүсэлтийг буцааж чадсангүй. Дахин оролдоно уу.'],
    ['drop', 'offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['drop', 'busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['drop', 'refused', 'Жагсаалтаас хасаж чадсангүй. Дахин оролдоно уу.'],
    ['drop', 'not', 'Жагсаалтаас хасаж чадсангүй. Дахин оролдоно уу.'],
  ];
  for (const [act, why, words] of said) assert.equal(troubleOf(act, why, t), words, `${act} ${why}`);
  inEnglish(() => {
    assert.equal(troubleOf('cancel', 'late', t), 'Too late to cancel yourself — please contact your coach.');
    assert.equal(troubleOf('unask', 'refused', t), 'The request could not be taken back. Try again.');
    assert.equal(troubleOf('drop', 'refused', t), 'It could not be removed from your list. Try again.');
  });
});

// ---- Where the rows lead ----

test('the app\'s own screens of coaching, each by its address: a coach\'s page, a program\'s, a coach\'s own desk and the form for their words, the four steps over the tabs and the form of a program', () => {
  assert.deepEqual(COACHING_ROUTES.coach(BAYAR), { pathname: '/club/coaching/c/[id]', params: { id: BAYAR } });
  assert.deepEqual(COACHING_ROUTES.book(BAYAR, slotId(at(16, 10))), { pathname: '/book-lesson/[coach]/[slot]', params: { coach: BAYAR, slot: slotId(at(16, 10)) } });
  assert.deepEqual(COACHING_ROUTES.move(ALTAN, slotId(at(18, 9))), { pathname: '/move-lesson/[coach]/[slot]', params: { coach: ALTAN, slot: slotId(at(18, 9)) } });
  assert.deepEqual(COACHING_ROUTES.program(ALTAN, 'p_short'), { pathname: '/club/coaching/p/[coach]/[id]', params: { coach: ALTAN, id: 'p_short' } });
  assert.deepEqual(COACHING_ROUTES.join(ALTAN, 'p_short'), { pathname: '/join-program/[coach]/[id]', params: { coach: ALTAN, id: 'p_short' } });
  // A coach's own desk, the form for their own words and the step that opens times (16d) name nobody: each is the member's own.
  assert.equal(COACHING_ROUTES.desk, '/club/coaching/desk');
  assert.equal(COACHING_ROUTES.words, '/club/coaching/words');
  assert.equal(COACHING_ROUTES.openTimes, '/open-times');
  // The form a program is added with names nobody either; the one it is changed with names the program, among the member's own.
  assert.equal(COACHING_ROUTES.newProgram, '/new-program');
  assert.deepEqual(COACHING_ROUTES.editProgram('p_short'), { pathname: '/edit-program/[id]', params: { id: 'p_short' } });
  // An id is handed over as it is, to be put into the address as one part of it: it is never joined into a path here.
  assert.deepEqual(COACHING_ROUTES.editProgram('../me'), { pathname: '/edit-program/[id]', params: { id: '../me' } });
  // Each of them is a file under src/app: an address that names none would open nothing.
  const file = (pathname: string) => new URL(`../src/app${pathname.startsWith('/club/') ? '/(tabs)' : ''}${pathname}.tsx`, import.meta.url);
  const routes = [
    COACHING_ROUTES.coach(BAYAR).pathname, COACHING_ROUTES.book(BAYAR, 's1').pathname, COACHING_ROUTES.move(BAYAR, 's1').pathname,
    COACHING_ROUTES.program(BAYAR, 'p1').pathname, COACHING_ROUTES.join(BAYAR, 'p1').pathname,
    COACHING_ROUTES.desk, COACHING_ROUTES.words, COACHING_ROUTES.openTimes,
    COACHING_ROUTES.newProgram, COACHING_ROUTES.editProgram('p1').pathname,
  ];
  assert.equal(routes.length, Object.keys(COACHING_ROUTES).length);
  for (const pathname of routes) {
    assert.ok(existsSync(file(pathname)), pathname);
  }
});

test('no part of coaching opens a page of V1\'s any more: the form a program is added and changed with was the last', async () => {
  const model = await import('../src/coaching/coaching-model.ts');
  assert.equal('COACHING_PAGES' in model, false);
  // Nothing under src/coaching hands a page to the browser: what leaves the app from there is a number to dial.
  const dir = new URL('../src/coaching/', import.meta.url);
  for (const name of readdirSync(dir)) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    assert.equal(/\bopenV1\b/.test(source), false, name);
  }
});
