import { test } from 'node:test';
import assert from 'node:assert/strict';
import { communityOptions } from '@ubgolf/core/game-list';
import { GHIN_STAGE } from '@ubgolf/core/ghin';
import { MOST_NAME } from '@ubgolf/core/member-list';
import { setLang, t } from '../src/i18n/index.ts';
import { MARK } from '../src/i18n/marks.ts';
import {
  listEntries, listIndexes, memberSheet, membersPage, seesIndexes, type BankRead, type Entry, type Indexes, type MemberRow,
} from '../src/members/members-model.ts';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A club, as the database hands it over (the members of scripts/test-member-list.mjs, and a few more) ----

const ME = 'u_1778000000000_me01';
const GANZO = 'u_1770000000001_ganzo1';
const BILGUUN = 'u_1770000000002_bilg02';
const NOMIN = 'u_1770000000003_nomin3';
const HELD = 'u_1770000000004_held04';
const OLD = 'u_1770000000005_old005';
const BLANK = 'u_1770000000006_blank6';
const LONER = 'u_1770000000007_loner7';
const BOLD_A = 'u_1770000000008_bolda8';
const BOLD_B = 'u_1770000000009_boldb9';

type Raw = Record<string, unknown>;
const USERS: Record<string, Raw> = {
  [ME]: { id: ME, username: 'temka', name: 'temka', firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Тэмүүлэн Бат', communities: ['club', 'eagle'], role: 'user', status: 'active', ghinNumber: '1234567' },
  [GANZO]: { id: GANZO, username: 'ganzo', name: 'ganzo', firstName: 'Ганзориг', lastName: 'Болд', communities: ['club'], role: 'user', status: 'active', ghinNumber: '7654321' },
  [BILGUUN]: { id: BILGUUN, username: 'bilguun', firstName: 'Билгүүн', lastName: 'Ганбат', communities: ['eagle', 'senior'], role: 'marshal', status: 'active', ghinNumber: '02223334' },
  [NOMIN]: { id: NOMIN, firstName: 'Номин', lastName: 'Сүх', communities: ['women'], role: 'user', status: 'active' },
  [HELD]: { id: HELD, username: 'tur', firstName: 'Түр', lastName: 'Хаасан', communities: ['club'], role: 'user', status: 'hold' },
  // Entered before a name was kept in two parts: the whole name, and the nickname.
  [OLD]: { id: OLD, username: 'zolboo', name: 'zolboo', fullName: 'Энхбат Золбоо', communities: [], role: 'user', status: 'active' },
  // A record with no name at all: nobody to list.
  [BLANK]: { id: BLANK, communities: ['club'], role: 'user', status: 'active' },
  // The given name alone, and it is the nickname too.
  [LONER]: { id: LONER, username: 'Ганаа', firstName: 'Ганаа', role: 'user', status: 'active' },
  // Two of one name.
  [BOLD_A]: { id: BOLD_A, username: 'bold_d', firstName: 'Болд', lastName: 'Дорж', communities: ['club'] },
  [BOLD_B]: { id: BOLD_B, username: 'bold_b', firstName: 'Болд', lastName: 'Бат', communities: ['eagle'] },
  admin_uid: { id: 'admin_uid', name: 'Admin', username: 'admin', role: 'admin', status: 'active', communities: ['club'] },
};
const CIRCLES = communityOptions({ 'найзууд': { id: 'найзууд', label: 'Найзууд', type: 'interest' } });
const GHIN = {
  [ME]: { number: '1234567', found: true, hi: '14.2', hiValue: 14.2, env: 'production' },
  [GANZO]: { number: '7654321', found: true, hi: '+1.2', hiValue: -1.2, env: 'staging' },
  [BILGUUN]: { number: 2223334, found: true, hi: 'NH', hiValue: null, env: 'production' },
  [NOMIN]: { number: '5556667', found: true, hi: '22.0', env: 'production' },
};

const ENTRIES = listEntries(USERS);
const VIEWER = { id: ME, role: 'user', communities: ['club', 'eagle'] };
const ADMIN = { ...VIEWER, role: 'admin' };

type Ctx = Parameters<typeof membersPage>[0];
/** The list as the member meets it, with whatever is put in its place. */
const page = (more: Partial<Ctx> = {}) => membersPage({
  entries: ENTRIES, circles: CIRCLES, viewer: VIEWER, follows: { [GANZO]: true, [NOMIN]: true }, followers: { [GANZO]: true, [BILGUUN]: true },
  indexes: undefined, circle: null, search: '', t, ...more,
});
const ids = (rows: { id: string }[]) => rows.map(r => r.id);
const rowOf = (rows: MemberRow[], id: string) => rows.find(r => r.id === id) as MemberRow;
const entryOf = (id: string) => ENTRIES.find(e => e.member.id === id) as Entry;

// ---- The members, each with the words of their row ----

test('every member there is to list, by given name', () => {
  // Latin letters come before Cyrillic ones; two «Болд» stand by their keys; «Түр» before «Тэмүүлэн», as the
  // alphabet has ү before э; the record with no name and the system's own are nobody.
  assert.deepEqual(ids(ENTRIES.map(e => e.member)), [OLD, BILGUUN, BOLD_A, BOLD_B, LONER, GANZO, NOMIN, HELD, ME]);
  assert.deepEqual(ENTRIES.map(e => e.name), ['zolboo', 'Г. Билгүүн', 'Д. Болд', 'Б. Болд', 'Ганаа', 'Б. Ганзориг', 'С. Номин', 'Х. Түр', 'Б. Тэмүүлэн']);
});

test('a row\'s words: the name as everywhere in the app, and under it what says more', () => {
  assert.deepEqual(entryOf(ME), { member: entryOf(ME).member, name: 'Б. Тэмүүлэн', sub: 'temka', initials: 'БТ', whole: 'Тэмүүлэн Бат', key: 'тэмүүлэн' });
  // No nickname: the whole name stands under the short one.
  assert.deepEqual([entryOf(NOMIN).name, entryOf(NOMIN).sub, entryOf(NOMIN).whole], ['С. Номин', 'Номин Сүх', 'Номин Сүх']);
  // No given name: the nickname is the name, and the whole name the record carries stands under it.
  assert.deepEqual([entryOf(OLD).name, entryOf(OLD).sub, entryOf(OLD).initials, entryOf(OLD).whole, entryOf(OLD).key], ['zolboo', 'Энхбат Золбоо', 'Z', 'Энхбат Золбоо', 'zolboo']);
  // Nothing says more than the name: no second line, and no whole name to tell.
  assert.deepEqual([entryOf(LONER).name, entryOf(LONER).sub, entryOf(LONER).whole, entryOf(LONER).initials], ['Ганаа', '', '', 'Г']);
});

test('a member with one name only is named by it', () => {
  const one = (record: Raw) => listEntries({ [GANZO]: record })[0];
  assert.deepEqual([one({ lastName: 'Болд' }).name, one({ lastName: 'Болд' }).sub, one({ lastName: 'Болд' }).key], ['Болд', '', 'болд']);
  assert.deepEqual([one({ fullName: 'Бат Тэмүүлэн' }).name, one({ fullName: 'Бат Тэмүүлэн' }).initials, one({ fullName: 'Бат Тэмүүлэн' }).key], ['Бат Тэмүүлэн', 'БТ', 'бат тэмүүлэн']);
  assert.deepEqual([one({ name: 'Саруул' }).name, one({ name: 'Саруул' }).sub], ['Саруул', '']);
  assert.deepEqual([one({ username: 'saruul', name: 'Саруул' }).name, one({ username: 'saruul', name: 'Саруул' }).sub], ['saruul', 'Саруул']);
  // The two parts of a name win over the whole name kept, which was once saved the family name first (V1: memberName).
  const both = one({ firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Бат Тэмүүлэн' });
  assert.deepEqual([both.name, both.sub, both.whole], ['Б. Тэмүүлэн', 'Тэмүүлэн Бат', 'Тэмүүлэн Бат']);
  // The old name is not said under the name: the whole name is, where there is no nickname.
  assert.equal(one({ firstName: 'Саруул', lastName: 'Бат', name: 'saraa' }).sub, 'Саруул Бат');
  // What the list runs by: the given name; where there is none the nickname, then the old name, then the whole name
  // kept, then the family name.
  assert.equal(one({ firstName: 'Саруул', username: 'aaa' }).key, 'саруул');
  assert.equal(one({ username: 'Saruul', name: 'Саруул', fullName: 'Бат Саруул', lastName: 'Бат' }).key, 'saruul');
  assert.equal(one({ name: 'Саруул', fullName: 'Бат Саруул', lastName: 'Бат' }).key, 'саруул');
  assert.equal(one({ fullName: 'Бат Саруул', lastName: 'Бат' }).key, 'бат саруул');
  // A name is no longer than the shared rule reads it.
  assert.equal(one({ firstName: 'Б'.repeat(MOST_NAME + 20) }).name, 'Б'.repeat(MOST_NAME));
  for (const none of [null, undefined, 'users', 7, [], { [GANZO]: 'a word' }, { [GANZO]: { role: 'user' } }]) assert.deepEqual(listEntries(none), []);
});

// ---- The list ----

test('the list as it opens: every member, the viewer\'s circles beside it', () => {
  const p = page();
  assert.deepEqual(p.tabs, [
    { key: 'all', circle: null, label: 'Бүх тоглогч', count: 9, on: true },
    { key: 'in:club', circle: 'club', label: 'Club', count: 4, on: false },
    { key: 'in:eagle', circle: 'eagle', label: 'Eagle', count: 3, on: false },
  ]);
  assert.deepEqual(ids(p.rows), ids(ENTRIES.map(e => e.member)));
  assert.deepEqual([p.empty, p.showsIndex, p.trial], [null, false, false]);
  assert.deepEqual(rowOf(p.rows, ME), {
    id: ME, name: 'Б. Тэмүүлэн', sub: 'temka', initials: 'БТ', you: true, follower: false, following: false, index: '', said: 'Б. Тэмүүлэн, Та, temka',
  });
  assert.deepEqual(rowOf(p.rows, GANZO), {
    id: GANZO, name: 'Б. Ганзориг', sub: 'ganzo', initials: 'БГ', you: false, follower: true, following: true, index: '', said: 'Б. Ганзориг, ganzo, Дагагч',
  });
  assert.deepEqual([rowOf(p.rows, BILGUUN).follower, rowOf(p.rows, BILGUUN).following], [true, false]);
  assert.deepEqual([rowOf(p.rows, NOMIN).follower, rowOf(p.rows, NOMIN).following], [false, true]);
  // A member on hold is listed like any other, as in V1.
  assert.ok(rowOf(p.rows, HELD));
});

test('a circle\'s tab shows its members, in the list\'s order', () => {
  const club = page({ circle: 'club' });
  assert.deepEqual(club.tabs.map(tab => tab.on), [false, true, false]);
  assert.deepEqual(ids(club.rows), [BOLD_A, GANZO, HELD, ME]);
  assert.deepEqual(ids(page({ circle: 'eagle' }).rows), [BILGUUN, BOLD_B, ME]);
  // The counts are each circle's own, whatever tab is open.
  assert.deepEqual(club.tabs.map(tab => tab.count), [9, 4, 3]);
});

test('a circle that is not among the tabs is every member', () => {
  for (const circle of ['senior', 'gone', '', 'all', 'toString']) {
    const p = page({ circle });
    assert.deepEqual(p.tabs.map(tab => tab.on), [true, false, false], circle);
    assert.equal(p.rows.length, 9);
  }
});

test('a viewer in no circle is shown every circle; one nobody is in says so', () => {
  const p = page({ viewer: { id: LONER, role: 'user' } });
  assert.deepEqual(p.tabs.map(tab => tab.circle), [null, ...CIRCLES.map((c: { id: string }) => c.id)]);
  assert.equal(p.tabs.find(tab => tab.circle === 'найзууд')?.label, 'Найзууд');
  const empty = page({ viewer: { id: LONER, role: 'user' }, circle: 'jci' });
  assert.deepEqual([empty.rows.length, empty.empty, empty.tabs.find(tab => tab.on)?.circle], [0, 'none', 'jci']);
  // The viewer's circles are read from the list, not from the record they signed in with.
  assert.deepEqual(page({ viewer: { id: ME, role: 'user', communities: ['women'] } }).tabs.map(tab => tab.circle), [null, 'club', 'eagle']);
  // A club with nobody to list.
  const nobody = membersPage({ entries: [], circles: CIRCLES, viewer: VIEWER, follows: null, followers: null, indexes: undefined, circle: null, search: '', t });
  assert.deepEqual([nobody.rows.length, nobody.empty, nobody.tabs[0].count], [0, 'none', 0]);
});

test('a name typed is looked for among every member, whatever circle is open', () => {
  const p = page({ circle: 'club', search: 'бил' });
  assert.deepEqual(ids(p.rows), [BILGUUN]);
  assert.deepEqual(p.tabs.map(tab => tab.on), [true, false, false]);
  assert.deepEqual(p.tabs.map(tab => tab.count), [9, 4, 3]);
  // Any part of a member's names, in small or large letters, a space more or less.
  assert.deepEqual(ids(page({ search: 'ГАНЗ' }).rows), [GANZO]);
  assert.deepEqual(ids(page({ search: 'temka' }).rows), [ME]);
  assert.deepEqual(ids(page({ search: '  сүх ' }).rows), [NOMIN]);
  assert.deepEqual(ids(page({ search: 'бат   тэмүүлэн' }).rows), [ME]);
  assert.deepEqual(ids(page({ search: 'Тэмүүлэн Бат' }).rows), [ME]);
  assert.deepEqual(ids(page({ search: 'энхбат' }).rows), [OLD]);
  assert.deepEqual(ids(page({ search: ' ЭНХБАТ   золбоо' }).rows), [OLD]);
  // From the first letter on.
  assert.deepEqual(ids(page({ search: 'z' }).rows), [OLD, GANZO]);
  // A space alone is no search.
  assert.equal(page({ circle: 'club', search: '   ' }).rows.length, 4);
});

test('those whose own name begins with what is typed come first', () => {
  // «бо»: the two Болд by their given name; then those it only turns up in, in the list's order: «Золбоо», Ганзориг Болд.
  assert.deepEqual(ids(page({ search: 'бо' }).rows), [BOLD_A, BOLD_B, OLD, GANZO]);
  // «га»: Ганаа and Ганзориг by given name, then Билгүүн Ганбат.
  assert.deepEqual(ids(page({ search: 'га' }).rows), [LONER, GANZO, BILGUUN]);
  // A nickname that begins with it counts as the name does.
  assert.deepEqual(ids(page({ search: 'b' }).rows), [BILGUUN, BOLD_A, BOLD_B, OLD]);
});

test('nobody answers to the name: the list says so', () => {
  const p = page({ search: 'ийм хүн байхгүй' });
  assert.deepEqual([p.rows.length, p.empty], [0, 'search']);
  // The record with no name and the system's own are not found either.
  assert.equal(page({ search: 'admin' }).rows.length, 0);
});

test('who follows whom is read as far as it can be', () => {
  for (const none of [null, undefined, 'follows', 7, true, [GANZO], Object.assign([], { [GANZO]: true }), { [GANZO]: false }, { [GANZO]: null }, { [GANZO]: 0 }, { [GANZO]: '' }, {}]) {
    const p = page({ follows: none, followers: none });
    assert.deepEqual([rowOf(p.rows, GANZO).following, rowOf(p.rows, GANZO).follower], [false, false], JSON.stringify(none));
  }
  // Anything kept under the member's key but nothing, as V1 reads it.
  for (const some of [{ [GANZO]: true }, { [GANZO]: 1 }, { [GANZO]: 'yes' }, { [GANZO]: { at: 5 } }]) {
    const p = page({ follows: some, followers: some });
    assert.deepEqual([rowOf(p.rows, GANZO).following, rowOf(p.rows, GANZO).follower], [true, true], JSON.stringify(some));
  }
  // The viewer's own row has neither, whatever is kept under their own key.
  const own = rowOf(page({ follows: { [ME]: true }, followers: { [ME]: true } }).rows, ME);
  assert.deepEqual([own.following, own.follower, own.you], [false, false, true]);
});

test('the circles are read as far as they can be before the list is cut by them', () => {
  const p = page({ circles: [{ id: 'club', label: 7 }, null, 'club', { id: 'club', label: ' Club\n house ' }, { id: 'eagle', label: 'Eagle' }, { id: 'eagle', label: 'Again' }] });
  assert.deepEqual(p.tabs.map(tab => [tab.circle, tab.label, tab.count]), [[null, 'Бүх тоглогч', 9], ['club', 'Club house', 4], ['eagle', 'Eagle', 3]]);
  for (const none of [null, undefined, 'circles', 7, {}]) assert.deepEqual(page({ circles: none }).tabs.map(tab => tab.circle), [null]);
  // A viewer the list does not hold — the system's own record — is shown the circles of the record they signed in with.
  assert.deepEqual(page({ viewer: { id: 'admin_uid', role: 'admin', communities: ['club'] } }).tabs.map(tab => tab.circle), [null, 'club']);
});

test('a member kept under a word the language knows is a member like any other', () => {
  const entries = listEntries({ name: { username: 'n' }, keys: { username: 'k' }, length: { username: 'l' }, [GANZO]: USERS[GANZO] });
  const p = membersPage({ entries, circles: CIRCLES, viewer: ADMIN, follows: {}, followers: {}, indexes: {}, circle: null, search: '', t });
  assert.deepEqual(p.rows.map(r => [r.id, r.index, r.following, r.follower]), [['keys', '–', false, false], ['length', '–', false, false], ['name', '–', false, false], [GANZO, '–', false, false]]);
  assert.deepEqual(p.rows.map(r => r.said), ['k', 'l', 'n', 'Б. Ганзориг, ganzo']);
});

// ---- A Handicap Index® ----

test('the trial switch decides who is shown the indexes', () => {
  assert.equal(GHIN_STAGE, 'admin');
  assert.equal(seesIndexes(VIEWER), false);
  assert.equal(seesIndexes(ADMIN), true);
  assert.equal(seesIndexes(null), false);
  assert.equal(seesIndexes({ id: ME, role: 'marshal' }), false);
});

test('the listed members\' indexes, each as the guide writes it', () => {
  const indexes = listIndexes(ENTRIES, GHIN);
  assert.deepEqual(indexes, {
    [ME]: { index: '14.2', trial: false },
    [GANZO]: { index: '+1.2', trial: true },
    [BILGUUN]: { index: 'NH', trial: false },
  });
  // The number behind it, where no word is kept: one decimal, «+» when better than scratch.
  assert.deepEqual(listIndexes(ENTRIES, { [ME]: { number: '1234567', hi: -0.5 }, [GANZO]: { number: '7654321', hi: 8 } }), {
    [ME]: { index: '+0.5', trial: false }, [GANZO]: { index: '8.0', trial: false },
  });
  // What is no index is none.
  assert.deepEqual(listIndexes(ENTRIES, { [ME]: { number: '1234567', hi: 'soon' }, [GANZO]: { number: '7654321', hi: '' } }), {});
  for (const none of [null, undefined, 'ghin', 5, []]) assert.deepEqual(listIndexes(ENTRIES, none), {});
  // An index the committee has set keeps its letter, as GHIN writes it; one withdrawn is none.
  assert.deepEqual(listIndexes(ENTRIES, { [ME]: { number: '1234567', hi: '12.3M' }, [GANZO]: { number: '7654321', hi: ' +1.2m ' }, [BILGUUN]: { number: '02223334', hi: 'WD' } }), {
    [ME]: { index: '12.3M', trial: false }, [GANZO]: { index: '+1.2M', trial: false },
  });
  assert.deepEqual(listIndexes(ENTRIES, { [ME]: { number: '1234567', hi: '12.3MM' }, [GANZO]: { number: '7654321', hi: 'M' }, [BILGUUN]: { number: '02223334', hi: '99.9M' } }), {});
  // No index is beyond fifty-four, so none is longer than six signs («+54.0M»).
  assert.deepEqual(listIndexes(ENTRIES, { [ME]: { number: '1234567', hi: 99999 }, [GANZO]: { number: '7654321', hi: '-54' }, [BILGUUN]: { number: '02223334', hi: 54 } }), {
    [GANZO]: { index: '+54.0', trial: false }, [BILGUUN]: { index: '54.0', trial: false },
  });
  assert.deepEqual(listIndexes(ENTRIES, { [GANZO]: { number: '7654321', hi: '-54M' } }), { [GANZO]: { index: '+54.0M', trial: false } });
});

test('the H.I.™ column: only for a viewer who is shown it, and empty until the indexes are read', () => {
  const indexes: Indexes = listIndexes(ENTRIES, GHIN);
  // A member is not shown the column, read or not.
  const member = page({ indexes });
  assert.deepEqual([member.showsIndex, member.trial, rowOf(member.rows, GANZO).index, rowOf(member.rows, GANZO).said], [false, false, '', 'Б. Ганзориг, ganzo, Дагагч']);
  // An admin, before the indexes are read: the column, and nothing in it.
  const before = page({ viewer: ADMIN });
  assert.deepEqual([before.showsIndex, before.trial, rowOf(before.rows, GANZO).index, rowOf(before.rows, NOMIN).index], [true, false, '', '']);
  // Read: the index GHIN® gave, and «–» for a member it gave none.
  const read = page({ viewer: ADMIN, indexes });
  assert.deepEqual([read.showsIndex, read.trial], [true, true]);
  assert.deepEqual([rowOf(read.rows, ME).index, rowOf(read.rows, GANZO).index, rowOf(read.rows, BILGUUN).index, rowOf(read.rows, NOMIN).index, rowOf(read.rows, OLD).index], ['14.2', '+1.2', 'NH', '–', '–']);
  assert.equal(rowOf(read.rows, GANZO).said, `Б. Ганзориг, ganzo, Дагагч, ${MARK.handicapIndex} +1.2`);
  assert.equal(rowOf(read.rows, NOMIN).said, 'С. Номин, Номин Сүх');
  // Trial figures are told of only where one is on the list as it is drawn.
  assert.equal(page({ viewer: ADMIN, indexes, circle: 'eagle' }).trial, false);
  assert.equal(page({ viewer: ADMIN, indexes, circle: 'club' }).trial, true);
  assert.equal(page({ viewer: ADMIN, indexes, search: 'номин' }).trial, false);
});

// ---- A member's own panel ----

const READING: BankRead = { state: 'reading' };
type SheetCtx = Parameters<typeof memberSheet>[0];
const sheet = (id: string, bank: BankRead, more: Partial<SheetCtx> = {}) => memberSheet({
  entry: entryOf(id), record: USERS[id], bank, circles: CIRCLES, viewerId: ME, lang: 'mn', t, ...more,
});
const read = (kept: unknown): BankRead => ({ state: 'read', kept });

test('who a member is, as far as the name does not say it', () => {
  const ganzo = sheet(GANZO, READING);
  assert.deepEqual(ganzo, {
    id: GANZO, name: 'Б. Ганзориг', initials: 'БГ', you: false,
    facts: [
      { key: 'whole', label: 'Овог нэр', value: 'Ганзориг Болд' },
      { key: 'username', label: 'Username', value: 'ganzo' },
      { key: 'circles', label: 'Тойрог', value: 'Club' },
    ],
    bank: { state: 'reading' },
  });
  assert.equal(sheet(ME, READING).you, true);
  assert.deepEqual(sheet(BILGUUN, READING).facts.map(f => f.value), ['Билгүүн Ганбат', 'bilguun', 'Eagle, Сениор']);
  // The nickname is the name: only the whole name is told. No circle: no line for one.
  assert.deepEqual(sheet(OLD, READING).facts, [{ key: 'whole', label: 'Овог нэр', value: 'Энхбат Золбоо' }]);
  // Nothing more to tell.
  assert.deepEqual(sheet(LONER, READING).facts, []);
  // A circle is read as far as it can be: one with no name is none, and its id stands for it.
  const odd = sheet(GANZO, READING, { circles: [{ id: 'club', label: 7 }, null, 'club'] });
  assert.deepEqual(odd.facts.find(f => f.key === 'circles')?.value, 'club');
  for (const none of [null, undefined, 'circles', {}]) assert.equal(sheet(GANZO, READING, { circles: none }).facts.find(f => f.key === 'circles')?.value, 'club');
});

test('bank details: read, not there, not readable', () => {
  assert.deepEqual(sheet(GANZO, { state: 'failed' }).bank, { state: 'failed' });
  for (const none of [{}, null, undefined, 'x', { bankName: '', bankAccount: '  ', bankIban: null }, { bankAccount: { n: 1 } }]) {
    assert.deepEqual(sheet(GANZO, read(none)).bank, { state: 'none' }, JSON.stringify(none));
  }
  assert.deepEqual(sheet(GANZO, read({ bankName: 'Хаан банк', bankAccount: '5012345678', bankIban: 'MN12000500' })).bank, {
    state: 'read',
    lines: [
      { key: 'bank', label: 'Банк', value: 'Хаан банк', copy: '' },
      { key: 'account', label: 'Данс', value: '5012345678', copy: '5012345678' },
      { key: 'iban', label: 'IBAN', value: 'MN12000500', copy: 'MN12000500' },
    ],
    both: '120005005012345678',
  });
  // What is missing is a dash, with nothing to copy; «Данс + IBAN» only where both are there.
  assert.deepEqual(sheet(GANZO, read({ bankAccount: 5012345678 })).bank, {
    state: 'read',
    lines: [
      { key: 'bank', label: 'Банк', value: '–', copy: '' },
      { key: 'account', label: 'Данс', value: '5012345678', copy: '5012345678' },
      { key: 'iban', label: 'IBAN', value: '–', copy: '' },
    ],
    both: '',
  });
  // A number with a sign in it that is not seen — one that turns the figures around — is no number to show or copy.
  assert.deepEqual(sheet(GANZO, read({ bankAccount: '\u202e8765432105' })).bank, { state: 'none' });
  // ... and neither is one with a letter written from the right, or a letter written in two halves.
  for (const odd of [`12${String.fromCharCode(0x5d0)} 34 56`, '5012 😀', `5012${String.fromCharCode(0xfe0f)}345`]) assert.deepEqual(sheet(GANZO, read({ bankAccount: odd, bankIban: odd })).bank, { state: 'none' }, JSON.stringify(odd));
  // What is copied is what is shown.
  const spaced = sheet(GANZO, read({ bankAccount: ' 5012345678 ', bankIban: ' mn12000500 ' })).bank;
  assert.ok(spaced.state === 'read');
  assert.deepEqual(spaced.lines.map(l => [l.value, l.copy]), [['–', ''], ['5012345678', '5012345678'], ['mn12000500', 'mn12000500']]);
  assert.equal(spaced.both, '120005005012345678');
  // ... the spaces inside it too, as V1 copies them.
  const inner = sheet(GANZO, read({ bankAccount: '5012 345 678', bankIban: 'MN12 0005 0050' })).bank;
  assert.ok(inner.state === 'read');
  assert.deepEqual(inner.lines.map(l => [l.value, l.copy]), [['–', ''], ['5012 345 678', '5012 345 678'], ['MN12 0005 0050', 'MN12 0005 0050']]);
  assert.equal(inner.both, '12 0005 00505012 345 678');
  // What is missing has nothing to copy, whichever of the two it is.
  const ibanOnly = sheet(GANZO, read({ bankIban: 'MN12' })).bank;
  assert.ok(ibanOnly.state === 'read');
  assert.deepEqual(ibanOnly.lines.map(l => [l.value, l.copy]), [['–', ''], ['–', ''], ['MN12', 'MN12']]);
});

test('a record not yet moved keeps its bank in the public half; the private half wins where it has the place', () => {
  const record = { ...USERS[GANZO], bankName: 'Голомт банк', bankAccount: '1105123456' };
  const unmoved = sheet(GANZO, read({}), { record }).bank;
  assert.ok(unmoved.state === 'read');
  assert.deepEqual(unmoved.lines.map(l => l.value), ['Голомт банк', '1105123456', '–']);
  const moved = sheet(GANZO, read({ bankName: 'Хаан банк', bankAccount: '' }), { record }).bank;
  assert.ok(moved.state === 'read');
  assert.deepEqual(moved.lines.map(l => l.value), ['Хаан банк', '–', '–']);
  // Nothing kept at a place of the private half does not hide what the public half holds there.
  const nulls = sheet(GANZO, read({ bankName: undefined, bankAccount: null }), { record }).bank;
  assert.ok(nulls.state === 'read');
  assert.deepEqual(nulls.lines.map(l => l.value), ['Голомт банк', '1105123456', '–']);
  // A public record that is no record gives nothing.
  for (const none of [null, undefined, 'x', 5, ['Хаан банк']]) assert.deepEqual(sheet(GANZO, read({}), { record: none }).bank, { state: 'none' });
});

test('in English: the words, and a bank V1\'s form knows by its English name', () => {
  inEnglish(() => {
    const p = page({ viewer: ADMIN, indexes: listIndexes(ENTRIES, GHIN) });
    assert.equal(p.tabs[0].label, 'All players');
    assert.equal(rowOf(p.rows, ME).said, `Б. Тэмүүлэн, You, temka, ${MARK.handicapIndex} 14.2`);
    assert.equal(rowOf(p.rows, GANZO).said, `Б. Ганзориг, ganzo, Follower, ${MARK.handicapIndex} +1.2`);
    const s = sheet(GANZO, read({ bankName: 'Хаан банк', bankAccount: '5012345678' }), { lang: 'en' });
    assert.deepEqual(s.facts.map(f => f.label), ['Full name', 'Username', 'Circles']);
    assert.ok(s.bank.state === 'read');
    assert.deepEqual(s.bank.lines.map(l => [l.label, l.value]), [['Bank', 'Khan Bank'], ['Account', '5012345678'], ['IBAN', '–']]);
    // A bank V1's form does not know is named as it is kept.
    const own = sheet(GANZO, read({ bankName: 'Миний банк' }), { lang: 'en' }).bank;
    assert.ok(own.state === 'read');
    assert.equal(own.lines[0].value, 'Миний банк');
  });
});

test('what the list is given is not changed', () => {
  const freeze = (v: unknown): unknown => {
    if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
    return v;
  };
  const users = freeze(JSON.parse(JSON.stringify(USERS)));
  const entries = listEntries(users);
  freeze(entries);
  const ghin = freeze(JSON.parse(JSON.stringify(GHIN)));
  const indexes = listIndexes(entries, ghin);
  membersPage({ entries, circles: freeze([...CIRCLES]), viewer: ADMIN, follows: freeze({ [GANZO]: true }), followers: freeze({}), indexes, circle: 'club', search: 'бо', t });
  memberSheet({ entry: entries[0], record: (users as Record<string, unknown>)[entries[0].member.id], bank: read(freeze({ bankAccount: '1' })), circles: CIRCLES, viewerId: ME, lang: 'mn', t });
});
