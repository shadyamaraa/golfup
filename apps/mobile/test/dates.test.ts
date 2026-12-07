import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefDay, daysAway, dayHeading, dayLine, shortDay } from '../src/i18n/dates.ts';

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
