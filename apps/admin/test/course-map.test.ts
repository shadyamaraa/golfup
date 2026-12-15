import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, MOST_BY, SWITCHES, changedAt, momentWords, switchRecord, switchesOf, withinRules, type SwitchKey, type Switches,
} from '../src/model/course-map.ts';

/** A moment on Ulaanbaatar's clock: UB('2026-12-15T10:02'). */
const UB = (at: string) => Date.parse(`${at}:00+08:00`);

/** Every state the four switches can be in. */
const STATES: Switches[] = [];
for (let n = 0; n < 16; n += 1) {
  STATES.push({ ballView: !!(n & 1), plays: !!(n & 2), greenSlope: !!(n & 4), zoomLock: !!(n & 8) });
}

/**
 * What the database rule for settings/courseMap lets be stored
 * (database.rules.json): the three first switches there, each switch true
 * or false, a number for when, a name of at most 64 letters for by whom,
 * and nothing else.
 */
function ruleAllows(record: Record<string, unknown>): boolean {
  const kinds: Record<string, (v: unknown) => boolean> = {
    ballView: v => typeof v === 'boolean', plays: v => typeof v === 'boolean', zoomLock: v => typeof v === 'boolean',
    greenSlope: v => typeof v === 'boolean', updatedAt: v => typeof v === 'number' && Number.isFinite(v),
    updatedBy: v => typeof v === 'string' && v.length <= 64,
  };
  return ['ballView', 'plays', 'zoomLock'].every(k => k in record)
    && Object.keys(record).every(k => Object.hasOwn(kinds, k) && kinds[k](record[k]));
}

test('the switches are V1’s four, in its order, and their defaults how the map behaved before there were any', () => {
  assert.deepEqual([...SWITCHES], ['ballView', 'plays', 'greenSlope', 'zoomLock']);
  assert.deepEqual({ ...DEFAULTS }, { ballView: true, plays: true, greenSlope: true, zoomLock: false });
  assert.ok(Object.isFrozen(DEFAULTS));
  for (const nothing of [null, undefined, {}, [], 'nonsense', 0, 1, true, NaN]) assert.deepEqual(switchesOf(nothing), { ...DEFAULTS }, String(nothing));
  // What is handed back is the caller's own: changing it changes no default.
  switchesOf(null).ballView = false;
  assert.equal(switchesOf(null).ballView, true);
});

test('only the four, only true or false: anything else is the default', () => {
  assert.deepEqual(switchesOf({ ballView: false, plays: false, greenSlope: false, zoomLock: true, updatedAt: 5, junk: 1 }),
    { ballView: false, plays: false, greenSlope: false, zoomLock: true });
  assert.deepEqual(switchesOf({ ballView: 'false', plays: 0, greenSlope: null, zoomLock: 'yes' }), { ...DEFAULTS });
  assert.deepEqual(switchesOf({ ballView: {}, plays: [false], greenSlope: 1, zoomLock: new Boolean(true) }), { ...DEFAULTS });
  assert.deepEqual(switchesOf({ plays: false }), { ballView: true, plays: false, greenSlope: true, zoomLock: false }, 'a missing switch is its default');
  // A node saved before the green switch existed: the slope stays on.
  assert.deepEqual(switchesOf({ ballView: false, plays: false, zoomLock: true }), { ballView: false, plays: false, greenSlope: true, zoomLock: true });
  // Only what the node itself holds is read.
  assert.deepEqual(switchesOf(Object.create({ ballView: false, zoomLock: true })), { ...DEFAULTS });
  for (const s of STATES) assert.deepEqual(switchesOf(s), s);
});

