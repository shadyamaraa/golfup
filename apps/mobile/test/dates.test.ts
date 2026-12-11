import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefDay, briefMoment, briefMonth, clockOrDay, dayAndHour, dayRange, daysAway, dayHeading, dayLine, nthDay, pastDayLine, plainDay, shortDay, wholeDay } from '../src/i18n/dates.ts';

const words = { today: 'Өнөөдөр', tomorrow: 'Маргааш' };
const now = new Date('2026-05-15T08:00:00');   // a Friday

test('days away are whole calendar days on this phone', () => {
  assert.equal(daysAway('2026-05-15', now), 0);
  assert.equal(daysAway('2026-05-16', now), 1);
  assert.equal(daysAway('2026-05-14', now), -1);
  assert.equal(daysAway('2026-06-15', now), 31);
  // A minute before midnight tomorrow is still tomorrow, not «in 0 days».
  assert.equal(daysAway('2026-05-15', new Date('2026-05-15T23:59:00')), 0);
  assert.equal(daysAway('2026-05-16', new Date('2026-05-15T23:59:00')), 1);
  assert.equal(daysAway('soon', now), null);
  assert.equal(daysAway(undefined, now), null);
});

test('a day\'s heading in the games list: today, tomorrow, then month, day and weekday', () => {
  assert.equal(dayHeading('2026-05-15', now, words), 'Өнөөдөр · Баасан');
  assert.equal(dayHeading('2026-05-16', now, words), 'Маргааш · Бямба');
  assert.equal(dayHeading('2026-05-19', now, words), '5-р сарын 19 · Мягмар');
  // Only today and tomorrow get a word: yesterday is a date like any other.
  assert.equal(dayHeading('2026-05-14', now, words), '5-р сарын 14 · Пүрэв');
  // The month takes its ending in every month, the two-figure ones too.
  assert.equal(dayHeading('2026-12-07', now, words), '12-р сарын 7 · Даваа');
});

test('the heading in English', () => {
  const en = { today: 'Today', tomorrow: 'Tomorrow' };
  assert.equal(dayHeading('2026-05-15', now, en, 'en'), 'Today · Friday');
  assert.equal(dayHeading('2026-05-19', now, en, 'en'), 'May 19 · Tuesday');
  assert.equal(dayLine('2026-05-19', now, en, 'en'), 'Tuesday 5/19');
  assert.deepEqual(shortDay('2026-05-13', 'en'), { day: '5/13', weekday: 'Wednesday' });
});

test('the line over a game page\'s tee time', () => {
  assert.equal(dayLine('2026-05-15', now, words), 'Өнөөдөр · Баасан 5/15');
  assert.equal(dayLine('2026-05-16', now, words), 'Маргааш · Бямба 5/16');
  assert.equal(dayLine('2026-05-19', now, words), 'Мягмар 5/19');
});

test('a day\'s heading in a list that runs back in time: today, yesterday, then weekday and date', () => {
  const past = { today: 'Өнөөдөр', yesterday: 'Өчигдөр' };
  assert.equal(pastDayLine('2026-05-15', now, past), 'Өнөөдөр · Баасан 5/15');
  assert.equal(pastDayLine('2026-05-14', now, past), 'Өчигдөр · Пүрэв 5/14');
  assert.equal(pastDayLine('2026-05-13', now, past), 'Лхагва 5/13');
  // Tomorrow has no word here: nothing in such a list is still to come.
  assert.equal(pastDayLine('2026-05-16', now, past), 'Бямба 5/16');
  // Yesterday across a month's end, and a minute after midnight.
  assert.equal(pastDayLine('2026-04-30', new Date('2026-05-01T00:01:00'), past), 'Өчигдөр · Пүрэв 4/30');
  assert.equal(pastDayLine('2026-05-14', now, { today: 'Today', yesterday: 'Yesterday' }, 'en'), 'Yesterday · Thursday 5/14');
  assert.equal(pastDayLine('soon', now, past), 'soon');
  assert.equal(pastDayLine(undefined, now, past), '');
});

test('a played game\'s date in the history shelf', () => {
  assert.deepEqual(shortDay('2026-05-13'), { day: '5/13', weekday: 'Лхагва' });
  assert.deepEqual(shortDay('2026-12-07'), { day: '12/7', weekday: 'Даваа' });
});

test('a day in the fewest letters, for a line that says more after it', () => {
  assert.equal(briefDay('2026-05-17'), 'Ня 5/17');
  assert.equal(briefDay('2026-05-20'), 'Лх 5/20');
  assert.equal(briefDay('2026-05-17', 'en'), 'Sun 5/17');
});

