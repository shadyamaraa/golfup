// packages/core/src/flight-booking.js — a game at the club's own course whose
// flights past the first each have a tee time booked of their own — and the
// steps that use it: the club given each flight's players (game-join.js,
// syncBooking), a flight added on its own tee time (game-manage.js,
// addBookedFlight), an emptied flight's tee time given back, and every
// booking cancelled when the game is deleted (game-edit.js). The database
// and the club are stand-ins that only write down what they were asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addFlightVerdict, bookingTargets, emptyBookedFlights, flightBookingOf, flightBookingsOf, flightGame,
  flightIndexOf, flightIndexOfKey, flightKey, flightSlots, flightTimeOf, hasFlightBookings, releasedBookingsOf, releasedKey,
  withNewFlight, withoutFlight, withoutReleased,
} from '../packages/core/src/flight-booking.js';
import { syncBooking } from '../packages/core/src/game-join.js';
import { addBookedFlight } from '../packages/core/src/game-manage.js';
import { deleteGame, retryCancel } from '../packages/core/src/game-edit.js';
import { soundGame } from '../packages/core/src/game-record.js';
import { MTBOGD_CONFIG } from '../packages/core/src/config.js';

const SKY = MTBOGD_CONFIG.locationName;
const NOW = Date.parse('2026-12-30T00:00:00+08:00');
const P = (id) => ({ id, name: id.toUpperCase(), joinedAt: 1 });
const org = { id: 'org', firstName: 'Org', phone: '99110000' };

/** A Sky game: flight 1 booked (B1), flight 2 booked (B2) unless `two` is false. */
function skyGame({ two = true, waiting = [], g2 = ['e', 'f'] } = {}) {
  return {
    id: 'g1', location: SKY, date: '2027-01-05', time: '09:00', holes: 'full18', groupSize: 4, createdBy: 'org',
    bookingId: 'B1', bookingCode: 'C1', bookingSlotId: 's1',
    groups: two ? [['org', 'a', 'b', 'c'].map(P), g2.map(P)] : [['org', 'a', 'b', 'c'].map(P)],
    waitingList: waiting.map(P),
    ...(two ? { flightCount: 2, flightBookings: { f2: { bookingId: 'B2', bookingCode: 'C2', bookingSlotId: 's2', time: '09:20', teeLabel: 'T10' } } } : {}),
  };
}

// ---- What the record holds ----

test('keys: «f2» is the second flight; a bare number or a key past the most is none', () => {
  assert.equal(flightKey(1), 'f2');
  assert.equal(flightIndexOfKey('f2'), 1);
  assert.equal(flightIndexOfKey('2'), -1);
  assert.equal(flightIndexOfKey('f0'), -1);
  assert.equal(flightIndexOfKey('f9'), -1);
});

test('a game with no flight booked apart reads as before: one target, all its players', () => {
  const g = skyGame({ two: false });
  assert.equal(hasFlightBookings(g), false);
  const t = bookingTargets(g);
  assert.equal(t.length, 1);
  assert.equal(t[0].key, null);
  assert.equal(t[0].game, g);
  assert.deepEqual(bookingTargets({ ...g, bookingCancelled: true }), []);
});

test('flight bookings: each flight its own target, read as a game with that flight alone', () => {
  const g = skyGame();
  assert.equal(flightBookingsOf(g).size, 1);
  const [one, two] = bookingTargets(g);
  assert.equal(one.key, null);
  assert.equal(one.game.bookingId, 'B1');
  assert.deepEqual(one.game.groups[0].map(p => p.id), ['org', 'a', 'b', 'c']);
  assert.equal(two.key, 'f2');
  assert.equal(two.game.bookingId, 'B2');
  assert.equal(two.game.bookingCode, 'C2');
  assert.equal(two.game.time, '09:20');
  assert.deepEqual(two.game.groups, [['e', 'f'].map(P)]);
  assert.deepEqual(two.game.waitingList, []);
  assert.equal(two.game.moneyKey, 'g1:f2');
  // The first flight's money is not the second's.
  const paid = flightGame({ ...g, bookingPaid: true, bookingQuote: { amount: 1 } }, 1);
  assert.equal(paid.bookingPaid, undefined);
  assert.equal(paid.bookingQuote, undefined);
});

