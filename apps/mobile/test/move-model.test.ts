import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonKey, slotId } from '@ubgolf/core/coaching';
import type { Ctx } from '../src/coaching/coach-model.ts';
import type { HubLesson } from '../src/coaching/coaching-model.ts';
import {
  ASK_HOURS, NOTHING_CHOSEN, moveNotice, moveState, moveTrouble, movedView, pickDay, pickHour, pickTime, problemText,
  type MoveForm, type MoveRead, type MoveView, type MoveWhy,
} from '../src/coaching/move-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const NEXT_YEAR = new Date(2027, 0, 4, 10).getTime();
const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';
const ALTAN = 'u_1770000000002_altan2';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A member's lessons with one coach, as the database hands them over ----

type Raw = Record<string, unknown>;
const MEMBER = { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' };
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(15, 13), 60, 'open'),                    // began half an hour ago
  slot(at(15, 18)),                                // tonight
  slot(at(16, 2), 60, 'booked', 70000),            // mine: twelve and a half hours away
  slot(at(16, 10)), slot(at(16, 12), 30, 'open', 50000),
  slot(at(18, 10), 60, 'booked'),                  // mine
  slot(at(18, 10, 30), 30, 'open', 50000),         // open, and across mine alone: one to take once mine is moved
  slot(at(20, 9), 60, 'booked'),                   // somebody else's
  slot(at(20, 9, 30), 30, 'open', 50000),          // open, and across that lesson: not one to take
  slot(NEXT_YEAR, 60, 'open', 0),                  // a Monday of another year, no price set
]);
const lesson = (coachId: string, start: number, minutes = 60): [string, Raw] =>
  [lessonKey(coachId, slotId(start)), { coachId, slotId: slotId(start), start, minutes }];
const LESSONS = Object.fromEntries([
  lesson(BAYAR, at(18, 10)),
  lesson(BAYAR, at(16, 2)),
  lesson(BAYAR, at(14, 10)),                       // yesterday's: over
  lesson(BAYAR, at(25, 10)),                       // the coach withdrew the time since
]);
const MONDAY = slotId(at(18, 10));
const TONIGHT = slotId(at(16, 2));
const SAT = slotId(at(16, 10));
const REQUEST = { playerId: ME, wantStart: at(22, 10), at: at(15, 9), note: 'Ажилтай' };
/** Everything the step asks for, read. */
const WHOLE: MoveRead = { lessons: LESSONS, slots: SLOTS, change: null, member: MEMBER };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(WHOLE);

const CTX: Ctx = { memberId: ME, now: NOW, lang: 'mn', t };
type Asked = { coachId: string; slotId: string; form: MoveForm; late: boolean };
const state = (read: MoveRead, asked: Partial<Asked> = {}, more: Partial<Ctx> = {}) =>
  moveState(read, { coachId: BAYAR, slotId: MONDAY, form: NOTHING_CHOSEN, late: false, ...asked }, { ...CTX, ...more });
const viewOf = (read: MoveRead, asked: Partial<Asked> = {}, more: Partial<Ctx> = {}): MoveView => {
  const s = state(read, asked, more);
  assert.equal(s.state, 'step');
  if (s.state !== 'step') throw new Error('no step');
  return s.view;
};
/** What a press would do, apart from the rows. */
const press = (view: MoveView) => ({ as: view.as, to: view.to, problem: view.problem, lost: view.lost });
const dayAt = (date: string, time: string): MoveForm => ({ pick: null, date, time });

// ---- What the member has chosen ----

