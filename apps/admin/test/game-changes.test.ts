import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addVerdict, flightsVerdict, moveVerdict, removeVerdict } from '@ubgolf/core/game-manage';
import { rosterChangeOnce, rosterKey, rosterOffer, rosterWritten, waitingWithout } from '../src/model/game-changes.ts';

const UB = (at: string) => Date.parse(`${at}:00+08:00`);
const NOW = UB('2026-12-20T12:00');
const P = (id: string) => ({ id, name: id, joinedAt: 1 });
const ADMIN = { id: 'u_admin', role: 'admin' };
const GAME = {
  id: 'g1', date: '2026-12-24', time: '08:38', location: 'Forest City Legacy Golf Course', createdBy: 'u_org', groupSize: 4, flightCount: 2,
  groups: [[P('a'), P('b'), P('c'), P('d')], [P('e')]], waitingList: [P('w')], scores: { a: { holes: [4] } }, description: 'kept',
};

test('an admin who is not the organiser may change the players before the game, not after', () => {
  const offer = rosterOffer(GAME, 'u_admin', NOW)!;
  assert.equal(offer.open, true);
  assert.equal(offer.fixed, false);
  assert.equal(offer.booked, false);
  assert.deepEqual(offer.flights, [{ ids: ['a', 'b', 'c', 'd'], free: false }, { ids: ['e'], free: true }]);
  assert.equal(offer.droppable, false);
  assert.equal(rosterOffer(GAME, 'u_admin', UB('2026-12-26T12:00'))!.open, false);
  assert.equal(rosterOffer({ ...GAME, groups: [[P('a')], []] }, 'u_admin', NOW)!.droppable, true);
  assert.equal(rosterOffer(null, 'u_admin', NOW), null);
  assert.equal(rosterOffer({ ...GAME, bookingCode: 'X1' }, 'u_admin', NOW)!.booked, true);
  assert.equal(rosterOffer({ ...GAME, bookingCode: 'X1', bookingCancelled: true }, 'u_admin', NOW)!.booked, false);
});

test('a roster change writes the roster alone, on the record the server holds', () => {
  const add = (g: any) => { const v = addVerdict(g, ADMIN, P('n'), { flight: 2, beside: ['e'] }, NOW) as any; return v.ok ? v : null; };
  const out = rosterWritten('g1', GAME, add) as any;
  assert.deepEqual(out.groups[1].map((p: any) => p.id), ['e', 'n']);
  assert.deepEqual(out.scores, GAME.scores);
  assert.equal(out.description, 'kept');
  assert.equal(out.flightCount, 2);
  // Run again on what it wrote (a change that went in before the connection dropped): refused, nothing written twice.
  assert.equal(rosterWritten('g1', out, add), undefined);
  assert.equal(rosterWritten('g1', null, add), undefined);
  assert.equal(rosterWritten('g1', { ...GAME, status: 'deleted' }, add), undefined);
  assert.equal(rosterWritten('g1', 'odd', add), undefined);
});

test('removing seats whoever waited longest; moving off the waiting list takes a free seat', () => {
  const remove = (g: any) => { const v = removeVerdict(g, ADMIN, 'a', NOW) as any; return v.ok ? v : null; };
  const out = rosterWritten('g1', GAME, remove) as any;
  assert.ok(!out.groups.flat().some((p: any) => p.id === 'a'));
  assert.ok(out.groups.flat().some((p: any) => p.id === 'w'));
  assert.deepEqual(out.waitingList, []);
  const move = (g: any) => { const v = moveVerdict(g, ADMIN, 'w', { flight: 2, beside: ['e'] }, NOW) as any; return v.ok ? v : null; };
  const moved = rosterWritten('g1', GAME, move) as any;
  assert.deepEqual(moved.groups[1].map((p: any) => p.id), ['e', 'w']);
});

test('a waiting list without one member', () => {
  assert.deepEqual(waitingWithout([P('x'), P('y')], 'x'), [P('y')]);
  assert.deepEqual(waitingWithout({ 0: P('x'), 1: P('y') }, 'y'), [P('x')]);
  assert.equal(waitingWithout([P('x')], 'z'), undefined);
  assert.equal(waitingWithout(null, 'x'), undefined);
});

test('a change run again on its own result is made once and still counts as stored', () => {
  let asked = 0;
  const addFlight = (g: any) => { asked += 1; const v = flightsVerdict(g, ADMIN, 'add', NOW) as any; return v.ok ? v : null; };
  const once = rosterChangeOnce('g1', addFlight);
  const first = once(GAME) as any;
  assert.equal(first.flightCount, 3);
  // The database stores no empty list: the record comes back without the empty third flight.
  const stored = { ...first, groups: first.groups.filter((g: any[]) => g.length), waitingList: undefined };
  const again = once(stored) as any;
  assert.equal(again, stored, 'handed back as it is: not a fourth flight');
  assert.equal(asked, 1);
  // Somebody else changed the roster in between: worked out again on that.
  const other = { ...stored, groups: [[P('a')], [P('e')]], flightCount: 2 };
  assert.equal((once(other) as any).flightCount, 3);
  assert.equal(asked, 2);

  const add = (g: any) => { const v = addVerdict(g, ADMIN, P('n'), { flight: 2, beside: ['e'] }, NOW) as any; return v.ok ? v : null; };
  const addOnce = rosterChangeOnce('g1', add);
  const added = addOnce(GAME);
  assert.equal(addOnce(added), added, 'an add found done is not refused as «in»');
  // A change refused the first time is asked again each run.
  const refused = rosterChangeOnce('g1', () => null);
  assert.equal(refused(GAME), undefined);
  assert.equal(refused(GAME), undefined);
  assert.equal(rosterKey('g1', 'odd'), '');
  assert.equal(rosterKey('g1', GAME), rosterKey('g1', { ...GAME, groups: { 0: GAME.groups[0], 1: { x: GAME.groups[1][0] } } }));
});
