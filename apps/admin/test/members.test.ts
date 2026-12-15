import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t } from '../src/i18n.ts';
import { dayOf, memberRows, membersTable, roleWord } from '../src/model/members.ts';

const MAY_14 = Date.UTC(2026, 4, 13, 20, 0); // 04:00 on 14 May in Ulaanbaatar
const USERS = {
  u_gan: { firstName: 'Ганболд', lastName: 'Бат', role: 'admin', status: 'active', ghinNumber: '1234567', createdAt: MAY_14 },
  u_tem: { firstName: 'Тэмүүлэн', lastName: 'Дорж', role: 'marshal', createdAt: MAY_14 },
  u_ana: { fullName: 'Анар Сүх', role: 'user', status: 'hold' },
  u_odd: { name: 'Odd One', role: 'superuser', status: 'whatever', ghinNumber: 42 },
  admin_uid: { name: 'System Admin', role: 'admin' },
  'bad key': { name: 'Not listed' },
  u_noname: { role: 'admin' },
  u_hostile: { firstName: { toString: 1 }, lastName: 'Хорт', role: { toString: 1 }, createdAt: { toString: 1 } },
};

test('every member there is to list, read soundly, in name order', () => {
  const rows = memberRows(USERS);
  assert.deepEqual(rows.map(r => [r.id, r.name, r.role, r.status, r.ghin, r.joined]), [
    ['u_ana', 'Анар Сүх', 'user', 'hold', '', ''],
    ['u_gan', 'Ганболд Бат', 'admin', 'active', '1234567', '2026.05.14'],
    ['u_tem', 'Тэмүүлэн Дорж', 'marshal', 'active', '', '2026.05.14'],
    ['u_hostile', 'Хорт', 'user', 'active', '', ''],
    // Mongolian's order puts the Cyrillic alphabet before the Latin.
    ['u_odd', 'Odd One', 'user', 'active', '', ''],
  ]);
  // Nothing that is no map of members is anybody.
  for (const raw of [null, undefined, 'x', 1, [], { toString: 1 }]) assert.deepEqual(memberRows(raw), []);
});

test('the table: counts before the filters; the search, the role and the status cut the rows', () => {
  const rows = memberRows(USERS);
  const all = membersTable(rows, { t });
  assert.deepEqual(all.counts, { all: 5, admin: 1, marshal: 1, user: 3, active: 4, hold: 1 });
  assert.equal(all.rows.length, 5);
  assert.deepEqual(membersTable(rows, { role: 'admin', t }).rows.map(r => r.id), ['u_gan']);
  assert.deepEqual(membersTable(rows, { status: 'hold', t }).rows.map(r => r.id), ['u_ana']);
  // Every word of the search, anywhere in the names, the GHIN number or the key; any case.
  assert.deepEqual(membersTable(rows, { query: 'бат ганболд', t }).rows.map(r => r.id), ['u_gan']);
  assert.deepEqual(membersTable(rows, { query: '12345', t }).rows.map(r => r.id), ['u_gan']);
  assert.deepEqual(membersTable(rows, { query: 'U_TEM', t }).rows.map(r => r.id), ['u_tem']);
  assert.deepEqual(membersTable(rows, { query: 'ганболд', role: 'marshal', t }).rows, []);
  assert.equal(membersTable(rows, { query: '   ', t }).rows.length, 5);
});

test('a day in Ulaanbaatar’s time; none for no moment; a role’s word', () => {
  assert.equal(dayOf(MAY_14), '2026.05.14');
  assert.equal(dayOf(null), '');
  assert.equal(dayOf(Number.NaN), '');
  assert.deepEqual(['admin', 'marshal', 'user'].map(r => roleWord(r as 'admin', t)), ['UBGolf админ', 'Маршал', 'Гишүүн']);
});
