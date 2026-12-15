// packages/core/src/member-list.js — the club's members as a list shows
// them, apart from any screen. V1's page (src/app.js: renderUsersList,
// showUserDetailsModal, showBankDetailsModal, MN_BANKS, bankLabel,
// communityLabel, followBtn; src/store.js: loadAllUsers, followUser,
// unfollowUser) still carries these rules inline; the V2 app runs them from
// here. So this file keeps V1's own lines as they stood on 2026-12-10 — who
// is listed, the circles the list is cut by, a bank's name, what «Данс +
// IBAN» copies, what a follow writes — and holds the shared rules to them.
// The first test reads V1's two files and fails when one of those lines is
// no longer there: whoever changed it carries the change into the shared
// file, and into the lines kept here.
//
// Nothing here touches a database: a tree in memory stands in for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWrites } from '../packages/core/src/coaching.js';
import { BUILTIN_COMMUNITIES, communityOptions, userCommunityIds } from '../packages/core/src/game-list.js';
import { ghinHiText, ghinRoster } from '../packages/core/src/ghin.js';
import {
  BANKS, LARGEST_INDEX, MOST_ACCOUNT, MOST_BANK, MOST_CIRCLES, MOST_CIRCLE_ID, MOST_CIRCLE_LIST, MOST_CIRCLE_NAME, MOST_MEMBERS, MOST_NAME, SYSTEM_MEMBER,
  bankLabel, bothText, circleIdsOf, circleNames, circleTabs, followWrites, ghinNumberOf, handicapIndexOf, lineOf, memberIndexes, membersIn, noBank, soundBank, soundCircles, soundMembers,
  wholeOf,
} from '../packages/core/src/member-list.js';
import { mergeMember } from '../packages/core/src/member-record.js';

const flat = (s) => s.replace(/\s+/g, ' ');
const v1File = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

// ---- V1's own lines, as its two files had them on 2026-12-10 ----

/** store.loadAllUsers: the records it makes of users/*. */
const v1Users = (data) => Object.entries(data).map(([key, val]) => ({ id: val.id || key, ...val }));

/** renderUsersList: who is listed. */
const v1Listed = (users) => users.filter(u => u.id !== 'admin_uid');

/** renderUsersList: the circles it shows the viewer, each with its members, and «Бүх тоглогч» after them. */
function v1Sections(users, me, options) {
  const all = Object.fromEntries(users.map(u => [u.id, u]));
  const listed = v1Listed(users);
  const myCircleIds = userCommunityIds(all[me?.id] || me);
  const visibleCircles = myCircleIds.length ? options.filter(c => myCircleIds.includes(c.id)) : options;
  return [
    ...visibleCircles.map(circle => ({ id: circle.id, label: circle.label, ids: listed.filter(u => userCommunityIds(u).includes(circle.id)).map(u => u.id) })),
    { id: null, label: '', ids: listed.map(u => u.id) },
  ];
}

/** communityLabel, with t('communityAll') by its key. */
const v1CircleLabel = (id, options) => (!id || id === 'all' ? 'communityAll' : options.find(c => c.id === id)?.label || id);

/** bankLabel, over the banks V1's own file lists. */
function v1BankLabel(mnName, lang, banks) {
  if (!mnName) return '';
  const b = banks.find(x => x.mn === mnName);
  if (!b) return mnName;
  return lang === 'en' ? b.en : lang === 'kr' ? b.kr : b.mn;
}

/** showBankDetailsModal: whether «Данс + IBAN хуулах» is there, and what it copies. */
const v1OffersBoth = (user) => !!(user.bankAccount && user.bankIban);
const v1Both = (user) => {
  const iban = (user.bankIban || '').replace(/^MN/i, '');
  return `${iban}${user.bankAccount || ''}`;
};

/** The profile form's save: what it keeps of what was typed. */
const v1Saved = (typed) => ({ bankName: typed.bankName.trim(), bankAccount: typed.bankAccount.replace(/\D/g, ''), bankIban: typed.bankIban.trim() });

/** store.followUser and store.unfollowUser: the two writes of each, one after the other. */
const v1Follow = (tree, me, them) => applyWrites(applyWrites(tree, { [`follows/${me}/${them}`]: true }), { [`followers/${them}/${me}`]: true });
const v1Unfollow = (tree, me, them) => applyWrites(applyWrites(tree, { [`follows/${me}/${them}`]: null }), { [`followers/${them}/${me}`]: null });

