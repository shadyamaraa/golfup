import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slotId } from '@ubgolf/core/coaching';
import type { Ctx } from '../src/coaching/coach-model.ts';
import {
  clearLunch, keptShape, markedDays, openState, openTrouble, openedLine, shapeOf, startForm, toggleDay, weeksText,
  type OpenForm, type OpenRead, type OpenView, type OpenWhy,
} from '../src/coaching/open-times-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const BAYAR = 'u_1770000000001_bayar1';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A coach's own times, as the database hands them over (those of desk-model.test.ts) ----

type Raw = Record<string, unknown>;
const COACH = { active: true, bio: 'PGA-ийн гишүүн.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 };
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(15, 13), 60, 'booked'),                  // began half an hour ago
  slot(at(15, 15)),
  slot(at(16, 10), 60, 'booked'),
  slot(at(16, 11), 30, 'open', 50000),
  slot(at(16, 12), 60, 'booked'),
  slot(at(18, 10), 60, 'booked'),
  slot(at(18, 14)),
  slot(at(18, 14, 30), 30, 'open', 50000),
  slot(at(18, 15)),
  slot(at(20, 10), 60, 'booked'),
  slot(at(22, 10), 60, 'booked'),
]);
const READ: OpenRead = { coach: COACH, slots: SLOTS };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(READ);

const CTX: Ctx = { memberId: BAYAR, now: NOW, lang: 'mn', t };
/** The form every step starts from, on the phone that has opened no day yet: tomorrow, ten to four, an hour a lesson, ten minutes between two. */
const START: OpenForm = { date: '2026-05-16', from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '', weeks: 0, days: null };
deepFreeze(START);
const viewOf = (form: Partial<OpenForm> = {}, read: OpenRead = READ, more: Partial<Ctx> = {}): OpenView => {
  const s = openState(read, { ...START, ...form }, { ...CTX, ...more });
  assert.equal(s.state, 'step');
  if (s.state !== 'step') throw new Error('no step');
  return s.view;
};

// ---- The form ----

test('the form starts from tomorrow and the day this phone opened last, read soundly', () => {
  assert.deepEqual(startForm(null, NOW), START);
  assert.deepEqual(startForm(undefined, NOW), START);
  assert.deepEqual(startForm('10:00', NOW), START, 'what is no record');
  // What was kept, where the form can hold it; an hour in one figure as the clock's panel knows it.
  assert.deepEqual(startForm({ from: '9:30', to: '18:00', minutes: 30, gap: 0, lunchFrom: '12:00', lunchTo: '13:00' }, NOW), {
    date: '2026-05-16', from: '09:30', to: '18:00', minutes: 30, gap: 0, lunchFrom: '12:00', lunchTo: '13:00', weeks: 0, days: null,
  });
  // Each part by itself: one that the form cannot hold gives way to the day every form starts from.
  assert.deepEqual(startForm({ from: 'ten', to: '25:00', minutes: 45, gap: 7, lunchFrom: 12, lunchTo: '13:60', weeks: 4, days: [1], date: '2030-01-01' }, NOW), START);
  assert.deepEqual(startForm({ from: '08:00', minutes: '30', gap: 15 }, NOW), { ...START, from: '08:00', gap: 15 });
  // Tomorrow on the phone's own calendar, across a month's end and a year's.
  assert.equal(startForm(null, at(15, 0, 0)).date, '2026-05-16');
  assert.equal(startForm(null, at(15, 23, 59)).date, '2026-05-16');
  assert.equal(startForm(null, at(31, 23, 59)).date, '2026-06-01');
  assert.equal(startForm(null, new Date(2026, 11, 31, 12).getTime()).date, '2027-01-01');
  assert.equal(startForm(null, new Date(2028, 1, 28, 12).getTime()).date, '2028-02-29');
});

