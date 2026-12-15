// packages/core/src/game-create.js — what making a game means, apart from any
// screen. V1's create page (src/app.js, renderCreateGame) still carries these
// rules inline; the V2 app's wizard runs them from here. So this file holds
// what V1 itself did on 2026-12-07 — the records it saved and what it asked of
// the booking system, read out of a real browser on main — and checks the
// shared rules against that, record for record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATE_DEFAULTS, CREATE_HOURS, CREATE_MINUTES, isBookableCourse, holesChoices, holesAt, teeSheetHoles, scoreModeFor,
  groupSizeMax, groupSizeChoices, slotTeeLabel, teeSheet, noSlotsWhy, sameSlot, startsInPast, timeConflict,
  escapeHtml, storedUsername, bookingCustomer, bookingPlayerOf, newGameId, newGame, createNotices, noticeRecord,
  invitableMembers, createGame,
} from '../packages/core/src/game-create.js';
import * as booking from '../packages/core/src/booking.js';
import { canSeeGame } from '../packages/core/src/game-list.js';
import { bookingState } from '../packages/core/src/booking-sync.js';

// ---- What V1 was given ----

const NOW = new Date('2026-12-07T10:00:00').getTime();      // the browser's clock
const RANDOM = () => 0.424242;                               // …and its Math.random
const me = { id: 'u_me', username: 'Temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', name: 'Temuulen', role: 'user', status: 'active', phone: '99112233', mtbogdCode: 'MB-0042', communities: [] };

/** The tee sheet the booking system answered with. */
const TIMES = [
  { slotId: 's-0910-1', time: '09:10', status: 'available', startTee: 1, teeLabel: 'T1', price: 180000, spotsLeft: 4 },
  { slotId: 's-1010-1', time: '10:10', status: 'available', startTee: 1, teeLabel: 'T1', price: 180000, spotsLeft: 3 },
  { slotId: 's-1010-10', time: '10:10', status: 'available', startTee: 10, teeLabel: 'T10', price: 150000, spotsLeft: 4 },
  { slotId: 's-1400-1', time: '14:00', status: 'available', startTee: 1, price: 180000, spotsLeft: 4 },
  { slotId: 's-0800-1', time: '08:00', status: 'unavailable', unavailableReason: 'booked', startTee: 1 },
];
const T10 = TIMES[2];

// ---- What V1 saved (games/{id}, the booking log apart) ----

const ID = 'g_1796637600000_f9tf';
const V1_BOOKED = {
  id: ID, createdBy: 'u_me', creatorName: 'Temuulen', date: '2026-12-08', time: '10:10',
  location: 'Sky Resort Golf Club', description: '', groupSize: 4, holes: 'full18', scoreMode: 'comp', format: 'stroke',
  course: { name: 'Sky Resort Golf Club', rating: 69.4, slope: 127, par: 72, tee: 'white' },
  groups: [[{ id: 'u_me', name: 'Temuulen', joinedAt: 1796637600000 }]],
  waitingList: [], createdAt: 1796637600000, status: 'open', isPrivate: false, targetCommunities: [], invitedIds: ['u_friend'],
  bookingCode: 'K7Q2M', bookingId: 'bk-501', bookingSlotId: 's-1010-10', booking: { status: 'confirmed', source: 'app' },
};
const V1_OTHER_COURSE = {
  id: ID, createdBy: 'u_me', creatorName: 'Temuulen', date: '2026-12-09', time: '16:20',
  location: 'Chinggis Khaan Golf Course', description: 'Clubhouse 15:50 <b>sharp</b>', groupSize: 2, holes: 'back9', scoreMode: 'normal', format: 'match',
  groups: [[{ id: 'u_me', name: 'Temuulen', joinedAt: 1796637600000 }]],
  waitingList: [], createdAt: 1796637600000, status: 'open', isPrivate: true, targetCommunities: [], invitedIds: [],
};
const V1_NO_SLOT = {
  id: ID, createdBy: 'u_me', creatorName: 'Temuulen', date: '2026-12-08', time: '08:00',
  location: 'Sky Resort Golf Club', description: '', groupSize: 4, holes: 'full18', scoreMode: 'comp', format: 'stroke',
  course: { name: 'Sky Resort Golf Club', rating: 69.4, slope: 127, par: 72, tee: 'white' },
  groups: [[{ id: 'u_me', name: 'Temuulen', joinedAt: 1796637600000 }]],
  waitingList: [], createdAt: 1796637600000, status: 'open', isPrivate: false, targetCommunities: [], invitedIds: ['u_friend'],
  booking: { status: 'none', reason: 'user_skipped', source: 'app' },
};
/** bookingAttempts: the hold the club refused. */
const V1_HOLD_FAILED = {
  at: 1796637600000, event: 'hold_failed', by: 'u_me', userId: 'u_me', date: '2026-12-08', slotId: 's-1010-10',
  step: 'hold', error: 'Slot is no longer available', httpStatus: 409,
};
/** What V1 sent the booking system for the booked game. */
const V1_HOLD_BODY = { slotId: 's-1010-10', players: 1, holes: 18, cartCount: 0 };
const V1_CONFIRM_BODY = {
  holdId: 'hold-77',
  customer: { firstName: 'Тэмүүлэн Бат', phone: '99112233', clubCode: 'MB-0042' },
  players: [{ name: 'Тэмүүлэн Бат', phone: '99112233' }],
  notes: '',
};

