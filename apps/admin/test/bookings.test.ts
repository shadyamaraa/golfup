import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingGrid, cellsText, dayAfter, daysOf, fileWord, gridCells, listCells, personCells, rangeFault, shownRows, MOST_DAYS } from '../src/model/bookings.ts';
import { memberRows } from '../src/model/members.ts';

const P = (id: string, name = id) => ({ id, name, joinedAt: 1 });
const MEMBERS = memberRows({
  u_gan: { firstName: 'Ганболд', lastName: 'Бат' },
  u_tem: { firstName: 'Тэмүүлэн', lastName: 'Дорж' },
  u_ana: { fullName: 'Анар Сүх' },
});
const GAMES = {
  g1: { id: 'g1', date: '2026-12-24', time: '9:05', location: 'Sky Resort', createdBy: 'u_gan', bookingCode: 'AB12', groups: [[P('u_gan'), P('u_tem')]] },
  // The same day, earlier, another course; flights kept as maps; a guest; one waiting.
  g2: { id: 'g2', date: '2026-12-24', time: '07:30', location: 'Mt Bogd Golf Club', createdBy: 'u_tem', groups: { 0: [P('u_gan')], 1: { a: P('guest_1', 'Зочин &amp; Ко') } }, waitingList: [P('u_ana')] },
  g3: { id: 'g3', date: '2026-12-26', time: '10:00', location: 'Sky Resort', createdBy: 'u_ana', groups: [[P('u_ana'), P('u_ana'), P('u_gan')]] },
  gone: { id: 'gone', date: '2026-12-25', time: '10:00', location: 'Sky Resort', status: 'deleted', groups: [[P('u_tem')]] },
  before: { id: 'before', date: '2026-12-23', time: '10:00', location: 'Sky Resort', groups: [[P('u_tem')]] },
  after: { id: 'after', date: '2026-12-28', time: '10:00', location: 'Sky Resort', groups: [[P('u_tem')]] },
  empty: { id: 'empty', date: '2026-12-25', time: '10:00', location: 'Sky Resort' },
  odd: 'not a game',
};
const ASK = { from: '2026-12-24', to: '2026-12-27' };
const WORDS = { no: 'No.', name: 'Name', total: 'TTL', dayTotal: 'Daily TTL' };

test('a range: both ends days, in order, no longer than the most', () => {
  assert.equal(rangeFault('2026-12-24', '2027-01-05'), null);
  assert.equal(rangeFault('2026-12-24', '2026-12-24'), null);
  assert.equal(rangeFault('2026-12-24', '2026-12-23'), 'order');
  assert.equal(rangeFault('2026-02-30', '2026-03-01'), 'day');
  assert.equal(rangeFault('', '2026-03-01'), 'day');
  assert.equal(rangeFault('2026-01-01', dayAfter('2026-01-01', MOST_DAYS - 1)), null);
  assert.equal(rangeFault('2026-01-01', dayAfter('2026-01-01', MOST_DAYS)), 'long');
  assert.deepEqual(daysOf('2026-12-23', '2026-12-22'), []);
});

