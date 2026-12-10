// packages/core/src/club-seasons.js — the club's seasons in numbers, apart
// from any screen: which years it has played tournaments in, a season's
// figures and its champions, and where its eagles and birdies fell. V1 has
// its own model for all of it (src/club-stats.js), which its statistics page
// draws. This file runs that model as it is today beside the shared rule —
// on the tournaments V1's own test is made of, on every record of the zoo
// alone, and on all of them as one club's years, at the moments a state
// turns on — and holds the rule to it wherever the two mean the same. Then
// it says where the shared file parts from V1 on purpose, and works a number
// of seasons out by hand. Nothing here reads a database.

// V1's model stands on its results model, which pulls in the Match Center's
// team helpers, and those i18n.js, which reads localStorage when it is
// loaded: a stand-in, as scripts/test-club-stats.mjs has.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
const v1 = await import('../src/club-stats.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import { SEASON_FORMATS, seasonOf, seasons, seasonNow, season, seasonHoles } from '../packages/core/src/club-seasons.js';
import { tnDayMs, tnResult, tnState } from '../packages/core/src/tournament-list.js';
import { resultsKind, tnResults } from '../packages/core/src/tournament-results.js';
import { tnKind } from '../packages/core/src/matchplay.js';
import { SP_HOLES } from '../packages/core/src/strokeplay.js';
import { COURSE_DATA, coursePars } from '../packages/core/src/courses.js';
import { soundTournament } from '../packages/core/src/tournament-record.js';
import {
  HOUR, day, card, FIELD, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET, holes, wonBy, allHalved,
  CUP, CUP_LIVE, CUP_OVER, CUP_LEVEL, CUP_PLAYED_OFF, CUP_EMPTY, DRAW, ZOO, momentsOf, stamp,
} from './tournament-zoo.mjs';

// ---- The tournaments V1's own test is made of (scripts/test-club-stats.mjs) ----

const NOW = day('2026-09-09') + 12 * HOUR;
const full = (strokes) => Object.fromEntries(Array.from({ length: SP_HOLES }, (_, i) => [i + 1, strokes]));
const firstNine = (strokes) => Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, strokes]));

// Two rounds on Sky, an eagle, one who withdrew after nine holes, and a tie
// for second. Болд wins on 71 + 72.
const JCI = (extra = {}) => ({
  id: 'tn1', name: 'JCI Open', format: 'stroke', course: 'sky', par: 72, rounds: 2,
  startDate: '2026-09-05', endDate: '2026-09-06', venue: 'Sky Resort',
  sp: {
    players: {
      u1: { name: 'Ганбат', hcp: 4 }, u2: { name: 'Болд', hcp: 8 }, u3: { name: 'Сараа', hcp: 12 },
      p_9: { name: 'Дорж', hcp: 20 }, u5: { name: 'Тэмүүжин', hcp: 9, status: 'WD' },
    },
    scores: {
      u1: { 1: full(4), 2: full(4) }, u2: { 1: { ...full(4), 1: 3 }, 2: full(4) }, u3: { 1: full(4), 2: full(4) },
      p_9: { 1: full(5), 2: full(5) }, u5: { 1: firstNine(5) },
    },
  },
  ...extra,
});
// A cup ALTAI wins 2.5 – 0.5, played to the end. Its «p2» is the member u2, by the id an older roster line carries.
const MCUP = () => ({
  id: 'mcup', name: 'M Cup 2026', format: 'ryder', startDate: '2026-08-26', endDate: '2026-08-27',
  mp: {
    teams: { a: { name: 'Altai', short: 'ALTAI', color: '#123456' }, b: { name: 'Wellcom', short: 'WELLCOM', color: '#654321' } },
    roster: { u1: { teamId: 'a', name: 'Ганбат' }, p2: { teamId: 'a', name: 'Болд', userId: 'u2' }, u7: { teamId: 'b', name: 'Сүхээ' }, u8: { teamId: 'b', name: 'Наран' } },
    sessions: { s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES' }, s2: { id: 's2', day: 2, number: 1, format: 'SINGLES' } },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, players: { a: ['u1', 'p2'], b: ['u7', 'u8'] }, holes: wonBy('a') },
      m2: { id: 'm2', sessionId: 's2', number: 1, players: { a: ['u1'], b: ['u7'] }, holes: allHalved() },
      m3: { id: 'm3', sessionId: 's2', number: 2, players: { a: ['p2'], b: ['u8'] }, holes: wonBy('a') },
    },
  },
});
// A draw of singles: two matches, one player on two points.
const CLUB_DRAW = () => ({
  id: 'draw', name: 'Club Match Play', format: 'match', startDate: '2026-07-10',
  mp: {
    roster: { u1: { name: 'Ганбат' }, u9: { name: 'Отгон' }, u10: { name: 'Баяр' } },
    matches: {
      x1: { id: 'x1', number: 1, players: { a: ['u1'], b: ['u9'] }, holes: wonBy('a') },
      x2: { id: 'x2', number: 2, players: { a: ['u1'], b: ['u10'] }, holes: wonBy('a') },
    },
  },
});
// A record from before scores were kept in the app: totals alone, three level in front.
const SPRING_2025 = () => ({
  id: 'old', name: 'Spring Cup 2025', format: 'stroke', startDate: '2025-05-20',
  entries: [
    { name: 'Ганбат', total: -2, rounds: [-2] }, { name: 'Наран', total: -2, rounds: [-2] },
    { name: 'Сүхээ', total: -2, rounds: [-2] }, { name: 'Дорж', total: 4, rounds: [4] },
  ],
});
const V1_SET = () => [
  JCI(),
  MCUP(),
  CLUB_DRAW(),
  SPRING_2025(),
  JCI({ id: 'next', name: 'Next Open', startDate: '2027-06-01', endDate: '2027-06-02' }),
  JCI({ id: 'hidden', name: 'Hidden Open', startDate: '2026-06-01', endDate: '2026-06-01', homeHidden: true }),
  JCI({ id: 'gone', name: 'Deleted Open', startDate: '2026-05-01', status: 'deleted' }),
  JCI({ id: 'blank', name: 'Unscored Open', startDate: '2026-04-01', endDate: '2026-04-01', sp: { players: { u1: { name: 'Ганбат' } }, scores: {} } }),
];

// ---- More tournaments ----

// Every record of the zoo as one club's years, each under an id of its own.
const ZOO_YEARS = () => ZOO.map(([, tn], i) => ({ ...tn, id: `z${String(i + 1).padStart(2, '0')}` }));

// A summer worked out by hand further down: a draw of singles in June, a
// Scramble and a Four-Ball in July, stroke play in August, a cup in
// September — and the autumn before, from the sheet days.
const SUMMER = () => [OPEN({ scores: ALL_IN() }), SCRAMBLE(), FOURBALL(), DRAW(), CUP_OVER(), SHEET()];

const CHINGGIS = coursePars('chinggis');
/** A card of pars on a course, but for the holes named. */
const parCard = (pars, but = {}) => ({ ...Object.fromEntries(Array.from({ length: SP_HOLES }, (_, i) => [i + 1, pars[i + 1]])), ...but });
// One round at Chinggis Khaan: an eagle on the fifth, three birdies on the eleventh, one on the seventeenth.
const RIVER = (extra = {}) => ({
  id: 't_river', name: 'Riverside Open', format: 'stroke', course: 'chinggis', venue: 'Chinggis Khaan Golf Course', rounds: 1,
  startDate: '2026-05-16',
  sp: {
    players: { u_gan: FIELD().u_gan, u_tem: FIELD().u_tem, u_enkh: FIELD().u_enkh },
    scores: {
      u_gan: { 1: parCard(CHINGGIS, { 5: 3, 11: 4 }) }, u_tem: { 1: parCard(CHINGGIS, { 11: 4, 17: 4 }) }, u_enkh: { 1: parCard(CHINGGIS, { 11: 4 }) },
    },
  },
  ...extra,
});

// ---- V1's model beside the rule ----

