// packages/core/src/game-edit.js — editing a game and deleting it, apart from
// any screen. V1's pages (src/app.js: renderEditGame's submit,
// reflowGroupsBySize, fillFromWaitingList, renderGameView's two buttons,
// handleDelete) still carry their own lines for all of it; the V2 app runs it
// from here. So this file keeps V1's own lines as they stood on 2026-12-07 —
// who may and until when, what the form holds when it opens, the record after
// a save, the flights dealt again, the lines the players are sent, what is
// asked of the club and written on the booking's log — and checks the shared
// rules against them. Nothing here touches a database or the club's booking
// system: both are stand-ins that only write down what they were asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canEditGame, canDeleteGame, visibilityOf, heldBooking, reflowRoster, EDIT_SIZE_MAX,
  editVerdict, editGame, deleteVerdict, deleteGame, retryCancel,
} from '../packages/core/src/game-edit.js';
import { APP_CONFIG } from '../packages/core/src/config.js';
import { AUDIENCE_FOLLOWERS, canSeeGame, isFollowersOnly, userCommunityIds } from '../packages/core/src/game-list.js';
import { FORMATS, gameFormat, gameUntouched } from '../packages/core/src/game-formats.js';
import { bookingPlayer, bookingState, logEntry } from '../packages/core/src/booking-sync.js';
import { memberName } from '../packages/core/src/member-record.js';
import { ensureArray, ensureGroups } from '../packages/core/src/game-time.js';

// ---- V1's own lines, as src/app.js and src/store.js had them on 2026-12-07 ----

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const displayUsername = (user) => (user ? esc(user.username || user.name || '-') : '-');

/** renderGameView: `isPast` (teed off) and `isReadOnly` (an hour after that). */
const v1Start = (game) => new Date(`${game.date}T${(game.time || '00:00').padStart(5, '0')}`).getTime();
const v1IsPast = (game, now) => !isNaN(v1Start(game)) && v1Start(game) < now;
const v1IsReadOnly = (game, now) => !isNaN(v1Start(game)) && (v1Start(game) + (1 * 60 * 60 * 1000)) < now;

/** renderGameView: the Edit link, and the Delete button beside it. */
const v1EditLink = (game, currentUser, now) =>
  !v1IsReadOnly(game, now) && !!(currentUser && (game.createdBy === currentUser.id || currentUser.role === 'admin'));
function v1DeleteButton(game, currentUser, now) {
  const isCreator = currentUser && game.createdBy === currentUser.id;
  const isAdmin = currentUser?.role === 'admin';
  const isPast = v1IsPast(game, now);
  const adminTidy = isAdmin && isPast && gameUntouched(game);
  return !!((!isPast || adminTidy) && (isCreator || isAdmin));
}

/** renderEditGame: which of the form's «who sees it» choices is ticked when it opens. */
function v1CurrentVisibility(game, currentUser) {
  const myCommunities = userCommunityIds(currentUser);
  const savedTargetCommunities = Array.isArray(game.targetCommunities) ? game.targetCommunities : [];
  const followersOnly = isFollowersOnly(game);
  return game.isPrivate ? 'private'
    : savedTargetCommunities.length > 0 && savedTargetCommunities.length === myCommunities.length && savedTargetCommunities.every(id => myCommunities.includes(id)) ? 'my-circles'
    : savedTargetCommunities.length > 0 ? 'selected-circles'
    : followersOnly ? 'followers'
    : 'public';
}

/** renderEditGame: what each field of the form holds when it opens on a game. */
function v1Form(game, currentUser) {
  const [hour, min] = (game.time ? game.time.split(':') : ['08', '00']).map(v => String(v).padStart(2, '0'));
  const myCommunities = userCommunityIds(currentUser);
  const savedTargetCommunities = Array.isArray(game.targetCommunities) ? game.targetCommunities : [];
  return {
    date: game.date, hour, min,
    location: game.location,
    groupSize: String(game.groupSize || APP_CONFIG.defaultGroupSize),
    format: gameFormat(game),
    // The chip that is lit: «normal» unless the game says 9/9.
    mode: (game.scoreMode || 'normal') === 'normal' ? 'normal' : game.scoreMode === 'comp' ? 'comp' : null,
    rating: String(game.course?.rating ?? ''), slope: String(game.course?.slope ?? ''), par: String(game.course?.par ?? ''),
    tee: game.course?.tee || null,
    description: game.description || '',
    visibility: v1CurrentVisibility(game, currentUser),
    // The circles ticked when the panel opens: the game's, of the editor's own.
    selectedCommunities: (savedTargetCommunities.length > 0 ? savedTargetCommunities : myCommunities).filter(id => myCommunities.includes(id)),
  };
}

function v1Reflow(game) {
  const groupSize = Number(game.groupSize) || APP_CONFIG.defaultGroupSize;
  const players = ensureGroups(game.groups).flatMap(grp => Array.isArray(grp) ? grp : Object.values(grp || {}));
  const groups = [];
  for (let i = 0; i < players.length; i += groupSize) {
    groups.push(players.slice(i, i + groupSize));
  }
  game.groups = groups.length ? groups : [[]];
  game.waitingList = ensureArray(game.waitingList);
}
function v1Fill(game) {
  const waitingList = game.waitingList || [];
  for (let i = 0; i < game.groups.length; i++) {
    while (game.groups[i].length < game.groupSize && waitingList.length > 0) {
      game.groups[i].push(waitingList.shift());
    }
  }
  game.waitingList = waitingList;
}

/**
 * renderEditGame: the form's submit, on the page's own copy of the game.
 * `written` is what store.saveGame sends: the whole record but for the
 * scoring branches and the booking log.
 */
function v1Submit(pageGame, form, currentUser, now, confirmed = true) {
  const game = clone(pageGame);
  const followersOnly = isFollowersOnly(game);
  const date = form.date;
  const hour = form.hour;
  const min = form.min;
  const groupSize = Number(form.groupSize);

  const selectedTime = new Date(`${date}T${hour}:${min}`).getTime();
  if (selectedTime < now) return { refused: 'past' };

  const oldDate = game.date;
  const oldTime = game.time;
  const oldLocation = game.location;
  const oldGroupSize = game.groupSize;
  const oldDescription = game.description;
  const oldIsPrivate = game.isPrivate;
  const oldAudience = game.audience || null;

  const editVisibility = form.visibility || 'public';
  const editIsPrivate = editVisibility === 'private';
  const editTargetCommunities = editVisibility === 'my-circles' ? userCommunityIds(currentUser)
    : editVisibility === 'selected-circles' ? form.selectedCommunities
    : [];
  if ((editVisibility === 'my-circles' || editVisibility === 'selected-circles') && editTargetCommunities.length === 0) return { refused: 'circle' };

  game.date = date;
  game.time = hour + ':' + min;
  game.location = form.location.trim();
  game.groupSize = groupSize;
  game.isPrivate = editIsPrivate;
  game.targetCommunities = editTargetCommunities;
  if (followersOnly) game.audience = editVisibility === 'followers' ? AUDIENCE_FOLLOWERS : null;
  v1Reflow(game);
  v1Fill(game);
  game.description = form.description.trim();
  const chosenFormat = form.format || 'stroke';
  if (chosenFormat !== gameFormat(game)) game.format = chosenFormat;
  game.scoreMode = chosenFormat === 'stroke' ? (form.mode || 'normal') : 'normal';
  {
    const rating = parseFloat(form.rating);
    const slope = parseInt(form.slope, 10);
    const par = parseInt(form.par, 10);
    const tee = form.tee || null;
    game.course = rating && slope && par ? { name: game.location, rating, slope, par, tee } : null;
  }

  const changes = [];
  if (oldDate !== game.date) changes.push(`Огноо: ${oldDate} → ${game.date}`);
  if (oldTime !== game.time) changes.push(`Цаг: ${oldTime} → ${game.time}`);
  if (oldLocation !== game.location) changes.push(`Байршил: ${oldLocation} → ${game.location}`);
  if (oldGroupSize !== game.groupSize) changes.push(`Тоглогч: ${oldGroupSize} → ${game.groupSize}`);
  if (oldDescription !== game.description) changes.push('Тайлбар өөрчлөгдлөө');
  if (oldIsPrivate !== game.isPrivate || oldAudience !== (game.audience || null)) changes.push(`Харагдах хүрээ өөрчлөгдлөө`);

  const bookingAffected = game.bookingCode && (oldDate !== game.date || oldTime !== game.time || oldLocation !== game.location);
  if (bookingAffected && !confirmed) return { refused: 'booking' };

  const { scores, scoreAudit, hcp, pairing, holeOverrides, teamScores, bookingLog, ...written } = game;

  let notice = null;
  let tell = [];
  if (changes.length > 0) {
    notice = {
      type: 'game_updated',
      from: displayUsername(currentUser),
      changes: changes.join(', '),
      gameId: game.id,
      gameDate: game.date,
      gameTime: game.time,
      gameLocation: game.location,
    };
    const joinedIds = ensureGroups(game.groups)
      .flatMap(grp => ensureArray(grp))
      .concat(ensureArray(game.waitingList))
      .map(p => p?.id)
      .filter(id => id && id !== currentUser.id);
    tell = [...new Set(joinedIds)];
  }
  return { written, changes, bookingAffected: !!bookingAffected, notice, tell };
}

/**
 * handleDelete, with the store and the club as stand-ins: what is asked of
 * each, in order. `cancel` says how the club answers.
 */
