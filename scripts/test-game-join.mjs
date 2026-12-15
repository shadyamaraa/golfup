// packages/core/src/game-join.js — joining a game and leaving it, apart from
// any screen. V1's game page (src/app.js: handleJoin, handleLeave,
// syncBookingPlayers, removeFromConflictingWaitlists) still carries this
// order of things inline; the V2 app runs it from here. So this file keeps
// V1's own lines as they stood on 2026-12-07 — the roster entry, the notice,
// who is told, the list the club's booking is sent, the log line — and checks
// the shared rules against them. Nothing here touches a database or the
// club's booking system: both are stand-ins that only write down what they
// were asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rosterPlayer, rosterNotice, waitlistConflicts, hasLiveBooking, bookingPlayersFor, bookingSyncFailed,
  joinGame, leaveGame, resyncBooking,
} from '../packages/core/src/game-join.js';
import { memberName } from '../packages/core/src/member-record.js';
import { bookingPlayer } from '../packages/core/src/booking-sync.js';
import { ensureArray, ensureGroups } from '../packages/core/src/game-time.js';

// ---- V1's own lines, as src/app.js had them on 2026-12-07 ----

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const displayUsername = (user) => (user ? esc(user.username || user.name || '-') : '-');
const displayFullName = (user) => (user ? esc(memberName(user) || '-') : '-');

/** handleJoin: the roster's entry for the joiner. */
const v1Player = (currentUser, now, paymentMethod = null) =>
  ({ id: currentUser.id, name: displayFullName(currentUser), joinedAt: now, ...(paymentMethod && { paymentMethod }) });

/** handleJoin / handleLeave: what the others are told. */
const v1Notice = (type, currentUser, game) =>
  ({ type, from: displayUsername(currentUser), gameId: game.id, gameDate: game.date, gameTime: game.time, gameLocation: game.location });

/** handleJoin / handleLeave: who is told. */
const v1Told = (game, currentUser) => [...new Set(
  ensureGroups(game.groups).flatMap(grp => ensureArray(grp))
    .concat(ensureArray(game.waitingList))
    .map(p => p?.id)
    .filter(id => id && id !== currentUser.id),
)];

/** bookingPlayersOf: the list sent to the club, from the page's map of members. */
const v1BookingPlayers = (game, allUsersMap, currentUser) =>
  ensureGroups(game.groups).flatMap(grp => ensureArray(grp)).filter(Boolean)
    .map(p => allUsersMap[p.id] || (p.id === currentUser?.id ? currentUser : p))
    .map(u => bookingPlayer(memberName(u) || '-', u?.phone));

/** removeFromConflictingWaitlists: the games whose waiting list the member comes off. */
function v1WaitlistsLeft(allGames, userId, joinedGame) {
  const out = [];
  const newTime = new Date(`${joinedGame.date}T${joinedGame.time.padStart(5, '0')}`).getTime();
  for (const g of allGames) {
    if (g.id === joinedGame.id) continue;
    const wl = ensureArray(g.waitingList);
    const idx = wl.findIndex(p => p && p.id === userId);
    if (idx === -1) continue;
    const gTime = new Date(`${g.date}T${g.time.padStart(5, '0')}`).getTime();
    if (Math.abs(newTime - gTime) / (1000 * 60 * 60) < 2) out.push(g.id);
  }
  return out;
}

// ---- The members and the games ----

const NOW = new Date('2026-12-07T10:00:00').getTime();
const me = { id: 'u_me', username: 'Temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', name: 'Temuulen', role: 'user', status: 'active', phone: '99112233' };
const PEOPLE = {
  u_me: me,
  u_org: { id: 'u_org', username: 'Enkhbat', firstName: 'Энхбат', lastName: 'Дорж', phone: '88001122' },
  u_b: { id: 'u_b', username: 'Bold', firstName: 'Болд', lastName: "О'Нил", phone: '95556677' },
  u_c: { id: 'u_c', username: 'Saraa', fullName: 'Сараа' },                       // no phone on record
  u_w: { id: 'u_w', username: 'Waiter', firstName: 'Хүлээгч', phone: '90001111' },
};
const entry = (id, joinedAt = 1) => ({ id, name: esc(memberName(PEOPLE[id]) || '-'), joinedAt });