// ---- The forms that were filled in ----

const SKY_FORM = {
  date: '2026-12-08', time: '10:10', location: 'Sky Resort Golf Club', description: '', groupSize: 4,
  holes: 'full18', format: 'stroke', scoreMode: 'comp', course: { rating: '69.4', slope: '127', par: '72', tee: 'white' },
  isPrivate: false, invitedIds: ['u_friend'],
};
const OTHER_FORM = {
  date: '2026-12-09', time: '16:20', location: 'Chinggis Khaan Golf Course', description: '  Clubhouse 15:50 <b>sharp</b>  ', groupSize: 2,
  holes: 'back9', format: 'match', scoreMode: scoreModeFor('match', 'comp'), course: { rating: '', slope: '', par: '', tee: null },
  isPrivate: true, invitedIds: [],
};

/** A database and a booking system that only remember what they were asked. */
function fakeIo(over = {}) {
  const calls = [];
  const saved = { games: [], logs: [], attempts: [], notices: [] };
  const io = {
    loadGames: async () => { calls.push('loadGames'); return over.games || []; },
    createHold: async (slotId, players, holes) => { calls.push('createHold'); saved.hold = { slotId, players, holes }; if (over.holdError) throw over.holdError; return { holdId: 'hold-77' }; },
    confirmBooking: async (holdId, customer, players) => { calls.push('confirmBooking'); saved.confirm = { holdId, customer, players }; if (over.confirmError) throw over.confirmError; return over.confirmed || { bookingCode: 'K7Q2M', bookingId: 'bk-501' }; },
    logAttempt: async (entry) => { calls.push('logAttempt'); saved.attempts.push(entry); },
    saveGame: async (game) => { calls.push('saveGame'); if (over.saveError) throw over.saveError; saved.games.push(structuredClone(game)); },
    appendLog: async (gameId, entry) => { calls.push('appendLog'); saved.logs.push([gameId, entry]); },
    followerIds: async (id) => { calls.push('followerIds'); if (over.followersError) throw over.followersError; return over.followers || []; },
    sendNotice: async (memberId, notice) => { calls.push('sendNotice'); if (over.noticeError?.(memberId)) throw new Error('offline'); saved.notices.push([memberId, notice]); },
  };
  return { io, calls, saved };
}
const refusal = (message, status, code) => Object.assign(new Error(message), { status, code });
const make = (io, form, more = {}) => createGame({ io, me, form, now: NOW, random: RANDOM, ...more });

// ---- The record ----

test('the id is V1\'s: g_<clock>_<four of the random>', () => {
  assert.equal(newGameId(NOW, RANDOM), ID);
  assert.match(newGameId(), /^g_\d{13}_[a-z0-9]{1,4}$/);
});