test('a flight whose booking the club cancelled is sent nothing', () => {
  const g = skyGame();
  g.flightBookings.f2.bookingCancelled = true;
  assert.deepEqual(bookingTargets(g).map(t => t.key), [null]);
});

test('times, places and the flight a member sits in', () => {
  const g = skyGame();
  assert.equal(flightTimeOf(g, 0), '09:00');
  assert.equal(flightTimeOf(g, 1), '09:20');
  assert.equal(flightIndexOf(g, 'e'), 1);
  assert.equal(flightIndexOf(g, 'a'), 0);
  assert.equal(flightIndexOf(g, 'zz'), -1);
  assert.equal(flightBookingOf(g, 0).bookingId, 'B1');
  assert.equal(flightBookingOf(g, 1).bookingId, 'B2');
  assert.equal(flightBookingOf(g, 2), null);
});

test('soundGame keeps flight bookings under flight keys, and drops what is not one', () => {
  const g = skyGame();
  g.flightBookings.x = { bookingId: 'X' };
  g.flightBookings.f3 = { time: '10:00' };
  g.flightBookings.f4 = { bookingId: 'B4', time: '10:00', bookingQuote: { amount: 5, at: 1 }, evil: { deep: 1 } };
  const out = soundGame(g);
  assert.deepEqual(Object.keys(out.flightBookings).sort(), ['f2', 'f4']);
  assert.equal(out.flightBookings.f4.bookingQuote.amount, 5);
});

// ---- Adding a flight ----

test('who may add a flight on its own tee time, and when', () => {
  const g = skyGame({ two: false, waiting: ['w1', 'w2'] });
  const ok = addFlightVerdict(g, org, NOW);
  assert.equal(ok.ok, true);
  assert.equal(ok.index, 1);
  assert.equal(ok.most, 2);
  assert.equal(addFlightVerdict({ ...g, location: 'Elsewhere' }, org, NOW).why, 'course');
  assert.equal(addFlightVerdict(g, { id: 'a' }, NOW).why, 'denied');
  assert.equal(addFlightVerdict(g, { id: 'adm', role: 'admin' }, NOW).ok, true);
  assert.equal(addFlightVerdict({ ...g, waitingList: [] }, org, NOW).why, 'nobody');
  assert.equal(addFlightVerdict({ ...g, bookingCancelled: true }, org, NOW).why, 'noBooking');
  assert.equal(addFlightVerdict({ ...g, status: 'deleted' }, org, NOW).why, 'gone');
  assert.equal(addFlightVerdict(g, org, Date.parse('2027-01-06T12:00:00Z')).why, 'locked');
  assert.equal(addFlightVerdict({ ...g, groups: Array.from({ length: 8 }, () => [P('x')]) }, org, NOW).why, 'most');
});

test('tee times offered: free, with room, none already the game\'s, earliest first', () => {
  const g = skyGame();
  const times = [
    { slotId: 's9', time: '10:00', status: 'available', spotsLeft: 4 },
    { slotId: 's1', time: '09:00', status: 'available', spotsLeft: 4 },
    { slotId: 's2', time: '09:20', status: 'available', spotsLeft: 4 },
    { slotId: 's8', time: '09:40', status: 'available', spotsLeft: 1 },
    { slotId: 's7', time: '09:30', status: 'taken' },
    { slotId: 's6', time: '08:50', status: 'available' },
  ];
  assert.deepEqual(flightSlots(times, g, 2).map(s => s.slotId), ['s6', 's9']);
  assert.deepEqual(flightSlots(times, g, 1).map(s => s.slotId), ['s6', 's8', 's9']);
});

