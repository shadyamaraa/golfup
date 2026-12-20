// Several flights in one game (the owner's word of 2026-12-21): on a course
// whose tee times are not booked through the app the organiser says how many
// flights a game has and moves players between them; at Sky Resort a tee
// time is one flight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flightCountChoices, flightsAsked, newGame } from '@ubgolf/core/game-create';
import { gameSeats } from '@ubgolf/core/game-list';
import { flightsFixed, flightsVerdict, moveVerdict } from '@ubgolf/core/game-manage';
import { FLIGHT_COUNT_MAX, flightCountOf, rosterOf, seatPlayer, unseatPlayer } from '@ubgolf/core/game-roster';
import { soundGame } from '@ubgolf/core/game-record';
import type { Game } from '../src/data/games.ts';
import { t } from '../src/i18n/index.ts';
import { gamePage, moveTargets, playerMenu } from '../src/play/game-model.ts';
import { newDraft, pickCourse, pickFlights, toForm } from '../src/create/wizard-model.ts';

const SKY = 'Sky Resort Golf Club';
const CK = 'Chinggis Khaan Golf Course';
const before = new Date('2026-05-15T08:00:00').getTime();
const P = (id: string) => ({ id, name: id });
const org = { id: 'org', role: 'member' };
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: CK, createdBy: 'org', creatorName: 'org', groupSize: 2,
  groups: [[P('org'), P('a')]], flightCount: 3, ...over,
});

test('a game keeps the flights the organiser asked for, empty ones too', () => {
  assert.equal(flightCountOf(game()), 3);
  assert.equal(flightCountOf(game({ flightCount: undefined })), 1);
  assert.equal(flightCountOf(game({ flightCount: 99 })), FLIGHT_COUNT_MAX);
  assert.deepEqual(rosterOf(game()).groups.map(g => g.length), [2, 0, 0]);
  // The database's array with a hole in it: the hole is the second flight.
  // eslint-disable-next-line no-sparse-arrays
  assert.deepEqual(rosterOf(game({ groups: [[P('org')], , [P('b')]] as never })).groups.map(g => g.length), [1, 0, 1]);
  assert.deepEqual(gameSeats(game()), { taken: 2, slots: 6, free: 4, waiting: 0 });
});

test('a joiner takes the first flight with room; a leaver does not take an asked-for flight away', () => {
  const joined = seatPlayer(game(), P('b'));
  assert.equal(joined.seated, true);
  assert.deepEqual(joined.groups.map(g => g.map(p => p.id)), [['org', 'a'], ['b'], []]);
  const left = unseatPlayer(game({ groups: [[P('org'), P('a')], [P('b')]] }), 'b');
  assert.deepEqual(left.groups.map(g => g.length), [2, 0, 0]);
  // A game that asked for nothing drops an emptied flight, as V1 does.
  const old = unseatPlayer(game({ flightCount: undefined, groups: [[P('org'), P('a')], [P('b')]] }), 'b');
  assert.deepEqual(old.groups.map(g => g.length), [2]);
});

test('the flights a new game can have: the organiser\'s count elsewhere, one at Sky Resort', () => {
  assert.deepEqual(flightCountChoices(SKY), [1]);
  assert.equal(flightCountChoices(CK).length, FLIGHT_COUNT_MAX);
  assert.equal(flightsAsked({ flightCount: 3 }, SKY), 1);
  assert.equal(flightsAsked({ flightCount: 3 }, CK), 3);
  const form = { date: '2026-05-16', time: '09:20', groupSize: 4, holes: 'full18', format: 'stroke', scoreMode: 'comp' };
  assert.equal(newGame({ id: 'g', now: 1, organiser: org, form: { ...form, location: CK, flightCount: 3 } }).flightCount, 3);
  assert.equal('flightCount' in newGame({ id: 'g', now: 1, organiser: org, form: { ...form, location: SKY, flightCount: 3 } }), false);
  assert.equal('flightCount' in newGame({ id: 'g', now: 1, organiser: org, form: { ...form, location: CK, flightCount: 1 } }), false);
  // What the database hands back keeps the count, and only a sound one.
  assert.equal((soundGame({ ...game(), flightCount: 3 }) as Game | null)?.flightCount, 3);
  assert.equal((soundGame({ ...game(), flightCount: 'many' }) as Game | null)?.flightCount, undefined);
});

