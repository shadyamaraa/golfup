// packages/core/src/match-record.js — a match-play tournament's record as far
// as it can be read: what the V2 app's rules are handed in place of the
// record itself (tournament-list.js, tournament-match.js). This file says
// what is taken to be what it should be, and that everything else is read as
// though it were not there. Nothing here reads a database.

import test from 'node:test';
import assert from 'node:assert/strict';
import { soundMp, MOST_HOLES, MOST_A_SIDE, MOST_LETTERS, MOST_DAYS } from '../packages/core/src/match-record.js';
import { MOST_HCP, MOST_NUMBER } from '../packages/core/src/record-kinds.js';
import { tnKind } from '../packages/core/src/matchplay.js';
import { ZOO } from './tournament-zoo.mjs';

const LONG = 'x'.repeat(MOST_LETTERS + 1);
const AS_LONG_AS_ANY = 'k'.repeat(MOST_LETTERS);
/** One match read on its own. */
const read = (match) => soundMp({ matches: { m: match } }).matches.m;

test('a record that holds what it should comes back equal — every record here — and is not the record itself', () => {
  const records = ZOO.filter(([, tn]) => tn.mp);
  assert.ok(records.length >= 14, 'the cups and the draws of the zoo');
  for (const [name, tn] of records) {
    const before = JSON.stringify(tn.mp);
    const got = soundMp(tn.mp);
    assert.deepEqual(got, tn.mp, name);
    assert.notEqual(got, tn.mp, name);
    assert.equal(JSON.stringify(tn.mp), before, `${name}: the record is left as it was`);
    assert.deepEqual(soundMp(got), got, `${name}: read twice, it is the same`);
  }
});

test('an `mp` that is no record at all is none', () => {
  for (const mp of [undefined, null, '', 'mp', 0, 7, true, [], [{}]]) assert.equal(soundMp(mp), null, JSON.stringify(mp));
  assert.deepEqual(soundMp({}), {});
});

test('a record is the kind of tournament it was: a part that is there stays there, one that is not is not made up', () => {
  const parts = [
    {}, { matches: {} }, { teams: {} }, { teams: 'ALTAI' }, { teams: [] }, { teams: 0 }, { teams: '' },
    { sessions: {} }, { sessions: 5 }, { sessions: 's1' }, { sessions: false }, { sessions: [] }, { teams: { a: 'x' }, sessions: 0 },
  ];
  for (const mp of parts) {
    for (const format of ['match', 'ryder', 'stroke', undefined]) {
      assert.equal(tnKind({ format, mp: soundMp(mp) }), tnKind({ format, mp }), `${format}: ${JSON.stringify(mp)}`);
    }
  }
  assert.deepEqual(soundMp({ teams: 'ALTAI', sessions: 5, roster: 'x', matches: 9 }), { teams: {}, sessions: {}, roster: {}, matches: {} },
    'a part that is there and holds nothing to read is there, and empty');
  assert.deepEqual(soundMp({ teams: 0, sessions: '', roster: false, matches: 0, title: 'kept' }), { title: 'kept' },
    'what else the record holds is carried along as it is');
});

test('the roster, the sessions and the matches hold records, each under its key: anything else in them is left out', () => {
  assert.deepEqual(soundMp({
    roster: { u_a: { name: 'A' }, u_b: 'B', u_c: true, u_d: 7, u_e: ['E'], u_f: null },
    sessions: { s1: { id: 's1' }, s2: 'FOURBALL', s3: [] },
    matches: { m1: { number: 1 }, m2: 0, m3: 'x', m4: [[]] },
  }), { roster: { u_a: { name: 'A' } }, sessions: { s1: { id: 's1' } }, matches: { m1: { number: 1 } } });
  assert.deepEqual(soundMp({ matches: [{ number: 1 }, null, { number: 3 }] }).matches, { 0: { number: 1 }, 2: { number: 3 } },
    'a list of them is read by its places');
});

test('a key is a short word that nothing but its own entry answers to', () => {
  // As the database's own reader would hand it over: every name here is the record's own.
  const held = JSON.parse(`{"": {}, "constructor": {}, "toString": {}, "__proto__": {}, "hasOwnProperty": {}, "${LONG}": {}, "${AS_LONG_AS_ANY}": {}, "u_a": {}}`);
  assert.equal(Object.keys(held).length, 8);
  for (const place of ['roster', 'sessions', 'matches']) {
    assert.deepEqual(Object.keys(soundMp({ [place]: held })[place]), [AS_LONG_AS_ANY, 'u_a'], place);
  }
  assert.deepEqual(read({ sessionId: 'constructor', players: { a: ['u_a', '', 'toString', '__proto__', LONG, 'u_b'], b: ['hasOwnProperty'] } }),
    { players: { a: ['u_a', 'u_b'], b: [] } }, 'nor is such a word a player on a side, or the session a match names');
});

