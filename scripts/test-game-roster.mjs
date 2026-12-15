// packages/core/src/game-roster.js — who is in a game, and the two moves that
// change that. V1's game page uses these moves (handleJoin, handleAddPlayer,
// handleLeave, handleRemovePlayer) and the V2 app uses them too, so this file
// keeps the lines V1's page had of its own until 2026-12-07 and checks the
// shared moves against them: on every roster V1 itself can make, the two must
// agree player for player. Where they are meant to differ — a roster the
// database handed back with gaps in it, a member named twice — is spelled
// out below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROSTER_LOCK_AFTER_MS, rosterLocked, flightSize, rosterOf, hasFreeSeat, seatPlayer, unseatPlayer,
  joinVerdict, leaveVerdict, seatedIds, othersIn,
} from '../packages/core/src/game-roster.js';
import { gameSeats } from '../packages/core/src/game-list.js';
import { APP_CONFIG } from '../packages/core/src/config.js';

// ---- V1's own lines, as src/app.js had them on 2026-12-07 ----
// They change the game they are given, as the page did.

/** handleJoin / handleAddPlayer: the seat. Answers whether it was in a flight. */
function v1Seat(game, player) {
  const groups = game.groups || [[]];
  const waitingList = game.waitingList || [];
  let added = false;
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].length < game.groupSize) {
      groups[i].push(player);
      added = true;
      break;
    }
  }
  if (!added) waitingList.push(player);
  game.groups = groups;
  game.waitingList = waitingList;
  return added;
}

function v1FillFromWaitingList(game) {
  const waitingList = game.waitingList || [];
  for (let i = 0; i < game.groups.length; i++) {
    while (game.groups[i].length < game.groupSize && waitingList.length > 0) {
      game.groups[i].push(waitingList.shift());
    }
  }
  game.waitingList = waitingList;
}

function v1CleanEmptyGroups(game) {
  if (game.groups.length <= 1) return;
  for (let i = game.groups.length - 1; i >= 1; i--) {
    if (game.groups[i].length === 0) game.groups.splice(i, 1);
  }
}

/** handleLeave / handleRemovePlayer: the place given up, then the tidy-up. */
function v1Unseat(game, playerId) {
  const groups = game.groups || [];
  const waitingList = game.waitingList || [];
  let removed = false;
  for (let i = 0; i < groups.length; i++) {
    const idx = groups[i].findIndex(p => p.id === playerId);
    if (idx !== -1) {
      groups[i].splice(idx, 1);
      removed = true;
      break;
    }
  }
  if (!removed) {
    const wIdx = waitingList.findIndex(p => p.id === playerId);
    if (wIdx !== -1) waitingList.splice(wIdx, 1);
  }
  game.groups = groups;
  game.waitingList = waitingList;
  v1FillFromWaitingList(game);
  v1CleanEmptyGroups(game);
}

// ---- Helpers ----

const P = (id, more = {}) => ({ id, name: id.toUpperCase(), joinedAt: 1, ...more });
const ids = (list) => list.map(p => p.id);
const shape = (r) => ({ groups: r.groups.map(ids), waitingList: ids(r.waitingList) });
const clone = (v) => JSON.parse(JSON.stringify(v));

function freeze(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(freeze);
  }
  return v;
}