test('a booked game at the club is saved as V1 saves it', async () => {
  const { io, calls, saved } = fakeIo({ followers: ['u_fan', 'u_friend', 'u_me'] });
  const out = await make(io, SKY_FORM, { slot: T10, slotEverPicked: true });
  assert.equal(out.ok, true);
  assert.deepEqual(saved.games, [V1_BOOKED]);
  assert.deepEqual(out.game, V1_BOOKED);
  assert.equal(out.bookingCode, 'K7Q2M');
  // The booking system was asked what V1 asked it, in V1's order, before anything was saved.
  assert.deepEqual({ ...saved.hold, cartCount: 0 }, V1_HOLD_BODY);
  assert.deepEqual({ ...saved.confirm, notes: '' }, V1_CONFIRM_BODY);
  assert.deepEqual(calls.slice(0, 4), ['loadGames', 'createHold', 'confirmBooking', 'saveGame']);
  // Both steps are on the game's booking log (V1's local store kept the last of the two under one key).
  assert.deepEqual(saved.logs, [
    [ID, { at: NOW, event: 'hold_ok', by: 'u_me', detail: 'hold-77' }],
    [ID, { at: NOW, event: 'confirm_ok', by: 'u_me', detail: 'K7Q2M' }],
  ]);
  assert.deepEqual(saved.attempts, []);
  assert.equal(bookingState(out.game), 'unverified');
});

test('the invited are invited and the followers told, each once, never the organiser', async () => {
  const { io, saved } = fakeIo({ followers: ['u_fan', 'u_friend', 'u_me'] });
  const out = await make(io, SKY_FORM, { slot: T10 });
  const notice = { gameId: ID, from: 'Temuulen', gameDate: '2026-12-08', gameTime: '10:10', gameLocation: 'Sky Resort Golf Club' };
  assert.deepEqual(saved.notices, [
    ['u_friend', { type: 'invite', ...notice }],
    ['u_fan', { type: 'new_game', ...notice }],
  ]);
  assert.equal(out.noticesFailed, 0);
});

test('a game at a course the app cannot book: no booking call, no booking on the record', async () => {
  const { io, calls, saved } = fakeIo({ followers: ['u_fan'] });
  // A tee time left over from the other course is not booked for this one.
  const out = await make(io, OTHER_FORM, { slot: T10, slotEverPicked: true });
  assert.equal(out.ok, true);
  assert.deepEqual(saved.games, [V1_OTHER_COURSE]);
  assert.equal(out.bookingCode, null);
  assert.deepEqual(saved.logs, []);
  // For the invited only: the followers are not asked for, and nobody was invited.
  assert.deepEqual(calls, ['loadGames', 'saveGame']);
  assert.deepEqual(saved.notices, []);
  assert.equal(bookingState(out.game), 'na');
});

test('the club refuses the hold: no game, and the attempt is logged for the admin', async () => {
  const { io, calls, saved } = fakeIo({ holdError: refusal('Slot is no longer available', 409, 'SLOT_TAKEN') });
  const out = await make(io, SKY_FORM, { slot: T10, slotEverPicked: true });
  assert.deepEqual(out, { ok: false, why: 'booking', step: 'hold', message: 'Slot is no longer available', code: 'SLOT_TAKEN', status: 409 });
  assert.deepEqual(saved.attempts, [V1_HOLD_FAILED]);
  assert.deepEqual(saved.games, []);
  assert.deepEqual(calls, ['loadGames', 'createHold', 'logAttempt']);
});

test('the club refuses the confirmation: the step is named, and still no game', async () => {
  const { io, saved } = fakeIo({ confirmError: refusal('502', 502, null) });
  const out = await make(io, SKY_FORM, { slot: T10 });
  assert.deepEqual(out, { ok: false, why: 'booking', step: 'confirm', message: '502', code: null, status: 502 });
  assert.deepEqual(saved.attempts, [{ ...V1_HOLD_FAILED, event: 'confirm_failed', step: 'confirm', error: '502', httpStatus: 502 }]);
  assert.deepEqual(saved.games, []);
  // A refusal with no status (the network) is logged with none.
  const off = fakeIo({ holdError: new TypeError('Network request failed') });
  const unanswered = await make(off.io, SKY_FORM, { slot: T10 });
  assert.equal(unanswered.status, null);            // no answer at all: the screen says «network», not «refused»
  assert.equal(off.saved.attempts[0].httpStatus, null);
  assert.equal(off.saved.attempts[0].error, 'Network request failed');
  // The log itself failing does not turn into a second error.
  const mute = fakeIo({ holdError: refusal('no', 409) });
  mute.io.logAttempt = async () => { throw new Error('offline'); };
  assert.equal((await make(mute.io, SKY_FORM, { slot: T10 })).why, 'booking');
});

