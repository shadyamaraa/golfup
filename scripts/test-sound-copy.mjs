// packages/core/src/sound-copy.js — the copy every record gets before a rule
// of the V2 app reads it: maps, lists, words, numbers and yes-or-no, each map
// with the entries that are its own and under no name every object answers
// to. Nothing here reads a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { soundCopy, MOST_DEEP } from '../packages/core/src/sound-copy.js';

// A place made to hold an entry under any name at all, as a record handed
// over by a database can (an object written out in code cannot say
// `__proto__` and mean an entry).
const withEntry = (key, value, rest = {}) =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NAMES = ['toString', 'valueOf', 'constructor', '__proto__', 'hasOwnProperty', 'isPrototypeOf', 'toLocaleString',
  'propertyIsEnumerable', '__defineGetter__', '__lookupSetter__'];
const jsonOf = (v) => JSON.parse(JSON.stringify(v));

test('what a record is made of comes back equal, and is another object all the way down', () => {
  const record = {
    name: 'UB Open', rounds: 2, open: true, closed: false, nothing: null, par: 72.5, minus: -3, zero: 0, empty: '',
    players: { u_a: { name: 'А', hcp: 8, groups: { 1: 'g1' } }, 'u_a+u_b': { kind: 'team', members: { u_a: true, u_b: true } } },
    entries: [{ name: 'Б', rounds: [-2, null, ''] }, []],
    scores: { u_a: [null, [null, 4, 5, 3]] },
  };
  const copy = soundCopy(record);
  assert.deepEqual(copy, record);
  assert.notEqual(copy, record);
  assert.notEqual(copy.players, record.players);
  assert.notEqual(copy.players.u_a.groups, record.players.u_a.groups);
  assert.notEqual(copy.entries[0].rounds, record.entries[0].rounds);
  assert.notEqual(copy.scores.u_a[1], record.scores.u_a[1]);
});

test('what it is given is not changed', () => {
  const record = withEntry('toString', 1, { a: [withEntry('constructor', { x: 1 }, { b: 2 })], deep: { fn: () => 1 } });
  const before = Object.keys(record);
  soundCopy(record);
  assert.deepEqual(Object.keys(record), before);
  assert.equal(record.toString, 1);
  assert.equal(record.a[0].constructor.x, 1);
  assert.equal(typeof record.deep.fn, 'function');
});

test('a word, a number, yes, no and nothing are themselves', () => {
  for (const v of ['', 'x', 'constructor', 0, -1, 4.5, 1e21, true, false, null]) assert.equal(soundCopy(v), v);
});

test('what a record cannot hold is left out: a number that is none, a function, a mark, and a place that holds nothing', () => {
  for (const v of [NaN, Infinity, -Infinity, undefined, () => 1, Symbol('x'), 10n]) assert.equal(soundCopy(v), undefined);
  const copy = soundCopy({ a: NaN, b: Infinity, c: undefined, d: () => 1, e: 1, list: [1, NaN, 3, () => 1] });
  assert.deepEqual(Object.keys(copy), ['e', 'list']);
  assert.deepEqual(Object.keys(copy.list), ['0', '2'], 'a place of a list that held such a thing is a gap');
  assert.equal(copy.list.length, 3);
});

test('an entry under a name every object answers to is left out, wherever it stands', () => {
  for (const name of NAMES) {
    for (const value of [1, 'x', true, null, {}, [], { name: 'kept under such a name' }]) {
      const copy = soundCopy({
        top: withEntry(name, value, { kept: 1 }),
        list: [withEntry(name, value, { kept: 2 })],
        deep: { deeper: { deepest: withEntry(name, value, { kept: 3 }) } },
      });
      assert.deepEqual(copy, { top: { kept: 1 }, list: [{ kept: 2 }], deep: { deeper: { deepest: { kept: 3 } } } }, name);
      for (const map of [copy.top, copy.list[0], copy.deep.deeper.deepest]) {
        assert.equal(Object.hasOwn(map, name), false, name);
        assert.equal(Object.getPrototypeOf(map), Object.prototype, name);
      }
    }
  }
});

