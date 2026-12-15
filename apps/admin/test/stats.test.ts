import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memberRows } from '../src/model/members.ts';
import { ACTIVE_MS, ALL, clockUB, gameStats, monthWord, statGames, teeMoment } from '../src/model/stats.ts';

/** A moment on Ulaanbaatar's clock: UB('2026-05-20T12:00'). */
const UB = (at: string) => Date.parse(`${at}:00+08:00`);
const NOW = UB('2026-05-20T12:00');
const P = (id: string) => ({ id, name: id, joinedAt: 1 });

const MEMBERS = memberRows({
  u_gan: { firstName: 'Ганболд', lastName: 'Бат', role: 'admin' },
  u_tem: { firstName: 'Тэмүүлэн', lastName: 'Дорж' },
  u_ana: { fullName: 'Анар Сүх', status: 'hold' },
  u_idle: { fullName: 'Идэвхгүй Гишүүн' },
  admin_uid: { name: 'System Admin', role: 'admin' },
});

const GAMES = {
  // May, played. Ганболд's; Тэмүүлэн and Анар joined. Booked with the club, under a number of five figures.
  g_may15: {
    id: 'g_may15', date: '2026-05-15', time: '07:30', location: 'Mt Bogd Golf Club', createdBy: 'u_gan', status: 'open',
    bookingId: 40127, groups: [[P('u_gan'), P('u_tem'), P('u_ana')]],
  },
  // May, played. Тэмүүлэн's, its flights kept as maps; a visitor the list does not know; one member waiting.
  g_may18: {
    id: 'g_may18', date: '2026-05-18', time: '9:05', location: 'Sky Resort', createdBy: 'u_tem',
    groups: { 0: [P('u_tem'), P('u_gan')], 1: { a: P('u_ana'), b: P('visitor') } }, waitingList: [P('u_idle')],
  },
  // May, still to come.
  g_may25: { id: 'g_may25', date: '2026-05-25', time: '08:00', location: 'Sky Resort', createdBy: 'u_ana', groups: [[P('u_ana'), P('u_gan')]] },
  // April, no time, more than thirty days back; its maker seated twice.
  g_apr10: { id: 'g_apr10', date: '2026-04-10', location: 'Sky Resort', createdBy: 'u_gan', groups: [[P('u_gan')], [P('u_gan')]] },
  // Deleted, in May.
  g_gone: { id: 'g_gone', date: '2026-05-01', time: '10:00', location: 'Sky Resort', createdBy: 'u_ana', status: 'deleted', groups: [[P('u_ana')]] },
  // Its day written another way: a game, of no month; made by somebody the list does not have.
  g_odd: { id: 'g_odd', date: '15/05/2026', time: '07:00', location: 'Chinggis Khaan Golf Course', createdBy: 'u_left', groups: [[P('u_left')]] },
};

test('every game, as V1’s statistics count them', () => {
  const s = gameStats(statGames(GAMES), MEMBERS, { now: NOW });
  assert.equal(s.month, ALL);
  assert.deepEqual(s.months, ['2026-05', '2026-04']);
  assert.equal(s.games, 5);
  assert.equal(s.thisMonth, 3);
  assert.equal(s.booked, 1);
  assert.equal(s.deleted, 1);
  // Seated in a game that teed off in the last thirty days: the three members and the visitor. Not the one waiting.
  assert.equal(s.active30, 4);
  assert.deepEqual(s.places, [
    { name: 'Sky Resort', games: 3 },
    { name: 'Chinggis Khaan Golf Course', games: 1 },
    { name: 'Mt Bogd Golf Club', games: 1 },
  ]);
  // A game of one's own is «made», another's is «joined»; seated twice is once; the waiting list is not counted.
  assert.deepEqual(s.rows.map(r => [r.id, r.name, r.held, r.made, r.joined, r.total]), [
    ['u_gan', 'Ганболд Бат', false, 2, 2, 4],
    ['u_ana', 'Анар Сүх', true, 1, 2, 3],
    ['u_tem', 'Тэмүүлэн Дорж', false, 1, 1, 2],
  ]);
  assert.deepEqual(s.sums, { made: 4, joined: 5, total: 9 });
});