test('the club\'s course with no tee time is asked about first, then saved saying why', async () => {
  const form = { ...SKY_FORM, time: '08:00' };
  const asked = fakeIo();
  assert.deepEqual(await make(asked.io, form), { ok: false, why: 'needSlot', lost: false });
  assert.deepEqual(asked.saved.games, []);
  // A tee time was picked and a changed date dropped it: the question says so.
  assert.deepEqual(await make(fakeIo().io, form, { slotEverPicked: true }), { ok: false, why: 'needSlot', lost: true });

  const { io, calls, saved } = fakeIo();
  const out = await make(io, form, { allowNoSlot: true });
  assert.equal(out.ok, true);
  assert.deepEqual(saved.games, [V1_NO_SLOT]);
  assert.deepEqual(saved.logs, [[ID, { at: NOW, event: 'no_slot', by: 'u_me', detail: 'user_skipped' }]]);
  assert.ok(!calls.includes('createHold') && !calls.includes('confirmBooking'));
  assert.equal(bookingState(out.game), 'none');

  const lost = fakeIo();
  const after = await make(lost.io, form, { allowNoSlot: true, slotEverPicked: true });
  assert.deepEqual(after.game.booking, { status: 'none', reason: 'slot_lost', source: 'app' });
  assert.deepEqual(lost.saved.logs[0][1], { at: NOW, event: 'no_slot', by: 'u_me', detail: 'slot_lost' });
});

test('a time already gone, or one that runs into another of the member\'s games, stops before any booking', async () => {
  const past = fakeIo();
  assert.deepEqual(await make(past.io, { ...SKY_FORM, date: '2026-12-07', time: '09:50' }, { slot: T10 }), { ok: false, why: 'past' });
  assert.deepEqual(past.calls, []);

  const mine = { id: 'g_other', date: '2026-12-08', time: '11:40', groups: [[{ id: 'u_x' }, { id: 'u_me' }]] };
  const busy = fakeIo({ games: [mine] });
  const out = await make(busy.io, SKY_FORM, { slot: T10 });
  assert.equal(out.why, 'conflict');
  assert.equal(out.game.id, 'g_other');
  assert.deepEqual(busy.calls, ['loadGames']);
});

test('a game that cannot be saved: nothing is announced, and a game with no booking leaves no trace', async () => {
  const { io, saved } = fakeIo({ saveError: new Error('PERMISSION_DENIED') });
  const out = await make(io, OTHER_FORM);
  assert.equal(out.ok, false);
  assert.equal(out.why, 'save');
  assert.equal(out.message, 'PERMISSION_DENIED');
  assert.equal(out.bookingCode, null);
  assert.deepEqual(saved.notices, []);
  assert.deepEqual(saved.logs, []);
  assert.deepEqual(saved.attempts, []);   // no tee time was booked: nothing for the admin to chase
});

test('a booked game that cannot be saved is logged for the admin and saved again without a second booking', async () => {
  const first = fakeIo({ saveError: new Error('PERMISSION_DENIED'), followers: ['u_fan'] });
  const out = await make(first.io, SKY_FORM, { slot: T10, slotEverPicked: true });
  assert.equal(out.why, 'save');
  assert.equal(out.bookingCode, 'K7Q2M');   // the tee time IS booked: the organiser is told its code
  assert.deepEqual(first.saved.attempts, [{
    at: NOW, event: 'save_failed', by: 'u_me', userId: 'u_me', gameId: ID, date: '2026-12-08', slotId: 's-1010-10',
    step: 'save', error: 'PERMISSION_DENIED', detail: 'K7Q2M',
  }]);
  assert.deepEqual(first.saved.logs, []);
  assert.deepEqual(first.saved.notices, []);

  // Tried again a minute later, with what the first try had got to.
  const again = fakeIo({ followers: ['u_fan'] });
  const done = await createGame({ io: again.io, me, form: SKY_FORM, slot: T10, now: NOW + 60000, random: () => 0.9, resume: out.resume });
  assert.equal(done.ok, true);
  assert.deepEqual(again.saved.games, [V1_BOOKED]);          // the same game: its id, its time, its booking
  assert.ok(!again.calls.includes('createHold') && !again.calls.includes('confirmBooking') && !again.calls.includes('loadGames'));
  assert.deepEqual(again.saved.logs.map(l => l[1].event), ['hold_ok', 'confirm_ok']);
  assert.deepEqual(again.saved.notices.map(n => n[0]), ['u_friend', 'u_fan']);
  assert.equal(done.bookingCode, 'K7Q2M');
});