test('whatever went in, what comes back is turned into a word and a number the way a map or a list is', () => {
  const odd = [
    withEntry('toString', 1), withEntry('toString', 'x'), withEntry('toString', null), withEntry('toString', {}),
    withEntry('valueOf', 1), withEntry('valueOf', 2, withEntry('toString', 1)),
    [withEntry('toString', 1)], [[withEntry('toString', 1), 2]], { a: withEntry('toString', 1) },
    withEntry('__proto__', { toString: 1 }), withEntry('__proto__', null), withEntry('constructor', 5),
    Object.setPrototypeOf({ x: 1 }, { toString: 1 }), Object.setPrototypeOf([1, 2], { join: 1 }),
    Object.create(null), Object.assign(Object.create(null), { a: 1 }),
  ];
  for (const v of odd) {
    const copy = soundCopy(v);
    assert.equal(typeof String(copy), 'string');
    assert.equal(typeof Number(copy), 'number');
    assert.equal(typeof `${copy}`, 'string');
    assert.equal(typeof (copy == 'x'), 'boolean');
    assert.equal(({ x: 1 })[copy], undefined, 'and is no key of anything');
    assert.equal(Object.getPrototypeOf(copy), Array.isArray(copy) ? Array.prototype : Object.prototype);
  }
  // As the record itself, and as a place inside one.
  assert.equal(String(soundCopy(withEntry('toString', 1, { name: 'A' }))), '[object Object]');
  assert.equal(Number(soundCopy({ hcp: withEntry('toString', 1) }).hcp), NaN);
  assert.equal(String(soundCopy({ side: [withEntry('toString', 1), 'u_a'] }).side), '[object Object],u_a');
});

test('what a map only inherits is not its own, and is not copied', () => {
  const inherits = Object.setPrototypeOf({ own: 1 }, { name: 'Ghost', 1: { 1: 4 }, toString: 1 });
  const copy = soundCopy({ player: inherits });
  assert.deepEqual(copy, { player: { own: 1 } });
  assert.equal(copy.player.name, undefined);
  assert.equal(copy.player[1], undefined);
  assert.equal(typeof copy.player.toString, 'function');
});

test('a list keeps its places and its gaps, and nothing that is no place of a list', () => {
  const list = [];
  list[1] = 'a';
  list[3] = { hole: 4 };
  list.extra = 'x';
  list['-1'] = 'y';
  list['01'] = 'z';
  list[2 ** 32 - 1] = 'w';   // one past the last place a list has: an entry under a name, like the three above
  const copy = soundCopy(list);
  assert.equal(Array.isArray(copy), true);
  assert.equal(copy.length, 4);
  assert.deepEqual(Object.keys(copy), ['1', '3']);
  assert.deepEqual(copy[3], { hole: 4 });
  assert.equal(0 in copy, false);
  assert.equal(copy.extra, undefined);
  assert.equal(copy[2 ** 32 - 1], undefined);
  // A list written out with nothing in a place keeps that place as it was.
  assert.deepEqual(soundCopy([null, 4, 5]), [null, 4, 5]);
});

test('nothing deeper than MOST_DEEP is read', () => {
  assert.equal(MOST_DEEP, 40);
  const nest = (n, inner) => { let v = inner; for (let i = 0; i < n; i++) v = { d: v }; return v; };
  const depthOf = (v) => { let n = 0; while (v && typeof v === 'object' && 'd' in v) { v = v.d; n++; } return n; };
  assert.deepEqual(soundCopy(nest(MOST_DEEP - 1, { kept: 1 })), nest(MOST_DEEP - 1, { kept: 1 }), 'as deep as anything is read');
  const cut = soundCopy(nest(MOST_DEEP + 20, { lost: 1 }));
  assert.equal(depthOf(cut), MOST_DEEP - 1, 'the map at the last depth read is there, with nothing in it');
  assert.equal(JSON.stringify(cut).includes('lost'), false);
  // A list nested in lists the same.
  let lists = ['x'];
  for (let i = 0; i < 100; i++) lists = [lists];
  assert.equal(JSON.stringify(soundCopy(lists)).includes('x'), false);
  assert.equal(soundCopy(5, MOST_DEEP + 1), 5, 'a word or a number is itself at any depth');
});

test('a record as a database writes it out and reads it back is the same record', () => {
  const record = { a: [1, { b: 'x', c: [true, null] }], d: { e: { f: 0 } }, g: '' };
  assert.deepEqual(soundCopy(jsonOf(record)), jsonOf(record));
  assert.deepEqual(jsonOf(soundCopy(record)), jsonOf(record));
  const twice = soundCopy(soundCopy(record));
  assert.deepEqual(twice, soundCopy(record), 'and a copy of a copy is the copy');
});