/** MN_BANKS as V1's file has it: every row's three names. */
function v1Banks() {
  const block = /const MN_BANKS = \[(.*?)\];/s.exec(v1File('app.js'));
  assert.ok(block, 'app.js no longer has MN_BANKS');
  return [...block[1].matchAll(/\{ mn: '([^']*)', en: '([^']*)', kr: '([^']*)' \}/g)].map(([, mn, en, kr]) => ({ mn, en, kr }));
}

// ---- A club ----

const ME = 'u_1778000000000_me01';
const GANZO = 'u_1770000000001_ganzo1';
const BILGUUN = 'u_1770000000002_bilg02';
const NOMIN = 'u_1770000000003_nomin3';
const HELD = 'u_1770000000004_held04';
const OLD = 'u_1770000000005_old005';
const BLANK = 'u_1770000000006_blank6';
const LONER = 'u_1770000000007_loner7';

const USERS = {
  [ME]: { id: ME, username: 'temka', name: 'temka', firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Тэмүүлэн Бат', communities: ['club', 'eagle'], role: 'user', status: 'active', ghinNumber: '1234567', avatar: '🏌️' },
  [GANZO]: { id: GANZO, username: 'ganzo', name: 'ganzo', firstName: 'Ганзориг', lastName: 'Болд', communities: ['club'], role: 'user', status: 'active', ghinNumber: '7654321' },
  [BILGUUN]: { id: BILGUUN, username: 'bilguun', firstName: 'Билгүүн', lastName: 'Ганбат', communities: ['eagle', 'senior'], role: 'marshal', status: 'active', ghinNumber: '02223334' },
  [NOMIN]: { id: NOMIN, username: 'nomin', firstName: 'Номин', lastName: 'Сүх', communities: ['women'], role: 'user', status: 'active' },
  [HELD]: { id: HELD, username: 'tur', firstName: 'Түр', lastName: 'Хаасан', communities: ['club'], role: 'user', status: 'hold' },
  // Entered before a name was kept in two parts: the whole name, and the nickname.
  [OLD]: { id: OLD, username: 'zolboo', name: 'zolboo', fullName: 'Энхбат Золбоо', communities: [], role: 'user', status: 'active' },
  // A record with no name at all.
  [BLANK]: { id: BLANK, communities: ['club'], role: 'user', status: 'active' },
  [LONER]: { id: LONER, username: 'ganaa', firstName: 'Ганаа', role: 'user', status: 'active' },
  admin_uid: { id: 'admin_uid', name: 'Admin', username: 'admin', role: 'admin', status: 'active', communities: ['club'] },
};
const CUSTOM = { 'найзууд': { id: 'найзууд', label: 'Найзууд', type: 'interest' } };
const OPTIONS = communityOptions(CUSTOM);
const GHIN = {
  [ME]: { number: '1234567', found: true, hi: '14.2', hiValue: 14.2, env: 'production', syncedAt: 1778000000000 },
  [GANZO]: { number: '7654321', found: true, hi: '+1.2', hiValue: -1.2, env: 'staging', syncedAt: 1778000000000 },
  // GHIN keeps a number without the nought it was typed with.
  [BILGUUN]: { number: 2223334, found: true, hi: 'NH', hiValue: null, env: 'production' },
  // Read once for a member who has no number now.
  [NOMIN]: { number: '5556667', found: true, hi: '22.0', env: 'production' },
};

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[USERS, CUSTOM, OPTIONS, GHIN].forEach(deepFreeze);

const ids = (members) => members.map(m => m.id);
const CIRCLES = soundCircles(OPTIONS);

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const kept = {
    'app.js': [
      "const sortedUsers = users.filter(u => u.id !== 'admin_uid').sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));",
      'const myCircleIds = userCommunityIds(allUsersMap[currentUser?.id] || currentUser);',
      'const visibleCircles = myCircleIds.length ? COMMUNITY_OPTIONS.filter(c => myCircleIds.includes(c.id)) : COMMUNITY_OPTIONS;',
      'const members = sortedUsers.filter(u => userCommunityIds(u).includes(circle.id));',
      '<span style="font-weight:700;">Бүх тоглогч <span style="font-weight:400;font-size:0.82rem;color:var(--text-secondary);">${sortedUsers.length} гишүүн</span></span>',
      '${sortedUsers.map(u => memberRow(u)).join(\'\')}',
      "${(u.bankAccount || u.bankName) ? `<button class=\"copy-bank-btn btn-icon\" data-id=\"${u.id}\" title=\"${t('viewBank')}\"",
      "function bankLabel(mnName) { if (!mnName) return ''; const b = MN_BANKS.find(x => x.mn === mnName); if (!b) return mnName; const lang = getLang(); return lang === 'en' ? b.en : lang === 'kr' ? b.kr : b.mn; }",
      "function communityLabel(id) { if (!id || id === 'all') return t('communityAll'); return COMMUNITY_OPTIONS.find(c => c.id === id)?.label || id; }",
      "<span class=\"value\">${userCommunityIds(user).map(communityLabel).join(', ') || '-'}</span>",
      "<span class=\"value\">${esc(bankLabel(user.bankName)) || '-'}</span>",
      "<span class=\"value\" id=\"val-acc\">${esc(user.bankAccount) || '-'}</span>",
      "${user.bankAccount ? `<button class=\"btn btn-sm btn-outline copy-btn\" data-target=\"acc\">Хуулах</button>` : ''}",
      "<span class=\"value\" id=\"val-iban\">${esc(user.bankIban) || '-'}</span>",
      "${user.bankIban ? `<button class=\"btn btn-sm btn-outline copy-btn\" data-target=\"iban\">Хуулах</button>` : ''}",
      "${(user.bankAccount && user.bankIban) ? `<button class=\"btn btn-primary\" id=\"copy-both\">Данс + IBAN хуулах</button>` : ''}",
      "const text = type === 'acc' ? user.bankAccount : user.bankIban;",
      "const iban = (user.bankIban || '').replace(/^MN/i, ''); const text = `${iban}${user.bankAccount || ''}`;",
      "rec.bankName = document.getElementById('profile-bank-name').value.trim();",
      "rec.bankAccount = document.getElementById('profile-bank-acc').value.replace(/\\D/g, '');",
      "rec.bankIban = document.getElementById('profile-bank-iban').value.trim();",
      "function followBtn(uid) { if (!currentUser || uid === currentUser.id) return ''; const f = !!currentUserFollows[uid];",
      'await store.unfollowUser(currentUser.id, targetId);',
      'await store.followUser(currentUser.id, targetId);',
      'const ghin = ghinOn() ? ghinRoster(nonAdminUsers, await store.loadAllGhin()) : null;',
    ],
    'store.js': [
      "const [snap, privates] = await Promise.all([get(ref(db, 'users')), readPrivate('userPrivate')]);",
      'const id = val.id || key;',
      'return remember(mergeMember({ id, ...val }, priv));',
      'export async function followUser(currentUserId, targetUserId) { if (useFirebase && db) { await Promise.all([ set(ref(db, `follows/${currentUserId}/${targetUserId}`), true), set(ref(db, `followers/${targetUserId}/${currentUserId}`), true) ]); } }',
      'export async function unfollowUser(currentUserId, targetUserId) { if (useFirebase && db) { await Promise.all([ remove(ref(db, `follows/${currentUserId}/${targetUserId}`)), remove(ref(db, `followers/${targetUserId}/${currentUserId}`)) ]); } }',
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = flat(v1File(name));
    for (const line of lines) assert.ok(text.includes(flat(line)), `${name} no longer has: ${line}`);
  }
});

// ---- The limits ----

test('the limits, each by its number', () => {
  assert.deepEqual(
    { MOST_MEMBERS, MOST_NAME, MOST_CIRCLES, MOST_CIRCLE_ID, MOST_CIRCLE_NAME, MOST_CIRCLE_LIST, MOST_BANK, MOST_ACCOUNT, LARGEST_INDEX },
    { MOST_MEMBERS: 5000, MOST_NAME: 60, MOST_CIRCLES: 40, MOST_CIRCLE_ID: 64, MOST_CIRCLE_NAME: 40, MOST_CIRCLE_LIST: 200, MOST_BANK: 60, MOST_ACCOUNT: 64, LARGEST_INDEX: 54 },
  );
});

// ---- Who is listed ----

test('everyone with a record is listed but the system\'s own: as V1, a record with no name apart', () => {
  const v1 = ids(v1Listed(v1Users(USERS)));
  const listed = soundMembers(USERS);
  assert.deepEqual(new Set(ids(listed)), new Set(v1.filter(id => id !== BLANK)));
  assert.ok(v1.includes(BLANK) && !ids(listed).includes(BLANK));
  // The system's own record is nobody; a member on hold is listed like any other.
  assert.ok(!ids(listed).includes(SYSTEM_MEMBER) && SYSTEM_MEMBER === 'admin_uid');
  assert.ok(ids(listed).includes(HELD));
  // By key.
  assert.deepEqual(ids(listed), [...ids(listed)].sort());
});

test('a member as the list holds them', () => {
  const by = Object.fromEntries(soundMembers(USERS).map(m => [m.id, m]));
  assert.deepEqual(by[ME], {
    id: ME, firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka', name: 'temka', fullName: 'Тэмүүлэн Бат', communities: ['club', 'eagle'], ghinNumber: '1234567',
  });
  assert.deepEqual(by[OLD], { id: OLD, firstName: '', lastName: '', username: 'zolboo', name: 'zolboo', fullName: 'Энхбат Золбоо', communities: [], ghinNumber: '' });
  assert.deepEqual(by[LONER].communities, []);
  // Nothing else of a record is carried: not a role, not what a record should not hold at all.
  const odd = soundMembers({ [ME]: { ...USERS[ME], phone: '99112233', bankAccount: '5012345678', password: 'x', role: 'admin' } })[0];
  assert.deepEqual(Object.keys(odd).sort(), ['communities', 'firstName', 'fullName', 'ghinNumber', 'id', 'lastName', 'name', 'username']);
});

test('a record is read as far as it can be', () => {
  const read = (record) => soundMembers({ [ME]: record })[0];
  // A name that is no word is none; one name is enough to be listed.
  assert.deepEqual(read({ firstName: 12, lastName: { a: 1 }, username: ['x'], name: true, fullName: '  Бат Тэмүүлэн  ' }), {
    id: ME, firstName: '', lastName: '', username: '', name: '', fullName: 'Бат Тэмүүлэн', communities: [], ghinNumber: '',
  });
  for (const none of [null, 'a word', 7, true, ['a list'], {}, { firstName: '   ' }, { firstName: 5 }, { role: 'user', communities: ['club'] }]) {
    assert.deepEqual(soundMembers({ [ME]: none }), [], JSON.stringify(none));
  }
  // A list is no record, whatever it carries.
  assert.deepEqual(soundMembers({ [ME]: Object.assign(['x'], { username: 'a' }) }), []);
  // Each of the five names by itself is enough to be listed, and each is cut at sixty letters.
  for (const f of ['firstName', 'lastName', 'username', 'name', 'fullName']) {
    assert.deepEqual(read({ [f]: 'Б'.repeat(MOST_NAME + 5) }), {
      id: ME, firstName: '', lastName: '', username: '', name: '', fullName: '', communities: [], ghinNumber: '', [f]: 'Б'.repeat(MOST_NAME),
    }, f);
  }
  // A name is cut between two letters.
  const long = read({ firstName: 'Б'.repeat(MOST_NAME + 5), username: `${'😀'.repeat(MOST_NAME)}x` });
  assert.equal(long.firstName, 'Б'.repeat(MOST_NAME));
  assert.equal(long.username, '😀'.repeat(MOST_NAME));
  // ... and never in the middle of a letter written in two halves: not at the sixtieth letter, and not at the place
  // past which no more of a name is read.
  const READ = MOST_NAME * 8;
  const halves = read({
    firstName: `a${' '.repeat(READ - 2)}😀`, lastName: `${'😀'.repeat(MOST_NAME - 1)}яя`, username: `a${' '.repeat(READ - 3)}😀b`, name: `a${' '.repeat(READ - 1)}b`,
  });
  assert.deepEqual([halves.firstName, halves.lastName, halves.username, halves.name], ['a', `${'😀'.repeat(MOST_NAME - 1)}я`, 'a 😀', 'a']);
  // A name stands on one line: a line break, a tab or a run of spaces in it is one space, as V1's page shows it.
  const broken = read({ firstName: 'Мөр\nТаслагч', lastName: '  Таб\t\tТэмдэгт ', username: 'a  \r\n b', name: `${' '.repeat(900)}Хол`, fullName: `Эхлэл${' '.repeat(900)}Төгсгөл` });
  assert.deepEqual([broken.firstName, broken.lastName, broken.username, broken.name, broken.fullName], ['Мөр Таслагч', 'Таб Тэмдэгт', 'a b', 'Хол', 'Эхлэл']);
  assert.deepEqual(soundMembers({ [ME]: { firstName: ' \n\t ' } }), []);
  // Every run of spaces, not the first alone; and words that stand several spaces apart are read to the sixtieth letter.
  assert.equal(read({ firstName: 'Нэг  Хоёр \n Гурав' }).firstName, 'Нэг Хоёр Гурав');
  assert.equal(read({ firstName: Array.from({ length: MOST_NAME }, () => 'a').join(' '.repeat(7)) }).firstName, Array.from({ length: MOST_NAME / 2 }, () => 'a').join(' '));
  // Circles: the words of a list, each once, forty at most; only a list counts, as in V1.
  assert.deepEqual(
    read({ username: 'a', communities: ['club', '', 7, null, 'club', { id: 'eagle' }, ['senior'], { length: 3 }, 'eagle', 'x'.repeat(MOST_CIRCLE_ID + 1), 'y'.repeat(MOST_CIRCLE_ID)] }).communities,
    ['club', 'eagle', 'y'.repeat(MOST_CIRCLE_ID)],
  );
  assert.deepEqual(read({ username: 'a', communities: { 0: 'club', 2: 'eagle' } }).communities, []);
  assert.deepEqual(userCommunityIds({ communities: { 0: 'club', 2: 'eagle' } }), []);
  assert.deepEqual(read({ username: 'a', communities: 'club' }).communities, []);
  assert.equal(read({ username: 'a', communities: Array.from({ length: 300 }, (_, i) => `c${i}`) }).communities.length, MOST_CIRCLES);
  // A list's places are read to the thousandth, whatever stands in them.
  assert.deepEqual(read({ username: 'a', communities: [...Array.from({ length: 999 }, () => 7), 'club'] }).communities, ['club']);
  assert.deepEqual(read({ username: 'a', communities: [...Array.from({ length: 1000 }, () => 7), 'club'] }).communities, []);
  // A GHIN number: seven or eight digits, as a word or as a number.
  assert.equal(read({ username: 'a', ghinNumber: 1234567 }).ghinNumber, '1234567');
  assert.equal(read({ username: 'a', ghinNumber: ' 0123-4567 ' }).ghinNumber, '01234567');
  for (const none of ['', '123', 12, null, { n: 1234567 }, [1234567], true, NaN, 1e30]) assert.equal(read({ username: 'a', ghinNumber: none }).ghinNumber, '', JSON.stringify(none));
});

test('a line read again is the same line, whatever it holds', () => {
  const sign = (code) => String.fromCharCode(code);
  const [FIRST, SECOND] = [sign(0xd83d), sign(0xde00)];
  // Half a letter the words themselves end with stands as any half among them does: only the half the reading's own
  // end would leave is not left (above).
  assert.deepEqual(
    [`Бат${FIRST}`, `Бат${FIRST} `, `Бат${FIRST}я`, `${FIRST} `, `a ${SECOND} ${FIRST}  `].map(words => lineOf(words, MOST_NAME)),
    [`Бат${FIRST}`, `Бат${FIRST}`, `Бат${FIRST}я`, FIRST, `a ${SECOND} ${FIRST}`],
  );
  assert.equal(lineOf(`a${' '.repeat(MOST_NAME * 8 - 2)}😀`, MOST_NAME), 'a');
  assert.equal(lineOf(`${' '.repeat(900)}a${' '.repeat(MOST_NAME * 8 - 3)}я${FIRST}`, MOST_NAME), `a я${FIRST}`);
  // So what a form shows of a record is what the record reads as, and reading it a second time changes nothing: on
  // words of every sort, short ones and ones far longer than is read.
  let a = 20261211;
  const rnd = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bits = ['a', 'B', 'я', ' ', '  ', '\n', '\t', sign(0xa0), sign(0x3000), '😀', FIRST, SECOND, sign(0x301), sign(0x200d), sign(0x200b), sign(0xfeff), sign(0x2028)];
  const seen = { cut: 0, halfAtEnd: 0 };
  for (let i = 0; i < 20000; i += 1) {
    let words = '';
    const n = Math.floor(rnd() * (i % 4 === 0 ? 700 : 90));
    for (let j = 0; j < n; j += 1) words += bits[Math.floor(rnd() * bits.length)];
    for (const most of [3, MOST_NAME]) {
      const once = lineOf(words, most);
      assert.equal(lineOf(once, most), once, JSON.stringify(words.slice(0, 120)));
      assert.ok(Array.from(once).length <= most && once === once.trim() && !/\s{2}|[^\S ]/.test(once), JSON.stringify(once));
      if (once.endsWith(FIRST)) seen.halfAtEnd += 1;
    }
    if (words.trimStart().length > MOST_NAME * 8) seen.cut += 1;
  }
  assert.ok(seen.cut > 500 && seen.halfAtEnd > 500, JSON.stringify(seen));
});

test('a member is listed under the key their record is kept at, where that can stand in an address', () => {
  // V1 goes by the id a record names; the database lets a record name only its own key.
  const data = { [GANZO]: { id: NOMIN, username: 'ganzo' } };
  assert.deepEqual(ids(v1Users(data)), [NOMIN]);
  assert.deepEqual(ids(soundMembers(data)), [GANZO]);
  const odd = { 'a b': { username: 'a' }, 'нэр': { username: 'b' }, toString: { username: 'c' }, constructor: { username: 'd' }, ['x'.repeat(65)]: { username: 'e' }, ok_1: { username: 'f' } };
  assert.deepEqual(ids(soundMembers(odd)), ['ok_1']);
  for (const none of [null, undefined, 'users', 5, true, [], [{ username: 'a' }]]) assert.deepEqual(soundMembers(none), []);
});

test('five thousand members at most: the first by key', () => {
  const many = Object.fromEntries(Array.from({ length: MOST_MEMBERS + 20 }, (_, i) => [`u_${String(MOST_MEMBERS + 20 - i).padStart(6, '0')}`, { username: `m${i}` }]));
  const listed = soundMembers(many);
  assert.equal(listed.length, MOST_MEMBERS);
  assert.equal(listed[0].id, 'u_000001');
  assert.equal(listed[MOST_MEMBERS - 1].id, `u_${String(MOST_MEMBERS).padStart(6, '0')}`);
  // A record with no name is nobody, and takes nobody's place among the five thousand.
  const blanks = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`u_${String(i + 1).padStart(6, '0')}`, { role: 'user' }]));
  const rest = soundMembers({ ...many, ...blanks });
  assert.equal(rest.length, MOST_MEMBERS - 10);
  assert.equal(rest[0].id, 'u_000031');
  assert.equal(rest[rest.length - 1].id, `u_${String(MOST_MEMBERS + 20).padStart(6, '0')}`);
});