test('a notice that cannot be sent does not undo the game', async () => {
  const some = fakeIo({ followers: ['u_fan', 'u_fan2'], noticeError: id => id === 'u_fan' });
  const out = await make(some.io, SKY_FORM, { slot: T10 });
  assert.equal(out.ok, true);
  assert.equal(out.noticesFailed, 1);
  assert.deepEqual(some.saved.notices.map(n => n[0]), ['u_friend', 'u_fan2']);

  const none = fakeIo({ followersError: new Error('offline') });
  const blind = await make(none.io, SKY_FORM, { slot: T10 });
  assert.equal(blind.ok, true);
  assert.equal(blind.noticesFailed, -1);
  assert.deepEqual(none.saved.games, [V1_BOOKED]);
});

test('the course rating goes on the record only whole', () => {
  const base = { id: ID, now: NOW, organiser: me };
  assert.equal('course' in newGame({ ...base, form: { ...SKY_FORM, course: { rating: '69.4', slope: '127', par: '' } } }), false);
  assert.equal('course' in newGame({ ...base, form: { ...SKY_FORM, course: null } }), false);
  assert.deepEqual(newGame({ ...base, form: { ...SKY_FORM, course: { rating: 71, slope: 131, par: 72 } } }).course,
    { name: 'Sky Resort Golf Club', rating: 71, slope: 131, par: 72, tee: null });
  // A booking that came back with no code leaves no booking fields, as in V1.
  const noCode = newGame({ ...base, form: SKY_FORM, booked: { bookingCode: null, bookingId: 'bk-9', bookingSlotId: 's-1' }, booking: { status: 'confirmed', source: 'app' } });
  assert.equal('bookingId' in noCode, false);
  assert.deepEqual(noCode.booking, { status: 'confirmed', source: 'app' });
});

test('a game for the organiser\'s followers carries the audience, and only that game does', () => {
  const base = { id: ID, now: NOW, organiser: me };
  const followers = newGame({ ...base, form: { ...SKY_FORM, audience: 'followers' } });
  assert.equal(followers.audience, 'followers');
  assert.equal(followers.isPrivate, false);
  assert.equal('audience' in newGame({ ...base, form: SKY_FORM }), false);
  assert.equal('audience' in newGame({ ...base, form: { ...SKY_FORM, audience: 'everyone' } }), false);
  // …and the list rule reads it: a follower sees the game, another member does not.
  const viewer = { id: 'u_v', role: 'user' };
  assert.equal(canSeeGame(followers, viewer, { u_me: true }), true);
  assert.equal(canSeeGame(followers, viewer, {}), false);
  assert.equal(canSeeGame(followers, { id: 'u_friend', role: 'user' }, {}), true);   // invited
});

// ---- Names ----

test('names are stored the way V1 stores them: made safe for its pages', () => {
  assert.equal(escapeHtml(`<b>"O'Neil" & co</b>`), '&lt;b&gt;&quot;O&#39;Neil&quot; &amp; co&lt;/b&gt;');
  assert.equal(escapeHtml(null), '');
  assert.equal(storedUsername({ username: '<img src=x>' }), '&lt;img src=x&gt;');
  assert.equal(storedUsername({ name: 'Old' }), 'Old');
  assert.equal(storedUsername(null), '-');
  const g = newGame({ id: ID, now: NOW, organiser: { id: 'u_s', username: 'A<script>' }, form: OTHER_FORM });
  assert.equal(g.creatorName, 'A&lt;script&gt;');
  assert.equal(g.groups[0][0].name, 'A&lt;script&gt;');
  // The description is stored as typed (V1 escapes it when it prints it).
  assert.equal(g.description, 'Clubhouse 15:50 <b>sharp</b>');
});