test('a date that cannot be read is shown as it is, never as «Invalid Date»', () => {
  assert.equal(dayHeading('soon', now, words), 'soon');
  assert.equal(dayHeading(undefined, now, words), '');
  assert.equal(dayLine('soon', now, words), 'soon');
  assert.deepEqual(shortDay(undefined), { day: '', weekday: '' });
  assert.equal(briefDay('soon'), 'soon');
  assert.equal(briefDay(undefined), '');
});

test('a tournament\'s days: the month said once when both fall in it', () => {
  assert.equal(dayRange('2026-05-08', '2026-05-09'), '5-р сарын 8–9');
  assert.equal(dayRange('2026-05-30', '2026-06-01'), '5-р сарын 30 – 6-р сарын 1');
  assert.equal(dayRange('2026-12-31', '2027-01-01'), '12-р сарын 31 – 1-р сарын 1');
  // The same month a year on is not «the same month».
  assert.equal(dayRange('2026-05-08', '2027-05-09'), '5-р сарын 8 – 5-р сарын 9');
  // One day: no last day named, the first day again, or a last day that is no day.
  assert.equal(dayRange('2026-07-03', undefined), '7-р сарын 3');
  assert.equal(dayRange('2026-07-03', ''), '7-р сарын 3');
  assert.equal(dayRange('2026-07-03', '2026-07-03'), '7-р сарын 3');
  assert.equal(dayRange('2026-07-03', 'later'), '7-р сарын 3');
  // A last day before the first is somebody's slip, not a range.
  assert.equal(dayRange('2026-07-03', '2026-07-01'), '7-р сарын 3');
  // No first day, no days.
  assert.equal(dayRange('', '2026-07-03'), '');
  assert.equal(dayRange(undefined, undefined), '');
  assert.equal(dayRange('soon', '2026-07-03'), '');
});

test('a tournament\'s days in English', () => {
  assert.equal(dayRange('2026-05-08', '2026-05-09', 'en'), 'May 8–9');
  assert.equal(dayRange('2026-05-30', '2026-06-01', 'en'), 'May 30 – Jun 1');
  assert.equal(dayRange('2026-07-03', undefined, 'en'), 'Jul 3');
});

test('a day counted from the first: «дэх» after нэг, дөрөв and ес, «дахь» after the rest', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => nthDay(n)), [
    '1 дэх өдөр', '2 дахь өдөр', '3 дахь өдөр', '4 дэх өдөр', '5 дахь өдөр',
    '6 дахь өдөр', '7 дахь өдөр', '8 дахь өдөр', '9 дэх өдөр', '10 дахь өдөр',
  ]);
  // The last word said decides: арван нэг, арван дөрөв, хорь, гучин ес, дөч, ер, зуу, зуун дөч.
  assert.deepEqual([11, 14, 20, 39, 40, 90, 100, 140].map(n => nthDay(n)), [
    '11 дэх өдөр', '14 дэх өдөр', '20 дахь өдөр', '39 дэх өдөр', '40 дэх өдөр', '90 дэх өдөр', '100 дахь өдөр', '140 дэх өдөр',
  ]);
  assert.equal(nthDay(2, 'en'), 'Day 2');
});

test('when something last changed: the time when it was today, the day when it was not, the year with it when that is another', () => {
  const at = (s: string) => new Date(s).getTime();
  assert.equal(clockOrDay(at('2026-05-15T07:05:00'), now), '07:05');
  assert.equal(clockOrDay(at('2026-05-15T00:00:00'), now), '00:00');
  assert.equal(clockOrDay(at('2026-05-15T23:59:00'), now), '23:59');
  assert.equal(clockOrDay(at('2026-05-14T23:59:00'), now), '5-р сарын 14');
  // The same day of another month is not today.
  assert.equal(clockOrDay(at('2026-04-15T07:05:00'), now), '4-р сарын 15');
  assert.equal(clockOrDay(at('2026-12-07T07:05:00'), now), '12-р сарын 7');
  // Nor is the same day of another year.
  assert.equal(clockOrDay(at('2025-05-15T07:05:00'), now), '2025 оны 5-р сарын 15');
  assert.equal(clockOrDay(at('2025-12-31T23:59:00'), now), '2025 оны 12-р сарын 31');
});

test('when something last changed, in English', () => {
  const at = (s: string) => new Date(s).getTime();
  assert.equal(clockOrDay(at('2026-05-15T07:05:00'), now, 'en'), '07:05');
  assert.equal(clockOrDay(at('2026-05-14T23:59:00'), now, 'en'), 'May 14');
  assert.equal(clockOrDay(at('2025-12-31T23:59:00'), now, 'en'), 'Dec 31, 2025');
});

test('what is no moment is not written at all', () => {
  for (const no of [undefined, null, '', '2026-05-15', 0, -1, NaN, Infinity, 9e15, {}, []]) assert.equal(clockOrDay(no, now), '', String(no));
});

