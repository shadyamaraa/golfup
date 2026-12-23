import test from 'node:test';
import assert from 'node:assert/strict';
import { soundShots, soundShotsRecord, shotsOf, shotsParam, shotsMapUrl, readShotsMessage, shotsHoled, strokesOfShots } from '../packages/core/src/game-shots.js';
import { soundGame } from '../packages/core/src/game-record.js';

const SKY = 'Sky Resort Golf Club';
const A = [106.9123456, 47.8123454], B = [106.9134, 47.8131];

test('a hole\'s shots are spots in order, six places, at most 15', () => {
  assert.deepEqual(soundShots([A, B]), [[106.912346, 47.812345], B]);
  assert.deepEqual(soundShots({ 1: B, 0: A }), [[106.912346, 47.812345], B], 'a list with a gap comes as an object');
  assert.deepEqual(soundShots([A, 'x', [1], [200, 1], [1, 95], [NaN, 1], null, B]), [[106.912346, 47.812345], B]);
  assert.equal(soundShots([]), null);
  assert.equal(soundShots('A'), null);
  assert.equal(soundShots(Array(20).fill(B)).length, 15);
});

test('a game\'s shots: players and holes 1..18, empty left out', () => {
  const rec = soundShotsRecord({ u1: { 1: [A], 19: [A], x: [A], 2: [] }, u2: { 3: 'no' }, u3: [null, [B]] });
  assert.deepEqual(rec, { u1: { 1: [[106.912346, 47.812345]] }, u3: { 1: [B] } });
  assert.equal(soundShotsRecord(null), null);
  assert.equal(soundShotsRecord([[A]]), null);
  assert.deepEqual(shotsOf({ shots: { u1: { 4: [B] } } }, 'u1', 4), [B]);
  assert.deepEqual(shotsOf({ shots: { u1: { 4: [B] } } }, 'u1', 5), []);
  assert.deepEqual(shotsOf({}, 'u1', 1), []);
});

test('soundGame keeps the shots read soundly', () => {
  const g = soundGame({ id: 'g', createdBy: 'u1', groups: [[{ id: 'u1', name: 'A' }]], shots: { u1: { 1: [A, 'x'] }, u2: 7 } });
  assert.deepEqual(g.shots, { u1: { 1: [[106.912346, 47.812345]] } });
  assert.equal('shots' in soundGame({ id: 'g', createdBy: 'u1', shots: { u2: 7 } }), false);
});

test('the map\'s address carries the hole on the ground and the shots', () => {
  assert.equal(shotsParam([A, B, 'x']), '106.912346,47.812345;106.9134,47.8131');
  const url = new URL(shotsMapUrl({ location: SKY, holes: 'back9' }, 2, [B]));
  assert.equal(url.origin, 'https://course.ubgolf.club');
  assert.equal(url.searchParams.get('hole'), '11');
  assert.equal(url.searchParams.get('mark'), '1');
  assert.equal(url.searchParams.get('shots'), '106.9134,47.8131');
  assert.equal(new URL(shotsMapUrl({ location: SKY }, 3, [])).searchParams.has('shots'), false);
  assert.equal(shotsMapUrl({ location: 'Nowhere' }, 3, [A]), null);
});

test('only the map\'s answer for that hole is read', () => {
  const g = { location: SKY, holes: 'back9' };
  const msg = (o) => JSON.stringify({ type: 'ubgolf-shots', v: 1, hole: 11, shots: [A, B], ...o });
  assert.deepEqual(readShotsMessage(msg({}), g, 2), [[106.912346, 47.812345], B]);
  assert.deepEqual(readShotsMessage(JSON.parse(msg({})), g, 2), [[106.912346, 47.812345], B], 'an object as well as a string');
  assert.deepEqual(readShotsMessage(msg({ shots: [] }), g, 2), [], 'every shot taken off is an answer');
  assert.equal(readShotsMessage(msg({ hole: 2 }), g, 2), null, 'the scorer\'s hole is not the hole on the ground');
  assert.equal(readShotsMessage(msg({ type: 'other' }), g, 2), null);
  assert.equal(readShotsMessage(msg({ v: 2 }), g, 2), null);
  assert.equal(readShotsMessage(msg({ shots: [A, 'x'] }), g, 2), null, 'one bad spot: the whole answer is refused');
  assert.equal(readShotsMessage(msg({ shots: Array(16).fill(A) }), g, 2), null);
  assert.equal(readShotsMessage(msg({ shots: 'A' }), g, 2), null);
  assert.equal(readShotsMessage('{bad', g, 2), null);
  assert.equal(readShotsMessage('x'.repeat(20001), g, 2), null);
});