test('a flip changes one switch of what the server holds, and says when and by whom', () => {
  assert.deepEqual(switchRecord(null, 'ballView', false, 'admin1', 1700000000000),
    { ballView: false, plays: true, greenSlope: true, zoomLock: false, updatedAt: 1700000000000, updatedBy: 'admin1' }, 'a new node: the others at their defaults');
  const held = { ballView: false, plays: false, greenSlope: false, zoomLock: false, updatedAt: 5, updatedBy: 'other' };
  assert.deepEqual(switchRecord(held, 'zoomLock', true, 'admin1', 9),
    { ballView: false, plays: false, greenSlope: false, zoomLock: true, updatedAt: 9, updatedBy: 'admin1' }, 'what another admin saved meanwhile is kept');
  assert.deepEqual(held, { ballView: false, plays: false, greenSlope: false, zoomLock: false, updatedAt: 5, updatedBy: 'other' }, 'and what was handed in is not touched');
  // A node from before the green switch: a flip of another switch writes the slope at its default.
  assert.deepEqual(switchRecord({ ballView: false, plays: false, zoomLock: true, updatedAt: 5, updatedBy: 'other' }, 'plays', true, 'a', 9),
    { ballView: false, plays: true, greenSlope: true, zoomLock: true, updatedAt: 9, updatedBy: 'a' });
  assert.equal(switchRecord(null, 'greenSlope', false, 'a', 9).greenSlope, false);
  // Nothing but the four switches, the time and the name is written, whatever the node held.
  assert.deepEqual(Object.keys(switchRecord({ ...held, junk: 1, by: 'x' }, 'plays', true, 'a', 9)).sort(),
    ['ballView', 'greenSlope', 'plays', 'updatedAt', 'updatedBy', 'zoomLock']);
});

test('a flip of what is no switch changes none, and only true switches a thing on', () => {
  const held = { ballView: false, plays: false, greenSlope: false, zoomLock: false };
  for (const key of ['nonsense', '', 'updatedAt', 'toString', 'constructor', '__proto__']) {
    assert.deepEqual(switchRecord(held, key as SwitchKey, true, 'a', 9), { ...held, updatedAt: 9, updatedBy: 'a' }, key);
  }
  for (const value of ['yes', 1, 'true', {}, null, undefined]) {
    assert.equal(switchRecord(held, 'plays', value as unknown as boolean, 'a', 9).plays, false, String(value));
  }
});

test('by whom: the member’s key, cut to what the database keeps; nobody is no name', () => {
  assert.equal(MOST_BY, 64, 'the length the database rule allows');
  assert.equal(switchRecord(null, 'plays', true, 'u_admin-1', 1).updatedBy, 'u_admin-1');
  // A key as long as a key may be is kept whole; of a longer name, the beginning.
  assert.equal(switchRecord(null, 'plays', true, 'k'.repeat(64), 1).updatedBy, 'k'.repeat(64));
  assert.equal(switchRecord(null, 'plays', true, 'a'.repeat(64) + 'b'.repeat(136), 1).updatedBy, 'a'.repeat(64));
  assert.equal(switchRecord(null, 'plays', true, 'a'.repeat(63) + 'bc', 1).updatedBy, 'a'.repeat(63) + 'b');
  for (const nobody of [null, undefined, '', 0]) assert.equal(switchRecord(null, 'plays', true, nobody as unknown as string, 1).updatedBy, '', String(nobody));
});

test('every flip from every state is a record the database rule lets be stored', () => {
  assert.ok(ruleAllows({ ballView: true, plays: true, zoomLock: false }), 'the checker: the three alone');
  assert.ok(!ruleAllows({ ballView: true, plays: true }), 'the checker: all three are required');
  assert.ok(!ruleAllows({ ballView: true, plays: true, zoomLock: false, extra: 1 }), 'the checker: nothing else');
  assert.ok(!ruleAllows({ ballView: 'no', plays: true, zoomLock: false }), 'the checker: true or false');
  assert.ok(!ruleAllows({ ballView: true, plays: true, zoomLock: false, updatedBy: 'x'.repeat(65) }), 'the checker: a name of sensible length');
  const before = [null, {}, { ballView: false, plays: false, zoomLock: true }, { junk: 1, updatedAt: 'then', updatedBy: 7 }, ...STATES];
  for (const current of before) {
    for (const key of SWITCHES) {
      for (const value of [true, false]) {
        const record = switchRecord(current, key, value, 'x'.repeat(100), 1765764120000);
        assert.ok(ruleAllows(record), JSON.stringify([current, key, value]));
        assert.equal(record[key], value);
        // The three other switches are as the node held them.
        const was = switchesOf(current);
        for (const other of SWITCHES) if (other !== key) assert.equal(record[other], was[other], `${other} after ${key}`);
      }
    }
  }
});