test('the days run over the year’s end, Saturdays and Sundays marked', () => {
  const days = daysOf('2026-12-30', '2027-01-03');
  assert.deepEqual(days.map(d => d.day), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.deepEqual(days.map(d => d.weekend), [false, false, false, true, true]);
  assert.deepEqual(days.map(d => d.weekday), [2, 3, 4, 5, 6]);
});

test('the table: a line per person seated, games per day, totals; deleted, waiting and out-of-range left out', () => {
  const grid = bookingGrid(GAMES, MEMBERS, ASK);
  assert.equal(grid.days.length, 4);
  assert.equal(grid.games, 3);
  const by = Object.fromEntries(grid.rows.map(r => [r.id, r]));
  assert.deepEqual(Object.keys(by).sort(), ['guest_1', 'u_ana', 'u_gan', 'u_tem']);
  assert.deepEqual(by.u_gan.cells, [2, 0, 1, 0]);
  assert.equal(by.u_gan.total, 3);
  assert.deepEqual(by.u_tem.cells, [1, 0, 0, 0]);
  // Seated twice in one record: once.
  assert.deepEqual(by.u_ana.cells, [0, 0, 1, 0]);
  assert.equal(by.guest_1.member, false);
  assert.equal(by.guest_1.name, 'Зочин & Ко');
  assert.equal(by.u_gan.member, true);
  assert.deepEqual(grid.dayTotals, [4, 0, 2, 0]);
  assert.equal(grid.total, 6);
  assert.deepEqual(grid.courses, ['Mt Bogd Golf Club', 'Sky Resort']);
  // Name order, as the members' list.
  assert.deepEqual(grid.rows.map(r => r.name), [...grid.rows.map(r => r.name)].sort((a, b) => a.localeCompare(b, 'mn')));
});

test('a person’s games: in tee order, with the code and who organises', () => {
  const gan = bookingGrid(GAMES, MEMBERS, ASK).rows.find(r => r.id === 'u_gan')!;
  assert.deepEqual(gan.games.map(g => g.id), ['g2', 'g1', 'g3']);
  assert.deepEqual(gan.games.map(g => g.organiser), [false, true, false]);
  assert.equal(gan.games[1].code, 'AB12');
  assert.equal(gan.games[1].players, 2);
  assert.equal(gan.games[2].players, 2);
});

test('one course: its games alone, every course still a choice', () => {
  const grid = bookingGrid(GAMES, MEMBERS, { ...ASK, course: 'Sky Resort' });
  assert.equal(grid.games, 2);
  assert.deepEqual(grid.rows.map(r => r.id).sort(), ['u_ana', 'u_gan', 'u_tem']);
  assert.deepEqual(grid.dayTotals, [2, 0, 2, 0]);
  assert.deepEqual(grid.courses, ['Mt Bogd Golf Club', 'Sky Resort']);
});

test('nothing to read, or a faulty range: an empty table', () => {
  assert.deepEqual(bookingGrid(null, MEMBERS, ASK).rows, []);
  const bad = bookingGrid(GAMES, MEMBERS, { from: '2026-12-27', to: '2026-12-24' });
  assert.deepEqual([bad.days, bad.rows, bad.total], [[], [], 0]);
});

test('search and order', () => {
  const { rows } = bookingGrid(GAMES, MEMBERS, ASK);
  assert.deepEqual(shownRows(rows, ' ган ', 'name').map(r => r.id), ['u_gan']);
  assert.equal(shownRows(rows, '', 'total')[0].id, 'u_gan');
  assert.equal(shownRows(rows, '', 'name').length, 4);
});

test('the cells that go out: heading, a line per person, the days’ totals of the rows given', () => {
  const grid = bookingGrid(GAMES, MEMBERS, ASK);
  const rows = shownRows(grid.rows, '', 'total');
  const cells = gridCells(grid, rows, WORDS);
  assert.deepEqual(cells[0], ['No.', 'Name', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', 'TTL']);
  assert.deepEqual(cells[1], [1, rows[0].name, 2, '', 1, '', 3]);
  assert.deepEqual(cells.at(-1), ['', 'Daily TTL', 4, '', 2, '', 6].map((c, i) => (i >= 2 && c === '' ? 0 : c)));
  assert.equal(cells.length, 6);
  const one = gridCells(grid, shownRows(grid.rows, 'тэм', 'name'), WORDS);
  assert.deepEqual(one.at(-1), ['', 'Daily TTL', 1, 0, 0, 0, 1]);
  assert.equal(cellsText([['a\tb', 1], ['c\nd', '']]), 'a b\t1\nc d\t');
});

test('a person’s cells, the list of every seat, and a name a sheet can hold', () => {
  const grid = bookingGrid(GAMES, MEMBERS, ASK);
  const gan = grid.rows.find(r => r.id === 'u_gan')!;
  const W = { name: 'Name', day: 'Day', time: 'Time', course: 'Course', players: 'Players', code: 'Code' };
  assert.deepEqual(personCells(gan, W), [
    ['Day', 'Time', 'Course', 'Players', 'Code'],
    ['2026-12-24', '07:30', 'Mt Bogd Golf Club', 2, ''],
    ['2026-12-24', '9:05', 'Sky Resort', 2, 'AB12'],
    ['2026-12-26', '10:00', 'Sky Resort', 2, ''],
  ]);
  const list = listCells(grid.rows, W);
  assert.equal(list.length, 1 + grid.total);
  assert.deepEqual(list[0], ['Name', 'Day', 'Time', 'Course', 'Players', 'Code']);
  assert.ok(list.slice(1).every(l => l.length === 6 && typeof l[0] === 'string' && l[0] !== ''));
  assert.equal(fileWord(' Бат / Ганболд: [1]? '), 'Бат Ганболд 1');
  assert.equal(Array.from(fileWord('а'.repeat(80))).length, 31);
  assert.equal(fileWord('//??'), '');
});