test('withNewFlight: the picked players still waiting move, in the order they waited, to a new flight at the end', () => {
  const g = skyGame({ two: false, waiting: ['w1', 'w2', 'w3'] });
  const made = withNewFlight(g, { ids: ['w3', 'w1', 'gone'], booking: { bookingId: 'B2', bookingCode: 'C2' }, slot: { slotId: 's2', time: '09:20', teeLabel: 'T1' } });
  assert.equal(made.index, 1);
  assert.deepEqual(made.fields.groups[1].map(p => p.id), ['w1', 'w3']);
  assert.deepEqual(made.fields.waitingList.map(p => p.id), ['w2']);
  assert.equal(made.fields.flightCount, 2);
  assert.deepEqual(made.fields.flightBookings, { f2: { bookingId: 'B2', bookingCode: 'C2', bookingSlotId: 's2', time: '09:20', teeLabel: 'T1' } });
  assert.equal(withNewFlight(g, { ids: ['nobody'], booking: { bookingId: 'B' }, slot: { slotId: 's' } }), null);
});

test('withoutFlight: an emptied flight comes off and the flights after it move up with their bookings', () => {
  const g = skyGame();
  g.groups.push([P('x')]);
  g.flightCount = 3;
  g.flightBookings.f3 = { bookingId: 'B3', time: '09:40' };
  g.groups[1] = [];
  assert.deepEqual(emptyBookedFlights(g), [1]);
  const out = withoutFlight(g, 1);
  assert.equal(out.flightCount, 2);
  assert.deepEqual(out.groups.map(grp => grp.map(p => p.id)), [['org', 'a', 'b', 'c'], ['x']]);
  assert.deepEqual(out.flightBookings, { f2: { bookingId: 'B3', time: '09:40' } });
  // Its booking is kept aside, to be cancelled with the club after.
  assert.deepEqual(out.releasedBookings, { rB2: { bookingId: 'B2', bookingCode: 'C2' } });
  assert.equal(withoutFlight(skyGame(), 1), null, 'somebody sits in it');
  assert.equal(withoutFlight(g, 0), null, 'the first flight stays');
  const last = withoutFlight({ ...skyGame(), groups: [skyGame().groups[0], []] }, 1);
  assert.equal(last.flightBookings, null);
  assert.equal(last.flightCount, 1);
});

test('a booking kept aside: its key is safe for the database, and it is let go once cancelled', () => {
  assert.equal(releasedKey('B/2.x'), 'rB_2_x');
  const g = { ...skyGame({ two: false }), releasedBookings: { rB2: { bookingId: 'B2' }, 'bad key': { bookingId: 'X' }, rNone: {} } };
  assert.deepEqual(releasedBookingsOf(g).map(([k]) => k), ['rB2']);
  assert.deepEqual(withoutReleased(g, 'rB2'), { releasedBookings: { 'bad key': { bookingId: 'X' }, rNone: {} } });
  assert.deepEqual(withoutReleased({ releasedBookings: { rB2: { bookingId: 'B2' } } }, 'rB2'), { releasedBookings: null });
  assert.equal(withoutReleased(g, 'rB9'), null);
  assert.deepEqual(soundGame({ ...g, id: 'g1' }).releasedBookings, { rB2: { bookingId: 'B2' } });
});

// ---- Stand-ins ----

