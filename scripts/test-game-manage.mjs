// packages/core/src/game-manage.js — the organiser's hand on a game's players,
// apart from any screen. V1's game page (src/app.js: renderGroupCard,
// handleAddToGroup, handleRemovePlayer, handleInvite) still carries its own
// lines for all of it; the V2 app runs it from here. So this file keeps V1's
// own lines as they stood on 2026-12-07 — who may and until when, the lists
// to choose from, the roster entry, the roster afterwards, the invitation,
// the list the club's booking is sent — and checks the shared rules against
// them. Nothing here touches a database or the club's booking system: both
// are stand-ins that only write down what they were asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  managesGame, rosterOpenToOrganiser, canManageRoster, canInvite,
  addableMembers, invitedIdsOf, invitableToGame,
  addVerdict, removeVerdict, inviteVerdict,
  addPlayer, removePlayer, inviteMembers,
} from '../packages/core/src/game-manage.js';
import { leaveGame } from '../packages/core/src/game-join.js';
import { unseatPlayer } from '../packages/core/src/game-roster.js';
import { memberName } from '../packages/core/src/member-record.js';
import { bookingPlayer } from '../packages/core/src/booking-sync.js';
import { ensureArray, ensureGroups, isGameLive, isPlayerInGame } from '../packages/core/src/game-time.js';

// ---- V1's own lines, as src/app.js had them on 2026-12-07 ----

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const displayUsername = (user) => (user ? esc(user.username || user.name || '-') : '-');
const displayFullName = (user) => (user ? esc(memberName(user) || '-') : '-');

/** renderGameView: `isPast` (teed off) and `isReadOnly` (an hour after that). */
const v1Start = (game) => new Date(`${game.date}T${(game.time || '00:00').padStart(5, '0')}`).getTime();
const v1IsPast = (game, now) => !isNaN(v1Start(game)) && v1Start(game) < now;
const v1IsReadOnly = (game, now) => !isNaN(v1Start(game)) && (v1Start(game) + (1 * 60 * 60 * 1000)) < now;

/** renderGroupCard: `managerCanRemove`, and `canDirectAdd` less the flight's own room. */
const v1CanManage = (game, currentUser) => game.createdBy === currentUser?.id || currentUser?.role === 'admin';
const v1ManagerCanRemove = (game, currentUser, now) => v1CanManage(game, currentUser) && (!v1IsPast(game, now) || isGameLive(game, now));
const v1CanDirectAdd = (players, game, currentUser, now) =>
  !(players.length >= game.groupSize) && v1CanManage(game, currentUser) && (!v1IsPast(game, now) || isGameLive(game, now));

/** renderGameView: the invite button. */
const v1CanInvite = (game, currentUser, now) => !v1IsReadOnly(game, now) && game.createdBy === currentUser?.id;

/** handleAddToGroup: who can be chosen. */
const v1Addable = (users, game) => users.filter(u => u.status !== 'hold' && u.id !== 'admin_uid' && !isPlayerInGame(game, u.id));

/** handleInvite: who can be chosen. */
function v1Invitable(allUsers, game, currentUser) {
  const invitedIds = Array.isArray(game.invitedIds) ? [...game.invitedIds] : [];
  const allJoinedIds = new Set(ensureGroups(game.groups).flatMap(g => ensureArray(g)).map(p => p?.id).filter(Boolean));
  const waitingIds = new Set(ensureArray(game.waitingList).map(p => p?.id).filter(Boolean));
  return allUsers.filter(u =>
    u.status !== 'hold' &&
    u.id !== 'admin_uid' &&
    u.role !== 'admin' &&
    !invitedIds.includes(u.id) &&
    !allJoinedIds.has(u.id) &&
    !waitingIds.has(u.id) &&
    u.id !== currentUser.id
  );
}

/** handleAddToGroup: the roster's entry, pushed into the flight that was pressed. */
function v1Add(game, groupIndex, selectedUser, now) {
  const next = clone(game);
  const player = { id: selectedUser.id, name: displayFullName(selectedUser), joinedAt: now };
  next.groups[groupIndex].push(player);
  return next;
}

/** handleRemovePlayer: the roster without them (V1 takes the move from game-roster.js). */
function v1Remove(game, playerId) {
  const next = clone(game);
  const left = unseatPlayer(next, playerId);
  next.groups = left.groups;
  next.waitingList = left.waitingList;
  return next;
}

/** handleInvite: one member chosen — the list, and what they are told. */
function v1Invite(game, selected) {
  const next = clone(game);
  if (!Array.isArray(next.invitedIds)) next.invitedIds = [];
  if (!next.invitedIds.includes(selected.id)) next.invitedIds.push(selected.id);
  return next;
}
const v1InviteNotice = (currentUser, game) =>
  ({ type: 'invite', from: displayUsername(currentUser), gameId: game.id, gameDate: game.date, gameTime: game.time, gameLocation: game.location });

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
const HOUR = 60 * 60 * 1000;
const org = { id: 'u_org', username: 'Enkhbat', firstName: 'Энхбат', lastName: 'Дорж', role: 'user', status: 'active', phone: '88001122' };
const admin = { id: 'u_adm', username: 'Admin', firstName: 'Админ', role: 'admin', status: 'active', phone: '70001000' };
const PEOPLE = {
  u_org: org,
  u_adm: admin,
  u_b: { id: 'u_b', username: 'Bold', firstName: 'Болд', lastName: "О'Нил", phone: '95556677' },
  u_c: { id: 'u_c', username: 'Saraa', fullName: 'Сараа' },                       // no phone on record
  u_d: { id: 'u_d', username: 'Dulmaa', firstName: 'Дулмаа', lastName: 'Ган', phone: '99112233' },
  u_e: { id: 'u_e', username: 'Erdene', firstName: 'Эрдэнэ', phone: '91110000' },
  u_w: { id: 'u_w', username: 'Waiter', firstName: 'Хүлээгч', phone: '90001111' },
  u_hold: { id: 'u_hold', username: 'Held', firstName: 'Түр', status: 'hold' },
  admin_uid: { id: 'admin_uid', username: 'admin', role: 'admin' },
};
const MEMBERS = Object.values(PEOPLE);
const entry = (id, joinedAt = 1) => ({ id, name: esc(memberName(PEOPLE[id]) || '-'), joinedAt });

const SKY = 'Sky Resort Golf Club';
const game = (more = {}) => ({
  id: 'g1', createdBy: 'u_org', creatorName: 'Enkhbat', date: '2026-12-08', time: '10:10', location: SKY,
  groupSize: 4, holes: 'full18', format: 'stroke', status: 'open',
  groups: [[entry('u_org'), entry('u_b')]], waitingList: [],
  ...more,
});
const booked = (more = {}) => game({ bookingId: 'bk-501', bookingCode: 'K7Q2M', bookingSlotId: 's-1010-1', booking: { status: 'confirmed', source: 'app' }, ...more });

/** A game by how long ago it teed off. */
const teedOff = (hoursAgo, more = {}) => {
  const d = new Date(NOW - hoursAgo * HOUR);
  const two = (n) => String(n).padStart(2, '0');
  return game({ date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, time: `${two(d.getHours())}:${two(d.getMinutes())}`, ...more });
};

const clone = (v) => JSON.parse(JSON.stringify(v));