const inOrder = (list) => [...list].sort((a, b) => (tnDayMs(a.startDate) ?? 0) - (tnDayMs(b.startDate) ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const unplayed = (tn) => ({ ...tn, ...(tn.sp ? { sp: { ...tn.sp, scores: {} } } : {}), ...(tn.mp ? { mp: { ...tn.mp, matches: {} } } : {}) });
/**
 * The tournaments as V1's model is handed them here, so that the two can be
 * held together where they mean the same: in the order they began, for V1
 * names the first low round it meets; and those still to come without what
 * was played, for V1 counts what it finds on them.
 */
const forV1 = (list, now) => inOrder(list).map(tn => (tnState(tn, now) === 'upcoming' ? unplayed(tn) : tn));

const sideOf = (team) => [team.name, team.short, team.color, team.logo, team.points];
/** A row of V1's wall, and a champion of the rule's, written the same way. */
const fromV1 = (row) => ({
  id: row.id, name: row.name, startDate: row.startDate, endDate: row.endDate, venue: row.venue, logo: row.logo,
  ...(row.kind === 'ryder' ? { kind: 'cup', a: sideOf(row.teams.a), b: sideOf(row.teams.b), winner: row.teams.winner }
    : row.kind === 'singles' ? { kind: 'singles', leaders: row.leaders.map(r => [r.name, r.points]) }
      : { kind: 'board', points: row.points, divisions: row.divisions.map(d => [d.division, d.winners.map(w => [w.pid, w.name, w.total]), d.tied]) }),
});
const fromRule = (row) => ({
  id: row.id, name: row.name, startDate: row.startDate, endDate: row.endDate, venue: row.venue, logo: row.logo,
  ...(row.kind === 'cup' ? { kind: 'cup', a: sideOf(row.teams.a), b: sideOf(row.teams.b), winner: row.winner }
    : row.kind === 'singles' ? { kind: 'singles', leaders: row.leaders.map(r => [r.name, r.points]) }
      : { kind: 'board', points: row.points, divisions: row.segments.map(s => [s.division, s.won.map(w => [w.pid, w.name, w.total]), s.won.length]) }),
});
const FIGURES = ['year', 'tournaments', 'live', 'upcoming', 'finished', 'players', 'rounds', 'matches', 'lowRound', 'byFormat'];
const figures = (s) => Object.fromEntries(FIGURES.map(key => [key, s[key]]));

// What was held to V1's so far: a check that holds nothing is no check.
const tally = { champions: 0, courses: 0, lowRounds: 0, people: 0 };

/** Holds the rule to V1's model for every season of a list at one moment; says how many seasons were held. */
function beside(name, list, now) {
  const handed = forV1(list, now);
  const stateOf = (tn) => tnState(tn, now);
  assert.deepEqual(seasons(list), v1.seasonYears(list), name);
  assert.equal(seasonNow(list, now), v1.defaultSeasonYear(list, now), name);
  // Match play with nothing drawn has the board its record holds: the one place a champion is not V1's (tried further down).
  const ownBoard = new Set(list.filter(tn => tnKind(tn) !== 'stroke' && resultsKind(tn) === 'board').map(tn => tn.id));
  const years = [undefined, 1999, ...seasons(list)];
  for (const year of years) {
    const at = `${name}: ${year ?? 'the season a page opens on'}, at ${stamp(now)}`;
    const mine = season(list, { year, now });
    assert.deepEqual(figures(mine), figures(v1.seasonStats(handed, { year, now, stateOf })), at);
    const wall = v1.championsWall(list, { now, stateOf }).filter(row => row.year === mine.year).map(fromV1);
    assert.deepEqual(mine.champions.filter(row => !ownBoard.has(row.id)).map(fromRule), wall, `${at}: the champions`);

    const fell = seasonHoles(list, { year, now });
    const theirs = v1.holeStats(handed, { year, now }).filter(course => course.cards > 0);
    assert.equal(fell.year, mine.year, at);
    assert.deepEqual(fell.courses, theirs, `${at}: the holes`);
    // What V1's page adds up from its model (src/public-home.js: holesBlockHTML).
    for (const key of ['cards', 'eagles', 'birdies']) assert.equal(fell[key], theirs.reduce((n, course) => n + course[key], 0), `${at}: ${key}`);
    const top = theirs.flatMap(course => (course.best ? [{ ...course.best, course: course.course, name: course.name }] : []))
      .sort((a, b) => (b.birdies + b.eagles) - (a.birdies + a.eagles))[0] ?? null;
    assert.deepEqual(fell.best, top, `${at}: the best hole of all`);
    tally.champions += wall.length;
    tally.courses += theirs.length;
    tally.lowRounds += mine.lowRound ? 1 : 0;
    tally.people += mine.players;
  }
  return years.length;
}

const MOMENTS = [
  day('2025-01-01'), day('2025-09-13') + 10 * HOUR, day('2026-01-01'), day('2026-06-06') + 10 * HOUR, day('2026-07-11') + 9 * HOUR,
  day('2026-07-18') + 10 * HOUR, day('2026-08-21') + 15 * HOUR, day('2026-08-22') + 10 * HOUR, day('2026-08-23'), day('2026-09-05') + 14 * HOUR,
  day('2026-09-06') + 15 * HOUR, NOW, day('2026-10-10') + 9 * HOUR, day('2027-01-02'), day('2027-06-01') + 9 * HOUR, day('2027-06-03'), day('2030-01-01'),
];

test('the seasons, a season’s figures, its champions and its holes are V1’s — on the tournaments V1’s own test is made of, at every moment', () => {
  let held = 0;
  for (const now of MOMENTS) held += beside('V1’s own', V1_SET(), now);
  assert.equal(held, MOMENTS.length * 5);
});

test('… and on every record of the zoo by itself, at the moments its state turns on', () => {
  let held = 0;
  for (const [name, tn] of ZOO) for (const now of momentsOf(tn)) held += beside(name, [tn], now);
  assert.ok(held > 1000, `${held} seasons were held to V1’s`);
});

test('… and on all of them as one club’s years, with the summer worked out below and a second course', () => {
  let held = 0;
  const years = [...ZOO_YEARS(), ...SUMMER().map(tn => ({ ...tn, id: `s_${tn.id}` })), RIVER(), RIVER({ id: 't_river2', startDate: '2027-05-15' })];
  assert.equal(new Set(years.map(tn => tn.id)).size, years.length, 'every tournament has an id of its own');
  const before = { ...tally };
  for (const now of MOMENTS) held += beside('the zoo’s years', years, now);
  assert.equal(held, MOMENTS.length * 5);
  // And what was held was something: champions, courses with cards, low rounds, people.
  const counted = Object.fromEntries(Object.keys(tally).map(key => [key, tally[key] - before[key]]));
  assert.ok(counted.champions > 300 && counted.courses > 40 && counted.lowRounds > 20 && counted.people > 200, JSON.stringify(counted));
  // Handed over in another order, they say the same.
  const turned = [...years].reverse();
  for (const now of [MOMENTS[5], NOW]) {
    for (const year of seasons(years)) {
      assert.deepEqual(season(turned, { year, now }), season(years, { year, now }), `${year} at ${stamp(now)}`);
      assert.deepEqual(seasonHoles(turned, { year, now }), seasonHoles(years, { year, now }), `${year} at ${stamp(now)}`);
    }
  }
});

// ---- Where it parts from V1's model, on purpose ----

test('a season is the year of the first day, read as a day — V1 reads the first four letters of whatever stands there', () => {
  const on = (startDate) => OPEN({ startDate, endDate: '', scores: ALL_IN() });
  for (const [startDate, mine, theirs] of [
    ['2026-08-21', 2026, 2026], ['2025-12-31', 2025, 2025], ['2027-01-01', 2027, 2027],
    // No such month, and words after the year: no day, so no season. The list reads these as still to come.
    ['2026-13-45', null, 2026], ['2026 оны намар', null, 2026], ['2026-08-21, 09:00', null, 2026],
    ['намар', null, null], ['', null, null], [undefined, null, null],
    // A day is a day, however long ago: the list files it under its year too. V1 leaves out a year up to 1900.
    ['1850-06-01', 1850, null],
  ]) {
    assert.equal(seasonOf(on(startDate)), mine, String(startDate));
    assert.equal(v1.tnYear(on(startDate)), theirs, String(startDate));
    if (mine === null) assert.equal(tnState(on(startDate), NOW), 'upcoming', String(startDate));
  }
  assert.equal(seasonOf(null), null);
  assert.equal(seasonOf({}), null);
  // What is in no season is in no season's numbers; V1 counts it in the year its first letters name.
  const stray = [on('2026-13-45')];
  assert.deepEqual(seasons(stray), []);
  assert.deepEqual(v1.seasonYears(stray), [2026]);
  assert.equal(season(stray, { year: 2026, now: NOW }).tournaments, 0);
  assert.equal(v1.seasonStats(stray, { year: 2026, now: NOW }).tournaments, 1);
  assert.equal(seasonHoles(stray, { year: 2026, now: NOW }).cards, 0);
});

test('a tournament still to come counts as a tournament, under its format, and its people count; nothing left on its record does — V1 counts the rounds and matches it finds there', () => {
  // Next year's Open, made as a copy of this year's with the cards still on it.
  const next = season(V1_SET(), { year: 2027, now: NOW });
  assert.deepEqual(figures(next), {
    year: 2027, tournaments: 1, live: 0, upcoming: 1, finished: 0, players: 5, rounds: 0, matches: 0, lowRound: null,
    byFormat: { stroke: 1, stableford: 0, team: 0, ryder: 0, match: 0 },
  });
  assert.deepEqual(next.champions, []);
  assert.deepEqual(seasonHoles(V1_SET(), { year: 2027, now: NOW }), { year: 2027, cards: 0, eagles: 0, birdies: 0, best: null, courses: [] });
  const theirs = v1.seasonStats(V1_SET(), { year: 2027, now: NOW });
  assert.deepEqual([theirs.upcoming, theirs.rounds, theirs.lowRound?.tnId, theirs.eagles, theirs.birdies], [1, 8, 'next', 1, 23]);
  assert.equal(v1.holeStats(V1_SET(), { year: 2027, now: NOW })[0].cards, 9);

  // A cup with its matches played, read on the morning before its first day, and one an admin stored as still to come.
  const before = day('2026-09-05') - HOUR;
  const cup = season([CUP_OVER()], { now: before });
  assert.deepEqual([cup.upcoming, cup.players, cup.matches, cup.byFormat.ryder, cup.champions.length], [1, 4, 0, 1, 0]);
  assert.equal(v1.seasonStats([CUP_OVER()], { now: before }).matches, 4);
  const stored = [OPEN({ status: 'upcoming', scores: ALL_IN() })];
  assert.deepEqual(figures(season(stored, { now: NOW })), {
    year: 2026, tournaments: 1, live: 0, upcoming: 1, finished: 0, players: 4, rounds: 0, matches: 0, lowRound: null,
    byFormat: { stroke: 1, stableford: 0, team: 0, ryder: 0, match: 0 },
  });
  assert.equal(seasonHoles(stored, { now: NOW }).cards, 0);
  assert.equal(v1.seasonStats(stored, { now: NOW, stateOf: (tn) => tnState(tn, NOW) }).rounds, 8);
  // Once it is being played, everything on it counts.
  const begun = season([OPEN({ status: 'live', scores: ALL_IN() })], { now: NOW });
  assert.deepEqual([begun.live, begun.rounds, begun.lowRound.gross], [1, 8, 69]);
});

test('the champions name what a tournament’s own row names: match play with nothing drawn has the board its record holds — V1 goes by the format alone, and names nobody', () => {
  // A cup set up over two rounds at Sky with nothing drawn, and the cards of the Open on its record.
  const tn = { ...CUP_EMPTY(), course: 'sky', rounds: 2, sp: OPEN({ scores: ALL_IN() }).sp };
  assert.equal(tnKind(tn), 'ryder');
  assert.equal(resultsKind(tn), 'board');
  const s = season([tn], { now: NOW });
  assert.equal(s.champions.length, 1);
  const [row] = s.champions;
  assert.deepEqual([row.id, row.kind, row.points, row.team], ['t_cup', 'board', false, false]);
  assert.deepEqual(row.segments.map(seg => [seg.division, seg.won.map(e => e.name), seg.total]), [[null, ['Ганболд Бат'], -5]]);
  // Counted under its format, with no round of it and no match.
  assert.deepEqual([s.byFormat, s.rounds, s.matches, s.lowRound], [{ stroke: 0, stableford: 0, team: 0, ryder: 1, match: 0 }, 0, 0, null]);
  assert.equal(seasonHoles([tn], { now: NOW }).cards, 0);
  assert.deepEqual(v1.championsWall([tn], { now: NOW }), []);

  // Every tournament of the zoo that is over: a champion's board is the list's own reading of it, and a cup's
  // winner the side the list has ahead.
  const years = ZOO_YEARS();
  let boards = 0;
  let cups = 0;
  for (const year of seasons(years)) {
    const { champions } = season(years, { year, now: day('2030-01-01') });
    for (const tn of years.filter(t => seasonOf(t) === year && tnState(t, day('2030-01-01')) === 'final')) {
      const named = champions.find(c => c.id === tn.id);
      const read = tnResult(tn, 'final');
      if (!read) { if (named) assert.equal(named.kind, 'singles', tn.id); continue; }
      if (read.kind === 'board') {
        assert.deepEqual([named.kind, named.points, named.segments], ['board', read.points, read.segments], tn.id);
        boards++;
      } else if (named) {
        assert.deepEqual([named.kind, named.winner, named.teams.a.short, named.teams.a.points, named.teams.b.short, named.teams.b.points],
          ['cup', read.ahead, read.a.name, read.a.points, read.b.name, read.b.points], tn.id);
        cups++;
      } else {
        assert.equal(tnResults(tn, 'final', { now: day('2030-01-01') }).played, 0, `${tn.id}: a cup nobody has decided a match of`);
      }
    }
  }
  assert.ok(boards >= 15 && cups >= 5, `${boards} boards and ${cups} cups`);
});

// A Scramble of two pairs: a guest in the first, and in the second a member whose line is kept under another key.
const GUESTS = () => ({
  id: 't_guests', name: 'Guest Day', format: 'scramble', course: 'sky', rounds: 1, spTeamSize: 2, startDate: '2026-07-25',
  sp: {
    players: {
      'p_7+u_gan': { kind: 'team', name: 'Ганболд / Гэрэл', members: { u_gan: true, p_7: true } },
      'p_2+u_old': { kind: 'team', name: 'Тэмүүлэн / Цэнд', members: { p_2: true, u_old: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' },
      p_7: { name: 'Зочин Гэрэл' },
      p_2: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_old: { name: 'Цэнд Болд' },
    },
    scores: { 'p_7+u_gan': { 1: card(-2) }, 'p_2+u_old': { 1: card(1) } },
  },
});

test('a person is counted once: a team’s member by the line the roster holds for them — V1 counts a guest in a team, and a member kept under another key, a second time', () => {
  assert.equal(season([GUESTS()], { now: NOW }).players, 4);
  assert.equal(v1.seasonStats([GUESTS()], { now: NOW }).players, 6);
  // With the Open and the cup: Ганболд and Тэмүүлэн play in all three — «p_2» is the member u_tem — and each has two more.
  assert.equal(season([GUESTS(), OPEN(), CUP_OVER()], { now: NOW }).players, 4 + 2 + 2);
  // A member of a team the roster has no line for is counted by the key the team names them by, and a team is nobody.
  const stale = GUESTS();
  delete stale.sp.players.u_old;
  assert.equal(season([stale], { now: NOW }).players, 4);
  delete stale.sp.players.p_7;
  assert.equal(season([stale, { ...OPEN(), sp: { players: { p_7: { name: 'Another Guest' } } } }], { now: NOW }).players, 5);
});

test('of rounds level on the lowest score the earliest is named, however the tournaments are handed over — V1 names the first it meets', () => {
  // Two tournaments with a 69 in each; the later one is handed over first.
  const august = OPEN({ scores: ALL_IN() });
  const may = OPEN({ id: 't_may', name: 'May Medal', rounds: 1, startDate: '2026-05-09', endDate: '2026-05-09', scores: { u_enkh: { 1: card(-3) }, u_gan: { 1: card(0) } } });
  const low = { name: 'Энхжин Сараа', gross: 69, toPar: -3, round: 1, tnId: 't_may', tnName: 'May Medal', tied: 4 };
  assert.deepEqual(season([august, may], { now: NOW }).lowRound, low);
  assert.deepEqual(season([may, august], { now: NOW }).lowRound, low);
  assert.equal(v1.seasonStats([august, may], { now: NOW }).lowRound.tnId, 't_open');
  assert.equal(v1.seasonStats([may, august], { now: NOW }).lowRound.tnId, 't_may');
  // The day decides before the id does: the earlier tournament is the earlier one under the later id too.
  const spring = { ...may, id: 't_zz' };
  assert.deepEqual(season([august, spring], { now: NOW }).lowRound, { ...low, tnId: 't_zz' });
  assert.deepEqual(season([spring, august], { now: NOW }).lowRound, { ...low, tnId: 't_zz' });
  // Begun on one day: the one whose id stands first. In one tournament: the earlier round, then the line that stands first.
  const twin = OPEN({ id: 't_a', name: 'Twin', scores: { p_guest: { 2: card(-3) }, u_tem: { 2: card(-3) }, u_gan: { 1: card(0) } } });
  assert.deepEqual(season([august, twin], { now: NOW }).lowRound, { name: 'Тэмүүлэн Дорж', gross: 69, toPar: -3, round: 2, tnId: 't_a', tnName: 'Twin', tied: 5 });
  assert.deepEqual(season([august], { now: NOW }).lowRound, { name: 'Тэмүүлэн Дорж', gross: 69, toPar: -3, round: 1, tnId: 't_open', tnName: 'UB Open', tied: 3 });
});

test('eagles and birdies are counted in one place, over every card with a hole in — V1’s season tiles count them again over finished rounds of a board’s lines, and the two part', () => {
  assert.equal('eagles' in season(V1_SET(), { now: NOW }), false);
  assert.equal('birdies' in season(V1_SET(), { now: NOW }), false);
  // A Four-Ball: the members hold the cards, and the pairs on the board have none.
  const after = day('2026-07-19') + HOUR;
  assert.deepEqual([v1.seasonStats([FOURBALL()], { now: after }).birdies, v1.holeStats([FOURBALL()], { now: after })[0].birdies], [null, 1]);
  assert.deepEqual([seasonHoles([FOURBALL()], { now: after }).birdies, seasonHoles([FOURBALL()], { now: after }).cards], [1, 4]);
  // A round nobody has finished: two birdies in nine holes.
  const nine = [OPEN({ scores: { u_gan: { 1: card(-2, 9) } } })];
  const during = day('2026-08-21') + 12 * HOUR;
  assert.deepEqual([v1.seasonStats(nine, { now: during }).birdies, v1.holeStats(nine, { now: during })[0].birdies], [null, 2]);
  assert.deepEqual([season(nine, { now: during }).rounds, seasonHoles(nine, { now: during }).birdies], [0, 2]);
});

test('a course is the registry’s own, the one the cards were read against, and one nobody has a card on is left out — V1 names it by the record’s first word for it, and keeps a course with no card', () => {
  // The same course twice: once picked from the list, once typed as the venue under a course the registry does not hold.
  const picked = OPEN({ scores: ALL_IN() });
  const typed = OPEN({ id: 't_typed', course: 'bogd', venue: 'Mt. Bogd Golf Club', scores: ALL_IN() });
  const fell = seasonHoles([picked, typed], { now: NOW });
  assert.deepEqual(fell.courses.map(c => [c.course, c.name, c.cards, c.birdies]), [['sky', 'Sky Resort Golf Club', 16, 22]]);
  assert.deepEqual(v1.holeStats([picked, typed], { now: NOW }).map(c => [c.course, c.name, c.cards, c.birdies]),
    [['bogd', 'Mt. Bogd Golf Club', 8, 11], ['sky', 'Sky Resort Golf Club', 8, 11]]);
  // A venue alone, where it is a name the registry knows.
  assert.deepEqual(seasonHoles([OPEN({ course: '', venue: 'Riverside', scores: { u_gan: { 1: parCard(CHINGGIS, { 11: 4 }) } } })], { now: NOW }).courses.map(c => [c.course, c.name, c.cards, c.birdies]),
    [['chinggis', 'Chinggis Khaan Golf Course', 1, 1]]);
  // A course and a venue that name two of the registry's courses: the course's, whose pars the cards are read against.
  assert.deepEqual(seasonHoles([OPEN({ venue: 'Chinggis Khaan Golf Course', scores: ALL_IN() })], { now: NOW }).courses.map(c => [c.course, c.name, c.cards, c.birdies]),
    [['sky', 'Sky Resort Golf Club', 8, 11]]);
  // Nobody has a card: no course. V1 has one, with nothing on it.
  const bare = [OPEN({ scores: {} })];
  assert.deepEqual(seasonHoles(bare, { now: NOW }).courses, []);
  assert.deepEqual(v1.holeStats(bare, { now: NOW }).map(c => [c.course, c.cards]), [['sky', 0]]);
});

test('the totals over the courses and the best hole of them all are worked out in the rule — V1 leaves them to its page', () => {
  const fell = seasonHoles([OPEN({ scores: ALL_IN() }), RIVER()], { now: NOW });
  assert.deepEqual(fell.courses.map(c => [c.course, c.cards, c.eagles, c.birdies, c.best.hole]), [['sky', 8, 0, 11, 1], ['chinggis', 3, 1, 4, 11]]);
  assert.deepEqual([fell.cards, fell.eagles, fell.birdies], [11, 1, 15]);
  assert.deepEqual(fell.best, { course: 'sky', name: 'Sky Resort Golf Club', hole: 1, par: 5, eagles: 0, birdies: 4 });
  // V1's model hands back the courses, and nothing over them.
  assert.equal(Array.isArray(v1.holeStats([RIVER()], { now: NOW })), true);
  // Two holes level on two courses: the one on the course that stands first — the one with more cards.
  const three = OPEN({ rounds: 1, endDate: '2026-08-21', scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } } });
  const level = seasonHoles([three, RIVER()], { now: NOW });
  assert.deepEqual(level.courses.map(c => [c.course, c.cards, c.best.hole, c.best.birdies + c.best.eagles]), [['sky', 4, 1, 3], ['chinggis', 3, 11, 3]]);
  assert.equal(level.best.course, 'sky');
  const more = RIVER();
  more.sp.players.p_guest = FIELD().p_guest;
  more.sp.players.u_smith = { name: 'John Smith', userId: 'u_smith' };
  more.sp.scores.p_guest = { 1: parCard(CHINGGIS) };
  more.sp.scores.u_smith = { 1: parCard(CHINGGIS) };
  const turned = seasonHoles([three, more], { now: NOW });
  assert.deepEqual(turned.courses.map(c => [c.course, c.cards]), [['chinggis', 5], ['sky', 4]]);
  assert.deepEqual(turned.best, { course: 'chinggis', name: 'Chinggis Khaan Golf Course', hole: 11, par: 5, eagles: 0, birdies: 3 });
  // The best hole is the best wherever it is: on the course that stands second, where it has more.
  const SKY = coursePars('sky');
  const sky = (...cards) => OPEN({ rounds: 1, endDate: '2026-08-21', scores: Object.fromEntries(['u_gan', 'u_tem', 'u_enkh', 'p_guest'].map((pid, i) => [pid, { 1: cards[i] }])) });
  const river = (...cards) => RIVER({ sp: { players: RIVER().sp.players, scores: Object.fromEntries(['u_gan', 'u_tem', 'u_enkh'].map((pid, i) => [pid, { 1: cards[i] }])) } });
  const second = seasonHoles([sky(card(-1), card(-1), card(0), card(4)), RIVER()], { now: NOW });
  assert.deepEqual(second.courses.map(c => [c.course, c.cards, c.best.hole, c.best.birdies + c.best.eagles]), [['sky', 4, 1, 2], ['chinggis', 3, 11, 3]]);
  assert.deepEqual(second.best, { course: 'chinggis', name: 'Chinggis Khaan Golf Course', hole: 11, par: 5, eagles: 0, birdies: 3 });
  // Eagles and birdies together decide it, over the courses as on one: two eagles and a birdie are more than two birdies …
  const eagles = seasonHoles([sky(card(-1), card(-1), card(0), card(4)), river(parCard(CHINGGIS, { 5: 3 }), parCard(CHINGGIS, { 5: 3 }), parCard(CHINGGIS, { 5: 4 }))], { now: NOW });
  assert.deepEqual(eagles.best, { course: 'chinggis', name: 'Chinggis Khaan Golf Course', hole: 5, par: 5, eagles: 2, birdies: 1 });
  // … and an eagle and a birdie are as many as two birdies: level, so the hole of the course that stands first.
  const both = seasonHoles([sky(parCard(SKY, { 1: 3 }), parCard(SKY, { 1: 4 }), parCard(SKY), parCard(SKY)), river(parCard(CHINGGIS, { 11: 4 }), parCard(CHINGGIS, { 11: 4 }), parCard(CHINGGIS))], { now: NOW });
  assert.deepEqual(both.courses.map(c => [c.course, c.best.hole, c.best.eagles, c.best.birdies]), [['sky', 1, 1, 1], ['chinggis', 11, 0, 2]]);
  assert.deepEqual(both.best, { course: 'sky', name: 'Sky Resort Golf Club', hole: 1, par: 5, eagles: 1, birdies: 1 });
});

test('what stands level is put in order by the letters’ own numbers — V1 asks the browser, which goes by the language it is set to', () => {
  // Two that ended on one day: the later id first. «a» stands after «B» by the letters' numbers, and before it in a dictionary.
  const pair = [OPEN({ id: 'B_open', scores: ALL_IN() }), OPEN({ id: 'a_open', scores: ALL_IN() })];
  assert.deepEqual(season(pair, { now: NOW }).champions.map(c => c.id), ['a_open', 'B_open']);
  assert.deepEqual(season([...pair].reverse(), { now: NOW }).champions.map(c => c.id), ['a_open', 'B_open']);
  assert.deepEqual(v1.championsWall(pair, { now: NOW }).map(c => c.id), ['B_open', 'a_open']);
  // Two courses with as many cards: by name.
  const fell = seasonHoles([RIVER(), OPEN({ rounds: 1, endDate: '2026-08-21', scores: { u_gan: { 1: card(0) }, u_tem: { 1: card(0) }, u_enkh: { 1: card(0) } } })], { now: NOW });
  assert.deepEqual(fell.courses.map(c => [c.name, c.cards]), [['Chinggis Khaan Golf Course', 3], ['Sky Resort Golf Club', 3]]);
  // … whichever of the two was played on first.
  const april = OPEN({ id: 't_april', rounds: 1, startDate: '2026-04-21', endDate: '2026-04-21', scores: { u_gan: { 1: card(0) }, u_tem: { 1: card(0) }, u_enkh: { 1: card(0) } } });
  assert.deepEqual(seasonHoles([april, RIVER()], { now: NOW }).courses.map(c => [c.name, c.cards]), [['Chinggis Khaan Golf Course', 3], ['Sky Resort Golf Club', 3]]);
});

// ---- Worked out by hand ----

test('which seasons there are, and the one a page opens on: this year when it has a tournament, else the latest there is, else this year', () => {
  assert.deepEqual(seasons(V1_SET()), [2027, 2026, 2025]);
  assert.equal(seasonNow(V1_SET(), NOW), 2026);
  assert.equal(seasonNow([SPRING_2025()], NOW), 2025);
  assert.equal(seasonNow([SPRING_2025(), JCI({ id: 'next', startDate: '2027-06-01' })], NOW), 2027);
  assert.equal(seasonNow([], NOW), 2026);
  assert.equal(seasonNow([JCI({ status: 'deleted' })], day('2031-03-01')), 2031);
  for (const none of [null, undefined, 'tournaments', 7, {}, { 0: JCI() }]) {
    assert.deepEqual(seasons(none), []);
    assert.equal(seasonNow(none, NOW), 2026);
  }
  // A year asked for that is no year is the one a page opens on.
  for (const year of [undefined, null, '2026', 2026.5, NaN, Infinity, [2026]]) assert.equal(season(V1_SET(), { year, now: NOW }).year, 2026, String(year));
  for (const year of [undefined, null, '2025', 0.5]) assert.equal(seasonHoles(V1_SET(), { year, now: NOW }).year, 2026, String(year));
  assert.equal(season(V1_SET(), { year: 2025, now: NOW }).year, 2025);
  assert.deepEqual(SEASON_FORMATS, ['stroke', 'stableford', 'team', 'ryder', 'match']);
});

test('a season with nothing in it: no tournament, nobody, no round, no champion, no course', () => {
  const empty = {
    year: 2026, tournaments: 0, live: 0, upcoming: 0, finished: 0, players: 0, rounds: 0, matches: 0, lowRound: null,
    byFormat: { stroke: 0, stableford: 0, team: 0, ryder: 0, match: 0 }, champions: [],
  };
  assert.deepEqual(season([], { now: NOW }), empty);
  assert.deepEqual(season(V1_SET(), { year: 1999, now: NOW }), { ...empty, year: 1999 });
  assert.deepEqual(seasonHoles([], { now: NOW }), { year: 2026, cards: 0, eagles: 0, birdies: 0, best: null, courses: [] });
  assert.deepEqual(Object.keys(season([], { now: NOW }).byFormat), SEASON_FORMATS);
});

test('V1’s own season, by hand: five tournaments, nine people, sixteen rounds, five matches, a 71 shot twice', () => {
  const s = season(V1_SET(), { now: NOW });
  // The Open, the cup, the draw, the hidden one and the one nobody scored; not next year's, and not the deleted one.
  assert.deepEqual(figures(s), {
    year: 2026, tournaments: 5, live: 0, upcoming: 0, finished: 5,
    // u1 u2 u3 Дорж u5 from the two fields; u7 u8 from the cup, whose «p2» is u2; u9 u10 from the draw.
    players: 9,
    // Four finish both rounds in each of the two fields; the one who withdrew finished none.
    rounds: 16,
    // Three in the cup, two in the draw.
    matches: 5,
    // Болд's 71 stands in both fields: the hidden one was played in June, the Open in September.
    lowRound: { name: 'Болд', gross: 71, toPar: -1, round: 1, tnId: 'hidden', tnName: 'Hidden Open', tied: 2 },
    byFormat: { stroke: 3, stableford: 0, team: 0, ryder: 1, match: 1 },
  });
  // The latest first; a field nobody scored has nobody to name.
  assert.deepEqual(s.champions.map(c => [c.id, c.kind]), [['tn1', 'board'], ['mcup', 'cup'], ['draw', 'singles'], ['hidden', 'board']]);
  assert.deepEqual(s.champions[0].segments.map(seg => [seg.division, seg.won.map(e => [e.pid, e.name]), seg.total]), [[null, [['u2', 'Болд']], -1]]);
  assert.deepEqual([s.champions[1].teams.a.short, s.champions[1].teams.a.points, s.champions[1].teams.b.short, s.champions[1].teams.b.points, s.champions[1].winner, s.champions[1].byPlayoff],
    ['ALTAI', 2.5, 'WELLCOM', 0.5, 'a', false]);
  assert.deepEqual(s.champions[2].leaders, [{ pid: 'u1', name: 'Ганбат', points: 2, userId: null }]);
  // The year before: a board from the sheet days, three level in front.
  const before = season(V1_SET(), { year: 2025, now: NOW });
  assert.deepEqual(figures(before), {
    year: 2025, tournaments: 1, live: 0, upcoming: 0, finished: 1, players: 4, rounds: 0, matches: 0, lowRound: null,
    byFormat: { stroke: 1, stableford: 0, team: 0, ryder: 0, match: 0 },
  });
  assert.deepEqual(before.champions.map(c => [c.id, c.segments[0].won.map(e => e.name), c.segments[0].total]), [['old', ['Ганбат', 'Наран', 'Сүхээ'], -2]]);
});

test('V1’s own holes, by hand: on Sky’s first, a par five, one eagle and five birdies in nine cards', () => {
  const fell = seasonHoles([JCI()], { now: NOW });
  assert.equal(fell.courses.length, 1);
  const [sky] = fell.courses;
  // Two rounds each for four, and the nine holes of the one who withdrew.
  assert.deepEqual([sky.course, sky.name, sky.cards, sky.eagles, sky.birdies], ['sky', 'Sky Resort Golf Club', 9, 1, 23]);
  assert.deepEqual(sky.holes.length, 18);
  // Fours all round: a birdie on each par five, but for Болд's three on the first.
  assert.deepEqual(sky.holes[0], { hole: 1, par: 5, eagles: 1, birdies: 5 });
  for (const hole of [5, 12, 18]) assert.deepEqual(sky.holes[hole - 1], { hole, par: 5, eagles: 0, birdies: 6 });
  for (const hole of [2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17]) assert.deepEqual([sky.holes[hole - 1].eagles, sky.holes[hole - 1].birdies], [0, 0], `hole ${hole}`);
  // Six on the first with the eagle, six on three more: the lowest number.
  assert.deepEqual(sky.best, { hole: 1, par: 5, eagles: 1, birdies: 5 });
  assert.deepEqual(fell.best, { course: 'sky', name: 'Sky Resort Golf Club', hole: 1, par: 5, eagles: 1, birdies: 5 });
  const whole = seasonHoles(V1_SET(), { now: NOW });
  assert.deepEqual([whole.cards, whole.eagles, whole.birdies, whole.courses.length], [18, 2, 46, 1]);
  assert.deepEqual(seasonHoles(V1_SET(), { year: 2025, now: NOW }).courses, []);
});

test('a summer by hand: a draw, a Scramble, a Four-Ball, stroke play and a cup', () => {
  const s = season(SUMMER(), { now: NOW });
  assert.deepEqual(figures(s), {
    year: 2026, tournaments: 5, live: 0, upcoming: 0, finished: 5,
    // Ганболд, Тэмүүлэн, Энхжин and the guest John Smith in the Open and the draw; the member John Smith in the two
    // team events; A Two and B Two in the cup.
    players: 7,
    // Eight in the Open; the one team of the Scramble that came home; a Four-Ball's pairs have no card of their own.
    rounds: 9,
    // One decided in the draw, four in the cup.
    matches: 5,
    lowRound: { name: 'Ганболд / Тэмүүлэн', gross: 66, toPar: -6, round: 1, tnId: 't_scr', tnName: 'Scramble Day', tied: 1 },
    byFormat: { stroke: 1, stableford: 0, team: 2, ryder: 1, match: 1 },
  });
  assert.deepEqual(s.champions.map(c => [c.id, c.kind]), [['t_cup', 'cup'], ['t_open', 'board'], ['t_fb', 'board'], ['t_scr', 'board'], ['t_draw', 'singles']]);
  const [cup, open, fourball, scramble, draw] = s.champions;
  assert.deepEqual([cup.winner, cup.byPlayoff, cup.teams.a.points, cup.teams.b.points, cup.teams.b.name, cup.name, cup.venue, cup.startDate, cup.endDate, cup.logo],
    ['b', false, 1.5, 2.5, 'Wellcom', 'M Cup', 'Chinggis Khaan Golf Course', '2026-09-05', '2026-09-06', null]);
  assert.deepEqual([open.points, open.team, open.segments.length, open.segments[0].won[0].name, open.segments[0].total], [false, false, 1, 'Ганболд Бат', -5]);
  assert.deepEqual([fourball.team, fourball.segments[0].won.map(e => [e.name, e.memberIds]), fourball.segments[0].total], [true, [['Ганболд / Тэмүүлэн', ['u_gan', 'u_tem']]], -1]);
  assert.deepEqual([scramble.team, scramble.segments[0].won[0].name, scramble.segments[0].total], [true, 'Ганболд / Тэмүүлэн', -6]);
  assert.deepEqual(draw.leaders, [{ pid: 'p_guest', name: 'John Smith', points: 1, userId: null }]);

  const fell = seasonHoles(SUMMER(), { now: NOW });
  // Eight cards in the Open, the two teams' in the Scramble, the four members' in the Four-Ball.
  assert.deepEqual([fell.cards, fell.eagles, fell.birdies, fell.courses.length], [14, 0, 22, 1]);
  assert.deepEqual(fell.courses[0].holes.slice(0, 7).map(h => h.birdies), [7, 6, 5, 2, 1, 1, 0]);
  assert.deepEqual(fell.best, { course: 'sky', name: 'Sky Resort Golf Club', hole: 1, par: 5, eagles: 0, birdies: 7 });

  // The autumn before: three lines of a sheet, the first of them in front.
  const before = season(SUMMER(), { year: 2025, now: NOW });
  assert.deepEqual([before.tournaments, before.finished, before.players, before.rounds, before.lowRound], [1, 1, 3, 0, null]);
  assert.deepEqual(before.champions.map(c => [c.id, c.kind, c.segments[0].won.map(e => e.name), c.segments[0].total]), [['t_sheet', 'board', ['Бат Ганболд'], -4]]);
});

test('the same summer on the morning of the Four-Ball: two over, one being played, two to come', () => {
  const now = day('2026-07-18') + 10 * HOUR;
  const s = season(SUMMER(), { now });
  assert.deepEqual(figures(s), {
    year: 2026, tournaments: 5, live: 1, upcoming: 2, finished: 2,
    // Those entered in what is still to come are counted.
    players: 7,
    rounds: 1,
    matches: 1,
    lowRound: { name: 'Ганболд / Тэмүүлэн', gross: 66, toPar: -6, round: 1, tnId: 't_scr', tnName: 'Scramble Day', tied: 1 },
    byFormat: { stroke: 1, stableford: 0, team: 2, ryder: 1, match: 1 },
  });
  assert.deepEqual(s.champions.map(c => c.id), ['t_scr', 't_draw']);
  const fell = seasonHoles(SUMMER(), { now });
  assert.deepEqual([fell.cards, fell.birdies, fell.courses[0].holes[0].birdies], [6, 11, 3]);
});

test('who is one person: a member by their id, a guest by their name, anybody else by their key', () => {
  const people = (...rosters) => season(rosters.map((players, i) => ({ id: `t${i}`, format: 'stroke', startDate: '2026-05-01', sp: { players } })), { now: NOW }).players;
  // A member under their own key, and under another with the id on the line.
  assert.equal(people({ u1: { name: 'Бат Болд' } }, { u1: { name: 'Б. Болд' } }, { p_3: { name: 'Болд', userId: 'u1' } }), 1);
  // A guest by name, however it is written; a guest of one word by that word.
  assert.equal(people({ p_1: { name: 'John Smith' } }, { p_8: { name: 'smith, JOHN' } }, { p_2: { name: 'Smith  John' } }), 1);
  assert.equal(people({ p_1: { name: 'Дорж' } }, { p_2: { name: ' дорж ' } }, { p_3: { name: 'Доржоо' } }), 2);
  // A guest with no name, and a line under any other key, by the key.
  assert.equal(people({ p_1: {}, p_2: { name: '' } }, { p_1: { hcp: 4 }, x9: { name: 'John Smith' } }, { x9: { name: 'Another Name' } }), 3);
  // A member and a guest of the same name are two: a name is not a member.
  assert.equal(people({ u1: { name: 'John Smith' }, p_1: { name: 'John Smith' } }), 2);
  // Match play's roster reads the same way, and a record from the sheet days by its lines: those with a name.
  const cup = { id: 'c', format: 'ryder', startDate: '2026-05-02', mp: { teams: {}, roster: { u1: { name: 'Бат Болд', teamId: 'a' }, p_4: { name: 'John Smith', teamId: 'b' }, p_5: { name: 'Нэмэлт Зочин', userId: 'u7', teamId: 'b' } } } };
  const sheet = { id: 's', startDate: '2026-05-03', entries: [{ name: 'Smith John' }, { name: 'Бат Болд', userId: 'u1' }, { name: 'Шинэ Хүн' }, { name: '' }, { total: 3 }] };
  assert.equal(season([cup], { now: NOW }).players, 3);
  assert.equal(season([sheet], { now: NOW }).players, 3);
  assert.equal(season([cup, sheet, { id: 't', format: 'stroke', startDate: '2026-05-01', sp: { players: { u1: { name: 'Бат Болд' }, u7: { name: 'Нэмэлт Зочин' }, p_1: { name: 'John Smith' } } } }], { now: NOW }).players, 4);
  // «p_» begins a guest's key, and no other key is a guest's: one that only begins with «p», or holds «p_» further on, is the person's own.
  assert.equal(people({ p_1: { name: 'John Smith' } }, { pq1: { name: 'John Smith' } }, { up_1: { name: 'John Smith' } }), 3);
  // A name is never an id: a guest whose name is written as a member's id is spelt is not that member, on a roster or on a sheet.
  assert.equal(people({ u1: { name: 'Бат Болд' }, p_1: { name: 'U1' } }), 2);
  assert.equal(season([{ id: 's', startDate: '2026-05-03', entries: [{ name: 'u1' }, { name: 'Бат Болд', userId: 'u1' }] }], { now: NOW }).players, 2);
  // A roster with anybody on it is who is in the tournament — lines saved beside it are not read — and one with nobody on it leaves the saved lines.
  const beside = (players) => season([{ id: 'b', format: 'stroke', startDate: '2026-05-01', sp: { players }, entries: [{ name: 'Шинэ Хүн' }, { name: 'Өөр Хүн' }] }], { now: NOW }).players;
  assert.deepEqual([beside({ u1: { name: 'Бат Болд' } }), beside({})], [1, 2]);
  // A line that is no record is nobody, and a roster that is a list is no roster — as a record read soundly has them (tournament-record.js).
  assert.equal(people({ u1: { name: 'Бат Болд' }, u2: null, u3: 'x', u4: 7, u5: true, u6: [], u7: ['Бат Болд'] }), 1);
  assert.equal(people([{ name: 'Бат Болд' }, { name: 'John Smith' }]), 0);
  // An id on a line that is no word is no id.
  assert.equal(people({ p_1: { name: 'John Smith', userId: 7 } }, { p_2: { name: 'John Smith', userId: { a: 1 } } }), 1);
  assert.equal(season([{ id: 's', startDate: '2026-05-03', entries: [{ name: 'Smith John', userId: ['u1'] }, { name: 'John Smith', userId: true }] }], { now: NOW }).players, 1);
});

test('the formats: match play in two teams, a draw of singles, and of the rest Stableford, the team formats and stroke play', () => {
  const of = (...list) => season(list.map((tn, i) => ({ ...tn, id: `t${i}`, startDate: '2026-05-01' })), { now: NOW }).byFormat;
  assert.deepEqual(of(OPEN(), OPEN({ spScoring: 'stableford' }), SCRAMBLE(), FOURBALL(), { ...SCRAMBLE(), format: 'foursome' }, CUP_LIVE(), { ...CUP_LIVE(), format: 'match' }, DRAW(), {}),
    { stroke: 2, stableford: 1, team: 3, ryder: 2, match: 1 });
  // A team event played for points is counted under the points, as V1 counts it.
  assert.deepEqual(of({ ...SCRAMBLE(), spScoring: 'stableford' }), { stroke: 0, stableford: 1, team: 0, ryder: 0, match: 0 });
});

test('only a tournament that is over has a champion: a cup with a decided match, a draw with one, a board with somebody in first place', () => {
  const ids = (list, now = NOW) => seasons(list).flatMap(year => season(list, { year, now }).champions.map(c => c.id));
  // Being played: nobody yet. Closed by an admin while its dates are still running: it is over.
  const during = day('2026-09-05') + 14 * HOUR;
  assert.deepEqual(ids([CUP_LIVE()], during), []);
  assert.deepEqual(ids([{ ...CUP_LIVE(), status: 'final' }], during), ['t_cup']);
  assert.deepEqual(ids([OPEN()], day('2026-08-22') + 10 * HOUR), []);
  assert.deepEqual(ids([OPEN()], day('2026-08-23')), ['t_open']);
  // Scored in the app, it is over the moment its last card is in.
  assert.deepEqual(ids([OPEN({ scores: ALL_IN() })], day('2026-08-22') + 10 * HOUR), ['t_open']);
  // Nothing drawn, nothing decided, nobody with a score: nobody to name.
  assert.deepEqual(ids([CUP_EMPTY(), CUP([['s1', {}]], {}, { id: 't_undecided' }), OPEN({ id: 't_blank', scores: {} }), SHEET({ id: 't_nolines', entries: [] })]), []);
  const idle = DRAW();
  idle.mp.matches = { m1: idle.mp.matches.m1 };
  assert.deepEqual(ids([idle]), []);
  // Deleted, it is gone; hidden from the home screen, it stays.
  assert.deepEqual(ids([OPEN({ scores: ALL_IN(), status: 'deleted' }), OPEN({ id: 't_hidden', scores: ALL_IN(), homeHidden: true })]), ['t_hidden']);
});

test('a cup’s champion: the side that took it, by a playoff where the points are level, and nobody where it ended level', () => {
  const row = (tn) => season([tn], { now: NOW }).champions[0];
  const over = row(CUP_OVER());
  assert.deepEqual([over.kind, over.winner, over.byPlayoff], ['cup', 'b', false]);
  assert.deepEqual(over.teams, {
    a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233', logo: null, points: 1.5 },
    b: { name: 'Wellcom', short: 'Wellcom', color: over.teams.b.color, logo: null, points: 2.5 },
  });
  const playedOff = row(CUP_PLAYED_OFF());
  assert.deepEqual([playedOff.winner, playedOff.byPlayoff, playedOff.teams.a.points, playedOff.teams.b.points], ['b', true, 1.5, 1.5]);
  const level = row(CUP_LEVEL());
  assert.deepEqual([level.winner, level.byPlayoff, level.teams.a.points, level.teams.b.points], [null, false, 1.5, 1.5]);
  // Its matches count, the playoff's too once it is decided.
  assert.deepEqual([season([CUP_OVER()], { now: NOW }).matches, season([CUP_LEVEL()], { now: NOW }).matches, season([CUP_PLAYED_OFF()], { now: NOW }).matches], [4, 3, 4]);
});

test('a board’s champions: one segment for each division with somebody in front, everybody level there, and what they stand on', () => {
  const row = (tn) => season([tn], { now: NOW }).champions[0];
  const divided = row(OPEN({ spDivisions: 'gender', scores: ALL_IN() }));
  assert.deepEqual(divided.segments.map(seg => [seg.division, seg.won.map(e => [e.name, e.userId ?? null]), seg.total]),
    [['male', [['Ганболд Бат', 'u_gan']], -5], ['female', [['Энхжин Сараа', 'u_enkh']], 6]]);
  const three = row(OPEN({ rounds: 1, endDate: '2026-08-21', scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } } }));
  assert.deepEqual(three.segments.map(seg => [seg.won.map(e => e.pid), seg.total]), [[['u_gan', 'u_tem', 'u_enkh'], -1]]);
  const points = row(OPEN({ spScoring: 'stableford', scores: ALL_IN() }));
  assert.equal(points.points, true);
  assert.equal(typeof points.segments[0].total, 'number');
  // A division nobody holds a place in has no segment.
  const half = row(OPEN({ spDivisions: 'gender', scores: { u_gan: ALL_IN().u_gan } }));
  assert.deepEqual(half.segments.map(seg => seg.division), ['male']);
  // The mark is the tournament's own picture, where it is one.
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(row(OPEN({ scores: ALL_IN(), logo: png })).logo, png);
  for (const logo of ['https://example.com/logo.png', 'javascript:alert(1)', '', 7, null]) assert.equal(row(OPEN({ scores: ALL_IN(), logo })).logo, null, String(logo));
  // A record with no name, days as they stand, no venue.
  assert.deepEqual((({ id, name, startDate, endDate, venue }) => ({ id, name, startDate, endDate, venue }))(row(SHEET({ name: undefined, venue: undefined, endDate: undefined }))),
    { id: 't_sheet', name: '', startDate: '2025-09-13', endDate: '', venue: '' });
});