const SKY = 'Sky Resort Golf Club';
const game = (more = {}) => ({
  id: 'g1', createdBy: 'u_org', creatorName: 'Enkhbat', date: '2026-12-08', time: '10:10', location: SKY,
  groupSize: 4, holes: 'full18', format: 'stroke', status: 'open',
  groups: [[{ id: 'u_org', name: 'Enkhbat', joinedAt: 1 }, entry('u_b')]], waitingList: [],
  ...more,
});
const booked = (more = {}) => game({ bookingId: 'bk-501', bookingCode: 'K7Q2M', bookingSlotId: 's-1010-1', booking: { status: 'confirmed', source: 'app' }, ...more });

const clone = (v) => JSON.parse(JSON.stringify(v));

/**
 * A database and a booking system that only keep what they are given.
 * `before`: something that happens to the game between the member's press and
 * the write, as another phone would do it.
 */
function world(games, { people = PEOPLE, before = null, fail = {} } = {}) {
  const db = Object.fromEntries(games.map(g => [g.id, clone(g)]));
  const calls = { changes: 0, sent: [], notices: [], logs: [], left: [], peopleAsked: [], gamesLoaded: 0 };
  const io = {
    loadGames: async () => {
      calls.gamesLoaded += 1;
      if (fail.loadGames) throw new Error('offline');
      return Object.values(db).map(clone).filter(g => g.status !== 'deleted');
    },
    loadGame: async (id) => {
      if (fail.loadGame) throw new Error('offline');
      return db[id] && db[id].status !== 'deleted' ? clone(db[id]) : null;
    },
    changeRoster: async (id, change) => {
      if (fail.changeRoster) throw new Error('disconnected');
      if (before) {
        // The database first hands the transaction the copy it had, then — the game having changed — the new one.
        if (db[id]) change(clone(db[id]));
        before(db);
      }
      if (!db[id]) return null;
      calls.changes += 1;
      const next = change(clone(db[id]));
      if (!next) return null;
      db[id] = { ...db[id], groups: next.groups, waitingList: next.waitingList };
      return clone(db[id]);
    },
    bookingPeople: async (ids) => {
      calls.peopleAsked.push(ids);
      if (fail.people) throw new Error('permission_denied at /userPrivate');
      return Object.fromEntries(ids.filter(id => people[id]).map(id => [id, people[id]]));
    },
    syncPlayers: async (id, players) => {
      calls.sent.push({ id, players });
      const n = calls.sent.length;
      if (typeof fail.sync === 'function' ? fail.sync(n) : fail.sync) throw Object.assign(new Error('Booking is locked'), { status: 409 });
      if (fail.afterSend) fail.afterSend(db, n);
      return { ok: true };
    },
    appendLog: async (id, line) => {
      calls.logs.push({ id, line });
      if (fail.log) throw new Error('offline');
    },
    sendNotice: (memberId, notice) => {
      calls.notices.push({ memberId, notice });
      if (fail.notice === 'throws') throw new Error('bad path');
      return fail.notice ? Promise.reject(new Error('offline')) : Promise.resolve();
    },
    leaveWaitingList: async (id, memberId) => {
      calls.left.push({ id, memberId });
      if (fail.left) throw new Error('offline');
    },
  };
  return { io, db, calls };
}

const join = (w, g, more = {}) => joinGame({ io: w.io, me, game: g, now: NOW, ...more });
const leave = (w, g, more = {}) => leaveGame({ io: w.io, me, game: g, now: NOW, ...more });
const lines = (w) => w.calls.logs.map(({ line }) => { const { at, ...rest } = line; assert.equal(typeof at, 'number'); return rest; });

// ---- What is written ----

