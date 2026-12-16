// scripts/test-strokeplay.mjs
// Unit tests for the in-app stroke play engine. Run with: npm run test:mp
// Pure module — no browser, no Firebase.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSES, courseByKey, roundGross, spEntries, spActive, spHasHcp, canScoreSp, SP_HOLES,
  holeDiffClass, spSegment, spPlayerCard, spPlayerStats,
  tnScoring, tnHigherWins, spMetricFor, spRoundDate, spTeeOffMs, spTodayRound, spLocalDate, spFlightCards,
  spLiveStandings, spFieldComplete
} from '../src/strokeplay.js';
import { rankEntries, cutSet, winners } from '../src/tournament-sheet.js';
import { resolveCourse, courseTees, coursePars } from '../src/courses.js';
import { roundFromTournament, courseHandicap } from '../src/handicap.js';

// A full 18-hole round averaging `avg` strokes; override single holes after.
const fullRound = (avg) => Object.fromEntries(
  Array.from({ length: SP_HOLES }, (_, i) => [i + 1, avg]));

const TN = (players, scores, extra = {}) => ({
  format: 'stroke', par: 72, rounds: 2,
  sp: { players, scores },
  ...extra
});

test('course presets carry venue, city and par', () => {
  assert.ok(COURSES.length >= 2);
  assert.equal(courseByKey('sky').par, 72);
  assert.equal(courseByKey('nope'), null);
});

test('the registry answers by key, name and legacy alias alike', () => {
  assert.equal(courseByKey('sky').name, 'Sky Resort Golf Club');
  assert.equal(courseByKey('chinggis').pars[1], 4);
  // The tournament side's original preset said "Club"; both spellings land
  // on the same registry entry.
  assert.equal(resolveCourse('Chinggis Khaan Golf Club').name, 'Chinggis Khaan Golf Course');
  assert.equal(resolveCourse('Chinggis Khaan Golf Course').key, 'chinggis');
  // Chinggis Khaan's own card: out 35, in 37, the 2nd the hardest hole, the
  // 17th the easiest; odd indexes out, even ones in; White and Red rated.
  const ck = courseByKey('chinggis');
  const sum = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ck.pars[from + i]).reduce((a, b) => a + b, 0);
  assert.equal(sum(1, 9), 35);
  assert.equal(sum(10, 18), 37);
  assert.equal(sum(1, 18), ck.par);
  assert.deepEqual([ck.pars[5], ck.pars[6], ck.pars[9], ck.pars[13], ck.pars[17]], [5, 3, 3, 5, 5]);
  assert.equal(ck.si[2], 1);
  assert.equal(ck.si[17], 18);
  assert.deepEqual(Object.values(ck.si).sort((a, b) => a - b), Array.from({ length: 18 }, (_, i) => i + 1));
  for (let h = 1; h <= 9; h++) assert.equal(ck.si[h] % 2, 1);
  for (let h = 10; h <= 18; h++) assert.equal(ck.si[h] % 2, 0);
  assert.deepEqual(courseTees('chinggis').map(x => [x.key, x.label, x.rating, x.slope]),
    [['white', 'White', 69.2, 119], ['redMen', 'Red', 66.1, 108], ['whiteLadies', 'White (L)', 75.2, 133], ['red', 'Red (L)', 71.2, 127]]);
  // A colour rated for men and for women stands twice: the plain name is the men's, «(L)» the women's.
  assert.deepEqual(courseTees('sky').map(x => x.label), ['Black', 'Blue', 'White', 'Gold', 'Red', 'Blue (L)', 'White (L)', 'Gold (L)', 'Red (L)']);
  for (const c of ['sky', 'chinggis', 'horizon', 'forestclassic', 'forestlegacy']) assert.equal(new Set(courseTees(c).map(x => x.label)).size, courseTees(c).length, `${c}: no two tees read alike`);
  assert.deepEqual(courseTees('sky'), courseTees('Sky Resort Golf Club'));
  assert.ok(courseTees('sky').some(x => x.key === 'blue' && x.rating === 71.4 && x.slope === 131));
  // A tee as the forms take it: its key, its name, the two numbers — GHIN's id is not part of it.
  assert.deepEqual(Object.keys(courseTees('sky')[0]), ['key', 'label', 'rating', 'slope']);
  // Horizon Hills' own card: out 36, in 36, the 2nd the hardest hole, the
  // 16th the easiest. Gold, Blue and White rated for men, White and Red for women.
  const hh = courseByKey('horizon');
  const hhSum = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => hh.pars[from + i]).reduce((a, b) => a + b, 0);
  assert.deepEqual([hh.name, hh.city, hh.par], ['Horizon Hills Golf & Country Club', 'Johor', 72]);
  assert.deepEqual([hhSum(1, 9), hhSum(10, 18)], [36, 36]);
  assert.deepEqual([3, 8, 12, 17].map(h => hh.pars[h]), [3, 3, 3, 3]);
  assert.deepEqual([2, 6, 13, 18].map(h => hh.pars[h]), [5, 5, 5, 5]);
  assert.deepEqual([hh.si[2], hh.si[14], hh.si[16]], [1, 2, 18]);
  assert.deepEqual(Object.values(hh.si).sort((a, b) => a - b), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.deepEqual(courseTees('horizon').map(x => [x.key, x.label, x.rating, x.slope]),
    [['gold', 'Gold', 73.6, 136], ['blue', 'Blue', 71.9, 134], ['white', 'White', 69.2, 128], ['whiteLadies', 'White (L)', 76.3, 132], ['red', 'Red (L)', 73.4, 126]]);
  assert.equal(resolveCourse('Horizon Hills').key, 'horizon');
  // Forest City Golf Resort's two courses, each its own entry: out 36, in 36,
  // Black, Blue and White rated for men, Red for women.
  const sumOf = (c, from, to) => Array.from({ length: to - from + 1 }, (_, i) => c.pars[from + i]).reduce((a, b) => a + b, 0);
  const fc = courseByKey('forestclassic');
  const fl = courseByKey('forestlegacy');
  assert.deepEqual([fc.name, fc.city, fc.par], ['Forest City Classic Golf Course', 'Johor', 72]);
  assert.deepEqual([fl.name, fl.city, fl.par], ['Forest City Legacy Golf Course', 'Johor', 72]);
  for (const c of [fc, fl]) {
    assert.deepEqual([sumOf(c, 1, 9), sumOf(c, 10, 18)], [36, 36], c.key);
    assert.deepEqual(Object.values(c.si).sort((a, b) => a - b), Array.from({ length: 18 }, (_, i) => i + 1), c.key);
  }
  assert.deepEqual([3, 6, 11, 17].map(h => fc.pars[h]), [3, 3, 3, 3]);
  assert.deepEqual([2, 8, 13, 18].map(h => fc.pars[h]), [5, 5, 5, 5]);
  assert.deepEqual([fc.si[18], fc.si[2], fc.si[1]], [1, 2, 18]);
  assert.deepEqual([5, 8, 13, 15].map(h => fl.pars[h]), [3, 3, 3, 3]);
  assert.deepEqual([3, 7, 12, 16].map(h => fl.pars[h]), [5, 5, 5, 5]);
  assert.deepEqual([fl.si[7], fl.si[12], fl.si[15]], [1, 2, 18]);
  assert.deepEqual(courseTees('forestclassic').map(x => [x.key, x.label, x.rating, x.slope]),
    [['black', 'Black', 74, 140], ['blue', 'Blue', 71.5, 135], ['white', 'White', 69, 131], ['red', 'Red (L)', 70.8, 127]]);
  assert.deepEqual(courseTees('forestlegacy').map(x => [x.key, x.label, x.rating, x.slope]),
    [['black', 'Black', 74.8, 130], ['blue', 'Blue', 72, 123], ['white', 'White', 69.2, 117], ['red', 'Red (L)', 69.8, 115]]);
  assert.equal(resolveCourse('Forest City Classic').key, 'forestclassic');
  assert.equal(resolveCourse('JN Legacy').key, 'forestlegacy');
  assert.equal(resolveCourse(''), null);
  assert.equal(coursePars('custom-course'), null);
});

test('roundGross sums entered holes and counts them', () => {
  assert.deepEqual(roundGross({ 1: 4, 2: 5, 3: 3 }), { gross: 12, holesIn: 3, toPar: null });
  assert.deepEqual(roundGross(fullRound(4)), { gross: 72, holesIn: 18, toPar: null });
  assert.deepEqual(roundGross({}), { gross: 0, holesIn: 0, toPar: null });
  assert.deepEqual(roundGross(null), { gross: 0, holesIn: 0, toPar: null });
  // Cleared and junk values are ignored.
  assert.deepEqual(roundGross({ 1: 4, 2: null, 3: 'x', 4: 0 }), { gross: 4, holesIn: 1, toPar: null });
});

test('roundGross with per-hole pars carries the running to-par', () => {
  const pars = coursePars('sky');
  assert.equal(pars[1], 5);                     // Sky opens on a par 5
  // 4 on the par-5 1st, 4 on the par-4 2nd: one under thru 2.
  assert.deepEqual(roundGross({ 1: 4, 2: 4 }, pars), { gross: 8, holesIn: 2, toPar: -1 });
  assert.deepEqual(roundGross(fullRound(4), pars), { gross: 72, holesIn: 18, toPar: 0 });
  assert.deepEqual(roundGross({}, pars), { gross: 0, holesIn: 0, toPar: null });
});

test('a complete round posts to-par; a partial one only shows thru', () => {
  const tn = TN(
    { u1: { name: 'Бат' } },
    { u1: { 1: fullRound(4), 2: { 1: 5, 2: 4 } } });  // R1 = 72 (E), R2 thru 2
  const [e] = spEntries(tn);
  assert.equal(e.total, 0);            // only the complete round counts
  assert.deepEqual(e.rounds, [0, null]);
  assert.equal(e.gross, 72);
  assert.equal(e.thru, '2');           // the running round's holes
});

test('finished rounds read F; nothing entered reads blank', () => {
  const done = TN({ u1: { name: 'Бат' } }, { u1: { 1: fullRound(4) } });
  assert.equal(spEntries(done)[0].thru, 'F');
  const idle = TN({ u1: { name: 'Бат' } }, {});
  const [e] = spEntries(idle);
  assert.equal(e.thru, '');
  assert.equal(e.total, null);
});

test('net metric subtracts HCP per completed round', () => {
  const r1 = fullRound(4); r1[1] = 9;  // gross 77, +5
  const tn = TN(
    { u1: { name: 'Бат', hcp: 8 }, u2: { name: 'Дорж' } },
    { u1: { 1: r1 }, u2: { 1: fullRound(4) } });
  const gross = spEntries(tn, 'gross');
  assert.equal(gross.find(e => e.pid === 'u1').total, 5);
  const net = spEntries(tn, 'net');
  const u1 = net.find(e => e.pid === 'u1');
  assert.equal(u1.total, -3);          // +5 gross − 8 hcp
  assert.deepEqual(u1.rounds, [-3, null]);  // R2 of 2 not started
  assert.equal(u1.netTotal, 69);
  // No HCP → net falls back to gross numbers.
  assert.equal(net.find(e => e.pid === 'u2').total, 0);
});

test('two complete rounds accumulate, net doubles the HCP allowance', () => {
  const tn = TN(
    { u1: { name: 'Бат', hcp: 2 } },
    { u1: { 1: fullRound(4), 2: fullRound(5) } });   // 72 + 90 → +18
  assert.equal(spEntries(tn, 'gross')[0].total, 18);
  assert.equal(spEntries(tn, 'net')[0].total, 14);   // − 2×2
});