test('the wizard asks how many flights off Sky Resort, and forgets the count there', () => {
  const ck = pickFlights(pickCourse(newDraft(before), CK), 3);
  assert.equal(ck.flights, 3);
  assert.equal(toForm(ck).flightCount, 3);
  const back = pickCourse(ck, SKY);
  assert.equal(back.flights, 1);
  assert.equal(pickFlights(back, 3).flights, 1);
});

test('the organiser moves a player to a flight with a free seat, or off the waiting list', () => {
  const g = game({ groups: [[P('org'), P('a')], [P('b')]], waitingList: [P('w')] });
  const moved = moveVerdict(g, org, 'a', { flight: 2, beside: ['b'] }, before);
  assert.ok(moved.ok);
  assert.deepEqual(moved.groups.map(x => x.map(p => p.id)), [['org'], ['b', 'a'], []]);
  assert.equal(moved.from, 1);
  assert.equal(moved.flight, 2);
  const fromWait = moveVerdict(g, org, 'w', { flight: 3, beside: [] }, before);
  assert.ok(fromWait.ok);
  assert.deepEqual(fromWait.groups.map(x => x.map(p => p.id)), [['org', 'a'], ['b'], ['w']]);
  assert.deepEqual(fromWait.waitingList, []);
  assert.equal(fromWait.from, 'waiting');
  assert.deepEqual(moveVerdict(g, org, 'b', { flight: 1, beside: ['org', 'a'] }, before), { ok: false, why: 'full' });
  assert.deepEqual(moveVerdict(g, org, 'b', { flight: 2, beside: [] }, before), { ok: false, why: 'same' });
  assert.deepEqual(moveVerdict(g, { id: 'a', role: 'member' }, 'b', { flight: 3 }, before), { ok: false, why: 'denied' });
  assert.deepEqual(moveVerdict(g, org, 'nobody', { flight: 3 }, before), { ok: false, why: 'out' });
});

test('a flight is added, taking whoever waited longest; an empty last one is taken away', () => {
  const g = game({ flightCount: undefined, groups: [[P('org'), P('a')]], waitingList: [P('w1'), P('w2'), P('w3')] });
  const added = flightsVerdict(g, org, 'add', before);
  assert.ok(added.ok);
  assert.equal(added.flightCount, 2);
  assert.deepEqual(added.groups.map(x => x.map(p => p.id)), [['org', 'a'], ['w1', 'w2']]);
  assert.deepEqual(added.waitingList.map(p => p.id), ['w3']);
  const dropped = flightsVerdict(game(), org, 'drop', before);
  assert.ok(dropped.ok);
  assert.equal(dropped.flightCount, 2);
  assert.deepEqual(flightsVerdict(game({ groups: [[P('org')], [], [P('b')]] }), org, 'drop', before), { ok: false, why: 'taken' });
  assert.deepEqual(flightsVerdict(game({ flightCount: undefined }), org, 'drop', before), { ok: false, why: 'least' });
  assert.deepEqual(flightsVerdict(game({ flightCount: FLIGHT_COUNT_MAX }), org, 'add', before), { ok: false, why: 'most' });
});

test('at Sky Resort the tee time decides: no flight added or taken away', () => {
  assert.equal(flightsFixed(game({ location: SKY })), true);
  assert.deepEqual(flightsVerdict(game({ location: SKY }), org, 'add', before), { ok: false, why: 'fixed' });
  const p = gamePage(game({ location: SKY, flightCount: undefined }), { viewer: org, now: before, t });
  assert.equal(p.flightTools, null);
});

