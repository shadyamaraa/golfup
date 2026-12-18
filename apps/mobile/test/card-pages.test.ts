import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageAt, pageOfHole } from '../src/score/card-pages.ts';

// ---- The nine a hole is on ----

test('a card of two nines: holes 1 to 9 are on its first page, 10 to 18 on its second', () => {
  for (let hole = 1; hole <= 9; hole++) assert.equal(pageOfHole(2, hole), 0, `hole ${hole}`);
  for (let hole = 10; hole <= 18; hole++) assert.equal(pageOfHole(2, hole), 1, `hole ${hole}`);
});

test('a card of one nine has one page, whatever the hole is called', () => {
  for (const hole of [1, 5, 9, 10, 14, 18]) assert.equal(pageOfHole(1, hole), 0, `hole ${hole}`);
  assert.equal(pageOfHole(0, 12), 0);
});

// ---- The nine in sight on the track ----

test('a track at rest is on the page it stands at', () => {
  assert.equal(pageAt(0, 390, 2), 0);
  assert.equal(pageAt(390, 390, 2), 1);
  // A phone whose width is no whole number says where its track stands as finely.
  assert.equal(pageAt(411.42857142857144, 411.42857142857144, 2), 1);
  assert.equal(pageAt(411.4, 411.42857142857144, 2), 1);
  assert.equal(pageAt(0.4, 411.42857142857144, 2), 0);
});

test('a track on its way is on the nearer page: the dots change as a slide passes its middle', () => {
  assert.equal(pageAt(1, 390, 2), 0);
  assert.equal(pageAt(194, 390, 2), 0);
  assert.equal(pageAt(194.9, 390, 2), 0);
  assert.equal(pageAt(195, 390, 2), 1);
  assert.equal(pageAt(196, 390, 2), 1);
  assert.equal(pageAt(389, 390, 2), 1);
  // On a narrower phone the middle is where that phone has it.
  assert.equal(pageAt(159, 320, 2), 0);
  assert.equal(pageAt(160, 320, 2), 1);
});

test('a track pulled past either end is on the page at that end', () => {
  assert.equal(pageAt(-60, 390, 2), 0);
  assert.equal(pageAt(-300, 390, 2), 0);
  assert.equal(pageAt(450, 390, 2), 1);
  assert.equal(pageAt(590, 390, 2), 1);
  assert.equal(pageAt(5000, 390, 2), 1);
  // Never the nought with a minus sign a rounded pull to the left makes: it is the first page, said plainly.
  assert.ok(Object.is(pageAt(-60, 390, 2), 0));
  assert.ok(Object.is(pageAt(-0, 390, 2), 0));
});

test('more pages than two are told apart the same way', () => {
  assert.deepEqual([0, 389, 390, 584, 585, 780, 1170, 1400].map(x => pageAt(x, 390, 4)), [0, 1, 1, 1, 2, 2, 3, 3]);
});

test('a track with nothing to tell is on its first page: one page, no width yet, or no place said', () => {
  assert.equal(pageAt(390, 390, 1), 0);
  assert.equal(pageAt(390, 390, 0), 0);
  assert.equal(pageAt(390, 0, 2), 0);
  assert.equal(pageAt(390, -390, 2), 0);
  assert.equal(pageAt(390, Number.NaN, 2), 0);
  assert.equal(pageAt(Number.NaN, 390, 2), 0);
  assert.equal(pageAt(Number.POSITIVE_INFINITY, 390, 2), 0);
  assert.equal(pageAt(undefined as unknown as number, 390, 2), 0);
});