function world(game, { failHold = false, failConfirm = false, failCancel = false, onChange = null } = {}) {
  let db = structuredClone(game);
  const calls = [];
  const log = [];
  const io = {
    loadGames: async () => [db],
    loadGame: async () => (db ? structuredClone(db) : null),
    bookingPeople: async (ids) => Object.fromEntries(ids.map(id => [id, { id, firstName: id.toUpperCase(), phone: `9900${id}` }])),
    syncPlayers: async (gameId, players, flight) => { calls.push(['sync', flight ?? null, players.map(p => p.name)]); },
    cancelFlight: async (gameId, flight) => { calls.push(['cancelFlight', flight]); if (failCancel) throw new Error('no'); },
    createHold: async (slotId, n, holes) => { calls.push(['hold', slotId, n, holes]); if (failHold) throw new Error('full'); return { holdId: 'H' }; },
    confirmBooking: async (holdId, customer, players) => {
      calls.push(['confirm', holdId, customer.firstName, players.map(p => p.name)]);
      if (failConfirm) throw new Error('no');
      return { bookingId: 'NEW', bookingCode: 'CODE' };
    },
    changeRoster: async (gameId, change) => apply(change),
    changeFlights: async (gameId, change) => apply(change),
    dropFlight: async (gameId, change) => apply(change),
    appendLog: async (gameId, entry) => { log.push(entry); },
    sendNotice: async () => {},
    leaveWaitingList: async () => {},
    cancelBooking: async (gameId, flight) => { calls.push(['cancel', flight ?? null]); if (failCancel) throw new Error('no'); },
    markBookingCancelled: async (gameId, flight) => { calls.push(['marked', flight ?? null]); },
    saveBookingState: async () => {},
    markDeleted: async () => { db = { ...db, status: 'deleted' }; return db; },
  };
  function apply(change) {
    if (onChange) onChange(db);
    const next = change(structuredClone(db));
    if (!next) return null;
    db = { ...db, ...next };
    for (const [k, v] of Object.entries(next)) if (v === null) delete db[k];
    return structuredClone(db);
  }
  return { io, calls, log, db: () => db };
}

// ---- The club given each flight's players ----

test('syncBooking: each booking is given the players of its own flight', async () => {
  const w = world(skyGame());
  const out = await syncBooking(w.io, skyGame(), 'org');
  assert.equal(out, 'ok');
  assert.deepEqual(w.calls, [
    ['sync', null, ['ORG', 'A', 'B', 'C']],
    ['sync', 'f2', ['E', 'F']],
  ]);
  assert.equal(w.log.at(-1).event, 'players_sync_ok');
  assert.equal(w.log.at(-1).detail, 6);
});

test('syncBooking: a game with no flight booked apart sends all its players, with no flight named', async () => {
  const g = skyGame({ two: false });
  const w = world(g);
  await syncBooking(w.io, g, 'org');
  assert.deepEqual(w.calls, [['sync', null, ['ORG', 'A', 'B', 'C']]]);
});

test('syncBooking: an emptied flight comes off the game first, then gives its tee time back', async () => {
  const g = skyGame({ g2: [] });
  const order = [];
  const w = world(g);
  const drop = w.io.dropFlight;
  w.io.dropFlight = async (id, change) => { order.push('write'); return drop(id, change); };
  const cancel = w.io.cancelFlight;
  w.io.cancelFlight = async (id, key) => { order.push('cancel'); return cancel(id, key); };
  const out = await syncBooking(w.io, g, 'org');
  assert.equal(out, 'ok');
  assert.deepEqual(order, ['write', 'cancel', 'write'], 'off the game before the club is asked');
  assert.deepEqual(w.calls, [['cancelFlight', 'rB2'], ['sync', null, ['ORG', 'A', 'B', 'C']]]);
  assert.equal(w.db().flightBookings, undefined);
  assert.equal(w.db().releasedBookings, undefined, 'let go once cancelled');
  assert.equal(w.db().flightCount, 1);
  assert.equal(w.db().groups.length, 1);
  assert.ok(w.log.some(l => l.event === 'flight_cancel_ok' && l.detail === 'C2'));
});