test('an open time, or a day and an hour — never both: choosing the one lets go of the other', () => {
  assert.deepEqual(NOTHING_CHOSEN, { pick: null, date: '', time: '' });
  assert.deepEqual(pickTime(SAT), { pick: SAT, date: '', time: '' });
  // A day, then an hour: each keeps the other.
  const day = pickDay(NOTHING_CHOSEN, '2026-05-20');
  assert.deepEqual(day, { pick: null, date: '2026-05-20', time: '' });
  assert.deepEqual(pickHour(day, '14:00'), { pick: null, date: '2026-05-20', time: '14:00' });
  assert.deepEqual(pickDay(pickHour(NOTHING_CHOSEN, '14:00'), '2026-05-20'), { pick: null, date: '2026-05-20', time: '14:00' });
  // A day or an hour lets go of the open time; an open time lets go of both.
  assert.deepEqual(pickDay(pickTime(SAT), '2026-05-20'), { pick: null, date: '2026-05-20', time: '' });
  assert.deepEqual(pickHour(pickTime(SAT), '14:00'), { pick: null, date: '', time: '14:00' });
  assert.deepEqual(pickTime(SAT), pickTime(SAT));
  assert.deepEqual(pickDay(pickHour(pickTime(SAT), '14:00'), '2026-05-20'), { pick: null, date: '2026-05-20', time: '14:00' });
  // Nothing chosen is not changed by choosing.
  assert.deepEqual(NOTHING_CHOSEN, { pick: null, date: '', time: '' });
});

test('the hours a request can name: six in the morning to eleven at night', () => {
  assert.deepEqual(ASK_HOURS, ['06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23']);
});

// ---- What the step waits for ----

test('an address that is no key names no lesson, whatever has been read', () => {
  for (const id of ['', 'a/b', 'a.b', '#x', '$x', '[x]']) {
    assert.deepEqual(state(WHOLE, { coachId: id }), { state: 'none' }, `coach ${JSON.stringify(id)}`);
    assert.deepEqual(state(WHOLE, { slotId: id }), { state: 'none' }, `time ${JSON.stringify(id)}`);
    assert.deepEqual(state({}, { coachId: id }), { state: 'none' });
    assert.deepEqual(state({}, { slotId: id }), { state: 'none' });
  }
});

test('nothing is told until the member\'s own lessons have answered', () => {
  assert.deepEqual(state({}), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, lessons: undefined }), { state: 'reading' });
});

test('no such lesson is told as soon as the member\'s list says so, whatever else has answered', () => {
  // No lessons at all.
  assert.deepEqual(state({ lessons: null }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, lessons: null }), { state: 'none' });
  // None with this coach at this time.
  assert.deepEqual(state({ lessons: LESSONS }, { slotId: slotId(at(19, 10)) }), { state: 'none' });
  assert.deepEqual(state({ lessons: LESSONS }, { coachId: ALTAN }), { state: 'none' });
  // Yesterday's is over.
  assert.deepEqual(state(WHOLE, { slotId: slotId(at(14, 10)) }), { state: 'none' });
  // An entry under this lesson's key that names another coach or another time is not this lesson.
  const key = lessonKey(BAYAR, MONDAY);
  assert.deepEqual(state({ ...WHOLE, lessons: { [key]: { ...LESSONS[key], coachId: ALTAN } } }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, lessons: { [key]: { ...LESSONS[key], slotId: SAT } } }), { state: 'none' });
  for (const lessons of ['lessons', 7, [1], { [key]: 'a lesson' }]) assert.deepEqual(state({ ...WHOLE, lessons }), { state: 'none' }, JSON.stringify(lessons));
});

test('a lesson there is waits for the coach\'s times, the request kept for it and the coach\'s record', () => {
  assert.deepEqual(state({ lessons: LESSONS }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, slots: undefined }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, change: undefined }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, member: undefined }), { state: 'reading' });
  assert.equal(state(WHOLE).state, 'step');
});

// ---- A lesson that cannot be moved ----

test('a lesson whose time the coach withdrew: there is nothing to move', () => {
  assert.deepEqual(state(WHOLE, { slotId: slotId(at(25, 10)) }), {
    state: 'gone',
    // Its time is no longer the coach's: no price is known for it.
    head: { coach: 'Н. Баярсайхан', initials: 'НБ', when: '5-р сарын 25 · Даваа 10:00', facts: '60 мин', said: 'Н. Баярсайхан, 5-р сарын 25 · Даваа 10:00, 60 мин' },
  });
  // The coach has no time left at all.
  assert.equal(state({ ...WHOLE, slots: null }).state, 'gone');
});

