import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GHIN_STAGE, ghinVisibleTo } from '@ubgolf/core/ghin';
import { ACCOUNT_PAGES, accountCard, accountHandicap, badgeText, memberSinceYear, noticeCount, seesAdmin } from '../src/account/account-model.ts';

const now = new Date(2026, 4, 15, 13, 30).getTime();
const on = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();

// ---- Since when ----

test('member since: the year the record was made', () => {
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: on(2026, 3, 2) }, now), 2026);
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: on(2025, 12, 31) }, now), 2025);
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: String(on(2025, 6, 1)) }, now), 2025, 'a number kept as text');
});

test('member since: a record with no date says it in its id, which was made of the moment', () => {
  const made = on(2025, 9, 14);
  assert.equal(memberSinceYear({ id: `u_${made}_k3x9ab` }, now), 2025);
  // The record's own date comes first when both are there.
  assert.equal(memberSinceYear({ id: `u_${made}_k3x9ab`, createdAt: on(2026, 1, 5) }, now), 2026);
});

test('member since: nothing that is not a date', () => {
  assert.equal(memberSinceYear(null, now), null);
  assert.equal(memberSinceYear({ id: 'me' }, now), null);
  assert.equal(memberSinceYear({ id: 'admin_uid', createdAt: 0 }, now), null);
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: 12345 }, now), null, 'long before any member');
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: 'soon' }, now), null);
  assert.equal(memberSinceYear({ id: 'u_1', createdAt: now + 3 * 24 * 60 * 60 * 1000 }, now), null, 'a day that has not come');
  assert.equal(memberSinceYear({ id: 'u_123_abc' }, now), null, 'an id not made of a moment');
});

test('member since: a bad date in the record still leaves the id to go by', () => {
  const made = on(2025, 9, 14);
  assert.equal(memberSinceYear({ id: `u_${made}_k3x9ab`, createdAt: 0 }, now), 2025);
});

// ---- The card ----

test('the card: «БТ», «Б. Тэмүүлэн», and the year', () => {
  assert.deepEqual(
    accountCard({ id: 'u_1', firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka', createdAt: on(2026, 3, 2) }, now),
    { initials: 'БТ', name: 'Б. Тэмүүлэн', since: 2026 },
  );
});

test('the card: a member with only a nickname', () => {
  assert.deepEqual(accountCard({ id: 'me', username: 'BatGolfer' }, now), { initials: 'B', name: 'BatGolfer', since: null });
});

// ---- The Handicap Index ----

test('the Handicap Index is GHIN\'s, for whoever V1 shows GHIN to, with a GHIN number', () => {
  const admin = { id: 'a', role: 'admin', ghinNumber: '1234567' };
  const member = { id: 'm', role: 'user', ghinNumber: '1234567' };
  const record = { number: '1234567', found: true, hi: '14.2', env: 'production' };
  // One switch for V1 and V2: whatever it is set to, both follow it.
  for (const who of [admin, member]) {
    const shown = ghinVisibleTo(GHIN_STAGE, who);
    assert.deepEqual(accountHandicap(who, record), shown ? { index: '14.2', trial: false } : null, who.role);
  }
});

test('no GHIN number, no handicap: the app has none of its own to put there', () => {
  assert.equal(accountHandicap({ id: 'a', role: 'admin' }, { hi: '14.2' }), null);
  assert.equal(accountHandicap({ id: 'a', role: 'admin', ghinNumber: '12' }, { hi: '14.2' }), null);
  assert.equal(accountHandicap(null, { hi: '14.2' }), null);
});

test('the Handicap Index as the guide writes it, marked when it is trial data', () => {
  const admin = { id: 'a', role: 'admin', ghinNumber: '1234567' };
  if (!ghinVisibleTo(GHIN_STAGE, admin)) return;   // GHIN switched off for everyone: nothing to read
  assert.deepEqual(accountHandicap(admin, { hi: '+1.2', env: 'staging' }), { index: '+1.2', trial: true });
  assert.deepEqual(accountHandicap(admin, { hi: '9' }), { index: '9.0', trial: false });
  assert.deepEqual(accountHandicap(admin, { found: false }), { index: '—', trial: false });
  assert.deepEqual(accountHandicap(admin, null), { index: '—', trial: false }, 'nothing read for this number yet');
});

// ---- The admin's row ----

test('the way to the admin console is an admin\'s alone', () => {
  assert.equal(seesAdmin({ id: 'a', role: 'admin' }), true);
  assert.equal(seesAdmin({ id: 'm', role: 'marshal' }), false);
  assert.equal(seesAdmin({ id: 'm', role: 'user' }), false);
  assert.equal(seesAdmin({ id: 'm' }), false);
  assert.equal(seesAdmin(null), false);
});

// ---- Notices ----

test('the notices are counted as V1\'s bell counts them', () => {
  const g = { gameId: 'g1', gameDate: '2026-05-16', gameTime: '09:20' };
  const notices = [
    { id: 'n1', type: 'invite', ...g },
    { id: 'n2', type: 'player_joined', ...g },                                             // the same game: once
    { id: 'n3', type: 'new_game', gameId: 'g2', gameDate: '2026-05-15', gameTime: '09:00' }, // started this morning
    { id: 'n4', type: 'tn_sched', title: 'R2' },                                             // names no game
  ];
  assert.equal(noticeCount(notices, now), 2);
  assert.equal(noticeCount([], now), 0);
  assert.equal(noticeCount(null, now), 0);
});

test('the badge: nothing for none, the number, «99+» past ninety-nine', () => {
  assert.equal(badgeText(0), '');
  assert.equal(badgeText(-1), '');
  assert.equal(badgeText(NaN), '');
  assert.equal(badgeText(3), '3');
  assert.equal(badgeText(99), '99');
  assert.equal(badgeText(100), '99+');
});

// ---- Where the rows lead, for now ----

test('the rows lead to V1\'s pages until the app has its own', () => {
  assert.deepEqual(ACCOUNT_PAGES, { notices: '/', profile: '/profile', settings: '/profile/edit', admin: '/admin' });
});