async function v1Delete(game, currentUser, now, cancel = async () => ({})) {
  const calls = [];
  const past = v1IsPast(game, now);
  if (past && !(currentUser?.role === 'admin' && gameUntouched(game))) return { refused: 'cannotDeletePast', calls };

  const joinedIds = [...new Set(
    ensureGroups(game.groups).flatMap(grp => ensureArray(grp))
      .concat(ensureArray(game.waitingList))
      .map(p => p?.id)
      .filter(id => id && id !== currentUser.id),
  )];

  if (game.bookingId) {
    try {
      calls.push(['cancelBooking', game.id]);
      await cancel(game.id);
      calls.push(['markBookingCancelled', game.id]);
      calls.push(['appendLog', game.id, logEntry('cancel_ok', { at: now, by: currentUser.id })]);
    } catch (err) {
      calls.push(['saveBookingState', game.id, { status: 'cancel_failed' }]);
      calls.push(['appendLog', game.id, logEntry('cancel_failed', { at: now, by: currentUser.id, error: String(err?.message || err), httpStatus: err?.status ?? null })]);
    }
  }

  calls.push(['deleteGame', game.id]);

  if (joinedIds.length > 0) {
    const notifPayload = {
      type: 'game_deleted',
      from: displayUsername(currentUser),
      gameId: game.id,
      gameDate: game.date,
      gameTime: game.time,
      gameLocation: game.location,
    };
    joinedIds.forEach(uid => calls.push(['sendNotice', uid, notifPayload]));
  }
  return { calls };
}

// ---- The members and the games ----

const clone = (v) => JSON.parse(JSON.stringify(v));
const NOW = new Date('2026-12-07T10:00:00').getTime();
/** When the test database marks a game deleted: after the delete was asked, as when the club was waited for. */
const MARKED_AT = NOW + 61000;
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const SKY = 'Sky Resort Golf Club';
const CHINGGIS = 'Chinggis Khaan Golf Course';

const org = { id: 'u_org', username: 'Enkhbat', firstName: 'Энхбат', lastName: 'Дорж', role: 'user', status: 'active', phone: '88001122' };
const admin = { id: 'u_adm', username: 'Admin', firstName: 'Админ', role: 'admin', status: 'active', phone: '70001000' };
const other = { id: 'u_x', username: 'Other', firstName: 'Өөр', role: 'user', status: 'active' };
const PEOPLE = {
  u_org: org, u_adm: admin, u_x: other,
  u_b: { id: 'u_b', username: 'Bold', firstName: 'Болд', lastName: "О'Нил", phone: '95556677' },
  u_c: { id: 'u_c', username: 'Saraa', fullName: 'Сараа' },
  u_d: { id: 'u_d', username: 'Dulmaa', firstName: 'Дулмаа', lastName: 'Ган', phone: '99112233' },
  u_e: { id: 'u_e', username: 'Erdene', firstName: 'Эрдэнэ', phone: '91110000' },
  u_w: { id: 'u_w', username: 'Waiter', firstName: 'Хүлээгч', phone: '90001111' },
  u_w2: { id: 'u_w2', username: 'Second', firstName: 'Хоёр', phone: '90002222' },
};
const entry = (id, joinedAt = 1) => ({ id, name: esc(memberName(PEOPLE[id]) || '-'), joinedAt });

/** A game as V2's wizard and V1's create page both save one: every field an edit touches is on it. */
const game = (more = {}) => ({
  id: 'g1', createdBy: 'u_org', creatorName: 'Enkhbat', date: '2026-12-08', time: '10:10', location: SKY,
  description: 'Шотган', groupSize: 4, holes: 'full18', format: 'stroke', scoreMode: 'comp', status: 'open',
  isPrivate: false, createdAt: 1,
  course: { name: SKY, rating: 69.4, slope: 127, par: 72, tee: 'white' },
  groups: [[entry('u_org'), entry('u_b'), entry('u_c')]], waitingList: [],
  ...more,
});
const booked = (more = {}) => game({ bookingId: 6201, bookingCode: 'R4B7Q', bookingSlotId: 'slot-1010', booking: { status: 'confirmed', source: 'app' }, ...more });
/** A game that starts `minutes` from NOW (negative: it has teed off). */
function startingIn(minutes, more = {}) {
  const d = new Date(NOW + minutes * MIN);
  const pad = (n) => String(n).padStart(2, '0');
  return game({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, ...more });
}

/** What the database keeps of a record: no null, no empty list and no empty map. */
function kept(value) {
  if (Array.isArray(value)) {
    const list = value.map(kept);
    return list.length && list.some(v => v !== undefined) ? list : undefined;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const w = kept(v);
      if (w !== undefined) out[k] = w;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return value === null || value === undefined ? undefined : value;
}
const stored = (record) => kept(record) || {};
/** The game after V1's save, and after this file's: what the database holds then. */
const afterV1 = (g, submit) => stored({ ...g, ...submit.written });
const afterEdit = (g, verdict) => stored({ ...g, ...verdict.fields });

/** A stand-in database and club that write down what they are asked. */
function world(games, { club = {}, beforeChange = null, failNotice = false, failState = false } = {}) {
  const db = { games: Object.fromEntries(games.map(g => [g.id, stored(g)])) };
  const calls = [];
  const io = {
    loadGame: async (id) => {
      calls.push(['loadGame', id]);
      const g = db.games[id];
      return g && g.status !== 'deleted' ? clone(g) : null;
    },
    changeGame: async (id, change) => {
      calls.push(['changeGame', id]);
      if (beforeChange) { const fn = beforeChange; beforeChange = null; fn(db); }
      const cur = db.games[id];
      if (!cur) return null;
      const fields = change(clone(cur));
      assert.notEqual(fields, undefined, 'a change answers with the fields to write, or with null');
      if (!fields) return null;
      db.games[id] = stored({ ...cur, ...fields });
      return clone(db.games[id]);
    },
    bookingPeople: async (ids) => {
      calls.push(['bookingPeople', ids]);
      return Object.fromEntries(ids.filter(id => PEOPLE[id]).map(id => [id, PEOPLE[id]]));
    },
    syncPlayers: async (id, players) => {
      calls.push(['syncPlayers', id, players]);
      if (club.sync) return club.sync(id, players);
      return {};
    },
    appendLog: async (id, line) => {
      calls.push(['appendLog', id, line]);
      const g = db.games[id];
      if (g) { g.bookingLog = g.bookingLog || {}; g.bookingLog[`l${String(Object.keys(g.bookingLog).length).padStart(3, '0')}`] = line; }
    },
    sendNotice: async (memberId, notice) => {
      calls.push(['sendNotice', memberId, notice]);
      if (failNotice) throw new Error('refused');
    },
    cancelBooking: async (id) => {
      calls.push(['cancelBooking', id]);
      if (club.cancel) return club.cancel(id);
      return {};
    },
    markBookingCancelled: async (id) => {
      calls.push(['markBookingCancelled', id]);
      if (db.games[id]) db.games[id].bookingCancelled = true;
    },
    saveBookingState: (id, partial) => {
      calls.push(['saveBookingState', id, partial]);
      if (failState) throw new Error('refused');
      if (db.games[id]) db.games[id].booking = { ...(db.games[id].booking || {}), ...partial };
      return Promise.resolve();
    },
    markDeleted: async (id, ...more) => {
      calls.push(['markDeleted', id, ...more]);
      if (club.beforeDelete) club.beforeDelete(db);
      const cur = db.games[id];
      if (!cur || cur.status === 'deleted') return null;
      db.games[id] = { ...cur, status: 'deleted', deletedAt: MARKED_AT };
      return clone(db.games[id]);
    },
  };
  const named = (name) => calls.filter(c => c[0] === name);
  return { db, io, calls, named };
}
/** Let what was started and not waited for finish. */
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const refusal = (status, message = 'refused') => Object.assign(new Error(message), { status });

// ---- Who may, and until when ----

test('the pencil is V1\'s Edit link: the organiser or an admin, until an hour after the tee time', () => {
  const games = [startingIn(24 * 60), startingIn(1), startingIn(0), startingIn(-1), startingIn(-59), startingIn(-60), startingIn(-61), startingIn(-3 * 24 * 60), game({ date: 'soon', time: '' })];
  for (const g of games) {
    for (const viewer of [org, admin, other, null]) {
      assert.equal(canEditGame(g, viewer, NOW), v1EditLink(g, viewer, NOW), `${g.date} ${g.time} · ${viewer?.id}`);
    }
  }
  assert.equal(canEditGame(startingIn(-59), org, NOW), true);
  assert.equal(canEditGame(startingIn(-60), org, NOW), true, 'the hour itself is still open');
  assert.equal(canEditGame(startingIn(-61), org, NOW), false);
  assert.equal(canEditGame(startingIn(-61), admin, NOW), false, 'closed to an admin too, as the link is');
  assert.equal(canEditGame(game({ status: 'deleted' }), org, NOW), false);
  assert.equal(canEditGame(null, org, NOW), false);
});

test('deleting is V1\'s Delete button: before the tee time, and after it an admin\'s for a game nobody scored', () => {
  const scored = { scores: { u_b: { holes: { 1: 5 } } } };
  const conceded = { holeOverrides: { 'u_org+u_b': { 3: 'u_b' } } };
  const games = [
    startingIn(24 * 60), startingIn(1), startingIn(0), startingIn(-1), startingIn(-61), startingIn(-3 * 24 * 60),
    startingIn(60, scored), startingIn(-30, scored), startingIn(-30, conceded), startingIn(-30, { finishedAt: NOW - MIN }),
    game({ date: 'soon', time: '' }),
  ];
  for (const g of games) {
    for (const viewer of [org, admin, other, null]) {
      assert.equal(canDeleteGame(g, viewer, NOW), v1DeleteButton(g, viewer, NOW), `${g.date} ${g.time} · ${viewer?.id}`);
    }
  }
  assert.equal(deleteVerdict(startingIn(0), org, NOW).ok, true, 'at the tee time itself it has not teed off yet');
  assert.deepEqual(deleteVerdict(startingIn(-1), org, NOW), { ok: false, why: 'played' });
  assert.deepEqual(deleteVerdict(startingIn(-30, scored), admin, NOW), { ok: false, why: 'played' });
  assert.deepEqual(deleteVerdict(startingIn(-30, conceded), admin, NOW), { ok: false, why: 'played' }, 'a conceded hole is somebody\'s round too');
  assert.deepEqual(deleteVerdict(startingIn(60), other, NOW), { ok: false, why: 'denied' });
  assert.deepEqual(deleteVerdict(game({ status: 'deleted' }), org, NOW), { ok: false, why: 'gone' });
  const tidy = deleteVerdict(startingIn(-3 * 24 * 60), admin, NOW);
  assert.equal(tidy.ok && tidy.past, true);
});

test('what a delete takes with it: the booking the club still holds, and everyone else in the game', () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_b')], [entry('u_c')]], waitingList: [entry('u_w'), entry('u_b')] });
  assert.deepEqual(deleteVerdict(g, org, NOW), { ok: true, past: false, cancels: true, tells: ['u_b', 'u_c', 'u_w'] });
  assert.deepEqual(deleteVerdict(g, admin, NOW), { ok: true, past: false, cancels: true, tells: ['u_org', 'u_b', 'u_c', 'u_w'] });
  assert.equal(deleteVerdict(booked({ bookingCancelled: true }), org, NOW).cancels, false);
  assert.equal(deleteVerdict(game(), org, NOW).cancels, false);
  assert.equal(deleteVerdict(game({ bookingCode: 'R4B7Q' }), org, NOW).cancels, false, 'the club cancels by the booking\'s id: a code alone is nothing to cancel by');
});

