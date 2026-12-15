import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPEAT_WEEKS, slotId } from '@ubgolf/core/coaching';
import {
  bookNote, bookNotice, bookState, bookTrouble, bookedView, type BookRead, type BookView, type BookWhy,
} from '../src/coaching/book-model.ts';
import type { Ctx, Time } from '../src/coaching/coach-model.ts';
import { lessonBooked, takeLessonBooked } from '../src/coaching/lesson-booked.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- One coach and their times, as the database hands them over (the coach of scripts/test-lesson-booking.mjs) ----

type Raw = Record<string, unknown>;
const COACH = { active: true, bio: 'PGA', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 };
const MEMBER = { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' };
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(15, 13), 60, 'open'),                    // began half an hour ago
  slot(at(16, 10)), slot(at(16, 11)), slot(at(16, 12), 30, 'open', 50000),
  slot(at(18, 10), 60, 'booked'),                  // somebody's lesson
  slot(at(20, 9), 60, 'booked'),                   // somebody's lesson
  slot(at(20, 9, 30), 30, 'open', 50000),          // open, and across that lesson: not one to take
  // The Saturdays after the 16th, at ten:
  slot(at(23, 10)),                                // open
  slot(at(30, 10), 60, 'booked'),                  // somebody else's
  slot(at(37, 10), 30, 'open', 50000),             // 6 June: open, and half the length
  slot(at(44, 10), 60, 'open', 90000),             // 13 June: open, at another price
  slot(at(51, 10), 60, 'open', 0),                 // 20 June: open, and no price set
]);
const SAT = slotId(at(16, 10));
const WHOLE: BookRead = { coach: COACH, member: MEMBER, slots: SLOTS };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(WHOLE);

const CTX: Ctx = { memberId: ME, now: NOW, lang: 'mn', t };
const state = (read: BookRead, asked: Partial<{ coachId: string; slotId: string; weeks: number }> = {}, more: Partial<Ctx> = {}) =>
  bookState(read, { coachId: BAYAR, slotId: SAT, weeks: 1, ...asked }, { ...CTX, ...more });
const viewOf = (read: BookRead, asked: Partial<{ coachId: string; slotId: string; weeks: number }> = {}, more: Partial<Ctx> = {}): BookView => {
  const s = state(read, asked, more);
  assert.equal(s.state, 'step');
  if (s.state !== 'step') throw new Error('no step');
  return s.view;
};
const time = (start: number, minutes = 60, price = 80000): Time => ({ id: slotId(start), start, minutes, price });

// ---- What the step waits for ----

test('an address that is no key names nothing to book, whatever has been read', () => {
  for (const id of ['', 'a/b', 'a.b', '#x', '$x', '[x]']) {
    assert.deepEqual(state(WHOLE, { coachId: id }), { state: 'none' }, `coach ${JSON.stringify(id)}`);
    assert.deepEqual(state(WHOLE, { slotId: id }), { state: 'none' }, `time ${JSON.stringify(id)}`);
    assert.deepEqual(state({}, { slotId: id }), { state: 'none' });
    assert.deepEqual(state({}, { coachId: id }), { state: 'none' });
  }
});

test('nothing is told until the coach\'s record and their member\'s record have answered', () => {
  assert.deepEqual(state({}), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, coach: undefined }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, member: undefined }), { state: 'reading' });
});

test('no such coach: none on record, one switched off, one with no member\'s record — told before their times answer', () => {
  assert.deepEqual(state({ coach: null, member: MEMBER }), { state: 'none' });
  assert.deepEqual(state({ coach: { ...COACH, active: false }, member: MEMBER }), { state: 'none' });
  assert.deepEqual(state({ coach: COACH, member: null }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: 'a coach' }), { state: 'none' });
});

test('nobody books a lesson with themselves: told as their own time, before the times answer and after', () => {
  assert.deepEqual(state({ coach: COACH, member: MEMBER }, {}, { memberId: BAYAR }), { state: 'own' });
  assert.deepEqual(state(WHOLE, {}, { memberId: BAYAR }), { state: 'own' });
  // Their own page is no page where they are switched off: no such coach comes first.
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }, {}, { memberId: BAYAR }), { state: 'none' });
});

test('a coach there is waits for their times', () => {
  assert.deepEqual(state({ coach: COACH, member: MEMBER }), { state: 'reading' });
});