test('syncBooking: a player seated in the flight meanwhile keeps it, and its tee time', async () => {
  const g = skyGame({ g2: [] });
  // Somebody joins between the page reading the game and the write.
  const w = world(g, { onChange: (db) => { if (!db.groups[1].length) db.groups[1].push(P('late')); } });
  await syncBooking(w.io, g, 'org');
  assert.ok(!w.calls.some(c => c[0] === 'cancelFlight'), 'the club is not asked to cancel');
  assert.equal(w.db().flightBookings.f2.bookingId, 'B2');
  assert.deepEqual(w.db().groups[1].map(p => p.id), ['late']);
  assert.equal(w.db().releasedBookings, undefined);
});

test('syncBooking: a tee time the club will not take back stays aside, and is asked about again', async () => {
  const g = skyGame({ g2: [] });
  const w = world(g, { failCancel: true });
  const out = await syncBooking(w.io, g, 'org');
  assert.equal(out, 'ok');
  assert.deepEqual(w.calls, [['cancelFlight', 'rB2'], ['sync', null, ['ORG', 'A', 'B', 'C']]]);
  assert.equal(w.db().flightBookings, undefined, 'nobody can be seated on it');
  assert.equal(w.db().releasedBookings.rB2.bookingId, 'B2');
  assert.ok(w.log.some(l => l.event === 'flight_cancel_failed'));
  const again = world(w.db());
  await syncBooking(again.io, w.db(), 'org');
  assert.deepEqual(again.calls[0], ['cancelFlight', 'rB2']);
  assert.equal(again.db().releasedBookings, undefined);
});

test('syncBooking: without a way to cancel (V1 before its change) an emptied flight is left as it is', async () => {
  const g = skyGame({ g2: [] });
  const w = world(g);
  delete w.io.cancelFlight;
  await syncBooking(w.io, g, 'org');
  assert.deepEqual(w.calls, [['sync', null, ['ORG', 'A', 'B', 'C']]]);
});

// ---- A flight on its own tee time ----

test('addBookedFlight: booked for the picked players, the organiser as booker; they move into the new flight', async () => {
  const g = skyGame({ two: false, waiting: ['w1', 'w2', 'w3'] });
  const w = world(g);
  const out = await addBookedFlight({ io: w.io, me: org, game: g, slot: { slotId: 's5', time: '09:40', teeLabel: 'T1' }, ids: ['w1', 'w2'], now: NOW });
  assert.equal(out.ok, true);
  assert.equal(out.index, 1);
  assert.equal(out.bookingCode, 'CODE');
  assert.equal(out.sync, 'ok');
  assert.deepEqual(w.calls, [['hold', 's5', 2, 18], ['confirm', 'H', 'Org', ['W1', 'W2']]]);
  const db = w.db();
  assert.deepEqual(db.groups[1].map(p => p.id), ['w1', 'w2']);
  assert.deepEqual(db.waitingList.map(p => p.id), ['w3']);
  assert.equal(db.flightCount, 2);
  assert.deepEqual(db.flightBookings.f2, { bookingId: 'NEW', bookingCode: 'CODE', bookingSlotId: 's5', time: '09:40', teeLabel: 'T1' });
  assert.ok(w.log.some(l => l.event === 'flight_booked'));
});

test('addBookedFlight: no more players than a flight holds', async () => {
  const g = skyGame({ two: false, waiting: ['w1', 'w2', 'w3', 'w4', 'w5'] });
  const w = world(g);
  const out = await addBookedFlight({ io: w.io, me: org, game: g, slot: { slotId: 's5' }, ids: ['w1', 'w2', 'w3', 'w4', 'w5'], now: NOW });
  assert.equal(out.ok, true);
  assert.equal(w.calls[0][2], 4);
  assert.deepEqual(w.db().waitingList.map(p => p.id), ['w5']);
});