test('the booker, as the booking system takes them', () => {
  assert.deepEqual(bookingCustomer(me), V1_CONFIRM_BODY.customer);
  assert.deepEqual(bookingPlayerOf(me), V1_CONFIRM_BODY.players[0]);
  // No club code, no phone, no name beyond the username.
  const bare = { id: 'u_b', username: 'Bare' };
  assert.deepEqual(bookingCustomer(bare), { firstName: 'Bare', phone: '' });
  assert.deepEqual(bookingPlayerOf(bare), { name: 'Bare' });
});

// ---- Who is told ----

test('notices: a private game invites only; circles narrow the followers and add their members', () => {
  const game = { id: 'g1', createdBy: 'org', date: '2026-12-08', time: '10:10', location: 'X', invitedIds: ['a', 'org', 'a'], targetCommunities: [] };
  const payload = { gameId: 'g1', from: 'Org', gameDate: '2026-12-08', gameTime: '10:10', gameLocation: 'X' };
  assert.deepEqual(createNotices({ game: { ...game, isPrivate: true }, from: 'Org', followerIds: ['f1'] }), [['a', { type: 'invite', ...payload }]]);
  assert.deepEqual(createNotices({ game, from: 'Org', followerIds: ['a', 'f1', 'org'] }).map(([id, n]) => [id, n.type]),
    [['a', 'invite'], ['f1', 'new_game']]);
  const members = [
    { id: 'f1', communities: ['eagle'] }, { id: 'f2', communities: ['star'] }, { id: 'm3', communities: ['eagle'] },
    { id: 'm4', communities: ['eagle'], status: 'hold' }, { id: 'org', communities: ['eagle'] }, null,
  ];
  assert.deepEqual(createNotices({ game: { ...game, targetCommunities: ['eagle'] }, from: 'Org', followerIds: ['f1', 'f2'], members }).map(([id, n]) => [id, n.type]),
    [['a', 'invite'], ['f1', 'new_game'], ['m3', 'new_game']]);
});

test('a notice is stored with V1\'s id and its own time', () => {
  assert.deepEqual(noticeRecord({ type: 'invite', gameId: 'g1', from: 'Org' }, NOW, RANDOM),
    { type: 'invite', gameId: 'g1', from: 'Org', id: 'n_1796637600000_f9tf', createdAt: NOW });
});

test('who can be invited: not the member, not one on hold, not the system\'s admin; by username', () => {
  const members = [
    { id: 'u_z', username: 'Zolboo' }, { id: 'u_me', username: 'Temuulen' }, { id: 'u_h', username: 'Held', status: 'hold' },
    { id: 'admin_uid', username: 'admin' }, { id: 'u_a', username: 'Anar' }, { id: 'u_n', name: 'Bold' }, null, { username: 'no id' },
  ];
  assert.deepEqual(invitableMembers(members, 'u_me').map(m => m.id), ['u_a', 'u_n', 'u_z']);
  assert.deepEqual(invitableMembers(null, 'u_me'), []);
});

// ---- What the form offers ----

test('the form opens on V1\'s choices', () => {
  assert.deepEqual(CREATE_DEFAULTS, { time: '08:00', holes: 'full18', format: 'stroke', scoreMode: 'comp', groupSize: 4 });
  assert.equal(CREATE_HOURS[0], '06');
  assert.equal(CREATE_HOURS.at(-1), '20');
  assert.deepEqual(CREATE_MINUTES, ['00', '10', '20', '30', '40', '50']);
  assert.equal(isBookableCourse('Sky Resort Golf Club'), true);
  assert.equal(isBookableCourse(' Sky Resort Golf Club '), true);
  assert.equal(isBookableCourse('Chinggis Khaan Golf Course'), false);
  assert.equal(isBookableCourse(null), false);
});