test('a time that is no longer to come — withdrawn, or begun — is gone', () => {
  assert.deepEqual(state({ ...WHOLE, slots: null }), { state: 'gone' });
  assert.deepEqual(state(WHOLE, { slotId: slotId(at(19, 10)) }), { state: 'gone' }, 'no such time');
  assert.deepEqual(state(WHOLE, { slotId: slotId(at(15, 13)) }), { state: 'gone' }, 'begun half an hour ago');
  // The moment it begins it is no longer to come.
  assert.equal(state(WHOLE, {}, { now: at(16, 9, 59) }).state, 'step');
  assert.deepEqual(state(WHOLE, {}, { now: at(16, 10) }), { state: 'gone' });
  for (const slots of ['times', 7, [1]]) assert.deepEqual(state({ ...WHOLE, slots }), { state: 'gone' }, JSON.stringify(slots));
});

// ---- The step ----

test('a lesson asked for once: who, when said whole, how long and for how much, and every way of repeating it', () => {
  assert.deepEqual(viewOf(WHOLE), {
    coach: 'Н. Баярсайхан', initials: 'НБ', when: '5-р сарын 16 · Бямба 10:00', facts: '60 мин · 80,000₮',
    said: 'Н. Баярсайхан, 5-р сарын 16 · Бямба 10:00, 60 мин · 80,000₮',
    open: true, weeks: 1, repeat: 'Зөвхөн энэ удаа',
    choices: [
      { weeks: 1, label: 'Зөвхөн энэ удаа', on: true },
      { weeks: 2, label: 'Долоо хоног бүр — 2 удаа', on: false },
      { weeks: 3, label: 'Долоо хоног бүр — 3 удаа', on: false },
      { weeks: 4, label: 'Долоо хоног бүр — 4 удаа', on: false },
      { weeks: 6, label: 'Долоо хоног бүр — 6 удаа', on: false },
      { weeks: 8, label: 'Долоо хоног бүр — 8 удаа', on: false },
      { weeks: 12, label: 'Долоо хоног бүр — 12 удаа', on: false },
    ],
    series: [],
  });
});

test('the ways of repeating a lesson are V1\'s own, and anything else is once', () => {
  assert.deepEqual(viewOf(WHOLE).choices.map(c => c.weeks), REPEAT_WEEKS);
  for (const weeks of [0, -1, 5, 7, 13, 1.5, NaN, Infinity]) {
    const view = viewOf(WHOLE, { weeks });
    assert.deepEqual([view.weeks, view.repeat, view.series.length, view.choices.filter(c => c.on).map(c => c.weeks)], [1, 'Зөвхөн энэ удаа', 0, [1]], String(weeks));
  }
});

test('a lesson repeated: every week of it, the time pressed first — which have a time to take, and what another price is', () => {
  const view = viewOf(WHOLE, { weeks: 6 });
  assert.deepEqual([view.weeks, view.repeat], [6, 'Долоо хоног бүр — 6 удаа']);
  assert.deepEqual(view.choices.filter(c => c.on).map(c => c.weeks), [6]);
  assert.deepEqual(view.series, [
    { key: `0-${at(16, 10)}`, when: '5-р сарын 16 · Бямба 10:00', ok: true, note: 'сул', said: '5-р сарын 16 · Бямба 10:00, сул' },
    { key: `1-${at(23, 10)}`, when: '5-р сарын 23 · Бямба 10:00', ok: true, note: 'сул', said: '5-р сарын 23 · Бямба 10:00, сул' },
    // Somebody else's.
    { key: `2-${at(30, 10)}`, when: '5-р сарын 30 · Бямба 10:00', ok: false, note: 'боломжгүй', said: '5-р сарын 30 · Бямба 10:00, боломжгүй' },
    // Open, and half the length: not the same lesson.
    { key: `3-${at(37, 10)}`, when: '6-р сарын 6 · Бямба 10:00', ok: false, note: 'боломжгүй', said: '6-р сарын 6 · Бямба 10:00, боломжгүй' },
    // Open, at another price: the price is said.
    { key: `4-${at(44, 10)}`, when: '6-р сарын 13 · Бямба 10:00', ok: true, note: 'сул · 90,000₮', said: '6-р сарын 13 · Бямба 10:00, сул · 90,000₮' },
    // Open, and no price set: nothing to say of it.
    { key: `5-${at(51, 10)}`, when: '6-р сарын 20 · Бямба 10:00', ok: true, note: 'сул', said: '6-р сарын 20 · Бямба 10:00, сул' },
  ]);
  // Two weeks: the first two of the same.
  assert.deepEqual(viewOf(WHOLE, { weeks: 2 }).series.map(w => [w.when, w.ok]), [['5-р сарын 16 · Бямба 10:00', true], ['5-р сарын 23 · Бямба 10:00', true]]);
  // Past the last time the coach has put up, a week has none to take.
  const twelve = viewOf(WHOLE, { weeks: 12 }).series;
  assert.equal(twelve.length, 12);
  assert.deepEqual(twelve.slice(6).map(w => w.ok), [false, false, false, false, false, false]);
});

