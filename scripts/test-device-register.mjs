// packages/core/src/device-access.js — a phone or a browser in the club's
// list of devices, apart from any database: the role a member's device is
// listed with, whether the entry that is there stands, and how a refusal is
// told from a failure. V1's store has its own lines for these (src/store.js:
// deviceRoleFor, ensureDeviceAccess, isPermissionDenied). This file runs the
// two V1 exports beside the shared ones, restates the one line V1 keeps
// inside a function that talks to the database, and holds the shared rules to
// both — then says where they part on purpose. Nothing here reads a database:
// V1's store is never started, so it runs in its local mode.
// Run with: npm run test:mp

globalThis.localStorage ??= {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};

const store = await import('../src/store.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_ROLES, deviceRoleFor, deviceRegistration, deviceRoleAfter, isRefusal } from '../packages/core/src/device-access.js';

const NOW = 1787389800000;
const ADMIN = { id: 'u_adm', role: 'admin', name: 'Админ' };
const MARSHAL = { id: 'u_mar', role: 'marshal', name: 'Маршал' };
const MEMBER = { id: 'u_gan', role: 'user', name: 'Ганболд Бат' };
const BARE = { id: 'u_bare' };                    // no role, no name
const USERS = [ADMIN, MARSHAL, MEMBER, BARE];

// What a device's place in the list can hold: nothing; this member's own entry at each role; another member's at
// each role; entries with parts missing; and things that are no entry.
const entriesFor = (user) => [
  null,
  ...DEVICE_ROLES.map(role => ({ role, userId: user.id, name: 'x', at: 1 })),
  ...DEVICE_ROLES.map(role => ({ role, userId: 'u_else', name: 'x', at: 1 })),
  { userId: user.id }, { role: 'player' }, { role: 'owner', userId: user.id }, { role: '', userId: user.id }, {},
  true, 'player', 7, [], ['player']
];

// V1's line, as it stands inside ensureDeviceAccess (src/store.js) — it is not exported, and the function around it
// asks the database.
const V1_RANK = { admin: 3, scorer: 2, player: 1 };
const v1Writes = (cur, user) => {
  const want = store.deviceRoleFor(user);
  return !cur || ((V1_RANK[cur.role] || 0) <= (V1_RANK[want] || 0) && (cur.role !== want || cur.userId !== user.id));
};

test('the role a member’s device is listed with is V1’s', () => {
  for (const user of [...USERS, null, undefined, { role: 'coach' }, {}]) {
    assert.equal(deviceRoleFor(user), store.deviceRoleFor(user), JSON.stringify(user));
  }
  assert.equal(deviceRoleFor(ADMIN), 'admin');
  assert.equal(deviceRoleFor(MARSHAL), 'scorer');
  assert.equal(deviceRoleFor(MEMBER), 'player');
  assert.equal(deviceRoleFor(BARE), 'player');
  assert.equal(deviceRoleFor(null), null);
  assert.deepEqual(DEVICE_ROLES, ['player', 'scorer', 'admin']);
});

test('an entry is written exactly where V1 writes one, and holds what V1 writes', () => {
  let cases = 0;
  for (const user of USERS) {
    for (const cur of entriesFor(user)) {
      const written = deviceRegistration(cur, user, NOW);
      assert.equal(written !== null, v1Writes(cur, user), `${JSON.stringify(cur)} for ${user.id}`);
      if (written) assert.deepEqual(written, { role: store.deviceRoleFor(user), userId: user.id, name: user.name || '', at: NOW });
      cases += 1;
    }
  }
  assert.equal(cases, 4 * 17, 'every entry was tried for every member');
});

test('by hand: what stands and what is written anew', () => {
  const mine = { role: 'player', userId: 'u_gan', name: 'Ганболд Бат', at: 5 };
  assert.equal(deviceRegistration(mine, MEMBER, NOW), null, 'the member’s own entry at their own role stands');
  assert.deepEqual(deviceRegistration(null, MEMBER, NOW), { role: 'player', userId: 'u_gan', name: 'Ганболд Бат', at: NOW }, 'no entry: one is written');
  assert.deepEqual(deviceRegistration({ ...mine, userId: 'u_else' }, MEMBER, NOW)?.userId, 'u_gan', 'another member’s at the same role: this member’s is written');
  assert.equal(deviceRegistration({ role: 'scorer', userId: 'u_else' }, MEMBER, NOW), null, 'a device approved by hand above the member’s role is never brought down');
  assert.equal(deviceRegistration({ role: 'admin', userId: 'u_else' }, MARSHAL, NOW), null);
  assert.equal(deviceRegistration({ role: 'player', userId: 'u_mar' }, MARSHAL, NOW)?.role, 'scorer', 'a marshal’s phone listed as a player’s is raised');
  assert.equal(deviceRegistration({ role: 'scorer', userId: 'u_adm' }, ADMIN, NOW)?.role, 'admin');
  assert.equal(deviceRegistration(mine, BARE, NOW)?.name, '', 'a member with no name is listed with none');
});

test('nobody is listed: no member, or one with no id', () => {
  for (const user of [null, undefined, {}, { role: 'admin' }, { id: '' }, { id: 7, role: 'admin' }]) {
    for (const cur of [null, { role: 'admin', userId: 'u_else' }, { role: 'player', userId: '' }, { role: 'owner' }, 'player']) {
      assert.equal(deviceRegistration(cur, user, NOW), null, JSON.stringify([user, cur]));
      assert.equal(deviceRoleAfter(cur, user, NOW), null, JSON.stringify([user, cur]));
    }
  }
});

test('the role a device has afterwards: the one written, or the one that stood', () => {
  assert.equal(deviceRoleAfter(null, MEMBER, NOW), 'player');
  assert.equal(deviceRoleAfter({ role: 'player', userId: 'u_gan' }, MEMBER, NOW), 'player');
  assert.equal(deviceRoleAfter({ role: 'scorer', userId: 'u_else' }, MEMBER, NOW), 'scorer', 'the higher role that stood');
  assert.equal(deviceRoleAfter({ role: 'admin', userId: 'u_else' }, MEMBER, NOW), 'admin');
  assert.equal(deviceRoleAfter({ role: 'player', userId: 'u_adm' }, ADMIN, NOW), 'admin');
  for (const user of USERS) {
    for (const cur of entriesFor(user)) {
      // V1: `role: write ? want : cur.role`.
      assert.equal(deviceRoleAfter(cur, user, NOW), v1Writes(cur, user) ? store.deviceRoleFor(user) : cur.role);
    }
  }
});

test('a refusal is told from a failure as V1 tells it', () => {
  const errors = [
    { code: 'PERMISSION_DENIED', message: 'PERMISSION_DENIED: Permission denied' },
    { code: 'permission_denied' },
    new Error("permission_denied at /mpDevices/x: Client doesn't have permission to access the desired data."),
    new Error('Permission denied'),
    'PERMISSION_DENIED: Permission denied',
    { code: 'NETWORK_ERROR', message: 'network' },
    new Error('Error: Client is offline.'),
    new Error('boom'), 'timeout', null, undefined, {}, 0, { message: 7 }
  ];
  for (const err of errors) assert.equal(isRefusal(err), store.isPermissionDenied(err), String(err?.message ?? err));
  assert.equal(isRefusal(errors[0]), true);
  assert.equal(isRefusal(errors[2]), true);
  assert.equal(isRefusal(errors[6]), false, 'no connection is not a refusal');
  assert.equal(isRefusal(null), false);
});

// ---- Where the shared rule parts from V1's line, on purpose ----

test('NOT V1’S: a role the ladder does not have ranks under every one it has, whatever it is called', () => {
  // A name every object answers to: V1 looks it up among them, finds something that is no rank, and leaves the entry.
  for (const role of ['constructor', 'toString', 'hasOwnProperty']) {
    const cur = { role, userId: 'u_else' };
    assert.equal(v1Writes(cur, MEMBER), false, `V1 leaves «${role}» as it is`);
    assert.deepEqual(deviceRegistration(cur, MEMBER, NOW), { role: 'player', userId: 'u_gan', name: 'Ганболд Бат', at: NOW });
    assert.equal(deviceRoleAfter(cur, MEMBER, NOW), 'player');
  }
});