test('the roster entry is V1\'s: the full name made safe for a page, when, and how they pay', () => {
  for (const member of [me, PEOPLE.u_b, PEOPLE.u_c, { id: 'u_x', username: 'only <b>username</b>' }, { id: 'u_y' }]) {
    assert.deepEqual(rosterPlayer(member, NOW), v1Player(member, NOW));
    assert.deepEqual(rosterPlayer(member, NOW, 'clubhouse'), v1Player(member, NOW, 'clubhouse'));
    assert.deepEqual(rosterPlayer(member, NOW, null), v1Player(member, NOW, null));
  }
  assert.deepEqual(rosterPlayer(PEOPLE.u_b, NOW, 'qpay'), { id: 'u_b', name: 'Болд О&#39;Нил', joinedAt: NOW, paymentMethod: 'qpay' });
  assert.deepEqual(Object.keys(rosterPlayer(me, NOW)), ['id', 'name', 'joinedAt']);
});

test('the notice is V1\'s, from the member\'s username', () => {
  const g = game();
  assert.deepEqual(rosterNotice('player_joined', g, displayUsername(me)), v1Notice('player_joined', me, g));
  assert.deepEqual(rosterNotice('player_left', g, displayUsername(me)), v1Notice('player_left', me, g));
  // A field the game does not have is left out: the database refuses one that is not there.
  const bare = rosterNotice('player_left', { id: 'g9', date: '2026-12-08' }, 'x');
  assert.deepEqual(bare, { type: 'player_left', from: 'x', gameId: 'g9', gameDate: '2026-12-08' });
});

// ---- Joining ----

test('joining a game with no booking: the seat V1 gives, the people V1 tells, nothing sent to the club', async () => {
  const g = game();
  const w = world([g]);
  const out = await join(w, g);
  assert.equal(out.ok, true);
  assert.equal(out.seated, true);
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.groups, [[...g.groups[0], v1Player(me, NOW)]]);
  assert.deepEqual(w.db.g1.groups, out.game.groups);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), v1Told(out.game, me));
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_org', 'u_b']);
  for (const n of w.calls.notices) assert.deepEqual(n.notice, v1Notice('player_joined', me, g));
  assert.deepEqual(w.calls.sent, []);
  assert.deepEqual(w.calls.logs, []);
  assert.deepEqual(w.calls.peopleAsked, []);
});

test('joining a booked tee time: the club is sent V1\'s list, and the log gets V1\'s line', async () => {
  const g = booked();
  const w = world([g]);
  const out = await join(w, g, { paymentMethod: 'clubhouse' });
  assert.equal(out.ok && out.sync, 'ok');
  assert.deepEqual(out.game.groups[0][2], { id: 'u_me', name: 'Тэмүүлэн Бат', joinedAt: NOW, paymentMethod: 'clubhouse' });
  assert.equal(w.calls.sent.length, 1);
  assert.equal(w.calls.sent[0].id, 'g1');
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, me));
  assert.deepEqual(w.calls.sent[0].players, [
    { name: 'Энхбат Дорж', phone: '88001122' },
    { name: "Болд О'Нил", phone: '95556677' },
    { name: 'Тэмүүлэн Бат', phone: '99112233' },
  ]);
  assert.deepEqual(w.calls.peopleAsked, [['u_org', 'u_b', 'u_me']]);
  // V1: logEntry('players_sync_ok', { by: currentUser.id, detail: allPlayers.length })
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_me', detail: 3 }]);
  assert.equal(w.calls.logs[0].id, 'g1');
});

test('a full game: the end of the waiting list, the others told, the club sent nothing', async () => {
  const g = booked({ groupSize: 2, waitingList: [entry('u_w')] });
  const w = world([g, game({ id: 'g2', time: '11:00', waitingList: [entry('u_me')] })]);
  const out = await join(w, g, { paymentMethod: 'clubhouse' });
  assert.equal(out.ok, true);
  assert.equal(out.seated, false);
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.waitingList.map(p => p.id), ['u_w', 'u_me']);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_org', 'u_b', 'u_w']);
  assert.deepEqual(w.calls.sent, []);
  // V1 takes a member off other waiting lists only once they have a seat.
  assert.deepEqual(w.calls.left, []);
});