/**
 * A database and a booking system that only keep what they are given.
 * `before`: something that happens to the game between the organiser's press
 * and the write, as another phone would do it.
 */
function world(games, { people = PEOPLE, before = null, fail = {} } = {}) {
  const db = Object.fromEntries(games.map(g => [g.id, clone(g)]));
  const calls = { changes: 0, sent: [], notices: [], logs: [], left: [], peopleAsked: [], gamesLoaded: 0 };
  /** What a transaction does: the copy the phone had first, then — the game having changed — the database's own. */
  const transact = (id, change, write) => {
    if (before) {
      if (db[id]) change(clone(db[id]));
      before(db);
    }
    if (!db[id]) return null;
    calls.changes += 1;
    const next = change(clone(db[id]));
    if (!next) return null;
    db[id] = { ...db[id], ...write(next) };
    return clone(db[id]);
  };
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
      return transact(id, change, next => ({ groups: next.groups, waitingList: next.waitingList }));
    },
    changeInvited: async (id, change) => {
      if (fail.changeInvited) throw new Error('disconnected');
      return transact(id, change, next => ({ invitedIds: next }));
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

const add = (w, g, memberId, more = {}) => addPlayer({
  io: w.io, me: org, game: g, member: PEOPLE[memberId], flight: 1,
  beside: ensureGroups(g.groups)[(more.flight || 1) - 1]?.map(p => p.id) || [], now: NOW, ...more,
});
const remove = (w, g, playerId, more = {}) => removePlayer({ io: w.io, me: org, game: g, playerId, now: NOW, ...more });
const invite = (w, g, ids, more = {}) => inviteMembers({ io: w.io, me: org, game: g, ids, now: NOW, ...more });
const lines = (w) => w.calls.logs.map(({ line }) => { const { at, ...rest } = line; assert.equal(typeof at, 'number'); return rest; });
const ids = (list) => list.map(p => p.id);

// ---- Who may, and until when ----

const TIMES = [
  ['a day ahead', game()],
  ['at this very minute', teedOff(0)],
  ['half an hour in', teedOff(0.5)],
  ['an hour in, to the minute', teedOff(1)],
  ['three hours in', teedOff(3)],
  ['three hours in and finished', teedOff(3, { finishedAt: NOW - 1000 })],
  ['a minute short of a day', teedOff(24 - 1 / 60)],
  ['a day in', teedOff(24)],
  ['a week ago', teedOff(24 * 7)],
  ['finished before its tee time', game({ finishedAt: NOW - 1000 })],
  ['no time on it', game({ time: undefined })],
  ['a date that is no date', game({ date: 'soon' })],
];
const VIEWERS = [['the organiser', org], ['an admin', admin], ['another member', PEOPLE.u_b], ['a member with no role', { id: 'u_x' }], ['nobody', null]];

test('who may add a player or remove one, and until when, is V1\'s rule', () => {
  for (const [when, g] of TIMES) {
    for (const [who, viewer] of VIEWERS) {
      assert.equal(canManageRoster(g, viewer, NOW), v1ManagerCanRemove(g, viewer, NOW), `${who}, ${when}`);
      // «+ Нэмэх» goes by the same two things, and by the flight's own room.
      assert.equal(canManageRoster(g, viewer, NOW), v1CanDirectAdd(g.groups[0], g, viewer, NOW), `${who}, ${when}`);
    }
  }
  const open = (g, viewer = org) => canManageRoster(g, viewer, NOW);
  assert.equal(open(game()), true);
  assert.equal(open(teedOff(3)), true, 'still being played: a player who did not turn up is taken out');
  assert.equal(open(teedOff(3, { finishedAt: NOW - 1000 })), false);
  assert.equal(open(teedOff(24)), false, 'a day on, nobody finished it: over all the same');
  assert.equal(open(game(), admin), true);
  assert.equal(open(game(), PEOPLE.u_b), false);
  assert.equal(open(game(), null), false);
  assert.equal(open(game(), { role: 'admin' }), false, 'an admin with no id is nobody');
  // No game at all, or one deleted, is nobody's to change.
  assert.equal(open(null), false);
  assert.equal(open(game({ status: 'deleted' })), false);
});

test('the parts of that rule, one by one', () => {
  assert.equal(managesGame(game(), org), true);
  assert.equal(managesGame(game(), admin), true);
  assert.equal(managesGame(game(), PEOPLE.u_b), false);
  assert.equal(managesGame(game({ createdBy: undefined }), { id: undefined }), false, 'two things that are not there are not the same member');
  assert.equal(managesGame(null, org), false);
  for (const [when, g] of TIMES) {
    assert.equal(rosterOpenToOrganiser(g, NOW), !v1IsPast(g, NOW) || isGameLive(g, NOW), when);
  }
});

test('who may invite, and until when, is V1\'s rule: the organiser alone, for as long as a member could join', () => {
  for (const [when, g] of TIMES) {
    for (const [who, viewer] of VIEWERS) {
      assert.equal(canInvite(g, viewer, NOW), v1CanInvite(g, viewer, NOW), `${who}, ${when}`);
    }
  }
  assert.equal(canInvite(game(), org, NOW), true);
  assert.equal(canInvite(game(), admin, NOW), false, 'an admin adds and removes, and does not invite');
  assert.equal(canInvite(teedOff(1), org, NOW), true, 'the last minute of the hour');
  assert.equal(canInvite(teedOff(1 + 1 / 60), org, NOW), false);
  assert.equal(canInvite(teedOff(3), org, NOW), false, 'the organiser can still add a player then, and no longer invite one');
  assert.equal(canInvite(game({ status: 'deleted' }), org, NOW), false);
  assert.equal(canInvite(null, org, NOW), false);
  assert.equal(canInvite(game({ createdBy: undefined }), { id: undefined }, NOW), false);
});

// ---- Who can be chosen ----

test('the members to add from are V1\'s list, less the organiser', () => {
  const g = game({ groups: [[entry('u_org'), entry('u_b')]], waitingList: [entry('u_w')], invitedIds: ['u_c'] });
  const v1 = v1Addable(MEMBERS, g);
  assert.deepEqual(ids(addableMembers(MEMBERS, g, 'u_org')), ids(v1).filter(id => id !== 'u_org'));
  assert.deepEqual(ids(addableMembers(MEMBERS, g, 'u_org')), ['u_adm', 'u_c', 'u_d', 'u_e'], 'an admin can be added, and a member invited already');
  // An admin who looks after someone else's game does not add themselves either.
  assert.deepEqual(ids(addableMembers(MEMBERS, g, 'u_adm')), ['u_c', 'u_d', 'u_e']);
  // The organiser is out of their own game: they are not on the list all the same (they join as a member does).
  const without = game({ groups: [[entry('u_b')]] });
  assert.deepEqual(ids(v1Addable(MEMBERS, without)).includes('u_org'), true);
  assert.deepEqual(ids(addableMembers(MEMBERS, without, 'u_org')).includes('u_org'), false);
  // A list with holes in it, or none.
  assert.deepEqual(ids(addableMembers([null, {}, { id: '' }, PEOPLE.u_d], g, 'u_org')), ['u_d']);
  assert.deepEqual(addableMembers(undefined, g, 'u_org'), []);
});

test('the members to invite are V1\'s list', () => {
  const games = [
    game(),
    game({ groups: [[entry('u_org'), entry('u_b')]], waitingList: [entry('u_w')], invitedIds: ['u_c'] }),
    game({ groups: [[entry('u_org')], [entry('u_d')]], invitedIds: ['u_b', 'u_e', 'u_gone'] }),
    game({ invitedIds: undefined }),
    game({ groups: [[entry('u_b')]] }),                 // the organiser is out of their own game
  ];
  for (const g of games) {
    assert.deepEqual(ids(invitableToGame(MEMBERS, g, 'u_org')), ids(v1Invitable(MEMBERS, g, org)));
  }
  assert.deepEqual(ids(invitableToGame(MEMBERS, games[1], 'u_org')), ['u_d', 'u_e'], 'no admin, nobody on hold, nobody invited or in the game');
  assert.deepEqual(ids(invitableToGame(MEMBERS, games[4], 'u_org')), ['u_c', 'u_d', 'u_e', 'u_w'], 'nobody invites themselves');
  // The list the database hands back with a gap in it is an object: read all the same.
  const gapped = game({ invitedIds: { 0: 'u_c', 2: 'u_d' } });
  assert.deepEqual(ids(invitableToGame(MEMBERS, gapped, 'u_org')), ['u_e', 'u_w']);
  assert.deepEqual(ids(invitableToGame([null, {}, PEOPLE.u_e], games[0], 'u_org')), ['u_e']);
  assert.deepEqual(invitableToGame(undefined, games[0], 'u_org'), []);
});

test('the invited, as a plain list whatever the database handed back', () => {
  assert.deepEqual(invitedIdsOf(game({ invitedIds: ['u_c', 'u_d'] })), ['u_c', 'u_d']);
  assert.deepEqual(invitedIdsOf(game({ invitedIds: { 0: 'u_c', 2: 'u_d' } })), ['u_c', 'u_d']);
  assert.deepEqual(invitedIdsOf(game({ invitedIds: ['u_c', 'u_c', '', null, 7, { id: 'u_x' }, 'u_d'] })), ['u_c', 'u_d']);
  assert.deepEqual(invitedIdsOf(game()), []);
  // Anything else found there is no list: a word is not read as its letters.
  for (const junk of ['u_c', 7, true, null, undefined, 0, '']) assert.deepEqual(invitedIdsOf(game({ invitedIds: junk })), []);
  assert.deepEqual(invitedIdsOf(null), []);
});

// ---- Adding: the verdict ----

test('a member added to a flight is the entry V1 writes, at the end of the flight V1 puts it in', () => {
  const g = game({ groupSize: 3, groups: [[entry('u_org'), entry('u_b')], [entry('u_c')]] });
  for (const [flight, memberId] of [[1, 'u_d'], [2, 'u_d'], [2, 'u_e']]) {
    const player = { id: memberId, name: displayFullName(PEOPLE[memberId]), joinedAt: NOW };
    const out = addVerdict(g, org, player, { flight, beside: ids(g.groups[flight - 1]) }, NOW);
    assert.equal(out.ok, true);
    assert.equal(out.flight, flight);
    assert.deepEqual(out.groups, v1Add(g, flight - 1, PEOPLE[memberId], NOW).groups);
    assert.deepEqual(out.waitingList, []);
  }
  // The game handed in is not changed by asking.
  assert.deepEqual(g.groups.map(grp => grp.length), [2, 1]);
});

test('adding is refused for the reason that comes first', () => {
  const g = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_c')]], waitingList: [entry('u_w')] });
  const d = entry('u_d', NOW);
  const to = (flight) => ({ flight, beside: ids(g.groups[flight - 1] || []) });
  const why = (...args) => { const out = addVerdict(...args); assert.equal(out.ok, false); return out.why; };
  assert.equal(why(null, org, d, to(2), NOW), 'gone');
  assert.equal(why({ ...g, status: 'deleted' }, org, d, to(2), NOW), 'gone');
  assert.equal(why(g, PEOPLE.u_b, d, to(2), NOW), 'denied');
  assert.equal(why(g, null, d, to(2), NOW), 'denied');
  assert.equal(why({ ...teedOff(3), finishedAt: 5 }, PEOPLE.u_b, d, to(1), NOW), 'denied', 'who is asked before when');
  assert.equal(why({ ...teedOff(3), finishedAt: 5 }, org, d, to(1), NOW), 'closed');
  assert.equal(why(teedOff(25), org, d, to(1), NOW), 'closed');
  assert.equal(why(g, org, entry('u_b', NOW), to(2), NOW), 'in');
  assert.equal(why(g, org, entry('u_w', NOW), to(2), NOW), 'in', 'waiting for a seat is being in it: they are moved up by a seat coming free');
  assert.equal(why(g, org, null, to(2), NOW), 'in');
  assert.equal(why(g, org, d, to(1), NOW), 'full');
  assert.equal(why(g, org, d, { flight: 3, beside: [] }, NOW), 'full', 'no such flight');
  assert.equal(why(g, org, d, { flight: 0, beside: [] }, NOW), 'full');
  assert.equal(why(g, org, d, { flight: 'x', beside: [] }, NOW), 'full');
  assert.equal(why(g, org, d, undefined, NOW), 'full');
  // An admin, and a game still being played, are let through.
  assert.equal(addVerdict(g, admin, d, to(2), NOW).ok, true);
  assert.equal(addVerdict(teedOff(3), org, d, { flight: 1, beside: ['u_org'] }, NOW).ok, true);
});

test('the flight is the one the organiser pressed, found again by who sits in it', () => {
  const d = entry('u_d', NOW);
  // On the page: flight 3 held u_e. Since then flight 2 emptied and was dropped, so u_e's flight is the second.
  const moved = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_e')]] });
  const out = addVerdict(moved, org, d, { flight: 3, beside: ['u_e'] }, NOW);
  assert.equal(out.ok && out.flight, 2);
  assert.deepEqual(out.groups.map(ids), [['u_org', 'u_b'], ['u_e', 'u_d']]);
  // The flights were dealt again and u_e sits in the first now: that is the flight, whatever number the page had.
  const dealt = game({ groupSize: 2, groups: [[entry('u_e')], [entry('u_org'), entry('u_b')]] });
  const front = addVerdict(dealt, org, d, { flight: 2, beside: ['u_e'] }, NOW);
  assert.equal(front.ok && front.flight, 1);
  assert.deepEqual(front.groups.map(ids), [['u_e', 'u_d'], ['u_org', 'u_b']]);
  // The first of them that is still seated decides: u_c has left, u_e has not.
  const partly = addVerdict(moved, org, d, { flight: 3, beside: ['u_c', 'u_e'] }, NOW);
  assert.equal(partly.ok && partly.flight, 2);
  // Everyone the page showed in that flight has gone, and whoever stands at its number now is another flight.
  const others = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_w')]] });
  assert.deepEqual(addVerdict(others, org, d, { flight: 2, beside: ['u_c'] }, NOW), { ok: false, why: 'full' });
  // …except the first flight, which is never dropped: it is the same flight with nobody in it.
  const emptied = game({ groups: [[]] });
  const first = addVerdict(emptied, org, d, { flight: 1, beside: ['u_org', 'u_b'] }, NOW);
  assert.equal(first.ok && first.flight, 1);
  assert.deepEqual(first.groups.map(ids), [['u_d']]);
  // A flight the page showed with nobody in it is known by its number alone.
  const hollow = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], []] });
  const byNumber = addVerdict(hollow, org, d, { flight: 2, beside: [] }, NOW);
  assert.equal(byNumber.ok && byNumber.flight, 2);
  // The flight they sit in now is full: nobody is added somewhere else instead.
  const filled = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_e'), entry('u_c')], []] });
  assert.deepEqual(addVerdict(filled, org, d, { flight: 3, beside: ['u_e'] }, NOW), { ok: false, why: 'full' });
});

