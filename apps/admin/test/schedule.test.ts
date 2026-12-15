import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOST_SHOWN, WEEK_MS, byDay, dayAhead, gameLinks, hasDraw, schedGames, schedTournaments, shown, tournamentLinks,
} from '../src/model/schedule.ts';

/** A moment on Ulaanbaatar's clock: UB('2026-05-20T12:00'). */
const UB = (at: string) => Date.parse(`${at}:00+08:00`);
const NOW = UB('2026-05-20T12:00');
const P = (id: string) => ({ id, name: id, joinedAt: 1 });

const GAMES = {
  // A week back to the minute: still listed. A minute earlier: history.
  g_week: { id: 'g_week', date: '2026-05-13', time: '12:00', location: 'Sky Resort', groups: [[P('a'), P('b')]], createdAt: 10 },
  g_old: { id: 'g_old', date: '2026-05-13', time: '11:59', location: 'Sky Resort', groups: [[P('a')]], createdAt: 11 },
  // Today, two at one time: the one made later stands first. Flights kept as maps; one waiting is not counted.
  g_first: { id: 'g_first', date: '2026-05-20', time: '07:30', location: 'Mt Bogd Golf Club', groups: [[P('a'), P('b'), P('c'), P('d')]], createdAt: 100 },
  g_later: {
    id: 'g_later', date: '2026-05-20', time: '7:30', location: 'Sky Resort', createdAt: '200',
    groups: { 0: [P('a'), P('b')], 1: { x: P('c') } }, waitingList: [P('w')],
  },
  // Tomorrow, no time: it starts with its day, before the morning's first.
  g_untimed: { id: 'g_untimed', date: '2026-05-21', location: 'Chinggis Khaan Golf Course', groups: [[P('a')]], createdAt: 5 },
  g_morning: { id: 'g_morning', date: '2026-05-21', time: '06:00', location: 'Sky Resort', groups: [[P('a'), P('a')]], createdAt: 6 },
  // Next year: nothing ends the list ahead.
  g_far: { id: 'g_far', date: '2027-01-04', time: '09:00', groups: [[]], createdAt: 7 },
  // Not listed: deleted; no day; a day or a time that is none.
  g_gone: { id: 'g_gone', date: '2026-05-20', time: '08:00', status: 'deleted', groups: [[P('a')]] },
  g_dayless: { id: 'g_dayless', time: '08:00', groups: [[P('a')]] },
  g_odd_day: { id: 'g_odd_day', date: '20/05/2026', time: '08:00', groups: [[P('a')]] },
  g_odd_time: { id: 'g_odd_time', date: '2026-05-20', time: '25:00', groups: [[P('a')]] },
  // What is no record, and what is kept under a name every object answers to.
  g_word: 'a game', g_number: 7, g_null: null,
  toString: { id: 'toString', date: '2026-05-20', time: '08:00', groups: [[P('a')]] },
  '': { id: '', date: '2026-05-20', time: '08:00', groups: [[P('a')]] },
  // Known by its key, whatever it says of itself.
  g_key: { id: 'another', date: '2026-05-22', time: '10:10', location: '', groups: [[P('a')]] },
};

test('the games from a week ago on, in the order they tee off', () => {
  const games = schedGames(GAMES, NOW);
  assert.deepEqual(games.map(g => g.id), ['g_week', 'g_later', 'g_first', 'g_untimed', 'g_morning', 'g_key', 'g_far']);
  assert.deepEqual(games.find(g => g.id === 'g_later'), {
    id: 'g_later', day: '2026-05-20', start: UB('2026-05-20T07:30'), timed: true, location: 'Sky Resort', players: 3,
  });
  // No time: the start of its day by Ulaanbaatar's clock, and said to have none.
  assert.deepEqual(games.find(g => g.id === 'g_untimed'), {
    id: 'g_untimed', day: '2026-05-21', start: UB('2026-05-21T00:00'), timed: false, location: 'Chinggis Khaan Golf Course', players: 1,
  });
  // A seat is a seat: a member named twice takes two, as V1 counts; no flight filled is none.
  assert.equal(games.find(g => g.id === 'g_morning')!.players, 2);
  assert.equal(games.find(g => g.id === 'g_far')!.players, 0);
  // A game that says no place has none, not nothing.
  assert.equal(games.find(g => g.id === 'g_far')!.location, '');
  assert.equal(games.find(g => g.id === 'g_key')!.location, '');
});