test('another game within two hours refuses this one before anything is written', async () => {
  const g = game();
  const other = game({ id: 'g2', time: '11:40', groups: [[entry('u_me')]] });
  const w = world([g, other]);
  const out = await join(w, g);
  assert.equal(out.ok, false);
  assert.equal(out.why, 'conflict');
  assert.equal(out.game.id, 'g2');
  assert.equal(out.game.time, '11:40');
  assert.equal(w.calls.changes, 0);
  assert.deepEqual(w.calls.notices, []);
  // Two hours apart is far enough; a place on a waiting list there is no game of theirs.
  const far = world([g, game({ id: 'g2', time: '12:10', groups: [[entry('u_me')]] })]);
  assert.equal((await join(far, g)).ok, true);
  const waiting = world([g, game({ id: 'g2', time: '10:40', groups: [[entry('u_b')]], waitingList: [entry('u_me')] })]);
  assert.equal((await join(waiting, g)).ok, true);
});

test('with a seat, the member comes off the waiting lists V1 takes them off', async () => {
  const g = game();
  const others = [
    game({ id: 'near', time: '11:00', groups: [[entry('u_b')]], waitingList: [entry('u_w'), entry('u_me')] }),
    game({ id: 'edge', time: '12:09', groups: [[entry('u_b')]], waitingList: [entry('u_me')] }),
    game({ id: 'far', time: '12:10', groups: [[entry('u_b')]], waitingList: [entry('u_me')] }),
    game({ id: 'otherday', date: '2026-12-09', groups: [[entry('u_b')]], waitingList: [entry('u_me')] }),
    game({ id: 'notme', time: '10:30', groups: [[entry('u_b')]], waitingList: [entry('u_w')] }),
  ];
  const w = world([g, ...others]);
  const out = await join(w, g);
  assert.equal(out.ok && out.seated, true);
  assert.deepEqual(w.calls.left.map(l => l.id).sort(), v1WaitlistsLeft([g, ...others], 'u_me', g).sort());
  assert.deepEqual(w.calls.left.map(l => l.id).sort(), ['edge', 'near']);
  assert.ok(w.calls.left.every(l => l.memberId === 'u_me'));
  assert.deepEqual(waitlistConflicts([g, ...others, null, { ...others[0], id: 'deleted', status: 'deleted' }], 'u_me', g).map(x => x.id).sort(), ['edge', 'near']);
});

test('what the phone already shows is refused without asking the database', async () => {
  const cases = [
    [game({ groups: [[entry('u_me')]] }), 'in'],
    [game({ waitingList: [entry('u_me')] }), 'in'],
    [game({ status: 'deleted' }), 'gone'],
    [game({ date: '2026-12-07', time: '08:59' }), 'locked'],
  ];
  for (const [g, why] of cases) {
    const w = world([g]);
    assert.deepEqual(await join(w, g), { ok: false, why });
    assert.equal(w.calls.gamesLoaded, 0);
    assert.equal(w.calls.changes, 0);
  }
  // 09:00 is the last minute of the hour: still open.
  const w = world([game({ date: '2026-12-07', time: '09:00' })]);
  assert.equal((await join(w, w.db.g1)).ok, true);
});

test('the seat is decided on the database\'s copy, not on the page\'s', async () => {
  // The page shows a free seat; by the time of writing someone else has taken it.
  const g = game({ groupSize: 3 });
  const w = world([g], { before: (db) => { db.g1.groups = [[...db.g1.groups[0], entry('u_c')]]; } });
  const out = await join(w, g);
  assert.equal(out.ok, true);
  assert.equal(out.seated, false, 'the last seat went to the other member');
  assert.deepEqual(out.game.groups[0].map(p => p.id), ['u_org', 'u_b', 'u_c']);
  assert.deepEqual(out.game.waitingList.map(p => p.id), ['u_me']);
  // …and nobody is lost: V1 would have written back the roster its page had.
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_org', 'u_b', 'u_c']);
});