test('the back nine is offered from 16:00, and a round no longer offered falls back to the 18', () => {
  assert.deepEqual(holesChoices('10:10'), ['full18', 'front9']);           // what V1 showed at 10:10
  assert.deepEqual(holesChoices('16:20'), ['full18', 'front9', 'back9']);  // …and at 16:20
  assert.deepEqual(holesChoices('15:50'), ['full18', 'front9']);
  assert.deepEqual(holesChoices('16:00'), ['full18', 'front9', 'back9']);
  assert.deepEqual(holesChoices(undefined), ['full18', 'front9']);
  assert.equal(holesAt('back9', '16:20'), 'back9');
  assert.equal(holesAt('back9', '10:10'), 'full18');
  assert.equal(holesAt('front9', '10:10'), 'front9');
  assert.equal(holesAt('nonsense', '10:10'), 'full18');
  assert.equal(teeSheetHoles('full18'), 18);
  assert.equal(teeSheetHoles('front9'), 9);
  assert.equal(teeSheetHoles('back9'), 9);
});

test('9/9 belongs to stroke play; another format scores the plain way and stroke play remembers', () => {
  assert.equal(scoreModeFor('stroke', 'comp'), 'comp');
  assert.equal(scoreModeFor('stroke', 'normal'), 'normal');
  assert.equal(scoreModeFor('stroke', undefined), 'comp');
  assert.equal(scoreModeFor('match', 'comp'), 'normal');
  assert.equal(scoreModeFor('scramble', 'comp'), 'normal');
});

test('the group is four at most, or what the tee time still seats, never past the app\'s limit', () => {
  assert.deepEqual(groupSizeChoices(null), [1, 2, 3, 4]);
  assert.deepEqual(groupSizeChoices(T10), [1, 2, 3, 4]);                    // what V1 showed with T10 picked
  assert.deepEqual(groupSizeChoices(TIMES[1]), [1, 2, 3]);
  assert.equal(groupSizeMax({ spotsLeft: 5 }), 5);
  assert.equal(groupSizeMax({ spotsLeft: 12 }), 8);
  assert.equal(groupSizeMax({ spotsLeft: 0 }), 4);
  assert.equal(groupSizeMax({}), 4);
});

// ---- The tee sheet ----

test('the tee sheet: free times only, morning and afternoon, each time once with its tees', () => {
  const sheet = teeSheet(TIMES);
  assert.equal(sheet.count, 4);
  assert.deepEqual(sheet.am.map(t => [t.time, t.tees.map(slotTeeLabel)]), [['09:10', ['T1']], ['10:10', ['T1', 'T10']]]);
  assert.deepEqual(sheet.pm.map(t => [t.time, t.tees.map(slotTeeLabel)]), [['14:00', ['T1']]]);
  assert.deepEqual(teeSheet(null), { am: [], pm: [], count: 0 });
  assert.equal(slotTeeLabel(null), '');
});

test('why a day has nothing to book', () => {
  const taken = (why, n) => Array.from({ length: n }, (_, i) => ({ slotId: `${why}${i}`, time: '09:00', status: 'unavailable', unavailableReason: why }));
  assert.equal(noSlotsWhy(taken('booking_too_soon', 3)), 'tooSoon');
  assert.equal(noSlotsWhy([...taken('holes_time_restricted', 3), ...taken('booked', 2)]), 'holesRestricted');
  assert.equal(noSlotsWhy(taken('booked', 3)), 'none');
  assert.equal(noSlotsWhy([]), 'none');
  assert.equal(noSlotsWhy(null), 'none');
});

test('a tee time picked earlier is found again on a fresh sheet, with that sheet\'s price and seats', () => {
  const nine = TIMES.map(s => (s.slotId === 's-1010-10' ? { ...s, price: 90000, spotsLeft: 2 } : s));
  assert.deepEqual(sameSlot(nine, T10), { ...T10, price: 90000, spotsLeft: 2 });
  assert.equal(sameSlot(nine.filter(s => s.slotId !== 's-1010-10'), T10), null);
  assert.equal(sameSlot(TIMES, TIMES[4]), null);        // no longer free
  assert.equal(sameSlot(TIMES, null), null);
  assert.equal(sameSlot(null, T10), null);
});

// ---- When ----

