import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slotId } from '@ubgolf/core/coaching';
import type { Ctx } from '../src/coaching/coach-model.ts';
import {
  DESK_KEYS, LISTS, NOTHING_READ, answerNotice, cancelledNotice, deskState, deskTrouble, doneLine, lessonOn, programNotice, programOn, questionOf,
  standsOn, type DeskAct, type DeskPage, type DeskRead, type DeskWhy, type LessonRow, type OpenRow, type TimeRow,
} from '../src/coaching/desk-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const BAYAR = 'u_1770000000001_bayar1';
const TEMUULEN = 'u_1778000000000_temuu';
const SARNAI = 'u_1778000000005_sarnai';
const OTHER = 'u_1778000000009_other';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A coach's own coaching, as the database hands it over (the coach of scripts/test-coach-desk.mjs) ----

type Raw = Record<string, unknown>;
const COACH = { active: true, bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 };
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(14, 10), 60, 'booked'),                  // yesterday's
  slot(at(15, 13), 60, 'booked'),                  // began half an hour ago: not listed
  slot(at(15, 15)),
  slot(at(16, 10), 60, 'booked'),                  // Temuulen's, asked to be moved onto Monday's two o'clock
  slot(at(16, 11), 30, 'open', 50000),
  slot(at(16, 12), 60, 'booked'),                  // Sarnai's, asked to be moved to Wednesday at nine
  slot(at(18, 10), 60, 'booked'),                  // somebody's with no member's record, nothing asked
  slot(at(18, 14)),
  slot(at(18, 14, 30), 30, 'open', 50000),
  slot(at(18, 15), 60, 'open', 0),                 // open, and no price set
  slot(at(19, 9), 60, 'booked'),                   // booked, with no booking to be found
  slot(at(19, 11), 60, 'held'),                    // neither open nor booked
  slot(at(20, 10), 60, 'booked'),                  // Temuulen's, with a request that is somebody else's
  slot(at(21, 10), 60, 'booked'),                  // the nameless member's, asked onto Monday at half past ten
  slot(at(22, 10), 60, 'booked'),                  // Sarnai's, asked for this afternoon at two
]);
const id = (day: number, h = 0, m = 0) => slotId(at(day, h, m));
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
const program = (title: string, more: Raw = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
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
const ME = { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' };
const MEMBERS = {
  [TEMUULEN]: { id: TEMUULEN, username: 'temka', firstName: 'Тэмүүлэн', lastName: 'Бат' },
  [SARNAI]: { id: SARNAI, username: 'sarnai', firstName: 'Сарнай', lastName: 'Дорж' },
  // A member with no record of their own.
  [OTHER]: null,
};
// As they are kept: written with spaces, none, and as a number.
const PHONES = { [TEMUULEN]: '9911 2233', [SARNAI]: '', [OTHER]: 88001122 };

/** Everything the desk asks for, read. */
const WHOLE: DeskRead = {
  coach: COACH, slots: SLOTS, bookings: BOOKINGS, changes: CHANGES, programs: PROGRAMS, enrollments: ASKED, members: MEMBERS, phones: PHONES,
};
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(WHOLE);
deepFreeze(ME);

const CTX: Ctx = { memberId: BAYAR, now: NOW, lang: 'mn', t };
const state = (read: DeskRead, more: Partial<Ctx> = {}) => deskState(read, { ...CTX, ...more });
const pageOf = (read: DeskRead = WHOLE, more: Partial<Ctx> = {}): DeskPage => {
  const s = state(read, more);
  assert.equal(s.state, 'page');
  if (s.state !== 'page') throw new Error('no page');
  return s.page;
};
const rowAt = (page: DeskPage, slot: string): TimeRow => {
  const row = page.days.flatMap(d => d.times).find(r => r.id === slot);
  if (!row) throw new Error(`no row ${slot}`);
  return row;
};
const lessonAt = (page: DeskPage, slot: string): LessonRow => {
  const row = rowAt(page, slot);
  if (row.kind !== 'lesson') throw new Error(`no lesson ${slot}`);
  return row;
};
const openAt = (page: DeskPage, slot: string): OpenRow => {
  const row = rowAt(page, slot);
  if (row.kind !== 'open') throw new Error(`no open time ${slot}`);
  return row;
};

// ---- What the page waits for ----

test('there is no desk as soon as the member\'s own record says so, and until then nothing is said', () => {
  assert.deepEqual(state(NOTHING_READ), { state: 'reading', people: null });
  assert.deepEqual(state({ ...NOTHING_READ, slots: SLOTS, bookings: BOOKINGS }), { state: 'reading', people: null }, 'the rest tells nothing without the record');
  assert.deepEqual(state({ ...NOTHING_READ, coach: null }), { state: 'none' }, 'no record among the coaches');
  assert.deepEqual(state({ ...NOTHING_READ, coach: { ...COACH, active: false } }), { state: 'none' }, 'switched off');
  assert.deepEqual(state({ ...NOTHING_READ, coach: 'coach' }), { state: 'none' }, 'what is no record');
  assert.deepEqual(state({ ...WHOLE, coach: null }), { state: 'none' }, 'whatever else is kept for them');
  assert.deepEqual(state(WHOLE, { memberId: 'a.b' }), { state: 'none' }, 'a member whose key cannot stand in an address');
});

test('the page waits for each of the six places, and then for the record and the number of every member it names', () => {
  assert.deepEqual(state({ ...NOTHING_READ, coach: COACH }), { state: 'reading', people: null });
  // The six places, named here and not taken from the model: one dropped there would be one this no longer waits for.
  assert.deepEqual([...LISTS], ['coach', 'slots', 'bookings', 'changes', 'programs', 'enrollments']);
  for (const list of ['slots', 'bookings', 'changes', 'programs', 'enrollments'] as const) {
    const read = { ...WHOLE, [list]: undefined };
    assert.deepEqual(state(read), { state: 'reading', people: null }, `without ${list}`);
  }
  // The six have answered: the members whose lessons are to come and who asked to join, by key, each once.
  const people = [TEMUULEN, SARNAI, OTHER];
  assert.deepEqual(state({ ...WHOLE, members: {}, phones: {} }), { state: 'reading', people });
  assert.deepEqual(state({ ...WHOLE, phones: {} }), { state: 'reading', people }, 'the numbers are waited for too');
  assert.deepEqual(state({ ...WHOLE, members: { [TEMUULEN]: MEMBERS[TEMUULEN], [SARNAI]: MEMBERS[SARNAI] } }), { state: 'reading', people }, 'one record short');
  const whole = state(WHOLE);
  assert.equal(whole.state, 'page');
  assert.deepEqual(whole.state === 'page' && whole.people, people);
  // A place that answered with nothing has answered.
  const empty = state({ coach: COACH, slots: null, bookings: null, changes: null, programs: null, enrollments: null, members: {}, phones: {} });
  assert.deepEqual(empty, {
    state: 'page', people: [],
    page: {
      summary: 'Ирэх хичээл: 0', days: [], programs: [],
      profile: { bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', prices: '30 мин 50,000₮ · 60 мин 80,000₮' },
    },
  });
});

test('what was read is not changed', () => {
  // Frozen through and through: a write into it would throw.
  assert.doesNotThrow(() => pageOf());
});

// ---- The times ----

test('the times still to come, day by day, each day under its title', () => {
  const page = pageOf();
  assert.equal(page.summary, 'Ирэх хичээл: 7 · Цаг солих хүсэлт: 4');
  assert.deepEqual(page.days.map(d => [d.day, d.title, d.times.map(r => `${r.time} ${r.kind}`)]), [
    ['2026-05-15', 'Өнөөдөр · Баасан', ['15:00 open']],
    ['2026-05-16', 'Маргааш · Бямба', ['10:00 lesson', '11:00 open', '12:00 lesson']],
    ['2026-05-18', '5-р сарын 18 · Даваа', ['10:00 lesson', '14:00 open', '14:30 open', '15:00 open']],
    ['2026-05-19', '5-р сарын 19 · Мягмар', ['09:00 lesson', '11:00 open']],
    ['2026-05-20', '5-р сарын 20 · Лхагва', ['10:00 lesson']],
    ['2026-05-21', '5-р сарын 21 · Пүрэв', ['10:00 lesson']],
    ['2026-05-22', '5-р сарын 22 · Баасан', ['10:00 lesson']],
  ]);
  // A time leaves the desk the minute it begins, and its day with it when it was the last.
  assert.equal(pageOf(WHOLE, { now: at(15, 14, 59) }).days[0].day, '2026-05-15');
  assert.equal(pageOf(WHOLE, { now: at(15, 15) }).days[0].day, '2026-05-16');
});

test('a time nobody has booked: its length, its price, that it is open, and what its button is called', () => {
  const page = pageOf();
  assert.deepEqual(openAt(page, id(15, 15)), {
    kind: 'open', id: id(15, 15), time: '15:00', facts: '60 мин · 80,000₮ · сул',
    said: 'Өнөөдөр · Баасан, 15:00, 60 мин · 80,000₮ · сул',
    removeLabel: 'Цагийг хаах: Өнөөдөр · Баасан, 15:00',
  });
  assert.equal(openAt(page, id(16, 11)).facts, '30 мин · 50,000₮ · сул');
  assert.equal(openAt(page, id(18, 15)).facts, '60 мин · сул', 'no price set');
  assert.equal(openAt(page, id(18, 14, 30)).removeLabel, 'Цагийг хаах: 5-р сарын 18 · Даваа, 14:30');
  // A time that says neither that it is open nor that it is booked is listed, and is not said to be open.
  assert.deepEqual(openAt(page, id(19, 11)), {
    kind: 'open', id: id(19, 11), time: '11:00', facts: '60 мин · 80,000₮',
    said: '5-р сарын 19 · Мягмар, 11:00, 60 мин · 80,000₮',
    removeLabel: 'Цагийг хаах: 5-р сарын 19 · Мягмар, 11:00',
  });
});

test('a lesson: who booked by their whole name, their number, what they wrote, and the request that waits on it', () => {
  const page = pageOf();
  assert.deepEqual(lessonAt(page, id(16, 10)), {
    kind: 'lesson', id: id(16, 10), start: at(16, 10), time: '10:00', name: 'Тэмүүлэн Бат', facts: '60 мин · 80,000₮',
    phone: '99112233', note: 'Драйвер цохилтоо засмаар байна',
    said: 'Маргааш · Бямба, 10:00, Тэмүүлэн Бат, 60 мин · 80,000₮, «Драйвер цохилтоо засмаар байна»',
    whole: 'Тэмүүлэн Бат · 5-р сарын 16 · Бямба 10:00',
    mayCancel: true, tells: true, shown: { playerId: TEMUULEN },
    ask: {
      when: '5-р сарын 18 · Даваа 14:00', note: 'Ажилтай болчихлоо',
      said: 'Цаг солих хүсэлт: 5-р сарын 18 · Даваа 14:00, «Ажилтай болчихлоо»',
      shown: { playerId: TEMUULEN, want: at(18, 14) },
    },
  });
  // No number kept, nothing written, and a request with no words.
  assert.deepEqual(lessonAt(page, id(16, 12)), {
    kind: 'lesson', id: id(16, 12), start: at(16, 12), time: '12:00', name: 'Сарнай Дорж', facts: '60 мин · 80,000₮',
    phone: null, note: '',
    said: 'Маргааш · Бямба, 12:00, Сарнай Дорж, 60 мин · 80,000₮',
    whole: 'Сарнай Дорж · 5-р сарын 16 · Бямба 12:00',
    mayCancel: true, tells: true, shown: { playerId: SARNAI },
    ask: { when: '5-р сарын 20 · Лхагва 09:00', note: '', said: 'Цаг солих хүсэлт: 5-р сарын 20 · Лхагва 09:00', shown: { playerId: SARNAI, want: at(20, 9) } },
  });
  // A moment asked for is said whole, today's too: the line is the notice's as well.
  assert.equal(lessonAt(page, id(22, 10)).ask?.when, '5-р сарын 15 · Баасан 14:00');
  assert.equal(lessonAt(page, id(21, 10)).ask?.when, '5-р сарын 18 · Даваа 10:30');
  // A request that is somebody else's than the member's whose lesson it is, is not this lesson's.
  assert.equal(lessonAt(page, id(20, 10)).ask, null);
  assert.equal(lessonAt(page, id(20, 10)).name, 'Тэмүүлэн Бат');
});

test('a lesson that cannot say whose it is says that it is booked', () => {
  const page = pageOf();
  // A member with no record: no name, but their number, and they are told of a cancel.
  const nameless = lessonAt(page, id(18, 10));
  assert.equal(nameless.name, 'Захиалагдсан');
  assert.equal(nameless.phone, '88001122');
  assert.equal(nameless.note, 'Анх удаа');
  assert.equal(nameless.whole, 'Захиалагдсан · 5-р сарын 18 · Даваа 10:00');
  assert.deepEqual([nameless.mayCancel, nameless.tells, nameless.shown], [true, true, { playerId: OTHER }]);
  // A record with no word of a name in it reads as none.
  const blank = pageOf({ ...WHOLE, members: { ...MEMBERS, [OTHER]: { id: OTHER, firstName: '  ' } } });
  assert.equal(lessonAt(blank, id(18, 10)).name, 'Захиалагдсан');
  // A nickname is a name.
  const nick = pageOf({ ...WHOLE, members: { ...MEMBERS, [OTHER]: { id: OTHER, username: 'gantulga' } } });
  assert.equal(lessonAt(nick, id(18, 10)).name, 'gantulga');

  // Booked, with no booking to be found: nobody to name, to call or to tell — and it can be opened again.
  assert.deepEqual(lessonAt(page, id(19, 9)), {
    kind: 'lesson', id: id(19, 9), start: at(19, 9), time: '09:00', name: 'Захиалагдсан', facts: '60 мин · 80,000₮', phone: null, note: '',
    said: '5-р сарын 19 · Мягмар, 09:00, Захиалагдсан, 60 мин · 80,000₮',
    whole: 'Захиалагдсан · 5-р сарын 19 · Мягмар 09:00',
    mayCancel: true, tells: false, shown: { playerId: null }, ask: null,
  });

  // A booking that names nobody who can stand in an address: listed, and not to be cancelled from here.
  const odd = pageOf({ ...WHOLE, bookings: { ...BOOKINGS, [id(18, 10)]: { playerId: 'a.b', note: 'Анх удаа' } } });
  const row = lessonAt(odd, id(18, 10));
  assert.deepEqual([row.name, row.phone, row.note, row.mayCancel, row.tells, row.shown], ['Захиалагдсан', null, 'Анх удаа', false, false, { playerId: null }]);

  // Nobody to name is nobody: a member whose key reads as the word for none is not looked up in their place.
  const stray = pageOf({
    ...WHOLE, members: { ...MEMBERS, null: { id: 'null', username: 'nobody', firstName: 'Хэн', lastName: 'Нэгэн' } }, phones: { ...PHONES, null: '99000000' },
  });
  assert.deepEqual([lessonAt(stray, id(19, 9)).name, lessonAt(stray, id(19, 9)).phone], ['Захиалагдсан', null]);

  // The coach's own booking of their own time: nobody else to tell.
  const mine = pageOf({ ...WHOLE, bookings: { ...BOOKINGS, [id(18, 10)]: { playerId: BAYAR } }, members: { ...MEMBERS, [BAYAR]: ME }, phones: { ...PHONES, [BAYAR]: '' } });
  assert.deepEqual([lessonAt(mine, id(18, 10)).name, lessonAt(mine, id(18, 10)).mayCancel, lessonAt(mine, id(18, 10)).tells], ['Баярсайхан Нямдорж', true, false]);
});

// ---- The programs and the coach's own words ----

test('the programs, hidden ones too, each with who asked to join it', () => {
  const page = pageOf();
  assert.deepEqual(page.programs, [
    {
      id: 'p_begin', title: 'Анхан шатны багц сургалт', thumb: PIC, active: true, tag: 'Нийтлэгдсэн', count: '2 хүн бүртгүүлсэн',
      said: 'Анхан шатны багц сургалт, Нийтлэгдсэн, 2 хүн бүртгүүлсэн',
      asked: [
        // The last to ask first.
        {
          playerId: SARNAI, name: 'Сарнай Дорж', phone: null, facts: '4 хичээл · 480,000₮ · 5-р сарын 13', note: '',
          said: 'Сарнай Дорж, 4 хичээл · 480,000₮ · 5-р сарын 13', dropLabel: 'Бүртгэлээс хасах: Сарнай Дорж',
        },
        {
          playerId: TEMUULEN, name: 'Тэмүүлэн Бат', phone: '99112233', facts: '10 хичээл · 1,200,000₮ · 5-р сарын 12', note: 'Оройн цагаар',
          said: 'Тэмүүлэн Бат, 10 хичээл · 1,200,000₮ · 5-р сарын 12, «Оройн цагаар»', dropLabel: 'Бүртгэлээс хасах: Тэмүүлэн Бат',
        },
      ],
    },
    {
      id: 'p_kids', title: 'Хүүхдийн зуны сургалт', thumb: null, active: true, tag: 'Нийтлэгдсэн', count: '0 хүн бүртгүүлсэн',
      said: 'Хүүхдийн зуны сургалт, Нийтлэгдсэн, 0 хүн бүртгүүлсэн', asked: [],
    },
    {
      id: 'p_draft', title: 'Ноорог', thumb: null, active: false, tag: 'Нуусан', count: '1 хүн бүртгүүлсэн',
      said: 'Ноорог, Нуусан, 1 хүн бүртгүүлсэн',
      asked: [
        // A member nobody can name is a dash; a price of nothing is not written.
        { playerId: OTHER, name: '—', phone: '88001122', facts: 'Туршилт · 5-р сарын 14', note: '', said: '—, Туршилт · 5-р сарын 14', dropLabel: 'Бүртгэлээс хасах: —' },
      ],
    },
  ]);
  // A request of another year says its year; one that does not say when says no day.
  const odd = pageOf({
    ...WHOLE,
    enrollments: { p_kids: { [TEMUULEN]: { label: 'Зун', price: 300000, at: new Date(2025, 11, 30, 9).getTime() }, [SARNAI]: { label: 'Зун', price: 300000 } } },
  });
  assert.deepEqual(programOn(odd, 'p_kids')?.asked.map(e => e.facts), ['Зун · 300,000₮ · 2025 оны 12-р сарын 30', 'Зун · 300,000₮']);
  // A picture a phone cannot draw gives way.
  const svg = pageOf({ ...WHOLE, programs: { ...PROGRAMS, p_begin: { ...PROGRAMS.p_begin, thumb: 'data:image/svg+xml;base64,PHN2Zz4=' } } });
  assert.equal(programOn(svg, 'p_begin')?.thumb, null);
});

test('the coach\'s own words as the members read them', () => {
  assert.deepEqual(pageOf().profile, { bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', prices: '30 мин 50,000₮ · 60 мин 80,000₮' });
  const bare = pageOf({ ...WHOLE, coach: { active: true } });
  assert.deepEqual(bare.profile, { bio: '', place: '', prices: '' });
  const one = pageOf({ ...WHOLE, coach: { active: true, bio: '  Сайн уу  \n\n\n\n  PGA  ', price60: 90000 } });
  assert.deepEqual(one.profile, { bio: 'Сайн уу\n\nPGA', place: '', prices: '60 мин 90,000₮' });
});

test('in English', () => {
  inEnglish(() => {
    const page = pageOf(WHOLE, { lang: 'en' });
    assert.equal(page.summary, 'Lessons to come: 7 · Requests to change a time: 4');
    assert.deepEqual(page.days.map(d => d.title), ['Today · Friday', 'Tomorrow · Saturday', 'May 18 · Monday', 'May 19 · Tuesday', 'May 20 · Wednesday', 'May 21 · Thursday', 'May 22 · Friday']);
    assert.deepEqual(openAt(page, id(15, 15)), {
      kind: 'open', id: id(15, 15), time: '15:00', facts: '60 min · 80,000₮ · open',
      said: 'Today · Friday, 15:00, 60 min · 80,000₮ · open', removeLabel: 'Withdraw this time: Today · Friday, 15:00',
    });
    const lesson = lessonAt(page, id(16, 10));
    assert.equal(lesson.whole, 'Тэмүүлэн Бат · May 16 · Saturday 10:00');
    assert.equal(lesson.ask?.said, 'Asks to change the time: May 18 · Monday 14:00, «Ажилтай болчихлоо»');
    assert.equal(lessonAt(page, id(19, 9)).name, 'Booked');
    assert.deepEqual(page.programs.map(p => [p.tag, p.count]), [['Published', '2 signed up'], ['Published', '0 signed up'], ['Hidden', '1 signed up']]);
    assert.equal(programOn(page, 'p_begin')?.asked[0].facts, '4 хичээл · 480,000₮ · May 13');
    assert.equal(programOn(page, 'p_begin')?.asked[0].dropLabel, 'Remove the request: Сарнай Дорж');
    assert.equal(page.profile.prices, '30 min 50,000₮ · 60 min 80,000₮');
  });
  assert.equal(pageOf(WHOLE, { now: at(15, 13, 30) }).summary, 'Ирэх хичээл: 7 · Цаг солих хүсэлт: 4', 'and Mongolian again');
});

// ---- A row by its key ----

test('a row is found by its key, and a change names its row', () => {
  const page = pageOf();
  assert.equal(lessonOn(page, id(16, 10))?.name, 'Тэмүүлэн Бат');
  assert.equal(lessonOn(page, id(15, 15)), null, 'an open time is no lesson');
  assert.equal(lessonOn(page, id(15, 13)), null, 'begun');
  assert.equal(lessonOn(page, 'nothing'), null);
  assert.equal(programOn(page, 'p_draft')?.title, 'Ноорог');
  assert.equal(programOn(page, 'p_gone'), null);

  assert.equal(DESK_KEYS.time('s1'), 't/s1');
  assert.equal(DESK_KEYS.program('p1'), 'p/p1');
  assert.equal(DESK_KEYS.asked('p1', 'u1'), 'a/p1/u1');
  assert.equal(standsOn(page, DESK_KEYS.time(id(15, 15))), true);
  assert.equal(standsOn(page, DESK_KEYS.time(id(16, 10))), true);
  assert.equal(standsOn(page, DESK_KEYS.time(id(15, 13))), false, 'a time that has begun');
  assert.equal(standsOn(page, DESK_KEYS.program('p_kids')), true);
  assert.equal(standsOn(page, DESK_KEYS.program('p_gone')), false);
  assert.equal(standsOn(page, DESK_KEYS.asked('p_begin', SARNAI)), true);
  assert.equal(standsOn(page, DESK_KEYS.asked('p_kids', SARNAI)), false, 'no such request on that program');
  assert.equal(standsOn(page, DESK_KEYS.asked('p_draft', OTHER)), true);
  // A program's key is not taken for a time's, whatever the two are called.
  assert.equal(standsOn(page, `t/p_kids`), false);
  assert.equal(standsOn(page, `p/${id(15, 15)}`), false);
});

// ---- The questions ----

test('before a lesson is cancelled: which lesson, and what cancelling it does', () => {
  const page = pageOf();
  assert.deepEqual(questionOf(page, { kind: 'cancel', slotId: id(16, 10), playerId: TEMUULEN }, t), {
    title: 'Энэ захиалгыг цуцлах уу?',
    text: 'Тэмүүлэн Бат · 5-р сарын 16 · Бямба 10:00. Тоглогчид мэдэгдэл очно, цаг дахин сул болно.',
    yes: 'Захиалгыг цуцлах',
  });
  // Nobody to tell: no booking to be found.
  assert.deepEqual(questionOf(page, { kind: 'cancel', slotId: id(19, 9), playerId: null }, t), {
    title: 'Энэ захиалгыг цуцлах уу?', text: 'Захиалагдсан · 5-р сарын 19 · Мягмар 09:00. Цаг дахин сул болно.', yes: 'Захиалгыг цуцлах',
  });
  // The question goes when there is no longer that lesson to ask about.
  assert.equal(questionOf(page, { kind: 'cancel', slotId: id(16, 10), playerId: SARNAI }, t), null, 'it has become another member\'s');
  assert.equal(questionOf(page, { kind: 'cancel', slotId: id(16, 10), playerId: null }, t), null);
  assert.equal(questionOf(page, { kind: 'cancel', slotId: id(19, 9), playerId: OTHER }, t), null, 'a booking has been found for it since');
  assert.equal(questionOf(page, { kind: 'cancel', slotId: id(15, 15), playerId: null }, t), null, 'an open time');
  assert.equal(questionOf(pageOf(WHOLE, { now: at(16, 10) }), { kind: 'cancel', slotId: id(16, 10), playerId: TEMUULEN }, t), null, 'begun');
  const odd = pageOf({ ...WHOLE, bookings: { ...BOOKINGS, [id(18, 10)]: { playerId: 'a.b' } } });
  assert.equal(questionOf(odd, { kind: 'cancel', slotId: id(18, 10), playerId: null }, t), null, 'not one to cancel from here');
  inEnglish(() => {
    assert.deepEqual(questionOf(pageOf(WHOLE, { lang: 'en' }), { kind: 'cancel', slotId: id(16, 10), playerId: TEMUULEN }, t), {
      title: 'Cancel this booking?', text: 'Тэмүүлэн Бат · May 16 · Saturday 10:00. The player is told, and the time opens again.', yes: 'Cancel the booking',
    });
  });
});

test('before a program is removed, and before a request is taken off one', () => {
  const page = pageOf();
  assert.deepEqual(questionOf(page, { kind: 'remove', programId: 'p_begin' }, t), {
    title: '«Анхан шатны багц сургалт» сургалтыг устгах уу?', text: 'Бүртгүүлсэн 2 хүний хүсэлт хамт устана.', yes: 'Устгах',
  });
  assert.deepEqual(questionOf(page, { kind: 'remove', programId: 'p_kids' }, t), { title: '«Хүүхдийн зуны сургалт» сургалтыг устгах уу?', text: '', yes: 'Устгах' });
  assert.equal(questionOf(page, { kind: 'remove', programId: 'p_gone' }, t), null);

  assert.deepEqual(questionOf(page, { kind: 'drop', programId: 'p_begin', playerId: TEMUULEN }, t), {
    title: 'Тэмүүлэн Бат-г энэ сургалтаас хасах уу?', text: 'Анхан шатны багц сургалт. Гишүүнд мэдэгдэл очно.', yes: 'Бүртгэлээс хасах',
  });
  // A member nobody can name is not asked about by a dash.
  assert.deepEqual(questionOf(page, { kind: 'drop', programId: 'p_draft', playerId: OTHER }, t), {
    title: 'Энэ бүртгэлийг сургалтаас хасах уу?', text: 'Ноорог. Гишүүнд мэдэгдэл очно.', yes: 'Бүртгэлээс хасах',
  });
  assert.equal(questionOf(page, { kind: 'drop', programId: 'p_kids', playerId: TEMUULEN }, t), null, 'no such request');
  assert.equal(questionOf(page, { kind: 'drop', programId: 'p_begin', playerId: OTHER }, t), null, 'not among those who asked to join it');
  assert.equal(questionOf(page, { kind: 'drop', programId: 'p_gone', playerId: TEMUULEN }, t), null, 'no such program');
  inEnglish(() => {
    const en = pageOf(WHOLE, { lang: 'en' });
    assert.deepEqual(questionOf(en, { kind: 'remove', programId: 'p_begin' }, t), {
      title: 'Delete «Анхан шатны багц сургалт»?', text: 'Sign-ups that go with it: 2.', yes: 'Delete',
    });
    assert.deepEqual(questionOf(en, { kind: 'drop', programId: 'p_begin', playerId: SARNAI }, t), {
      title: 'Remove Сарнай Дорж from this program?', text: 'Анхан шатны багц сургалт. The member is told.', yes: 'Remove the request',
    });
    assert.equal(questionOf(en, { kind: 'drop', programId: 'p_draft', playerId: OTHER }, t)?.title, 'Remove this sign-up from the program?');
  });
});

// ---- A change, in words ----

test('why a change was not made, said for the change it was', () => {
  const ACTS: DeskAct[] = ['withdraw', 'cancel', 'grant', 'decline', 'show', 'hide', 'remove', 'drop'];
  // This phone's own reasons, and those that read the same whatever was asked.
  const SAME: [DeskWhy, string][] = [
    ['offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['taken', 'Энэ цагийг дөнгөж сая өөр хүн авчихлаа'],
    ['past', 'Хүссэн цаг нь өнгөрсөн байна'],
    ['same', 'Хүссэн цаг нь хичээлийн одоогийн цагтай ижил байна'],
    ['clash', 'Тэр цагт өөр хичээл байна'],
    ['changed', 'Энэ захиалга өөрчлөгдсөн байна. Жагсаалтаа дахин харна уу.'],
    ['not', 'Хадгалж чадсангүй'],
    ['refused', 'Хадгалж чадсангүй'],
  ];
  for (const act of ACTS) for (const [why, text] of SAME) assert.equal(deskTrouble(act, why, t), text, `${act} ${why}`);
  // What is gone is said by what it was.
  assert.deepEqual(ACTS.map(act => deskTrouble(act, 'gone', t)), [
    'Энэ цаг аль хэдийн хаагдсан эсвэл эхэлсэн байна.',
    'Энэ хичээл аль хэдийн цуцлагдсан эсвэл эхэлсэн байна.',
    'Энэ хүсэлт хүчингүй болсон байна.',
    'Энэ хүсэлт хүчингүй болсон байна.',
    'Энэ сургалт аль хэдийн устгагдсан байна.',
    'Энэ сургалт аль хэдийн устгагдсан байна.',
    'Энэ сургалт аль хэдийн устгагдсан байна.',
    'Энэ бүртгэл аль хэдийн цуцлагдсан байна.',
  ]);
  inEnglish(() => {
    assert.equal(deskTrouble('grant', 'clash', t), 'Another lesson is at that time');
    assert.equal(deskTrouble('withdraw', 'gone', t), 'This time has already been withdrawn, or has begun.');
    assert.equal(deskTrouble('drop', 'refused', t), 'Could not save');
  });
});

test('what the desk says once a change is made: V1\'s lines, and nothing for what shows by itself', () => {
  assert.equal(doneLine('cancel', t), 'Цуцлагдлаа');
  assert.equal(doneLine('grant', t), 'Цаг солигдлоо');
  assert.equal(doneLine('decline', t), 'Хүсэлт татгалзагдлаа');
  assert.equal(doneLine('remove', t), 'Устгагдлаа');
  assert.equal(doneLine('drop', t), 'Хасагдлаа');
  assert.equal(doneLine('withdraw', t), null);
  assert.equal(doneLine('show', t), null);
  assert.equal(doneLine('hide', t), null);
  inEnglish(() => assert.equal(doneLine('grant', t), 'Time changed'));
});

// ---- The notices ----

test('the notices: who the coach is by their whole name, and the moments said whole', () => {
  const page = pageOf();
  const lesson = lessonAt(page, id(16, 10));
  assert.deepEqual(cancelledNotice(ME, lesson, NOW, 'mn', t), { title: 'Хичээл цуцлагдлаа', body: 'Баярсайхан Нямдорж · 5-р сарын 16 · Бямба 10:00' });
  assert.deepEqual(answerNotice(ME, lesson, true, NOW, 'mn', t), {
    title: 'Хичээлийн цаг солигдлоо', body: 'Баярсайхан Нямдорж · 5-р сарын 16 · Бямба 10:00 → 5-р сарын 18 · Даваа 14:00',
  });
  assert.deepEqual(answerNotice(ME, lesson, false, NOW, 'mn', t), {
    title: 'Цаг солих хүсэлт татгалзагдлаа', body: 'Баярсайхан Нямдорж · 5-р сарын 16 · Бямба 10:00 → 5-р сарын 18 · Даваа 14:00',
  });
  assert.equal(answerNotice(ME, lessonAt(page, id(18, 10)), true, NOW, 'mn', t), null, 'a lesson no request waits on');
  // Tomorrow's lesson is not «Маргааш» in a notice: it is read on another day.
  assert.equal(cancelledNotice(ME, lessonAt(page, id(22, 10)), NOW, 'mn', t).body, 'Баярсайхан Нямдорж · 5-р сарын 22 · Баасан 10:00');
  // A coach with no name of their own is a dash, as on every notice.
  assert.equal(cancelledNotice({ id: BAYAR }, lesson, NOW, 'mn', t).body, '— · 5-р сарын 16 · Бямба 10:00');
  assert.deepEqual(programNotice('removed', 'Анхан шатны багц сургалт', t), { title: 'Сургалт хаагдлаа', body: 'Анхан шатны багц сургалт' });
  assert.deepEqual(programNotice('dropped', 'Ноорог', t), { title: 'Сургалтын бүртгэл хасагдлаа', body: 'Ноорог' });
  inEnglish(() => {
    const en = lessonAt(pageOf(WHOLE, { lang: 'en' }), id(16, 10));
    assert.deepEqual(cancelledNotice(ME, en, NOW, 'en', t), { title: 'Lesson cancelled', body: 'Баярсайхан Нямдорж · May 16 · Saturday 10:00' });
    assert.deepEqual(answerNotice(ME, en, true, NOW, 'en', t), {
      title: 'Lesson time changed', body: 'Баярсайхан Нямдорж · May 16 · Saturday 10:00 → May 18 · Monday 14:00',
    });
    assert.deepEqual(programNotice('removed', 'Ноорог', t), { title: 'Program closed', body: 'Ноорог' });
  });
});
