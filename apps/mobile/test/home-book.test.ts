import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_DAYS, bookDays, bookParams, courseParams, emptyWhy, freeTimes, moreGames, myGameRows, readBookParams, readCourseParams, roleIn } from '../src/home/home-book.ts';

const words = { today: 'Өнөөдөр', tomorrow: 'Маргааш' };
const at = (s: string) => new Date(s).getTime();

test('the row offers a week from today, by the phone\'s calendar', () => {
  const days = bookDays(at('2026-12-20T23:30:00'), words, 'mn');
  assert.equal(days.length, BOOK_DAYS);
  assert.deepEqual(days.slice(0, 3), [
    { date: '2026-12-20', label: 'Өнөөдөр' },
    { date: '2026-12-21', label: 'Маргааш' },
    { date: '2026-12-22', label: 'Мя 12/22' },
  ]);
  assert.equal(days[6].date, '2026-12-26');
  // Over a month's and a year's end.
  const end = bookDays(at('2026-12-30T00:10:00'), words, 'en', 4);
  assert.deepEqual(end.map(d => d.date), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(end[2].label, 'Fri 1/1');
});

test('free tee times: available, not started, soonest first', () => {
  const now = at('2026-12-20T09:00:00');
  const times = [
    { slotId: 4, time: '10:20', status: 'available', teeLabel: 'T10' },
    { slotId: 3, time: '10:20', status: 'available', teeLabel: 'T1' },
    { slotId: 2, time: '08:50', status: 'available', teeLabel: 'T1' },   // started
    { slotId: 5, time: '9:30', status: 'available', teeLabel: 'T1' },
    { slotId: 6, time: '11:00', status: 'booked' },
    { slotId: 7, time: 'later', status: 'available' },                  // no clock time
    null as never,
  ];
  assert.deepEqual(freeTimes(times, '2026-12-20', now).map(s => s.slotId), [5, 3, 4]);
  // Another day: nothing has started.
  assert.deepEqual(freeTimes(times, '2026-12-21', now).map(s => s.slotId), [2, 5, 3, 4]);
  assert.deepEqual(freeTimes(null, '2026-12-21', now), []);
});

test('why a day shows no tee time', () => {
  assert.equal(emptyWhy([{ slotId: 1, time: '08:00', status: 'available' }]), 'gone');
  assert.equal(emptyWhy([{ slotId: 1, time: '08:00', status: 'x', unavailableReason: 'booking_too_soon' }]), 'tooSoon');
  assert.equal(emptyWhy([{ slotId: 1, time: '08:00', status: 'x', unavailableReason: 'holes_time_restricted' }]), 'holesRestricted');
  assert.equal(emptyWhy([]), 'none');
});

test('what the wizard is opened with, and how it reads it back', () => {
  const p = bookParams('2026-12-21', 9, { slotId: 77, time: '14:10' });
  assert.deepEqual(p, { date: '2026-12-21', holes: '9', slot: '77', time: '14:10' });
  assert.deepEqual(readBookParams(p), { date: '2026-12-21', holes: 9, slot: '77', time: '14:10' });
  assert.deepEqual(readBookParams({ ...p, holes: '18', date: ['2026-12-22', 'x'] }), { date: '2026-12-22', holes: 18, slot: '77', time: '14:10' });
  // Anything missing or malformed: the wizard opens as it always does.
  assert.equal(readBookParams({}), null);
  assert.equal(readBookParams({ ...p, date: '21.12.2026' }), null);
  assert.equal(readBookParams({ ...p, holes: '27' }), null);
  assert.equal(readBookParams({ ...p, slot: '' }), null);
  assert.equal(readBookParams({ ...p, slot: 'x'.repeat(65) }), null);
  assert.equal(readBookParams({ ...p, time: '2pm' }), null);
  assert.equal(readBookParams({ ...p, time: undefined }), null);
});

test('the member\'s part in a game', () => {
  const g = { id: 'g', createdBy: 'me', groups: [[{ id: 'a' }]], waitingList: [{ id: 'w' }] };
  assert.equal(roleIn(g, 'me'), 'created');
  assert.equal(roleIn({ ...g, groups: [[{ id: 'me' }]] }, 'me'), 'created');
  assert.equal(roleIn(g, 'a'), 'joined');
  assert.equal(roleIn(g, 'w'), 'waiting');
  // Flights kept as objects, as the database may give them.
  assert.equal(roleIn({ ...g, groups: { 0: { 0: { id: 'a' } } } }, 'a'), 'joined');
});

test('«Миний тоглолтууд»: the games after the first, three at most, and how many more', () => {
  const now = at('2026-12-20T08:00:00');
  const game = (id: string, date: string, extra = {}) => ({ id, date, time: '09:00', createdBy: 'x', groups: [[{ id: 'me' }]], ...extra });
  const games = [
    game('d', '2026-12-24'),
    game('a', '2026-12-21'),
    game('past', '2026-12-10'),
    game('c', '2026-12-23', { createdBy: 'me', groups: [[]] }),
    game('b', '2026-12-22', { groups: [[]], waitingList: [{ id: 'me' }] }),
    game('e', '2026-12-25'),
    game('f', '2026-12-26'),
    game('other', '2026-12-22', { groups: [[{ id: 'y' }]] }),
    game('gone', '2026-12-22', { status: 'deleted' }),
  ];
  assert.deepEqual(myGameRows(games, 'me', now).map(r => [r.game.id, r.role]), [['b', 'waiting'], ['c', 'created'], ['d', 'joined']]);
  assert.equal(moreGames(games, 'me', now), 2);
  assert.equal(moreGames(games.slice(0, 2), 'me', now), 0);
  assert.deepEqual(myGameRows([], 'me', now), []);
});

test('another course: the wizard is sent the course, the day and the round, and reads them back only when sound', () => {
  const list = [{ name: 'Sky Resort Golf Club' }, { name: 'Forest City Legacy Golf Course' }];
  assert.deepEqual(courseParams('Forest City Legacy Golf Course', '2026-12-24', 9), { course: 'Forest City Legacy Golf Course', date: '2026-12-24', holes: '9' });
  assert.deepEqual(readCourseParams(courseParams('Forest City Legacy Golf Course', '2026-12-24', 18), list), { course: 'Forest City Legacy Golf Course', date: '2026-12-24', holes: 18 });
  assert.deepEqual(readCourseParams({ course: ['Forest City Legacy Golf Course'], date: ['2026-12-24'], holes: ['9'] }, list)?.holes, 9);
  assert.equal(readCourseParams({ course: 'Somewhere Else', date: '2026-12-24', holes: '18' }, list), null);
  assert.equal(readCourseParams({ course: 'Forest City Legacy Golf Course', date: '24 Dec', holes: '18' }, list), null);
  assert.equal(readCourseParams({ course: 'Forest City Legacy Golf Course', date: '2026-12-24', holes: '27' }, list), null);
  assert.equal(readCourseParams({}, list), null);
});