test('the organiser\'s page: empty flights shown, the tools, and where a player can go', () => {
  const g = game({ groups: [[P('org'), P('a')], [P('b')]], waitingList: [P('w')] });
  const p = gamePage(g, { viewer: org, now: before, t });
  assert.deepEqual(p.flights.map(f => [f.n, f.players.length, f.canAdd]), [[1, 2, false], [2, 1, true], [3, 0, true]]);
  assert.deepEqual(p.flightTools, { add: true, drop: true });
  assert.deepEqual(playerMenu(p, 'a'), { name: p.flights[0].players[1].name, remove: true, move: true });
  assert.deepEqual(moveTargets(p, 'a')?.to.map(f => f.n), [2, 3]);
  // A seated player is offered a full flight too, to swap with one of its players; one waiting is not.
  const full = gamePage(game({ groups: [[P('org'), P('a')], [P('b'), P('c')]], waitingList: [P('w')] }), { viewer: org, now: before, t });
  assert.deepEqual(moveTargets(full, 'a')?.to.map(f => [f.n, f.free]), [[2, 0], [3, 2]]);
  assert.deepEqual(moveTargets(full, 'w')?.to.map(f => f.n), [3]);
  assert.deepEqual(moveTargets(p, 'w')?.to.map(f => f.n), [2, 3]);
  assert.equal(moveTargets(p, 'w')?.from, 'waiting');
  // The organiser may move themselves, though not remove themselves.
  assert.deepEqual(playerMenu(p, 'org'), { name: p.flights[0].players[0].name, remove: false, move: true });
  // A member who does not manage the game sees no tools and moves nobody.
  const other = gamePage(g, { viewer: { id: 'b', role: 'member' }, now: before, t });
  assert.equal(other.flightTools, null);
  assert.equal(playerMenu(other, 'a'), null);
});

test('a player changes places with one of a full flight; both keep their seats', () => {
  const g = game({ groups: [[P('org'), P('a')], [P('b'), P('c')]], waitingList: [P('w')] });
  const swapped = moveVerdict(g, org, 'a', { flight: 2, beside: ['b', 'c'], swapId: 'c' }, before);
  assert.ok(swapped.ok);
  assert.deepEqual(swapped.groups.map(x => x.map(p => p.id)), [['org', 'c'], ['b', 'a'], []]);
  assert.deepEqual(swapped.waitingList.map(p => p.id), ['w']);
  assert.equal(swapped.from, 1);
  assert.equal(swapped.flight, 2);
  // The one to swap with is no longer there, or the one moved waits for a seat: nothing changes.
  assert.deepEqual(moveVerdict(g, org, 'a', { flight: 2, beside: ['b', 'c'], swapId: 'x' }, before), { ok: false, why: 'out' });
  assert.deepEqual(moveVerdict(g, org, 'w', { flight: 2, beside: ['b', 'c'], swapId: 'c' }, before), { ok: false, why: 'out' });
  // Without a swap a full flight still refuses.
  assert.deepEqual(moveVerdict(g, org, 'a', { flight: 2, beside: ['b', 'c'] }, before), { ok: false, why: 'full' });
});

test('every flight full: a seated player can still swap', () => {
  const g = game({ flightCount: undefined, groups: [[P('org'), P('a')], [P('b'), P('c')]] });
  const p = gamePage(g, { viewer: org, now: before, t });
  assert.equal(playerMenu(p, 'a')?.move, true);
  assert.deepEqual(moveTargets(p, 'a')?.to.map(f => [f.n, f.free]), [[2, 0]]);
  // One flight alone: nowhere to go.
  const one = gamePage(game({ flightCount: undefined, groups: [[P('org'), P('a')]] }), { viewer: org, now: before, t });
  assert.equal(playerMenu(one, 'a')?.move, false);
});