test('spEntries feeds rankEntries: net order differs from gross', () => {
  const r77 = fullRound(4); r77[1] = 9;
  const tn = TN(
    { u1: { name: 'Бат', hcp: 10 }, u2: { name: 'Дорж', hcp: 0 } },
    { u1: { 1: r77 }, u2: { 1: fullRound(4) } });
  const byGross = rankEntries(spEntries(tn, 'gross'), {});
  assert.equal(byGross[0].name, 'Дорж');
  const byNet = rankEntries(spEntries(tn, 'net'), {});
  assert.equal(byNet[0].name, 'Бат');  // 77 − 10 beats 72
  assert.equal(byNet[0].posLabel, '1');
});

test('WD keeps its status through the entry', () => {
  const tn = TN({ u1: { name: 'Бат', status: 'WD' } }, {});
  const ranked = rankEntries(spEntries(tn), {});
  assert.equal(ranked[0].posLabel, 'WD');
});

test('manual players have no userId; members carry their own id', () => {
  const tn = TN({ u9: { name: 'Бат' }, p_x1: { name: 'Зочин' } }, {});
  const byPid = Object.fromEntries(spEntries(tn).map(e => [e.pid, e]));
  assert.equal(byPid.u9.userId, 'u9');
  assert.equal(byPid.p_x1.userId, null);
});

test('spActive and spHasHcp gate the new board paths', () => {
  assert.equal(spActive({ sp: { players: {} } }), true);
  assert.equal(spActive({ entries: [] }), false);
  assert.equal(spHasHcp(TN({ u1: { name: 'a', hcp: 5 } }, {})), true);
  assert.equal(spHasHcp(TN({ u1: { name: 'a' } }, {})), false);
});

test('canScoreSp: self, officials, nobody else', () => {
  const players = { u1: { name: 'Бат' }, p_x: { name: 'Зочин', userId: 'u7' } };
  assert.equal(canScoreSp({ id: 'u1' }, 'u1', players), true);
  assert.equal(canScoreSp({ id: 'u7' }, 'p_x', players), true);  // legacy userId link
  assert.equal(canScoreSp({ id: 'u2' }, 'u1', players), false);
  assert.equal(canScoreSp({ id: 'm', role: 'marshal' }, 'u1', players), true);
  assert.equal(canScoreSp({ id: 'a', role: 'admin' }, 'p_zzz', players), true);
  assert.equal(canScoreSp(null, 'u1', players), false);
});

// ---- Groups (flights) ----

const { chunkGroups, drawGroups, spGroupList, spPlayerGroup } =
  await import('../src/strokeplay.js');

test('chunkGroups spreads the leftover so nobody plays alone', () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);
  assert.deepEqual(chunkGroups(ids(8), 4).map(g => g.length), [4, 4]);
  assert.deepEqual(chunkGroups(ids(10), 4).map(g => g.length), [4, 3, 3]);
  assert.deepEqual(chunkGroups(ids(5), 4).map(g => g.length), [3, 2]);
  assert.deepEqual(chunkGroups([], 4), []);
});

test('drawGroups random is a permutation in groups of size', () => {
  const tn = TN({ a: { name: 'a' }, b: { name: 'b' }, c: { name: 'c' },
    d: { name: 'd' }, e: { name: 'e' } }, {});
  let seed = 0.1;
  const groups = drawGroups(tn, { method: 'random', size: 4, rnd: () => (seed = (seed * 9301 + 49297) % 233280 / 233280) });
  assert.deepEqual(groups.map(g => g.length), [3, 2]);
  assert.deepEqual(groups.flat().sort(), ['a', 'b', 'c', 'd', 'e']);
});

test('drawGroups hcp snakes strong and weak into every group', () => {
  const tn = TN({
    a: { name: 'a', hcp: 1 }, b: { name: 'b', hcp: 2 },
    c: { name: 'c', hcp: 10 }, d: { name: 'd', hcp: 20 }
  }, {});
  const groups = drawGroups(tn, { method: 'hcp', size: 2 });
  // Two groups; the two lowest handicaps must not share one.
  assert.equal(groups.length, 2);
  const together = groups.some(g => g.includes('a') && g.includes('b'));
  assert.equal(together, false);
});

test('drawGroups standings puts the leaders in the LAST group', () => {
  const r70 = fullRound(4); r70[1] = 2;             // 70 → −2 (leader)
  const r80 = fullRound(4); r80[1] = 12;            // 80 → +8 (worst)
  const tn = TN({
    lead: { name: 'lead' }, mid: { name: 'mid' }, tail: { name: 'tail' }
  }, { lead: { 1: r70 }, mid: { 1: fullRound(4) }, tail: { 1: r80 } });
  const groups = drawGroups(tn, { method: 'standings', size: 2 });
  assert.ok(groups.at(-1).includes('lead'), 'leader tees off last');
  assert.ok(groups[0].includes('tail'), 'the tail goes out first');
});

test('drawGroups leaves WD/DQ out of the draw', () => {
  const tn = TN({ a: { name: 'a' }, b: { name: 'b', status: 'WD' } }, {});
  assert.deepEqual(drawGroups(tn, { method: 'random', rnd: () => 0.5 }).flat(), ['a']);
});

test('canScoreSp lets a flight-mate score, but only in that round', () => {
  const players = {
    u1: { name: 'a', groups: { 1: 'g1' } },
    u2: { name: 'b', groups: { 1: 'g1', 2: 'g9' } },
    u3: { name: 'c', groups: { 1: 'g2' } }
  };
  assert.equal(canScoreSp({ id: 'u2' }, 'u1', players, 1), true);   // same flight
  assert.equal(canScoreSp({ id: 'u3' }, 'u1', players, 1), false);  // other flight
  assert.equal(canScoreSp({ id: 'u2' }, 'u1', players, 2), false);  // regrouped
  assert.equal(canScoreSp({ id: 'u2' }, 'u1', players), false);     // no round given
  assert.equal(canScoreSp({ id: 'u1' }, 'u1', players), true);      // self always
});

test('spGroupList sorts by number and spPlayerGroup reads the pointer', () => {
  const tn = { sp: { groups: { 1: {
    g2: { number: 2, teeTime: '09:10', players: { c: true } },
    g1: { number: 1, teeTime: '09:00', players: { a: true, b: true } }
  } } } };
  assert.deepEqual(spGroupList(tn, 1).map(g => g.gid), ['g1', 'g2']);
  assert.equal(spPlayerGroup({ a: { groups: { 1: 'g1' } } }, 'a', 1), 'g1');
  assert.equal(spPlayerGroup({}, 'a', 1), null);
});

// ---- Excel/CSV draw import (groupsFromRows) ----
// strokeplay-admin pulls i18n, which reads localStorage at import time.
globalThis.localStorage ??= {
  _v: {}, getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); }, removeItem(k) { delete this._v[k]; }
};
const { groupsFromRows } = await import('../src/strokeplay-admin.js');

test('groupsFromRows: [group, name, tee] rows become the draw', () => {
  const players = { u1: { name: 'Бат Дорж' }, u2: { name: 'Саруул Ганбат' }, u3: { name: 'Тулга Бямба' } };
  const rows = [
    ['Групп', 'Нэр', 'Цаг'],
    ['1', 'Бат Дорж', '08:00'],
    ['1', 'Саруул Ганбат', ''],
    ['2', 'Тулга Бямба', '08:10'],
    ['2', 'Үл Мэдэгдэх Хүн', '']
  ];
  const res = groupsFromRows(rows, players);
  assert.equal(res.groups.length, 2);
  assert.deepEqual(res.groups[0].pids.sort(), ['u1', 'u2']);
  assert.equal(res.groups[0].teeTime, '08:00');
  assert.deepEqual(res.groups[1].pids, ['u3']);
  assert.equal(res.matched, 3);
  assert.ok(res.unmatched.some(n => n.includes('Үл Мэдэгдэх')));
});

test('groupsFromRows: "Group N" heading rows bucket the bare names below', () => {
  const players = { u1: { name: 'Бат Дорж' }, u2: { name: 'Саруул Ганбат' } };
  const rows = [
    ['Group 1'], ['Бат Дорж'],
    ['Групп 2'], ['Саруул Ганбат']
  ];
  const res = groupsFromRows(rows, players);
  assert.equal(res.groups.length, 2);
  assert.deepEqual(res.groups[0].pids, ['u1']);
  assert.deepEqual(res.groups[1].pids, ['u2']);
});

// ---- Unified course/HCP: mid-round to-par and WHS posting ----

test('a registry course posts a running to-par mid-round', () => {
  const tn = TN(
    { u1: { name: 'Бат', hcp: 8 } },
    { u1: { 1: { 1: 4, 2: 4 } } },   // −1 thru 2 on Sky
    { course: 'sky' });
  const [e] = spEntries(tn);
  assert.deepEqual(e.rounds, [-1, null]);
  assert.equal(e.total, -1);
  assert.equal(e.thru, '2');
  // Net keeps the club's flat reading: the full HCP off from the first hole.
  const [n] = spEntries(tn, 'net');
  assert.deepEqual(n.rounds, [-9, null]);
  assert.equal(n.total, -9);
  // Stroke totals still only speak for finished rounds.
  assert.equal(e.gross, null);
});

test('a custom course still waits for the 18th hole', () => {
  const tn = TN({ u1: { name: 'Бат' } }, { u1: { 1: { 1: 4, 2: 4 } } });
  const [e] = spEntries(tn);
  assert.deepEqual(e.rounds, [null, null]);
  assert.equal(e.total, null);
  assert.equal(e.thru, '2');
});

test('complete rounds on a registry course match the old math', () => {
  const r1 = fullRound(4); r1[1] = 9;  // gross 77, +5 on Sky
  const tn = TN({ u1: { name: 'Бат', hcp: 8 } }, { u1: { 1: r1 } }, { course: 'sky' });
  assert.equal(spEntries(tn)[0].total, 5);
  assert.equal(spEntries(tn, 'net')[0].total, -3);
});

const SP_TN = (extra = {}) => ({
  id: 'tn1', course: 'sky', par: 72, rating: 71.5, slope: 130,
  startDate: '2026-08-01', ...extra
});

test('roundFromTournament needs all 18 holes', () => {
  const holes = fullRound(4);
  delete holes[7];
  assert.equal(roundFromTournament(SP_TN(), 'u1', 1, holes), null);
  assert.equal(roundFromTournament(SP_TN(), 'u1', 1, null), null);
});

test('roundFromTournament posts a WHS-shaped round keyed by tnId_rN', () => {
  const rec = roundFromTournament(SP_TN(), 'u1', 2, fullRound(4));
  assert.equal(rec.agsTotal, 72);
  assert.equal(rec.gameId, 'tn1_r2');
  assert.equal(rec.tournamentId, 'tn1');
  assert.equal(rec.round, 2);
  assert.equal(rec.source, 'tournament');
  assert.equal(rec.courseName, 'Sky Resort Golf Club');
  assert.equal(rec.playerId, 'u1');
  assert.equal(rec.holesPlayed, 18);
  // (113/130) × (72 − 71.5) rounded to a decimal.
  assert.equal(rec.differential, 0.4);
});

test('roundFromTournament caps a blow-up hole at par + 5 for the AGS only', () => {
  const holes = fullRound(4);
  holes[4] = 12;                      // Sky's 4th is a par 3 → counts as 8
  const rec = roundFromTournament(SP_TN(), 'u1', 1, holes);
  assert.equal(rec.agsTotal, 72 - 4 + 8);
  assert.equal(rec.holeScores[4], 12);  // the card keeps the real strokes
});