test('addBookedFlight: a booking the club refuses adds no flight', async () => {
  for (const fail of [{ failHold: true }, { failConfirm: true }]) {
    const g = skyGame({ two: false, waiting: ['w1'] });
    const w = world(g, fail);
    const out = await addBookedFlight({ io: w.io, me: org, game: g, slot: { slotId: 's5' }, ids: ['w1'], now: NOW });
    assert.equal(out.ok, false);
    assert.equal(out.why, 'booking');
    assert.equal(out.step, fail.failHold ? 'hold' : 'confirm');
    assert.equal(w.db().flightBookings, undefined);
    assert.deepEqual(w.db().waitingList.map(p => p.id), ['w1']);
  }
});

test('addBookedFlight: a picked player who left meanwhile is not moved, and the club is told who was', async () => {
  const g = skyGame({ two: false, waiting: ['w1', 'w2'] });
  const w = world(g, { onChange: (db) => { db.waitingList = db.waitingList.filter(p => p.id !== 'w2'); } });
  const out = await addBookedFlight({ io: w.io, me: org, game: g, slot: { slotId: 's5' }, ids: ['w1', 'w2'], now: NOW });
  assert.equal(out.ok, true);
  assert.deepEqual(w.db().groups[1].map(p => p.id), ['w1']);
  assert.deepEqual(w.calls.filter(c => c[0] === 'sync'), [['sync', null, ['ORG', 'A', 'B', 'C']], ['sync', 'f2', ['W1']]]);
});

test('addBookedFlight: nobody left to move adds no flight and hands back the booking\'s code', async () => {
  const g = skyGame({ two: false, waiting: ['w1'] });
  const w = world(g, { onChange: (db) => { db.waitingList = []; } });
  const out = await addBookedFlight({ io: w.io, me: org, game: g, slot: { slotId: 's5' }, ids: ['w1'], now: NOW });
  assert.deepEqual(out, { ok: false, why: 'moved', bookingCode: 'CODE' });
  assert.equal(w.db().flightBookings, undefined);
  assert.ok(w.log.some(l => l.event === 'flight_unused'));
});

test('addBookedFlight: refused before anything is booked when the organiser may not', async () => {
  const g = skyGame({ two: false, waiting: ['w1'] });
  const w = world(g);
  const out = await addBookedFlight({ io: w.io, me: { id: 'a' }, game: g, slot: { slotId: 's5' }, ids: ['w1'], now: NOW });
  assert.equal(out.why, 'denied');
  assert.deepEqual(w.calls, []);
});

// ---- Deleting ----

test('deleteGame: the game\'s own booking and every flight\'s are cancelled', async () => {
  const g = skyGame();
  const w = world(g);
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  assert.equal(out.ok, true);
  assert.equal(out.cancel, 'ok');
  assert.deepEqual(w.calls, [['cancel', null], ['marked', null], ['cancel', 'f2'], ['marked', 'f2']]);
});

test('deleteGame: a flight\'s booking that would not cancel says failed; retryCancel asks again for what is still held', async () => {
  const g = skyGame();
  const w = world(g, { failCancel: true });
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  assert.equal(out.cancel, 'failed');
  const again = world({ ...g, bookingCancelled: true, status: 'deleted' });
  const retried = await retryCancel({ io: again.io, me: org, game: { ...g, bookingCancelled: true } });
  assert.equal(retried, 'ok');
  assert.deepEqual(again.calls, [['cancel', 'f2'], ['marked', 'f2']]);
});

test('deleteGame: a booking kept aside is cancelled too, with no flight record to mark', async () => {
  const g = { ...skyGame({ two: false }), releasedBookings: { rB2: { bookingId: 'B2' } } };
  const w = world(g);
  await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  assert.deepEqual(w.calls, [['cancel', null], ['marked', null], ['cancel', 'rB2']]);
});

test('editing: flights on tee times of their own are not dealt again by a new flight size', async () => {
  const { editVerdict } = await import('../packages/core/src/game-edit.js');
  assert.equal(editVerdict(skyGame(), org, { groupSize: 3 }, NOW).why, 'invalid');
  assert.equal(editVerdict(skyGame({ two: false }), org, { groupSize: 3 }, NOW).ok, true);
});