test('a draw of singles has those in front, and no winner: everybody level on the most points, each with the member’s id an older line carries', () => {
  const tn = DRAW();
  tn.mp.roster.p_2 = { name: 'Хуучин Гишүүн', userId: 'u_old' };
  tn.mp.roster.p_3 = { name: 'Буруу Мөр', userId: 5 };
  tn.mp.matches = {
    m1: { id: 'm1', number: 1, players: { a: ['p_2'], b: ['u_tem'] }, holes: wonBy('a') },
    m2: { id: 'm2', number: 2, players: { a: ['u_gan'], b: ['p_guest'] }, holes: wonBy('a') },
    m3: { id: 'm3', number: 3, players: { a: ['p_3'], b: ['u_enkh'] }, holes: wonBy('a') },
    m4: { id: 'm4', number: 4, players: { a: ['u_gan'], b: ['u_tem'] }, holes: holes('a') },
  };
  const s = season([tn], { now: NOW });
  assert.equal(s.matches, 3);
  assert.deepEqual(s.champions[0].leaders, [
    { pid: 'p_3', name: 'Буруу Мөр', points: 1, userId: null },
    { pid: 'u_gan', name: 'Ганболд Бат', points: 1, userId: 'u_gan' },
    { pid: 'p_2', name: 'Хуучин Гишүүн', points: 1, userId: 'u_old' },
  ]);
});