test('a lesson with a request waiting on the coach: for when is said whole, and nothing more is asked', () => {
  assert.deepEqual(state({ ...WHOLE, change: REQUEST }), {
    state: 'pending',
    head: { coach: 'Н. Баярсайхан', initials: 'НБ', when: '5-р сарын 18 · Даваа 10:00', facts: '60 мин · 80,000₮', said: 'Н. Баярсайхан, 5-р сарын 18 · Даваа 10:00, 60 мин · 80,000₮' },
    line: 'Цаг солих хүсэлт илгээсэн: 5-р сарын 22 · Баасан 10:00',
  });
  inEnglish(() => {
    const s = state({ ...WHOLE, change: REQUEST }, {}, { lang: 'en' });
    assert.equal(s.state === 'pending' ? s.line : null, 'Asked to change the time: May 22 · Friday 10:00');
  });
});

// ---- The step ----

test('the step: the lesson, and the coach\'s open times it can go to, day by day', () => {
  const s = state(WHOLE);
  assert.equal(s.state, 'step');
  if (s.state !== 'step') return;
  assert.deepEqual(s.head, {
    coach: 'Н. Баярсайхан', initials: 'НБ', when: '5-р сарын 18 · Даваа 10:00', facts: '60 мин · 80,000₮',
    said: 'Н. Баярсайхан, 5-р сарын 18 · Даваа 10:00, 60 мин · 80,000₮',
  });
  const { days, lesson: moved, ...rest } = s.view;
  // The change is made with the lesson as the shared rule has it.
  assert.deepEqual(moved, {
    key: lessonKey(BAYAR, MONDAY), coachId: BAYAR, slotId: MONDAY, start: at(18, 10), minutes: 60, price: 80000, gone: false, want: null, mayCancel: true,
  } satisfies HubLesson);
  // Open, still to come, and across nobody's lesson but the one that is leaving its time.
  assert.deepEqual(days, [
    {
      day: '2026-05-15', title: 'Өнөөдөр · Баасан',
      times: [{ id: slotId(at(15, 18)), time: '18:00', facts: '60 мин · 80,000₮', on: false, said: 'Өнөөдөр · Баасан, 18:00, 60 мин · 80,000₮' }],
    },
    {
      day: '2026-05-16', title: 'Маргааш · Бямба',
      times: [
        { id: SAT, time: '10:00', facts: '60 мин · 80,000₮', on: false, said: 'Маргааш · Бямба, 10:00, 60 мин · 80,000₮' },
        { id: slotId(at(16, 12)), time: '12:00', facts: '30 мин · 50,000₮', on: false, said: 'Маргааш · Бямба, 12:00, 30 мин · 50,000₮' },
      ],
    },
    {
      day: '2026-05-18', title: '5-р сарын 18 · Даваа',
      times: [{ id: slotId(at(18, 10, 30)), time: '10:30', facts: '30 мин · 50,000₮', on: false, said: '5-р сарын 18 · Даваа, 10:30, 30 мин · 50,000₮' }],
    },
    {
      day: '2027-01-04', title: '2027 оны 1-р сарын 4 · Даваа',
      times: [{ id: slotId(NEXT_YEAR), time: '10:00', facts: '60 мин', on: false, said: '2027 оны 1-р сарын 4 · Даваа, 10:00, 60 мин' }],
    },
  ]);
  // Nothing chosen yet: a press has nothing to send.
  assert.deepEqual(rest, { lost: null, dateLabel: null, timeLabel: null, today: '2026-05-15', as: 'ask', to: null, problem: 'need' });
});

test('a coach with no open time: none to choose from, and a time can still be asked for', () => {
  const none = Object.fromEntries(Object.entries(SLOTS).filter(([, s]) => (s as Raw).status === 'booked'));
  const view = viewOf({ ...WHOLE, slots: none });
  assert.deepEqual(view.days, []);
  assert.deepEqual(press(viewOf({ ...WHOLE, slots: none }, { form: dayAt('2026-05-20', '14:00') })), { as: 'ask', to: { start: at(20, 14) }, problem: null, lost: null });
});