test('a time that cannot be taken is told so: somebody has it, or a lesson lies across it', () => {
  const booked = viewOf(WHOLE, { slotId: slotId(at(18, 10)) });
  assert.deepEqual([booked.open, booked.when, booked.facts], [false, '5-р сарын 18 · Даваа 10:00', '60 мин · 80,000₮']);
  const across = viewOf(WHOLE, { slotId: slotId(at(20, 9, 30)) });
  assert.deepEqual([across.open, across.when, across.facts], [false, '5-р сарын 20 · Лхагва 09:30', '30 мин · 50,000₮']);
  // Repeated, its first week is none to take either.
  const series = viewOf(WHOLE, { slotId: slotId(at(30, 10)), weeks: 2 });
  assert.equal(series.open, false);
  assert.deepEqual(series.series.map(w => [w.when, w.ok, w.note]), [
    ['5-р сарын 30 · Бямба 10:00', false, 'боломжгүй'], ['6-р сарын 6 · Бямба 10:00', false, 'боломжгүй'],
  ]);
});

test('a time taken while the step is looked at reads as taken, and one withdrawn as gone', () => {
  const taken = { ...SLOTS, [SAT]: { ...SLOTS[SAT], status: 'booked' } };
  assert.equal(viewOf({ ...WHOLE, slots: taken }).open, false);
  const { [SAT]: _, ...withdrawn } = SLOTS;
  assert.deepEqual(state({ ...WHOLE, slots: withdrawn }), { state: 'gone' });
});

test('a time with no price says its length alone; a coach nobody can name is «—»', () => {
  const free = viewOf(WHOLE, { slotId: slotId(at(51, 10)) });
  assert.deepEqual([free.facts, free.said], ['60 мин', 'Н. Баярсайхан, 6-р сарын 20 · Бямба 10:00, 60 мин']);
  const unnamed = viewOf({ ...WHOLE, member: { id: BAYAR } });
  assert.deepEqual([unnamed.coach, unnamed.initials, unnamed.said], ['—', '?', '—, 5-р сарын 16 · Бямба 10:00, 60 мин · 80,000₮']);
});

test('the step in English', () => {
  inEnglish(() => {
    const view = viewOf(WHOLE, { weeks: 6 }, { lang: 'en' });
    assert.deepEqual([view.when, view.facts, view.repeat], ['May 16 · Saturday 10:00', '60 min · 80,000₮', 'Every week — 6 times']);
    assert.deepEqual(view.choices.map(c => c.label), [
      'This time only', 'Every week — 2 times', 'Every week — 3 times', 'Every week — 4 times', 'Every week — 6 times', 'Every week — 8 times', 'Every week — 12 times',
    ]);
    assert.deepEqual(view.series.map(w => [w.when, w.note]), [
      ['May 16 · Saturday 10:00', 'open'], ['May 23 · Saturday 10:00', 'open'], ['May 30 · Saturday 10:00', 'not available'],
      ['Jun 6 · Saturday 10:00', 'not available'], ['Jun 13 · Saturday 10:00', 'open · 90,000₮'], ['Jun 20 · Saturday 10:00', 'open'],
    ]);
  });
});

// ---- The press, in words ----

test('the line under the form: how the coach is paid, and until when a member can cancel by themselves', () => {
  assert.equal(bookNote(t), 'Төлбөрийг дасгалжуулагчид шууд төлнө — аппаар төлөхгүй. Хичээлээс 12 цагийн өмнө хүртэл өөрөө цуцалж болно.');
  inEnglish(() => assert.equal(bookNote(t), 'You pay the coach directly — not through the app. You can cancel yourself until 12 hours before the lesson.'));
});

