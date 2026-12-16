import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HOLES, MOST_FIXES, PIN_COURSES, averageFixes, dayUB, fixOf, mapUrl, metres, pinDay, pinRecord, pinsOf, type Fix,
} from '../src/model/pins.ts';
import { ROUTES, consoleMenu, routeOf } from '../src/model/menu.ts';

/** What the database rule for coursePins/{course}/{day}/{hole} lets be stored (database.rules.json), for `who`. */
function ruleAllows(record: Record<string, unknown>, who: string): boolean {
  const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const kinds: Record<string, (v: unknown) => boolean> = {
    lat: v => n(v) && Math.abs(v as number) <= 90, lon: v => n(v) && Math.abs(v as number) <= 180,
    acc: v => n(v) && (v as number) >= 0 && (v as number) <= 100000, n: v => n(v) && (v as number) >= 1 && (v as number) <= 10000,
    at: n, by: v => v === who,
  };
  return ['lat', 'lon', 'at', 'by'].every(k => k in record) && Object.keys(record).every(k => Object.hasOwn(kinds, k) && kinds[k](record[k]));
}

test('the rules file keeps the node this model writes', () => {
  const rules = JSON.parse(readFileSync(new URL('../../../database.rules.json', import.meta.url), 'utf8')).rules.coursePins;
  assert.equal(rules['.read'], true);
  const hole = rules.$course.$day.$hole;
  assert.match(hole['.write'], /role'\)\.val\(\) === 'admin'/);
  assert.deepEqual(Object.keys(hole).filter(k => !k.startsWith('.')).sort(), ['$other', 'acc', 'at', 'by', 'lat', 'lon', 'n']);
  for (const h of HOLES) assert.match(String(h), /^([1-9]|1[0-8])$/);
  assert.doesNotMatch('19', /^([1-9]|1[0-8])$/);
  for (const c of PIN_COURSES) assert.match(c.key, /^[a-z0-9_-]{1,32}$/);
});

test('the day is Ulaanbaatar\'s', () => {
  assert.equal(dayUB(Date.parse('2026-12-15T15:59:59Z')), '2026-12-15');
  assert.equal(dayUB(Date.parse('2026-12-15T16:00:00Z')), '2026-12-16');
  assert.equal(pinDay('2026-12-16'), '2026-12-16');
  for (const bad of ['2026-02-30', '2026-13-01', '26-12-16', '2026-12-16 ', '', null, 20261216, '2026/12/16']) assert.equal(pinDay(bad), null);
});

test('a position is one the Earth has', () => {
  assert.deepEqual(fixOf(47.88, 107.03, 4), { lat: 47.88, lon: 107.03, acc: 4 });
  assert.deepEqual(fixOf(47.88, 107.03, undefined), { lat: 47.88, lon: 107.03, acc: null });
  assert.deepEqual(fixOf(47.88, 107.03, -1), { lat: 47.88, lon: 107.03, acc: null });
  for (const [la, lo] of [[91, 0], [0, 181], [NaN, 0], ['47', 107], [null, null], [Infinity, 0]]) assert.equal(fixOf(la, lo, 1), null);
});

test('fixes are averaged by their accuracy, and nothing is refused for being coarse', () => {
  assert.equal(averageFixes([]), null);
  const one = averageFixes([{ lat: 47.88, lon: 107.03, acc: 250 }]);
  assert.deepEqual(one, { lat: 47.88, lon: 107.03, acc: 250, n: 1 });
  // ±3 m counts nine times ±9 m
  const two = averageFixes([{ lat: 0, lon: 0, acc: 3 }, { lat: 10, lon: 10, acc: 9 }])!;
  assert.ok(Math.abs(two.lat - 1) < 1e-9 && Math.abs(two.lon - 1) < 1e-9);
  assert.equal(two.n, 2);
  // a fix finer than ±1 m counts as ±1 m; one with no accuracy as ±50 m
  const fine = averageFixes([{ lat: 0, lon: 0, acc: 0 }, { lat: 2, lon: 2, acc: 1 }])!;
  assert.ok(Math.abs(fine.lat - 1) < 1e-9);
  const none = averageFixes([{ lat: 0, lon: 0, acc: null }, { lat: 2, lon: 2, acc: 50 }])!;
  assert.ok(Math.abs(none.lat - 1) < 1e-9);
  assert.equal(none.acc, 50);
  // the middle accuracy is said
  assert.equal(averageFixes([3, 20, 4, 5, 6].map(acc => ({ lat: 1, lon: 1, acc })))!.acc, 5);
  // only the last MOST_FIXES are kept
  const many: Fix[] = Array.from({ length: MOST_FIXES + 5 }, (_, i) => ({ lat: i < 5 ? 80 : 1, lon: 1, acc: 1 }));
  const kept = averageFixes(many)!;
  assert.equal(kept.n, MOST_FIXES);
  assert.ok(Math.abs(kept.lat - 1) < 1e-9);
  // the mean lies among the fixes
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let round = 0; round < 500; round += 1) {
    const fixes: Fix[] = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => ({ lat: 47.88 + rnd() / 1000, lon: 107.03 + rnd() / 1000, acc: rnd() < .1 ? null : rnd() * 40 }));
    const m = averageFixes(fixes)!;
    assert.ok(m.lat >= Math.min(...fixes.map(f => f.lat)) - 1e-12 && m.lat <= Math.max(...fixes.map(f => f.lat)) + 1e-12);
    assert.ok(m.lon >= Math.min(...fixes.map(f => f.lon)) - 1e-12 && m.lon <= Math.max(...fixes.map(f => f.lon)) + 1e-12);
    assert.ok(ruleAllows(pinRecord(m, 'm1', 1), 'm1'));
  }
});