test('an open time chosen: it is marked, and the lesson moves there at once', () => {
  const view = viewOf(WHOLE, { form: pickTime(SAT) });
  assert.deepEqual(press(view), { as: 'move', to: { slotId: SAT }, problem: null, lost: null });
  assert.deepEqual(view.days.flatMap(d => d.times).filter(c => c.on).map(c => c.id), [SAT]);
  assert.deepEqual([view.dateLabel, view.timeLabel], [null, null]);
  // The open time is what counts, whatever day and hour stand beside it — the lesson's own among them.
  const beside = viewOf(WHOLE, { form: { pick: SAT, date: '2026-05-18', time: '10:00' } });
  assert.deepEqual(press(beside), { as: 'move', to: { slotId: SAT }, problem: null, lost: null });
});

test('at once only while the member may still cancel the lesson: twelve hours before it, to the minute', () => {
  // The lesson at two tonight. Twelve hours before it, exactly: still the member's own to move.
  const edge = viewOf(WHOLE, { slotId: TONIGHT, form: pickTime(SAT) }, { now: at(15, 14, 0) });
  assert.deepEqual([edge.lesson.mayCancel, edge.as, edge.to], [true, 'move', { slotId: SAT }]);
  // A minute later the coach is asked — for the same open time.
  const inside = viewOf(WHOLE, { slotId: TONIGHT, form: pickTime(SAT) }, { now: at(15, 14, 1) });
  assert.deepEqual([inside.lesson.mayCancel, inside.as, inside.to, inside.problem], [false, 'ask', { slotId: SAT }, null]);
  assert.deepEqual(inside.days.flatMap(d => d.times).filter(c => c.on).map(c => c.id), [SAT]);
});

test('once a press was told it is too late, the step offers a request, whatever its own clock says', () => {
  const view = viewOf(WHOLE, { form: pickTime(SAT), late: true });
  assert.deepEqual(press(view), { as: 'ask', to: { slotId: SAT }, problem: null, lost: null });
  assert.equal(view.lesson.mayCancel, true);
});

test('a day and an hour count only together, and are always a request', () => {
  // A day alone, an hour alone: said in their fields, and nothing to send yet.
  const day = viewOf(WHOLE, { form: dayAt('2026-05-20', '') });
  assert.deepEqual([day.dateLabel, day.timeLabel, press(day)], ['5-р сарын 20 · Лхагва', null, { as: 'ask', to: null, problem: 'need', lost: null }]);
  const hour = viewOf(WHOLE, { form: dayAt('', '14:00') });
  assert.deepEqual([hour.dateLabel, hour.timeLabel, press(hour)], [null, '14:00', { as: 'ask', to: null, problem: 'need', lost: null }]);
  // Both: the moment on the phone's own calendar and clock.
  const both = viewOf(WHOLE, { form: dayAt('2026-05-20', '14:00') });
  assert.deepEqual([both.dateLabel, both.timeLabel, press(both)], ['5-р сарын 20 · Лхагва', '14:00', { as: 'ask', to: { start: at(20, 14) }, problem: null, lost: null }]);
  // A moment that happens to be one of the coach's open times is a request all the same (V1).
  const open = viewOf(WHOLE, { form: dayAt('2026-05-16', '10:00') });
  assert.deepEqual(press(open), { as: 'ask', to: { start: at(16, 10) }, problem: null, lost: null });
  assert.deepEqual(open.days.flatMap(d => d.times).filter(c => c.on), []);
  // Today and tomorrow are said by their names, another year with its year.
  assert.equal(viewOf(WHOLE, { form: dayAt('2026-05-15', '18:00') }).dateLabel, 'Өнөөдөр · Баасан');
  assert.equal(viewOf(WHOLE, { form: dayAt('2026-05-16', '18:00') }).dateLabel, 'Маргааш · Бямба');
  const far = viewOf(WHOLE, { form: dayAt('2027-01-05', '10:00') });
  assert.deepEqual([far.dateLabel, press(far)], ['2027 оны 1-р сарын 5 · Мягмар', { as: 'ask', to: { start: new Date(2027, 0, 5, 10).getTime() }, problem: null, lost: null }]);
});