test('the holes: a card is a round with a hole in, finished or not; a Four-Ball’s members hold theirs, a Scramble’s teams theirs', () => {
  const of = (tn, now = NOW) => seasonHoles([tn], { now });
  // Stroke play with the second round on the course: four cards of the first, three begun of the second.
  const open = of(OPEN(), day('2026-08-22') + 10 * HOUR);
  assert.deepEqual([open.cards, open.eagles, open.birdies], [7, 0, 8]);
  assert.deepEqual(open.courses[0].holes.slice(0, 4).map(h => h.birdies), [3, 3, 2, 0]);
  // A Four-Ball: four members' cards, none of a pair's. A Scramble: the two teams', none of a member's.
  assert.deepEqual([of(FOURBALL()).cards, of(FOURBALL()).birdies], [4, 1]);
  assert.deepEqual([of(SCRAMBLE()).cards, of(SCRAMBLE()).birdies], [2, 10]);
  // An eagle is two under a hole's par or better; a birdie one under.
  const tn = OPEN({ rounds: 1, scores: { u_gan: { 1: { 1: 2, 4: 1, 5: 3, 8: 2, 12: 4 } }, u_tem: { 1: { 1: 3, 4: 2, 18: 6 } } } });
  const sky = of(tn).courses[0];
  assert.deepEqual([sky.cards, sky.eagles, sky.birdies], [2, 4, 3]);
  assert.deepEqual([1, 4, 5, 8, 12, 18].map(hole => [hole, sky.holes[hole - 1].par, sky.holes[hole - 1].eagles, sky.holes[hole - 1].birdies]),
    [[1, 5, 2, 0], [4, 3, 1, 1], [5, 5, 1, 0], [8, 3, 0, 1], [12, 5, 0, 1], [18, 5, 0, 0]]);
  // Two on the first and two on the fourth: the lowest number.
  assert.deepEqual(sky.best, { hole: 1, par: 5, eagles: 2, birdies: 0 });
  // Cards and no birdie: the course stands, with no best hole.
  const flat = of(OPEN({ rounds: 1, scores: { u_gan: { 1: card(0) }, u_tem: { 1: card(3, 5) } } }));
  assert.deepEqual([flat.cards, flat.birdies, flat.courses[0].best, flat.best], [2, 0, null, null]);
  // A round past those the tournament is played over is not read, and a card of nobody the roster holds is nobody's.
  assert.equal(of(OPEN({ rounds: 1, scores: { u_gan: { 1: card(-1), 2: card(-2) }, u_gone: { 1: card(-3) } } })).birdies, 1);
});