test('a roster the database hands back in pieces is read whole, and a game with no size counts four', () => {
  const d = entry('u_d', NOW);
  const gapped = game({ groupSize: 2, groups: { 0: { 0: entry('u_org'), 2: entry('u_b') }, 2: [entry('u_c')] }, waitingList: undefined });
  const out = addVerdict(gapped, org, d, { flight: 3, beside: ['u_c'] }, NOW);
  assert.equal(out.ok, true);
  assert.deepEqual(out.groups.map(ids), [['u_org', 'u_b'], ['u_c', 'u_d']]);
  assert.deepEqual(out.waitingList, []);
  const sizeless = game({ groupSize: undefined, groups: [[entry('u_org'), entry('u_b'), entry('u_c')]] });
  assert.equal(addVerdict(sizeless, org, d, { flight: 1, beside: ['u_org'] }, NOW).ok, true);
  const four = game({ groupSize: undefined, groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_e')]] });
  assert.deepEqual(addVerdict(four, org, d, { flight: 1, beside: ['u_org'] }, NOW), { ok: false, why: 'full' });
});

// ---- Removing: the verdict ----

test('a player removed leaves the roster V1 leaves: the seat to whoever waited longest', () => {
  const g = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_c'), entry('u_e')]], waitingList: [entry('u_w'), entry('u_d')] });
  for (const playerId of ['u_b', 'u_c', 'u_e', 'u_w', 'u_d', 'u_org']) {
    const out = removeVerdict(g, org, playerId, NOW);
    const v1 = v1Remove(g, playerId);
    assert.equal(out.ok, true);
    assert.deepEqual(out.groups, v1.groups, playerId);
    assert.deepEqual(out.waitingList, v1.waitingList, playerId);
  }
  const seat = removeVerdict(g, org, 'u_b', NOW);
  assert.equal(seat.was, 'group');
  assert.deepEqual(ids(seat.promoted), ['u_w']);
  assert.deepEqual(seat.groups.map(ids), [['u_org', 'u_w'], ['u_c', 'u_e']]);
  assert.deepEqual(ids(seat.waitingList), ['u_d']);
  const waiting = removeVerdict(g, org, 'u_d', NOW);
  assert.equal(waiting.was, 'waiting');
  assert.deepEqual(waiting.promoted, []);
  assert.deepEqual(waiting.groups.map(ids), [['u_org', 'u_b'], ['u_c', 'u_e']]);
  assert.deepEqual(ids(waiting.waitingList), ['u_w']);
  // Every free seat is filled, not only the one given up (a flight that had room while members waited).
  const uneven = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_c')]], waitingList: [entry('u_w'), entry('u_d')] });
  const two = removeVerdict(uneven, org, 'u_b', NOW);
  assert.deepEqual(ids(two.promoted), ['u_w', 'u_d']);
  assert.deepEqual(two.groups.map(ids), [['u_org', 'u_w'], ['u_c', 'u_d']]);
  // A flight left with nobody is dropped; the game is not changed by asking.
  const alone = game({ groups: [[entry('u_org'), entry('u_b')], [entry('u_c')]] });
  assert.deepEqual(removeVerdict(alone, org, 'u_c', NOW).groups.map(ids), [['u_org', 'u_b']]);
  assert.deepEqual(alone.groups.map(ids), [['u_org', 'u_b'], ['u_c']]);
});

test('removing is refused for the reason that comes first', () => {
  const g = game();
  const why = (...args) => { const out = removeVerdict(...args); assert.equal(out.ok, false); return out.why; };
  assert.equal(why(null, org, 'u_b', NOW), 'gone');
  assert.equal(why({ ...g, status: 'deleted' }, org, 'u_b', NOW), 'gone');
  assert.equal(why(g, PEOPLE.u_b, 'u_b', NOW), 'denied', 'a member leaves by the button of their own; this is the organiser\'s');
  assert.equal(why(g, PEOPLE.u_c, 'u_b', NOW), 'denied');
  assert.equal(why(g, null, 'u_b', NOW), 'denied');
  assert.equal(why({ ...teedOff(3), finishedAt: 5 }, org, 'u_b', NOW), 'closed');
  assert.equal(why({ ...teedOff(3), finishedAt: 5 }, PEOPLE.u_c, 'u_b', NOW), 'denied', 'who is asked before when');
  assert.equal(why(teedOff(24), org, 'u_b', NOW), 'closed');
  assert.equal(why(g, org, 'u_c', NOW), 'out');
  assert.equal(why(g, org, '', NOW), 'out');
  assert.equal(why(g, org, undefined, NOW), 'out');
  assert.equal(removeVerdict(g, admin, 'u_org', NOW).ok, true, 'an admin can take the organiser out');
  assert.equal(removeVerdict(teedOff(3), org, 'u_b', NOW).ok, true, 'while it is being played');
});

// ---- Inviting: the verdict ----

test('the list of the invited after an invitation is the list V1 keeps', () => {
  const g = game({ invitedIds: ['u_c'] });
  let v1 = g;
  for (const id of ['u_d', 'u_e']) v1 = v1Invite(v1, PEOPLE[id]);
  const out = inviteVerdict(g, org, ['u_d', 'u_e'], NOW);
  assert.equal(out.ok, true);
  assert.deepEqual(out.invitedIds, v1.invitedIds);
  assert.deepEqual(out.invitedIds, ['u_c', 'u_d', 'u_e']);
  assert.deepEqual(out.fresh, ['u_d', 'u_e']);
  // A game that has never invited anyone: the list starts here.
  const first = inviteVerdict(game(), org, ['u_d'], NOW);
  assert.deepEqual(first.invitedIds, v1Invite(game(), PEOPLE.u_d).invitedIds);
  assert.deepEqual(g.invitedIds, ['u_c'], 'the game is not changed by asking');
});

test('only those the list did not have are new: each once, and nobody who is in the game', () => {
  const g = game({ groups: [[entry('u_org'), entry('u_b')]], waitingList: [entry('u_w')], invitedIds: { 0: 'u_c', 3: 'u_c', 5: 7 } });
  const out = inviteVerdict(g, org, ['u_d', 'u_c', 'u_d', 'u_b', 'u_w', 'u_org', '', null, 7, 'u_e'], NOW);
  assert.deepEqual(out, { ok: true, invitedIds: ['u_c', 'u_d', 'u_e'], fresh: ['u_d', 'u_e'] });
  assert.deepEqual(inviteVerdict(g, org, ['u_c'], NOW), { ok: true, invitedIds: ['u_c'], fresh: [] });
  // The organiser, out of their own game, is not invited to it by themselves.
  assert.deepEqual(inviteVerdict(game({ groups: [[entry('u_b')]] }), org, ['u_org', 'u_d'], NOW), { ok: true, invitedIds: ['u_d'], fresh: ['u_d'] });
  assert.deepEqual(inviteVerdict(g, org, [], NOW), { ok: true, invitedIds: ['u_c'], fresh: [] });
  assert.deepEqual(inviteVerdict(g, org, undefined, NOW), { ok: true, invitedIds: ['u_c'], fresh: [] });
});

test('inviting is refused for the reason that comes first', () => {
  const g = game();
  const why = (...args) => { const out = inviteVerdict(...args); assert.equal(out.ok, false); return out.why; };
  assert.equal(why(null, org, ['u_d'], NOW), 'gone');
  assert.equal(why({ ...g, status: 'deleted' }, org, ['u_d'], NOW), 'gone');
  assert.equal(why(g, admin, ['u_d'], NOW), 'denied');
  assert.equal(why(g, PEOPLE.u_b, ['u_d'], NOW), 'denied');
  assert.equal(why(g, null, ['u_d'], NOW), 'denied');
  assert.equal(why({ ...g, createdBy: undefined }, { id: undefined }, ['u_d'], NOW), 'denied');
  assert.equal(why(teedOff(2), org, ['u_d'], NOW), 'locked');
  assert.equal(why(teedOff(2), admin, ['u_d'], NOW), 'denied', 'who is asked before when');
  assert.equal(inviteVerdict(teedOff(1), org, ['u_d'], NOW).ok, true);
});

// ---- Adding ----

test('adding to a game with no booking: the seat V1 gives, and nobody told, as on V1', async () => {
  const g = game();
  const w = world([g]);
  const out = await add(w, g, 'u_d');
  assert.equal(out.ok, true);
  assert.equal(out.flight, 1);
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.groups, v1Add(g, 0, PEOPLE.u_d, NOW).groups);
  assert.deepEqual(w.db.g1.groups, out.game.groups);
  assert.deepEqual(Object.keys(out.game.groups[0][2]), ['id', 'name', 'joinedAt'], 'how they pay is theirs to say, not the organiser\'s');
  assert.deepEqual(w.calls.notices, []);
  assert.deepEqual(w.calls.sent, []);
  assert.deepEqual(w.calls.logs, []);
  assert.deepEqual(w.calls.peopleAsked, []);
  assert.equal(w.calls.changes, 1);
});

test('adding to a booked tee time: the club is sent V1\'s list, and the log gets V1\'s line under the organiser\'s name', async () => {
  const g = booked();
  const w = world([g]);
  const out = await add(w, g, 'u_d');
  assert.equal(out.ok && out.sync, 'ok');
  assert.equal(w.calls.sent.length, 1);
  assert.equal(w.calls.sent[0].id, 'g1');
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, org));
  assert.deepEqual(w.calls.sent[0].players, [
    { name: 'Энхбат Дорж', phone: '88001122' },
    { name: "Болд О'Нил", phone: '95556677' },
    { name: 'Дулмаа Ган', phone: '99112233' },
  ]);
  assert.deepEqual(w.calls.peopleAsked, [['u_org', 'u_b', 'u_d']]);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_org', detail: 3 }]);
  // An admin looking after the game: the line is theirs.
  const w2 = world([g]);
  const byAdmin = await add(w2, g, 'u_d', { me: admin });
  assert.equal(byAdmin.ok && byAdmin.sync, 'ok');
  assert.deepEqual(lines(w2), [{ event: 'players_sync_ok', by: 'u_adm', detail: 3 }]);
});