test('who plays: a list for each side — anything else is nobody, what is no key is left out, and a side is four at most', () => {
  const sides = (players) => read({ players }).players;
  assert.deepEqual(sides({ a: ['u_a', 'u_b'], b: ['u_c'] }), { a: ['u_a', 'u_b'], b: ['u_c'] });
  assert.deepEqual(sides({ a: 'u_a', b: { 0: 'u_c' } }), {}, 'a side that is no list');
  assert.deepEqual(sides({ a: ['u_a', null, 7, true, {}, ['u_x'], 'u_b'], b: [] }), { a: ['u_a', 'u_b'], b: [] });
  const gap = [];
  gap[1] = 'u_b';
  assert.deepEqual(sides({ a: gap }), { a: ['u_b'] }, 'the gap the database leaves where a first player was taken out');
  assert.equal(MOST_A_SIDE, 4);
  assert.deepEqual(sides({ a: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] }), { a: ['p1', 'p2', 'p3', 'p4'] });
  assert.deepEqual(sides({ a: ['u_a'], reserve: ['u_r'] }), { a: ['u_a'], reserve: ['u_r'] }, 'what else is kept beside the two sides is carried along');
  for (const players of ['u_a', ['u_a'], 5, true]) assert.deepEqual(read({ players, number: 1 }), { number: 1 }, JSON.stringify(players));
});

test('the holes: a record of results, or the list the database makes of one — read as far as the thirty-sixth', () => {
  const holesOf = (holes) => read({ holes }).holes;
  const places = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 'h']));
  assert.equal(MOST_HOLES, 36);
  assert.deepEqual(holesOf({ 1: 'a', 2: 'h', 3: 'b' }), { 1: 'a', 2: 'h', 3: 'b' });
  const list = [];
  list[1] = 'a';
  list[2] = 'h';
  assert.equal(holesOf(list), list, 'a list is read as it is');
  for (const holes of ['aaaaaaaaaa', 5, true]) assert.deepEqual(read({ holes, number: 1 }), { number: 1 }, JSON.stringify(holes));
  assert.deepEqual(holesOf(places(36)), places(36));
  assert.deepEqual(holesOf(places(60)), places(36), 'what is kept past the thirty-sixth is left behind');
  assert.deepEqual(holesOf([undefined, ...Array(60).fill('h')]), places(36), 'in a list as well');
  assert.deepEqual(holesOf({ 1: 'a', note: 'x', 2: 'b' }), { 1: 'a', 2: 'b' }, 'and so is what is kept under anything that is no hole');
});

test('the holes a match is played over: a whole number from one to thirty-six, as a number or written out — else the match does not say', () => {
  const total = (totalHoles) => read({ totalHoles }).totalHoles;
  for (const n of [1, 3, 9, 18, 36, '18', '3']) assert.equal(total(n), n, JSON.stringify(n));
  for (const n of [0, -3, 2.5, 37, 1e9, '', 'many', '1e9', true, [18], { n: 18 }]) assert.equal(total(n), undefined, JSON.stringify(n));
});

test('the holes of the course a playoff goes round: a list of thirty-six at most, each a hole a course has', () => {
  // A match says them, and so does the session a playoff is.
  const readers = [
    ['a match', (holeList) => read({ holeList }).holeList],
    ['a session', (holeList) => soundMp({ sessions: { sPo: { holeList } } }).sessions.sPo.holeList],
  ];
  for (const [who, round] of readers) {
    assert.deepEqual(round([1, 8, 9]), [1, 8, 9], who);
    assert.deepEqual(round([18, '8', 1]), [18, '8', 1], `${who}: a hole written out is a hole`);
    assert.deepEqual(round({ 0: 1, 1: 8, 2: 9 }), { 0: 1, 1: 8, 2: 9 }, `${who}: the database’s other way of handing a list back`);
    assert.deepEqual(round([]), [], who);
    assert.equal(round(Array(36).fill(1)).length, 36, who);
    assert.equal(round(Array(37).fill(1)), undefined, who);
    for (const v of ['1,8,9', 189, true]) assert.equal(round(v), undefined, `${who}: ${JSON.stringify(v)}`);
    // One entry that is no hole, and it is no list of holes: the match is read as one that does not say.
    for (const hole of [0, 19, -1, 8.5, 1e9, 'x', '', true, [8], { n: 8 }, null]) {
      assert.equal(round([1, hole, 9]), undefined, `${who}: ${JSON.stringify(hole)}`);
    }
    assert.equal(round({ 0: 1, 1: 99 }), undefined, who);
  }
});