// ---- What a game is, as an edit sees it ----

test('who may see a game is read in the order V1\'s form reads it', () => {
  const member = { ...org, communities: ['eagle', 'jci'] };
  const cases = [
    game(),
    game({ isPrivate: true }),
    game({ audience: AUDIENCE_FOLLOWERS }),
    game({ targetCommunities: ['eagle'] }),
    game({ targetCommunities: ['eagle', 'jci'] }),
    game({ isPrivate: true, targetCommunities: ['eagle'], audience: AUDIENCE_FOLLOWERS }),
    game({ targetCommunities: ['eagle'], audience: AUDIENCE_FOLLOWERS }),
    game({ isPrivate: true, audience: AUDIENCE_FOLLOWERS }),
  ];
  const oneWord = { private: 'private', 'my-circles': 'circles', 'selected-circles': 'circles', followers: 'followers', public: 'public' };
  for (const g of cases) assert.equal(visibilityOf(g), oneWord[v1CurrentVisibility(g, member)], JSON.stringify([g.isPrivate, g.targetCommunities, g.audience]));
});

test('…but the circles are the ones the games list goes by: the older single circle counts, «all» does not', () => {
  // V1's form reads only the list, and shows both of these the other way round.
  const legacy = game({ targetCommunity: 'eagle' });
  assert.equal(v1CurrentVisibility(legacy, org), 'public');
  assert.equal(visibilityOf(legacy), 'circles');
  assert.equal(canSeeGame(legacy, other, {}), false, 'and a member outside the circle is not shown it');
  const open = game({ targetCommunities: ['all'] });
  assert.equal(v1CurrentVisibility(open, org), 'selected-circles');
  assert.equal(visibilityOf(open), 'public');
  assert.equal(canSeeGame(open, other, {}), true);
});

test('a booking the club may still hold: known by its id or its code, and not cancelled', () => {
  assert.equal(heldBooking(booked()), true);
  assert.equal(heldBooking(game({ bookingCode: 'R4B7Q' })), true);
  assert.equal(heldBooking(game({ bookingId: 6201 })), true);
  assert.equal(heldBooking(booked({ bookingCancelled: true })), false);
  assert.equal(heldBooking(game()), false);
  assert.equal(heldBooking(null), false);
});

// ---- The flights dealt again ----

test('the flights are dealt again by V1\'s two steps, whatever shape the database handed the lists back in', () => {
  const six = ['u_org', 'u_b', 'u_c', 'u_d', 'u_e', 'u_x'].map(id => entry(id));
  const rosters = [
    { groups: [six.slice(0, 4)], waitingList: [entry('u_w'), entry('u_w2')] },
    { groups: [six.slice(0, 2), six.slice(2, 4)], waitingList: [entry('u_w')] },
    { groups: [six.slice(0, 3), six.slice(3, 6)], waitingList: [] },
    { groups: [[]], waitingList: [entry('u_w')] },
    { groups: undefined, waitingList: undefined },
    { groups: { 0: [six[0]], 2: [six[1], six[2]] }, waitingList: { 1: entry('u_w') } },
    { groups: [{ 0: six[0], 1: six[1] }, [six[2]]], waitingList: [] },
  ];
  for (const roster of rosters) {
    for (let size = 1; size <= 8; size++) {
      const v1 = clone({ ...roster, groupSize: size });
      v1Reflow(v1);
      v1Fill(v1);
      const dealt = reflowRoster(clone({ ...roster, groupSize: 4 }), size);
      assert.deepEqual(dealt.groups, v1.groups, `${JSON.stringify(roster.groups)} → ${size}`);
      assert.deepEqual(dealt.waitingList, v1.waitingList);
    }
  }
});

test('…and say who came off the waiting list, in the order they waited', () => {
  const g = game({ groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]], waitingList: [entry('u_w'), entry('u_w2'), entry('u_e')] });
  const wider = reflowRoster(g, 6);
  assert.deepEqual(wider.groups.map(grp => grp.map(p => p.id)), [['u_org', 'u_b', 'u_c', 'u_d', 'u_w', 'u_w2']]);
  assert.deepEqual(wider.promoted.map(p => p.id), ['u_w', 'u_w2']);
  assert.deepEqual(wider.waitingList.map(p => p.id), ['u_e']);
  // Smaller flights seat nobody new: no flight is made for those who wait.
  const smaller = reflowRoster(g, 2);
  assert.deepEqual(smaller.groups.map(grp => grp.map(p => p.id)), [['u_org', 'u_b'], ['u_c', 'u_d']]);
  assert.deepEqual(smaller.promoted, []);
  assert.equal(smaller.waitingList.length, 3);
  assert.deepEqual(g.groups[0].length, 4, 'the game itself is left as it was');
});

// ---- The record after a save, against V1's ----

/** One change made on V1's form and the same one asked of the shared rule: the same record, the same lines. */
function sameAsV1(g, viewer, formChange, patch, label) {
  const form = { ...v1Form(g, viewer), ...formChange };
  const v1 = v1Submit(g, form, viewer, NOW);
  const mine = editVerdict(g, viewer, patch, NOW);
  assert.equal(mine.ok, true, label);
  assert.deepEqual(afterEdit(g, mine), afterV1(g, v1), label);
  assert.deepEqual(mine.changes, v1.changes, label);
  return { v1, mine };
}

test('a form opened and saved untouched changes nothing in V1 — and here nothing is written at all', () => {
  for (const g of [game(), booked(), game({ format: 'match', scoreMode: 'normal' }), game({ audience: AUDIENCE_FOLLOWERS }), game({ isPrivate: true })]) {
    const v1 = v1Submit(g, v1Form(g, org), org, NOW);
    assert.deepEqual(afterV1(g, v1), stored(g));
    assert.deepEqual(v1.changes, []);
    const mine = editVerdict(g, org, {}, NOW);
    assert.deepEqual(mine, { ok: true, nothing: true, fields: {}, changed: [], changes: [], promoted: [], bookingAffected: false });
  }
});