test('a time that has passed; a game too near another', () => {
  assert.equal(startsInPast({ date: '2026-12-07', time: '09:59' }, NOW), true);
  assert.equal(startsInPast({ date: '2026-12-07', time: '10:00' }, NOW), false);
  assert.equal(startsInPast({ date: '2026-12-08', time: '08:00' }, NOW), false);

  const when = { date: '2026-12-08', time: '10:10' };
  const g = (id, time, more = {}) => ({ id, date: '2026-12-08', time, groups: [[{ id: 'u_me' }]], ...more });
  assert.equal(timeConflict([g('a', '12:09')], 'u_me', when)?.id, 'a');
  assert.equal(timeConflict([g('a', '12:10')], 'u_me', when), null);                 // two hours apart is far enough
  assert.equal(timeConflict([g('a', '8:11')], 'u_me', when)?.id, 'a');               // '8:11' is read as 08:11
  assert.equal(timeConflict([g('a', '10:10', { status: 'deleted' })], 'u_me', when), null);
  assert.equal(timeConflict([g('a', '10:10', { groups: [[{ id: 'u_x' }]], waitingList: [{ id: 'u_me' }] })], 'u_me', when), null);
  assert.equal(timeConflict([g('a', '10:10', { groups: { 0: { 0: { id: 'u_me' } } } })], 'u_me', when)?.id, 'a');   // the database's shape for a list
  assert.equal(timeConflict([g('a', '10:10')], 'u_me', { ...when, id: 'a' }), null);  // the game itself
  assert.equal(timeConflict([g('a', '10:10', { date: '2026-12-09' })], 'u_me', when), null);
  assert.equal(timeConflict(null, 'u_me', when), null);
});

// ---- The booking calls ----

test('the booking system is asked at V1\'s addresses, or at the functions\' own once they are named', async () => {
  const asked = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    asked.push({ url: String(url), method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    const refuse = String(url).endsWith('/booking-holds') && asked.length > 6;
    return refuse
      ? { ok: false, status: 409, json: async () => ({ error: { code: 'SLOT_TAKEN', message: 'Slot is no longer available' } }) }
      : { ok: true, status: 200, json: async () => ({ times: TIMES, holdId: 'hold-77', bookingCode: 'K7Q2M', bookingId: 'bk-501' }) };
  };
  try {
    // As the site asks (these are the requests V1 made for the booked game).
    assert.deepEqual((await booking.getTeeTimes('2026-12-08', 1, 18)).times, TIMES);
    await booking.createHold(T10.slotId, 1, 18);
    await booking.confirmBooking('hold-77', bookingCustomer(me), [bookingPlayerOf(me)]);
    assert.deepEqual(asked, [
      { url: '/api/mtbogd/tee-times?date=2026-12-08&players=1&holes=18', method: 'GET', body: null },
      { url: '/api/mtbogd/booking-holds', method: 'POST', body: V1_HOLD_BODY },
      { url: '/api/mtbogd/bookings', method: 'POST', body: V1_CONFIRM_BODY },
    ]);

    // As the mobile app asks: the same requests, at the functions.
    booking.setBookingApi({ proxy: 'https://fn.example/mtbogdProxy/', syncPlayers: 'https://fn.example/syncBookingPlayers', cancel: 'https://fn.example/cancelGameBooking' });
    asked.length = 0;
    await booking.getTeeTimes('2026-12-08', 1, 9);
    await booking.updateBookingPlayers('g1', [{ name: 'A' }]);
    await booking.cancelBooking('g1');
    assert.deepEqual(asked.map(a => a.url), [
      'https://fn.example/mtbogdProxy/tee-times?date=2026-12-08&players=1&holes=9',
      'https://fn.example/syncBookingPlayers',
      'https://fn.example/cancelGameBooking',
    ]);
    // An address left out, or an empty one, keeps what was set.
    booking.setBookingApi({ proxy: '' });
    booking.setBookingApi(null);
    asked.length = 0;
    await booking.getQpayStatus('bk-501');
    assert.equal(asked[0].url, 'https://fn.example/mtbogdProxy/bookings/bk-501/qpay-status');

    // A refusal carries the club's message, its status and its code — what createGame logs.
    asked.length = 7;
    await assert.rejects(booking.createHold(T10.slotId, 1, 18), (err) => {
      assert.equal(err.message, 'Slot is no longer available');
      assert.equal(err.status, 409);
      assert.equal(err.code, 'SLOT_TAKEN');
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
    booking.setBookingApi({ proxy: '/api/mtbogd', syncPlayers: '/api/sync-players', cancel: '/api/cancel-booking' });
  }
});
