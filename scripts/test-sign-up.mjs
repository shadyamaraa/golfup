// scripts/test-sign-up.mjs
// A new person signs up from the app, and a member deletes their own
// account — the server half (functions/sign-up.js) run against a fake
// verify.mn and a stand-in database: who may start, what the ticket binds,
// that a second poll makes no second member, and what a delete refuses.
// Run with: npm run test:mp

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const su = createRequire(import.meta.url)('../functions/sign-up.js');
const pv = createRequire(import.meta.url)('../functions/phone-verify.js');
const KEY = 'vrf_test_key';
const NOW = Date.parse('2026-12-24T03:00:00.000Z');
const EXPIRES = '2026-12-24T03:05:00.000Z';
const NEW_ID = 'u_1798081200000_a1b2c3';

const users = () => ({
  u_a: { id: 'u_a', name: 'Bat', phone: '99119007', status: 'active' },
});

function provider(state = 'PENDING', { http = 200 } = {}) {
  const calls = [];
  const fetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    const isCreate = (opts.method || 'GET') === 'POST';
    const body = isCreate
      ? { sessionId: 'sess-9', shortcode: '144773', text: calls.at(-1).body.text, expiresAt: EXPIRES }
      : { sessionId: 'sess-9', sessionStatus: state, expiresAt: EXPIRES };
    return { ok: http >= 200 && http < 300, status: http, json: async () => body };
  };
  return { fetch, calls };
}

const start = (body, over = {}) => {
  const p = over.provider || provider();
  return su.signUpStart({ apiKey: KEY, fetch: p.fetch, loadUsers: async () => over.users || users(), now: () => NOW, code: () => '123456', newId: () => NEW_ID }, body);
};

function db(initial = users()) {
  const state = { users: structuredClone(initial), priv: {}, made: 0, claims: {} };
  return {
    state,
    loadUsers: async () => Object.fromEntries(Object.entries(state.users).map(([k, u]) => [k, { ...u, ...(state.priv[k] || {}) }])),
    // As the transaction does: one step on the claim as it stands.
    claimPhone: async (phone, id, now) => {
      const next = su.claimStep(state.claims[phone], id, now);
      if (next !== undefined) state.claims[phone] = next;
      return state.claims[phone].memberId;
    },
    createMember: async (id, { pub, priv }) => { state.made++; state.users[id] = pub; state.priv[id] = priv; },
    mintToken: async (e164, memberId) => ({ token: `tok:${memberId}:${e164}`, uid: 'uid-' + memberId }),
  };
}

const check = (session, over = {}) => {
  const p = over.provider || provider('VERIFIED');
  const d = over.db || db();
  return su.signUpCheck({ apiKey: KEY, fetch: p.fetch, loadUsers: d.loadUsers, claimPhone: d.claimPhone, createMember: d.createMember, mintToken: d.mintToken, now: () => over.now || NOW }, session);
};

// ---- Names ----

test('names: tidied; letters of any script, spaces, hyphens, apostrophes and dots; at most 40', () => {
  assert.equal(su.cleanName('  Болд   Бат '), 'Болд Бат');
  assert.equal(su.cleanName("O'Neil-Smith Jr."), "O'Neil-Smith Jr.");
  assert.equal(su.cleanName('김민준'), '김민준');
  for (const bad of ['', '   ', '<b>x</b>', 'a'.repeat(41), '1abc', '-Bold', 'Бат\u0000', null]) assert.equal(su.cleanName(bad), null, String(bad));
});

// ---- Start ----

test('start: a new Mongolian number with a name opens a session; the ticket binds the id, the phone and the name', async () => {
  const p = provider();
  const out = await start({ phone: '9911-2233', firstName: 'Болд', lastName: 'Бат' }, { provider: p });
  assert.equal(out.status, 200);
  assert.equal(out.body.memberId, NEW_ID);
  assert.equal(out.body.phone, '99112233');
  assert.equal(out.body.firstName, 'Болд');
  assert.equal(p.calls[0].body.phone, '99112233');
  assert.ok(su.ticketOk(KEY, out.body, out.body.ticket));
  assert.ok(!su.ticketOk(KEY, { ...out.body, lastName: 'Өөр' }, out.body.ticket), 'another name is not this ticket');
  assert.ok(!pv.ticketOk(KEY, out.body, out.body.ticket), 'not a sign-in ticket');
});