test('a member who plays another game within two hours is not added, and nothing is written', async () => {
  const g = game();
  const other = game({ id: 'g2', time: '11:40', groups: [[entry('u_d')]] });
  const w = world([g, other]);
  const out = await add(w, g, 'u_d');
  assert.equal(out.ok, false);
  assert.equal(out.why, 'conflict');
  assert.equal(out.game.id, 'g2');
  assert.equal(out.game.time, '11:40');
  assert.equal(w.calls.changes, 0);
  assert.deepEqual(w.db.g1.groups, g.groups);
  // It is the added member's games that count, not the organiser's.
  const mine = world([g, game({ id: 'g2', time: '11:40', groups: [[entry('u_org')]] })]);
  assert.equal((await add(mine, g, 'u_d')).ok, true);
  // Two hours apart is far enough; a place on a waiting list there is no game of theirs.
  const far = world([g, game({ id: 'g2', time: '12:10', groups: [[entry('u_d')]] })]);
  assert.equal((await add(far, g, 'u_d')).ok, true);
  const waiting = world([g, game({ id: 'g2', time: '10:40', groups: [[entry('u_b')]], waitingList: [entry('u_d')] })]);
  assert.equal((await add(waiting, g, 'u_d')).ok, true);
  // The time is the one the database has for this game, not the page's.
  const movedLater = world([game({ time: '14:00' }), other]);
  assert.equal((await add(movedLater, g, 'u_d')).ok, true);
});

