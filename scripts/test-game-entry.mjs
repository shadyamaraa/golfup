// scripts/test-game-entry.mjs
// Entering a casual game's card (packages/core/src/game-card.js): what a tap
// on the stepper makes of a hole, the hole a group opens on, who may end the
// round, and the figure beside a name. V1's scorer (src/game-score.js) and
// the V2 app's score entry both follow these, so they are held here to what
// V1's page did before they were shared.
// Run with: npm run test:mp

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_STROKES, DEFAULT_STROKES, GAME_HCP_MAX, stepStrokes, firstOpenHole, canFinishGame,
  runningFigure, gameScoreLine,
} from '../packages/core/src/game-card.js';
import { holePar } from '../packages/core/src/courses.js';

// ---- The stepper ----

// What V1's page worked out inline for «+» and «−» before the rule was shared.
const oldPlus = (cur, par) => (cur === null ? (par ?? DEFAULT_STROKES) : Math.min(MAX_STROKES, cur + 1));
const oldMinus = (cur) => (cur === null ? null : (cur <= 1 ? null : cur - 1));

test('the stepper: every hole, every par, both ways, as V1\'s page did it', () => {
  assert.equal(MAX_STROKES, 15);
  assert.equal(DEFAULT_STROKES, 4);
  const curs = [null, ...Array.from({ length: MAX_STROKES }, (_, i) => i + 1)];
  for (const cur of curs) {
    for (const par of [null, 3, 4, 5]) {
      assert.equal(stepStrokes(cur, par, 1), oldPlus(cur, par), `+ from ${cur}, par ${par}`);
      assert.equal(stepStrokes(cur, par, -1), oldMinus(cur), `− from ${cur}, par ${par}`);
    }
  }
});

test('the stepper: the first «+» puts the hole\'s par, 4 where the course has no card', () => {
  assert.equal(stepStrokes(null, 5, 1), 5);
  assert.equal(stepStrokes(null, 3, 1), 3);
  assert.equal(stepStrokes(null, null, 1), 4);
  assert.equal(stepStrokes(null, undefined, 1), 4, 'a par that was never looked up');
});

test('the stepper: «−» at one stroke empties the hole, and an empty hole stays empty', () => {
  assert.equal(stepStrokes(2, 4, -1), 1);
  assert.equal(stepStrokes(1, 4, -1), null);
  assert.equal(stepStrokes(null, 4, -1), null);
});

test('the stepper: nothing goes past fifteen', () => {
  assert.equal(stepStrokes(14, 4, 1), 15);
  assert.equal(stepStrokes(15, 4, 1), 15);
});

// ---- The hole a group opens on ----

test('firstOpenHole: the first hole that is not in, the last once all are', () => {
  const upTo = (k) => (n) => n <= k;
  assert.equal(firstOpenHole(18, upTo(0)), 1, 'nothing entered');
  assert.equal(firstOpenHole(18, upTo(6)), 7);
  assert.equal(firstOpenHole(18, upTo(17)), 18);
  assert.equal(firstOpenHole(18, upTo(18)), 18, 'a full card stays on its last hole');
  assert.equal(firstOpenHole(9, upTo(9)), 9);
  assert.equal(firstOpenHole(9, upTo(3)), 4);
});

test('firstOpenHole: a hole skipped on the way is where the group is taken back to', () => {
  const done = new Set([1, 2, 4, 5]);
  assert.equal(firstOpenHole(18, n => done.has(n)), 3);
});

// ---- Ending the round ----

test('canFinishGame: the creator and the officials, nobody else', () => {
  const game = { id: 'g1', createdBy: 'maker' };
  assert.equal(canFinishGame({ id: 'maker', role: 'member' }, game), true);
  assert.equal(canFinishGame({ id: 'a', role: 'admin' }, game), true);
  assert.equal(canFinishGame({ id: 'm', role: 'marshal' }, game), true);
  assert.equal(canFinishGame({ id: 'p', role: 'member' }, game), false, 'a player in it');
  assert.equal(canFinishGame({ id: 'p' }, game), false);
  assert.equal(canFinishGame(null, game), false);
  assert.equal(canFinishGame(undefined, game), false);
  assert.equal(canFinishGame({ id: 'a', role: 'admin' }, null), true, 'an official, whatever the game');
  assert.equal(canFinishGame({ id: 'p' }, null), false);
});

// ---- A game's handicap ----

test('a handicap entered for a game runs from 0 to 54', () => {
  assert.equal(GAME_HCP_MAX, 54);
});

// ---- The figure beside a name ----

const G = (extra = {}) => ({ id: 'g1', location: 'Sky Resort Golf Club', holes: 'full18', groups: [[{ id: 'p1' }]], scores: {}, ...extra });
const rel = (game, deltas) => Object.fromEntries(Object.entries(deltas).map(([h, d]) => [h, holePar(game, Number(h)) + d]));
const withCard = (game, holes) => ({ ...game, scores: { p1: { holes } } });

test('runningFigure: nothing before the first hole', () => {
  assert.equal(runningFigure(gameScoreLine(G(), 'p1', 12), true), null);
  assert.equal(runningFigure(null, true), null);
  assert.equal(runningFigure(undefined, false), null);
});

test('runningFigure: net with a handicap, the handicap taken off up front', () => {
  const g = withCard(G(), rel(G(), { 1: 0 }));
  assert.deepEqual(runningFigure(gameScoreLine(g, 'p1', 12), true), { kind: 'net', toPar: -12 });
  const three = withCard(G(), rel(G(), { 1: 1, 2: 1, 3: 1 }));
  assert.deepEqual(runningFigure(gameScoreLine(three, 'p1', 3), true), { kind: 'net', toPar: 0 });
  assert.deepEqual(runningFigure(gameScoreLine(three, 'p1', 0), true), { kind: 'net', toPar: 3 }, 'a handicap of zero is a handicap');
});

test('runningFigure: Competition 9/9 nets each nine against its half of the handicap', () => {
  const comp = G({ scoreMode: 'comp' });
  const five = withCard(comp, rel(comp, { 1: 1, 2: 1, 3: 0, 4: 0, 5: 0 }));
  assert.deepEqual(runningFigure(gameScoreLine(five, 'p1', 14), true), { kind: 'net', toPar: 2 - 7 });
  const twelve = withCard(comp, rel(comp, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 1, 11: 1, 12: 2 }));
  assert.deepEqual(runningFigure(gameScoreLine(twelve, 'p1', 14), true), { kind: 'net', toPar: -6 });
});

test('runningFigure: gross to par without a handicap', () => {
  const g = withCard(G(), rel(G(), { 1: 1, 2: 0, 3: -2 }));
  assert.deepEqual(runningFigure(gameScoreLine(g, 'p1', null), false), { kind: 'gross', toPar: -1 });
  // A handicap the caller says does not apply is not read off the line.
  assert.deepEqual(runningFigure(gameScoreLine(g, 'p1', 10), false), { kind: 'gross', toPar: -1 });
});

test('runningFigure: the stroke total where the course has no card, handicap or not', () => {
  const g = { ...G({ location: 'Somewhere new' }), scores: { p1: { holes: { 1: 5, 2: 4, 3: 6 } } } };
  assert.deepEqual(runningFigure(gameScoreLine(g, 'p1', 10), true), { kind: 'total', total: 15 });
  assert.deepEqual(runningFigure(gameScoreLine(g, 'p1', null), false), { kind: 'total', total: 15 });
});