/** A small seeded generator, so a failure can be run again. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- The lock ----

test('a roster locks an hour after the tee time, as V1\'s page does', () => {
  const game = { date: '2026-12-08', time: '10:10' };
  const start = new Date('2026-12-08T10:10').getTime();
  assert.equal(ROSTER_LOCK_AFTER_MS, 60 * 60 * 1000);
  assert.equal(rosterLocked(game, start - 1), false);
  assert.equal(rosterLocked(game, start + ROSTER_LOCK_AFTER_MS), false, 'the hour itself is still open');
  assert.equal(rosterLocked(game, start + ROSTER_LOCK_AFTER_MS + 1), true);
  // V1: isReadOnly = !isNaN(gDate) && gDate + 1 h < now
  for (const now of [start - 5, start, start + 3599999, start + 3600000, start + 3600001, start + 9e7]) {
    assert.equal(rosterLocked(game, now), !isNaN(start) && (start + (1 * 60 * 60 * 1000)) < now);
  }
});

test('a game whose start cannot be read never locks; a time with no leading zero is read', () => {
  assert.equal(rosterLocked({ date: 'soon', time: '10:10' }, Date.now() + 1e12), false);
  assert.equal(rosterLocked({}, Date.now() + 1e12), false);
  assert.equal(rosterLocked(null), false);
  assert.equal(rosterLocked(undefined), false);
  const start = new Date('2026-12-08T09:05').getTime();
  assert.equal(rosterLocked({ date: '2026-12-08', time: '9:05' }, start + ROSTER_LOCK_AFTER_MS + 1), true);
});

// ---- Reading a roster ----

test('a flight holds what the game says, and four when it does not say', () => {
  assert.equal(flightSize({ groupSize: 3 }), 3);
  assert.equal(flightSize({ groupSize: '2' }), 2);
  assert.equal(flightSize({}), APP_CONFIG.defaultGroupSize);
  assert.equal(flightSize({ groupSize: 0 }), 4);
  assert.equal(flightSize(null), 4);
});

test('a roster is read as plain lists whatever shape the database gave it', () => {
  const a = P('a'); const b = P('b'); const c = P('c');
  assert.deepEqual(rosterOf({ groups: [[a, b], [c]], waitingList: [] }), { groups: [[a, b], [c]], waitingList: [] });
  // No lists at all: an empty first flight, nobody waiting.
  assert.deepEqual(rosterOf({}), { groups: [[]], waitingList: [] });
  assert.deepEqual(rosterOf(null), { groups: [[]], waitingList: [] });
  assert.deepEqual(rosterOf({ groups: [] }), { groups: [[]], waitingList: [] });
  // Lists handed back as objects.
  assert.deepEqual(rosterOf({ groups: { 0: { 0: a, 1: b }, 1: [c] }, waitingList: { 0: b } }), { groups: [[a, b], [c]], waitingList: [b] });
  // The first of two flights emptied: the database keeps { 1: [...] } and hands back an object.
  assert.deepEqual(rosterOf({ groups: { 1: [c] } }), { groups: [[c]], waitingList: [] });
  // The first of three emptied: an array with a hole. The hole is an empty flight.
  const holed = [];
  holed[1] = [a];
  holed[2] = [b];
  assert.deepEqual(rosterOf({ groups: holed }), { groups: [[], [a], [b]], waitingList: [] });
  // A gap inside a list is nothing.
  const gappy = [a];
  gappy[2] = c;
  assert.deepEqual(rosterOf({ groups: [gappy, null], waitingList: [null, b] }), { groups: [[a, c], []], waitingList: [b] });
});

test('reading a roster hands back new lists: changing them changes nothing in the game', () => {
  const game = freeze({ groupSize: 4, groups: [[P('a')], []], waitingList: [P('w')] });
  const r = rosterOf(game);
  r.groups[0].push(P('x'));
  r.waitingList.pop();
  assert.deepEqual(ids(game.groups[0]), ['a']);
  assert.deepEqual(ids(game.waitingList), ['w']);
});

// ---- Taking a seat ----

test('a player takes the first flight with room, else the end of the waiting list', () => {
  const game = { groupSize: 2, groups: [[P('a'), P('b')], [P('c')]], waitingList: [] };
  const one = seatPlayer(game, P('d'));
  assert.deepEqual(shape(one), { groups: [['a', 'b'], ['c', 'd']], waitingList: [] });
  assert.equal(one.seated, true);
  const two = seatPlayer({ ...game, groups: one.groups }, P('e'));
  assert.deepEqual(shape(two), { groups: [['a', 'b'], ['c', 'd']], waitingList: ['e'] });
  assert.equal(two.seated, false);
  const three = seatPlayer({ ...game, groups: two.groups, waitingList: two.waitingList }, P('f'));
  assert.deepEqual(three.waitingList.map(p => p.id), ['e', 'f']);
});

test('the entry is stored as it was given', () => {
  const player = { id: 'u_new', name: 'Bat &amp; Co', joinedAt: 1796637600000, paymentMethod: 'clubhouse' };
  const out = seatPlayer({ groupSize: 4, groups: [[P('a')]] }, player);
  assert.deepEqual(out.groups[0][1], player);
});

test('seating a player leaves the game it was given alone', () => {
  const game = freeze({ groupSize: 2, groups: [[P('a')]], waitingList: [P('w')] });
  const out = seatPlayer(game, P('b'));
  assert.deepEqual(shape(out), { groups: [['a', 'b']], waitingList: ['w'] });
  assert.deepEqual(shape(game), { groups: [['a']], waitingList: ['w'] });
});

test('on every roster V1 can make, a seat is given where V1 gave it', () => {
  const random = rng(20261207);
  const pick = (n) => Math.floor(random() * n);
  for (let round = 0; round < 400; round++) {
    const size = 1 + pick(5);
    let n = 0;
    const game = {
      groupSize: size,
      groups: Array.from({ length: 1 + pick(4) }, () => Array.from({ length: pick(size + 1) }, () => P(`p${n++}`))),
      waitingList: Array.from({ length: pick(4) }, () => P(`p${n++}`)),
    };
    const theirs = clone(game);
    const added = v1Seat(theirs, P('new'));
    const ours = seatPlayer(freeze(clone(game)), P('new'));
    assert.deepEqual({ groups: ours.groups, waitingList: ours.waitingList }, { groups: theirs.groups, waitingList: theirs.waitingList }, `round ${round}`);
    assert.equal(ours.seated, added, `round ${round}`);
  }
});

test('where a seat differs from V1\'s old lines: a roster with a gap, a game with no size', () => {
  // The first flight of two was emptied; the database handed the flights back as an object.
  // V1's lines found no flight to loop over and put the joiner on the waiting list.
  const asObject = { groupSize: 2, groups: { 1: [P('c')] }, waitingList: [] };
  const old = clone(asObject);
  assert.equal(v1Seat(old, P('n')), false);
  assert.deepEqual(ids(old.waitingList), ['n']);
  assert.deepEqual(shape(seatPlayer(asObject, P('n'))), { groups: [['c', 'n']], waitingList: [] });

  // The first of three was emptied: an array with a hole, on which V1's lines stopped with an error.
  const holed = [];
  holed[1] = [P('a'), P('b')];
  holed[2] = [P('c')];
  assert.throws(() => v1Seat({ groupSize: 2, groups: holed, waitingList: [] }, P('n')), TypeError);
  assert.deepEqual(shape(seatPlayer({ groupSize: 2, groups: holed, waitingList: [] }, P('n'))), { groups: [['n'], ['a', 'b'], ['c']], waitingList: [] });

  // A game that carries no size shows four seats a flight; V1's lines seated nobody in it.
  const noSize = { groups: [[P('a')]], waitingList: [] };
  const oldNoSize = clone(noSize);
  assert.equal(v1Seat(oldNoSize, P('n')), false);
  assert.equal(seatPlayer(noSize, P('n')).seated, true);
});

test('«a free seat» means the same to the page and to the move', () => {
  const random = rng(7);
  const pick = (n) => Math.floor(random() * n);
  for (let round = 0; round < 300; round++) {
    const size = pick(6);   // 0 = the game does not say
    let n = 0;
    const flights = Array.from({ length: pick(4) }, () => Array.from({ length: pick((size || 4) + 1) }, () => P(`p${n++}`)));
    // The database keeps no empty list: a game with no flight has no `groups` at all.
    const game = { ...(size ? { groupSize: size } : {}), ...(flights.length ? { groups: flights } : {}), waitingList: [] };
    assert.equal(hasFreeSeat(game), gameSeats(game).free > 0, `round ${round}`);
    assert.equal(hasFreeSeat(game), seatPlayer(game, P('n')).seated, `round ${round}`);
  }
  assert.equal(hasFreeSeat({}), true);
  assert.equal(hasFreeSeat({ groupSize: 1, groups: [[P('a')]] }), false);
  // A flight the organiser filled past its size (V1's «add to this flight» does not count):
  // the seats add up to none free, yet the other flight has room, and that is where a joiner goes.
  const over = { groupSize: 2, groups: [[P('a'), P('b'), P('c')], [P('d')]], waitingList: [] };
  assert.equal(gameSeats(over).free, 0);
  assert.equal(hasFreeSeat(over), true);
  assert.equal(seatPlayer(over, P('n')).seated, true);
});

// ---- Giving a place up ----

test('a seat given up goes to whoever has waited longest', () => {
  const game = { groupSize: 2, groups: [[P('a'), P('b')], [P('c'), P('d')]], waitingList: [P('w1'), P('w2')] };
  const out = unseatPlayer(game, 'c');
  assert.deepEqual(shape(out), { groups: [['a', 'b'], ['d', 'w1']], waitingList: ['w2'] });
  assert.equal(out.was, 'group');
  assert.deepEqual(ids(out.promoted), ['w1']);
});

test('a place on the waiting list given up moves nobody', () => {
  const game = { groupSize: 2, groups: [[P('a'), P('b')]], waitingList: [P('w1'), P('w2'), P('w3')] };
  const out = unseatPlayer(game, 'w2');
  assert.deepEqual(shape(out), { groups: [['a', 'b']], waitingList: ['w1', 'w3'] });
  assert.equal(out.was, 'waiting');
  assert.deepEqual(out.promoted, []);
});

test('a flight left with nobody is dropped, but never the first', () => {
  const two = unseatPlayer({ groupSize: 2, groups: [[P('a'), P('b')], [P('c')]], waitingList: [] }, 'c');
  assert.deepEqual(shape(two), { groups: [['a', 'b']], waitingList: [] });
  const first = unseatPlayer({ groupSize: 2, groups: [[P('a')], [P('c')]], waitingList: [] }, 'a');
  assert.deepEqual(shape(first), { groups: [[], ['c']], waitingList: [] }, 'an empty first flight stays where it is');
  const last = unseatPlayer({ groupSize: 4, groups: [[P('a')]], waitingList: [] }, 'a');
  assert.deepEqual(shape(last), { groups: [[]], waitingList: [] });
  const middle = unseatPlayer({ groupSize: 1, groups: [[P('a')], [P('b')], [P('c')]], waitingList: [] }, 'b');
  assert.deepEqual(shape(middle), { groups: [['a'], ['c']], waitingList: [] });
});

test('someone who is not in the game leaves it as it is — tidied the way V1 tidies it', () => {
  const game = { groupSize: 2, groups: [[P('a')], []], waitingList: [P('w')] };
  const out = unseatPlayer(game, 'nobody');
  assert.equal(out.was, null);
  // V1 fills free seats and drops empty flights on every leave, whoever pressed it.
  assert.deepEqual(shape(out), { groups: [['a', 'w']], waitingList: [] });
  assert.deepEqual(ids(out.promoted), ['w']);
  for (const none of [undefined, null, '']) {
    const same = unseatPlayer({ groupSize: 2, groups: [[P('a'), { name: 'no id' }]], waitingList: [] }, none);
    assert.equal(same.was, null);
    assert.equal(same.groups[0].length, 2, 'an entry with no id is not «nobody»');
  }
});

test('giving a place up leaves the game it was given alone', () => {
  const game = freeze({ groupSize: 2, groups: [[P('a'), P('b')], [P('c')]], waitingList: [P('w')] });
  const out = unseatPlayer(game, 'a');
  assert.deepEqual(shape(out), { groups: [['b', 'w'], ['c']], waitingList: [] });
  assert.deepEqual(shape(game), { groups: [['a', 'b'], ['c']], waitingList: ['w'] });
});

test('on every roster V1 can make, a place given up leaves what V1 left', () => {
  const random = rng(99);
  const pick = (n) => Math.floor(random() * n);
  let left = 0;
  for (let round = 0; round < 600; round++) {
    const size = 1 + pick(5);
    let n = 0;
    const game = {
      groupSize: size,
      groups: Array.from({ length: 1 + pick(4) }, () => Array.from({ length: pick(size + 1) }, () => P(`p${n++}`))),
      waitingList: Array.from({ length: pick(5) }, () => P(`p${n++}`)),
    };
    // Mostly someone in the game; now and then someone who is not.
    const who = n > 0 && random() < 0.9 ? `p${pick(n)}` : 'stranger';
    const theirs = clone(game);
    v1Unseat(theirs, who);
    const ours = unseatPlayer(freeze(clone(game)), who);
    assert.deepEqual({ groups: ours.groups, waitingList: ours.waitingList }, { groups: theirs.groups, waitingList: theirs.waitingList }, `round ${round}, ${who}`);
    if (ours.was) left += 1;
  }
  assert.ok(left > 400, 'most rounds had someone leave');
});

test('a long run of joins and leaves ends where V1\'s lines end', () => {
  const random = rng(4242);
  const pick = (n) => Math.floor(random() * n);
  for (const size of [1, 2, 3, 4]) {
    let theirs = { groupSize: size, groups: [[]], waitingList: [] };
    let ours = clone(theirs);
    const inGame = new Set();
    for (let step = 0; step < 500; step++) {
      const id = `m${pick(14)}`;
      if (inGame.has(id)) {
        v1Unseat(theirs, id);
        ours = { ...ours, ...(({ groups, waitingList }) => ({ groups, waitingList }))(unseatPlayer(ours, id)) };
        inGame.delete(id);
      } else {
        v1Seat(theirs, P(id));
        ours = { ...ours, ...(({ groups, waitingList }) => ({ groups, waitingList }))(seatPlayer(ours, P(id))) };
        inGame.add(id);
      }
      assert.deepEqual({ groups: ours.groups, waitingList: ours.waitingList }, { groups: theirs.groups, waitingList: theirs.waitingList }, `size ${size}, step ${step}`);
      // Nobody waits while a seat is free, and nobody is in twice.
      const seats = gameSeats(ours);
      if (seats.waiting > 0) assert.equal(seats.free, 0, `size ${size}, step ${step}`);
      const all = [...ours.groups.flat(), ...ours.waitingList].map(p => p.id);
      assert.equal(new Set(all).size, all.length);
    }
  }
});

test('where a leave differs from V1\'s old lines: a member the roster names twice leaves altogether', () => {
  // Two joins that crossed left the member in a flight and on the waiting list.
  const twice = { groupSize: 2, groups: [[P('a'), P('x')]], waitingList: [P('x'), P('w')] };
  const old = clone(twice);
  v1Unseat(old, 'x');
  assert.deepEqual(shape(old), { groups: [['a', 'x']], waitingList: ['w'] }, 'V1: out of the flight, straight back in off the waiting list');
  const out = unseatPlayer(twice, 'x');
  assert.deepEqual(shape(out), { groups: [['a', 'w']], waitingList: [] });
  assert.equal(out.was, 'group');
  // In two flights at once.
  const two = unseatPlayer({ groupSize: 2, groups: [[P('x'), P('a')], [P('x')]], waitingList: [] }, 'x');
  assert.deepEqual(shape(two), { groups: [['a']], waitingList: [] });
});

test('a leave reads a roster with gaps', () => {
  const holed = [];
  holed[1] = [P('a'), P('b')];
  const out = unseatPlayer({ groupSize: 2, groups: holed, waitingList: { 0: P('w') } }, 'a');
  assert.deepEqual(shape(out), { groups: [['w'], ['b']], waitingList: [] });
});

// ---- May they? ----

const START = new Date('2026-12-08T10:10').getTime();
const OPEN = { id: 'g1', date: '2026-12-08', time: '10:10', groupSize: 2, groups: [[P('a')]], waitingList: [], status: 'open' };

test('joining: a game that is gone, a member already in, a locked game — else the seat', () => {
  assert.deepEqual(joinVerdict(null, P('n'), START), { ok: false, why: 'gone' });
  assert.deepEqual(joinVerdict(undefined, P('n'), START), { ok: false, why: 'gone' });
  assert.deepEqual(joinVerdict({ ...OPEN, status: 'deleted' }, P('n'), START), { ok: false, why: 'gone' });
  assert.deepEqual(joinVerdict(OPEN, P('a'), START), { ok: false, why: 'in' });
  assert.deepEqual(joinVerdict({ ...OPEN, waitingList: [P('w')] }, P('w'), START), { ok: false, why: 'in' }, 'waiting counts as in');
  assert.deepEqual(joinVerdict(OPEN, P('n'), START + ROSTER_LOCK_AFTER_MS + 1), { ok: false, why: 'locked' });
  const ok = joinVerdict(OPEN, P('n'), START + ROSTER_LOCK_AFTER_MS);
  assert.equal(ok.ok, true);
  assert.equal(ok.seated, true);
  assert.deepEqual(shape(ok), { groups: [['a', 'n']], waitingList: [] });
  const full = joinVerdict({ ...OPEN, groups: [[P('a'), P('b')]] }, P('n'), START);
  assert.equal(full.ok, true);
  assert.equal(full.seated, false);
  assert.deepEqual(shape(full), { groups: [['a', 'b']], waitingList: ['n'] });
  // A member already in a locked game is told they are in it, not that it is locked.
  assert.deepEqual(joinVerdict(OPEN, P('a'), START + 9e7), { ok: false, why: 'in' });
});

test('leaving: a game that is gone, a member not in it, a locked game — else the roster without them', () => {
  assert.deepEqual(leaveVerdict(null, 'a', START), { ok: false, why: 'gone' });
  assert.deepEqual(leaveVerdict({ ...OPEN, status: 'deleted' }, 'a', START), { ok: false, why: 'gone' });
  assert.deepEqual(leaveVerdict(OPEN, 'n', START), { ok: false, why: 'out' });
  assert.deepEqual(leaveVerdict(OPEN, undefined, START), { ok: false, why: 'out' });
  assert.deepEqual(leaveVerdict(OPEN, 'a', START + ROSTER_LOCK_AFTER_MS + 1), { ok: false, why: 'locked' });
  const ok = leaveVerdict({ ...OPEN, groups: [[P('a'), P('b')]], waitingList: [P('w')] }, 'a', START);
  assert.equal(ok.ok, true);
  assert.equal(ok.was, 'group');
  assert.deepEqual(shape(ok), { groups: [['b', 'w']], waitingList: [] });
  assert.deepEqual(ids(ok.promoted), ['w']);
  const waiting = leaveVerdict({ ...OPEN, groups: [[P('a'), P('b')]], waitingList: [P('w')] }, 'w', START);
  assert.equal(waiting.ok && waiting.was, 'waiting');
});

// ---- Who ----

test('the seated, each once and in flight order; the others in a game, each once', () => {
  const game = { groups: [[P('a'), P('b'), { name: 'no id' }], [P('c'), P('a')]], waitingList: [P('w'), P('b'), null] };
  assert.deepEqual(seatedIds(game), ['a', 'b', 'c']);
  assert.deepEqual(othersIn(game, 'b'), ['a', 'c', 'w']);
  assert.deepEqual(othersIn(game), ['a', 'b', 'c', 'w']);
  assert.deepEqual(seatedIds({}), []);
  assert.deepEqual(othersIn(null, 'a'), []);
  // V1: [...new Set(groups.flat().concat(waitingList).map(p => p?.id).filter(id => id && id !== me))]
  const v1 = [...new Set(game.groups.flatMap(g => g).concat(game.waitingList).map(p => p?.id).filter(id => id && id !== 'b'))];
  assert.deepEqual(othersIn(game, 'b'), v1);
});