test('one month’s games; a month with no game is every game', () => {
  const games = statGames(GAMES);
  const may = gameStats(games, MEMBERS, { month: '2026-05', now: NOW });
  assert.equal(may.month, '2026-05');
  assert.deepEqual([may.games, may.thisMonth, may.booked, may.deleted, may.active30], [3, 3, 1, 1, 4]);
  assert.deepEqual(may.places, [{ name: 'Sky Resort', games: 2 }, { name: 'Mt Bogd Golf Club', games: 1 }]);
  // The same total and the same number made: the members' own order (by name) holds.
  assert.deepEqual(may.rows.map(r => [r.id, r.made, r.joined, r.total]), [['u_ana', 1, 2, 3], ['u_gan', 1, 2, 3], ['u_tem', 1, 1, 2]]);
  assert.deepEqual(may.sums, { made: 3, joined: 5, total: 8 });

  const april = gameStats(games, MEMBERS, { month: '2026-04', now: NOW });
  assert.deepEqual([april.games, april.thisMonth, april.booked, april.deleted, april.active30], [1, 0, 0, 0, 0]);
  assert.deepEqual(april.rows.map(r => [r.id, r.made, r.joined, r.total]), [['u_gan', 1, 0, 1]]);
  assert.deepEqual(april.months, ['2026-05', '2026-04']);

  for (const month of ['2026-01', '2026', '', 'x', '2026-05-15']) assert.equal(gameStats(games, MEMBERS, { month, now: NOW }).month, ALL, month);
  assert.equal(gameStats(games, MEMBERS, { month: '2026-01', now: NOW }).games, 5);
});

test('the rows’ order: the most games, then the most made, then the name; a maker need not be seated', () => {
  const members = memberRows({ u_a: { fullName: 'Анар' }, u_b: { fullName: 'Бат' }, u_c: { fullName: 'Ганаа' }, u_d: { fullName: 'Дорж' } });
  const game = (by: string, ...seats: string[]) => ({ date: '2026-05-10', time: '08:00', createdBy: by, groups: [seats.map(P)] });
  const s = gameStats(statGames({
    // Бат makes two games and sits in neither.
    g1: game('u_b'), g2: game('u_b'),
    // Ганаа makes two; Анар joins both, seated twice in one of them.
    g3: game('u_c', 'u_c', 'u_a', 'u_a'), g4: game('u_c', 'u_a'),
    // Дорж makes one and joins three of somebody's the list does not have.
    g5: game('u_d', 'u_d'), g6: game('x', 'u_d'), g7: game('x', 'u_d'), g8: game('x', 'x', 'u_d'),
  }), members, { now: NOW });
  assert.deepEqual(s.rows.map(r => [r.id, r.made, r.joined, r.total]), [
    ['u_d', 1, 3, 4],   // the most games, though two members made more
    ['u_b', 2, 0, 2],   // the same total as the next two: the most made first,
    ['u_c', 2, 0, 2],   // then the name,
    ['u_a', 0, 2, 2],   // and a name that comes first does not go before more games made
  ]);
  assert.deepEqual(s.sums, { made: 5, joined: 5, total: 10 });
  assert.equal(s.games, 8);
});

test('the thirty days and «this month» are Ulaanbaatar’s', () => {
  const at = (date: string, time: string) => ({ date, time, createdBy: 'u_gan', groups: [[P(`${date} ${time}`)]] });
  const edge = statGames({
    a: at('2026-04-20', '11:59'),  // a minute more than thirty days back
    b: at('2026-04-20', '12:00'),  // thirty days back to the minute
    c: at('2026-05-20', '12:00'),  // teeing off now
    d: at('2026-05-20', '12:01'),  // a minute from now
  });
  assert.equal(edge.find(g => g.id === 'b')?.start, NOW - ACTIVE_MS);
  assert.equal(gameStats(edge, [], { now: NOW }).active30, 2);

  // One o'clock at night on the first of June in Ulaanbaatar is still the thirty-first of May by UTC.
  const turn = statGames({ may: at('2026-05-31', '09:00'), june: at('2026-06-01', '09:00') });
  assert.equal(gameStats(turn, [], { now: UB('2026-06-01T01:00') }).thisMonth, 1);
  assert.equal(gameStats(turn, [], { month: '2026-06', now: UB('2026-06-01T01:00') }).thisMonth, 1);
  assert.equal(gameStats(turn, [], { month: '2026-05', now: UB('2026-06-01T01:00') }).thisMonth, 0);
  assert.equal(gameStats(turn, [], { now: UB('2026-05-31T23:59') }).thisMonth, 1);
});