test('what the database\'s copy refuses is the answer, whatever the page showed', async () => {
  const g = game();
  const already = world([g], { before: (db) => { db.g1.groups[0].push(entry('u_me')); } });
  assert.deepEqual(await join(already, g), { ok: false, why: 'in' });
  assert.equal(already.db.g1.groups[0].filter(p => p.id === 'u_me').length, 1, 'not seated a second time');
  const deleted = world([g], { before: (db) => { db.g1.status = 'deleted'; } });
  assert.deepEqual(await join(deleted, g), { ok: false, why: 'gone' });
  const removed = world([g], { before: (db) => { delete db.g1; } });
  assert.deepEqual(await join(removed, g), { ok: false, why: 'gone' });
  const moved = world([g], { before: (db) => { db.g1.date = '2026-12-07'; db.g1.time = '08:00'; } });
  assert.deepEqual(await join(moved, g), { ok: false, why: 'locked' });
  for (const w of [already, deleted, removed, moved]) {
    assert.deepEqual(w.calls.notices, []);
    assert.deepEqual(w.calls.sent, []);
  }
  // A game the database has never heard of.
  const never = world([]);
  assert.deepEqual(await join(never, g), { ok: false, why: 'gone' });
});

test('a database that cannot be reached is an error, not an answer', async () => {
  const g = game();
  await assert.rejects(join(world([g], { fail: { loadGames: true } }), g), /offline/);
  const w = world([g], { fail: { changeRoster: true } });
  await assert.rejects(join(w, g), /disconnected/);
  assert.deepEqual(w.calls.notices, []);
});

// ---- The club's booking ----

test('a list the club refuses: the member is in the game all the same, and the log says so as V1 does', async () => {
  const g = booked();
  const w = world([g], { fail: { sync: true } });
  const out = await join(w, g);
  assert.equal(out.ok, true);
  assert.equal(out.seated, true);
  assert.equal(out.sync, 'failed');
  assert.equal(w.db.g1.groups[0].length, 3);
  // V1: logEntry('players_sync_failed', { by, error: String(err?.message || err), httpStatus: err?.status ?? null })
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_me', error: 'Booking is locked', httpStatus: 409 }]);
  assert.equal(w.calls.notices.length, 2, 'the others are told of the join whatever the club said');
});

test('when the members\' records cannot be read, nothing is sent to the club', async () => {
  const g = booked();
  const w = world([g], { fail: { people: true } });
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'failed');
  assert.deepEqual(w.calls.sent, [], 'a list with no phone numbers would make every seat a guest\'s');
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_me', error: 'permission_denied at /userPrivate', httpStatus: null }]);
});

test('a player with no record goes by the name the game carries; one with no phone, by name alone', async () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_c'), { id: 'u_gone', name: 'Хуучин &amp; гишүүн', joinedAt: 1 }]] });
  const w = world([g]);
  const out = await join(w, g);
  assert.deepEqual(w.calls.sent[0].players, [
    { name: 'Энхбат Дорж', phone: '88001122' },
    { name: 'Сараа' },
    { name: 'Хуучин &amp; гишүүн' },            // V1 sends the stored name as it is, too
    { name: 'Тэмүүлэн Бат', phone: '99112233' },
  ]);
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, me));
});

test('a member the roster names twice is one seat to the club', () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_b')], [entry('u_b'), { name: 'no id' }, { name: 'no id' }]] });
  assert.deepEqual(bookingPlayersFor(g, PEOPLE), [
    { name: 'Энхбат Дорж', phone: '88001122' },
    { name: "Болд О'Нил", phone: '95556677' },
    { name: 'no id' },
    { name: 'no id' },
  ]);
  assert.deepEqual(bookingPlayersFor(game({ groups: undefined })), []);
  assert.deepEqual(bookingPlayersFor(g), [{ name: 'Энхбат Дорж' }, { name: 'Болд О&#39;Нил' }, { name: 'no id' }, { name: 'no id' }]);
});

test('if someone else joined while the list was on its way, it is sent again', async () => {
  const g = booked();
  // After this member's list goes out, another member's join lands.
  const w = world([g], { fail: { afterSend: (db, n) => { if (n === 1) db.g1.groups[0].push(entry('u_c')); } } });
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'ok');
  assert.equal(w.calls.sent.length, 2);
  assert.deepEqual(w.calls.sent[0].players.map(p => p.name), ['Энхбат Дорж', "Болд О'Нил", 'Тэмүүлэн Бат']);
  assert.deepEqual(w.calls.sent[1].players.map(p => p.name), ['Энхбат Дорж', "Болд О'Нил", 'Тэмүүлэн Бат', 'Сараа']);
  assert.deepEqual(w.calls.peopleAsked, [['u_org', 'u_b', 'u_me'], ['u_org', 'u_b', 'u_me', 'u_c']]);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_me', detail: 4 }], 'one line, for the list the club ended with');
});