// ---- The circles ----

/** V1's sections as the tabs give them: every member first. */
const asTabs = (sections) => [sections[sections.length - 1], ...sections.slice(0, -1)];
/** The tabs with who is in each, V1's own sections beside them: a record with no name apart. */
function sameAsV1(users, viewerId, viewer, options = OPTIONS) {
  const members = soundMembers(users);
  const circles = soundCircles(options);
  const tabs = circleTabs({ members, viewerId, viewer, circles });
  const v1 = asTabs(v1Sections(v1Users(users), viewer, options));
  assert.deepEqual(tabs.map(tab => [tab.id, tab.label]), v1.map(s => [s.id, s.label]));
  tabs.forEach((tab, i) => {
    const mine = ids(membersIn(members, tab.id));
    assert.deepEqual(new Set(mine), new Set(v1[i].ids.filter(id => id !== BLANK)), String(tab.id));
    assert.equal(tab.count, mine.length);
  });
  return tabs;
}

test('the circles the list is cut by: the viewer\'s own, as V1', () => {
  const tabs = sameAsV1(USERS, ME, USERS[ME]);
  assert.deepEqual(tabs, [{ id: null, label: '', count: 7 }, { id: 'club', label: 'Club', count: 3 }, { id: 'eagle', label: 'Eagle', count: 2 }]);
  // The order is the circles', not the record's.
  assert.deepEqual(sameAsV1({ ...USERS, [ME]: { ...USERS[ME], communities: ['senior', 'club'] } }, ME, USERS[ME]).map(tab => tab.id), [null, 'club', 'senior']);
});