test('each field changed by itself leaves the record V1 leaves, and sends the line V1 sends', () => {
  const g = game();
  let out = sameAsV1(g, org, { date: '2026-12-09' }, { date: '2026-12-09' }, 'date');
  assert.deepEqual(out.mine.changes, ['Огноо: 2026-12-08 → 2026-12-09']);
  assert.deepEqual(out.mine.changed, ['date']);

  out = sameAsV1(g, org, { hour: '14', min: '30' }, { time: '14:30' }, 'time');
  assert.deepEqual(out.mine.changes, ['Цаг: 10:10 → 14:30']);

  out = sameAsV1(g, org, { description: '  Шотган, 9:30-д цуглана ' }, { description: '  Шотган, 9:30-д цуглана ' }, 'notes');
  assert.deepEqual(out.mine.changes, ['Тайлбар өөрчлөгдлөө']);
  assert.equal(out.mine.fields.description, 'Шотган, 9:30-д цуглана');

  out = sameAsV1(g, org, { description: '' }, { description: '' }, 'notes taken off');
  assert.deepEqual(out.mine.changes, ['Тайлбар өөрчлөгдлөө']);
  assert.equal(afterEdit(g, out.mine).description, '', 'an empty note is an empty string in the record, as V1 leaves it and as a new game has it');

  out = sameAsV1(g, org, { format: 'stableford' }, { format: 'stableford' }, 'format');
  assert.deepEqual(out.mine.changes, [], 'nobody is told of a format');
  assert.deepEqual(out.mine.fields, { format: 'stableford', scoreMode: 'normal' }, '9/9 is stroke play\'s');
  assert.deepEqual(out.mine.changed, ['format', 'scoreMode']);

  out = sameAsV1(g, org, { mode: 'normal' }, { scoreMode: 'normal' }, 'scoring');
  assert.deepEqual(out.mine.fields, { scoreMode: 'normal' });
  assert.deepEqual(out.mine.changes, []);

  out = sameAsV1(g, org, { rating: '71.4', slope: '131', par: '72', tee: 'blue' }, { course: { rating: '71.4', slope: '131', par: '72', tee: 'blue' } }, 'tee');
  assert.deepEqual(out.mine.fields, { course: { name: SKY, rating: 71.4, slope: 131, par: 72, tee: 'blue' } });
  assert.deepEqual(out.mine.changes, []);

  out = sameAsV1(g, org, { rating: '70.1', slope: '125', par: '72', tee: null }, { course: { rating: '70.1', slope: '125', par: '72', tee: null } }, 'numbers typed by hand');
  assert.equal(out.mine.fields.course.tee, null);

  out = sameAsV1(g, org, { rating: '', slope: '', par: '', tee: null }, { course: null }, 'tee taken off');
  assert.deepEqual(out.mine.fields, { course: null });
  out = sameAsV1(g, org, { rating: '70.1', slope: '', par: '72', tee: null }, { course: { rating: '70.1', slope: '', par: '72', tee: null } }, 'two numbers of three');
  assert.deepEqual(out.mine.fields, { course: null }, 'whole or not at all');
  out = sameAsV1(g, org, { rating: '', slope: '125', par: '72', tee: null }, { course: { rating: '', slope: '125', par: '72', tee: null } }, 'no rating');
  assert.deepEqual(out.mine.fields, { course: null });
  out = sameAsV1(g, org, { rating: '70.1', slope: '125', par: '', tee: null }, { course: { rating: '70.1', slope: '125', par: '', tee: null } }, 'no par');
  assert.deepEqual(out.mine.fields, { course: null });
  // The slope and the par are whole numbers, as V1's form reads them.
  out = sameAsV1(g, org, { rating: '70.1', slope: '125.7', par: '72.9', tee: null }, { course: { rating: '70.1', slope: '125.7', par: '72.9', tee: null } }, 'typed with a fraction');
  assert.deepEqual(out.mine.fields.course, { name: SKY, rating: 70.1, slope: 125, par: 72, tee: null });
  // No tee named, or an empty one: the record says null, never «undefined» (which the database refuses).
  assert.equal(editVerdict(g, org, { course: { rating: 70.1, slope: 125, par: 72 } }, NOW).fields.course.tee, null);
  assert.equal(editVerdict(g, org, { course: { rating: 70.1, slope: 125, par: 72, tee: '' } }, NOW).fields.course.tee, null);
});

test('the course record is written when any one part of it differs, and not when none does', () => {
  const g = game();
  const white = { rating: 69.4, slope: 127, par: 72, tee: 'white' };
  assert.equal(editVerdict(g, org, { course: white }, NOW).nothing, true, 'the same tee again');
  assert.equal(editVerdict(g, org, { course: { rating: '69.4', slope: '127', par: '72', tee: 'white' } }, NOW).nothing, true, 'as a form holds it');
  for (const [part, value] of [['rating', 69.5], ['slope', 128], ['par', 71], ['tee', 'blue'], ['tee', null]]) {
    const out = editVerdict(g, org, { course: { ...white, [part]: value } }, NOW);
    assert.deepEqual(out.changed, ['course'], part);
    assert.deepEqual(out.fields.course, { name: SKY, ...white, [part]: value }, part);
  }
  // Numbers typed by hand are stored with no tee at all (the database keeps no null): the same numbers again are no change.
  const typed = game({ course: { name: SKY, rating: 70.1, slope: 125, par: 72 } });
  assert.equal(editVerdict(typed, org, { course: { rating: 70.1, slope: 125, par: 72, tee: null } }, NOW).nothing, true);
  assert.equal(editVerdict(typed, org, { course: { rating: 70.1, slope: 125, par: 72, tee: '' } }, NOW).nothing, true);
  // A record that names another course than the game is played on is put right when it is said anew — V1 writes the name on every save.
  const misnamed = game({ course: { name: CHINGGIS, ...white } });
  const named = editVerdict(misnamed, org, { course: white }, NOW);
  assert.deepEqual(named.fields, { course: { name: SKY, ...white } });
  assert.deepEqual(afterEdit(misnamed, named), afterV1(misnamed, v1Submit(misnamed, v1Form(misnamed, org), org, NOW)));
  // No record, and none asked for: nothing.
  assert.equal(editVerdict(game({ course: undefined }), org, { course: null }, NOW).nothing, true);
  assert.equal(editVerdict(game({ course: undefined }), org, { course: { rating: '', slope: '', par: '' } }, NOW).nothing, true);
});

test('every format, from stroke play and back to it', () => {
  for (const format of FORMATS) {
    sameAsV1(game(), org, { format }, { format }, `stroke → ${format}`);
    const from = game({ format, scoreMode: format === 'stroke' ? 'comp' : 'normal' });
    sameAsV1(from, org, { format: 'stroke' }, { format: 'stroke' }, `${format} → stroke`);
    sameAsV1(from, org, { format: 'stroke', mode: 'comp' }, { format: 'stroke', scoreMode: 'comp' }, `${format} → stroke 9/9`);
  }
  // 9/9 asked for a format that is not stroke play is not kept.
  assert.deepEqual(editVerdict(game(), org, { format: 'match', scoreMode: 'comp' }, NOW).fields, { format: 'match', scoreMode: 'normal' });
  // A game from before the field existed reads as stroke play, scored the plain way.
  const old = game({ format: undefined, scoreMode: undefined });
  assert.equal(editVerdict(old, org, { format: 'stroke', scoreMode: 'normal' }, NOW).nothing, true);
  assert.deepEqual(editVerdict(old, org, { scoreMode: 'comp' }, NOW).fields, { scoreMode: 'comp' });
});

test('a new flight size deals the players again, as V1 does, and V1\'s line says from what to what', () => {
  const six = ['u_org', 'u_b', 'u_c', 'u_d'].map(id => entry(id));
  const g = game({ groups: [six], waitingList: [entry('u_w'), entry('u_w2')] });
  let out = sameAsV1(g, org, { groupSize: '2' }, { groupSize: 2 }, 'smaller');
  assert.deepEqual(out.mine.changes, ['Тоглогч: 4 → 2']);
  assert.deepEqual(out.mine.fields.groups.map(grp => grp.map(p => p.id)), [['u_org', 'u_b'], ['u_c', 'u_d']]);
  assert.deepEqual(out.mine.promoted, []);

  out = sameAsV1(g, org, { groupSize: '5' }, { groupSize: 5 }, 'larger');
  assert.deepEqual(out.mine.fields.groups.map(grp => grp.map(p => p.id)), [['u_org', 'u_b', 'u_c', 'u_d', 'u_w']]);
  assert.deepEqual(out.mine.fields.waitingList.map(p => p.id), ['u_w2']);
  assert.deepEqual(out.mine.promoted, ['u_w']);

  out = sameAsV1(g, org, { groupSize: '1' }, { groupSize: 1 }, 'the smallest: a game made for one has flights of one');
  assert.deepEqual(out.mine.fields.groups.map(grp => grp.map(p => p.id)), [['u_org'], ['u_b'], ['u_c'], ['u_d']]);

  out = sameAsV1(g, org, { groupSize: '8' }, { groupSize: 8 }, 'the largest');
  assert.deepEqual(afterEdit(g, out.mine).waitingList, undefined, 'nobody waits any more');
  assert.deepEqual(out.mine.promoted, ['u_w', 'u_w2']);
  assert.equal(EDIT_SIZE_MAX, APP_CONFIG.maxGroupSize);
});

test('a game moved to another day, time and course at once: the lines in V1\'s order', () => {
  const g = game({ course: undefined });
  const { mine } = sameAsV1(
    g, org,
    { date: '2026-12-10', hour: '07', min: '00', location: CHINGGIS, groupSize: '3', description: 'Өөр талбай' },
    { date: '2026-12-10', time: '07:00', location: CHINGGIS, groupSize: 3, description: 'Өөр талбай' },
    'moved',
  );
  assert.deepEqual(mine.changes, [
    'Огноо: 2026-12-08 → 2026-12-10', 'Цаг: 10:10 → 07:00', `Байршил: ${SKY} → ${CHINGGIS}`, 'Тоглогч: 4 → 3', 'Тайлбар өөрчлөгдлөө',
  ]);
  assert.deepEqual(mine.changed, ['date', 'time', 'location', 'groupSize', 'description']);
});