test('a roster that never stops changing is sent three times and no more', async () => {
  const g = booked({ groupSize: 8 });
  let n = 0;
  const w = world([g], { fail: { afterSend: (db) => { db.g1.groups[0].push({ id: `u_x${n++}`, name: `X${n}`, joinedAt: 1 }); } } });
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'ok');
  assert.equal(w.calls.sent.length, 3);
  assert.deepEqual(w.calls.sent.map(s => s.players.length), [3, 4, 5]);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_me', detail: 5 }]);
});

test('a second sending the club refuses is a failure, though the first arrived', async () => {
  const g = booked();
  const w = world([g], { fail: { sync: (n) => n === 2, afterSend: (db, n) => { if (n === 1) db.g1.groups[0].push(entry('u_c')); } } });
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'failed');
  assert.equal(w.calls.sent.length, 2);
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_me', error: 'Booking is locked', httpStatus: 409 }]);
});

test('when the game cannot be read again, what was sent stands', async () => {
  const g = booked();
  const w = world([g], { fail: { loadGame: true } });
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'ok');
  assert.equal(w.calls.sent.length, 1);
});

test('a booking the club cancelled is sent nothing; a game with none, neither', async () => {
  assert.equal(hasLiveBooking(booked()), true);
  assert.equal(hasLiveBooking(booked({ bookingCancelled: true })), false);
  assert.equal(hasLiveBooking(game()), false);
  assert.equal(hasLiveBooking(null), false);
  const g = booked({ bookingCancelled: true });
  const w = world([g]);
  const out = await join(w, g);
  assert.equal(out.ok && out.sync, 'none');
  assert.deepEqual(w.calls.sent, []);
  assert.deepEqual(w.calls.logs, []);
  // Cancelled while the list was on its way: not sent a second time.
  const g2 = booked();
  const w2 = world([g2], { fail: { afterSend: (db) => { db.g1.bookingCancelled = true; db.g1.groups[0].push(entry('u_c')); } } });
  await join(w2, g2);
  assert.equal(w2.calls.sent.length, 1);
});

test('a notice, a log line or a waiting list that cannot be written undoes nothing', async () => {
  for (const notice of [true, 'throws']) {
    const g = booked();
    const w = world([g, game({ id: 'g2', time: '11:00', groups: [[entry('u_b')]], waitingList: [entry('u_me')] })], { fail: { notice, log: true, left: true } });
    const out = await join(w, g);
    assert.equal(out.ok, true);
    assert.equal(out.sync, 'ok');
    assert.equal(w.calls.notices.length, 2);
    assert.equal(w.calls.left.length, 1);
  }
});

// ---- Leaving ----

test('leaving a flight: the seat goes to whoever waited longest, and those still in are told as V1 tells them', async () => {
  const g = game({ groupSize: 3, groups: [[entry('u_org'), entry('u_b'), entry('u_me')]], waitingList: [entry('u_w'), entry('u_c')] });
  const w = world([g]);
  const out = await leave(w, g);
  assert.equal(out.ok, true);
  assert.equal(out.was, 'group');
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.groups[0].map(p => p.id), ['u_org', 'u_b', 'u_w']);
  assert.deepEqual(out.game.waitingList.map(p => p.id), ['u_c']);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), v1Told(out.game, me));
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_org', 'u_b', 'u_w', 'u_c']);
  for (const n of w.calls.notices) assert.deepEqual(n.notice, v1Notice('player_left', me, g));
});