test('a viewer in no circle is shown every circle, as V1: one nobody is in too', () => {
  for (const viewerId of [LONER, OLD]) {
    const tabs = sameAsV1(USERS, viewerId, USERS[viewerId]);
    assert.deepEqual(tabs.map(tab => tab.id), [null, ...OPTIONS.map(c => c.id)]);
    assert.equal(tabs.find(tab => tab.id === 'jci').count, 0);
    assert.equal(tabs.find(tab => tab.id === 'women').count, 1);
  }
});

test('the viewer\'s circles are read from the list, and from their own record where the list does not hold them', () => {
  // The record they signed in with is older than the list.
  assert.deepEqual(sameAsV1(USERS, ME, { ...USERS[ME], communities: ['women'] }).map(tab => tab.id), [null, 'club', 'eagle']);
  // The system's own record is not listed: its circles are its own record's (V1 reads them from the list, which holds it there).
  const system = circleTabs({ members: soundMembers(USERS), viewerId: 'admin_uid', viewer: USERS.admin_uid, circles: CIRCLES });
  assert.deepEqual(system.map(tab => tab.id), [null, 'club']);
  assert.deepEqual(asTabs(v1Sections(v1Users(USERS), USERS.admin_uid, OPTIONS)).map(s => s.id), [null, 'club']);
  // Nobody at all: every circle.
  assert.equal(circleTabs({ members: soundMembers(USERS), viewerId: '', viewer: null, circles: CIRCLES }).length, 1 + OPTIONS.length);
  // A viewer the list does not hold whose circles are no words is in none, and is shown every circle (V1 shows such
  // a viewer none at all).
  const odd = { communities: [7, null, '', { id: 'club' }] };
  assert.equal(circleTabs({ members: soundMembers(USERS), viewerId: 'nobody', viewer: odd, circles: CIRCLES }).length, 1 + OPTIONS.length);
  assert.equal(v1Sections(v1Users(USERS), odd, OPTIONS).length, 1);
});