test('with a seat, the member comes off the waiting lists V1 takes them off', async () => {
  const g = game();
  const others = [
    game({ id: 'near', time: '11:00', groups: [[entry('u_b')]], waitingList: [entry('u_w'), entry('u_d')] }),
    game({ id: 'edge', time: '12:09', groups: [[entry('u_b')]], waitingList: [entry('u_d')] }),
    game({ id: 'far', time: '12:10', groups: [[entry('u_b')]], waitingList: [entry('u_d')] }),
    game({ id: 'notthem', time: '10:30', groups: [[entry('u_b')]], waitingList: [entry('u_w'), entry('u_org')] }),
  ];
  const w = world([g, ...others]);
  const out = await add(w, g, 'u_d');
  assert.equal(out.ok, true);
  assert.deepEqual(w.calls.left.map(l => l.id).sort(), v1WaitlistsLeft([g, ...others], 'u_d', g).sort());
  assert.deepEqual(w.calls.left.map(l => l.id).sort(), ['edge', 'near']);
  assert.ok(w.calls.left.every(l => l.memberId === 'u_d'), 'the added member\'s places, not the organiser\'s');
});

test('what the organiser\'s phone already shows is refused without asking the database', async () => {
  const full = game({ groupSize: 2 });
  const cases = [
    [game(), 'u_b', {}, 'in'],
    [game({ waitingList: [entry('u_d')] }), 'u_d', {}, 'in'],
    [full, 'u_d', {}, 'full'],
    [game({ status: 'deleted' }), 'u_d', {}, 'gone'],
    [game(), 'u_d', { me: PEOPLE.u_b }, 'denied'],
    [teedOff(3, { finishedAt: 5 }), 'u_d', {}, 'closed'],
    [teedOff(30), 'u_d', {}, 'closed'],
  ];
  for (const [g, memberId, more, why] of cases) {
    const w = world([g]);
    assert.deepEqual(await add(w, g, memberId, more), { ok: false, why });
    assert.equal(w.calls.gamesLoaded, 0);
    assert.equal(w.calls.changes, 0);
  }
});

