import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayHeading, dayOf, dayRange, nextDay } from '../src/model/days.ts';

const MN = { today: 'Өнөөдөр', tomorrow: 'Маргааш' };
const EN = { today: 'Today', tomorrow: 'Tomorrow' };

test('a day is one the calendar has, written «2026-05-19»', () => {
  assert.deepEqual(dayOf('2026-05-19'), { y: 2026, m: 5, d: 19 });
  assert.deepEqual(dayOf('2028-02-29'), { y: 2028, m: 2, d: 29 });
  for (const no of ['2026-02-29', '2026-06-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-5-19', '26-05-19', '0099-01-01',
    '2026-05-19 ', ' 2026-05-19', '2026-05-19T00:00', '19/05/2026', '', 20260519, null, undefined, {}, ['2026-05-19']]) {
    assert.equal(dayOf(no), null, JSON.stringify(no));
  }
});

test('the day after one, over a month’s end, a leap day and a year’s end', () => {
  assert.equal(nextDay('2026-05-19'), '2026-05-20');
  assert.equal(nextDay('2026-05-31'), '2026-06-01');
  assert.equal(nextDay('2028-02-28'), '2028-02-29');
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
  assert.equal(nextDay('tomorrow'), '');
});

test('a day’s heading: today and tomorrow by their names, any other day by its date and weekday', () => {
  // The 19th of May 2026 is a Tuesday.
  assert.equal(dayHeading('2026-05-19', '2026-05-19', MN, 'mn'), 'Өнөөдөр · Мягмар');
  assert.equal(dayHeading('2026-05-20', '2026-05-19', MN, 'mn'), 'Маргааш · Лхагва');
  assert.equal(dayHeading('2026-05-21', '2026-05-19', MN, 'mn'), '5-р сарын 21 · Пүрэв');
  assert.equal(dayHeading('2026-05-18', '2026-05-19', MN, 'mn'), '5-р сарын 18 · Даваа');
  assert.equal(dayHeading('2026-05-17', '2026-05-19', MN, 'mn'), '5-р сарын 17 · Ням');
  assert.equal(dayHeading('2026-05-19', '2026-05-19', EN, 'en'), 'Today · Tuesday');
  assert.equal(dayHeading('2026-05-20', '2026-05-19', EN, 'en'), 'Tomorrow · Wednesday');
  assert.equal(dayHeading('2026-05-23', '2026-05-19', EN, 'en'), 'May 23 · Saturday');
  assert.equal(dayHeading('2026-05-24', '2026-05-19', EN, 'en'), 'May 24 · Sunday');
  // Every weekday, by its own name, Monday first.
  assert.deepEqual(['2026-05-18', '2026-05-19', '2026-05-20', '2026-05-21', '2026-05-22', '2026-05-23', '2026-05-24']
    .map(d => dayHeading(d, '2026-01-01', MN, 'mn').split(' · ')[1]), ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням']);
});

test('a heading says the year of a day that is of another year than today’s', () => {
  assert.equal(dayHeading('2027-01-04', '2026-12-28', MN, 'mn'), '2027 оны 1-р сарын 4 · Даваа');
  assert.equal(dayHeading('2027-01-04', '2026-12-28', EN, 'en'), 'Jan 4, 2027 · Monday');
  assert.equal(dayHeading('2026-12-25', '2027-01-01', MN, 'mn'), '2026 оны 12-р сарын 25 · Баасан');
  // Tomorrow is tomorrow over the year's end too.
  assert.equal(dayHeading('2027-01-01', '2026-12-31', MN, 'mn'), 'Маргааш · Баасан');
  // What is no day is handed back as written; a today that is no day names no day today or tomorrow, and no year.
  assert.equal(dayHeading('15/05/2026', '2026-05-19', MN, 'mn'), '15/05/2026');
  assert.equal(dayHeading('2026-05-19', '', MN, 'mn'), '5-р сарын 19 · Мягмар');
});

test('a tournament’s days: the month said once when both fall in it', () => {
  assert.equal(dayRange('2026-05-08', '', 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', undefined, 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', '2026-05-09', 2026, 'mn'), '5-р сарын 8–9');
  assert.equal(dayRange('2026-05-30', '2026-06-01', 2026, 'mn'), '5-р сарын 30 – 6-р сарын 1');
  assert.equal(dayRange('2026-05-08', '2026-05-09', 2026, 'en'), 'May 8–9');
  assert.equal(dayRange('2026-05-30', '2026-06-01', 2026, 'en'), 'May 30 – Jun 1');
  assert.equal(dayRange('2026-12-08', '2026-12-08', 2026, 'en'), 'Dec 8');
  // A last day that is no day, the first day again or a day before it is left out.
  assert.equal(dayRange('2026-05-08', '2026-05-08', 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', '2026-05-07', 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', '2026-04-30', 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', '2026-05-32', 2026, 'mn'), '5-р сарын 8');
  assert.equal(dayRange('2026-05-08', 9, 2026, 'mn'), '5-р сарын 8');
  // No first day: nothing to say.
  for (const no of ['', '2026-5-8', '2026-02-30', null, undefined, 20260508, { y: 2026 }]) assert.equal(dayRange(no, '2026-05-09', 2026, 'mn'), '', JSON.stringify(no));
});

test('a tournament of another year says its year, and one that runs over a year’s end says both', () => {
  assert.equal(dayRange('2025-09-12', '', 2026, 'mn'), '2025 оны 9-р сарын 12');
  assert.equal(dayRange('2025-09-12', '2025-09-13', 2026, 'mn'), '2025 оны 9-р сарын 12–13');
  assert.equal(dayRange('2025-09-30', '2025-10-01', 2026, 'mn'), '2025 оны 9-р сарын 30 – 10-р сарын 1');
  assert.equal(dayRange('2025-09-12', '', 2026, 'en'), 'Sep 12, 2025');
  assert.equal(dayRange('2025-09-12', '2025-09-13', 2026, 'en'), 'Sep 12–13, 2025');
  assert.equal(dayRange('2025-09-30', '2025-10-01', 2026, 'en'), 'Sep 30 – Oct 1, 2025');
  assert.equal(dayRange('2027-01-09', '2027-01-10', 2026, 'mn'), '2027 оны 1-р сарын 9–10');
  assert.equal(dayRange('2026-12-31', '2027-01-02', 2026, 'mn'), '2026 оны 12-р сарын 31 – 2027 оны 1-р сарын 2');
  assert.equal(dayRange('2026-12-31', '2027-01-02', 2027, 'en'), 'Dec 31, 2026 – Jan 2, 2027');
  // The same month of two years is two months.
  assert.equal(dayRange('2025-05-08', '2026-05-09', 2026, 'mn'), '2025 оны 5-р сарын 8 – 2026 оны 5-р сарын 9');
});