test('the holes: no card where a course has no pars of its own, where a record holds totals alone, and in match play', () => {
  const cards = (...list) => seasonHoles(list, { now: day('2030-01-01') }).cards;
  assert.equal(cards(OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN() })), 0);
  assert.equal(cards(SHEET({ startDate: '2026-09-13' })), 0);
  assert.equal(cards(CUP_OVER(), DRAW()), 0);
  // Stroke play cards left on a cup are not a round of it; a draw left on stroke play changes nothing.
  assert.equal(cards({ ...CUP_LIVE(), sp: OPEN({ scores: ALL_IN() }).sp }), 0);
  assert.equal(cards({ ...OPEN({ scores: ALL_IN() }), mp: CUP_LIVE().mp }), 8);
  // Two tournaments on one course are added up; another year's are not.
  assert.equal(cards(OPEN({ scores: ALL_IN() }), OPEN({ id: 't_second', scores: ALL_IN() }), OPEN({ id: 't_last_year', startDate: '2025-08-21', endDate: '2025-08-22', scores: ALL_IN() })), 16);
});

test('the holes: on a course the registry holds some of the pars of, a hole without one has none, and nothing made there is an eagle or a birdie', () => {
  // No course of the registry is like this today; one entered with fewer than eighteen holes would be. A stand-in,
  // for as long as this test runs.
  COURSE_DATA['Twelve Holes Club'] = { key: 'twelve', par: 48, pars: { 1: 4, 2: 4, 3: 3, 4: 5, 5: 4, 6: 4, 7: 3, 8: 5, 9: 4, 10: 4, 11: 3, 12: 5 } };
  try {
    // A birdie on the first and on the tenth; a two on the thirteenth and a one on the fourteenth, which have no par to be under.
    const tn = OPEN({ course: 'twelve', venue: 'Twelve Holes Club', rounds: 1, endDate: '2026-08-21', scores: { u_gan: { 1: { 1: 3, 2: 4, 10: 3, 11: 3, 13: 2, 14: 1 } } } });
    const fell = seasonHoles([tn], { now: NOW });
    assert.deepEqual(fell.courses.map(c => [c.course, c.name, c.cards, c.eagles, c.birdies]), [['twelve', 'Twelve Holes Club', 1, 0, 2]]);
    assert.deepEqual(fell.courses[0].holes.map(h => h.par), [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 3, 5, null, null, null, null, null, null]);
    assert.deepEqual(fell.courses[0].holes.filter(h => h.birdies || h.eagles).map(h => [h.hole, h.eagles, h.birdies]), [[1, 0, 1], [10, 0, 1]]);
    assert.deepEqual(fell.best, { course: 'twelve', name: 'Twelve Holes Club', hole: 1, par: 4, eagles: 0, birdies: 1 });
  } finally {
    delete COURSE_DATA['Twelve Holes Club'];
  }
  assert.equal(coursePars('twelve'), null);
});