test('a moment that cannot be asked for: one not to come, and the lesson\'s own', () => {
  // This very minute is not to come; the next one is.
  assert.deepEqual(press(viewOf(WHOLE, { form: dayAt('2026-05-15', '13:30') })), { as: 'ask', to: { start: NOW }, problem: 'time', lost: null });
  assert.deepEqual(press(viewOf(WHOLE, { form: dayAt('2026-05-15', '13:31') })), { as: 'ask', to: { start: at(15, 13, 31) }, problem: null, lost: null });
  assert.equal(viewOf(WHOLE, { form: dayAt('2026-05-14', '18:00') }).problem, 'time');
  // The time the lesson has already.
  assert.equal(viewOf(WHOLE, { form: dayAt('2026-05-18', '10:00') }).problem, 'time');
  assert.equal(viewOf(WHOLE, { form: dayAt('2026-05-18', '10:10') }).problem, null);
});

test('a day or an hour that is none is not said, and is nothing to send', () => {
  for (const date of ['2026-02-30', '2026-13-01', '20260520', 'tomorrow']) {
    const view = viewOf(WHOLE, { form: dayAt(date, '14:00') });
    assert.deepEqual([view.dateLabel, view.timeLabel, press(view)], [null, '14:00', { as: 'ask', to: null, problem: 'need', lost: null }], date);
  }
  for (const time of ['25:00', '14:60', '1400', 'noon']) {
    const view = viewOf(WHOLE, { form: dayAt('2026-05-20', time) });
    assert.deepEqual([view.dateLabel, view.timeLabel, press(view)], ['5-р сарын 20 · Лхагва', null, { as: 'ask', to: null, problem: 'need', lost: null }], time);
  }
});

test('an open time lost while it is looked at: somebody took it, or it is no longer to come', () => {
  // Somebody has it now.
  const taken = viewOf({ ...WHOLE, slots: { ...SLOTS, [SAT]: { ...SLOTS[SAT], status: 'booked' } } }, { form: pickTime(SAT) });
  assert.deepEqual(press(taken), { as: 'ask', to: null, problem: 'need', lost: 'taken' });
  assert.deepEqual(taken.days.flatMap(d => d.times).filter(c => c.on), []);
  assert.ok(!taken.days.flatMap(d => d.times).some(c => c.id === SAT));
  // A lesson was booked across it.
  assert.equal(viewOf(WHOLE, { form: pickTime(slotId(at(20, 9, 30))) }).lost, 'taken');
  // The coach withdrew it.
  const { [SAT]: _, ...withdrawn } = SLOTS;
  assert.deepEqual(press(viewOf({ ...WHOLE, slots: withdrawn }, { form: pickTime(SAT) })), { as: 'ask', to: null, problem: 'need', lost: 'gone' });
  // It has begun.
  assert.equal(viewOf(WHOLE, { form: pickTime(SAT) }, { now: at(16, 10) }).lost, 'gone');
  // A key that never was a time of the coach's.
  assert.equal(viewOf(WHOLE, { form: pickTime('s_never') }).lost, 'gone');
  // Nothing chosen, nothing lost.
  assert.equal(viewOf(WHOLE).lost, null);
});

test('the lesson\'s own time is never one to move it to', () => {
  const view = viewOf(WHOLE, { form: pickTime(MONDAY) });
  assert.ok(!view.days.flatMap(d => d.times).some(c => c.id === MONDAY));
  assert.deepEqual([view.to, view.problem, view.lost], [null, 'need', 'taken']);
});