test('the seat is taken on the database\'s copy, in the flight that was pressed', async () => {
  // The page shows flight 3 with u_e in it. Before the write u_c leaves flight 2, which is dropped.
  const g = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')], [entry('u_c')], [entry('u_e')]] });
  const w = world([g], { before: (db) => { db.g1.groups = [db.g1.groups[0], db.g1.groups[2]]; } });
  const out = await add(w, g, 'u_d', { flight: 3 });
  assert.equal(out.ok, true);
  assert.equal(out.flight, 2, 'where it stands now');
  assert.deepEqual(out.game.groups.map(ids), [['u_org', 'u_b'], ['u_e', 'u_d']]);
  // V1 would have written back the roster its page had, u_c and all.
  assert.deepEqual(w.db.g1.groups.map(ids), [['u_org', 'u_b'], ['u_e', 'u_d']]);

  // Someone else joined that flight meanwhile: both are in it afterwards.
  const roomy = game({ groupSize: 4 });
  const joined = world([roomy], { before: (db) => { db.g1.groups[0].push(entry('u_c')); } });
  const both = await add(joined, roomy, 'u_d');
  assert.deepEqual(both.game.groups.map(ids), [['u_org', 'u_b', 'u_c', 'u_d']]);
});

test('what the database\'s copy refuses is the answer, whatever the page showed', async () => {
  const g = game({ groupSize: 3 });
  const taken = world([g], { before: (db) => { db.g1.groups[0].push(entry('u_c')); } });
  assert.deepEqual(await add(taken, g, 'u_d'), { ok: false, why: 'full' });
  assert.deepEqual(taken.db.g1.groups.map(ids), [['u_org', 'u_b', 'u_c']], 'not put on the waiting list, and not into another flight');
  const joined = world([g], { before: (db) => { db.g1.groups[0].push(entry('u_d')); } });
  assert.deepEqual(await add(joined, g, 'u_d'), { ok: false, why: 'in' });
  assert.equal(joined.db.g1.groups[0].filter(p => p.id === 'u_d').length, 1, 'not seated a second time');
  const waiting = world([g], { before: (db) => { db.g1.waitingList = [entry('u_d')]; } });
  assert.deepEqual(await add(waiting, g, 'u_d'), { ok: false, why: 'in' });
  const deleted = world([g], { before: (db) => { db.g1.status = 'deleted'; } });
  assert.deepEqual(await add(deleted, g, 'u_d'), { ok: false, why: 'gone' });
  const removed = world([g], { before: (db) => { delete db.g1; } });
  assert.deepEqual(await add(removed, g, 'u_d'), { ok: false, why: 'gone' });
  const finished = world([teedOff(3)], { before: (db) => { db.g1.finishedAt = NOW - 5; } });
  assert.deepEqual(await add(finished, teedOff(3), 'u_d'), { ok: false, why: 'closed' });
  const handedOver = world([g], { before: (db) => { db.g1.createdBy = 'u_b'; } });
  assert.deepEqual(await add(handedOver, g, 'u_d'), { ok: false, why: 'denied' });
  for (const w of [taken, joined, waiting, deleted, removed, finished, handedOver]) {
    assert.deepEqual(w.calls.sent, []);
    assert.deepEqual(w.calls.left, []);
    assert.deepEqual(w.calls.logs, []);
  }
  // A game the database has never heard of.
  assert.deepEqual(await add(world([]), g, 'u_d'), { ok: false, why: 'gone' });
});

test('a list the club refuses: the member is in the game all the same, and the log says so as V1 does', async () => {
  const g = booked();
  const w = world([g], { fail: { sync: true } });
  const out = await add(w, g, 'u_d');
  assert.equal(out.ok, true);
  assert.equal(out.sync, 'failed');
  assert.deepEqual(w.db.g1.groups.map(ids), [['u_org', 'u_b', 'u_d']]);
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_org', error: 'Booking is locked', httpStatus: 409 }]);
  // The members' records cannot be read: nothing is sent at all.
  const unread = world([g], { fail: { people: true } });
  const out2 = await add(unread, g, 'u_d');
  assert.equal(out2.ok && out2.sync, 'failed');
  assert.deepEqual(unread.calls.sent, []);
  // A booking the club has cancelled is sent nothing.
  const cancelled = booked({ bookingCancelled: true });
  const w3 = world([cancelled]);
  const out3 = await add(w3, cancelled, 'u_d');
  assert.equal(out3.ok && out3.sync, 'none');
  assert.deepEqual(w3.calls.sent, []);
});

test('adding: a database that cannot be reached is an error, not an answer', async () => {
  const g = game();
  await assert.rejects(add(world([g], { fail: { loadGames: true } }), g, 'u_d'), /offline/);
  const w = world([g], { fail: { changeRoster: true } });
  await assert.rejects(add(w, g, 'u_d'), /disconnected/);
  assert.deepEqual(w.calls.left, []);
  // A waiting list or a log line that cannot be written undoes nothing.
  const b = booked();
  const quiet = world([b, game({ id: 'g2', time: '11:00', groups: [[entry('u_b')]], waitingList: [entry('u_d')] })], { fail: { left: true, log: true } });
  const out = await add(quiet, b, 'u_d');
  assert.equal(out.ok && out.sync, 'ok');
  assert.equal(quiet.calls.left.length, 1);
});

test('the organiser is let go on once the roster is written, before the club has answered', async () => {
  // Adding: told once, with the game as saved, after the write and before the list goes to the club.
  // (What the organiser's screen does when told is its own business, and an
  // error there is swallowed — so what it was told is looked at out here.)
  const g = booked();
  const order = [];
  const w = world([g], { fail: { afterSend: () => { order.push('club'); } } });
  const out = await add(w, g, 'u_d', { onSaved: (saved) => { order.push({ saved: ids(saved.groups[0]), sent: w.calls.sent.length }); } });
  assert.equal(out.ok && out.sync, 'ok');
  assert.deepEqual(order, [{ saved: ['u_org', 'u_b', 'u_d'], sent: 0 }, 'club']);
  // Removing: the same.
  const order2 = [];
  const w2 = world([g], { fail: { afterSend: () => { order2.push('club'); } } });
  const out2 = await remove(w2, g, 'u_b', { onSaved: (saved) => { order2.push({ saved: ids(saved.groups[0]), sent: w2.calls.sent.length }); } });
  assert.equal(out2.ok && out2.sync, 'ok');
  assert.deepEqual(order2, [{ saved: ['u_org'], sent: 0 }, 'club']);
  // With no booking there is no club to wait for: told all the same, once.
  let told = 0;
  await add(world([game()]), game(), 'u_d', { onSaved: () => { told += 1; } });
  await remove(world([game()]), game(), 'u_b', { onSaved: () => { told += 1; } });
  assert.equal(told, 2);
  // Nothing written, nothing told — refused on the page's copy, on the database's, or for another game.
  let never = 0;
  const onSaved = () => { never += 1; };
  await add(world([game({ groupSize: 2 })]), game({ groupSize: 2 }), 'u_d', { onSaved });
  await add(world([game()], { before: (db) => { db.g1.status = 'deleted'; } }), game(), 'u_d', { onSaved });
  await add(world([game(), game({ id: 'g2', time: '11:40', groups: [[entry('u_d')]] })]), game(), 'u_d', { onSaved });
  await remove(world([game()]), game(), 'u_d', { onSaved });
  await remove(world([game()], { before: (db) => { db.g1.groups = [[entry('u_org')]]; } }), game(), 'u_b', { onSaved });
  assert.equal(never, 0);
  // What it does is its own business: an error in it undoes nothing and stops nothing.
  const w3 = world([g]);
  const out3 = await add(w3, g, 'u_d', { onSaved: () => { throw new Error('the screen is gone'); } });
  assert.equal(out3.ok && out3.sync, 'ok');
  assert.equal(w3.calls.sent.length, 1);
  const w4 = world([g]);
  const out4 = await remove(w4, g, 'u_b', { onSaved: () => Promise.reject(new Error('the screen is gone')) });
  assert.equal(out4.ok && out4.sync, 'ok');
});