test('«a week ago» moves with the clock, to the millisecond', () => {
  const at = UB('2026-05-13T12:00');
  assert.ok(schedGames(GAMES, at + WEEK_MS).some(g => g.id === 'g_week'));
  assert.ok(!schedGames(GAMES, at + WEEK_MS + 1).some(g => g.id === 'g_week'));
  // A game with no time counts from the start of its day.
  const day = UB('2026-05-21T00:00');
  assert.ok(schedGames(GAMES, day + WEEK_MS).some(g => g.id === 'g_untimed'));
  assert.ok(!schedGames(GAMES, day + WEEK_MS + 1).some(g => g.id === 'g_untimed'));
});

test('two games at one time: the one made later first, and those made together as the database keeps them', () => {
  const at = (id: string, createdAt?: unknown) => ({ id, date: '2026-05-20', time: '08:00', groups: [[P('a')]], ...(createdAt === undefined ? {} : { createdAt }) });
  const games = schedGames({ g_b: at('g_b', 5), g_a: at('g_a', 5), g_c: at('g_c', 9), g_none: at('g_none'), g_text: at('g_text', '7') }, NOW);
  assert.deepEqual(games.map(g => g.id), ['g_c', 'g_text', 'g_b', 'g_a', 'g_none']);
});

test('what is no list of games holds none', () => {
  for (const raw of [null, undefined, '', 'games', 7, true]) assert.deepEqual(schedGames(raw, NOW), [], String(raw));
  assert.deepEqual(schedGames({}, NOW), []);
  // A list the database hands back as a list: each game under its place.
  assert.deepEqual(schedGames([null, { id: 'x', date: '2026-05-20', time: '08:00', groups: [[P('a')]] }], NOW).map(g => g.id), ['1']);
});

test('the games under their days, the order kept', () => {
  const days = byDay(schedGames(GAMES, NOW));
  assert.deepEqual(days.map(d => [d.day, d.games.map(g => g.id)]), [
    ['2026-05-13', ['g_week']],
    ['2026-05-20', ['g_later', 'g_first']],
    ['2026-05-21', ['g_untimed', 'g_morning']],
    ['2026-05-22', ['g_key']],
    ['2027-01-04', ['g_far']],
  ]);
  assert.deepEqual(byDay([]), []);
});

test('the way past the week gone by: to the first day from today on, when an earlier day stands above it', () => {
  const days = byDay(schedGames(GAMES, NOW));
  assert.equal(dayAhead(days, '2026-05-20'), '2026-05-20');
  // No game today: the next day that has one, be it next year's.
  assert.equal(dayAhead(days, '2026-05-14'), '2026-05-20');
  assert.equal(dayAhead(days, '2026-05-23'), '2027-01-04');
  assert.equal(dayAhead(days, '2027-01-04'), '2027-01-04');
  // Nothing earlier stands above today; nothing is left from today on; no games at all.
  assert.equal(dayAhead(days, '2026-05-13'), '');
  assert.equal(dayAhead(days, '2026-05-12'), '');
  assert.equal(dayAhead(days, '2027-01-05'), '');
  assert.equal(dayAhead([], '2026-05-20'), '');
});