test('roundFromTournament without rating/slope posts no differential', () => {
  const rec = roundFromTournament(SP_TN({ rating: null, slope: null }), 'u1', 1, fullRound(4));
  assert.equal(rec.differential, null);
});

test('courseHandicap seeds the roster from a WHS index', () => {
  // 12.4 × (130/113) + (71.5 − 72) = 13.77 → 14 on Sky's blue tees.
  assert.equal(courseHandicap(12.4, 130, 71.5, 72), 14);
  assert.equal(courseHandicap(null, 130, 71.5, 72), null);
});

test('a started player outranks a scoreless one even without pars', () => {
  // Custom course (no registry pars): a partial round has no total, but the
  // player who has holes in still sits above those with nothing at all.
  const tn = TN(
    { a: { name: 'Анар' }, b: { name: 'Бат' }, c: { name: 'Цэрэн' }, d: { name: 'Дорж' } },
    { b: { 1: fullRound(4) }, d: { 1: { 1: 4, 2: 4 } } },
    { rounds: 1, course: '' });
  const names = rankEntries(spEntries(tn), {}).map(e => e.name);
  assert.deepEqual(names, ['Бат', 'Дорж', 'Анар', 'Цэрэн']);
  // With pars the started player carries a real running total instead.
  const withPars = rankEntries(spEntries({ ...tn, course: 'sky' }), {});
  assert.deepEqual(withPars.map(e => e.name), ['Дорж', 'Бат', 'Анар', 'Цэрэн']);
  assert.equal(withPars[0].total, -1);
});

test('a typed venue resolves pars when no course key was ever picked', () => {
  // The JCI case: course was never chosen, but the venue says Mt. Bogd —
  // a registry alias for Sky Resort — so mid-round to-par still posts.
  assert.equal(resolveCourse('Mt. Bogd').key, 'sky');
  const tn = TN(
    { u1: { name: 'Бат' } },
    { u1: { 1: { 1: 4, 2: 4 } } },
    { rounds: 1, course: '', venue: 'Mt. Bogd' });
  const [e] = spEntries(tn);
  assert.equal(e.total, -1);
  assert.equal(e.thru, '2');
});

// ---- Player card + stats (the PGA-style read-only view's engine) ----

// Sky's front nine: 5 4 4 3 5 4 4 3 4 (36), back: 4 4 5 3 4 4 4 3 5 (36).
const SKY = (players, scores, extra = {}) =>
  TN(players, scores, { rounds: 1, course: 'sky', ...extra });

test('holeDiffClass buckets a hole the way the printed card does', () => {
  assert.equal(holeDiffClass(3, 5), 'eagle');
  assert.equal(holeDiffClass(1, 4), 'eagle');     // an albatross folds in
  assert.equal(holeDiffClass(3, 4), 'birdie');
  assert.equal(holeDiffClass(4, 4), 'par');
  assert.equal(holeDiffClass(5, 4), 'bogey');
  assert.equal(holeDiffClass(6, 4), 'double');
  assert.equal(holeDiffClass(9, 4), 'double');
  assert.equal(holeDiffClass(4, null), null);
  assert.equal(holeDiffClass(null, 4), null);
  assert.equal(holeDiffClass(0, 4), null);
});

test('spSegment sums a nine and carries its FULL par', () => {
  const pars = coursePars('sky');
  assert.deepEqual(spSegment(fullRound(4), pars, 1, 9), { gross: 36, holesIn: 9, toPar: 0, par: 36 });
  assert.deepEqual(spSegment(fullRound(4), pars, 10, 18), { gross: 36, holesIn: 9, toPar: 0, par: 36 });
  assert.equal(spSegment(fullRound(4), pars, 1, 18).par, 72);
  // A part-played nine still prints the whole nine's par.
  const three = { 1: 5, 2: 4, 3: 4 };
  assert.deepEqual(spSegment(three, pars, 1, 9), { gross: 13, holesIn: 3, toPar: 0, par: 36 });
  // No registry pars → par null, strokes still counted.
  assert.deepEqual(spSegment(three, null, 1, 9), { gross: 13, holesIn: 3, toPar: null, par: null });
});

test('spPlayerCard reads each hole against its par', () => {
  const r1 = fullRound(4); r1[1] = 3; r1[4] = 2; r1[13] = 6;  // eagle, birdie, double
  const card = spPlayerCard(SKY({ u1: { name: 'Бат', hcp: 8 } }, { u1: { 1: r1 } }), 'u1', 1);
  assert.equal(card.hasPars, true);
  assert.equal(card.holes[0].cls, 'eagle');     // 3 on the par 5
  assert.equal(card.holes[3].cls, 'birdie');    // 2 on the par 3
  assert.equal(card.holes[12].cls, 'double');   // 6 on the par 3
  assert.equal(card.holes[1].cls, 'par');
  assert.equal(card.holes[0].si, 5);            // Sky's stroke index for hole 1
  assert.equal(card.thru, 'F');
});

test('spPlayerCard runs the score through the turn', () => {
  const r1 = fullRound(4); r1[1] = 3; r1[4] = 2; r1[13] = 6;
  const card = spPlayerCard(SKY({ u1: { name: 'Бат' } }, { u1: { 1: r1 } }), 'u1', 1);
  // −2 after the eagle, and the last cell is the round's to-par.
  assert.equal(card.holes[0].running, -2);
  assert.equal(card.holes[17].running, card.total.toPar);
  assert.equal(card.front.gross + card.back.gross, card.total.gross);
  assert.deepEqual([card.front.par, card.back.par, card.total.par], [36, 36, 72]);
});

test('spPlayerCard without registry pars keeps strokes, drops the reading', () => {
  const card = spPlayerCard(
    TN({ u1: { name: 'Бат' } }, { u1: { 1: fullRound(4) } }, { rounds: 1, course: '', venue: 'Nowhere' }),
    'u1', 1);
  assert.equal(card.hasPars, false);
  assert.ok(card.holes.every(h => h.par === null && h.cls === null && h.running === null));
  assert.equal(card.total.gross, 72);
  assert.equal(card.total.par, null);   // never synthesized from tn.par
  assert.equal(card.thru, 'F');
});

test('spPlayerCard handles a partial round and an untouched one', () => {
  const seven = {}; for (let h = 1; h <= 7; h++) seven[h] = 4;
  const tn = SKY({ u1: { name: 'Бат' } }, { u1: { 1: seven } }, { rounds: 2 });
  const card = spPlayerCard(tn, 'u1', 1);
  assert.equal(card.total.holesIn, 7);
  assert.equal(card.thru, '7');
  assert.equal(card.back.holesIn, 0);
  assert.equal(card.holes[7].running, null);
  const idle = spPlayerCard(tn, 'u1', 2);
  assert.equal(idle.thru, '');
  assert.ok(idle.holes.every(h => h.strokes === null));
  assert.equal(spPlayerCard(tn, 'nobody', 1), null);
});

test('spPlayerStats counts the scoring spread', () => {
  // 1 eagle, 3 birdies, 10 pars, 3 bogeys, 1 triple.
  const r = {}; const pars = coursePars('sky');
  for (let h = 1; h <= 18; h++) r[h] = pars[h];
  r[1] = pars[1] - 2; r[2] = pars[2] - 1; r[3] = pars[3] - 1; r[5] = pars[5] - 1;
  r[10] = pars[10] + 1; r[11] = pars[11] + 1; r[12] = pars[12] + 1; r[13] = pars[13] + 3;
  const s = spPlayerStats(SKY({ u1: { name: 'Бат' } }, { u1: { 1: r } }), 'u1', null);
  assert.deepEqual(s.dist, { eagle: 1, birdie: 3, par: 10, bogey: 3, double: 1 });
  assert.equal(s.best.cls, 'eagle');
  assert.equal(s.best.hole, 1);
  assert.equal(s.worst.diff, 3);
  assert.equal(s.worst.hole, 13);
});

test('spPlayerStats averages by par type', () => {
  const s = spPlayerStats(SKY({ u1: { name: 'Бат' } }, { u1: { 1: fullRound(4) } }), 'u1', null);
  assert.equal(s.byPar[3].count, 4);            // Sky has four par 3s
  assert.equal(s.byPar[3].avg, 4);
  assert.equal(s.byPar[3].toPar, 1);
  assert.equal(s.byPar[4].toPar, 0);
  assert.equal(s.byPar[5].toPar, -1);
});

test('spPlayerStats aggregates rounds and scopes to one', () => {
  const r2 = fullRound(4); r2[1] = 6;
  const tn = SKY({ u1: { name: 'Бат' } }, { u1: { 1: fullRound(4), 2: r2 } }, { rounds: 2 });
  const all = spPlayerStats(tn, 'u1', null);
  assert.equal(all.roundsPlayed, 2);
  assert.equal(all.roundsComplete, 2);
  assert.equal(all.holesPlayed, 36);
  assert.equal(all.gross, 72 + 74);
  assert.equal(all.scoringAvg, 73);
  assert.equal(all.front.gross, 36 + 38);   // R2's opening 6 lands on the front nine
  assert.equal(all.rounds.length, 2);
  const one = spPlayerStats(tn, 'u1', 1);
  assert.equal(one.holesPlayed, 18);
  assert.equal(one.gross, 72);
  assert.equal(one.scoringAvg, 72);
  assert.equal(one.rounds.length, 2);            // the list always shows every round
});

test('spPlayerStats nets off the HCP per completed round', () => {
  const two = { u1: { 1: fullRound(4), 2: fullRound(4) } };
  const withHcp = spPlayerStats(SKY({ u1: { name: 'Бат', hcp: 8 } }, two, { rounds: 2 }), 'u1', null);
  assert.equal(withHcp.net, 144 - 16);
  const noHcp = spPlayerStats(SKY({ u1: { name: 'Бат' } }, two, { rounds: 2 }), 'u1', null);
  assert.equal(noHcp.net, null);
  // A round still on the course doesn't earn its allowance yet.
  const part = { u1: { 1: fullRound(4), 2: { 1: 4, 2: 4 } } };
  const mid = spPlayerStats(SKY({ u1: { name: 'Бат', hcp: 8 } }, part, { rounds: 2 }), 'u1', null);
  assert.equal(mid.roundsComplete, 1);
  assert.equal(mid.net, mid.gross - 8);
});

test('spPlayerStats survives WD, manual players and a course with no card', () => {
  const eleven = {}; for (let h = 1; h <= 11; h++) eleven[h] = 4;
  const wd = spPlayerStats(SKY({ u1: { name: 'Бат', status: 'WD' } }, { u1: { 1: eleven } }), 'u1', null);
  assert.equal(wd.status, 'WD');
  assert.equal(wd.holesPlayed, 11);
  assert.equal(wd.roundsComplete, 0);
  assert.equal(wd.scoringAvg, null);
  assert.equal(wd.net, null);
  assert.equal(wd.dist.par + wd.dist.birdie + wd.dist.bogey + wd.dist.eagle + wd.dist.double, 11);

  const manual = spPlayerStats(SKY({ p_x: { name: 'Зочин' } }, { p_x: { 1: { 1: 5, 2: 4 } } }), 'p_x', null);
  assert.equal(manual.name, 'Зочин');
  assert.equal(manual.holesPlayed, 2);

  const bare = spPlayerStats(
    TN({ u1: { name: 'Бат' } }, { u1: { 1: fullRound(4) } }, { rounds: 1, course: '', venue: 'Nowhere' }),
    'u1', null);
  assert.equal(bare.hasPars, false);
  assert.equal(bare.dist, null);
  assert.equal(bare.byPar, null);
  assert.equal(bare.best, null);
  assert.equal(bare.toPar, null);
  assert.equal(bare.gross, 72);
  assert.equal(bare.holeAvg, 4);
  assert.equal(spPlayerStats(SKY({ u1: { name: 'Бат' } }, {}), 'nobody', null), null);
});