// ---- What it is handed ----

test('what is no tournament in the list is read past, and a list that is none is an empty one', () => {
  const good = [OPEN({ scores: ALL_IN() }), CUP_OVER(), RIVER()];
  // A list is no record, whatever it was given to carry.
  const listed = Object.assign([OPEN({ id: 't_inside' })], { id: 't_list', startDate: '2026-08-21' });
  const mixed = [null, good[0], undefined, 5, 'x', true, [OPEN({ id: 't_listed' })], listed, {}, { id: '', startDate: '2026-08-21' }, { id: 7, startDate: '2026-08-21' },
    good[1], OPEN({ id: 't_deleted', status: 'deleted' }), good[2]];
  assert.deepEqual(season(mixed, { now: NOW }), season(good, { now: NOW }));
  assert.deepEqual(seasonHoles(mixed, { now: NOW }), seasonHoles(good, { now: NOW }));
  assert.deepEqual(seasons(mixed), [2026]);
  for (const none of [null, undefined, 'x', 7, {}, { 0: OPEN() }]) {
    assert.deepEqual(season(none, { now: NOW }), season([], { now: NOW }));
    assert.deepEqual(seasonHoles(none, { now: NOW }), seasonHoles([], { now: NOW }));
  }
  assert.doesNotThrow(() => season(good));
  assert.doesNotThrow(() => seasonHoles(good));
});