test('leaving a booked tee time: the club gets the list without them, and with whoever took the seat', async () => {
  const g = booked({ groupSize: 3, groups: [[entry('u_org'), entry('u_b'), entry('u_me')]], waitingList: [entry('u_w')] });
  const w = world([g]);
  const out = await leave(w, g);
  assert.equal(out.ok && out.sync, 'ok');
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, me));
  assert.deepEqual(w.calls.sent[0].players.map(p => p.name), ['Энхбат Дорж', "Болд О'Нил", 'Хүлээгч']);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_me', detail: 3 }]);
});

test('leaving a waiting list changes no flight, so the club is sent nothing', async () => {
  const g = booked({ groupSize: 2, waitingList: [entry('u_w'), entry('u_me')] });
  const w = world([g]);
  const out = await leave(w, g);
  assert.equal(out.ok, true);
  assert.equal(out.was, 'waiting');
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.waitingList.map(p => p.id), ['u_w']);
  assert.deepEqual(w.calls.sent, []);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_org', 'u_b', 'u_w']);
});

test('the last player out of a booked game: the club is sent an empty list, as V1 sends it', async () => {
  const g = booked({ groups: [[entry('u_me')]] });
  const w = world([g]);
  const out = await leave(w, g);
  assert.equal(out.ok && out.sync, 'ok');
  assert.deepEqual(out.game.groups, [[]]);
  assert.deepEqual(w.calls.sent, [{ id: 'g1', players: [] }]);
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, me));
  assert.deepEqual(w.calls.notices, []);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_me', detail: 0 }]);
});

test('leaving: refused on the page\'s copy without a request, and on the database\'s whatever the page showed', async () => {
  const inIt = game({ groups: [[entry('u_org'), entry('u_me')]] });
  for (const [g, why] of [[game(), 'out'], [game({ status: 'deleted', groups: [[entry('u_me')]] }), 'gone'], [game({ date: '2026-12-07', time: '08:00', groups: [[entry('u_me')]] }), 'locked']]) {
    const w = world([g]);
    assert.deepEqual(await leave(w, g), { ok: false, why });
    assert.equal(w.calls.changes, 0);
  }
  const removedAlready = world([inIt], { before: (db) => { db.g1.groups = [[entry('u_org')]]; } });
  assert.deepEqual(await leave(removedAlready, inIt), { ok: false, why: 'out' });
  assert.deepEqual(removedAlready.calls.notices, []);
  const deleted = world([inIt], { before: (db) => { db.g1.status = 'deleted'; } });
  assert.deepEqual(await leave(deleted, inIt), { ok: false, why: 'gone' });
  // Someone joined in the meantime: they are still there afterwards.
  const joined = world([inIt], { before: (db) => { db.g1.groups[0].push(entry('u_c')); } });
  const out = await leave(joined, inIt);
  assert.deepEqual(out.game.groups[0].map(p => p.id), ['u_org', 'u_c']);
  await assert.rejects(leave(world([inIt], { fail: { changeRoster: true } }), inIt), /disconnected/);
});

test('a club that refuses the list after a leave: out of the game all the same', async () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_me')]] });
  const w = world([g], { fail: { sync: true } });
  const out = await leave(w, g);
  assert.equal(out.ok && out.sync, 'failed');
  assert.deepEqual(w.db.g1.groups[0].map(p => p.id), ['u_org']);
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_me', error: 'Booking is locked', httpStatus: 409 }]);
});

// ---- Sending the list again ----

test('sending the list again uses the game as the database has it now', async () => {
  const pageCopy = booked();
  const w = world([booked({ groups: [[entry('u_org'), entry('u_b'), entry('u_c')]] })]);
  assert.equal(await resyncBooking({ io: w.io, game: pageCopy, by: 'u_org' }), 'ok');
  assert.deepEqual(w.calls.sent[0].players.map(p => p.name), ['Энхбат Дорж', "Болд О'Нил", 'Сараа']);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_org', detail: 3 }]);

  const refused = world([booked()], { fail: { sync: true } });
  assert.equal(await resyncBooking({ io: refused.io, game: pageCopy, by: 'u_org' }), 'failed');
  assert.deepEqual(lines(refused), [{ event: 'players_sync_failed', by: 'u_org', error: 'Booking is locked', httpStatus: 409 }]);

  const unread = world([booked()], { fail: { loadGame: true } });
  assert.equal(await resyncBooking({ io: unread.io, game: pageCopy }), 'failed');
  assert.deepEqual(unread.calls.sent, []);
  assert.deepEqual(unread.calls.logs, [], 'nothing was sent, so nothing is written down');

  assert.equal(await resyncBooking({ io: world([]).io, game: pageCopy }), 'none');
  assert.equal(await resyncBooking({ io: world([game()]).io, game: pageCopy }), 'none');
  assert.equal(await resyncBooking({ io: world([booked({ bookingCancelled: true })]).io, game: pageCopy }), 'none');
});

