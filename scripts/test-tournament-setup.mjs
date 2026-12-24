// Setting a tournament up (packages/core/src/tournament-setup.js): the
// create wizard's gates and what a pick fills in, and a round's flights
// drawn, re-timed and read from a table. The record each type becomes is
// held by scripts/test-wizard.mjs, and adding and numbering flights by
// scripts/test-strokeplay.mjs, through V1's own files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TN_TYPES, TN_WIZARD_STEPS, drawnFlights, importedFlights, rechainTees, teamsPerFlight,
  tnWizardCourse, tnWizardDraft, tnWizardReady, tnWizardRecord, tnWizardRounds
} from '../packages/core/src/tournament-setup.js';
import { drawGroups, shotgunSlots, tnPars } from '../packages/core/src/strokeplay.js';

const field = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`m${i + 1}`, { name: `Player ${i + 1}`, userId: `m${i + 1}`, hcp: i }]));
// The same «random» every time.
const steady = () => { let x = 7; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };

test('a step lets go only of what it asks for', () => {
  const d = tnWizardDraft();
  assert.equal(TN_WIZARD_STEPS, 6);
  assert.equal(tnWizardReady(d, 1), false);
  assert.equal(tnWizardReady({ ...d, name: '   ' }, 1), false, 'a name of spaces is no name');
  assert.equal(tnWizardReady({ ...d, name: 'Open' }, 1), true);
  assert.equal(tnWizardReady(d, 2), false);
  for (const format of TN_TYPES) assert.equal(tnWizardReady({ ...d, format }, 2), true, format);
  assert.equal(tnWizardReady({ ...d, format: 'skins' }, 2), false);
  for (const step of [3, 5, 6]) assert.equal(tnWizardReady(d, step), true, 'the dates, the players and the summary hold nobody back');
  assert.equal(tnWizardReady({ ...d, format: 'stroke' }, 4), true);
  assert.equal(tnWizardReady({ ...d, format: 'match', mpSingles: '0' }, 4), false);
  assert.equal(tnWizardReady({ ...d, format: 'match', mpSingles: '1' }, 4), true);
  const cup = { ...d, format: 'ryder', teamAName: 'A', teamBName: 'B' };
  assert.equal(tnWizardReady(cup, 4), true);
  assert.equal(tnWizardReady({ ...cup, teamBName: ' ' }, 4), false);
  assert.equal(tnWizardReady({ ...cup, mpPlan: [{ day: 1, format: 'SINGLES', matches: 0 }] }, 4), false, 'a plan with no match in it');
  assert.equal(tnWizardReady({ ...d, step: 1, name: 'Open' }), true, 'the step it stands at where none is named');
});

test('a course fills the par, and the venue and the city where nothing was typed; its tees start again', () => {
  const d = tnWizardDraft({ tee: 'blue', womenTee: 'red' });
  const sky = tnWizardCourse(d, 'sky');
  assert.equal(sky.course, 'sky');
  assert.equal(sky.par, '72');
  assert.ok(sky.venue && sky.city);
  assert.deepEqual([sky.tee, sky.womenTee], ['', '']);
  const typed = tnWizardCourse({ ...d, venue: 'Our own', city: 'Darkhan' }, 'sky');
  assert.ok(!('venue' in typed) && !('city' in typed), 'what was typed stays');
  assert.deepEqual(tnWizardCourse(d, ''), { course: '', tee: '', womenTee: '' }, 'a course by hand fills nothing');
});

test('fewer rounds take away a cut that has no round after it', () => {
  const d = tnWizardDraft({ rounds: '3', cutAfterRound: '2' });
  assert.deepEqual(tnWizardRounds(d, '4'), { rounds: '4' });
  assert.deepEqual(tnWizardRounds(d, '3'), { rounds: '3' });
  assert.deepEqual(tnWizardRounds(d, '2'), { rounds: '2', cutAfterRound: '' });
  assert.deepEqual(tnWizardRounds(d, '1'), { rounds: '1', cutAfterRound: '' });
});