test('who is in a circle: those whose record names it, and nobody where no circle is named', () => {
  const members = soundMembers({ ...USERS, [LONER]: { ...USERS[LONER], communities: ['clubhouse', 'cl'] } });
  assert.deepEqual(ids(membersIn(members, 'club')), [GANZO, HELD, ME]);
  // A circle whose id another's begins, or begins another's, is its own.
  assert.deepEqual(ids(membersIn(members, 'clubhouse')), [LONER]);
  assert.deepEqual(ids(membersIn(members, 'cl')), [LONER]);
  // Every member for null, and for null alone.
  assert.equal(membersIn(members, null), members);
  for (const none of ['', undefined, 'gone', 0, false]) assert.deepEqual(membersIn(members, none), [], JSON.stringify(none));
});

test('a viewer whose circles nobody knows is shown none, as V1', () => {
  const users = { ...USERS, [ME]: { ...USERS[ME], communities: ['gone'] } };
  assert.deepEqual(sameAsV1(users, ME, users[ME]), [{ id: null, label: '', count: 7 }]);
});

test('an admin\'s own circle is one of the circles', () => {
  const users = { ...USERS, [ME]: { ...USERS[ME], communities: ['найзууд'] }, [NOMIN]: { ...USERS[NOMIN], communities: ['women', 'найзууд'] } };
  assert.deepEqual(sameAsV1(users, ME, users[ME]), [{ id: null, label: '', count: 7 }, { id: 'найзууд', label: 'Найзууд', count: 2 }]);
});

test('a circle is read as far as it can be', () => {
  assert.deepEqual(CIRCLES, OPTIONS.map(c => ({ id: c.id, label: c.label })));
  const odd = [
    null, 'club', 7, ['x'], { id: 'a' }, { label: 'A' }, { id: 5, label: 'Five' }, { id: '', label: 'None' }, { id: 'b', label: 12 }, { id: 'c', label: '   ' },
    { id: 'x'.repeat(MOST_CIRCLE_ID + 1), label: 'Long id' }, { id: 'ok', label: `  ${'Я'.repeat(MOST_CIRCLE_NAME + 9)}`, type: 'club' }, { id: 'ok', label: 'Again' },
    { id: 'all', label: 'Everyone' }, Object.assign(['x'], { id: 'list', label: 'A list' }), { id: 'y'.repeat(MOST_CIRCLE_ID), label: 'Longest id' },
    // An entry with no name is none, and does not stand in the way of a later one with its id.
    { id: 'twin', label: '' }, { id: 'twin', label: 'Twin' },
  ];
  assert.deepEqual(soundCircles(odd), [
    { id: 'ok', label: 'Я'.repeat(MOST_CIRCLE_NAME) }, { id: 'all', label: 'Everyone' }, { id: 'y'.repeat(MOST_CIRCLE_ID), label: 'Longest id' }, { id: 'twin', label: 'Twin' },
  ]);
  // A circle's name stands on one line too.
  assert.deepEqual(soundCircles([{ id: 'two', label: 'Хоёр\n мөр' }, { id: 'none', label: '\n' }]), [{ id: 'two', label: 'Хоёр мөр' }]);
  for (const none of [null, undefined, 'circles', 9, {}, { 0: { id: 'a', label: 'A' } }, { length: 1, 0: { id: 'a', label: 'A' } }]) assert.deepEqual(soundCircles(none), []);
  assert.equal(soundCircles(Array.from({ length: 500 }, (_, i) => ({ id: `c${i}`, label: `C${i}` }))).length, MOST_CIRCLE_LIST);
  // A list's places are read to the thousandth, whatever stands in them.
  assert.deepEqual(soundCircles([...Array.from({ length: 999 }, () => null), { id: 'a', label: 'A' }]), [{ id: 'a', label: 'A' }]);
  assert.deepEqual(soundCircles([...Array.from({ length: 1000 }, () => null), { id: 'a', label: 'A' }]), []);
});

test('a member\'s own circles by name: as V1, but for «all»', () => {
  const by = Object.fromEntries(soundMembers({ ...USERS, [NOMIN]: { ...USERS[NOMIN], communities: ['women', 'gone', 'найзууд', 'all'] } }).map(m => [m.id, m]));
  assert.deepEqual(circleNames(by[ME], CIRCLES), ['Club', 'Eagle']);
  assert.deepEqual(circleNames(by[ME], CIRCLES), by[ME].communities.map(id => v1CircleLabel(id, OPTIONS)));
  assert.deepEqual(circleNames(by[OLD], CIRCLES), []);
  // One nobody knows reads as its id; «all» is no circle (V1 writes «Бүх тойрог»).
  assert.deepEqual(circleNames(by[NOMIN], CIRCLES), ['Эмэгтэйчүүд', 'gone', 'Найзууд']);
  assert.deepEqual(by[NOMIN].communities.map(id => v1CircleLabel(id, OPTIONS)), ['Эмэгтэйчүүд', 'gone', 'Найзууд', 'communityAll']);
  // One nobody knows whose id is long reads as its first forty letters; one whose id is spaces has no name.
  const far = soundMembers({ [ME]: { username: 'a', communities: ['z'.repeat(MOST_CIRCLE_ID), '   ', 'club'] } })[0];
  assert.deepEqual(far.communities, ['z'.repeat(MOST_CIRCLE_ID), '   ', 'club']);
  assert.deepEqual(circleNames(far, CIRCLES), ['z'.repeat(MOST_CIRCLE_NAME), 'Club']);
});

// ---- A Handicap Index ----

test('a Handicap Index as GHIN gave it: the records V1\'s admin page reads', () => {
  const members = soundMembers(USERS);
  const indexes = memberIndexes(members, GHIN);
  assert.deepEqual(indexes, {
    [ME]: { hi: '14.2', trial: false },
    [GANZO]: { hi: '+1.2', trial: true },
    [BILGUUN]: { hi: 'NH', trial: false },
  });
  // V1's roster: the same members found, each with the same words.
  const roster = ghinRoster(v1Listed(v1Users(USERS)), GHIN);
  const found = roster.rows.filter(row => row.state === 'found');
  assert.deepEqual(new Set(found.map(row => row.id)), new Set(Object.keys(indexes)));
  for (const row of found) assert.equal(indexes[row.id].hi, ghinHiText(row.record));
});