test('what is stored is what the rules take, and reads back', () => {
  const rec = pinRecord({ lat: 47.883514862, lon: 107.037033252, acc: 3.94, n: 7 }, 'm1', 1797000000000);
  assert.deepEqual(rec, { lat: 47.8835149, lon: 107.0370333, at: 1797000000000, by: 'm1', acc: 3.9, n: 7 });
  assert.ok(ruleAllows(rec, 'm1'));
  assert.ok(!ruleAllows(rec, 'm2'));
  const bare = pinRecord({ lat: -90, lon: 180, acc: null }, 'm1', 5);
  assert.deepEqual(bare, { lat: -90, lon: 180, at: 5, by: 'm1' });
  assert.ok(ruleAllows(bare, 'm1'));
  assert.ok(ruleAllows(pinRecord({ lat: 1, lon: 1, acc: 9e9, n: 9e9 }, 'm1', 5), 'm1'));
  const back = pinsOf({ 7: rec });
  assert.deepEqual([...back], [[7, { lat: 47.8835149, lon: 107.0370333, acc: 3.9, at: 1797000000000, by: 'm1', n: 7 }]]);
  // rounding moves a pin by less than two centimetres
  assert.ok(metres({ lat: 47.883514862, lon: 107.037033252 }, back.get(7)!) < .02);
});

test('a day\'s node is read soundly', () => {
  assert.equal(pinsOf(null).size, 0);
  for (const odd of ['x', 5, true, [], [null, { lat: 1 }]]) assert.equal(pinsOf(odd).size, 0);
  const got = pinsOf({
    1: { lat: 47.88, lon: 107.03, at: 9, by: 'a' }, 2: { lat: '47.88', lon: 107.03 }, 3: { lat: 95, lon: 1 }, 18: { lat: 1, lon: 2, acc: -3, n: 0, by: 7, at: 'x' },
    19: { lat: 1, lon: 2 }, 0: { lat: 1, lon: 2 }, '01': { lat: 1, lon: 2 }, __proto__: { 5: { lat: 1, lon: 2 } },
  });
  assert.deepEqual([...got.keys()], [1, 18]);
  assert.deepEqual(got.get(18), { lat: 1, lon: 2, acc: null, at: 0, by: '', n: null });
  // a list (the database gives one for the keys 1, 2, 3 …) reads the same
  assert.deepEqual([...pinsOf([null, { lat: 1, lon: 2, at: 3, by: 'a' }]).keys()], [1]);
  assert.equal(pinsOf({ 4: { lat: 1, lon: 2, by: 'x'.repeat(200) } }).get(4)!.by.length, 64);
});

test('metres, and the map\'s address', () => {
  assert.ok(Math.abs(metres({ lat: 47.88, lon: 107.03 }, { lat: 47.88009044, lon: 107.03 }) - 10) < .01);
  assert.equal(metres({ lat: 1, lon: 1 }, { lat: 1, lon: 1 }), 0);
  assert.equal(mapUrl('sky', 7), 'https://course.ubgolf.club/?hole=7');
  assert.equal(mapUrl('nowhere', 7), null);
});

test('«Pin» is an admin\'s page only', () => {
  assert.equal(ROUTES.pins, '#/pins');
  assert.equal(routeOf('#/pins', 'admin'), 'pins');
  assert.equal(routeOf('#/pins/', 'admin'), 'pins');
  for (const caddie of [false, true]) {
    assert.equal(routeOf('#/pins', 'marshal', caddie), 'home');
    assert.equal(routeOf('#/pins', 'staff', caddie), 'home');
    for (const role of ['marshal', 'staff'] as const) assert.ok(!consoleMenu(role, caddie).some(g => g.items.some(i => i.kind === 'page' && i.route === 'pins')));
  }
});