test('the notice a coach is sent: who, the first lesson said whole and how long it is — and how many, for a lesson repeated', () => {
  const me = { id: ME, username: 'amaraa', firstName: 'Амар', lastName: 'Бат' };
  assert.deepEqual(bookNotice(me, [time(at(16, 10))], NOW, { lang: 'mn', t }), {
    title: 'Шинэ хичээлийн захиалга', body: 'Амар Бат · 5-р сарын 16 · Бямба 10:00 · 60 мин',
  });
  assert.deepEqual(bookNotice(me, [time(at(16, 12), 30, 50000)], NOW, { lang: 'mn', t })?.body, 'Амар Бат · 5-р сарын 16 · Бямба 12:00 · 30 мин');
  // Repeated: the first of those booked, and how many they are.
  assert.deepEqual(bookNotice(me, [time(at(16, 10)), time(at(23, 10)), time(at(44, 10), 60, 90000)], NOW, { lang: 'mn', t }), {
    title: 'Шинэ хичээлийн захиалга', body: 'Амар Бат · 5-р сарын 16 · Бямба 10:00 · 60 мин · долоо хоног бүр, 3 хичээл',
  });
  // Nothing booked: nothing to tell.
  assert.equal(bookNotice(me, [], NOW, { lang: 'mn', t }), null);
  // A member with a nickname alone is named by it; one with no name at all is «—».
  assert.equal(bookNotice({ id: ME, username: 'amaraa' }, [time(at(16, 10))], NOW, { lang: 'mn', t })?.body, 'amaraa · 5-р сарын 16 · Бямба 10:00 · 60 мин');
  assert.equal(bookNotice({ id: ME }, [time(at(16, 10))], NOW, { lang: 'mn', t })?.body, '— · 5-р сарын 16 · Бямба 10:00 · 60 мин');
  // A lesson of another year says its year.
  const far = new Date(2027, 0, 4, 10).getTime();
  assert.equal(bookNotice(me, [time(far)], NOW, { lang: 'mn', t })?.body, 'Амар Бат · 2027 оны 1-р сарын 4 · Даваа 10:00 · 60 мин');
  inEnglish(() => {
    assert.deepEqual(bookNotice(me, [time(at(16, 10)), time(at(23, 10))], NOW, { lang: 'en', t }), {
      title: 'New lesson booking', body: 'Амар Бат · May 16 · Saturday 10:00 · 60 min · weekly, 2 lessons',
    });
  });
});