test('who may see the game: everyone or the followers, and V1\'s line when it changes', () => {
  let out = sameAsV1(game({ isPrivate: true }), org, { visibility: 'public' }, { visibility: 'public' }, 'invited only → everyone');
  assert.deepEqual(out.mine.changes, ['Харагдах хүрээ өөрчлөгдлөө']);
  assert.equal(visibilityOf(afterEdit(game({ isPrivate: true }), out.mine)), 'public');

  const followers = game({ audience: AUDIENCE_FOLLOWERS });
  out = sameAsV1(followers, org, { visibility: 'public' }, { visibility: 'public' }, 'followers → everyone');
  assert.deepEqual(out.mine.changes, ['Харагдах хүрээ өөрчлөгдлөө']);
  assert.equal(afterEdit(followers, out.mine).audience, undefined, 'only a followers\' game carries the field');

  const both = game({ isPrivate: true, audience: AUDIENCE_FOLLOWERS });
  out = sameAsV1(both, org, { visibility: 'followers' }, { visibility: 'followers' }, 'invited only → followers');
  assert.equal(visibilityOf(afterEdit(both, out.mine)), 'followers');

  // V1's form has no «followers» to choose on a game that is not one already; the app has, on every game.
  const toFollowers = editVerdict(game(), org, { visibility: 'followers' }, NOW);
  assert.deepEqual(toFollowers.fields, { isPrivate: false, targetCommunities: [], targetCommunity: null, audience: AUDIENCE_FOLLOWERS });
  assert.deepEqual(toFollowers.changes, ['Харагдах хүрээ өөрчлөгдлөө']);
  assert.equal(visibilityOf(afterEdit(game(), toFollowers)), 'followers');
  // The same audience again is no change.
  assert.equal(editVerdict(followers, org, { visibility: 'followers' }, NOW).nothing, true);
  assert.equal(editVerdict(game(), org, { visibility: 'public' }, NOW).nothing, true);

  // The invited only (the owner's word of 2026-12-20): V1's own «Зөвхөн урьсан», the same record V1's form writes.
  out = sameAsV1(game(), org, { visibility: 'private' }, { visibility: 'private' }, 'everyone → invited only');
  assert.deepEqual(out.mine.changes, ['Харагдах хүрээ өөрчлөгдлөө']);
  const shut = afterEdit(game(), out.mine);
  assert.equal(visibilityOf(shut), 'private');
  assert.equal(canSeeGame(shut, other, {}), false, 'a member not in it and not invited no longer sees it');
  assert.equal(canSeeGame({ ...shut, invitedIds: [other.id] }, other, {}), true, 'an invited member does');
  out = sameAsV1(followers, org, { visibility: 'private' }, { visibility: 'private' }, 'followers → invited only');
  assert.equal(visibilityOf(afterEdit(followers, out.mine)), 'private');
  assert.equal(afterEdit(followers, out.mine).audience, undefined);
  assert.equal(editVerdict(game({ isPrivate: true }), org, { visibility: 'private' }, NOW).nothing, true);
});

test('a game for circles set to everyone loses its circles — the older single one too — and the players are told', () => {
  const member = { ...org, communities: ['eagle'] };
  const circles = game({ targetCommunities: ['eagle'] });
  const v1 = v1Submit(circles, { ...v1Form(circles, member), visibility: 'public' }, member, NOW);
  const mine = editVerdict(circles, member, { visibility: 'public' }, NOW);
  assert.deepEqual(afterEdit(circles, mine), afterV1(circles, v1), 'the same record');
  assert.deepEqual(v1.changes, [], 'V1 does not count a change of circles');
  assert.deepEqual(mine.changes, ['Харагдах хүрээ өөрчлөгдлөө']);

  const legacy = game({ targetCommunity: 'eagle' });
  const after = afterEdit(legacy, editVerdict(legacy, org, { visibility: 'public' }, NOW));
  assert.equal(after.targetCommunity, undefined);
  assert.equal(canSeeGame(after, other, {}), true, 'a member outside the circle sees it now');
  // V1's form shows such a game as open already, and saving it there leaves it closed to them.
  const v1Legacy = afterV1(legacy, v1Submit(legacy, v1Form(legacy, org), org, NOW));
  assert.equal(canSeeGame(v1Legacy, other, {}), false);
});

// ---- Where this is stricter than V1, on purpose ----

test('V1 «changes» what a record never held; here only what differs is a change', () => {
  // No notes, no flight size and no «invited only» on the record: an older game.
  const old = game({ description: undefined, groupSize: undefined, isPrivate: undefined, scoreMode: undefined, course: undefined });
  const v1 = v1Submit(old, v1Form(old, org), org, NOW);
  assert.deepEqual(v1.changes, ['Тоглогч: undefined → 4', 'Тайлбар өөрчлөгдлөө', 'Харагдах хүрээ өөрчлөгдлөө'], 'three lines for a form nobody touched');
  assert.equal(v1.tell.length, 2, 'and both players are sent them');
  assert.equal(editVerdict(old, org, {}, NOW).nothing, true);
  assert.equal(editVerdict(old, org, { groupSize: 4, description: '', visibility: 'public', scoreMode: 'normal', course: null }, NOW).nothing, true);
  assert.deepEqual(editVerdict(old, org, { groupSize: 2 }, NOW).changes, ['Тоглогч: 4 → 2'], 'a size nobody stored reads as four');
  // Notes stored with a space around them: V1's form trims them on any save and tells the players they changed.
  const spaced = game({ description: ' Шотган ' });
  assert.deepEqual(v1Submit(spaced, v1Form(spaced, org), org, NOW).changes, ['Тайлбар өөрчлөгдлөө']);
  assert.equal(editVerdict(spaced, org, { description: 'Шотган' }, NOW).nothing, true);
  assert.equal(editVerdict(spaced, org, { description: ' Шотган ' }, NOW).nothing, true);
});

test('V1 closes every gap between the flights on any save; here they stay unless the size changes', () => {
  const gapped = game({ groups: [[entry('u_org'), entry('u_b')], [entry('u_c'), entry('u_d'), entry('u_e')]] });
  const v1 = v1Submit(gapped, { ...v1Form(gapped, org), description: 'Шинэ' }, org, NOW);
  assert.deepEqual(v1.written.groups.map(grp => grp.map(p => p.id)), [['u_org', 'u_b', 'u_c', 'u_d'], ['u_e']]);
  const mine = editVerdict(gapped, org, { description: 'Шинэ' }, NOW);
  assert.deepEqual(Object.keys(mine.fields), ['description'], 'the roster is not written at all');
  assert.deepEqual(mine.promoted, []);
});

test('a game moved to another course does not keep the first one\'s rating', () => {
  const g = game();
  // V1's form still shows the old numbers after the course is changed, and saves them under the new name.
  const v1 = v1Submit(g, { ...v1Form(g, org), location: CHINGGIS }, org, NOW);
  assert.deepEqual(v1.written.course, { name: CHINGGIS, rating: 69.4, slope: 127, par: 72, tee: 'white' });
  const mine = editVerdict(g, org, { location: CHINGGIS }, NOW);
  assert.deepEqual(mine.fields, { location: CHINGGIS, course: null });
  assert.deepEqual(mine.changed, ['location', 'course']);
  // With the new course's own tee chosen, it is that course's record.
  const withTee = editVerdict(g, org, { location: CHINGGIS, course: { rating: 69.2, slope: 119, par: 72, tee: 'white' } }, NOW);
  assert.deepEqual(withTee.fields.course, { name: CHINGGIS, rating: 69.2, slope: 119, par: 72, tee: 'white' });
  // A game with no course record has none to lose.
  assert.deepEqual(editVerdict(game({ course: undefined }), org, { location: CHINGGIS }, NOW).fields, { location: CHINGGIS });
});

// ---- When it is refused ----

test('a game is not saved with its tee time gone: V1\'s rule, asked of the time it would have', () => {
  const cases = [
    [startingIn(120), {}, { description: 'x' }],
    [startingIn(120), { hour: '09', min: '00', date: '2026-12-07' }, { date: '2026-12-07', time: '09:00' }],
    [startingIn(120), { hour: '10', min: '00', date: '2026-12-07' }, { date: '2026-12-07', time: '10:00' }],
    [startingIn(120), { date: '2026-12-06' }, { date: '2026-12-06' }],
    // Teed off half an hour ago: nothing is saved unless it is moved to a time still to come.
    [startingIn(-30), { description: 'x' }, { description: 'x' }],
    [startingIn(-30), { format: 'match' }, { format: 'match' }],
    [startingIn(-30), { hour: '11', min: '00' }, { time: '11:00' }],
    [startingIn(-30), { date: '2026-12-08' }, { date: '2026-12-08' }],
  ];
  for (const [g, formChange, patch] of cases) {
    const form = { ...v1Form(g, org), ...formChange, description: formChange.description ?? (patch.description ?? v1Form(g, org).description) };
    const v1 = v1Submit(g, form, org, NOW);
    const mine = editVerdict(g, org, patch, NOW);
    assert.equal(!mine.ok && mine.why === 'past', v1.refused === 'past', JSON.stringify(patch));
  }
  assert.deepEqual(editVerdict(startingIn(-30), org, { description: 'x' }, NOW), { ok: false, why: 'past' });
  // A start that cannot be read is not «gone»: V1 lets it through as well.
  assert.equal(editVerdict(game({ date: 'soon' }), org, { description: 'x' }, NOW).ok, true);
});

test('who is refused, and a change that asks for what a game cannot be', () => {
  assert.deepEqual(editVerdict(null, org, { description: 'x' }, NOW), { ok: false, why: 'gone' });
  assert.deepEqual(editVerdict(game({ status: 'deleted' }), org, { description: 'x' }, NOW), { ok: false, why: 'gone' });
  assert.deepEqual(editVerdict(game(), other, { description: 'x' }, NOW), { ok: false, why: 'denied' });
  assert.deepEqual(editVerdict(game(), null, { description: 'x' }, NOW), { ok: false, why: 'denied' });
  assert.deepEqual(editVerdict(startingIn(-61), org, { description: 'x' }, NOW), { ok: false, why: 'locked' });
  assert.deepEqual(editVerdict(startingIn(-61), admin, { time: '18:00' }, NOW), { ok: false, why: 'locked' });
  assert.deepEqual(editVerdict(startingIn(-61), other, { description: 'x' }, NOW), { ok: false, why: 'denied' }, 'whose it is comes before how old it is');
  assert.equal(editVerdict(game(), admin, { description: 'x' }, NOW).ok, true, 'an admin edits another member\'s game');
  const bad = [
    { date: '8 December' }, { date: 20261208 }, { date: ['2026-12-09'] }, { date: '2026-12-09T10:00' }, { date: 'on 2026-12-09' },
    { time: '9:00' }, { time: '25' }, { time: ['11:30'] }, { time: '11:30:00' }, { time: 'at 11:30' }, { location: '   ' }, { location: 5 },
    { groupSize: 0 }, { groupSize: 9 }, { groupSize: 2.5 }, { groupSize: 'many' }, { description: 5 },
    { format: 'best-ball' }, { scoreMode: 'nine' }, { visibility: 'invited' }, { visibility: 'circles' }, { course: 'white' },
  ];
  for (const patch of bad) assert.deepEqual(editVerdict(game(), org, patch, NOW), { ok: false, why: 'invalid' }, JSON.stringify(patch));
  // A field given as nothing is a field left alone.
  assert.equal(editVerdict(game(), org, { date: undefined, time: null, groupSize: undefined }, NOW).nothing, true);
  assert.equal(editVerdict(game(), org, null, NOW).nothing, true);
});