test('a new draft shares nothing with the one before it', () => {
  const a = tnWizardDraft();
  a.mpPlan[0].matches = 99;
  a.roster.m1 = { name: 'One' };
  const b = tnWizardDraft();
  assert.equal(b.mpPlan[0].matches, 6);
  assert.deepEqual(b.roster, {});
  assert.equal(tnWizardRecord({ ...b, name: ' Open ', format: 'stroke' }).name, 'Open');
});

test('a draw becomes flights in order, ten minutes apart', () => {
  const tn = { format: 'stroke', rounds: 1, course: 'sky', sp: { players: field(10) } };
  const flights = drawnFlights(tn, { round: 2, size: 4, firstTee: '08:00', rnd: steady() });
  const want = drawGroups(tn, { method: 'random', size: 4, round: 2, rnd: steady() });
  assert.deepEqual(Object.keys(flights), want.map((_, i) => `g_2_${i + 1}`));
  assert.deepEqual(Object.values(flights).map(g => Object.keys(g.players)), want);
  assert.deepEqual(Object.values(flights).map(g => g.number), want.map((_, i) => i + 1));
  assert.deepEqual(Object.values(flights).map(g => g.teeTime), ['08:00', '08:10', '08:20'].slice(0, want.length));
  assert.ok(Object.values(flights).every(g => !('startHole' in g)));
  assert.ok(Object.values(drawnFlights(tn, { firstTee: '' })).every(g => g.teeTime === ''), 'no first tee, no times');
});

test('a shotgun takes its holes from the course', () => {
  const tn = { format: 'stroke', rounds: 1, course: 'sky', sp: { players: field(12) } };
  const flights = Object.values(drawnFlights(tn, { size: 3, firstTee: '10:00', shotgun: true, rnd: steady() }));
  const slots = shotgunSlots(tnPars(tn), flights.length, { firstTee: '10:00' });
  assert.deepEqual(flights.map(g => ({ startHole: g.startHole, teeTime: g.teeTime })), slots);
});

test('a team event never seats more teams than fit a flight of four', () => {
  assert.equal(teamsPerFlight({ format: 'scramble', spTeamSize: 4 }), 1);
  assert.equal(teamsPerFlight({ format: 'scramble', spTeamSize: 2 }), 2);
  assert.equal(teamsPerFlight({ format: 'fourball' }), 2);
  const players = field(8);
  for (const [a, b] of [[1, 2], [3, 4], [5, 6], [7, 8]]) players[`m${a}+m${b}`] = { kind: 'team', name: `T${a}`, members: { [`m${a}`]: true, [`m${b}`]: true } };
  const flights = Object.values(drawnFlights({ format: 'foursome', rounds: 1, sp: { players } }, { size: 4, rnd: steady() }));
  assert.deepEqual(flights.map(g => Object.keys(g.players).length), [2, 2]);
  assert.ok(flights.every(g => Object.keys(g.players).every(pid => pid.includes('+'))), 'teams, not their members');
});

test('a changed tee time moves the flights behind it and none before', () => {
  const groups = { c: { number: 3, teeTime: '' }, a: { number: 1, teeTime: '08:00' }, b: { number: 2, teeTime: '09:00' } };
  rechainTees(groups, 'b');
  assert.deepEqual([groups.a.teeTime, groups.b.teeTime, groups.c.teeTime], ['08:00', '09:00', '09:10']);
  rechainTees(groups, 'nobody');
  rechainTees({}, 'a');
  groups.b.teeTime = '';
  rechainTees(groups, 'b');
  assert.equal(groups.c.teeTime, '09:10', 'a time taken away moves nobody');
});

test('flights read from a table stand in their order', () => {
  assert.deepEqual(importedFlights([{ pids: ['m1', 'm2'], teeTime: '08:00' }, { pids: ['m3'], teeTime: '' }], 2), {
    g_2_1: { number: 1, teeTime: '08:00', players: { m1: true, m2: true } },
    g_2_2: { number: 2, teeTime: '', players: { m3: true } }
  });
  assert.deepEqual(importedFlights([], 1), {});
});