test('the step in English', () => {
  inEnglish(() => {
    const s = state(WHOLE, { form: dayAt('2026-05-20', '14:00') }, { lang: 'en' });
    assert.equal(s.state, 'step');
    if (s.state !== 'step') return;
    assert.deepEqual([s.head.when, s.head.facts, s.head.said], ['May 18 · Monday 10:00', '60 min · 80,000₮', 'Н. Баярсайхан, May 18 · Monday 10:00, 60 min · 80,000₮']);
    assert.deepEqual(s.view.days.map(d => [d.title, d.times.map(c => `${c.time} ${c.facts}`)]), [
      ['Today · Friday', ['18:00 60 min · 80,000₮']],
      ['Tomorrow · Saturday', ['10:00 60 min · 80,000₮', '12:00 30 min · 50,000₮']],
      ['May 18 · Monday', ['10:30 30 min · 50,000₮']],
      ['Jan 4, 2027 · Monday', ['10:00 60 min']],
    ]);
    assert.deepEqual([s.view.dateLabel, s.view.timeLabel], ['May 20 · Wednesday', '14:00']);
  });
});

test('a coach nobody can name is «—»', () => {
  for (const member of [null, { id: BAYAR }]) {
    const s = state({ ...WHOLE, member });
    assert.deepEqual(s.state === 'step' ? [s.head.coach, s.head.initials, s.head.said] : null, ['—', '?', '—, 5-р сарын 18 · Даваа 10:00, 60 мин · 80,000₮']);
  }
});

// ---- The press, in words ----

const MOVED: HubLesson = { key: lessonKey(BAYAR, MONDAY), coachId: BAYAR, slotId: MONDAY, start: at(18, 10), minutes: 60, price: 80000, gone: false, want: null, mayCancel: true };

test('what stands in the way of a press, as V1 says it', () => {
  assert.equal(problemText('need', t), 'Сул цаг сонгох эсвэл өөр өдөр, цаг оруулна уу');
  assert.equal(problemText('time', t), 'Өдөр, цагаа зөв оруулна уу');
  inEnglish(() => {
    assert.equal(problemText('need', t), 'Pick an open time, or enter another day and time');
    assert.equal(problemText('time', t), 'Enter a valid day and times');
  });
});

test('the notice a coach is sent: who, and from when to when, both said whole', () => {
  const me = { id: ME, username: 'amaraa', firstName: 'Амар', lastName: 'Бат' };
  assert.deepEqual(moveNotice(me, MOVED, 'moved', at(16, 10), NOW, { lang: 'mn', t }), {
    title: 'Хичээлийн цаг солигдлоо', body: 'Амар Бат: 5-р сарын 18 · Даваа 10:00 → 5-р сарын 16 · Бямба 10:00',
  });
  assert.deepEqual(moveNotice(me, MOVED, 'asked', at(20, 14), NOW, { lang: 'mn', t }), {
    title: 'Цаг солих хүсэлт', body: 'Амар Бат: 5-р сарын 18 · Даваа 10:00 → 5-р сарын 20 · Лхагва 14:00',
  });
  // Another year says its year; a member with no name at all is «—».
  assert.equal(moveNotice({ id: ME }, MOVED, 'asked', NEXT_YEAR, NOW, { lang: 'mn', t }).body, '—: 5-р сарын 18 · Даваа 10:00 → 2027 оны 1-р сарын 4 · Даваа 10:00');
  inEnglish(() => {
    assert.deepEqual(moveNotice(me, MOVED, 'moved', at(16, 10), NOW, { lang: 'en', t }), {
      title: 'Lesson time changed', body: 'Амар Бат: May 18 · Monday 10:00 → May 16 · Saturday 10:00',
    });
    assert.equal(moveNotice(me, MOVED, 'asked', at(20, 14), NOW, { lang: 'en', t }).title, 'Request to change a lesson\'s time');
  });
});