test('start: a member\'s phone is told to sign in; a foreign number, a missing name and no key are refused', async () => {
  assert.equal((await start({ phone: '99119007', firstName: 'A', lastName: 'B' })).body.error.code, 'ALREADY_MEMBER');
  assert.equal((await start({ phone: '+82 10 1234 5678', firstName: 'A', lastName: 'B' })).body.error.code, 'UNSUPPORTED_PHONE');
  assert.equal((await start({ phone: '99112233', firstName: 'A' })).body.error.code, 'BAD_NAME');
  const none = await su.signUpStart({ apiKey: '', fetch: async () => { throw new Error('no'); }, loadUsers: async () => ({}) }, { phone: '99112233', firstName: 'A', lastName: 'B' });
  assert.equal(none.body.error.code, 'NOT_CONFIGURED');
});

test('a new member\'s id is made as V1 makes one', () => {
  assert.match(su.newMemberId(NOW), /^u_\d+_[0-9a-f]{6}$/);
});

// ---- Check ----

test('check: before the SMS, PENDING and nothing is written', async () => {
  const s = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const d = db();
  const out = await check(s, { provider: provider('PENDING'), db: d });
  assert.equal(out.body.status, 'PENDING');
  assert.equal(d.state.made, 0);
});

test('check: once the SMS is in, the member is written both halves, signed in, and a second poll makes no second member', async () => {
  const s = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const d = db();
  const out = await check(s, { db: d });
  assert.equal(out.body.status, 'VERIFIED');
  assert.equal(out.body.memberId, NEW_ID);
  assert.equal(out.body.created, true);
  assert.equal(out.body.token, `tok:${NEW_ID}:+97699112233`);
  const pub = d.state.users[NEW_ID];
  assert.equal(pub.firstName, 'Болд');
  assert.equal(pub.lastName, 'Бат');
  assert.equal(pub.role, 'user');
  assert.equal(pub.status, 'active');
  assert.equal(pub.signedUpFrom, 'app');
  assert.equal(pub.phone, undefined, 'the phone is never on the public half');
  assert.deepEqual(d.state.priv[NEW_ID], { phone: '99112233' });
  const again = await check(s, { db: d });
  assert.equal(again.body.status, 'VERIFIED');
  assert.equal(again.body.created, false);
  assert.equal(d.state.made, 1);
});

test('check: a phone that became someone else\'s meanwhile is theirs; this one is told to sign in', async () => {
  const s = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const d = db({ ...users(), u_b: { id: 'u_b', phone: '99112233', status: 'active' } });
  const out = await check(s, { db: d });
  assert.equal(out.body.error.code, 'ALREADY_MEMBER');
  assert.equal(d.state.made, 0);
});

test('check: a ticket that was not made here, or a changed name, writes nothing', async () => {
  const s = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const d = db();
  for (const bad of [{ ...s, ticket: 'x' }, { ...s, firstName: 'Өөр' }, { ...s, memberId: 'u_a' }, { ...s, phone: '88112233' }]) {
    const out = await check(bad, { db: d });
    assert.equal(out.body.error.code, 'BAD_TICKET');
  }
  assert.equal(d.state.made, 0);
});

test('check: long after the session, EXPIRED', async () => {
  const s = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const out = await check(s, { now: Date.parse(EXPIRES) + 11 * 60000 });
  assert.equal(out.body.status, 'EXPIRED');
});

// ---- Deleting one's own account ----

function account({ role = 'user', games = {}, badToken = false, lessons = null, programs = null } = {}) {
  const done = [];
  const deps = {
    verifyIdToken: async () => { if (badToken) throw new Error('bad'); return { uid: 'uid-1', memberId: 'u_a' }; },
    loadUser: async (id) => (id === 'u_a' ? { id, role } : null),
    loadGamesFrom: async (day) => { done.push(['games', day]); return games; },
    loadLessons: async () => lessons,
    loadPrograms: async () => programs,
    removeMember: async (id) => { done.push(['remove', id]); },
    deleteIdentity: async (uid) => { done.push(['identity', uid]); },
    now: () => NOW,
  };
  return { deps, done };
}