test('strokes are how many shots', () => {
  assert.equal(strokesOfShots([A, B]), 2);
  assert.equal(strokesOfShots([]), null);
  assert.equal(strokesOfShots(null), null);
});

import { canScoreGamePlayer, canReleaseOwnScore, ownScoreOf } from '../packages/core/src/game-card.js';

test('a player entering their own score alone is marked by nobody else', () => {
  const g = { id: 'g', createdBy: 'org', format: 'stroke', groups: [[{ id: 'u1' }, { id: 'u2' }, { id: 'org' }]], ownScore: { u1: 1766380000000 } };
  assert.equal(ownScoreOf(g, 'u1'), true);
  assert.equal(ownScoreOf(g, 'u2'), false);
  assert.equal(canScoreGamePlayer({ id: 'u1' }, g, 'u1'), true, 'the player themselves');
  assert.equal(canScoreGamePlayer({ id: 'u2' }, g, 'u1'), false, 'their group');
  assert.equal(canScoreGamePlayer({ id: 'org' }, g, 'u1'), false, 'the organiser');
  assert.equal(canScoreGamePlayer({ id: 'x', role: 'admin' }, g, 'u1'), false, 'an official');
  assert.equal(canScoreGamePlayer({ id: 'u1' }, g, 'u2'), true, 'they still mark the others');
  assert.equal(canScoreGamePlayer({ id: 'u2' }, g, 'u2'), true);
  assert.equal(canReleaseOwnScore({ id: 'org' }, g, 'u1'), true);
  assert.equal(canReleaseOwnScore({ id: 'x', role: 'marshal' }, g, 'u1'), true);
  assert.equal(canReleaseOwnScore({ id: 'u1' }, g, 'u1'), true);
  assert.equal(canReleaseOwnScore({ id: 'u2' }, g, 'u1'), false);
  const released = { ...g, ownScore: {} };
  assert.equal(canScoreGamePlayer({ id: 'u2' }, released, 'u1'), true, 'released: the group marks them again');
});

test('no lock in a format of one ball a team, nor from a value that is no lock', () => {
  const g = { id: 'g', createdBy: 'org', format: 'scramble', groups: [[{ id: 'u1' }, { id: 'u2' }]], ownScore: { u1: 1 } };
  assert.equal(ownScoreOf(g, 'u1'), false);
  assert.equal(canScoreGamePlayer({ id: 'u2' }, g, 'u1'), true);
  const s = soundGame({ id: 'g', createdBy: 'u1', groups: [[{ id: 'u1', name: 'A' }]], ownScore: { u1: 5, u2: 'x', u3: true, u4: -1 } });
  assert.deepEqual(s.ownScore, { u1: 5, u3: true });
  assert.equal(soundGame({ id: 'g', createdBy: 'u1', groups: [[{ id: 'u1', name: 'A' }]], ownScore: 'x' }).ownScore, undefined);
});

import { canOpenScoreRow } from '../packages/core/src/game-card.js';

test('a flight whose every row is locked is still its organiser\'s to open', () => {
  const g = { id: 'g', createdBy: 'org', format: 'stroke', groups: [[{ id: 'u1' }, { id: 'u2' }]], ownScore: { u1: 1, u2: 1 } };
  assert.equal(canScoreGamePlayer({ id: 'org' }, g, 'u1'), false);
  assert.equal(canOpenScoreRow({ id: 'org' }, g, 'u1'), true);
  assert.equal(canOpenScoreRow({ id: 'x', role: 'admin' }, g, 'u2'), true);
  assert.equal(canOpenScoreRow({ id: 'u2' }, g, 'u1'), false, 'a flight mate cannot');
  assert.equal(canOpenScoreRow({ id: 'zz' }, g, 'u1'), false);
});

test('the shots are the hole\'s strokes only once the ball is in: «Holed»', () => {
  const msg = { type: 'ubgolf-shots', v: 1, hole: 1, shots: [A, B] };
  assert.equal(shotsHoled(JSON.stringify({ ...msg, holed: true })), true);
  assert.equal(shotsHoled(JSON.stringify({ ...msg, holed: false })), false, 'a shot kept as it is marked');
  assert.equal(shotsHoled(msg), true, 'a map page from before the button: sent once, at the end');
  assert.equal(shotsHoled('not json'), false);
  assert.equal(shotsHoled({ type: 'ubgolf-hole', hole: 1 }), false);
  assert.deepEqual(readShotsMessage({ ...msg, holed: false }, { location: SKY, holes: 'full18' }, 1)?.length, 2, 'read the same either way');
});