// ---- The club's booking ----

test('a booked game moved: the organiser is asked, as on V1\'s page — but only while the club holds the booking', () => {
  const g = booked();
  for (const [formChange, patch] of [
    [{ date: '2026-12-09' }, { date: '2026-12-09' }],
    [{ hour: '11', min: '00' }, { time: '11:00' }],
    [{ location: CHINGGIS }, { location: CHINGGIS }],
    [{ description: 'x' }, { description: 'x' }],
    [{ groupSize: '2' }, { groupSize: 2 }],
    [{ format: 'match' }, { format: 'match' }],
  ]) {
    const v1 = v1Submit(g, { ...v1Form(g, org), ...formChange }, org, NOW);
    assert.equal(editVerdict(g, org, patch, NOW).bookingAffected, v1.bookingAffected, JSON.stringify(patch));
  }
  assert.equal(v1Submit(g, { ...v1Form(g, org), date: '2026-12-09' }, org, NOW, false).refused, 'booking');
  // V1 asks of any game with a code; a booking the club has cancelled has nothing left to fall out of step.
  const cancelled = booked({ bookingCancelled: true });
  assert.equal(v1Submit(cancelled, { ...v1Form(cancelled, org), date: '2026-12-09' }, org, NOW).bookingAffected, true);
  assert.equal(editVerdict(cancelled, org, { date: '2026-12-09' }, NOW).bookingAffected, false);
  assert.equal(editVerdict(game(), org, { date: '2026-12-09' }, NOW).bookingAffected, false);
  // The code alone is enough to ask, as it is for V1: it is what the clubhouse goes by.
  const coded = game({ bookingCode: 'R4B7Q' });
  assert.equal(v1Submit(coded, { ...v1Form(coded, org), date: '2026-12-09' }, org, NOW).bookingAffected, true);
  assert.equal(editVerdict(coded, org, { date: '2026-12-09' }, NOW).bookingAffected, true);
});

test('nothing is written until the organiser has said they know the club\'s booking stays', async () => {
  const w = world([booked()]);
  const asked = await editGame({ io: w.io, me: org, game: booked(), patch: { time: '11:00' }, now: NOW });
  assert.deepEqual(asked, { ok: false, why: 'askBooking' });
  assert.deepEqual(w.calls, [], 'not the database, not the club, not a player');

  const saved = await editGame({ io: w.io, me: org, game: booked(), patch: { time: '11:00' }, bookingKnown: true, now: NOW });
  assert.equal(saved.ok, true);
  assert.equal(w.db.games.g1.time, '11:00');
  assert.equal(w.db.games.g1.bookingId, 6201, 'the booking is left exactly as it was');
  assert.equal(w.db.games.g1.bookingSlotId, 'slot-1010');
  await settle();
  assert.deepEqual(w.named('cancelBooking'), [], 'an edit cancels nothing');
  assert.deepEqual(w.named('syncPlayers'), [], 'and moves nothing at the club');
});

test('…and the question is asked again of the game the database has, if a booking turned up on it meanwhile', async () => {
  const w = world([game()], { beforeChange: (db) => { Object.assign(db.games.g1, { bookingId: 6201, bookingCode: 'R4B7Q' }); } });
  const out = await editGame({ io: w.io, me: org, game: game(), patch: { time: '11:00' }, now: NOW });
  assert.deepEqual(out, { ok: false, why: 'askBooking' });
  assert.equal(w.db.games.g1.time, '10:10', 'nothing written');
});

// ---- Editing it ----

test('an edit writes the changed fields over the database\'s copy, and tells everyone else in the game V1\'s notice', async () => {
  const g = game({ waitingList: [entry('u_w')] });
  const w = world([g]);
  const order = [];
  const out = await editGame({
    io: w.io, me: org, game: g, patch: { time: '11:30', description: 'Шинэ' }, now: NOW,
    onSaved: (saved) => order.push(['saved', saved.time, w.named('sendNotice').length]),
  });
  await settle();
  assert.equal(out.ok, true);
  assert.deepEqual(out.changed, ['time', 'description']);
  assert.equal(out.told, 3);
  assert.equal(out.sync, 'none');
  assert.deepEqual(order, [['saved', '11:30', 0]], 'the screen is let go before anyone is told');
  assert.deepEqual(w.db.games.g1, stored({ ...g, time: '11:30', description: 'Шинэ' }));

  const v1 = v1Submit(g, { ...v1Form(g, org), hour: '11', min: '30', description: 'Шинэ' }, org, NOW);
  assert.deepEqual(w.named('sendNotice').map(c => c[1]), v1.tell);
  assert.deepEqual(w.named('sendNotice').map(c => c[1]), ['u_b', 'u_c', 'u_w'], 'the flights, then those who wait; not the one who edited');
  for (const call of w.named('sendNotice')) assert.deepEqual(call[2], v1.notice);
  assert.equal(v1.notice.changes, 'Цаг: 10:10 → 11:30, Тайлбар өөрчлөгдлөө');
});

test('an admin\'s edit tells the organiser too, in the admin\'s name', async () => {
  const w = world([game()]);
  await editGame({ io: w.io, me: admin, game: game(), patch: { date: '2026-12-09' }, now: NOW });
  await settle();
  assert.deepEqual(w.named('sendNotice').map(c => c[1]), ['u_org', 'u_b', 'u_c']);
  assert.equal(w.named('sendNotice')[0][2].from, 'Admin');
});

test('a change nobody is told of — the format, the scoring, the tee — is written and no notice sent', async () => {
  const w = world([game()]);
  const out = await editGame({ io: w.io, me: org, game: game(), patch: { format: 'skins', course: { rating: '71.4', slope: '131', par: '72', tee: 'blue' } }, now: NOW });
  await settle();
  assert.equal(out.ok && out.told, 0);
  assert.deepEqual(out.changed, ['format', 'scoreMode', 'course']);
  assert.equal(w.db.games.g1.format, 'skins');
  assert.deepEqual(w.named('sendNotice'), []);
});

test('nothing changed: nothing is asked of the database and nobody is told', async () => {
  const w = world([game()]);
  const same = {
    date: '2026-12-08', time: '10:10', location: ` ${SKY} `, description: 'Шотган', groupSize: 4, format: 'stroke', scoreMode: 'comp',
    visibility: 'public', course: { rating: 69.4, slope: 127, par: 72, tee: 'white' },
  };
  const out = await editGame({ io: w.io, me: org, game: game(), patch: same, now: NOW });
  assert.deepEqual(out, { ok: true, game: game(), changed: [], told: 0, promoted: [], sync: 'none' });
  assert.deepEqual(w.calls, []);
  assert.deepEqual(editVerdict(game(), org, same, NOW), { ok: true, nothing: true, fields: {}, changed: [], changes: [], promoted: [], bookingAffected: false });
});