test('no index for a member with no number, an earlier number, one GHIN did not find, or a record that says none', () => {
  const members = soundMembers(USERS);
  const one = (record, id = ME) => memberIndexes(members, { [id]: record })[id];
  assert.equal(one({ number: '1234567', found: true, hi: '14.2' }, NOMIN), undefined);
  assert.equal(one({ number: '7654321', found: true, hi: '14.2' }), undefined);
  assert.equal(one({ number: '1234567', found: false, hi: '14.2' }), undefined);
  for (const hi of [undefined, null, '', '   ', {}, ['14.2'], true, NaN, Infinity, '123456789']) assert.equal(one({ number: '1234567', found: true, hi }), undefined, JSON.stringify(hi));
  for (const number of [undefined, null, { n: 1234567 }, [1234567], true]) assert.equal(one({ number, found: true, hi: '14.2' }), undefined, JSON.stringify(number));
  for (const record of [null, 'x', 5, ['14.2'], true]) assert.equal(one(record), undefined, JSON.stringify(record));
  // A list is no record and no map of records, whatever it carries.
  assert.equal(one(Object.assign(['x'], { number: '1234567', found: true, hi: '14.2' })), undefined);
  assert.deepEqual(memberIndexes(members, Object.assign([], { [ME]: { number: '1234567', found: true, hi: '14.2' } })), {});
  // The number behind it will do where no word is kept; `found` left out is found, as V1 reads it.
  assert.deepEqual(one({ number: 1234567, hi: 14.2, env: 'staging' }), { hi: 14.2, trial: true });
  assert.deepEqual(one({ number: '01234567', hi: ' 9.0 ' }), { hi: '9.0', trial: false });
  for (const none of [null, undefined, 'ghin', 3, []]) assert.deepEqual(memberIndexes(members, none), {});
  // No Handicap Index is beyond fifty-four, either way: a larger number is none, as a word or as a number.
  for (const hi of [54.1, 99999, -54.1, '54.1', '100', '+54.1', '-60', '1e5', 'Infinity', '0x40', '99.9M']) assert.equal(one({ number: '1234567', found: true, hi }), undefined, JSON.stringify(hi));
  for (const hi of [54, -54, 0, '54.0', '+54.0', '-54', '0', 'NH', 'nh', 'WD', 'wd', '12.3M', '+1.2m', '54M', '5']) assert.deepEqual(one({ number: '1234567', found: true, hi }), { hi, trial: false }, JSON.stringify(hi));
  assert.equal(LARGEST_INDEX, 54);
  // A word is an index only as GHIN writes one: nothing else a number can be spelled as, and no word of another kind.
  for (const hi of ['0x10', '0b11', '0o17', '1e1', '.5', '5.', '12.34', '12,3', '1 2', '+', '-', '--5', '+-5', '5+', 'N/A', '12.3MM', '12.3MMM', '12.3 M', 'M12.3', '１２', '12\n.3', 'NH!', '054', '012.3']) {
    assert.equal(one({ number: '1234567', found: true, hi }), undefined, JSON.stringify(hi));
  }
  // Letters alone are an index where there are two of them, as GHIN writes «NH» and «WD»: not one, not three.
  for (const hi of ['M', 'N', 'NHX', 'ABCD', 'NHNHN', 'N H', 'Н', 'N5', 'M1', 'N.']) {
    assert.equal(one({ number: '1234567', found: true, hi }), undefined, JSON.stringify(hi));
  }
  // ... but for the space around it, which is not kept.
  assert.deepEqual(one({ number: '1234567', found: true, hi: '12.3\n' }), { hi: '12.3', trial: false });
  assert.deepEqual(one({ number: '1234567', found: true, hi: '\t+1.2 ' }), { hi: '+1.2', trial: false });
  // A name every object answers to is no member's record.
  assert.deepEqual(memberIndexes([{ id: 'toString', ghinNumber: '1234567' }], {}), {});
});

test('a Handicap Index by itself, a GHIN number and a record\'s circles: the three readings other pages share', () => {
  // The number, or the word as GHIN writes one without the space around it; undefined for anything else.
  assert.deepEqual([12.3, -1.2, 0, 54, '12.3', '+1.2', ' 12.3M ', 'NH', 'wd', '0'].map(handicapIndexOf), [12.3, -1.2, 0, 54, '12.3', '+1.2', '12.3M', 'NH', 'wd', '0']);
  // Nought has no sign: one written with a minus before it is nought.
  assert.ok(Object.is(handicapIndexOf(-0), 0) && Object.is(handicapIndexOf(0), 0) && Object.is(handicapIndexOf(-0.1), -0.1));
  for (const none of [54.1, -54.1, NaN, Infinity, '54.1', '1e1', '12.34', 'none', '', ' ', undefined, null, true, [12.3], { hi: 12.3 }, Object.create(null)]) {
    assert.equal(handicapIndexOf(none), undefined, JSON.stringify(none) ?? String(none));
  }
  // A word of more than sixteen letters is no index, the space around it counted: it is not read to find that out.
  assert.deepEqual([handicapIndexOf(`${' '.repeat(12)}12.3`), handicapIndexOf(`${' '.repeat(13)}12.3`), handicapIndexOf(`12.3${' '.repeat(70000)}`)], ['12.3', undefined, undefined]);
  // A GHIN number: seven or eight figures, as a word or a number; '' for anything else.
  assert.deepEqual(['1234567', 12345678, ' 12-345-67 ', '123456', '123456789', NaN, null, undefined, true, ['1234567'], { n: 1 }].map(ghinNumberOf),
    ['1234567', '12345678', '1234567', '', '', '', '', '', '', '', '']);
  // A word of more than sixty-four letters is no GHIN number, the space around it counted: it is not read to find that out.
  assert.deepEqual([ghinNumberOf(`${' '.repeat(57)}1234567`), ghinNumberOf(`${' '.repeat(58)}1234567`), ghinNumberOf(`1234567${'x'.repeat(70000)}`)], ['1234567', '', '']);
  {
    const long = `1234567${'x'.repeat(4_000_000)}`;
    const started = Date.now();
    for (let i = 0; i < 2000; i += 1) ghinNumberOf(long);
    assert.ok(Date.now() - started < 1000, `${Date.now() - started} ms`);
  }
  // The circles a record names: the words of its list, each once, forty at most.
  assert.deepEqual(circleIdsOf({ communities: ['men', 'all', 'men', '', 7, null, ['x'], 'x'.repeat(MOST_CIRCLE_ID), 'x'.repeat(MOST_CIRCLE_ID + 1), 'seniors'] }), ['men', 'all', 'x'.repeat(MOST_CIRCLE_ID), 'seniors']);
  assert.equal(circleIdsOf({ communities: Array.from({ length: 500 }, (_, i) => `c${i}`) }).length, MOST_CIRCLES);
  for (const none of [undefined, null, {}, { communities: 'men' }, { communities: { 0: 'men' } }, 'x', 7]) assert.deepEqual(circleIdsOf(none), []);
});

// ---- A bank ----