// ---- Removing ----

test('removing a player: the roster V1 leaves, the next in line moved up, and nobody told, as on V1', async () => {
  const g = game({ groupSize: 3, groups: [[entry('u_org'), entry('u_b'), entry('u_c')]], waitingList: [entry('u_w'), entry('u_d')] });
  const w = world([g]);
  const out = await remove(w, g, 'u_b');
  assert.equal(out.ok, true);
  assert.equal(out.was, 'group');
  assert.deepEqual(out.promoted, ['u_w']);
  assert.equal(out.sync, 'none');
  assert.deepEqual(out.game.groups, v1Remove(g, 'u_b').groups);
  assert.deepEqual(out.game.waitingList, v1Remove(g, 'u_b').waitingList);
  assert.deepEqual(w.db.g1.groups.map(ids), [['u_org', 'u_c', 'u_w']]);
  assert.deepEqual(ids(w.db.g1.waitingList), ['u_d']);
  assert.deepEqual(w.calls.notices, []);
  assert.deepEqual(w.calls.sent, []);
  assert.equal(w.calls.gamesLoaded, 0, 'the other games have nothing to do with it');
});

test('removing from a booked tee time: the club gets the list without them, and with whoever took the seat', async () => {
  const g = booked({ groupSize: 3, groups: [[entry('u_org'), entry('u_b'), entry('u_c')]], waitingList: [entry('u_w')] });
  const w = world([g]);
  const out = await remove(w, g, 'u_b');
  assert.equal(out.ok && out.sync, 'ok');
  assert.deepEqual(w.calls.sent[0].players, v1BookingPlayers(out.game, PEOPLE, org));
  assert.deepEqual(w.calls.sent[0].players.map(p => p.name), ['Энхбат Дорж', 'Сараа', 'Хүлээгч']);
  assert.deepEqual(lines(w), [{ event: 'players_sync_ok', by: 'u_org', detail: 3 }]);
  // The last player out: the club is sent an empty list, as V1 sends it.
  const solo = booked({ groups: [[entry('u_b')]] });
  const w2 = world([solo]);
  const out2 = await remove(w2, solo, 'u_b');
  assert.equal(out2.ok && out2.sync, 'ok');
  assert.deepEqual(out2.game.groups, [[]]);
  assert.deepEqual(w2.calls.sent, [{ id: 'g1', players: [] }]);
  assert.deepEqual(w2.calls.sent[0].players, v1BookingPlayers(out2.game, PEOPLE, org));
});

test('removing a player who waits changes no seat, so the club is sent nothing', async () => {
  const g = booked({ groupSize: 2, waitingList: [entry('u_w'), entry('u_d')] });
  const w = world([g]);
  const out = await remove(w, g, 'u_w');
  assert.equal(out.ok, true);
  assert.equal(out.was, 'waiting');
  assert.deepEqual(out.promoted, []);
  assert.equal(out.sync, 'none');
  assert.deepEqual(ids(out.game.waitingList), ['u_d']);
  assert.deepEqual(out.game.groups.map(ids), [['u_org', 'u_b']]);
  assert.deepEqual(w.calls.sent, []);
  assert.deepEqual(w.calls.logs, []);
});

test('the organiser removes a player from a game being played, when the player could no longer leave by themselves', async () => {
  const g = teedOff(3, { groups: [[entry('u_org'), entry('u_b'), entry('u_c')]] });
  const theirs = world([g]);
  assert.deepEqual(await leaveGame({ io: theirs.io, me: PEOPLE.u_b, game: g, now: NOW }), { ok: false, why: 'locked' });
  const w = world([g]);
  const out = await remove(w, g, 'u_b');
  assert.equal(out.ok, true);
  assert.deepEqual(out.game.groups.map(ids), [['u_org', 'u_c']]);
  // An admin does the same on a game that is not theirs.
  const w2 = world([g]);
  assert.equal((await remove(w2, g, 'u_c', { me: admin })).ok, true);
});

test('removing: refused on the page\'s copy without a request, and on the database\'s whatever the page showed', async () => {
  const g = game({ groups: [[entry('u_org'), entry('u_b'), entry('u_c')]] });
  const cases = [
    [g, 'u_d', {}, 'out'],
    [game({ status: 'deleted' }), 'u_b', {}, 'gone'],
    [g, 'u_c', { me: PEOPLE.u_b }, 'denied'],
    [g, 'u_b', { me: PEOPLE.u_b }, 'denied'],
    [teedOff(3, { finishedAt: 5 }), 'u_b', {}, 'closed'],
  ];
  for (const [page, playerId, more, why] of cases) {
    const w = world([page]);
    assert.deepEqual(await remove(w, page, playerId, more), { ok: false, why });
    assert.equal(w.calls.changes, 0);
  }
  const leftAlready = world([g], { before: (db) => { db.g1.groups = [[entry('u_org'), entry('u_c')]]; } });
  assert.deepEqual(await remove(leftAlready, g, 'u_b'), { ok: false, why: 'out' });
  const deleted = world([g], { before: (db) => { db.g1.status = 'deleted'; } });
  assert.deepEqual(await remove(deleted, g, 'u_b'), { ok: false, why: 'gone' });
  const gone = world([g], { before: (db) => { delete db.g1; } });
  assert.deepEqual(await remove(gone, g, 'u_b'), { ok: false, why: 'gone' });
  const finished = world([g], { before: (db) => { db.g1.date = '2026-12-07'; db.g1.time = '06:00'; db.g1.finishedAt = NOW - 5; } });
  assert.deepEqual(await remove(finished, g, 'u_b'), { ok: false, why: 'closed' });
  for (const w of [leftAlready, deleted, gone, finished]) assert.deepEqual(w.calls.sent, []);
  // Someone joined in the meantime: they are still there afterwards. V1 would have written back the roster its page had.
  const joined = world([g], { before: (db) => { db.g1.groups[0].push(entry('u_d')); } });
  const out = await remove(joined, g, 'u_b');
  assert.deepEqual(out.game.groups.map(ids), [['u_org', 'u_c', 'u_d']]);
  // Who took the seat is whoever waits first by then, not whoever the page showed waiting.
  const queue = game({ groupSize: 2, groups: [[entry('u_org'), entry('u_b')]], waitingList: [entry('u_w')] });
  const requeued = world([queue], { before: (db) => { db.g1.waitingList = [entry('u_d'), entry('u_w')]; } });
  const up = await remove(requeued, queue, 'u_b');
  assert.deepEqual(up.promoted, ['u_d']);
  assert.deepEqual(up.game.groups.map(ids), [['u_org', 'u_d']]);
  // They had moved to the waiting list by then (the organiser made the flights smaller): where they were is told by the database's copy.
  const b = booked({ groups: [[entry('u_org'), entry('u_b'), entry('u_c')]] });
  const shrunk = world([b], { before: (db) => { db.g1.groupSize = 2; db.g1.groups = [[entry('u_org'), entry('u_c')]]; db.g1.waitingList = [entry('u_b')]; } });
  const out2 = await remove(shrunk, b, 'u_b');
  assert.equal(out2.ok && out2.was, 'waiting');
  assert.equal(out2.sync, 'none');
  assert.deepEqual(shrunk.calls.sent, []);
  await assert.rejects(remove(world([g], { fail: { changeRoster: true } }), g, 'u_b'), /disconnected/);
});