test('why nothing was booked, as the line over the button says it', () => {
  const said = (why: BookWhy) => bookTrouble(why, t);
  assert.equal(said('offline'), 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.');
  assert.equal(said('busy'), 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.');
  assert.equal(said('taken'), 'Энэ цагийг дөнгөж сая өөр хүн авчихлаа');
  assert.equal(said('gone'), 'Энэ цаг боломжгүй болсон.');
  // A refusal is not told as somebody having taken the time.
  assert.equal(said('refused'), 'Захиалж чадсангүй. Дахин оролдоно уу');
  assert.equal(said('not'), 'Захиалж чадсангүй. Дахин оролдоно уу');
  inEnglish(() => {
    assert.deepEqual((['offline', 'busy', 'taken', 'gone', 'refused', 'not'] as BookWhy[]).map(why => bookTrouble(why, t)), [
      'No internet connection. Check it and try again.', 'The last change is not finished yet. Wait a moment and try again.',
      'Someone just took this time', 'This time is no longer available.', 'Could not book. Please try again', 'Could not book. Please try again',
    ]);
  });
});

// ---- What was booked, read back ----

test('a lesson booked once is read back as itself, with no count', () => {
  assert.deepEqual(bookedView({ booked: [time(at(16, 10))], missed: [] }, NOW, { lang: 'mn', t }), {
    count: '',
    rows: [{ key: `0-${at(16, 10)}`, when: '5-р сарын 16 · Бямба 10:00', ok: true, note: '60 мин · 80,000₮', said: '5-р сарын 16 · Бямба 10:00, 60 мин · 80,000₮' }],
  });
});

test('a lesson repeated is read back week by week in order: how many were booked, how many were not', () => {
  // Every week booked: no word of any that was not.
  const all = bookedView({ booked: [time(at(16, 10)), time(at(23, 10))], missed: [] }, NOW, { lang: 'mn', t });
  assert.equal(all.count, '2 хичээл захиалагдлаа.');
  assert.deepEqual(all.rows.map(r => r.ok), [true, true]);

  // Some weeks had no time to take, and one was refused: the weeks in order of time, however they were handed over.
  const some = bookedView({ booked: [time(at(44, 10), 60, 90000), time(at(16, 10))], missed: [at(37, 10), at(30, 10), at(23, 10)] }, NOW, { lang: 'mn', t });
  assert.equal(some.count, '2 хичээл захиалагдлаа. 3 нь боломжгүй байлаа.');
  assert.deepEqual(some.rows, [
    { key: `0-${at(16, 10)}`, when: '5-р сарын 16 · Бямба 10:00', ok: true, note: '60 мин · 80,000₮', said: '5-р сарын 16 · Бямба 10:00, 60 мин · 80,000₮' },
    { key: `1-${at(23, 10)}`, when: '5-р сарын 23 · Бямба 10:00', ok: false, note: 'боломжгүй', said: '5-р сарын 23 · Бямба 10:00, боломжгүй' },
    { key: `2-${at(30, 10)}`, when: '5-р сарын 30 · Бямба 10:00', ok: false, note: 'боломжгүй', said: '5-р сарын 30 · Бямба 10:00, боломжгүй' },
    { key: `3-${at(37, 10)}`, when: '6-р сарын 6 · Бямба 10:00', ok: false, note: 'боломжгүй', said: '6-р сарын 6 · Бямба 10:00, боломжгүй' },
    { key: `4-${at(44, 10)}`, when: '6-р сарын 13 · Бямба 10:00', ok: true, note: '60 мин · 90,000₮', said: '6-р сарын 13 · Бямба 10:00, 60 мин · 90,000₮' },
  ]);

  // One week of several booked: still a lesson that was asked for week after week.
  const one = bookedView({ booked: [time(at(16, 10))], missed: [at(23, 10)] }, NOW, { lang: 'mn', t });
  assert.equal(one.count, '1 хичээл захиалагдлаа. 1 нь боломжгүй байлаа.');
  // Of two rows at one moment, the lesson that was booked comes first.
  assert.deepEqual(bookedView({ booked: [time(at(23, 10))], missed: [at(23, 10), at(16, 10)] }, NOW, { lang: 'mn', t }).rows.map(r => r.ok), [false, true, false]);

  inEnglish(() => {
    const en = bookedView({ booked: [time(at(16, 10)), time(at(23, 10))], missed: [at(30, 10)] }, NOW, { lang: 'en', t });
    assert.equal(en.count, 'Booked: 2. Not available: 1.');
    // Worded so that it is right for one lesson too (V1's English says "1 lessons booked.").
    assert.equal(bookedView({ booked: [time(at(16, 10))], missed: [at(23, 10)] }, NOW, { lang: 'en', t }).count, 'Booked: 1. Not available: 1.');
    assert.equal(bookedView({ booked: [time(at(16, 10)), time(at(23, 10))], missed: [] }, NOW, { lang: 'en', t }).count, 'Booked: 2.');
    assert.deepEqual(en.rows.map(r => [r.when, r.note]), [
      ['May 16 · Saturday 10:00', '60 min · 80,000₮'], ['May 23 · Saturday 10:00', '60 min · 80,000₮'], ['May 30 · Saturday 10:00', 'not available'],
    ]);
  });
});

test('a lesson booked is told to the coaching page once', () => {
  assert.equal(takeLessonBooked(), false);
  lessonBooked();
  lessonBooked();
  assert.equal(takeLessonBooked(), true);
  assert.equal(takeLessonBooked(), false);
});

test('what was read is not changed', () => {
  // WHOLE is frozen through and through: a change would have thrown.
  assert.doesNotThrow(() => viewOf(WHOLE, { weeks: 12 }));
  const out = deepFreeze({ booked: [time(at(23, 10)), time(at(16, 10))], missed: [at(37, 10), at(30, 10)] }) as { booked: Time[]; missed: number[] };
  assert.doesNotThrow(() => bookedView(out, NOW, { lang: 'mn', t }));
});