test('the banks are V1\'s, and each is named as V1 names it', () => {
  const banks = v1Banks();
  assert.equal(banks.length, 13);
  assert.deepEqual(BANKS, banks.map(({ mn, en }) => ({ mn, en })));
  for (const name of [...banks.map(b => b.mn), 'Миний банк', 'Khan Bank', '', ' Хаан банк']) {
    for (const lang of ['mn', 'en']) assert.equal(bankLabel(name, lang), v1BankLabel(name, lang, banks), `${name} ${lang}`);
  }
  assert.equal(bankLabel('Хаан банк', 'en'), 'Khan Bank');
  assert.equal(bankLabel('Хаан банк', 'mn'), 'Хаан банк');
  assert.equal(bankLabel('Миний банк', 'en'), 'Миний банк');
  // No name is no bank; a bank is known by its whole name as V1's form keeps it; only English has another name for it.
  for (const none of [null, undefined, '', 0, false]) assert.equal(bankLabel(none, 'en'), '', JSON.stringify(none));
  for (const other of ['банк', 'Хаан', 'хаан банк', 'ХААН БАНК']) assert.equal(bankLabel(other, 'en'), other);
  for (const lang of [undefined, null, '', 'kr', 'EN', 'mn']) assert.equal(bankLabel('Хаан банк', lang), 'Хаан банк', String(lang));
});

test('bank details as V1\'s form saves them are shown as they are kept', () => {
  const typed = [
    { bankName: 'Хаан банк', bankAccount: '5012 345 678', bankIban: ' MN12000500 ' },
    { bankName: ' Голомт банк ', bankAccount: '1105123456', bankIban: 'mn980015001105123456' },
    { bankName: '', bankAccount: '', bankIban: '' },
    { bankName: 'Хас банк', bankAccount: 'данс 5000-111', bankIban: '' },
    { bankName: '', bankAccount: '', bankIban: '0005 00' },
  ];
  for (const form of typed) {
    const kept = v1Saved(form);
    const bank = soundBank(kept);
    assert.deepEqual(bank, { bank: kept.bankName, account: kept.bankAccount, iban: kept.bankIban });
    // «Данс + IBAN»: offered where V1 offers it, and the same letters.
    assert.equal(bothText(bank) !== '', v1OffersBoth(kept));
    if (v1OffersBoth(kept)) assert.equal(bothText(bank), v1Both(kept));
    assert.equal(noBank(bank), !kept.bankName && !kept.bankAccount && !kept.bankIban);
  }
  assert.equal(bothText(soundBank({ bankAccount: '5012345678', bankIban: 'MN12000500' })), '120005005012345678');
  assert.equal(bothText(soundBank({ bankAccount: '5012345678', bankIban: 'mn12000500' })), '120005005012345678');
  // Only a leading «MN» is left out.
  assert.equal(bothText(soundBank({ bankAccount: '77', bankIban: '12MN34' })), '12MN3477');
  assert.equal(bothText(soundBank({ bankAccount: '5012345678' })), '');
  assert.equal(bothText(soundBank({ bankIban: 'MN12000500' })), '');
});

test('wholeOf: a number or a code is the whole of what is kept, as long as it may be, or nothing', () => {
  // An account number is one such (soundBank, below); a phone number and a club's code are held to their own lengths.
  assert.deepEqual([wholeOf(' 99119007 ', 32), wholeOf('+976 9911-9007', 32), wholeOf(99119007, 32), wholeOf('MB-0042', 64)], ['99119007', '+976 9911-9007', '99119007', 'MB-0042']);
  assert.deepEqual([wholeOf('12345', 5), wholeOf('123456', 5), wholeOf(123456, 5), wholeOf(' 12345 ', 5)], ['12345', '', '', '12345']);
  for (const none of [undefined, null, '', '   ', true, {}, ['99119007'], 0, -0, 1.5, -7, NaN, Infinity, 2 ** 53]) assert.equal(wholeOf(none, 32), '', JSON.stringify(none));
  // The rule an account number is read by is this one, at its own length.
  for (const v of ['5012345678', ' MN12 0005 ', 5012345678, '5'.repeat(MOST_ACCOUNT), '5'.repeat(MOST_ACCOUNT + 1), '50\n12', 0, null]) {
    assert.equal(soundBank({ bankAccount: v }).account, wholeOf(v, MOST_ACCOUNT), JSON.stringify(v));
  }
});