test('a record read soundly that holds what it should not stops nothing: it is counted as far as it can be read', () => {
  const read = (tn) => soundTournament(tn);
  const all = (list) => [seasons(list), ...[undefined, ...seasons(list)].flatMap(year => [season(list, { year, now: NOW }), seasonHoles(list, { year, now: NOW })])];
  const JUNK = [null, 0, -1, 2.5, 1e9, '', 'x', 'constructor', '__proto__', true, [], [null], [{ a: 1 }], {}, { 1: 4, x: 'y' }, { length: 1e9 }];
  const bases = [() => OPEN({ scores: ALL_IN(), spDivisions: 'gender' }), SCRAMBLE, FOURBALL, CUP_PLAYED_OFF, DRAW, SHEET];
  let tried = 0;
  for (const make of bases) {
    const paths = [];
    const walk = (v, path) => {
      if (path.length) paths.push(path);
      if (path.length < 4 && v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, [...path, k]);
    };
    walk(make(), []);
    for (const path of paths) {
      for (const junk of JUNK) {
        const bad = make();
        path.slice(0, -1).reduce((o, k) => o[k], bad)[path.at(-1)] = junk;
        const sound = read(bad);
        assert.doesNotThrow(() => all([sound, RIVER()]), `${bad.id}: ${path.join('.')} = ${JSON.stringify(junk)}`);
        tried++;
      }
    }
  }
  assert.ok(tried > 4000, `${tried} records were tried`);
  // A first day that is no word is no day: the tournament is in no season, and the season is as it is without it.
  assert.deepEqual(all([read(OPEN({ startDate: 20260821 })), RIVER()]), all([RIVER()]));
});