test('spPlayerStats reports the field average over the same scope', () => {
  const tn = SKY({ u1: { name: 'Бат' }, u2: { name: 'Дорж' }, u3: { name: 'Сараа' } },
    { u1: { 1: fullRound(4) }, u2: { 1: fullRound(5) }, u3: { 1: { 1: 4 } } });
  const s = spPlayerStats(tn, 'u1', null);
  assert.equal(s.fieldAvg, (72 + 90) / 2);   // only complete rounds count
});

// ---- stableford ----

// SKY() above already builds a one-round tournament on the registry course,
// so pars and stroke indexes are known throughout this section.

test('tnScoring: missing or unknown reads as strokes, and drives the direction', () => {
  assert.equal(tnScoring({}), 'strokes');
  assert.equal(tnScoring({ spScoring: 'nonsense' }), 'strokes');
  assert.equal(tnScoring({ spScoring: 'stableford' }), 'stableford');
  assert.equal(tnHigherWins({}), false);
  assert.equal(tnHigherWins({ spScoring: 'stableford' }), true);
});

test('spMetricFor: Stableford ignores the viewer gross/net toggle', () => {
  const sf = { spScoring: 'stableford' };
  assert.equal(spMetricFor(sf, 'net'), 'stableford');
  assert.equal(spMetricFor(sf, 'gross'), 'stableford');
  assert.equal(spMetricFor({}, 'net'), 'net');
  assert.equal(spMetricFor({}, 'gross'), 'gross');
});

test('spEntries stableford: total carries points, strokes keep their meaning', () => {
  const tn = SKY({ u1: { name: 'Бат', hcp: 10 } }, { u1: { 1: fullRound(4) } });
  const [gross] = spEntries(tn, 'gross');
  const [pts] = spEntries(tn, 'stableford');
  assert.equal(gross.total, 72 - 72);             // level par on a par 72
  assert.equal(pts.total, 36 + 10);               // playing to a 10 handicap
  // The stroke figures are untouched, so the card and the scorers read on.
  assert.equal(pts.gross, gross.gross);
  assert.equal(pts.thru, gross.thru);
  assert.equal(pts.netTotal, gross.netTotal);
  assert.equal(pts.hcp, 10);
});

test('spEntries stableford: a round in progress already posts points', () => {
  // The to-par path needs a whole round without registry pars; points do not.
  const tn = SKY({ u1: { name: 'Бат' } }, { u1: { 1: { 1: 5, 2: 4 } } });
  const [e] = spEntries(tn, 'stableford');
  assert.equal(e.total, 4);
  assert.equal(e.thru, '2');
});

test('spEntries stableford: no course card means no points at all', () => {
  const tn = TN({ u1: { name: 'Бат', hcp: 4 } }, { u1: { 1: fullRound(4) } }, { rounds: 1 });
  assert.equal(spEntries(tn, 'stableford')[0].total, null);
  // Strokes still rank as they always did.
  assert.equal(spEntries(tn, 'gross')[0].total, 0);
});

test('spEntries stableford feeds rankEntries: the order is the other way up', () => {
  const rough = fullRound(4); rough[1] = 9;
  const tn = SKY(
    { u1: { name: 'Бат' }, u2: { name: 'Дорж' } },
    { u1: { 1: rough }, u2: { 1: fullRound(4) } });
  const byGross = rankEntries(spEntries(tn, 'gross'), {});
  assert.equal(byGross[0].name, 'Дорж');
  const byPoints = rankEntries(spEntries(tn, 'stableford'), { higherWins: true });
  assert.equal(byPoints[0].name, 'Дорж');   // still ahead — more points too
  assert.equal(byPoints[0].posLabel, '1');
  // Flip it: a player who scores more points must lead the points board even
  // though they took more strokes than nobody-scored.
  assert.ok(byPoints[0].total > byPoints[1].total);
});

test('rankEntries higherWins: ties, no-scores and withdrawals all hold', () => {
  const E = (name, total, thru = 'F', status = '') => ({ name, total, thru, status, rounds: [total] });
  const ranked = rankEntries([
    E('a', 30), E('b', 30), E('c', 20), E('none', null, ''), E('gone', 12, 'F', 'WD')
  ], { higherWins: true });
  assert.deepEqual(ranked.map(e => e.posLabel), ['T1', 'T1', '3', '–', 'WD']);
  assert.deepEqual(ranked.map(e => e.name), ['a', 'b', 'c', 'none', 'gone']);
});

test('the cut keeps the top N and ties whichever way the board runs', () => {
  const E = (name, r1, r2) => ({ name, total: r1 + r2, thru: 'F', rounds: [r1, r2] });
  const points = rankEntries(
    [E('p1', 40, 5), E('p2', 35, 5), E('p3', 35, 5), E('p4', 10, 5)],
    { cutAfterRound: 1, cutSize: 2, higherWins: true });
  assert.deepEqual(points.filter(e => e.status === 'CUT').map(e => e.name), ['p4']);
  const strokes = rankEntries(
    [E('p1', -4, 1), E('p2', 0, 1), E('p3', 0, 1), E('p4', 9, 1)],
    { cutAfterRound: 1, cutSize: 2 });
  assert.deepEqual(strokes.filter(e => e.status === 'CUT').map(e => e.name), ['p4']);
  // cutSet on its own agrees with what rankEntries stamped.
  const field = [E('p1', 40, 5), E('p2', 35, 5), E('p3', 35, 5), E('p4', 10, 5)];
  const out = cutSet(field, { cutAfterRound: 1, cutSize: 2, higherWins: true });
  assert.equal(out.size, 1);
  assert.ok(out.has(field[3]));
});

test('the standings draw sends the points leader out last too', () => {
  const tn = SKY({
    u1: { name: 'Бат' }, u2: { name: 'Дорж' }, u3: { name: 'Сараа' }, u4: { name: 'Тулга' }
  }, {
    u1: { 1: fullRound(6) },   // fewest points
    u2: { 1: fullRound(5) },
    u3: { 1: fullRound(4) },
    u4: { 1: fullRound(3) }    // most points
  }, { spScoring: 'stableford' });
  const groups = drawGroups(tn, { method: 'standings', size: 2 });
  assert.equal(groups.at(-1).at(-1), 'u4');
  // The same field scored in strokes puts the LOW scorer out last.
  const strokes = drawGroups({ ...tn, spScoring: 'strokes' }, { method: 'standings', size: 2 });
  assert.equal(strokes.at(-1).at(-1), 'u4');
});

test('spPlayerCard carries the Stableford reading of every hole', () => {
  const tn = SKY({ u1: { name: 'Бат', hcp: 10 } }, { u1: { 1: fullRound(4) } });
  const card = spPlayerCard(tn, 'u1', 1);
  assert.equal(card.holes.reduce((n, h) => n + (h.points ?? 0), 0), 46);
  assert.equal(card.holes.filter(h => h.given).length, 10);
  const si1 = card.holes.find(h => h.si === 1);
  assert.equal(si1.given, 1);
  assert.equal(si1.points, 3);   // net birdie on the hardest hole
});

// ---- Team events (scramble) ----

const TEAM = await import('../src/strokeplay.js');