test('a club that refuses the list after a removal: out of the game all the same', async () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_b')]] });
  const w = world([g], { fail: { sync: true } });
  const out = await remove(w, g, 'u_b');
  assert.equal(out.ok && out.sync, 'failed');
  assert.deepEqual(w.db.g1.groups.map(ids), [['u_org']]);
  assert.deepEqual(lines(w), [{ event: 'players_sync_failed', by: 'u_org', error: 'Booking is locked', httpStatus: 409 }]);
});

// ---- Inviting ----

test('inviting members: the list V1 keeps, and each told what V1 tells them', async () => {
  const g = game({ invitedIds: ['u_c'], isPrivate: true });
  const w = world([g]);
  const out = await invite(w, g, ['u_d', 'u_e']);
  assert.equal(out.ok, true);
  assert.deepEqual(out.invited, ['u_d', 'u_e']);
  let v1 = g;
  for (const id of ['u_d', 'u_e']) v1 = v1Invite(v1, PEOPLE[id]);
  assert.deepEqual(w.db.g1.invitedIds, v1.invitedIds);
  assert.deepEqual(out.game.invitedIds, ['u_c', 'u_d', 'u_e']);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_d', 'u_e']);
  for (const n of w.calls.notices) assert.deepEqual(n.notice, v1InviteNotice(org, g));
  assert.deepEqual(w.calls.notices[0].notice, { type: 'invite', from: 'Enkhbat', gameId: 'g1', gameDate: '2026-12-08', gameTime: '10:10', gameLocation: SKY });
  // Nothing else about the game is touched, and the club has nothing to do with it.
  const { invitedIds: _a, ...rest } = w.db.g1;
  const { invitedIds: _b, ...was } = g;
  assert.deepEqual(rest, was);
  assert.deepEqual(w.calls.sent, []);
  assert.equal(w.calls.gamesLoaded, 0);
  // A game that has invited nobody yet.
  const w2 = world([game()]);
  const first = await invite(w2, game(), ['u_d']);
  assert.deepEqual(first.invited, ['u_d']);
  assert.deepEqual(w2.db.g1.invitedIds, ['u_d']);
});

test('a member on the list already, in the game, or the organiser, is not invited again', async () => {
  const g = game({ groups: [[entry('u_org'), entry('u_b')]], waitingList: [entry('u_w')], invitedIds: ['u_c'] });
  const w = world([g]);
  const out = await invite(w, g, ['u_c', 'u_b', 'u_w', 'u_org', 'u_d', 'u_d']);
  assert.deepEqual(out.invited, ['u_d']);
  assert.deepEqual(w.db.g1.invitedIds, ['u_c', 'u_d']);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_d']);
  // Nobody new among them: the database is not asked.
  const w2 = world([g]);
  assert.deepEqual(await invite(w2, g, ['u_c', 'u_b', 'u_org']), { ok: true, game: g, invited: [] });
  assert.deepEqual(await invite(w2, g, []), { ok: true, game: g, invited: [] });
  assert.equal(w2.calls.changes, 0);
  assert.deepEqual(w2.calls.notices, []);
});

test('an invitation goes only to those this write put on the list', async () => {
  const g = game();
  // Another phone of the organiser's invited u_d a moment before.
  const w = world([g], { before: (db) => { db.g1.invitedIds = ['u_d']; } });
  const out = await invite(w, g, ['u_d', 'u_e']);
  assert.deepEqual(out.invited, ['u_e']);
  assert.deepEqual(w.db.g1.invitedIds, ['u_d', 'u_e']);
  assert.deepEqual(w.calls.notices.map(n => n.memberId), ['u_e'], 'u_d has their invitation from the other phone');
  // Every one of them was on the list by then: nothing is written and nobody is told.
  const all = world([g], { before: (db) => { db.g1.invitedIds = ['u_e', 'u_d']; } });
  const none = await invite(all, g, ['u_d', 'u_e']);
  assert.deepEqual(none, { ok: true, game: g, invited: [] });
  assert.deepEqual(all.db.g1.invitedIds, ['u_e', 'u_d']);
  assert.deepEqual(all.calls.notices, []);
  // One of them joined by themselves meanwhile: they are in the game, and are not invited to it.
  const joined = world([g], { before: (db) => { db.g1.groups[0].push(entry('u_d')); } });
  const rest = await invite(joined, g, ['u_d', 'u_e']);
  assert.deepEqual(rest.invited, ['u_e']);
  assert.deepEqual(joined.db.g1.invitedIds, ['u_e']);
});

test('the invitation tells of the game as the database has it', async () => {
  const g = game();
  const w = world([g], { before: (db) => { db.g1.time = '13:30'; } });
  await invite(w, g, ['u_d']);
  assert.equal(w.calls.notices[0].notice.gameTime, '13:30');
  assert.deepEqual(w.calls.notices[0].notice, v1InviteNotice(org, w.db.g1));
});

test('inviting: refused on the page\'s copy without a request, and on the database\'s whatever the page showed', async () => {
  const g = game();
  const cases = [
    [game({ status: 'deleted' }), {}, 'gone'],
    [g, { me: admin }, 'denied'],
    [g, { me: PEOPLE.u_b }, 'denied'],
    [teedOff(2), {}, 'locked'],
  ];
  for (const [page, more, why] of cases) {
    const w = world([page]);
    assert.deepEqual(await invite(w, page, ['u_d'], more), { ok: false, why });
    assert.equal(w.calls.changes, 0);
    assert.deepEqual(w.calls.notices, []);
  }
  const deleted = world([g], { before: (db) => { db.g1.status = 'deleted'; } });
  assert.deepEqual(await invite(deleted, g, ['u_d']), { ok: false, why: 'gone' });
  const gone = world([g], { before: (db) => { delete db.g1; } });
  assert.deepEqual(await invite(gone, g, ['u_d']), { ok: false, why: 'gone' });
  const moved = world([g], { before: (db) => { db.g1.date = '2026-12-07'; db.g1.time = '08:00'; } });
  assert.deepEqual(await invite(moved, g, ['u_d']), { ok: false, why: 'locked' });
  const handedOver = world([g], { before: (db) => { db.g1.createdBy = 'u_b'; } });
  assert.deepEqual(await invite(handedOver, g, ['u_d']), { ok: false, why: 'denied' });
  for (const w of [deleted, gone, moved, handedOver]) assert.deepEqual(w.calls.notices, []);
  assert.deepEqual(await invite(world([]), g, ['u_d']), { ok: false, why: 'gone' });
  await assert.rejects(invite(world([g], { fail: { changeInvited: true } }), g, ['u_d']), /disconnected/);
});

test('an invitation that cannot be written undoes nothing: the member is on the list', async () => {
  for (const notice of [true, 'throws']) {
    const g = game();
    const w = world([g], { fail: { notice } });
    const out = await invite(w, g, ['u_d', 'u_e']);
    assert.equal(out.ok, true);
    assert.deepEqual(out.invited, ['u_d', 'u_e']);
    assert.deepEqual(w.db.g1.invitedIds, ['u_d', 'u_e']);
    assert.equal(w.calls.notices.length, 2, 'the second is tried though the first failed');
  }
});