test('within the Rules: a feature that is off, the lock that is on, the slope picture off or under the lock', () => {
  for (const s of STATES) {
    const word = JSON.stringify(s);
    assert.equal(withinRules('ballView', s), !s.ballView, word);
    assert.equal(withinRules('plays', s), !s.plays, word);
    assert.equal(withinRules('zoomLock', s), s.zoomLock, word);
    assert.equal(withinRules('greenSlope', s), !(s.greenSlope && !s.zoomLock), word);
  }
  // As the map stood before there were switches: nothing of it is for a round.
  assert.deepEqual(SWITCHES.map(k => withinRules(k, DEFAULTS)), [false, false, false, false]);
  // Ready for a competition with the slope picture left on: it is the lock that allows it.
  const ready = { ballView: false, plays: false, greenSlope: true, zoomLock: true };
  assert.deepEqual(SWITCHES.map(k => withinRules(k, ready)), [true, true, true, true]);
  assert.equal(withinRules('greenSlope', { ...ready, zoomLock: false }), false, 'and without the lock it is not');
  // Two of the sixteen states have all four within the Rules: the features off and the lock on, the slope shown or not.
  assert.equal(STATES.filter(s => SWITCHES.every(k => withinRules(k, s))).length, 2);
});

test('when it was last changed: a moment the node itself says, or nothing', () => {
  assert.equal(changedAt({ updatedAt: 1765764120000 }), 1765764120000);
  assert.equal(changedAt({ updatedAt: 1 }), 1);
  const last = Date.UTC(10000, 0, 1) - 8 * 3600_000 - 1;
  assert.equal(changedAt({ updatedAt: last }), last);
  for (const no of [last + 1, 8.64e15, 1e300, Infinity, -Infinity, NaN, 0, -1, '1765764120000', null, undefined, true, {}, [1765764120000]]) {
    assert.equal(changedAt({ updatedAt: no }), null, String(no));
  }
  for (const nothing of [null, undefined, {}, 'nonsense', 5, [], Object.create({ updatedAt: 1765764120000 })]) assert.equal(changedAt(nothing), null);
});

test('a moment is worded by Ulaanbaatar’s clock: the day and the time, the year with another year’s day', () => {
  const now = UB('2026-12-15T12:00');
  assert.equal(momentWords(UB('2026-12-15T10:02'), now, 'mn'), '12-р сарын 15, 10:02');
  assert.equal(momentWords(UB('2026-12-15T10:02'), now, 'en'), 'Dec 15, 10:02');
  assert.equal(momentWords(UB('2026-05-09T07:05'), now, 'mn'), '5-р сарын 9, 07:05');
  assert.equal(momentWords(UB('2025-09-30T23:59'), now, 'mn'), '2025 оны 9-р сарын 30, 23:59');
  assert.equal(momentWords(UB('2025-09-30T23:59'), now, 'en'), 'Sep 30, 2025, 23:59');
  // Midnight in Ulaanbaatar is four in the afternoon of the day before by UTC: the day is Ulaanbaatar's.
  assert.equal(momentWords(Date.parse('2026-12-14T16:00:00Z'), now, 'mn'), '12-р сарын 15, 00:00');
  assert.equal(momentWords(Date.parse('2026-12-14T15:59:59Z'), now, 'mn'), '12-р сарын 14, 23:59');
  // Over New Year: a change made last night is of last year, and says so.
  assert.equal(momentWords(UB('2026-12-31T23:30'), UB('2027-01-01T00:10'), 'mn'), '2026 оны 12-р сарын 31, 23:30');
  assert.equal(momentWords(UB('2027-01-01T00:05'), UB('2027-01-01T00:10'), 'en'), 'Jan 1, 00:05');
  // The first and the last moment that are worded.
  assert.equal(momentWords(1, now, 'en'), 'Jan 1, 1970, 08:00');
  assert.equal(momentWords(Date.UTC(10000, 0, 1) - 8 * 3600_000 - 1, now, 'en'), 'Dec 31, 9999, 23:59');
});