test('a match’s own words — its tee time, its number, its format, the session it names — are short ones, and its scorers a record', () => {
  const ok = { sessionId: 's1', number: 7, teeTime: '08:10', format: 'FOURBALL', scorerIds: { u_a: true } };
  assert.deepEqual(read(ok), ok);
  assert.equal(read({ number: 'A' }).number, 'A', 'a number may be a short word');
  assert.equal(read({ number: 0 }).number, 0);
  assert.equal(read({ sessionId: AS_LONG_AS_ANY }).sessionId, AS_LONG_AS_ANY);
  assert.deepEqual(read({ sessionId: 5, number: {}, teeTime: 810, format: ['FOURBALL'], scorerIds: 'u_a' }), {});
  assert.deepEqual(read({ sessionId: LONG, number: LONG, teeTime: LONG, format: LONG, scorerIds: ['u_a'] }), {});
  assert.deepEqual(read({ sessionId: '', number: [7], teeTime: {}, format: true, scorerIds: 1 }), {});
  assert.deepEqual(read({ number: Infinity }), {});
  // A number is shown as it stands, so it is one of four figures at most.
  assert.equal(MOST_NUMBER, 9999);
  for (const number of [MOST_NUMBER, -MOST_NUMBER, 12.5]) assert.equal(read({ number }).number, number);
  for (const number of [MOST_NUMBER + 1, -MOST_NUMBER - 1, 1e9, -1e9, 1e308, NaN]) assert.deepEqual(read({ number }), {}, String(number));
  const more = { id: 'm', stateOverride: 'SUSPENDED', playoff: true, note: { any: 'thing' } };
  assert.deepEqual(read(more), more, 'what else a match holds is carried along as it is');
});

test('a player’s name is a word and a handicap one a handicap can be; a session’s id is a key, its format and its start short words, its day one of a year’s', () => {
  assert.deepEqual(soundMp({
    roster: { u_a: { name: 'A', teamId: 'a', hcp: 12 }, u_b: { name: { first: 'B' }, teamId: 'b' }, u_c: { name: 7 } },
  }).roster, { u_a: { name: 'A', teamId: 'a', hcp: 12 }, u_b: { teamId: 'b' }, u_c: {} });
  assert.equal(MOST_HCP, 99);
  const hcpOf = (hcp) => soundMp({ roster: { u_a: { hcp } } }).roster.u_a.hcp;
  for (const hcp of [0, 12, -2, 7.4, MOST_HCP, -MOST_HCP, '12', '-2', ' 7.4 ']) assert.equal(hcpOf(hcp), hcp, JSON.stringify(hcp));
  for (const hcp of [MOST_HCP + 1, -MOST_HCP - 1, 1e9, -1e9, 1e308, '', 'x', '1e1', '+12', '9'.repeat(400), true, [12], { n: 12 }, null]) {
    assert.equal(hcpOf(hcp), undefined, JSON.stringify(hcp));
  }
  const s1 = { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00', playoff: false };
  assert.deepEqual(soundMp({
    sessions: { s1, s2: { id: 5, day: 2, format: {}, startTime: 800 }, s3: { id: 'toString', format: LONG, startTime: LONG } },
  }).sessions, { s1, s2: { day: 2 }, s3: {} });
  assert.equal(MOST_DAYS, 366);
  const dayOf = (day) => soundMp({ sessions: { s1: { day } } }).sessions.s1.day;
  for (const day of [1, 2, MOST_DAYS, '2']) assert.equal(dayOf(day), day, JSON.stringify(day));
  for (const day of [0, -1, 1.5, MOST_DAYS + 1, 1e9, 1e21, 'x', '', true, [1], { d: 1 }]) assert.equal(dayOf(day), undefined, JSON.stringify(day));
});

test('the two teams are records, or are not there', () => {
  assert.deepEqual(soundMp({ teams: { a: { name: 'ALTAI' }, b: 'WELLCOM' } }).teams, { a: { name: 'ALTAI' } });
  assert.deepEqual(soundMp({ teams: { a: [], b: 5, cup: 'kept' } }).teams, { cup: 'kept' });
});