test('nothing here changes what it is given, and the same list read twice says the same', () => {
  for (const list of [V1_SET(), SUMMER(), ZOO_YEARS(), [GUESTS(), RIVER()]]) {
    const before = JSON.stringify(list);
    const first = [seasons(list), seasonNow(list, NOW), ...seasons(list).flatMap(year => [season(list, { year, now: NOW }), seasonHoles(list, { year, now: NOW })])];
    assert.equal(JSON.stringify(list), before);
    const again = [seasons(list), seasonNow(list, NOW), ...seasons(list).flatMap(year => [season(list, { year, now: NOW }), seasonHoles(list, { year, now: NOW })])];
    assert.deepEqual(again, first);
    assert.equal(Object.isFrozen(list), false);
  }
  // What it hands back is its own to change: a season read after another's was written on is as it was.
  const list = SUMMER();
  const one = season(list, { now: NOW });
  one.byFormat.stroke = 99;
  one.champions.length = 0;
  const fell = seasonHoles(list, { now: NOW });
  fell.courses[0].holes[0].birdies = 99;
  assert.deepEqual([season(list, { now: NOW }).byFormat.stroke, season(list, { now: NOW }).champions.length, seasonHoles(list, { now: NOW }).courses[0].holes[0].birdies], [1, 5, 7]);
});