test('why it was not done, as the line over the button says it', () => {
  const said = (why: MoveWhy) => moveTrouble(why, t);
  assert.equal(said('offline'), 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.');
  assert.equal(said('busy'), 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.');
  assert.equal(said('time'), 'Өдөр, цагаа зөв оруулна уу');
  assert.equal(said('late'), 'Өөрөө солих хугацаа өнгөрсөн. Дасгалжуулагчид хүсэлт илгээж болно.');
  assert.equal(said('taken'), 'Энэ цагийг дөнгөж сая өөр хүн авчихлаа');
  assert.equal(said('gone'), 'Энэ цаг боломжгүй болсон.');
  // A refusal is not told as somebody having taken the time.
  assert.equal(said('refused'), 'Сольж чадсангүй. Дахин оролдоно уу');
  assert.equal(said('not'), 'Сольж чадсангүй. Дахин оролдоно уу');
  inEnglish(() => {
    assert.deepEqual((['offline', 'busy', 'time', 'late', 'taken', 'gone', 'refused', 'not'] as MoveWhy[]).map(why => moveTrouble(why, t)), [
      'No internet connection. Check it and try again.', 'The last change is not finished yet. Wait a moment and try again.',
      'Enter a valid day and times', 'Too late to change it yourself. You can send the coach a request.',
      'Someone just took this time', 'This time is no longer available.', 'Could not change it. Please try again', 'Could not change it. Please try again',
    ]);
  });
});

// ---- What was done, read back ----

test('a lesson moved is read back: from when, to when, and what the new time is', () => {
  assert.deepEqual(movedView({ did: 'moved', start: at(16, 12), minutes: 30, price: 50000 }, MOVED, NOW, { lang: 'mn', t }), {
    title: 'Цаг солигдлоо', from: '5-р сарын 18 · Даваа 10:00', to: '5-р сарын 16 · Бямба 12:00', facts: '30 мин · 50,000₮', note: '',
    said: 'Цаг солигдлоо, 5-р сарын 18 · Даваа 10:00 → 5-р сарын 16 · Бямба 12:00, 30 мин · 50,000₮',
  });
  // A time with no price set: its length alone.
  assert.equal(movedView({ did: 'moved', start: NEXT_YEAR, minutes: 60, price: 0 }, MOVED, NOW, { lang: 'mn', t }).facts, '60 мин');
  inEnglish(() => {
    assert.deepEqual(movedView({ did: 'moved', start: at(16, 12), minutes: 30, price: 50000 }, MOVED, NOW, { lang: 'en', t }), {
      title: 'Time changed', from: 'May 18 · Monday 10:00', to: 'May 16 · Saturday 12:00', facts: '30 min · 50,000₮', note: '',
      said: 'Time changed, May 18 · Monday 10:00 → May 16 · Saturday 12:00, 30 min · 50,000₮',
    });
  });
});

test('a request is read back: the lesson stays where it is until the coach agrees', () => {
  assert.deepEqual(movedView({ did: 'asked', start: at(20, 14) }, MOVED, NOW, { lang: 'mn', t }), {
    title: 'Хүсэлт илгээгдлээ', from: '5-р сарын 18 · Даваа 10:00', to: '5-р сарын 20 · Лхагва 14:00', facts: '',
    note: 'Хүсэлт дасгалжуулагчид очно. Зөвшөөрсний дараа цаг солигдоно.',
    said: 'Хүсэлт илгээгдлээ, 5-р сарын 18 · Даваа 10:00 → 5-р сарын 20 · Лхагва 14:00, Хүсэлт дасгалжуулагчид очно. Зөвшөөрсний дараа цаг солигдоно.',
  });
  inEnglish(() => {
    const en = movedView({ did: 'asked', start: at(20, 14) }, MOVED, NOW, { lang: 'en', t });
    assert.deepEqual([en.title, en.note], ['Request sent', 'The coach gets your request. The time changes once they agree.']);
  });
});

test('what was read is not changed', () => {
  // WHOLE is frozen through and through: a change would have thrown.
  assert.doesNotThrow(() => viewOf(WHOLE, { form: pickTime(SAT) }));
  assert.doesNotThrow(() => state({ ...WHOLE, change: deepFreeze({ ...REQUEST }) }));
  assert.doesNotThrow(() => movedView({ did: 'asked', start: at(20, 14) }, deepFreeze({ ...MOVED }) as HubLesson, NOW, { lang: 'mn', t }));
});