test('delete: a member with no game to come loses their record and their sign-in identity', async () => {
  const a = account({ games: { g0: { date: '2026-12-01', groups: [[{ id: 'u_a' }]] } } });
  const out = await su.deleteAccount(a.deps, { idToken: 't' });
  assert.equal(out.status, 200);
  assert.deepEqual(a.done, [['games', '2026-12-24'], ['remove', 'u_a'], ['identity', 'uid-1']]);
  assert.ok(su.MEMBER_PATHS('u_a').includes('userPrivate/u_a'));
  assert.ok(su.MEMBER_PATHS('u_a').includes('userSecrets/u_a'));
});

test('delete: refused while in a game to come (seated, waiting or theirs), for staff, and without a good token', async () => {
  for (const games of [
    { g: { date: '2026-12-24', groups: [[{ id: 'u_a' }]] } },
    { g: { date: '2026-12-30', groups: [[]], waitingList: [{ id: 'u_a' }] } },
    { g: { date: '2026-12-30', createdBy: 'u_a', groups: [[{ id: 'u_x' }]] } },
  ]) {
    const a = account({ games });
    assert.equal((await su.deleteAccount(a.deps, { idToken: 't' })).body.error.code, 'IN_GAME');
    assert.ok(!a.done.some(d => d[0] === 'remove'));
  }
  const gone = account({ games: { g: { date: '2026-12-30', status: 'deleted', groups: [[{ id: 'u_a' }]] } } });
  assert.equal((await su.deleteAccount(gone.deps, { idToken: 't' })).status, 200, 'a deleted game holds no one');
  assert.equal((await su.deleteAccount(account({ role: 'admin' }).deps, { idToken: 't' })).body.error.code, 'STAFF');
  assert.equal((await su.deleteAccount(account({ badToken: true }).deps, { idToken: 't' })).body.error.code, 'BAD_TOKEN');
});

test('check: two sign-ups for one phone verified at once make one member; the other is told to sign in', async () => {
  const d = db();
  // Both polls find no owner before either writes: the claim decides.
  const loadUsers = d.loadUsers;
  const seen = await loadUsers();
  d.loadUsers = async () => seen;
  const one = (await start({ phone: '99112233', firstName: 'Болд', lastName: 'Бат' })).body;
  const first = await check({ ...one, memberId: 'u_1_aaaaaa', ticket: su.signTicket(KEY, { ...one, memberId: 'u_1_aaaaaa' }) }, { db: d });
  const second = await check({ ...one, memberId: 'u_2_bbbbbb', ticket: su.signTicket(KEY, { ...one, memberId: 'u_2_bbbbbb' }) }, { db: d });
  assert.equal(first.body.status, 'VERIFIED');
  assert.equal(second.status, 409);
  assert.equal(second.body.error.code, 'ALREADY_MEMBER');
  assert.equal(d.state.made, 1);
  // The winner's second poll keeps its claim.
  assert.equal(su.claimStep({ memberId: 'u_1_aaaaaa', at: NOW }, 'u_1_aaaaaa', NOW + 5000).memberId, 'u_1_aaaaaa');
  // A claim that made no member long ago (deleted, or the number changed) gives way.
  assert.equal(su.claimStep({ memberId: 'u_1_aaaaaa', at: NOW }, 'u_3_cccccc', NOW + su.CLAIM_STALE_MS + 1).memberId, 'u_3_cccccc');
  assert.equal(su.claimStep({ memberId: 'u_1_aaaaaa', at: NOW }, 'u_3_cccccc', NOW + 1000), undefined);
});

test('delete: refused while a lesson is to come or a program request stands; a past lesson holds no one', async () => {
  const soon = account({ lessons: { c_s1: { coachId: 'c', slotId: 's1', start: NOW + 3600000, minutes: 60 } } });
  assert.equal((await su.deleteAccount(soon.deps, { idToken: 't' })).body.error.code, 'IN_LESSON');
  assert.ok(!soon.done.some(d => d[0] === 'remove'));
  const asked = account({ programs: { c_p1: { coachId: 'c', programId: 'p1', at: NOW - 1000 } } });
  assert.equal((await su.deleteAccount(asked.deps, { idToken: 't' })).body.error.code, 'IN_LESSON');
  const past = account({ lessons: { c_s0: { coachId: 'c', slotId: 's0', start: NOW - 2 * 3600000, minutes: 60 } } });
  assert.equal((await su.deleteAccount(past.deps, { idToken: 't' })).status, 200);
});

test('a game day is read in Ulaanbaatar time', () => {
  assert.equal(su.ubDay(Date.parse('2026-12-24T17:00:00Z')), '2026-12-25');
});