test('a member who joined while the wizard was open is still in the game afterwards — V1 writes them out', async () => {
  const seen = game();
  const joined = (db) => { db.games.g1.groups[0].push(entry('u_d', 5)); };
  const w = world([seen], { beforeChange: joined });
  const out = await editGame({ io: w.io, me: org, game: seen, patch: { description: 'Шинэ' }, now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.deepEqual(w.db.games.g1.groups[0].map(p => p.id), ['u_org', 'u_b', 'u_c', 'u_d']);
  assert.deepEqual(w.named('sendNotice').map(c => c[1]), ['u_b', 'u_c', 'u_d'], 'and is told like the others');

  // V1: the page's copy, saved whole over a database that has moved on.
  const db = stored(seen);
  joined({ games: { g1: db } });
  const v1 = v1Submit(seen, { ...v1Form(seen, org), description: 'Шинэ' }, org, NOW);
  assert.deepEqual(stored({ ...db, ...v1.written }).groups[0].map(p => p.id), ['u_org', 'u_b', 'u_c']);
});

test('what changed is worked out on the database\'s copy: the lines say what the players actually had', async () => {
  // An admin moved the game to 12:00 while the organiser was setting 11:30.
  const w = world([game()], { beforeChange: (db) => { db.games.g1.time = '12:00'; } });
  const out = await editGame({ io: w.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(w.named('sendNotice')[0][2].changes, 'Цаг: 12:00 → 11:30');
  // …and one who set the very same thing meanwhile leaves nothing to write, and nobody to tell twice.
  const same = world([game()], { beforeChange: (db) => { db.games.g1.time = '11:30'; } });
  const again = await editGame({ io: same.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW });
  await settle();
  assert.deepEqual(again, { ok: true, game: game(), changed: [], told: 0, promoted: [], sync: 'none' });
  assert.deepEqual(same.named('sendNotice'), []);
});

test('…and when what the players would be told was set already, they are not told of the rest', async () => {
  // An admin set 11:30 meanwhile; the organiser's change also carries a format, which nobody is told of.
  const w = world([game()], { beforeChange: (db) => { db.games.g1.time = '11:30'; } });
  const out = await editGame({ io: w.io, me: org, game: game(), patch: { time: '11:30', format: 'match' }, now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.deepEqual(out.changed, ['format', 'scoreMode'], 'what was changed in the database, not on the screen');
  assert.equal(out.told, 0);
  assert.deepEqual(w.named('sendNotice'), []);
  assert.deepEqual(out.game, w.db.games.g1, 'the game as saved is handed back');
  assert.deepEqual([out.game.time, out.game.format, out.game.scoreMode], ['11:30', 'match', 'normal']);
});

test('who a larger flight seats is read from the database\'s copy, and the club is told only if it seated somebody', async () => {
  const four = [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]];
  // The one who waited gave up while the wizard was open: nobody is seated, so there is nothing for the club.
  const waiting = booked({ groups: four, waitingList: [entry('u_w')] });
  const left = world([waiting], { beforeChange: (db) => { delete db.games.g1.waitingList; } });
  const none = await editGame({ io: left.io, me: org, game: waiting, patch: { groupSize: 5 }, now: NOW });
  await settle();
  assert.equal(none.ok, true);
  assert.deepEqual(none.promoted, []);
  assert.equal(none.sync, 'none');
  assert.deepEqual(left.named('syncPlayers'), []);
  // …and one who began to wait meanwhile is seated, and the club is given the five.
  const full = booked({ groups: four });
  const came = world([full], { beforeChange: (db) => { db.games.g1.waitingList = [entry('u_w')]; } });
  const one = await editGame({ io: came.io, me: org, game: full, patch: { groupSize: 5 }, now: NOW });
  await settle();
  assert.deepEqual(one.promoted, ['u_w']);
  assert.equal(one.sync, 'ok');
  assert.equal(came.named('syncPlayers').length, 1);
  assert.equal(came.named('syncPlayers')[0][2].length, 5);
  assert.deepEqual(came.named('appendLog').map(c => [c[2].event, c[2].by]), [['players_sync_ok', 'u_org']]);
});

test('the database may ask more than once: the last answer is the one written', async () => {
  const w = world([game()]);
  const first = game({ time: '09:00' });
  w.io.changeGame = async (id, change) => {
    change(clone(first));                          // a copy a moment old
    const cur = w.db.games[id];
    const fields = change(clone(cur));             // and the game as it is
    w.db.games[id] = stored({ ...cur, ...fields });
    return clone(w.db.games[id]);
  };
  await editGame({ io: w.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW });
  await settle();
  assert.equal(w.named('sendNotice')[0][2].changes, 'Цаг: 10:10 → 11:30');
});

test('the game as the database has it decides: gone, closed, no longer theirs', async () => {
  const gone = world([game()], { beforeChange: (db) => { db.games.g1.status = 'deleted'; } });
  assert.deepEqual(await editGame({ io: gone.io, me: org, game: game(), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'gone' });
  const none = world([]);
  assert.deepEqual(await editGame({ io: none.io, me: org, game: game(), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'gone' });

  const moved = startingIn(-90);
  const locked = world([game()], { beforeChange: (db) => { Object.assign(db.games.g1, { date: moved.date, time: moved.time }); } });
  assert.deepEqual(await editGame({ io: locked.io, me: org, game: game(), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'locked' });

  const handed = world([game()], { beforeChange: (db) => { db.games.g1.createdBy = 'u_b'; } });
  assert.deepEqual(await editGame({ io: handed.io, me: org, game: game(), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'denied' });
  for (const w of [gone, none, locked, handed]) {
    await settle();
    assert.deepEqual(w.named('sendNotice'), []);
  }
  // What the phone can already tell is not asked of the database.
  const w = world([game()]);
  assert.deepEqual(await editGame({ io: w.io, me: other, game: game(), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'denied' });
  assert.deepEqual(await editGame({ io: w.io, me: org, game: startingIn(-30), patch: { description: 'x' }, now: NOW }), { ok: false, why: 'past' });
  assert.deepEqual(await editGame({ io: w.io, me: org, game: game(), patch: { groupSize: 12 }, now: NOW }), { ok: false, why: 'invalid' });
  assert.deepEqual(w.calls, []);
});

test('a notice that could not be sent does not undo the edit, and the database refusing is the caller\'s to hear', async () => {
  const w = world([game()], { failNotice: true });
  const out = await editGame({ io: w.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(w.db.games.g1.time, '11:30');

  // Nor does a screen that fails on hearing the game is saved.
  const gone = world([game()]);
  const heard = await editGame({ io: gone.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW, onSaved: () => { throw new Error('unmounted'); } });
  await settle();
  assert.equal(heard.ok, true);
  assert.equal(gone.named('sendNotice').length, 2);

  const down = world([game()]);
  down.io.changeGame = async () => { throw new Error('permission denied'); };
  await assert.rejects(editGame({ io: down.io, me: org, game: game(), patch: { time: '11:30' }, now: NOW }), /permission denied/);
  await settle();
  assert.deepEqual(down.named('sendNotice'), []);
});

test('a larger flight seats those who waited — and on a booked tee time the club is given the players, which V1 does not do', async () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]], waitingList: [entry('u_w'), entry('u_w2')] });
  const w = world([g]);
  const order = [];
  const out = await editGame({ io: w.io, me: org, game: g, patch: { groupSize: 5 }, now: NOW, onSaved: () => order.push(w.named('syncPlayers').length) });
  await settle();
  assert.equal(out.ok, true);
  assert.deepEqual(out.promoted, ['u_w']);
  assert.equal(out.sync, 'ok');
  assert.deepEqual(order, [0], 'the screen is let go before the club is asked');
  const sent = w.named('syncPlayers');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0][2], ['u_org', 'u_b', 'u_c', 'u_d', 'u_w'].map(id => bookingPlayer(memberName(PEOPLE[id]) || '-', PEOPLE[id].phone)));
  const logged = w.named('appendLog').map(c => c[2]);
  assert.deepEqual(logged.map(l => [l.event, l.by, l.detail]), [['players_sync_ok', 'u_org', 5]]);
  assert.equal(out.told, 5, 'everyone else: four in the flight and one still waiting');
});

test('…a smaller one seats nobody new, so the club is told nothing; and a club that does not answer does not undo the edit', async () => {
  const g = booked({ groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]], waitingList: [entry('u_w')] });
  const smaller = world([g]);
  const out = await editGame({ io: smaller.io, me: org, game: g, patch: { groupSize: 2 }, now: NOW });
  await settle();
  assert.equal(out.sync, 'none');
  assert.deepEqual(smaller.named('syncPlayers'), []);

  const deaf = world([g], { club: { sync: async () => { throw refusal(502, 'bad gateway'); } } });
  const wider = await editGame({ io: deaf.io, me: org, game: g, patch: { groupSize: 6 }, now: NOW });
  await settle();
  assert.equal(wider.ok, true);
  assert.equal(wider.sync, 'failed');
  assert.equal(deaf.db.games.g1.groupSize, 6);
  assert.deepEqual(deaf.named('appendLog').map(c => [c[2].event, c[2].httpStatus]), [['players_sync_failed', 502]]);

  // No booking: seats change hands and there is no club to tell.
  const plain = game({ groups: g.groups, waitingList: g.waitingList });
  const none = world([plain]);
  const free = await editGame({ io: none.io, me: org, game: plain, patch: { groupSize: 6 }, now: NOW });
  assert.equal(free.sync, 'none');
  assert.deepEqual(none.named('syncPlayers'), []);
});

// ---- Deleting it ----

test('a game with no booking: marked deleted, and everyone else in it told what V1 tells them', async () => {
  const g = game({ waitingList: [entry('u_w')] });
  const w = world([g]);
  const steps = [];
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW, onStep: s => steps.push(s) });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(out.cancel, 'none');
  assert.equal(out.told, 3);
  assert.deepEqual(steps, ['delete']);
  assert.equal(w.db.games.g1.status, 'deleted');
  // When it was marked is the database layer's to say, as in V1's store: the rule hands it the game and nothing else.
  assert.deepEqual(w.named('markDeleted'), [['markDeleted', 'g1']]);
  assert.equal(w.db.games.g1.deletedAt, MARKED_AT);
  assert.deepEqual(w.db.games.g1.groups, stored(g).groups, 'the record stays, marked');
  assert.deepEqual(out.game, w.db.games.g1, 'and is handed back as saved');

  const v1 = await v1Delete(g, org, NOW);
  assert.deepEqual(w.calls.filter(c => c[0] === 'sendNotice'), v1.calls.filter(c => c[0] === 'sendNotice'));
  assert.deepEqual(w.named('cancelBooking'), []);
  assert.deepEqual(w.calls.map(c => c[0]), ['loadGame', 'markDeleted', 'sendNotice', 'sendNotice', 'sendNotice']);
});

test('a booked game: the club\'s booking first, then the game, then the notices — V1\'s order, and V1\'s lines on the log', async () => {
  const g = booked({ waitingList: [entry('u_w')] });
  const w = world([g]);
  const steps = [];
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW, onStep: s => steps.push(s) });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(out.cancel, 'ok');
  assert.deepEqual(steps, ['cancel', 'delete']);

  const v1 = await v1Delete(g, org, NOW);
  const mine = w.calls.filter(c => c[0] !== 'loadGame').map(c => (c[0] === 'appendLog' ? [c[0], c[1], { ...c[2], at: NOW }] : c[0] === 'markDeleted' ? ['deleteGame', c[1]] : c));
  assert.deepEqual(mine, v1.calls);
  assert.equal(w.db.games.g1.bookingCancelled, true);
  assert.equal(w.db.games.g1.status, 'deleted');
  assert.equal(bookingState(w.db.games.g1), 'cancelled_remote');
});