test('bank details are read as far as they can be: an account number whole or not at all', () => {
  // A whole number written out, as V1 prints it.
  assert.deepEqual(soundBank({ bankName: 'Хаан банк', bankAccount: 5012345678, bankIban: 120005 }), { bank: 'Хаан банк', account: '5012345678', iban: '120005' });
  assert.equal(soundBank({ bankAccount: 1 }).account, '1');
  // What is no word and no whole number above nought is none: V1 prints nothing for nought either.
  for (const none of [undefined, null, '', '   ', true, {}, ['5012345678'], 0, -0, 1.5, -7, NaN, Infinity, 2 ** 53, 1e21]) {
    assert.deepEqual(soundBank({ bankName: none, bankAccount: none, bankIban: none }), { bank: '', account: '', iban: '' }, JSON.stringify(none));
  }
  // Never a part: longer than an account number can be, it is none; a bank's name is cut.
  assert.equal(soundBank({ bankAccount: '5'.repeat(MOST_ACCOUNT) }).account, '5'.repeat(MOST_ACCOUNT));
  assert.equal(soundBank({ bankAccount: '5'.repeat(MOST_ACCOUNT + 1) }).account, '');
  assert.equal(soundBank({ bankIban: `MN${'1'.repeat(MOST_ACCOUNT)}` }).iban, '');
  assert.equal(soundBank({ bankName: 'Б'.repeat(MOST_BANK + 3) }).bank, 'Б'.repeat(MOST_BANK));
  assert.equal(soundBank({ bankName: ' Хаан\n\tбанк ' }).bank, 'Хаан банк');
  // One line: a break or a sign that is no letter makes it none.
  for (const odd of ['5012\n345678', '5012\t345678', '5012\u0000345', '5012\u2028345', '50\u007f12', '50\u008512']) assert.equal(soundBank({ bankAccount: odd, bankIban: odd }).account + soundBank({ bankIban: odd }).iban, '', JSON.stringify(odd));
  // A sign that is not seen is no part of an account number: one that turns the figures around would have the number
  // read one way and be copied another.
  for (const unseen of ['\u202e8765432105', '5012\u200b345678', '5012\u200d345678', '\u2066MN12\u2069', 'MN12\ufeff0005', '50\u00ad12', '50\u206012', '50\u061c12', '50\u180e12', '\u200f5012', '50\u202a12']) {
    assert.deepEqual(soundBank({ bankAccount: unseen, bankIban: unseen }), { bank: '', account: '', iban: '' }, JSON.stringify(unseen));
  }
  // Every sign of that kind, by the first, the last and the middle one of each run of them — among the runs the
  // letters of the scripts written from the right, and the halves of a letter written in two. The signs that stand
  // next to a run on either side are part of a number like any other.
  const sign = (code) => String.fromCharCode(code);
  const never = [
    [0x00, 0x1f], [0x7f, 0x9f], [0xad, 0xad], [0x34f, 0x34f], [0x590, 0x8ff], [0x115f, 0x1160], [0x17b4, 0x17b5], [0x180b, 0x180f], [0x200b, 0x200f],
    [0x2028, 0x202e], [0x2060, 0x206f], [0x3164, 0x3164], [0xd800, 0xdfff], [0xfb1d, 0xfe0f], [0xfe70, 0xfeff], [0xffa0, 0xffa0], [0xfff0, 0xfffb],
  ];
  for (const [first, last] of never) {
    for (const code of [first, last, Math.floor((first + last) / 2)]) {
      assert.deepEqual(soundBank({ bankAccount: `50${sign(code)}12`, bankIban: `MN${sign(code)}12` }), { bank: '', account: '', iban: '' }, code.toString(16));
    }
    for (const code of [first - 1, last + 1].filter(c => c >= 0x20)) {
      assert.deepEqual(soundBank({ bankAccount: `50${sign(code)}12`, bankIban: `MN${sign(code)}12` }), { bank: '', account: `50${sign(code)}12`, iban: `MN${sign(code)}12` }, code.toString(16));
    }
  }
  // A letter written from the right turns the figures beside it around as an unseen sign does; a letter written in
  // two halves is none an account number has.
  for (const odd of [`12${sign(0x5d0)} 34 56`, `${sign(0x627)}12 34`, `50${sign(0x661)}2`, '5012 😀', `50${String.fromCodePoint(0xe0031)}12`, `50${String.fromCodePoint(0x1e900)}12`]) {
    assert.deepEqual(soundBank({ bankAccount: odd, bankIban: odd }), { bank: '', account: '', iban: '' }, JSON.stringify(odd));
  }
  // What is seen and written from the left is kept as it is: a space inside, letters that are not Latin, wide figures.
  for (const seen of ['MN12 0005 0050 1234 5678', 'МН12 0005', `５０１２${sign(0x3000)}３４`, '5012-345/678', 'Хаан 5012345678']) {
    assert.equal(soundBank({ bankIban: seen }).iban, seen);
  }
  // What is shown has no space around it, and what is copied is what is shown (V1 copies it as it is kept).
  const spaced = { bankAccount: ' 5012345678 ', bankIban: ' MN12000500 ' };
  assert.deepEqual(soundBank(spaced), { bank: '', account: '5012345678', iban: 'MN12000500' });
  assert.equal(bothText(soundBank(spaced)), '120005005012345678');
  assert.equal(v1Both(spaced), ' MN12000500  5012345678 ');
  // No record, no bank.
  for (const none of [null, undefined, 'bank', 7, [], true, Object.assign(['x'], { bankName: 'Хаан банк', bankAccount: '5012345678', bankIban: 'MN12' })]) {
    assert.deepEqual(soundBank(none), { bank: '', account: '', iban: '' });
    assert.equal(noBank(soundBank(none)), true);
  }
  // Any one of the three is something to show.
  for (const one of [{ bankName: 'Хаан банк' }, { bankAccount: '5012345678' }, { bankIban: '0005' }]) assert.equal(noBank(soundBank(one)), false, JSON.stringify(one));
});

test('both halves of a record, put together as V1 puts them', () => {
  // A record not yet moved keeps its bank in the public half; the private half wins where it has the place, an empty one too.
  const pub = { username: 'a', bankName: 'Хаан банк', bankAccount: '5012345678' };
  assert.deepEqual(soundBank(mergeMember(pub, null)), { bank: 'Хаан банк', account: '5012345678', iban: '' });
  assert.deepEqual(soundBank(mergeMember(pub, { bankAccount: '', bankIban: 'MN12' })), { bank: 'Хаан банк', account: '', iban: 'MN12' });
  assert.deepEqual(soundBank(mergeMember({ username: 'a' }, { bankName: 'Голомт банк', phone: '99112233' })), { bank: 'Голомт банк', account: '', iban: '' });
});

// ---- Following ----

test('following and stopping: the two places V1 writes, in one write', () => {
  const tree = { follows: { [ME]: { [NOMIN]: true } }, followers: { [NOMIN]: { [ME]: true }, [GANZO]: { [BILGUUN]: true } } };
  const on = followWrites(ME, GANZO, true);
  assert.deepEqual(on, { [`follows/${ME}/${GANZO}`]: true, [`followers/${GANZO}/${ME}`]: true });
  assert.deepEqual(applyWrites(tree, on), v1Follow(tree, ME, GANZO));
  const off = followWrites(ME, NOMIN, false);
  assert.deepEqual(off, { [`follows/${ME}/${NOMIN}`]: null, [`followers/${NOMIN}/${ME}`]: null });
  assert.deepEqual(applyWrites(tree, off), v1Unfollow(tree, ME, NOMIN));
  // Followed again, and stopped where nothing stood: the tree as V1 leaves it.
  assert.deepEqual(applyWrites(tree, followWrites(ME, NOMIN, true)), v1Follow(tree, ME, NOMIN));
  assert.deepEqual(applyWrites(tree, followWrites(ME, GANZO, false)), v1Unfollow(tree, ME, GANZO));
  // Nobody else's follows are touched.
  assert.deepEqual(applyWrites(tree, on).followers[GANZO], { [BILGUUN]: true, [ME]: true });
});

test('nothing is written for oneself, or for an id that cannot stand in an address', () => {
  assert.equal(followWrites(ME, ME, true), null);
  assert.equal(followWrites(ME, ME, false), null);
  for (const odd of ['', 'a/b', 'a.b', 'a b', 'нэр', 'toString', '__proto__', 'x'.repeat(65), null, undefined, 7, {}, ['a']]) {
    assert.equal(followWrites(ME, odd, true), null, JSON.stringify(odd));
    assert.equal(followWrites(odd, GANZO, false), null, JSON.stringify(odd));
  }
  // The system's own record can be followed as any member's can (V1: a star on every row but one's own).
  assert.ok(followWrites(ME, 'admin_uid', true));
});

// ---- Nothing is changed ----

test('what the rules are given is not changed', () => {
  const members = deepFreeze(soundMembers(USERS));
  const circles = deepFreeze(soundCircles(OPTIONS));
  circleTabs({ members, viewerId: ME, viewer: USERS[ME], circles });
  membersIn(members, 'club');
  circleNames(members[0], circles);
  memberIndexes(members, GHIN);
  soundBank(deepFreeze({ bankName: 'Хаан банк', bankAccount: '5012345678', bankIban: 'MN12' }));
  followWrites(ME, GANZO, true);
  assert.deepEqual(BUILTIN_COMMUNITIES.map(c => c.id), CIRCLES.slice(0, BUILTIN_COMMUNITIES.length).map(c => c.id));
});
