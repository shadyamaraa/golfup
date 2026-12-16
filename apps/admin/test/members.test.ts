import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, wordsOf, type Key } from '../src/i18n.ts';
import { ROLES, STATUSES, dayOf, leftover, memberChange, memberRows, membersTable, roleWord, statusWord, type MemberChange, type MemberField } from '../src/model/members.ts';
import { ifSeen } from '../src/model/news.ts';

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

// ---- A change of a role or a status ----

const ROW = Object.fromEntries(memberRows(USERS).map(r => [r.id, r]));
/** The signed-in admin. */
const ME = 'u_gan';
/** The change a choice comes to, where it comes to one. */
function changeOf(id: string, field: MemberField, to: unknown): MemberChange {
  const d = memberChange(ROW[id], ME, field, to);
  assert.ok(d.ok, `${id} ${field} ${String(to)}`);
  return d.change;
}

test('a row keeps the role and the status as the database had them, whatever they are', () => {
  assert.deepEqual(ROW.u_gan.stored, { role: 'admin', status: 'active' });
  assert.deepEqual(ROW.u_tem.stored, { role: 'marshal', status: null });
  assert.deepEqual(ROW.u_ana.stored, { role: 'user', status: 'hold' });
  // A word the pages do not know reads as 'user', or as 'active'; what stands there is kept as it stands.
  assert.deepEqual([ROW.u_odd.role, ROW.u_odd.status, ROW.u_odd.stored], ['user', 'active', { role: 'superuser', status: 'whatever' }]);
  assert.deepEqual([ROW.u_hostile.role, ROW.u_hostile.stored], ['user', { role: { toString: 1 }, status: null }]);
});