test('a club that will not cancel does not keep the game: deleted all the same, and marked for the admin\'s list', async () => {
  const g = booked();
  for (const [answer, httpStatus, error] of [
    [async () => { throw refusal(409, 'BOOKING_NOT_CANCELLABLE'); }, 409, 'BOOKING_NOT_CANCELLABLE'],
    [async () => { throw new Error('timeout'); }, null, 'timeout'],
  ]) {
    const w = world([g], { club: { cancel: answer } });
    const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
    await settle();
    assert.equal(out.ok, true);
    assert.equal(out.cancel, 'failed');
    assert.equal(w.db.games.g1.status, 'deleted');
    assert.equal(w.db.games.g1.bookingCancelled, undefined);
    assert.equal(bookingState(w.db.games.g1), 'cancel_failed', 'which is what the admin\'s MTBogd tab lists a deleted game for');

    const v1 = await v1Delete(g, org, NOW, answer);
    const mine = w.calls.filter(c => c[0] !== 'loadGame').map(c => (c[0] === 'appendLog' ? [c[0], c[1], { ...c[2], at: NOW }] : c[0] === 'markDeleted' ? ['deleteGame', c[1]] : c));
    assert.deepEqual(mine, v1.calls);
    const line = w.named('appendLog')[0][2];
    assert.deepEqual([line.event, line.by, line.error, line.httpStatus], ['cancel_failed', 'u_org', error, httpStatus]);
    assert.deepEqual(w.named('sendNotice').map(c => c[1]), ['u_b', 'u_c'], 'the players are told all the same');
  }
});

test('…and a mark for the admin\'s list that could not be written does not keep the game either', async () => {
  const w = world([booked()], { club: { cancel: async () => { throw refusal(500); } }, failState: true });
  const out = await deleteGame({ io: w.io, me: org, game: booked(), now: NOW });
  await settle();
  assert.equal(out.ok && out.cancel, 'failed');
  assert.equal(w.db.games.g1.status, 'deleted');
  assert.deepEqual(w.named('appendLog').map(c => c[2].event), ['cancel_failed'], 'the log still says what happened');
});

test('the club is asked only about a booking it still holds — V1 asks again about one already cancelled', async () => {
  const g = booked({ bookingCancelled: true });
  const w = world([g]);
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  assert.equal(out.ok && out.cancel, 'none');
  assert.deepEqual(w.named('cancelBooking'), []);
  const v1 = await v1Delete(g, org, NOW);
  assert.deepEqual(v1.calls[0], ['cancelBooking', 'g1']);
  // A game that carries only the code has no booking id to cancel by: the club is asked nothing, as on V1's page.
  const coded = game({ bookingCode: 'R4B7Q' });
  const c = world([coded]);
  const viaCode = await deleteGame({ io: c.io, me: org, game: coded, now: NOW });
  assert.equal(viaCode.ok && viaCode.cancel, 'none');
  assert.deepEqual(c.named('cancelBooking'), []);
  assert.deepEqual((await v1Delete(coded, org, NOW)).calls[0], ['deleteGame', 'g1']);
});

test('the game is judged as the database has it, before the club is asked anything', async () => {
  // Deleted by somebody else since the screen read it.
  const gone = world([booked({ status: 'deleted' })]);
  assert.deepEqual(await deleteGame({ io: gone.io, me: org, game: booked(), now: NOW }), { ok: false, why: 'gone' });
  // Moved to this morning and scored since.
  const played = startingIn(-45, { scores: { u_b: { holes: { 1: 4 } } }, bookingId: 6201, bookingCode: 'R4B7Q' });
  const teed = world([played]);
  assert.deepEqual(await deleteGame({ io: teed.io, me: org, game: booked(), now: NOW }), { ok: false, why: 'played' });
  // Its booking cancelled by the club meanwhile: there is nothing to cancel.
  const cancelled = world([booked({ bookingCancelled: true })]);
  const out = await deleteGame({ io: cancelled.io, me: org, game: booked(), now: NOW });
  assert.equal(out.ok && out.cancel, 'none');
  for (const w of [gone, teed, cancelled]) assert.deepEqual(w.named('cancelBooking'), []);
  for (const w of [gone, teed]) assert.deepEqual(w.named('markDeleted'), []);

  // What the phone can already tell is not asked of the database at all.
  const w = world([booked()]);
  assert.deepEqual(await deleteGame({ io: w.io, me: other, game: booked(), now: NOW }), { ok: false, why: 'denied' });
  assert.deepEqual(await deleteGame({ io: w.io, me: org, game: startingIn(-5), now: NOW }), { ok: false, why: 'played' });
  assert.deepEqual(w.calls, []);
  // And a game that cannot be read is nobody's to delete on a guess.
  const down = world([booked()]);
  down.io.loadGame = async () => { throw new Error('offline'); };
  await assert.rejects(deleteGame({ io: down.io, me: org, game: booked(), now: NOW }), /offline/);
  assert.deepEqual(down.named('cancelBooking'), []);
});

test('an admin removes a game that teed off and nobody scored', async () => {
  const g = startingIn(-3 * 24 * 60, { waitingList: [entry('u_w')] });
  const w = world([g]);
  const out = await deleteGame({ io: w.io, me: admin, game: g, now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(w.db.games.g1.status, 'deleted');
  assert.deepEqual(w.named('sendNotice').map(c => c[1]), ['u_org', 'u_b', 'u_c', 'u_w']);
  assert.equal(w.named('sendNotice')[0][2].from, 'Admin');
  assert.deepEqual(await deleteGame({ io: world([g]).io, me: org, game: g, now: NOW }), { ok: false, why: 'played' }, 'not its organiser');
});

test('a delete that could not be written after the club had cancelled is tried again without asking the club twice', async () => {
  const g = booked();
  const w = world([g]);
  const markDeleted = w.io.markDeleted;
  w.io.markDeleted = async () => { w.calls.push(['markDeleted', 'g1']); throw new Error('permission denied'); };
  const first = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  await settle();
  assert.deepEqual(first, { ok: false, why: 'save', cancel: 'ok', resume: { cancel: 'ok' } });
  assert.equal(w.db.games.g1.status, 'open', 'the game still stands');
  assert.equal(w.db.games.g1.bookingCancelled, true, 'and says its booking is cancelled');
  assert.deepEqual(w.named('sendNotice'), [], 'nobody is told of a delete that did not happen');

  w.io.markDeleted = markDeleted;
  const second = await deleteGame({ io: w.io, me: org, game: g, now: NOW, resume: first.resume });
  await settle();
  assert.equal(second.ok, true);
  assert.equal(second.cancel, 'ok', 'the organiser is still told the club cancelled');
  assert.equal(w.named('cancelBooking').length, 1);
  assert.equal(w.db.games.g1.status, 'deleted');

  // A cancel that failed leaves nothing to resume: the next try asks the club again.
  const deaf = world([g], { club: { cancel: async () => { throw refusal(500); } } });
  deaf.io.markDeleted = async () => { throw new Error('permission denied'); };
  const failed = await deleteGame({ io: deaf.io, me: org, game: g, now: NOW });
  assert.deepEqual(failed, { ok: false, why: 'save', cancel: 'failed', resume: null });
});

test('deleted by somebody else in that very moment: nobody is told twice', async () => {
  const g = game();
  const w = world([g], { club: { beforeDelete: (db) => { db.games.g1.status = 'deleted'; } } });
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  await settle();
  assert.deepEqual(out, { ok: false, why: 'gone' });
  assert.deepEqual(w.named('sendNotice'), []);
});

test('a notice that could not be sent does not undo the delete', async () => {
  const w = world([game()], { failNotice: true });
  const out = await deleteGame({ io: w.io, me: org, game: game(), now: NOW });
  await settle();
  assert.equal(out.ok, true);
  assert.equal(w.db.games.g1.status, 'deleted');
});

// ---- The cancel tried again ----

test('a cancel the club did not make can be tried again for the deleted game, and then it comes off the admin\'s list', async () => {
  const g = booked();
  let answers = 0;
  const w = world([g], { club: { cancel: async () => { answers += 1; if (answers < 3) throw refusal(503, 'unavailable'); return {}; } } });
  const out = await deleteGame({ io: w.io, me: org, game: g, now: NOW });
  await settle();
  assert.equal(out.ok && out.cancel, 'failed');
  assert.equal(bookingState(w.db.games.g1), 'cancel_failed');

  assert.equal(await retryCancel({ io: w.io, me: org, game: out.game }), 'failed');
  await settle();
  assert.equal(bookingState(w.db.games.g1), 'cancel_failed');

  assert.equal(await retryCancel({ io: w.io, me: org, game: out.game }), 'ok');
  await settle();
  assert.equal(w.db.games.g1.bookingCancelled, true);
  assert.equal(w.db.games.g1.booking.status, 'cancelled');
  assert.equal(bookingState(w.db.games.g1), 'cancelled_remote', 'the failed state no longer stands in front of the truth');
  assert.deepEqual(w.named('appendLog').map(c => [c[2].event, c[2].by]), [['cancel_failed', 'u_org'], ['cancel_failed', 'u_org'], ['cancel_ok', 'u_org']]);
  assert.equal(w.named('cancelBooking').length, 3);
  assert.equal(w.db.games.g1.status, 'deleted', 'the game stays deleted throughout');
});

test('…only by one who could have deleted it, and only for a game with a booking', async () => {
  const w = world([booked({ status: 'deleted' })]);
  assert.equal(await retryCancel({ io: w.io, me: other, game: booked({ status: 'deleted' }) }), 'none');
  assert.equal(await retryCancel({ io: w.io, me: org, game: game({ status: 'deleted' }) }), 'none');
  assert.equal(await retryCancel({ io: w.io, me: org, game: null }), 'none');
  assert.deepEqual(w.calls, []);
  assert.equal(await retryCancel({ io: w.io, me: admin, game: booked({ status: 'deleted' }) }), 'ok');
});