const ROSTER = { p1: { name: 'Бат' }, p2: { name: 'Дорж' } };
const FLIGHT = { number: 1, teeTime: '08:00', players: { p1: true, p2: true } };
const TOURNAMENTS = {
  // Stroke play with its first round drawn.
  tn_open: { id: 'tn_open', name: 'UB Open', startDate: '2026-05-23', endDate: '2026-05-24', venue: 'Sky Resort', rounds: 2, createdAt: 50, sp: { players: ROSTER, groups: { 1: { g1: FLIGHT } } } },
  // Only its second round drawn: a draw all the same.
  tn_second: { id: 'tn_second', name: 'Хоёр дахь тойрог', startDate: '2026-06-06', endDate: '2026-6-7', rounds: 2, createdAt: 60, sp: { players: ROSTER, groups: { 2: { g1: FLIGHT } } } },
  // Match play with a match drawn.
  tn_cup: { id: 'tn_cup', name: 'M Cup', format: 'ryder', startDate: '2025-09-12', endDate: '2025-09-13', venue: 'Mt Bogd Golf Club', createdAt: 20, mp: { matches: { m1: { number: 1, players: { a: ['p1'], b: ['p2'] } } } } },
  // The same first day as the open, made later: it stands before it.
  tn_same: { id: 'tn_same', name: 'Мөн өдөр', startDate: '2026-05-23', createdAt: 70, mp: { matches: { m1: { number: 1 } } } },
  // No first day, and a first day that is none: last, the one made later first.
  tn_dayless: { id: 'tn_dayless', name: 'Өдөргүй', createdAt: 5, mp: { matches: { m1: { number: 1 } } } },
  tn_odd: { id: 'tn_odd', startDate: '2026-5-8', endDate: '2026-05-09', createdAt: 6, mp: { matches: { m1: { number: 1 } } } },
  // No draw: a roster and no flights; flights and no roster; flights only past its rounds; matches that are none.
  tn_roster: { id: 'tn_roster', name: 'Бүртгэл', startDate: '2026-07-01', sp: { players: ROSTER } },
  tn_flights: { id: 'tn_flights', name: 'Флайт', startDate: '2026-07-02', sp: { groups: { 1: { g1: FLIGHT } } } },
  tn_past_rounds: { id: 'tn_past_rounds', name: 'Тойрог', startDate: '2026-07-03', rounds: 1, sp: { players: ROSTER, groups: { 2: { g1: FLIGHT } } } },
  tn_no_matches: { id: 'tn_no_matches', name: 'Хоосон', startDate: '2026-07-04', mp: { matches: {} } },
  tn_bad_matches: { id: 'tn_bad_matches', name: 'Буруу', startDate: '2026-07-05', mp: { matches: { m1: 'a match', m2: 7 } } },
  tn_sheet: { id: 'tn_sheet', name: 'Хуудаснаас', startDate: '2026-07-06', entries: [{ name: 'Бат', total: 72 }] },
  // Deleted; what is left of a deleted one (no id of its own); what is no record; a name every object answers to.
  tn_gone: { id: 'tn_gone', name: 'Устгасан', startDate: '2026-08-01', status: 'deleted', mp: { matches: { m1: { number: 1 } } } },
  tn_left: { mp: { matches: { m1: { number: 1 } } } },
  tn_word: 'a tournament',
  constructor: { id: 'constructor', name: 'Нэр', startDate: '2026-08-02', mp: { matches: { m1: { number: 1 } } } },
  '': { id: 'keyless', name: 'Түлхүүргүй', startDate: '2026-08-03', mp: { matches: { m1: { number: 1 } } } },
  // Known by its key, whatever it says of itself.
  tn_key: { id: 'another', name: 'Түлхүүр', startDate: '2026-04-01', venue: 'Sky Resort', mp: { matches: { m1: { number: 1 } } } },
};

test('the tournaments that have a draw, the latest first day first', () => {
  const tns = schedTournaments(TOURNAMENTS);
  assert.deepEqual(tns.map(tn => tn.id), ['tn_second', 'tn_same', 'tn_open', 'tn_key', 'tn_cup', 'tn_odd', 'tn_dayless']);
  assert.deepEqual(tns.find(tn => tn.id === 'tn_open'), { id: 'tn_open', name: 'UB Open', start: '2026-05-23', end: '2026-05-24', venue: 'Sky Resort' });
  assert.deepEqual(tns.find(tn => tn.id === 'tn_second'), { id: 'tn_second', name: 'Хоёр дахь тойрог', start: '2026-06-06', end: '', venue: '' });
  // A day that is no day is none, the first or the last; a last day by itself is kept, to be left out where the days are said. No name is none.
  assert.deepEqual(tns.find(tn => tn.id === 'tn_odd'), { id: 'tn_odd', name: '', start: '', end: '2026-05-09', venue: '' });
});