test('a tee time as a moment; none for what is no day or no time', () => {
  assert.equal(teeMoment('2026-05-15', '07:30'), UB('2026-05-15T07:30'));
  assert.equal(teeMoment('2026-05-15', '7:30'), UB('2026-05-15T07:30'));
  assert.equal(teeMoment('2026-05-15', ''), UB('2026-05-15T00:00'));
  assert.equal(teeMoment('2026-05-15', '23:59'), UB('2026-05-15T23:59'));
  assert.equal(teeMoment('2028-02-29', '10:00'), UB('2028-02-29T10:00'));
  for (const [day, time] of [
    ['2026-06-31', '07:30'], ['2026-02-29', '07:30'], ['2026-13-01', '07:30'], ['2026-00-10', '07:30'], ['2026-05-00', '07:30'],
    ['0026-05-15', '07:30'], ['15/05/2026', '07:30'], ['', '07:30'],
    ['2026-05-15', '24:00'], ['2026-05-15', '07:60'], ['2026-05-31', '23:60'], ['2026-05-15', '99:99'], ['2026-05-15', 'soon'],
    ['2026-05-15', '07:30:15'], ['2026-05-15 ', '07:30'],
  ]) assert.equal(teeMoment(day, time), null, `${day} ${time}`);
});

test('what is kept under games/ is read soundly: a record is a game, anything else is none', () => {
  const games = statGames({
    wrong: { date: { toString: 1 }, time: 9, groups: 'x', createdBy: { toString: 1 }, status: { toString: 1 }, location: 5, bookingId: { a: 1 } },
    seats: { date: '2026-05-15', time: '07:30', groups: [[P('u_gan'), null, 5, { name: 'no id' }, { id: '' }, { id: 'toString' }, { id: { toString: 1 } }], 'x', null] },
    five: 5, word: 'x', none: null, list: [1, 2],
  });
  assert.deepEqual(games, [
    { id: 'wrong', day: '', start: null, location: '', by: '', booked: false, deleted: false, players: [] },
    { id: 'seats', day: '2026-05-15', start: UB('2026-05-15T07:30'), location: '', by: '', booked: false, deleted: false, players: ['u_gan'] },
  ]);
  // Counted as games all the same, as on V1: of no month, made by nobody.
  const s = gameStats(games, MEMBERS, { now: NOW });
  assert.deepEqual([s.games, s.thisMonth, s.booked, s.deleted, s.active30], [2, 1, 0, 0, 1]);
  assert.deepEqual(s.months, ['2026-05']);
  assert.deepEqual(s.rows.map(r => [r.id, r.made, r.joined]), [['u_gan', 0, 1]]);
  assert.deepEqual(s.places, [], 'a game that names no place is played nowhere');
  for (const raw of [null, undefined, 'x', 5, true]) assert.deepEqual(statGames(raw), []);
  // A list of records, as the database hands one back when the keys are numbers.
  assert.deepEqual(statGames([{ date: '2026-05-15' }]).map(g => [g.id, g.day]), [['0', '2026-05-15']]);
  // No games at all.
  const none = gameStats([], MEMBERS, { now: NOW });
  assert.deepEqual([none.games, none.months, none.rows, none.places, none.month], [0, [], [], [], ALL]);
});

test('only the five places with the most games are shown; a booking id of any kind is a booking', () => {
  const raw: Record<string, unknown> = {};
  ['A', 'B', 'C', 'D', 'E', 'F', 'G'].forEach((name, i) => {
    for (let n = 0; n <= i; n++) raw[`${name}${n}`] = { date: '2026-05-01', location: name, bookingId: [0, null, '', 'bk-501', 7, 40127, undefined][i] };
  });
  const s = gameStats(statGames(raw), [], { now: NOW });
  assert.deepEqual(s.places.map(p => [p.name, p.games]), [['G', 7], ['F', 6], ['E', 5], ['D', 4], ['C', 3]]);
  // 'bk-501' (four games), 7 (five) and 40127 (six) are bookings; nought, none and an empty word are not.
  assert.equal(s.booked, 15);
});

test('a month and a time of day, as the console writes them', () => {
  assert.equal(monthWord('2026-05'), '2026.05');
  assert.equal(clockUB(UB('2026-05-20T17:05')), '17:05');
  assert.equal(clockUB(UB('2026-05-20T00:00')), '00:00');
});