test('tomorrow is the next day of the phone\'s own calendar, where a day is longer or shorter than a day and a night too', () => {
  // Where this test's clock can be moved, it is moved to New York: on 1 November 2026 one hour of the night comes twice there.
  const was = process.env.TZ;
  process.env.TZ = 'America/New_York';
  try {
    const early = new Date(2026, 10, 1, 0, 30).getTime();               // half past midnight, before the clocks go back
    if (new Date(early + 24 * 3600 * 1000).getDate() !== 1) return;     // a clock that cannot be moved
    assert.equal(startForm(null, early).date, '2026-11-02');
    // And on 8 March 2026 an hour of the night is left out.
    assert.equal(startForm(null, new Date(2026, 2, 7, 23, 30).getTime()).date, '2026-03-08');
    assert.equal(startForm(null, new Date(2026, 2, 8, 23, 30).getTime()).date, '2026-03-09');
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

test('until a weekday is touched the one marked is the weekday of the day chosen, and from then on the marks are the coach\'s own', () => {
  // The 16th is a Saturday, the 18th a Monday.
  assert.deepEqual(markedDays(START), [6]);
  assert.deepEqual(markedDays({ ...START, date: '2026-05-18' }), [1]);
  assert.deepEqual(markedDays({ ...START, date: '' }), [], 'no day, no weekday');
  assert.deepEqual(markedDays({ ...START, date: '2026-02-31' }), []);
  const two = toggleDay(START, 3);
  assert.deepEqual(two.days, [3, 6], 'the day\'s own stays marked beside it');
  assert.deepEqual(toggleDay(two, 0).days, [0, 3, 6]);
  const one = toggleDay(two, 6);
  assert.deepEqual(one.days, [3]);
  const none = toggleDay(one, 3);
  assert.deepEqual(none.days, []);
  assert.deepEqual(markedDays(none), [], 'unmarked by the coach is unmarked');
  // Another day chosen afterwards changes no mark.
  assert.deepEqual(markedDays({ ...two, date: '2026-05-18' }), [3, 6]);
  // The form handed in is not changed.
  assert.equal(START.days, null);
});

test('the day as the shared rule takes it, and what the phone keeps of it', () => {
  assert.deepEqual(shapeOf(START), { date: '2026-05-16', from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '', lunchTo: '', weeks: 0, days: [] });
  assert.deepEqual(shapeOf({ ...START, weeks: 4 }).days, [6], 'repeated: on the day\'s own weekday until another is marked');
  assert.deepEqual(shapeOf({ ...START, weeks: 4, days: [1, 3] }).days, [1, 3]);
  assert.deepEqual(shapeOf({ ...START, weeks: 0, days: [1, 3] }).days, [], 'not repeated: no weekday is read');
  assert.deepEqual(keptShape({ ...START, lunchFrom: '12:00', lunchTo: '13:00', weeks: 4, days: [1] }), {
    from: '10:00', to: '16:00', minutes: 60, gap: 10, lunchFrom: '12:00', lunchTo: '13:00',
  });
  assert.deepEqual(clearLunch({ ...START, lunchFrom: '12:00', lunchTo: '13:00' }), START);
  assert.deepEqual(clearLunch({ ...START, lunchFrom: '12:00' }), START);
});

// ---- What the step waits for ----

test('there is no step for a member who is no coach, and the form waits for the times', () => {
  assert.deepEqual(openState({}, START, CTX), { state: 'reading' });
  assert.deepEqual(openState({ slots: SLOTS }, START, CTX), { state: 'reading' });
  assert.deepEqual(openState({ coach: null }, START, CTX), { state: 'none' });
  assert.deepEqual(openState({ coach: { ...COACH, active: false }, slots: SLOTS }, START, CTX), { state: 'none' });
  assert.deepEqual(openState({ coach: COACH }, START, CTX), { state: 'reading' });
  assert.equal(openState({ coach: COACH, slots: null }, START, CTX).state, 'step', 'no times yet is an answer');
  assert.equal(openState(READ, START, CTX).state, 'step');
});

// ---- The fields ----

test('what the fields say', () => {
  const view = viewOf();
  assert.equal(view.today, '2026-05-15');
  assert.equal(view.dateLabel, 'Маргааш · Бямба');
  assert.deepEqual([view.lunchFrom, view.lunchTo, view.lunch], [null, null, false]);
  assert.deepEqual(view.lengths, [{ value: 60, label: '60 мин', on: true }, { value: 30, label: '30 мин', on: false }]);
  assert.deepEqual(view.gaps, [
    { value: 0, label: 'Завсарлагагүй', on: false }, { value: 5, label: '5 мин', on: false }, { value: 10, label: '10 мин', on: true },
    { value: 15, label: '15 мин', on: false }, { value: 20, label: '20 мин', on: false }, { value: 30, label: '30 мин', on: false },
  ]);
  assert.deepEqual(view.repeats.map(r => [r.value, r.label, r.on]), [
    [0, 'Давтахгүй — зөвхөн энэ өдөр', true], [1, '1 долоо хоног', false], [2, '2 долоо хоног', false], [3, '3 долоо хоног', false],
    [4, '4 долоо хоног (1 сар)', false], [6, '6 долоо хоног', false], [8, '8 долоо хоног (2 сар)', false], [12, '12 долоо хоног (3 сар)', false],
  ]);
  assert.equal(view.gapLabel, '10 мин');
  assert.equal(view.repeatLabel, 'Давтахгүй — зөвхөн энэ өдөр');
  assert.equal(view.weekdays, null, 'a day that is not repeated asks for no weekday');

  assert.equal(viewOf({ date: '2026-05-15' }).dateLabel, 'Өнөөдөр · Баасан');
  assert.equal(viewOf({ date: '2026-05-18' }).dateLabel, '5-р сарын 18 · Даваа');
  assert.equal(viewOf({ date: '2027-01-04' }).dateLabel, '2027 оны 1-р сарын 4 · Даваа');
  assert.equal(viewOf({ date: '' }).dateLabel, null);
  assert.deepEqual([viewOf({ lunchFrom: '12:00' }).lunchFrom, viewOf({ lunchFrom: '12:00' }).lunchTo, viewOf({ lunchFrom: '12:00' }).lunch], ['12:00', null, true]);
  assert.deepEqual([viewOf({ lunchTo: '13:00' }).lunchTo, viewOf({ lunchTo: '13:00' }).lunch], ['13:00', true]);
  assert.deepEqual(viewOf({ minutes: 30 }).lengths.map(c => c.on), [false, true]);
  assert.deepEqual(viewOf({ gap: 0 }).gaps.map(c => c.on), [true, false, false, false, false, false]);
  assert.equal(viewOf({ gap: 0 }).gapLabel, 'Завсарлагагүй');
  assert.equal(viewOf({ gap: 30 }).gapLabel, '30 мин');
  // A length or a rest that is none of the choices marks none of them.
  assert.deepEqual(viewOf({ minutes: 45 }).lengths.map(c => c.on), [false, false]);

  const repeated = viewOf({ weeks: 8 });
  assert.equal(repeated.repeatLabel, '8 долоо хоног (2 сар)');
  assert.deepEqual(repeated.repeats.filter(r => r.on).map(r => r.value), [8]);
  // Monday first; the day's own weekday marked until another is touched.
  assert.deepEqual(repeated.weekdays, [
    { value: 1, label: 'Да', said: 'Даваа', on: false }, { value: 2, label: 'Мя', said: 'Мягмар', on: false }, { value: 3, label: 'Лх', said: 'Лхагва', on: false },
    { value: 4, label: 'Пү', said: 'Пүрэв', on: false }, { value: 5, label: 'Ба', said: 'Баасан', on: false }, { value: 6, label: 'Бя', said: 'Бямба', on: true },
    { value: 0, label: 'Ня', said: 'Ням', on: false },
  ]);
  assert.deepEqual(viewOf({ weeks: 2, days: [1, 3, 5] }).weekdays?.filter(d => d.on).map(d => d.label), ['Да', 'Лх', 'Ба']);
  assert.equal(weeksText(12, t), '12 долоо хоног (3 сар)');
  assert.equal(weeksText(6, t), '6 долоо хоног');
});

// ---- What a press would open ----

test('a day with nothing in its way: every time the shape names, read back under its day', () => {
  // The 17th, a Sunday: ten to four, an hour a lesson, ten minutes between two.
  const view = viewOf({ date: '2026-05-17' });
  assert.equal(view.problem, null);
  assert.deepEqual(view.will, {
    count: '5 цаг нээгдэнэ.', skipped: '',
    days: [{ day: '2026-05-17', title: '5-р сарын 17 · Ням', times: '10:00 · 11:10 · 12:20 · 13:30 · 14:40' }],
    more: '',
    said: '5 цаг нээгдэнэ. 5-р сарын 17 · Ням: 10:00 · 11:10 · 12:20 · 13:30 · 14:40',
  });
  // Half an hour a lesson, no rest, and lunch from twelve to one: no lesson runs into lunch, and the day goes on from its end.
  const lunch = viewOf({ date: '2026-05-17', from: '11:00', to: '14:00', minutes: 30, gap: 0, lunchFrom: '12:00', lunchTo: '13:00' });
  assert.equal(lunch.will?.count, '4 цаг нээгдэнэ.');
  assert.equal(lunch.will?.days[0].times, '11:00 · 11:30 · 13:00 · 13:30');
  // With no time read at all, the same.
  assert.equal(viewOf({ date: '2026-05-17' }, { coach: COACH, slots: null }).will?.count, '5 цаг нээгдэнэ.');
});

test('a time that has begun, or lies across one already there, is left out and counted', () => {
  // Tomorrow has a lesson at ten, an open half hour at eleven and a lesson at twelve: 10:00, 11:10 and 12:20 lie across them.
  const view = viewOf();
  assert.deepEqual(view.will, {
    count: '2 цаг нээгдэнэ.', skipped: '3 нь өнгөрсөн эсвэл давхцсан тул орхигдоно.',
    days: [{ day: '2026-05-16', title: 'Маргааш · Бямба', times: '13:30 · 14:40' }],
    more: '',
    said: '2 цаг нээгдэнэ. 3 нь өнгөрсөн эсвэл давхцсан тул орхигдоно. Маргааш · Бямба: 13:30 · 14:40',
  });
  // Today at half past one: four have begun — the one that begins this minute too — and the last lies across the open three o'clock.
  const today = viewOf({ date: '2026-05-15' });
  assert.equal(today.will, null);
  assert.equal(today.problem, 'Нээх цаг үлдсэнгүй — өнгөрсөн эсвэл давхцсан байна');
  // With nothing in the way the last of them is opened; and a minute earlier the 13:30 is still to come.
  const clear = { coach: COACH, slots: null };
  const last = viewOf({ date: '2026-05-15' }, clear).will;
  assert.deepEqual([last?.count, last?.skipped, last?.days[0].times], ['1 цаг нээгдэнэ.', '4 нь өнгөрсөн эсвэл давхцсан тул орхигдоно.', '14:40']);
  assert.equal(viewOf({ date: '2026-05-15' }, clear, { now: at(15, 13, 29) }).will?.days[0].times, '13:30 · 14:40');
  // A lesson that began half an hour ago is no longer listed, and is still in the way of a time at half past one.
  assert.equal(viewOf({ date: '2026-05-15' }, READ, { now: at(15, 13, 29) }).will, null);
});

test('a day repeated: the same hours on each marked weekday, the first days read back and the rest counted', () => {
  // The 17th and the 24th, both Sundays.
  const two = viewOf({ date: '2026-05-17', weeks: 2 });
  assert.equal(two.will?.count, '10 цаг нээгдэнэ.');
  assert.deepEqual(two.will?.days.map(d => d.title), ['5-р сарын 17 · Ням', '5-р сарын 24 · Ням']);
  assert.equal(two.will?.more, '');
  // Four weeks of Mondays, Wednesdays and Fridays from Saturday the 16th: twelve days. The 18th has a lesson at ten
  // and open times from two on, the 20th and the 22nd a lesson at ten.
  const many = viewOf({ weeks: 4, days: [1, 3, 5] });
  assert.deepEqual(many.will, {
    count: '55 цаг нээгдэнэ.', skipped: '5 нь өнгөрсөн эсвэл давхцсан тул орхигдоно.',
    days: [
      { day: '2026-05-18', title: '5-р сарын 18 · Даваа', times: '11:10 · 12:20' },
      { day: '2026-05-20', title: '5-р сарын 20 · Лхагва', times: '11:10 · 12:20 · 13:30 · 14:40' },
      { day: '2026-05-22', title: '5-р сарын 22 · Баасан', times: '11:10 · 12:20 · 13:30 · 14:40' },
    ],
    more: 'ба өөр 9 өдөр',
    said: '55 цаг нээгдэнэ. 5 нь өнгөрсөн эсвэл давхцсан тул орхигдоно. 5-р сарын 18 · Даваа: 11:10 · 12:20 '
      + '5-р сарын 20 · Лхагва: 11:10 · 12:20 · 13:30 · 14:40 5-р сарын 22 · Баасан: 11:10 · 12:20 · 13:30 · 14:40 ба өөр 9 өдөр',
  });
  // Exactly three days: all of them listed, and no more to count.
  assert.equal(viewOf({ weeks: 1, days: [1, 3, 5] }).will?.more, '');
  assert.equal(viewOf({ weeks: 1, days: [1, 3, 5] }).will?.days.length, 3);
});

test('a shape that opens nothing says why', () => {
  const problemOf = (form: Partial<OpenForm>) => { const v = viewOf(form); assert.equal(v.will, null); return v.problem; };
  assert.equal(problemOf({ weeks: 2, days: [] }), 'Дор хаяж нэг гариг сонгоно уу');
  assert.equal(problemOf({ date: '' }), 'Өдөр, цагаа зөв оруулна уу');
  assert.equal(problemOf({ from: '' }), 'Өдөр, цагаа зөв оруулна уу');
  assert.equal(problemOf({ minutes: 45 }), 'Өдөр, цагаа зөв оруулна уу');
  assert.equal(problemOf({ from: '10:00', to: '10:30' }), 'Дуусах цаг нь эхлэхээс дор хаяж нэг хичээлийн хугацаагаар хойно байх ёстой');
  assert.equal(problemOf({ from: '16:00', to: '10:00' }), 'Дуусах цаг нь эхлэхээс дор хаяж нэг хичээлийн хугацаагаар хойно байх ёстой');
  assert.equal(problemOf({ lunchFrom: '12:00' }), 'Өдрийн хоолны эхлэх, дуусах цагаа зөв оруулна уу');
  assert.equal(problemOf({ lunchFrom: '13:00', lunchTo: '12:00' }), 'Өдрийн хоолны эхлэх, дуусах цагаа зөв оруулна уу');
  // Every day of twelve weeks, five times a day: more than are opened in one go.
  assert.equal(problemOf({ weeks: 12, days: [0, 1, 2, 3, 4, 5, 6] }), 'Нэг дор хэт олон цаг байна. Хугацаагаа багасгана уу');
  assert.equal(problemOf({ date: '2026-05-14' }), 'Нээх цаг үлдсэнгүй — өнгөрсөн эсвэл давхцсан байна', 'a day gone by');
});

test('in English', () => {
  inEnglish(() => {
    const view = viewOf({ weeks: 4, days: [1, 3, 5] }, READ, { lang: 'en' });
    assert.equal(view.dateLabel, 'Tomorrow · Saturday');
    assert.deepEqual(view.lengths.map(c => c.label), ['60 min', '30 min']);
    assert.deepEqual(view.gaps.map(c => c.label), ['No rest', '5 min', '10 min', '15 min', '20 min', '30 min']);
    assert.deepEqual(view.repeats.map(r => r.label), [
      'No repeat — this day only', '1 weeks', '2 weeks', '3 weeks', '4 weeks (1 mo)', '6 weeks', '8 weeks (2 mo)', '12 weeks (3 mo)',
    ]);
    assert.deepEqual(view.weekdays?.map(d => [d.label, d.said]), [
      ['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday'],
    ]);
    assert.equal(view.will?.count, 'Times to be opened: 55.');
    assert.equal(view.will?.skipped, 'Left out as past or overlapping: 5.');
    assert.equal(view.will?.days[0].title, 'May 18 · Monday');
    assert.equal(view.will?.more, 'and more days: 9');
    assert.equal(viewOf({ date: '2026-05-15' }, READ, { lang: 'en' }).problem, 'Nothing to open — those times are past or overlap');
  });
});

// ---- The press, in words ----

test('why no time was opened, and what the desk says once some were', () => {
  const WORDS: [OpenWhy, string][] = [
    ['offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['not', 'Хадгалж чадсангүй'],
    ['refused', 'Хадгалж чадсангүй'],
    ['day', 'Дор хаяж нэг гариг сонгоно уу'],
    ['minutes', 'Өдөр, цагаа зөв оруулна уу'],
    ['time', 'Өдөр, цагаа зөв оруулна уу'],
    ['range', 'Дуусах цаг нь эхлэхээс дор хаяж нэг хичээлийн хугацаагаар хойно байх ёстой'],
    ['many', 'Нэг дор хэт олон цаг байна. Хугацаагаа багасгана уу'],
    ['lunch', 'Өдрийн хоолны эхлэх, дуусах цагаа зөв оруулна уу'],
    ['none', 'Нээх цаг үлдсэнгүй — өнгөрсөн эсвэл давхцсан байна'],
  ];
  for (const [why, text] of WORDS) assert.equal(openTrouble(why, t), text, why);

  assert.equal(openedLine({ opened: [1, 2, 3, 4, 5], past: 0, overlap: 0 }, t), '5 цаг нээгдлээ.');
  assert.equal(openedLine({ opened: [1, 2], past: 1, overlap: 2 }, t), '2 цаг нээгдлээ. 3 нь өнгөрсөн эсвэл давхцсан тул орхигдлоо.');
  assert.equal(openedLine({ opened: [1], past: 4, overlap: 0 }, t), '1 цаг нээгдлээ. 4 нь өнгөрсөн эсвэл давхцсан тул орхигдлоо.');
  inEnglish(() => {
    assert.equal(openedLine({ opened: [1, 2], past: 1, overlap: 2 }, t), '2 times opened. 3 skipped: past or overlapping.');
    assert.equal(openTrouble('many', t), 'Too many times at once. Shorten the range');
  });
});