test('a draw is matches drawn, or a round with flights where the scores are kept in the app', () => {
  assert.equal(hasDraw({ mp: { matches: { m1: {} } } }), true);
  assert.equal(hasDraw({ mp: { matches: {} } }), false);
  assert.equal(hasDraw({ mp: {} }), false);
  assert.equal(hasDraw({}), false);
  assert.equal(hasDraw({ sp: { players: ROSTER, groups: { 1: { g1: FLIGHT } } } }), true);
  assert.equal(hasDraw({ rounds: 3, sp: { players: ROSTER, groups: { 3: { g1: FLIGHT } } } }), true);
  assert.equal(hasDraw({ rounds: 2, sp: { players: ROSTER, groups: { 3: { g1: FLIGHT } } } }), false);
  assert.equal(hasDraw({ sp: { players: ROSTER, groups: { 1: {} } } }), false);
  assert.equal(hasDraw({ sp: { players: ROSTER } }), false);
  assert.equal(hasDraw({ sp: { groups: { 1: { g1: FLIGHT } } } }), false);
});

test('what is no list of tournaments holds none', () => {
  for (const raw of [null, undefined, '', 'tournaments', 7, true]) assert.deepEqual(schedTournaments(raw), [], String(raw));
  assert.deepEqual(schedTournaments({}), []);
});

test('a place or a name longer than any is: its beginning and «…»', () => {
  const of = (letters: number, letter = 'а') => letter.repeat(letters);
  assert.equal(MOST_SHOWN, 100);
  assert.equal(shown('Chinggis Khaan Golf Course'), 'Chinggis Khaan Golf Course');
  assert.equal(shown(of(MOST_SHOWN)), of(MOST_SHOWN));
  assert.equal(shown(of(MOST_SHOWN + 1)), `${of(MOST_SHOWN)}…`);
  assert.equal(shown(of(50_000)), `${of(MOST_SHOWN)}…`);
  // A letter is a letter, however many places it takes to write: none is cut in half.
  assert.equal(shown(of(MOST_SHOWN, '🏌')), of(MOST_SHOWN, '🏌'));
  assert.equal(shown(of(MOST_SHOWN + 1, '🏌')), `${of(MOST_SHOWN, '🏌')}…`);
  assert.equal(shown(`a${of(MOST_SHOWN, '🏌')}`), `a${of(MOST_SHOWN - 1, '🏌')}…`);
  // The spaces around a word are not letters of it, and none is left before «…».
  assert.equal(shown('  Sky Resort \n'), 'Sky Resort');
  assert.equal(shown(`${' '.repeat(300)}Sky Resort`), 'Sky Resort');
  assert.equal(shown(`${of(MOST_SHOWN - 1)} ${of(5)}`), `${of(MOST_SHOWN - 1)}…`);
  assert.equal(shown('   '), '');
  // What is no word is none.
  for (const v of [null, undefined, 7, true, {}, ['Sky Resort']]) assert.equal(shown(v), '', JSON.stringify(v));

  // In the lists: a game's place, a tournament's name and its venue.
  const game = schedGames({ g_long: { id: 'g_long', date: '2026-05-20', time: '08:00', location: of(500), groups: [[P('a')]] } }, NOW)[0];
  assert.equal(game.location, `${of(MOST_SHOWN)}…`);
  const tn = schedTournaments({ tn_long: { id: 'tn_long', name: of(200, 'Н'), venue: `Талбай ${of(500)}`, mp: { matches: { m1: { number: 1 } } } } })[0];
  assert.equal(tn.name, `${of(MOST_SHOWN, 'Н')}…`);
  assert.equal(tn.venue, `Талбай ${of(MOST_SHOWN - 7)}…`);
});

test('the ways to V1’s sheets, by the key', () => {
  assert.deepEqual(gameLinks('g_1765000000000_ab12'), {
    scorecard: 'https://ubgolf.club/#/scorecard/g_1765000000000_ab12', details: 'https://ubgolf.club/#/game/g_1765000000000_ab12',
  });
  assert.deepEqual(tournamentLinks('tn_1765000000000_ab12'), {
    startList: 'https://ubgolf.club/#/tnschedule/tn_1765000000000_ab12', details: 'https://ubgolf.club/#/tournament/tn_1765000000000_ab12',
  });
});