// A team event: two teams of two, their four members left in sp.players so
// they carry the flight pointer the database rules read.
const TEAM_TN = (extra = {}) => ({
  format: 'scramble', par: 72, rounds: 1, spTeamSize: 2,
  sp: {
    players: {
      'u1+u2': { kind: 'team', name: 'Бат / Дорж', hcp: 9, members: { u1: true, u2: true }, groups: { 1: 'g1' } },
      'u3+u4': { kind: 'team', name: 'Сараа / Тулга', hcp: 5, members: { u3: true, u4: true }, groups: { 1: 'g1' } },
      u1: { name: 'Бат', userId: 'u1', hcp: 8, groups: { 1: 'g1' } },
      u2: { name: 'Дорж', userId: 'u2', hcp: 12, groups: { 1: 'g1' } },
      u3: { name: 'Сараа', userId: 'u3', hcp: 4, groups: { 1: 'g1' } },
      u4: { name: 'Тулга', userId: 'u4', hcp: 6, groups: { 1: 'g1' } }
    },
    scores: { 'u1+u2': { 1: fullRound(4) }, 'u3+u4': { 1: fullRound(4) } },
    groups: { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u1+u2': true, 'u3+u4': true } } } }
  },
  ...extra
});

test('a team event is recognised, and only scramble is one', () => {
  assert.ok(TEAM.tnIsTeam({ format: 'scramble' }));
  for (const f of ['stroke', 'match', 'ryder', undefined]) {
    assert.ok(!TEAM.tnIsTeam({ format: f }), String(f));
  }
});

test('team size is the organiser\'s choice, and four is the default', () => {
  assert.equal(TEAM.tnTeamSize({ spTeamSize: 2 }), 2);
  assert.equal(TEAM.tnTeamSize({ spTeamSize: '2' }), 2);
  assert.equal(TEAM.tnTeamSize({ spTeamSize: 4 }), 4);
  // Anything unset or unrecognised is the club scramble: a flight is a team.
  assert.equal(TEAM.tnTeamSize({}), 4);
  assert.equal(TEAM.tnTeamSize({ spTeamSize: 3 }), 4);
});

test('only two-player teams can meet inside a flight', () => {
  const t = (extra) => TEAM.tnTeamRank({ format: 'scramble', ...extra });
  assert.equal(t({ spTeamSize: 2, spTeamRank: 'match' }), 'match');
  assert.equal(t({ spTeamSize: 2, spTeamRank: 'board' }), 'board');
  assert.equal(t({ spTeamSize: 2 }), 'board');
  // Four to a team IS the flight, so there is nobody to play — always a board.
  assert.equal(t({ spTeamSize: 4, spTeamRank: 'match' }), 'board');
  // And an individual event is never a team contest at all.
  assert.equal(TEAM.tnTeamRank({ format: 'stroke', spTeamRank: 'match' }), 'board');
});

test('a team id is its members sorted, so rebuilding it finds the scores', () => {
  assert.equal(TEAM.teamKeyOf(['u2', 'u1']), 'u1+u2');
  assert.equal(TEAM.teamKeyOf(['u1', 'u2']), TEAM.teamKeyOf(['u2', 'u1']));
  assert.equal(TEAM.teamKeyOf(['u3', 'u1', 'u2', 'u4']), 'u1+u2+u3+u4');
  assert.equal(TEAM.teamKeyOf([]), '');
});

test('the board ranks teams, and never their members', () => {
  const tn = TEAM_TN();
  const entries = spEntries(tn, 'gross');
  assert.deepEqual(entries.map(e => e.pid).sort(), ['u1+u2', 'u3+u4']);
  assert.deepEqual(entries.map(e => e.name).sort(), ['Бат / Дорж', 'Сараа / Тулга']);
  // Both teams shot 72 on a par 72 — level, and the team handicap is the
  // organiser's hand-entered number, not anything derived from the members.
  entries.forEach(e => { assert.equal(e.total, 0); assert.equal(e.gross, 72); });
  assert.equal(entries.find(e => e.pid === 'u1+u2').hcp, 9);
  // A team is nobody's card, so it carries no userId — that null is what keeps
  // the home tee card and the WHS post, which both read one, off a team.
  entries.forEach(e => assert.equal(e.userId, null));
  // The board still has to mark a member's own team, so the members ride along
  // by id instead. A single player's entry carries no such list.
  assert.deepEqual(entries.find(e => e.pid === 'u1+u2').memberIds.sort(), ['u1', 'u2']);
  assert.deepEqual(entries.find(e => e.pid === 'u3+u4').memberIds.sort(), ['u3', 'u4']);
  // A person's entry carries no such list, in either kind of event.
  assert.equal(spEntries({ ...tn, format: 'stroke' }).find(e => e.pid === 'u1').memberIds, undefined);
  // Net ranks by the team handicap: 72 − 9 beats 72 − 5 the other way round.
  const net = spEntries(tn, 'net');
  assert.equal(net.find(e => e.pid === 'u1+u2').netTotal, 63);
  assert.equal(net.find(e => e.pid === 'u3+u4').netTotal, 67);
});

test('an individual event still ranks people, and ignores a stray team', () => {
  // Switching a scramble back to stroke play must not rank the team entries.
  const tn = { ...TEAM_TN(), format: 'stroke' };
  const pids = spEntries(tn, 'gross').map(e => e.pid);
  assert.ok(pids.includes('u1'), 'the members are back on the board');
  assert.ok(pids.includes('u1+u2'), 'and the stray team still shows as an entry');
  // Nothing is lost either way — the scores are the same record.
  assert.equal(spEntries(tn, 'gross').find(e => e.pid === 'u1+u2').gross, 72);
});

test('the draw sends teams out in a team event and people in an individual one', () => {
  const { drawGroups } = TEAM;
  const teamDraw = drawGroups(TEAM_TN(), { method: 'random', size: 4, rnd: () => 0 });
  assert.deepEqual(teamDraw.flat().sort(), ['u1+u2', 'u3+u4']);
  // The same record read as stroke play draws the four people, not the teams.
  const soloDraw = drawGroups({ ...TEAM_TN(), format: 'stroke' }, { method: 'random', size: 4, rnd: () => 0 });
  assert.deepEqual(soloDraw.flat().sort(), ['u1', 'u2', 'u3', 'u4']);
});

test('a team member may enter their team\'s score, on the flight pointer', () => {
  const { players } = TEAM_TN().sp;
  const bat = { id: 'u1', role: 'user' };
  const outsider = { id: 'u9', role: 'user' };
  // The same rule the database enforces: same flight, same round.
  assert.ok(canScoreSp(bat, 'u1+u2', players, 1));
  assert.ok(canScoreSp(bat, 'u3+u4', players, 1), 'and their opponents, as in any flight');
  assert.ok(!canScoreSp(outsider, 'u1+u2', players, 1));
  // Without a round there is no flight to share, so only officials pass.
  assert.ok(!canScoreSp(bat, 'u1+u2', players));
  assert.ok(canScoreSp({ id: 'x', role: 'marshal' }, 'u1+u2', players));
});

test('spTeams reads the roster: who is on a team and who is spare', () => {
  const tn = TEAM_TN();
  const { teams, free } = TEAM.spTeams(tn);
  assert.equal(teams.length, 2);
  assert.deepEqual(teams.map(t => t.pid).sort(), ['u1+u2', 'u3+u4']);
  assert.deepEqual(teams.find(t => t.pid === 'u1+u2').memberIds.sort(), ['u1', 'u2']);
  assert.deepEqual(free, [], 'all four are claimed');

  // Add a fifth player nobody has picked yet.
  tn.sp.players.u5 = { name: 'Ганаа', userId: 'u5' };
  assert.deepEqual(TEAM.spTeams(tn).free.map(p => p.pid), ['u5']);
  assert.equal(TEAM.spTeams({}).teams.length, 0);
});

test('a team ranks and cuts through the existing board, untouched', () => {
  const tn = TEAM_TN();
  tn.sp.scores['u1+u2'][1] = { ...fullRound(4), 1: 3 };     // 71 to 72
  const ranked = rankEntries(spEntries(tn, 'gross'), {});
  assert.equal(ranked[0].pid, 'u1+u2');
  assert.equal(ranked[0].posLabel, '1');
  assert.equal(ranked[1].posLabel, '2');

  // And the cut takes teams out by the same code path — two rounds, the cut
  // after the first, and it only bites once round two is under way.
  const two = TEAM_TN({ rounds: 2, cutAfterRound: 1, cutSize: 1 });
  two.sp.scores['u1+u2'] = { 1: { ...fullRound(4), 1: 3 }, 2: fullRound(4) };
  two.sp.scores['u3+u4'] = { 1: fullRound(4), 2: fullRound(4) };
  const cutTeams = cutSet(spEntries(two, 'gross'), { cutAfterRound: 1, cutSize: 1 });
  assert.equal(cutTeams.size, 1);
  const cutBoard = rankEntries(spEntries(two, 'gross'), { cutAfterRound: 1, cutSize: 1 });
  assert.equal(cutBoard.find(e => e.pid === 'u3+u4').status, 'CUT');
  assert.equal(cutBoard.find(e => e.pid === 'u1+u2').posLabel, '1');
});

test('a two-team flight reads as a match, off the hand-entered team handicaps', () => {
  // Sky Resort's card gives the stroke indexes; both teams level par gross.
  const tn = TEAM_TN({ course: 'sky', spTeamRank: 'match' });
  const m = TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']);
  // Team hcp 9 against 5: the difference of four lands on SI 1-4 (holes 9,
  // 12, 2, 15), so team A wins exactly those and halves the rest — 4 & 3.
  assert.deepEqual(m.allowance, { net: true, base: 5, a: 4, b: 0 });
  const won = Object.entries(m.holes).filter(([, v]) => v === 'a').map(([h]) => Number(h));
  assert.deepEqual(won, [2, 9, 12, 15]);
  assert.equal(m.status, '4 & 3');
  assert.equal(m.settled.winner, 'a');
  assert.equal(m.settled.thru, 15);
});

test('the flight match stops at a hole either team has not finished', () => {
  const tn = TEAM_TN({ course: 'sky' });
  tn.sp.players['u1+u2'].hcp = 5;                 // level with u3+u4 → gross reading
  tn.sp.scores['u1+u2'][1] = { 1: 4, 2: 4, 3: 4 };
  tn.sp.scores['u3+u4'][1] = { 1: 5, 2: 4 };
  const m = TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']);
  assert.equal(m.holes[1], 'a');
  assert.equal(m.holes[2], 'h');
  assert.equal(m.holes[3], undefined, 'team B has not finished the third');
  assert.equal(m.settled.thru, 2);
  assert.equal(m.status, '1 UP');
  assert.equal(m.allowance.a + m.allowance.b, 0);
});

test('a missing team handicap makes the flight match gross, and odd flights are no match', () => {
  const tn = TEAM_TN({ course: 'sky' });
  delete tn.sp.players['u3+u4'].hcp;
  const m = TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']);
  assert.equal(m.allowance.net, false);
  assert.equal(m.allowance.a, 0);
  // Level par each, no strokes anywhere: halved all the way.
  assert.equal(m.status, 'HALVED');
  // One team, three teams, or a person in the list: nothing to draw.
  assert.equal(TEAM.spFlightMatch(tn, 1, ['u1+u2']), null);
  assert.equal(TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4', 'u1']), null);
  assert.equal(TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u1']), null);
  assert.equal(TEAM.spFlightMatch(tn, 1, null), null);
});

// ---- Fourball and foursome tournaments ----

// A fourball: two pairs, every member on their own card. Sky's card gives the
// stroke indexes (SI 1 = hole 9, SI 18 = hole 10).
const FB_TN = (extra = {}) => ({
  format: 'fourball', course: 'sky', par: 72, rounds: 1, spTeamRank: 'board',
  sp: {
    players: {
      'u1+u2': { kind: 'team', name: 'Бат / Дорж', members: { u1: true, u2: true }, groups: { 1: 'g1' } },
      'u3+u4': { kind: 'team', name: 'Сараа / Тулга', members: { u3: true, u4: true }, groups: { 1: 'g1' } },
      u1: { name: 'Бат', userId: 'u1', hcp: 12, groups: { 1: 'g1' } },
      u2: { name: 'Дорж', userId: 'u2', hcp: 6, groups: { 1: 'g1' } },
      u3: { name: 'Сараа', userId: 'u3', hcp: 4, groups: { 1: 'g1' } },
      u4: { name: 'Тулга', userId: 'u4', hcp: 4, groups: { 1: 'g1' } }
    },
    scores: {},
    groups: { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u1+u2': true, 'u3+u4': true } } } }
  },
  ...extra
});

test('fourball and foursome are team events; only scramble and foursome play one ball', () => {
  for (const f of ['scramble', 'fourball', 'foursome']) assert.ok(TEAM.tnIsTeam({ format: f }), f);
  for (const f of ['stroke', 'match', 'ryder']) assert.ok(!TEAM.tnIsTeam({ format: f }), f);
  assert.ok(TEAM.tnOneBall({ format: 'scramble' }));
  assert.ok(TEAM.tnOneBall({ format: 'foursome' }));
  // The distinction the WHS guard turns on: a fourball member's card is real.
  assert.ok(!TEAM.tnOneBall({ format: 'fourball' }));
  assert.ok(!TEAM.tnOneBall({ format: 'stroke' }));
  assert.deepEqual(TEAM.TN_TEAM_FORMATS, ['scramble', 'fourball', 'foursome']);
});

test('fourball and foursome are pairs whatever the size field says', () => {
  assert.equal(TEAM.tnTeamSize({ format: 'fourball', spTeamSize: 4 }), 2);
  assert.equal(TEAM.tnTeamSize({ format: 'foursome' }), 2);
  assert.equal(TEAM.tnTeamSize({ format: 'scramble' }), 4);
  // So both can be read as a flight match, which a four-player team never can.
  assert.equal(TEAM.tnTeamRank({ format: 'fourball', spTeamRank: 'match' }), 'match');
  assert.equal(TEAM.tnTeamRank({ format: 'foursome', spTeamRank: 'match' }), 'match');
});

test('fourball: the team scores its best ball on every hole, off full handicaps by SI', () => {
  const tn = FB_TN();
  // Hole 9 is SI 1: Бат (12) and Дорж (6) both get a stroke there. Hole 10 is
  // SI 18: nobody does. Everyone else is quiet.
  tn.sp.scores = { u1: { 1: { 9: 5, 10: 4 } }, u2: { 1: { 9: 5, 10: 6 } } };
  const r = TEAM.fourballRound(tn, tn.sp.players['u1+u2'], 1);
  assert.deepEqual(r.grossRound, { gross: 9, holesIn: 2, toPar: 1 });   // 5 + 4 against pars 4 + 4
  assert.deepEqual(r.netRound, { gross: 8, holesIn: 2, toPar: 0 });     // (5 − 1) + 4
  // Par 4 with a stroke is a net par, two points; a plain par is two points.
  assert.deepEqual(r.pointsRound, { points: 4, holesIn: 2, parsKnown: true });
  // The printed card needs the ball itself, hole by hole — the same strokes
  // the tallies above are the sum of, and nothing for a hole neither played.
  assert.deepEqual(r.holes, { 9: 5, 10: 4 });
});

test('fourball: one ball is enough, and a hole with neither ball stays open', () => {
  const tn = FB_TN();
  tn.sp.scores = { u1: { 1: { 1: 6 } }, u2: { 1: { 2: 4 } } };
  const r = TEAM.fourballRound(tn, tn.sp.players['u1+u2'], 1);
  assert.equal(r.grossRound.holesIn, 2);
  assert.equal(r.grossRound.gross, 10);
  // One partner's ball on each hole, and hole 3 absent rather than zero.
  assert.deepEqual(r.holes, { 1: 6, 2: 4 });
  // Nothing on hole 3 from either partner: the round is thru 2, not 3.
  const e = spEntries(tn, 'gross').find(x => x.pid === 'u1+u2');
  assert.equal(e.thru, '2');
});

test('fourball: the board ranks the pairs by their derived best ball, gross and net', () => {
  const tn = FB_TN();
  // Level par from everyone, except Бат bogeys the first and Дорж birdies the ninth.
  const level = fullRound(4);
  tn.sp.scores = {
    u1: { 1: { ...level, 1: 5 } }, u2: { 1: { ...level, 9: 3 } },
    u3: { 1: { ...level } }, u4: { 1: { ...level } }
  };
  const gross = spEntries(tn, 'gross');
  assert.deepEqual(gross.map(e => e.pid).sort(), ['u1+u2', 'u3+u4']);
  const a = gross.find(e => e.pid === 'u1+u2');
  // Best ball: 4 on the first (Дорж), 3 on the ninth (Дорж), 4 everywhere else = 71.
  assert.equal(a.gross, 71);
  assert.equal(a.total, -1);
  assert.equal(a.thru, 'F');
  assert.equal(a.hcp, null, 'a fourball team carries no team handicap');
  assert.equal(a.userId, null);
  // Net: every member off their full handicap by SI. Бат 12 + Дорж 6 give the
  // pair a stroke on every one of the 12 hardest holes at least, so the net
  // total is well under the gross.
  const net = spEntries(tn, 'net').find(e => e.pid === 'u1+u2');
  assert.ok(net.total < a.total, `net ${net.total} beats gross ${a.total}`);
  assert.equal(net.netTotal, 71 + net.total - a.total);
  // The members themselves are never on the board.
  assert.ok(!gross.some(e => e.pid === 'u1'));
});

test('fourball: Stableford takes the best points ball on every hole', () => {
  const tn = FB_TN({ spScoring: 'stableford' });
  const level = fullRound(4);
  tn.sp.scores = { u1: { 1: level }, u2: { 1: level }, u3: { 1: level }, u4: { 1: level } };
  const pts = spEntries(tn, 'stableford');
  const a = pts.find(e => e.pid === 'u1+u2');
  const b = pts.find(e => e.pid === 'u3+u4');
  // Level par gross is 36 points; the higher-handicap pair banks Бат's 12
  // strokes as net birdies on the 12 hardest holes: 36 + 12.
  assert.equal(a.total, 48);
  assert.equal(b.total, 40);              // Сараа/Тулга, 4 strokes each on the same four holes
});

test('fourball flight match: best net ball a side, everyone off the lowest of the four', () => {
  const tn = FB_TN({ spTeamRank: 'match' });
  const level = fullRound(4);
  tn.sp.scores = { u1: { 1: level }, u2: { 1: level }, u3: { 1: level }, u4: { 1: level } };
  const m = TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']);
  assert.equal(m.allowance.net, true);
  assert.equal(m.allowance.base, 4);
  assert.deepEqual(m.allowance.strokes, { u1: 8, u2: 2, u3: 0, u4: 0 });
  // Level par all round: Бат's eight strokes on SI 1–8 win those holes for
  // the pair, and nothing else moves. Eight up with ten to play is not yet a
  // close-out at the eighth of them, so count the holes instead.
  const won = Object.entries(m.holes).filter(([, v]) => v === 'a').map(([h]) => Number(h));
  assert.equal(won.length, 8);
  assert.equal(m.settled.winner, 'a');
  assert.ok(m.status.includes('&'), m.status);   // closed out before the 18th
});

test('fourball flight match: one ball is enough, neither ball stops the walk', () => {
  const tn = FB_TN({ spTeamRank: 'match' });
  tn.sp.players.u1.hcp = tn.sp.players.u2.hcp = tn.sp.players.u3.hcp = tn.sp.players.u4.hcp = 4;   // gross reading
  tn.sp.scores = { u1: { 1: { 1: 4, 2: 4 } }, u2: { 1: { 1: 5 } }, u3: { 1: { 1: 5, 2: 5 } }, u4: { 1: { 1: 5 } } };
  const m = TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']);
  assert.equal(m.holes[1], 'a');
  assert.equal(m.holes[2], 'a', 'Дорж picked up on the second — Бат\'s ball still counts');
  assert.equal(m.settled.thru, 2);
  delete tn.sp.scores.u3[1][2];
  assert.equal(TEAM.spFlightMatch(tn, 1, ['u1+u2', 'u3+u4']).settled.thru, 1, 'the third team has no ball on the second');
});

test('a foursome is a scramble with a different rulebook: one ball under the team key', () => {
  const tn = TEAM_TN({ format: 'foursome', course: 'sky' });
  const entries = spEntries(tn, 'gross');
  assert.deepEqual(entries.map(e => e.pid).sort(), ['u1+u2', 'u3+u4']);
  assert.equal(entries[0].gross, 72);
  assert.ok(TEAM.tnOneBall(tn));
  assert.equal(TEAM.tnTeamSize(tn), 2);
  // And the flight match settles off the hand-entered team handicaps.
  assert.equal(TEAM.spFlightMatch({ ...tn, spTeamRank: 'match' }, 1, ['u1+u2', 'u3+u4']).status, '4 & 3');
});

// ---- winners(): who the browse list names, from an already-ranked board ----

test('a clear leader is the only winner', () => {
  const ranked = rankEntries([
    { name: 'Бат', total: -4, thru: 18 },
    { name: 'Дорж', total: -1, thru: 18 },
    { name: 'Сараа', total: 3, thru: 18 },
  ]);
  assert.deepEqual(winners(ranked).map(e => e.name), ['Бат']);
  assert.equal(winners(ranked)[0].posLabel, '1');
});

test('a tie at the top names everybody level there, and nobody below', () => {
  const ranked = rankEntries([
    { name: 'Бат', total: -2, thru: 18 },
    { name: 'Дорж', total: -2, thru: 18 },
    { name: 'Сараа', total: 0, thru: 18 },
  ]);
  assert.deepEqual(winners(ranked).map(e => e.name).sort(), ['Бат', 'Дорж']);
  assert.ok(winners(ranked).every(e => e.posLabel === 'T1'));
});

test('a points contest is read the same way — the ranking already flipped it', () => {
  const ranked = rankEntries([
    { name: 'Бат', total: 31, thru: 18 },
    { name: 'Дорж', total: 38, thru: 18 },
  ], { higherWins: true });
  assert.deepEqual(winners(ranked).map(e => e.name), ['Дорж']);
});

test('a field nobody has posted a score in has no winner', () => {
  assert.deepEqual(winners(rankEntries([{ name: 'Бат' }, { name: 'Дорж' }])), []);
  assert.deepEqual(winners([]), []);
  assert.deepEqual(winners(null), []);
  assert.deepEqual(winners(undefined), []);
});

test('a field that is entirely WD/DQ has no winner either', () => {
  const ranked = rankEntries([
    { name: 'Бат', total: 71, thru: 'WD', status: 'WD' },
    { name: 'Дорж', total: 74, thru: 'DQ', status: 'DQ' },
  ]);
  assert.equal(ranked.every(e => e.rank === Infinity), true);
  assert.deepEqual(winners(ranked), []);
});

// ---- The flight's card: spFlightGrid / spFollowHole ----

test('a stroke flight is one row per player, in flight order, with the card’s classes and segments', () => {
  const r1 = fullRound(4); r1[1] = 3; r1[4] = 2; r1[13] = 6;
  const tn = SKY({ u2: { name: 'Дорж', groups: { 1: 'g1' } }, u1: { name: 'Бат', groups: { 1: 'g1' } } },
    { u1: { 1: r1 }, u2: { 1: fullRound(5) } },
    { sp: { players: {}, scores: {}, groups: { 1: { g1: { number: 1, teeTime: '08:00', players: { u1: true, u2: true } } } } } });
  // SKY() spreads `extra` after sp, so put the players/scores back.
  tn.sp.players = { u2: { name: 'Дорж', groups: { 1: 'g1' } }, u1: { name: 'Бат', groups: { 1: 'g1' } } };
  tn.sp.scores = { u1: { 1: r1 }, u2: { 1: fullRound(5) } };
  const grid = TEAM.spFlightGrid(tn, 1, 'g1');
  assert.deepEqual(grid.rows.map(r => [r.pid, r.kind, r.link]), [['u1', 'player', true], ['u2', 'player', true]]);
  assert.equal(grid.rows[0].holes[0].cls, 'eagle');
  assert.equal(grid.rows[0].holes[3].cls, 'birdie');
  assert.equal(grid.rows[0].holes[12].cls, 'double');
  assert.equal(grid.rows[1].holes[0].cls, 'par');       // 5 on the par 5
  assert.deepEqual([grid.rows[0].front.gross, grid.rows[0].back.gross, grid.rows[0].total.gross], [33, 38, 71]);
  assert.equal(grid.rows[0].thru, 'F');
  assert.ok(grid.hasPars);
  assert.ok(grid.complete);
  assert.ok(grid.full.every(Boolean));
  assert.equal(TEAM.spFlightGrid(tn, 1, 'nope'), null);
});

test('a scramble flight shows its teams only; a fourball shows the members and the pair’s best ball', () => {
  const sc = TEAM_TN();
  const scGrid = TEAM.spFlightGrid(sc, 1, 'g1');
  assert.deepEqual(scGrid.rows.map(r => [r.pid, r.kind]), [['u1+u2', 'team'], ['u3+u4', 'team']]);
  assert.equal(scGrid.rows[0].total.gross, 72);

  const fb = FB_TN();
  fb.sp.scores = { u1: { 1: { 1: 5, 2: 4 } }, u2: { 1: { 1: 4, 2: 5, 3: 3 } }, u3: { 1: { 1: 6 } }, u4: { 1: { 1: 5 } } };
  const grid = TEAM.spFlightGrid(fb, 1, 'g1');
  assert.deepEqual(grid.rows.map(r => [r.pid, r.kind, r.link]), [
    ['u1', 'player', true], ['u2', 'player', true], ['u1+u2', 'pair', false],
    ['u3', 'player', true], ['u4', 'player', true], ['u3+u4', 'pair', false],
  ]);
  const pair = grid.rows[2];
  // Best ball: 4 on the first (Дорж), 4 on the second (Бат), 3 on the third (Дорж alone).
  assert.deepEqual(pair.holes.slice(0, 3).map(h => h.strokes), [4, 4, 3]);
  assert.deepEqual(pair.holes.slice(0, 3).map(h => h.cls), ['birdie', 'par', 'birdie']);
  assert.equal(pair.holes[3].strokes, null);
  assert.equal(pair.front.gross, 11);
  assert.equal(pair.thru, '3');
  // The pair's points are the better of the two members' on each hole.
  assert.equal(pair.holes[0].points, Math.max(grid.rows[0].holes[0].points, grid.rows[1].holes[0].points));
  // "Full" reads off the members' own cards, never the derived pair.
  assert.deepEqual(grid.full.slice(0, 3), [true, false, false]);
  assert.equal(grid.complete, false);
});

test('the flight follows its round from its starting hole', () => {
  const tn = FB_TN();
  tn.sp.groups[1].g1.startHole = 15;
  const g = tn.sp.groups[1].g1;
  const pids = ['u1', 'u2', 'u3', 'u4'];
  assert.equal(TEAM.spFollowHole(tn, g, pids, 1), 15, 'nothing in yet: the first hole off the shotgun');
  pids.forEach(pid => { tn.sp.scores[pid] = { 1: { 15: 4, 16: 4, 17: 3, 18: 5 } }; });
  assert.equal(TEAM.spFollowHole(tn, g, pids, 1), 1, 'through 18 the flight wraps to the first');
  assert.equal(TEAM.spFlightGrid(tn, 1, 'g1').hole, 1);
  delete tn.sp.scores.u3[1][17];
  assert.equal(TEAM.spFollowHole(tn, g, pids, 1), 17, 'one card short on 17 holds the flight there');
  pids.forEach(pid => { tn.sp.scores[pid] = { 1: fullRound(4) }; });
  assert.equal(TEAM.spFollowHole(tn, g, pids, 1), 14, 'all in: the hole before the start');
  assert.ok(TEAM.spFlightGrid(tn, 1, 'g1').complete);
  // No start hole means the first tee.
  delete g.startHole;
  tn.sp.scores.u1[1] = {};
  assert.equal(TEAM.spFollowHole(tn, g, pids, 1), 1);
});

// ---- spLiveStandings: the board as the scorer sees it ----

test('spLiveStandings ranks the field as the board does, marks the flight, and indexes a chip per entry', () => {
  // A round on sky: fours everywhere, the 1st (a par 5) carrying the rest.
  const holes = (gross) => { const h = {}; for (let i = 1; i <= 18; i++) h[i] = 4; h[1] = 4 + (gross - 72); return h; };
  const players = { a: { name: 'A' }, b: { name: 'B' }, c: { name: 'C' }, d: { name: 'D' }, e: { name: 'E', status: 'WD' } };
  const tn = { format: 'stroke', course: 'sky', par: 72, rounds: 1,
    sp: { players, scores: { a: { 1: holes(70) }, b: { 1: holes(72) }, c: { 1: holes(72) }, d: { 1: { 1: 5, 2: 5 } } } } };
  const st = spLiveStandings(tn, ['b', 'd']);
  assert.equal(st.points, false);
  assert.equal(st.boards.length, 1);
  assert.equal(st.boards[0].division, null);
  assert.deepEqual(st.boards[0].rows.map(r => [r.pid, r.posLabel, r.total, r.thru, r.mine]), [
    ['a', '1', -2, 'F', false], ['b', 'T2', 0, 'F', true], ['c', 'T2', 0, 'F', false],
    ['d', '4', 1, '2', true], ['e', 'WD', null, '', false]
  ]);
  assert.deepEqual(st.of.a, { rank: 1, posLabel: '1', total: -2, thru: 'F', status: '', division: null, size: 5 });
  assert.equal(st.of.e.rank, Infinity);
  assert.equal(st.of.zzz, undefined);
  assert.deepEqual(spLiveStandings(tn).boards[0].rows.filter(r => r.mine), [], 'no flight given, nothing marked');
  // Divisions: two boards, each with its own places.
  const div = { ...tn, spDivisions: 'gender', sp: { ...tn.sp, players: {
    a: { name: 'A', division: 'male' }, b: { name: 'B', division: 'male' },
    c: { name: 'C', division: 'female' }, d: { name: 'D', division: 'female' }, e: { name: 'E', status: 'WD', division: 'male' } } } };
  const sd = spLiveStandings(div, ['c']);
  assert.deepEqual(sd.boards.map(b => [b.division, b.rows.map(r => r.pid + ':' + r.posLabel)]), [
    ['male', ['a:1', 'b:2', 'e:WD']], ['female', ['c:1', 'd:2']]
  ]);
  assert.deepEqual([sd.of.c.division, sd.of.c.size, sd.of.c.rank, sd.boards[1].rows[0].mine], ['female', 2, 1, true]);
  // Stableford: points, the higher the better.
  const stb = spLiveStandings({ ...tn, spScoring: 'stableford', sp: { ...tn.sp, players: { a: { name: 'A', hcp: 0 }, b: { name: 'B', hcp: 0 } } } });
  assert.equal(stb.points, true);
  assert.ok(stb.boards[0].rows[0].total > stb.boards[0].rows[1].total);
  assert.equal(stb.boards[0].rows[0].pid, 'a');
  // The cut, once the next round is under way: the cut player has no place.
  const cut = { ...tn, rounds: 2, cutAfterRound: 1, cutSize: 2,
    sp: { ...tn.sp, scores: { ...tn.sp.scores, a: { 1: holes(70), 2: { 1: 4 } } } } };
  const sc = spLiveStandings(cut, ['d']);
  assert.deepEqual([sc.of.d.status, sc.of.d.posLabel, sc.of.d.rank], ['CUT', 'CUT', Infinity]);
  assert.equal(sc.of.b.posLabel, 'T2', 'a tie at the edge is kept');
  // A fourball: the teams are the entries, a member has no line of their own.
  const fb = { format: 'fourball', spTeamSize: 2, course: 'sky', par: 72, rounds: 1, sp: {
    players: { a: { name: 'A' }, b: { name: 'B' }, t1: { kind: 'team', name: 'AB', members: { a: true, b: true } } },
    scores: { a: { 1: holes(74) }, b: { 1: holes(71) } } } };
  const sf = spLiveStandings(fb, ['t1']);
  assert.equal(sf.of.a, undefined);
  assert.deepEqual([sf.of.t1.rank, sf.boards[0].rows[0].mine, sf.boards[0].rows.length], [1, true, 1]);
});

// ---- spFieldComplete: every standing card in ----

test('spFieldComplete: every standing card in for every round — WD, DQ and the cut left out', () => {
  const full = () => { const h = {}; for (let i = 1; i <= 18; i++) h[i] = 4; return h; };
  const part = () => { const h = {}; for (let i = 1; i <= 17; i++) h[i] = 4; return h; };
  const base = { format: 'stroke', course: 'sky', par: 72, rounds: 1,
    sp: { players: { a: { name: 'A' }, b: { name: 'B' }, w: { name: 'W', status: 'WD' } }, scores: {} } };
  const withScores = (scores, extra = {}) => ({ ...base, ...extra, sp: { ...base.sp, scores } });
  assert.equal(spFieldComplete(withScores({ a: { 1: full() }, b: { 1: full() } })), true);
  assert.equal(spFieldComplete(withScores({ a: { 1: full() }, b: { 1: part() } })), false, 'one card short');
  assert.equal(spFieldComplete(withScores({ a: { 1: full() }, b: { 1: full() }, w: { 1: part() } })), true, 'a WD card does not count');
  assert.equal(spFieldComplete(withScores({})), false, 'nothing scored');
  assert.equal(spFieldComplete(withScores({ a: { 1: full() } })), false, 'one card never started');
  // Two rounds: R1 in and R2 not yet is not over; R2 in is.
  assert.equal(spFieldComplete(withScores({ a: { 1: full() }, b: { 1: full() } }, { rounds: 2 })), false);
  assert.equal(spFieldComplete(withScores({ a: { 1: full(), 2: full() }, b: { 1: full(), 2: full() } }, { rounds: 2 })), true);
  // The cut: b missed it and never played R2 — the field is still complete.
  const cut = withScores({ a: { 1: full(), 2: full() }, b: { 1: { ...full(), 1: 9 } } }, { rounds: 2, cutAfterRound: 1, cutSize: 1 });
  assert.equal(spFieldComplete(cut), true);
  // A fourball counts its members' cards.
  const fb = { format: 'fourball', spTeamSize: 2, course: 'sky', par: 72, rounds: 1, sp: {
    players: { a: { name: 'A' }, b: { name: 'B' }, t1: { kind: 'team', name: 'AB', members: { a: true, b: true } } },
    scores: { a: { 1: full() }, b: { 1: part() } } } };
  assert.equal(spFieldComplete(fb), false);
  fb.sp.scores.b = { 1: full() };
  assert.equal(spFieldComplete(fb), true);
  assert.equal(spFieldComplete({ format: 'match', mp: {} }), false, 'not stroke play');
  assert.equal(spFieldComplete(null), false);
});

// ---- spTodayRound: the round whose day it is ----

test('spTodayRound moves on to the next drawn round once the active round\'s day has gone, never back', () => {
  const g = { g1: { number: 1, teeTime: '10:00', players: { a: true } } };
  const tn = { startDate: '2026-09-19', rounds: 2, sp: { players: {}, groups: { 1: g, 2: g } } };
  assert.equal(spTodayRound(tn, 1, '2026-09-19'), 1, 'R1 on its own day');
  assert.equal(spTodayRound(tn, 1, '2026-09-20'), 2, 'the morning after R1, no R2 score yet');
  assert.equal(spTodayRound(tn, 1, '2026-09-21'), 2, 'capped at the last round');
  assert.equal(spTodayRound(tn, 1, '2026-09-18'), 1, 'before the tournament');
  assert.equal(spTodayRound(tn, 2, '2026-09-20'), 2);
  assert.equal(spTodayRound(tn, 2, '2026-09-19'), 2, 'a round with scores is never left');
  assert.equal(spTodayRound({ ...tn, rounds: 3, sp: { players: {}, groups: { 1: g, 2: g, 3: g } } }, 1, '2026-09-21'), 3, 'two days gone → R3');
  // No draw for R2 yet: the schedule stays on the last round that has one.
  assert.equal(spTodayRound({ ...tn, sp: { players: {}, groups: { 1: g } } }, 1, '2026-09-20'), 1);
  assert.equal(spTodayRound({ ...tn, rounds: 3, sp: { players: {}, groups: { 1: g, 3: g } } }, 1, '2026-09-21'), 1, 'R2 undrawn blocks the way to R3');
  // No start date: the active round as it is; the active round is clamped.
  assert.equal(spTodayRound({ ...tn, startDate: '' }, 1, '2026-09-20'), 1);
  assert.equal(spTodayRound(tn, 5, '2026-09-20'), 2);
  assert.equal(spTodayRound(tn, 0, '2026-09-19'), 1);
  assert.equal(spTodayRound({ sp: {} }, undefined, '2026-09-19'), 1, 'a bare record');
  // The local calendar date, zero-padded.
  assert.equal(spLocalDate(new Date(2026, 8, 3, 7, 5).getTime()), '2026-09-03');
  assert.match(spLocalDate(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---- spRoundDate / spTeeOffMs: one day per round ----

test('spRoundDate counts one calendar day per round, across a month end', () => {
  const tn = { startDate: '2026-09-30' };
  assert.equal(spRoundDate(tn, 1), '2026-09-30');
  assert.equal(spRoundDate(tn, 2), '2026-10-01');
  assert.equal(spRoundDate(tn, 3), '2026-10-02');
  assert.equal(spRoundDate(tn, 0), '2026-09-30', 'a bad round reads as the first');
  assert.equal(spRoundDate({ startDate: '' }, 2), '');
  assert.equal(spRoundDate(null, 1), '');
});

test('spTeeOffMs is the round day plus the tee time, null without either', () => {
  const tn = { startDate: '2026-09-30' };
  const r1 = spTeeOffMs(tn, 1, '08:40');
  const r2 = spTeeOffMs(tn, 2, '08:40');
  assert.equal(r2 - r1, 86400000, 'round two tees off a day later');
  const d = new Date(r2);
  assert.deepEqual([d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()], [10, 1, 8, 40]);
  assert.equal(spTeeOffMs(tn, 1, ''), null);
  assert.equal(spTeeOffMs(tn, 1, 'noon'), null);
  assert.equal(spTeeOffMs({ startDate: '' }, 1, '08:40'), null);
});

// ---- spFlightCards: the flights as the Match Center reads matches ----

test('spFlightCards: a flight is LIVE once a score is in, COMPLETED when every card is full, UPCOMING before', () => {
  const full = fullRound(4);
  const half = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 4]));
  const tn = {
    id: 't', format: 'stroke', course: 'sky', rounds: 2, currentRound: 1, par: 72,
    sp: {
      players: {
        u1: { name: 'A', userId: 'u1', groups: { 1: 'g1', 2: 'g2' } },
        u2: { name: 'B', userId: 'u2', groups: { 1: 'g1', 2: 'g2' } },
        u3: { name: 'C', userId: 'u3', groups: { 1: 'g2' } },
        u4: { name: 'D', userId: 'u4', groups: { 1: 'g3' } }
      },
      groups: {
        1: { g1: { number: 1, teeTime: '08:00', players: { u1: true, u2: true } },
             g2: { number: 2, teeTime: '08:10', startHole: 10, players: { u3: true } },
             g3: { number: 3, teeTime: '08:20', players: { u4: true } } },
        2: { g2: { number: 1, teeTime: '09:00', players: { u1: true, u2: true } } }
      },
      scores: { u1: { 1: full }, u2: { 1: full }, u3: { 1: half } }
    }
  };
  const cards = spFlightCards(tn);
  assert.deepEqual(cards.map(c => [c.round, c.number, c.state]), [[1, 1, 'COMPLETED'], [1, 2, 'LIVE'], [1, 3, 'UPCOMING'], [2, 1, 'UPCOMING']]);
  const live = cards[1];
  assert.equal(live.thru, 9);
  assert.equal(live.startHole, 10);
  assert.deepEqual(live.rows.map(r => [r.name, r.holesIn, r.thru]), [['C', 9, '9']]);
  const done = cards[0];
  assert.deepEqual(done.rows.map(r => [r.name, r.gross, r.thru]), [['A', 72, 'F'], ['B', 72, 'F']]);
  assert.equal(done.rows[0].toPar, 0, 'level par on a par-72 course');
  assert.equal(cards[3].rows.length, 2, 'round two lists its own flight');
  assert.deepEqual(spFlightCards({ format: 'stroke', sp: { players: {} } }), []);
});

test('renumberGroups closes the gap a deleted flight leaves, in the order the flights stood', async () => {
  const { renumberGroups } = await import('../src/strokeplay-admin.js');
  const groups = {
    g1: { number: 1, teeTime: '08:00', players: { a: true } },
    g3: { number: 3, teeTime: '08:20', startHole: 10, players: { c: true } },
    g4: { number: 4, teeTime: '08:30', players: { d: true } },
    gx: null
  };
  assert.equal(renumberGroups(groups), groups);
  assert.deepEqual(Object.fromEntries(Object.entries(groups).filter(([, g]) => g).map(([k, g]) => [k, g.number])), { g1: 1, g3: 2, g4: 3 });
  assert.equal(groups.g3.teeTime, '08:20', 'the tee time stays');
  assert.equal(groups.g3.startHole, 10, 'and the start hole');
  // Key order is not flight order: the numbers decide.
  const out = { b: { number: 7, teeTime: '' }, a: { number: 2, teeTime: '' } };
  renumberGroups(out);
  assert.deepEqual([out.a.number, out.b.number], [1, 2]);
  assert.deepEqual(renumberGroups({}), {});
  assert.equal(renumberGroups(null), null);
});

test('groupsNeedRenumber: a gap or a double asks for it, a round in order does not', async () => {
  const { groupsNeedRenumber } = await import('../src/strokeplay-admin.js');
  const g = (number) => ({ number, teeTime: '', players: {} });
  assert.equal(groupsNeedRenumber({ g1: g(1), g3: g(3), g4: g(4) }), true, 'a gap');
  assert.equal(groupsNeedRenumber({ a: g(1), b: g(1), c: g(2) }), true, 'a double');
  assert.equal(groupsNeedRenumber({ a: g(2), b: g(3) }), true, 'not starting at one');
  assert.equal(groupsNeedRenumber({ b: g(2), a: g(1), c: g(3), x: null }), false, 'in order, whatever the key order');
  assert.equal(groupsNeedRenumber({}), false);
  assert.equal(groupsNeedRenumber(null), false);
});

test('appendGroups: one more flight after the last, on the next slot, the rest untouched', async () => {
  const { appendGroups } = await import('../src/strokeplay-admin.js');
  const { shotgunSlots, tnPars } = await import('../src/strokeplay.js');
  // An empty sequential round: the first flight at the first tee.
  const empty = {};
  const [g1] = appendGroups(empty, { round: 2, firstTee: '08:00' });
  assert.ok(g1.startsWith('g_2_'));
  assert.deepEqual(empty[g1], { number: 1, teeTime: '08:00', players: {} });
  // Three sequential flights: the next follows ten minutes on; two at once chain.
  const seq = {
    a: { number: 1, teeTime: '08:00', players: { p: true } },
    b: { number: 2, teeTime: '08:10', players: {} },
    c: { number: 3, teeTime: '08:20', players: {} }
  };
  const [g4, g5] = appendGroups(seq, { round: 1, count: 2, firstTee: '07:00' });
  assert.deepEqual([seq[g4].number, seq[g4].teeTime, seq[g5].number, seq[g5].teeTime], [4, '08:30', 5, '08:40']);
  assert.equal('startHole' in seq[g4], false);
  assert.deepEqual(seq.a, { number: 1, teeTime: '08:00', players: { p: true } }, 'the existing flights stay');
  // A shotgun round drawn earlier — start holes on the flights, the control
  // back at sequential after a reload: the next shotgun slot, timed from the
  // round's own first tee, not the control's.
  const pars = tnPars({ course: 'sky' });
  const shot = {};
  shotgunSlots(pars, 17, { firstTee: '10:00' })
    .forEach((s, i) => { shot[`g_2_${i + 1}`] = { number: i + 1, teeTime: s.teeTime, startHole: s.startHole, players: {} }; });
  const [g18] = appendGroups(shot, { round: 2, shotgun: false, firstTee: '08:00', pars });
  assert.deepEqual(shot[g18], { number: 18, teeTime: '10:10', startHole: 18, players: {} });
  assert.equal(Object.keys(shot).length, 18);
  // An empty round with the control on shotgun: the 1st at the first tee.
  const fresh = {};
  const [s1] = appendGroups(fresh, { round: 1, shotgun: true, firstTee: '09:00', pars });
  assert.deepEqual(fresh[s1], { number: 1, teeTime: '09:00', startHole: 1, players: {} });
  // The count is clamped to at least one; a null slot in the map is skipped;
  // no clock on the last flight → none on the new one.
  const holed = { x: null, y: { number: 5, teeTime: '', players: {} } };
  const more = appendGroups(holed, { round: 1, count: 0 });
  assert.equal(more.length, 1);
  assert.deepEqual(holed[more[0]], { number: 6, teeTime: '', players: {} });
});

test('shotgunSlots: no par 3 in the first wave, the par 5s take the later waves ten minutes apart', async () => {
  const { shotgunSlots, tnPars } = await import('../src/strokeplay.js');
  const pars = tnPars({ course: 'sky' });   // par 3: 4, 8, 13, 17 · par 5: 1, 5, 12, 18
  const s14 = shotgunSlots(pars, 14, { firstTee: '08:00' });
  assert.deepEqual(s14.map(s => s.startHole), [1, 2, 3, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 18]);
  assert.ok(s14.every(s => s.teeTime === '08:00'));
  const s19 = shotgunSlots(pars, 19, { firstTee: '08:00' });
  assert.deepEqual(s19.slice(14).map(s => [s.startHole, s.teeTime]), [[1, '08:10'], [5, '08:10'], [12, '08:10'], [18, '08:10'], [1, '08:20']]);
  assert.ok(!s19.some(s => [4, 8, 13, 17].includes(s.startHole)), 'never a par 3');
  // No pars known: the plain 1..18, then again ten minutes behind.
  const plain = shotgunSlots(null, 20, { firstTee: '09:00' });
  assert.deepEqual(plain.slice(0, 3).map(s => s.startHole), [1, 2, 3]);
  assert.deepEqual([plain[18].startHole, plain[18].teeTime, plain[19].startHole], [1, '09:10', 2]);
  assert.deepEqual(shotgunSlots(pars, 0), []);
  assert.equal(shotgunSlots(pars, 16, {})[15].teeTime, '', 'no first tee, no time');
});

test('drawGroups leaves out whoever the cut took, for a round past the cut, ties kept', () => {
  const r = (n) => { const h = fullRound(4); h[1] = n; return h; };   // 72 + (n − 4) to par
  const tn = TN({ a: { name: 'a' }, b: { name: 'b' }, c: { name: 'c' }, d: { name: 'd' }, e: { name: 'e' } },
    { a: { 1: r(2) }, b: { 1: r(4) }, c: { 1: r(4) }, d: { 1: r(7) }, e: { 1: r(9) } },
    { cutAfterRound: 1, cutSize: 2 });
  assert.deepEqual(drawGroups(tn, { method: 'random', rnd: () => 0.5, round: 1 }).flat().sort(), ['a', 'b', 'c', 'd', 'e'], 'the cut round itself draws everyone');
  assert.deepEqual(drawGroups(tn, { method: 'random', rnd: () => 0.5, round: 2 }).flat().sort(), ['a', 'b', 'c'], 'top two and the tie at the edge');
  const st = drawGroups(tn, { method: 'standings', size: 4, round: 2 }).flat();
  assert.deepEqual(st.slice().sort(), ['a', 'b', 'c']);
  assert.equal(st.at(-1), 'a', 'the leader goes out last among the survivors');
  // cutSet itself: silent before the next round, made when asked as applied.
  const entries = spEntries(tn, 'gross');
  assert.equal(cutSet(entries, { cutAfterRound: 1, cutSize: 2 }).size, 0);
  assert.equal(cutSet(entries, { cutAfterRound: 1, cutSize: 2, applied: true }).size, 2);
});

test('drawGroups keeps women and men apart in every tournament, the profile answering for a blank division', () => {
  const tn = TN({
    a: { name: 'a' }, b: { name: 'b', division: 'female' }, c: { name: 'c', userId: 'uc' }, d: { name: 'd', userId: 'ud' }
  }, {});
  const genderOf = (pid) => ({ c: 'female', d: 'male' })[pid] || null;
  const groups = drawGroups(tn, { method: 'random', rnd: () => 0.5, size: 4, genderOf });
  assert.deepEqual(groups.map(g => g.slice().sort()), [['a', 'd'], ['b', 'c']], 'men first, then the women');
  // Without a profile to ask, a blank division draws with the men, as the board ranks it.
  assert.deepEqual(drawGroups(tn, { method: 'random', rnd: () => 0.5, size: 4 }).map(g => g.slice().sort()), [['a', 'c', 'd'], ['b']]);
});

test('standingsFirst is the mirror of standings; a player without a score is the worst either way', () => {
  const r70 = fullRound(4); r70[1] = 2;
  const r80 = fullRound(4); r80[1] = 12;
  const tn = TN({ lead: { name: 'lead' }, mid: { name: 'mid' }, tail: { name: 'tail' }, none: { name: 'none' } },
    { lead: { 1: r70 }, mid: { 1: fullRound(4) }, tail: { 1: r80 } });
  const last = drawGroups(tn, { method: 'standings', size: 2 });
  assert.deepEqual(last, [['none', 'tail'], ['mid', 'lead']]);
  const first = drawGroups(tn, { method: 'standingsFirst', size: 2 });
  assert.deepEqual(first, [['lead', 'mid'], ['tail', 'none']]);
});