test('the day of a moment: the day itself, today too, and the year with it when that is another', () => {
  const at = (s: string) => new Date(s).getTime();
  // Today is a day like any other here: the word for it is the caller's to say.
  assert.equal(plainDay(at('2026-05-15T07:05:00'), now), '5-р сарын 15');
  assert.equal(plainDay(at('2026-05-14T23:59:00'), now), '5-р сарын 14');
  assert.equal(plainDay(at('2026-01-01T00:00:00'), now), '1-р сарын 1');
  assert.equal(plainDay(at('2026-12-31T23:59:00'), now), '12-р сарын 31');
  // The same day of another year carries the year, before or after this one.
  assert.equal(plainDay(at('2025-05-15T07:05:00'), now), '2025 оны 5-р сарын 15');
  assert.equal(plainDay(at('2025-12-31T23:59:00'), now), '2025 оны 12-р сарын 31');
  assert.equal(plainDay(at('2027-01-01T00:00:00'), now), '2027 оны 1-р сарын 1');
  assert.equal(plainDay(at('2026-05-14T23:59:00'), now, 'en'), 'May 14');
  assert.equal(plainDay(at('2025-12-31T23:59:00'), now, 'en'), 'Dec 31, 2025');
  // Where it is not today, the last change is said by the same words.
  for (const day of ['2026-05-14T23:59:00', '2026-04-15T07:05:00', '2025-05-15T07:05:00']) {
    for (const lang of ['mn', 'en'] as const) assert.equal(clockOrDay(at(day), now, lang), plainDay(at(day), now, lang), `${day} ${lang}`);
  }
  for (const no of [undefined, null, '', '2026-05-15', 0, -1, NaN, Infinity, 9e15, {}, []]) assert.equal(plainDay(no, now), '', String(no));
});

test('a moment said whole: the day, its weekday and the hour — the year with it when that is another', () => {
  const at = (s: string) => new Date(s).getTime();
  assert.equal(dayAndHour(at('2026-05-18T10:00:00'), now), '5-р сарын 18 · Даваа 10:00');
  // Today and tomorrow are days like any other: the words are read on another day than they were written.
  assert.equal(dayAndHour(at('2026-05-15T18:05:00'), now), '5-р сарын 15 · Баасан 18:05');
  assert.equal(dayAndHour(at('2026-05-16T07:00:00'), now), '5-р сарын 16 · Бямба 07:00');
  assert.equal(dayAndHour(at('2026-05-17T00:00:00'), now), '5-р сарын 17 · Ням 00:00');
  assert.equal(dayAndHour(at('2027-01-04T09:30:00'), now), '2027 оны 1-р сарын 4 · Даваа 09:30');
  assert.equal(dayAndHour(at('2025-12-31T23:59:00'), now), '2025 оны 12-р сарын 31 · Лхагва 23:59');
  assert.equal(dayAndHour(at('2026-05-18T10:00:00'), now, 'en'), 'May 18 · Monday 10:00');
  assert.equal(dayAndHour(at('2027-01-04T09:30:00'), now, 'en'), 'Jan 4, 2027 · Monday 09:30');
  for (const no of [undefined, null, '', '2026-05-18', 0, -1, NaN, Infinity, 9e15, {}, []]) assert.equal(dayAndHour(no, now), '', String(no));
});

test('the day of a moment said whole, with its weekday: a moment said whole is that day and its hour', () => {
  const at = (s: string) => new Date(s).getTime();
  assert.equal(wholeDay(at('2026-05-18T10:00:00'), now), '5-р сарын 18 · Даваа');
  // Today and tomorrow are days like any other here: a list that names them does so itself.
  assert.equal(wholeDay(at('2026-05-15T18:05:00'), now), '5-р сарын 15 · Баасан');
  assert.equal(wholeDay(at('2026-05-16T00:00:00'), now), '5-р сарын 16 · Бямба');
  assert.equal(wholeDay(at('2026-05-16T23:59:59'), now), '5-р сарын 16 · Бямба');
  assert.equal(wholeDay(at('2027-01-04T09:30:00'), now), '2027 оны 1-р сарын 4 · Даваа');
  assert.equal(wholeDay(at('2025-12-31T23:59:00'), now), '2025 оны 12-р сарын 31 · Лхагва');
  assert.equal(wholeDay(at('2026-05-18T10:00:00'), now, 'en'), 'May 18 · Monday');
  assert.equal(wholeDay(at('2027-01-04T09:30:00'), now, 'en'), 'Jan 4, 2027 · Monday');
  // The hour is put after the day, and nothing else is.
  for (const day of ['2026-05-18T10:00:00', '2026-05-15T00:00:00', '2027-01-04T09:30:00', '2025-12-31T23:59:00']) {
    for (const lang of ['mn', 'en'] as const) {
      const d = new Date(day);
      const hour = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      assert.equal(dayAndHour(at(day), now, lang), `${wholeDay(at(day), now, lang)} ${hour}`, `${day} ${lang}`);
    }
  }
  for (const no of [undefined, null, '', '2026-05-18', 0, -1, NaN, Infinity, 9e15, {}, []]) assert.equal(wholeDay(no, now), '', String(no));
});