test('the words are those of V1’s form, in its order, and the database’s rules know them', () => {
  const app = readFileSync(new URL('../../../src/app.js', import.meta.url), 'utf8');
  const optionsOf = (select: string) => {
    const from = app.indexOf(`<select id="${select}"`);
    assert.ok(from > 0, select);
    return [...app.slice(from, app.indexOf('</select>', from)).matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
  };
  assert.deepEqual(optionsOf('ae-role'), [...ROLES]);
  assert.deepEqual(optionsOf('ae-status'), [...STATUSES]);
  // The rules take a role and a status from an admin's own sign-in, and 'hold' is the word they read a member on hold by.
  const rules = JSON.parse(readFileSync(new URL('../../../database.rules.json', import.meta.url), 'utf8')).rules;
  for (const field of ['role', 'status']) assert.match(rules.users.$uid[field]['.validate'], /child\('role'\)\.val\(\) === 'admin'/, field);
  assert.match(rules.userPrivate['.read'], /child\('status'\)\.val\(\) !== 'hold'/);
  assert.deepEqual([...ROLES].sort(), ['admin', 'marshal', 'user']);
  assert.deepEqual([...STATUSES].sort(), ['active', 'hold']);
});

test('a change: a word of the field’s own, for another member, that the member does not read as already', () => {
  assert.deepEqual(memberChange(ROW.u_tem, ME, 'role', 'admin'), { ok: true, change: { id: 'u_tem', field: 'role', next: 'admin', seen: 'marshal' } });
  assert.deepEqual(memberChange(ROW.u_tem, ME, 'role', 'user'), { ok: true, change: { id: 'u_tem', field: 'role', next: 'user', seen: 'marshal' } });
  assert.deepEqual(memberChange(ROW.u_ana, ME, 'status', 'active'), { ok: true, change: { id: 'u_ana', field: 'status', next: 'active', seen: 'hold' } });
  // Where the record has no word, none is what the change stands on.
  assert.deepEqual(memberChange(ROW.u_tem, ME, 'status', 'hold'), { ok: true, change: { id: 'u_tem', field: 'status', next: 'hold', seen: null } });
  // A word the pages do not know is what the change stands on, as it stands.
  assert.deepEqual(memberChange(ROW.u_odd, ME, 'role', 'marshal'), { ok: true, change: { id: 'u_odd', field: 'role', next: 'marshal', seen: 'superuser' } });
  assert.deepEqual(memberChange(ROW.u_odd, ME, 'status', 'hold'), { ok: true, change: { id: 'u_odd', field: 'status', next: 'hold', seen: 'whatever' } });
  assert.deepEqual(memberChange(ROW.u_hostile, ME, 'role', 'admin'), { ok: true, change: { id: 'u_hostile', field: 'role', next: 'admin', seen: { toString: 1 } } });
  // Every word of each field can be chosen for a member who reads as another.
  for (const to of ROLES) assert.equal(memberChange(ROW.u_tem, ME, 'role', to).ok, to !== 'marshal', to);
  for (const to of STATUSES) assert.equal(memberChange(ROW.u_ana, ME, 'status', to).ok, to !== 'hold', to);
});

test('no change: what the member reads as already', () => {
  assert.deepEqual(memberChange(ROW.u_tem, ME, 'role', 'marshal'), { ok: false, problem: 'same' });
  assert.deepEqual(memberChange(ROW.u_ana, ME, 'status', 'hold'), { ok: false, problem: 'same' });
  // No word, and a word the pages do not know, read as 'user' and as 'active': choosing those writes nothing.
  assert.deepEqual(memberChange(ROW.u_tem, ME, 'status', 'active'), { ok: false, problem: 'same' });
  assert.deepEqual(memberChange(ROW.u_odd, ME, 'role', 'user'), { ok: false, problem: 'same' });
  assert.deepEqual(memberChange(ROW.u_odd, ME, 'status', 'active'), { ok: false, problem: 'same' });
  assert.deepEqual(memberChange(ROW.u_hostile, ME, 'role', 'user'), { ok: false, problem: 'same' });
});

test('no change: one’s own role or status, whatever is chosen', () => {
  for (const to of ROLES) assert.deepEqual(memberChange(ROW.u_gan, ME, 'role', to), { ok: false, problem: 'self' }, to);
  for (const to of STATUSES) assert.deepEqual(memberChange(ROW.u_gan, ME, 'status', to), { ok: false, problem: 'self' }, to);
  // Whoever is signed in: the same member can be changed by another, and cannot by themselves.
  assert.equal(memberChange(ROW.u_gan, 'u_tem', 'role', 'user').ok, true);
  assert.deepEqual(memberChange(ROW.u_tem, 'u_tem', 'role', 'admin'), { ok: false, problem: 'self' });
  // A key is the member's as it is written, letter for letter.
  assert.equal(memberChange(ROW.u_gan, 'U_GAN', 'role', 'user').ok, true);
  assert.equal(memberChange(ROW.u_gan, ' u_gan', 'role', 'user').ok, true);
});

test('no change: anything that is no word of the field’s own', () => {
  const told = (field: unknown, to: unknown) => memberChange(ROW.u_tem, ME, field as MemberField, to);
  for (const to of ['Admin', 'ADMIN', ' admin', 'admin ', 'superuser', 'hold', 'active', 'true', '', null, undefined, 0, 1, true, ['admin'], { role: 'admin' }]) {
    assert.deepEqual(told('role', to), { ok: false, problem: 'value' }, JSON.stringify(to));
  }
  for (const to of ['Hold', 'HOLD', ' hold', 'held', 'on hold', 'admin', 'user', 'marshal', '', null, undefined, 0, false, ['hold'], { status: 'hold' }]) {
    assert.deepEqual(told('status', to), { ok: false, problem: 'value' }, JSON.stringify(to));
  }
  // Nor any other place of the record.
  for (const field of ['name', 'id', 'phone', 'password', 'roles', 'Role', '', 'stored', '__proto__', 'constructor', null, undefined, 0]) {
    for (const to of ['admin', 'hold', 'user', 'active']) assert.deepEqual(told(field, to), { ok: false, problem: 'value' }, `${String(field)} ${to}`);
  }
  // A wrong word is told before whose record it is, and a word of the other field is a wrong word.
  assert.deepEqual(memberChange(ROW.u_gan, ME, 'role', 'boss'), { ok: false, problem: 'value' });
  assert.deepEqual(memberChange(ROW.u_gan, ME, 'status', 'admin'), { ok: false, problem: 'value' });
});

test('a change goes in where the word still stands or is the choice already, and nowhere else', () => {
  const admin = changeOf('u_tem', 'role', 'admin');
  const to = ifSeen(admin.seen, admin.next);
  assert.equal(to('marshal'), 'admin', 'as the page read it');
  assert.equal(to('admin'), 'admin', 'the choice already: a change that went through, tried again');
  for (const now of ['user', 'Marshal', 'superuser', '', 0, null, undefined, { toString: 1 }]) assert.equal(to(now), undefined, JSON.stringify(now));
  // Where the record had no word: no word still, or the choice.
  const hold = changeOf('u_tem', 'status', 'hold');
  const put = ifSeen(hold.seen, hold.next);
  assert.deepEqual([put(null), put(undefined), put('hold')], ['hold', 'hold', 'hold']);
  for (const now of ['active', 'whatever', '', 0, false]) assert.equal(put(now), undefined, JSON.stringify(now));
  // Where it held something that is no word: that same thing still.
  const odd = changeOf('u_hostile', 'role', 'marshal');
  const over = ifSeen(odd.seen, odd.next);
  assert.equal(over({ toString: 1 }), 'marshal');
  for (const now of [{ toString: 2 }, { toString: 1, more: 1 }, {}, 'user', null]) assert.equal(over(now), undefined, JSON.stringify(now));
  // The page's own copy is not what the change holds on to: it is what was read.
  assert.equal(ifSeen(ROW.u_odd.stored.role, 'marshal')('superuser'), 'marshal');
  assert.equal(ifSeen(ROW.u_odd.stored.role, 'marshal')('user'), undefined, 'not what it reads as');
});

test('what a deleted member’s change would leave: a record of a role or a status and nothing else', () => {
  for (const r of [{ role: 'admin' }, { status: 'hold' }, { role: 'user', status: 'active' }, { role: { odd: 1 } }]) assert.equal(leftover(r), true, JSON.stringify(r));
  for (const r of [null, undefined, {}, [], ['admin'], 'admin', 1, true, { name: 'A' }, { role: 'admin', name: 'A' }, { status: 'hold', id: 'u_1' }, { role: 'user', status: 'active', createdAt: 1 }, { roles: 'admin' }, { Role: 'admin' }]) {
    assert.equal(leftover(r), false, JSON.stringify(r));
  }
  // Nobody the page lists is such a record: a member has a name.
  for (const id of Object.keys(ROW)) assert.equal(leftover((USERS as Record<string, unknown>)[id]), false, id);
});

test('the words of a change, in both languages', () => {
  assert.deepEqual(STATUSES.map(s => statusWord(s, t)), ['Идэвхтэй', 'Түр хаасан']);
  assert.deepEqual(ROLES.map(r => roleWord(r, t)), ['Гишүүн', 'Маршал', 'UBGolf админ']);
  const notes: Key[] = ['mbRoleUserNote', 'mbRoleMarshalNote', 'mbRoleAdminNote', 'mbStatusActiveNote', 'mbStatusHoldNote', 'mbSelf', 'membersLead', 'mbNoRight'];
  const named: [Key, string[]][] = [
    ['mbAskRole', ['{name}', '{to}']], ['mbAskStatus', ['{name}', '{to}']], ['mbGone', ['{name}']], ['mbChangeLabel', ['{name}']], ['mbHoldKeepsRole', ['{role}', '{user}']],
  ];
  for (const lang of ['mn', 'en'] as const) {
    const words = wordsOf(lang);
    for (const key of notes) assert.ok(words[key].length > 20 && !words[key].includes('{'), `${lang} ${key}`);
    for (const [key, holds] of named) for (const part of holds) assert.ok(words[key].includes(part), `${lang} ${key} ${part}`);
  }
  assert.equal(t('mbAskRole', { name: 'Тэмүүлэн Дорж', to: roleWord('marshal', t) }), 'Тэмүүлэн Дорж: эрхийг «Маршал» болгох уу?');
  assert.equal(t('mbAskStatus', { name: 'Анар Сүх', to: statusWord('hold', t) }), 'Анар Сүх: төлөвийг «Түр хаасан» болгох уу?');
});