test('the log tells whether the club has the players: the last sending is what counts', () => {
  const log = (...events) => Object.fromEntries(events.map((e, i) => [`-Nx${String(i).padStart(3, '0')}`, typeof e === 'string' ? { at: 1000 + i, event: e, by: 'u_b' } : e]));
  assert.equal(bookingSyncFailed(booked()), null);
  assert.equal(bookingSyncFailed(booked({ bookingLog: log('hold_ok', 'confirm_ok') })), null);
  assert.equal(bookingSyncFailed(booked({ bookingLog: log('confirm_ok', 'players_sync_ok') })), null);
  assert.deepEqual(bookingSyncFailed(booked({ bookingLog: log('confirm_ok', 'players_sync_ok', 'players_sync_failed') })), { at: 1002, by: ['u_b'] });
  assert.equal(bookingSyncFailed(booked({ bookingLog: log('players_sync_failed', 'players_sync_ok') })), null);
  assert.deepEqual(bookingSyncFailed(booked({ bookingLog: log('players_sync_failed', 'verify_ok', 'cancel_failed') })), { at: 1000, by: ['u_b'] }, 'other lines do not count');
  // By the keys the database made, not by the order they happen to arrive in or the phones\' own clocks.
  const shuffled = { '-Nx002': { at: 5, event: 'players_sync_ok' }, '-Nx001': { at: 99999, event: 'players_sync_failed', by: 'u_b' } };
  assert.equal(bookingSyncFailed(booked({ bookingLog: shuffled })), null);
  // No booking the club still holds: nothing to be behind on.
  assert.equal(bookingSyncFailed(game({ bookingLog: log('players_sync_failed') })), null);
  assert.equal(bookingSyncFailed(booked({ bookingCancelled: true, bookingLog: log('players_sync_failed') })), null);
  // A log that is not a log, lines that are not lines.
  assert.equal(bookingSyncFailed(booked({ bookingLog: 'x' })), null);
  assert.deepEqual(bookingSyncFailed(booked({ bookingLog: { a: null, b: 7, c: { event: 'players_sync_failed' } } })), { at: null, by: [] });
  assert.equal(bookingSyncFailed(null), null);
});

test('everyone whose change the club has not been told of is named, back to the last list that arrived', () => {
  const failed = (by, at) => ({ at, event: 'players_sync_failed', by });
  const log = (...lines) => Object.fromEntries(lines.map((e, i) => [`-Nx${String(i).padStart(3, '0')}`, e]));
  // u_c left and the club was not told; the organiser sent the list again and that failed too: u_c is still owed the truth.
  assert.deepEqual(
    bookingSyncFailed(booked({ bookingLog: log({ at: 1, event: 'players_sync_ok' }, failed('u_c', 2), failed('u_a', 3)) })),
    { at: 3, by: ['u_a', 'u_c'] },
  );
  // Each member once, the latest first; a failure from before the last list that arrived is settled.
  assert.deepEqual(
    bookingSyncFailed(booked({ bookingLog: log(failed('u_d', 1), { at: 2, event: 'players_sync_ok' }, failed('u_a', 3), failed('u_c', 4), { at: 5, event: 'verify_ok' }, failed('u_a', 6)) })),
    { at: 6, by: ['u_a', 'u_c'] },
  );
  // A line that does not say whose it was names nobody.
  assert.deepEqual(bookingSyncFailed(booked({ bookingLog: log(failed(null, 1), failed(7, 2), failed('', 3)) })), { at: 3, by: [] });
});