test('the day of a moment in the fewest letters, with its year when it is more than half a year off', () => {
  const at = (s: string) => new Date(s).getTime();
  const from = now.getTime();
  assert.equal(briefMoment(at('2026-05-16T10:00:00'), from), 'Бя 5/16');
  assert.equal(briefMoment(at('2026-05-17T23:59:00'), from), 'Ня 5/17');
  assert.equal(briefMoment(at('2026-05-18T00:00:00'), from), 'Да 5/18');
  assert.equal(briefMoment(at('2026-05-15T08:00:00'), from), 'Ба 5/15');
  assert.equal(briefMoment(at('2026-05-16T10:00:00'), from, 'en'), 'Sat 5/16');
  // Half a year is 183 days: to the day it is said alone, past it with its year — ahead or behind, and whatever the calendar year.
  const day = 24 * 60 * 60 * 1000;
  assert.equal(briefMoment(from + 183 * day, from), briefMoment(from + 183 * day, from + 183 * day));
  assert.ok(!briefMoment(from + 183 * day, from).includes(' · '));
  assert.equal(briefMoment(from + 183 * day + 1, from), `2026 · ${briefMoment(from + 183 * day + 1, from + 183 * day)}`);
  assert.equal(briefMoment(at('2027-01-04T09:30:00'), from), '2027 · Да 1/4');
  assert.equal(briefMoment(at('2025-11-01T09:30:00'), from), '2025 · Бя 11/1');
  assert.equal(briefMoment(at('2027-01-04T09:30:00'), from, 'en'), '2027 · Mon 1/4');
  // A day of next January seen from December is near, and needs no year.
  assert.equal(briefMoment(at('2027-01-04T09:30:00'), at('2026-12-20T09:30:00')), 'Да 1/4');
  for (const no of [undefined, null, '', '2026-05-18', 0, -1, NaN, Infinity, 9e15, {}, []]) assert.equal(briefMoment(no, from), '', String(no));
});

test('a month in a few letters, for under a chart: the number first, and nothing for what is no month', () => {
  assert.deepEqual([1, 7, 12].map(m => briefMonth(m)), ['1 сар', '7 сар', '12 сар']);
  assert.deepEqual([1, 5, 7, 12].map(m => briefMonth(m, 'en')), ['Jan', 'May', 'Jul', 'Dec']);
  for (const no of [0, 13, -1, 7.5, NaN, Infinity, '7', null, undefined, {}, []]) {
    assert.equal(briefMonth(no), '', String(no));
    assert.equal(briefMonth(no, 'en'), '', String(no));
  }
});

test('a moment is said by the phone\'s own clock', () => {
  // Where this test's clock can be moved, it is moved to Ulaanbaatar, eight hours ahead of the world's.
  const was = process.env.TZ;
  process.env.TZ = 'Asia/Ulaanbaatar';
  try {
    const ms = Date.UTC(2026, 4, 17, 18, 5);           // Monday the 18th, 02:05 there — and still Sunday evening by the world's clock
    if (new Date(ms).getHours() !== 2) return;         // a clock that cannot be moved
    const from = new Date(Date.UTC(2026, 4, 15, 0, 0));
    assert.equal(dayAndHour(ms, from), '5-р сарын 18 · Даваа 02:05');
    assert.equal(dayAndHour(ms, from, 'en'), 'May 18 · Monday 02:05');
    assert.equal(briefMoment(ms, from.getTime()), 'Да 5/18');
    // The last evening of a year there is the year's own, though the world's clock is still hours short of the next morning.
    const eve = Date.UTC(2026, 11, 31, 15, 30);        // 31 December, 23:30
    assert.equal(briefMoment(eve, Date.UTC(2026, 0, 1, 0, 0)), '2026 · Пү 12/31');
    assert.equal(briefMoment(eve + 3600000, Date.UTC(2026, 0, 1, 0, 0)), '2027 · Ба 1/1');
    // A visitor's phone may keep a clock half an hour off the world's: the minutes are its own too.
    process.env.TZ = 'Asia/Kolkata';
    if (new Date(ms).getMinutes() !== 35) return;
    assert.equal(dayAndHour(ms, from), '5-р сарын 17 · Ням 23:35');
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});
