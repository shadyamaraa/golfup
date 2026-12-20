// packages/core/src/member-settings.js — a member's own details as they set
// them, apart from any screen. V1's page carries these rules inline
// (src/app.js: profileFormInner, wireProfileForm; src/store.js:
// adminUpdateUser, writeMember); the V2 app runs them from here. So this
// file keeps V1's own lines as they stood on 2026-12-11 and holds the
// shared rules to them on a club of sound records: after either save the
// form reads the same and the member is named the same. Then it goes
// through the places where the shared rules are not V1's, and through the
// steps of a save, with a stand-in for everything a save does its work
// through. The first test reads V1's files and fails when one of the lines
// kept here is no longer there: whoever changed it carries the change into
// the shared file, and into the lines kept here.
//
// Nothing here touches a database, a server or GHIN: a tree in memory and a
// list of what was called stand in for them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { applyWrites } from '../packages/core/src/coaching.js';
import { storedUsername } from '../packages/core/src/game-create.js';
import { isGender } from '../packages/core/src/gender.js';
import { ghinDigits, ghinVisibleTo } from '../packages/core/src/ghin.js';
import { BANKS, MOST_ACCOUNT, MOST_BANK, MOST_NAME, wholeOf } from '../packages/core/src/member-list.js';
import { baselineOf, memberName, memberWrites, mergeMember } from '../packages/core/src/member-record.js';
import { MOST_CLUB_CODE, soundMember } from '../packages/core/src/member-session.js';
import {
  LEAST_PASSWORD, LEAST_USERNAME, MOST_PASSWORD, PRIVATE_PLACES, PUBLIC_PLACES,
  ghinAskedAfter, saveSettings, settingsChanged, settingsChanges, settingsForm, settingsProblem, settingsWrites, soundSettings, typedSettings, usernameTaken,
} from '../packages/core/src/member-settings.js';

const passwords = createRequire(import.meta.url)('../functions/passwords.js');

const flat = (s) => s.replace(/\s+/g, ' ');
const v1File = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const show = (v) => { try { return JSON.stringify(v) ?? String(v); } catch { return typeof v; } };
/** A sign by its number: none of those that are not seen is written out in this file. */
const sign = (code) => String.fromCharCode(code);

// ---- V1's own lines, as its two files had them on 2026-12-11 ----

/** profileFormInner, wireProfileForm: the fields of V1's form as it opens on a record. */
function v1Form(user) {
  return {
    username: user.username || user.name || '',
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    gender: isGender(user.gender) ? user.gender : '',
    // A list to choose from shows the bank it lists, and none for any other (bankSelectHTML).
    bankName: BANKS.some(b => b.mn === (user.bankName || '')) ? user.bankName : '',
    bankAccount: user.bankAccount || '',
    bankIban: user.bankIban || '',
    mtbogdCode: user.mtbogdCode || '',
    ghinNumber: user.ghinNumber || '',
    notifyWeb: user.notifyWeb !== false,
    notifySms: !!user.notifySms,
    avatar: user.avatar || '',
    password: '',
  };
}

/** wireProfileForm's save, up to the write: what it refuses ('names', 'ghin'), or the record it saves. `fresh` is the record as the database holds it. */
function v1Record(fresh, form) {
  const newUsername = form.username.trim();
  const newLastName = form.lastName.trim();
  const newFirstName = form.firstName.trim();
  if (newUsername.length < 2 || !newLastName || !newFirstName) return { refused: 'names' };
  const rec = { ...fresh };
  rec.username = newUsername;
  rec.lastName = newLastName;
  rec.firstName = newFirstName;
  rec.fullName = [newFirstName, newLastName].filter(Boolean).join(' ');
  rec.name = newUsername;
  rec.avatar = form.avatar;
  rec.gender = form.gender;
  rec.bankName = form.bankName.trim();
  rec.bankAccount = form.bankAccount.replace(/\D/g, '');
  rec.bankIban = form.bankIban.trim();
  rec.mtbogdCode = form.mtbogdCode.trim();
  const ghin = form.ghinNumber.replace(/\D/g, '');
  if (ghin && !/^\d{7,8}$/.test(ghin)) return { refused: 'ghin' };
  rec.ghinNumber = ghin;
  rec.notifyWeb = form.notifyWeb;
  rec.notifySms = form.notifySms;
  return { rec };
}

/** store.adminUpdateUser, writeMember: the tree after V1 has written the record — the private half, then the public one. `seen` is the record as V1 read it. */
function v1Written(tree, id, rec, seen) {
  const { pub, priv } = memberWrites(rec, baselineOf(seen));
  const at = (half, places) => Object.fromEntries(Object.entries(places).map(([place, v]) => [`${half}/${id}/${place}`, v]));
  return applyWrites(Object.keys(priv).length ? applyWrites(tree, at('userPrivate', priv)) : tree, at('users', pub));
}

/** wireProfileForm: whether a username is somebody else's. `allUsers` is what store.loadAllUsers hands over. */
const v1Taken = (allUsers, user, newUsername) => allUsers.some(u =>
  u.id !== user.id && (u.username || u.name || '').toLowerCase() === newUsername.toLowerCase());

/** wireProfileForm: whether GHIN is read once the record is saved. */
const v1AsksGhin = (stage, rec) => !!(ghinVisibleTo(stage, rec) && ghinDigits(rec.ghinNumber));

// ---- A member ----

const ME = 'u_1700000000000_me';
const BAT = 'u_1700000000001_bat';
const SARA = 'u_1700000000002_sara';

const PUBLIC = {
  id: ME, username: 'temuulen', name: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Тэмүүлэн Бат', gender: 'male', role: 'user', status: 'active',
  ghinNumber: '1234567', communities: ['men', 'seniors'], createdAt: Date.UTC(2026, 2, 14), avatar: '⛳', notifyWeb: true,
};
const PRIVATE = { phone: '99119007', bankName: 'Хаан банк', bankAccount: '5001234567', bankIban: 'MN120005005001234567', mtbogdCode: 'MB-0042' };
const TREE = {
  users: { [ME]: PUBLIC, [BAT]: { id: BAT, username: 'Bat', firstName: 'Бат', lastName: 'Дорж' }, [SARA]: { id: SARA, name: 'Сараа' } },
  userPrivate: { [ME]: PRIVATE, [BAT]: { phone: '88001122' } },
};

const BASE = soundSettings(PUBLIC, PRIVATE, ME);
const FORM = settingsForm(BASE);
const typing = (over) => ({ ...FORM, ...over });

/** A source of numbers that gives the same ones every run. */
function numbers(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Frozen all the way down: a rule that changed what it was given would throw. */
function frozen(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const key of Object.keys(v)) frozen(v[key]);
  }
  return v;
}

/**
 * Everything a save does its work through, standing in: what was called, in
 * its order, and what each was handed.
 *   connected       what the phone says of its connection (an Error: it cannot say)
 *   users           users/* as it is read (an Error: it cannot be read)
 *   refusePassword  the server's refusal of the password
 *   refuseWrite     the database's refusal of the write
 *   refuseRefresh   the member cannot be read again
 *   ghin            'ok' | 'rejects' | 'throws' | 'never' — what asking GHIN comes to
 */
function standIn(over = {}) {
  const { users = TREE.users, refusePassword = null, refuseWrite = null, refuseRefresh = false, ghin = 'ok' } = over;
  // (Whatever is handed in is what the phone says, nothing at all included.)
  const connected = Object.hasOwn(over, 'connected') ? over.connected : true;
  const calls = [];
  const io = {
    connected: async () => { calls.push(['connected']); if (connected instanceof Error) throw connected; return connected; },
    loadUsers: async () => { calls.push(['loadUsers']); if (users instanceof Error) throw users; return users; },
    setPassword: async (password) => { calls.push(['setPassword', password]); if (refusePassword) throw refusePassword; return { ok: true }; },
    write: async (writes) => { calls.push(['write', writes]); if (refuseWrite) throw refuseWrite; },
    refresh: async () => { calls.push(['refresh']); if (refuseRefresh) throw new Error('not read'); },
    askGhin: () => {
      calls.push(['askGhin']);
      if (ghin === 'throws') throw new Error('not asked');
      if (ghin === 'rejects') return Promise.reject(new Error('refused'));
      if (ghin === 'never') return new Promise(() => {});
      return Promise.resolve({ ok: true });
    },
  };
  return { io, calls, names: () => calls.map(c => c[0]) };
}

const save = (form, over = {}, input = {}) => {
  const s = standIn(over);
  return saveSettings({ io: s.io, id: ME, base: BASE, form, stage: 'all', ...input }).then(result => ({ result, calls: s.calls, names: s.names() }));
};

test('V1 still has the lines kept here', () => {
  const kept = {
    'app.js': [
      'const ghinOn = () => ghinVisibleTo(GHIN_STAGE, currentUser);',
      "return `<option value=\"${esc(b.mn)}\"${currentValue === b.mn ? ' selected' : ''}>${esc(label)}</option>`;",
      '<input type="text" id="profile-username-input" value="${user.username || user.name || \'\'}" required minlength="2" autocomplete="username" />',
      '<input type="text" id="profile-firstname-input" value="${user.firstName || \'\'}" required minlength="1" placeholder="${t(\'firstName\')}" />',
      '<input type="text" id="profile-lastname-input" value="${user.lastName || \'\'}" required minlength="1" placeholder="${t(\'lastName\')}" />',
      "${bankSelectHTML('profile-bank-name', user.bankName || '')}",
      '<input type="text" id="profile-bank-acc" value="${user.bankAccount || \'\'}" inputmode="numeric" pattern="[0-9]*" />',
      '<input type="text" id="profile-bank-iban" value="${user.bankIban || \'\'}" placeholder="MN..." />',
      '<input type="text" id="profile-mtbogd-code" value="${user.mtbogdCode || \'\'}" />',
      '<input type="text" id="profile-ghin-number" value="${user.ghinNumber || \'\'}" inputmode="numeric" pattern="[0-9]*" placeholder="1234567" style="flex:1; min-width:0;" />',
      '<input type="checkbox" id="notify-web-toggle" ${user.notifyWeb !== false ? \'checked\' : \'\'}>',
      '<input type="checkbox" id="notify-sms-toggle" ${user.notifySms ? \'checked\' : \'\'}>',
      '<input type="password" id="profile-pass-input" placeholder="4+" minlength="4" autocomplete="new-password" />',
      "let selectedGender = isGender(user.gender) ? user.gender : '';",
      "const newUsername = document.getElementById('profile-username-input').value.trim();",
      "const newLastName = document.getElementById('profile-lastname-input').value.trim();",
      "const newFirstName = document.getElementById('profile-firstname-input').value.trim();",
      "const newPass = document.getElementById('profile-pass-input').value;",
      'if (newUsername.length < 2 || !newLastName || !newFirstName) {',
      "u.id !== user.id && (u.username || u.name || '').toLowerCase() === newUsername.toLowerCase()",
      'const rec = fresh ? { ...fresh } : { ...user };',
      'rec.username = newUsername;',
      'rec.lastName = newLastName;',
      'rec.firstName = newFirstName;',
      "rec.fullName = [newFirstName, newLastName].filter(Boolean).join(' ');",
      'rec.name = newUsername;',
      'rec.avatar = selectedAvatar;',
      'rec.gender = selectedGender;',
      "rec.bankName = document.getElementById('profile-bank-name').value.trim();",
      "rec.bankAccount = document.getElementById('profile-bank-acc').value.replace(/\\D/g, '');",
      "rec.bankIban = document.getElementById('profile-bank-iban').value.trim();",
      "rec.mtbogdCode = document.getElementById('profile-mtbogd-code').value.trim();",
      "const ghin = document.getElementById('profile-ghin-number').value.replace(/\\D/g, '');",
      "if (ghin && !/^\\d{7,8}$/.test(ghin)) { showToast(t('gsGhinInvalid'), 'error'); return; }",
      'rec.ghinNumber = ghin;',
      "rec.notifyWeb = document.getElementById('notify-web-toggle').checked;",
      "rec.notifySms = document.getElementById('notify-sms-toggle').checked;",
      'if (newPass && !(await setPasswordFor(rec.id, newPass))) return;',
      'await store.setMemberPassword(memberId, password);',
      'await store.adminUpdateUser(rec);',
      'if (ghinOn() && ghinDigits(rec.ghinNumber)) store.ghinSync().catch(() => {});',
    ],
    'store.js': [
      'if (!seen.has(user.id)) await loadUserById(user.id);',
      'const { pub, priv } = memberWrites(user, seen.get(user.id) || null);',
      "if (Object.keys(priv).length) await update(ref(db, 'userPrivate/' + user.id), priv);",
      "await update(ref(db, 'users/' + user.id), pub);",
      "return callAsMember('setPassword', { memberId, password });",
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = flat(v1File(name));
    for (const line of lines) assert.ok(text.includes(flat(line)), `${name} no longer has: ${line}`);
  }
  // A password's length is the server's.
  assert.deepEqual([LEAST_PASSWORD, MOST_PASSWORD], [passwords.MIN_LENGTH, passwords.MAX_LENGTH]);
  // … and it is counted as the server's own line counts it.
  const server = flat(readFileSync(new URL('../functions/passwords.js', import.meta.url), 'utf8'));
  assert.ok(server.includes('if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {'), 'functions/passwords.js no longer counts a password so');
});

// ---- What the form shows ----

test('soundSettings: a member\'s record, both halves, as their form reads it', () => {
  assert.deepEqual(soundSettings(frozen({ ...PUBLIC }), frozen({ ...PRIVATE }), ME), {
    ...soundMember(mergeMember(PUBLIC, PRIVATE), ME),
    bankName: 'Хаан банк', bankAccount: '5001234567', bankIban: 'MN120005005001234567', notifyWeb: true, notifySms: false, country: '',
  });
  // Not V1's, rule 5: the member's country, a code of countries.js as it is kept, and nothing else.
  assert.equal(soundSettings({ ...PUBLIC, country: 'KR' }, PRIVATE, ME).country, 'KR');
  for (const v of ['kr', 'XX', 'Korea', ' KR', 7, null, [], {}, true]) assert.equal(soundSettings({ ...PUBLIC, country: v }, PRIVATE, ME).country, '', show(v));
  assert.deepEqual([BASE.id, BASE.phone, BASE.mtbogdCode, BASE.role, BASE.status], [ME, '99119007', 'MB-0042', 'user', 'active']);
  // No record, nothing to set; a record with no private half reads as having none of its places.
  for (const none of [undefined, null, 'x', 7, true, [], [PUBLIC]]) assert.equal(soundSettings(none, PRIVATE, ME), null, show(none));
  for (const none of [undefined, null, 'x', 7, true, [], [PRIVATE]]) {
    const got = soundSettings(PUBLIC, none, ME);
    assert.deepEqual([got.phone, got.bankName, got.bankAccount, got.bankIban, got.mtbogdCode, got.username], ['', '', '', '', '', 'temuulen'], show(none));
  }
  // The private half wins where both halves hold a place (member-record.js: mergeMember).
  assert.equal(soundSettings({ ...PUBLIC, bankAccount: '111' }, PRIVATE, ME).bankAccount, '5001234567');
  assert.equal(soundSettings({ ...PUBLIC, bankAccount: '111' }, {}, ME).bankAccount, '111');
  // The member is whoever the phone is signed in as.
  assert.equal(soundSettings({ ...PUBLIC, id: BAT }, PRIVATE, ME).id, ME);
});

test('the two switches: web notices are on unless the record says no; SMS is on only where it says yes', () => {
  const switches = (over) => { const s = soundSettings({ ...PUBLIC, ...over }, PRIVATE, ME); return [s.notifyWeb, s.notifySms]; };
  assert.deepEqual(switches({ notifyWeb: undefined, notifySms: undefined }), [true, false]);
  assert.deepEqual(switches({ notifyWeb: false, notifySms: true }), [false, true]);
  assert.deepEqual(switches({ notifyWeb: true, notifySms: false }), [true, false]);
  // Kept as V1 has it: anything but a no leaves web notices on.
  for (const v of [0, '', null, 'false', 'no', [], {}]) assert.equal(switches({ notifyWeb: v })[0], v1Form({ notifyWeb: v }).notifyWeb, show(v));
  // Not V1's, 12: anything but a yes leaves SMS off. V1 takes anything that is not nothing for a yes.
  for (const v of [1, 'yes', 'true', 'false', [], {}]) {
    assert.equal(switches({ notifySms: v })[1], false, show(v));
    assert.equal(v1Form({ notifySms: v }).notifySms, true, show(v));
  }
});

test('settingsForm: the form opens on a sound record as V1\'s form does', () => {
  const { avatar, ...v1 } = v1Form(mergeMember(PUBLIC, PRIVATE));
  // Not V1's, rule 5: the country is the app's own field; V1's form has none.
  const { country, ...ours } = FORM;
  assert.deepEqual(ours, v1);
  assert.equal(country, '');
  assert.equal(settingsForm(soundSettings({ ...PUBLIC, country: 'JP' }, PRIVATE, ME)).country, 'JP');
  assert.equal(avatar, '⛳');
  // The username's field shows the name the member goes by where they have no username.
  const named = soundSettings({ ...PUBLIC, username: '', name: 'Тэмка' }, PRIVATE, ME);
  assert.deepEqual([settingsForm(named).username, v1Form({ username: '', name: 'Тэмка' }).username], ['Тэмка', 'Тэмка']);
  assert.equal(settingsForm(soundSettings({ id: ME }, null, ME)).username, '');
  // A new password is never there to begin with.
  assert.equal(FORM.password, '');
});

test('typedSettings: what was typed, as it would be kept', () => {
  const typed = typedSettings(frozen({
    username: '  temka  ', firstName: ' Тэмүү \n лэн ', lastName: `Бат${' '.repeat(5)}Эрдэнэ`, gender: 'female', password: '  pass word  ',
    bankName: ' Голомт банк ', bankAccount: ' 5001-2345 67 ', bankIban: '  mn12 0005  ', mtbogdCode: '  MB 17 ', ghinNumber: ' 12-345-67 ', notifyWeb: false, notifySms: true,
  }), BASE);
  assert.deepEqual(typed, {
    username: 'temka', firstName: 'Тэмүү лэн', lastName: 'Бат Эрдэнэ', gender: 'female', password: '  pass word  ',
    bankName: 'Голомт банк', bankAccount: '5001234567', bankIban: 'mn12 0005', mtbogdCode: 'MB 17', ghinNumber: '1234567', notifyWeb: false, notifySms: true, country: '',
  });
  // A country is one of the list's by its code, or none.
  assert.equal(typedSettings(typing({ country: 'US' }), BASE).country, 'US');
  for (const v of ['us', 'USA', 'XX', 1, null]) assert.equal(typedSettings(typing({ country: v }), BASE).country, '', show(v));
  // A name is sixty letters at the most, as it is shown; a bank's likewise.
  assert.equal(typedSettings(typing({ firstName: 'Б'.repeat(MOST_NAME + 5), bankName: 'х'.repeat(MOST_BANK + 5) }), BASE).firstName, 'Б'.repeat(MOST_NAME));
  assert.equal(typedSettings(typing({ bankName: 'х'.repeat(MOST_BANK + 5) }), BASE).bankName, 'х'.repeat(MOST_BANK));
  // An account number that stands as the record has it is left as it is; one that was typed is its figures.
  const lettered = soundSettings(PUBLIC, { ...PRIVATE, bankAccount: 'MN 5001-2345' }, ME);
  assert.equal(typedSettings(settingsForm(lettered), lettered).bankAccount, 'MN 5001-2345');
  assert.equal(typedSettings({ ...settingsForm(lettered), bankAccount: 'MN 5001-23456' }, lettered).bankAccount, '500123456');
  // … and with a space typed beside it, it stands as the record has it still.
  assert.equal(typedSettings({ ...settingsForm(lettered), bankAccount: '  MN 5001-2345 ' }, lettered).bankAccount, 'MN 5001-2345');
  // What is no word is no word typed; what is no yes is a no.
  const none = typedSettings({ username: 7, firstName: null, lastName: ['Бат'], gender: 'Male', password: 1234, bankName: {}, bankAccount: 5001, bankIban: true, mtbogdCode: undefined, ghinNumber: 1234567, notifyWeb: 1, notifySms: 'yes', country: ['MN'] }, BASE);
  assert.deepEqual(none, { username: '', firstName: '', lastName: '', gender: '', password: '', bankName: '', bankAccount: '', bankIban: '', mtbogdCode: '', ghinNumber: '', notifyWeb: false, notifySms: false, country: '' });
  for (const noForm of [undefined, null, 'x', 7, [], Object.assign([], FORM)]) assert.deepEqual(typedSettings(noForm, BASE), none, show(noForm));
});

// ---- What stands in the way of a save ----

test('settingsProblem: the first thing that stands in the way, in the form\'s order', () => {
  assert.equal(settingsProblem(FORM, BASE), null);
  // The three names, as V1 asks for them.
  for (const over of [{ username: '' }, { username: ' a ' }, { firstName: '   ' }, { lastName: '' }]) {
    assert.equal(settingsProblem(typing(over), BASE), 'names', show(over));
    assert.equal(v1Record(mergeMember(PUBLIC, PRIVATE), { ...v1Form(mergeMember(PUBLIC, PRIVATE)), ...over }).refused, 'names', show(over));
  }
  assert.equal(settingsProblem(typing({ username: 'ab' }), BASE), null);
  assert.equal(LEAST_USERNAME, 2);
  // Not V1's, 4: two letters, not two halves of one.
  assert.equal(settingsProblem(typing({ username: '😀' }), BASE), 'names');
  assert.equal(v1Record({}, { ...v1Form(PUBLIC), username: '😀' }).refused, undefined, 'V1 counts whatever was typed');
  assert.equal(settingsProblem(typing({ username: '😀😀' }), BASE), null);
  // Not V1's, 8: a password of a length the server would refuse is refused before anything is sent.
  const password = (n) => settingsProblem(typing({ password: 'p'.repeat(n) }), BASE);
  assert.deepEqual([password(0), password(1), password(3), password(4), password(128), password(129)], [null, 'password', 'password', null, null, 'password']);
  // … counted as the server counts it, space and all.
  assert.deepEqual([settingsProblem(typing({ password: '    ' }), BASE), settingsProblem(typing({ password: ' a ' }), BASE)], [null, 'password']);
  // … and a sign written in two halves for two, as the server counts it.
  const face = (n) => settingsProblem(typing({ password: '😀'.repeat(n) }), BASE);
  assert.deepEqual([face(1), face(2), face(64), settingsProblem(typing({ password: `${'😀'.repeat(64)}a` }), BASE)], ['password', null, null, 'password']);
  // An account number longer than any is.
  assert.deepEqual([settingsProblem(typing({ bankAccount: '5'.repeat(MOST_ACCOUNT) }), BASE), settingsProblem(typing({ bankAccount: '5'.repeat(MOST_ACCOUNT + 1) }), BASE)], [null, 'account']);
  // Not V1's, 7: an IBAN and a club's code are kept only where they would be read back whole.
  assert.deepEqual([settingsProblem(typing({ bankIban: 'M'.repeat(MOST_ACCOUNT) }), BASE), settingsProblem(typing({ bankIban: 'M'.repeat(MOST_ACCOUNT + 1) }), BASE)], [null, 'iban']);
  assert.deepEqual([settingsProblem(typing({ mtbogdCode: 'c'.repeat(MOST_CLUB_CODE) }), BASE), settingsProblem(typing({ mtbogdCode: 'c'.repeat(MOST_CLUB_CODE + 1) }), BASE)], [null, 'code']);
  for (const code of [0x0a, 0x09, 0x200b, 0x202e, 0xad, 0xfeff, 0x5d0]) {
    assert.equal(settingsProblem(typing({ bankIban: `MN12${sign(code)}0005` }), BASE), 'iban', `U+${code.toString(16)}`);
    assert.equal(settingsProblem(typing({ mtbogdCode: `MB${sign(code)}17` }), BASE), 'code', `U+${code.toString(16)}`);
  }
  // … and an empty one is none to keep.
  assert.equal(settingsProblem(typing({ bankIban: '  ', mtbogdCode: '', bankAccount: '', bankName: '' }), BASE), null);
  // A GHIN number: seven or eight figures, or none — as V1 has it.
  const ghin = (v) => settingsProblem(typing({ ghinNumber: v }), BASE);
  assert.deepEqual([ghin(''), ghin('1234567'), ghin('12345678'), ghin(' 12-345-67 '), ghin('123456'), ghin('123456789'), ghin('abc')], [null, null, null, null, 'ghin', 'ghin', null]);
  for (const v of ['', '1234567', '12345678', ' 12-345-67 ', '123456', '123456789', 'abc']) {
    const v1 = v1Record(mergeMember(PUBLIC, PRIVATE), { ...v1Form(mergeMember(PUBLIC, PRIVATE)), ghinNumber: v });
    assert.equal(ghin(v), v1.refused ?? null, show(v));
  }
  // In the form's order: the names before the password, the password before the bank, and so down to the GHIN number.
  const all = { username: '', password: 'x', bankAccount: '5'.repeat(99), bankIban: 'M'.repeat(99), mtbogdCode: 'c'.repeat(99), ghinNumber: '12' };
  const order = ['names', 'password', 'account', 'iban', 'code', 'ghin'];
  const mended = { username: 'temuulen', password: '', bankAccount: '', bankIban: '', mtbogdCode: '', ghinNumber: '' };
  let form = typing(all);
  for (const [i, place] of Object.keys(all).entries()) {
    assert.equal(settingsProblem(form, BASE), order[i]);
    form = { ...form, [place]: mended[place] };
  }
  assert.equal(settingsProblem(form, BASE), null);
});

// ---- What a save changes ----

test('an untouched form changes nothing, whatever the record holds', () => {
  assert.deepEqual(settingsChanges(BASE, FORM), { pub: {}, priv: {}, password: '' });
  assert.equal(settingsChanged(BASE, FORM), false);
  assert.equal(settingsWrites(ME, settingsChanges(BASE, FORM)), null);
  const cannot = Object.create(null);
  const refuses = { toString() { throw new Error('no word'); }, valueOf() { throw new Error('no number'); } };
  const wrong = [undefined, null, true, false, 0, 1, -1, 1.5, NaN, Infinity, 1e21, '', ' ', 'x', ' x ', 'male', 'female', 'Male', 'admin', '1234567', '12345678', '123456', ' 12-345-67 ', 'MN 12-34', '5001 2345',
    'x'.repeat(70000), 'a\n b\t\tc', `99${sign(0x202e)}11`, `Бат${sign(0xd83d)} `, `Бат${sign(0xd83d)}`, `${sign(0xd83d)} `, `a ${sign(0xde00)} ${sign(0xd83d)}  `, 'Bank of Nowhere', [], ['men'], {}, { 0: 'men' }, cannot, refuses, () => 'x', Symbol('s'), 10n];
  const places = ['username', 'name', 'firstName', 'lastName', 'fullName', 'gender', 'ghinNumber', 'notifyWeb', 'notifySms', 'role', 'status', 'communities', 'createdAt', 'avatar'];
  const privatePlaces = ['phone', 'bankName', 'bankAccount', 'bankIban', 'mtbogdCode'];
  let read = 0;
  for (const v of wrong) {
    for (const place of [...places, ...privatePlaces]) {
      const pub = places.includes(place) ? { ...PUBLIC, [place]: v } : PUBLIC;
      const priv = privatePlaces.includes(place) ? { ...PRIVATE, [place]: v } : PRIVATE;
      const base = soundSettings(frozen(pub), frozen(priv), ME);
      const said = `${place} = ${show(v)}`;
      assert.deepEqual(settingsChanges(base, settingsForm(base)), { pub: {}, priv: {}, password: '' }, said);
      assert.equal(settingsChanged(base, settingsForm(base)), false, said);
      // … and reading the form twice gives the form.
      assert.deepEqual(typedSettings(settingsForm(base), base), settingsForm(base), said);
      read += 1;
    }
  }
  assert.ok(read > 600);
});

test('settingsChanges: the places the member changed, and no others', () => {
  const changes = (over, base = BASE) => { const { pub, priv } = settingsChanges(base, { ...settingsForm(base), ...over }); return { pub, priv }; };
  // One field, one place — but for the names, which bring the name they make with them (V1).
  assert.deepEqual(changes({ gender: 'female' }), { pub: { gender: 'female' }, priv: {} });
  assert.deepEqual(changes({ gender: '' }), { pub: { gender: '' }, priv: {} });
  assert.deepEqual(changes({ ghinNumber: '7654321' }), { pub: { ghinNumber: '7654321' }, priv: {} });
  assert.deepEqual(changes({ ghinNumber: '' }), { pub: { ghinNumber: '' }, priv: {} });
  assert.deepEqual(changes({ notifyWeb: false }), { pub: { notifyWeb: false }, priv: {} });
  assert.deepEqual(changes({ notifySms: true }), { pub: { notifySms: true }, priv: {} });
  assert.deepEqual(changes({ country: 'KR' }), { pub: { country: 'KR' }, priv: {} });
  assert.deepEqual(changes({ country: 'kr' }), { pub: {}, priv: {} });
  assert.deepEqual(changes({ username: 'temka' }), { pub: { username: 'temka', name: 'temka' }, priv: {} });
  assert.deepEqual(changes({ firstName: 'Тэмка' }), { pub: { firstName: 'Тэмка', fullName: 'Тэмка Бат' }, priv: {} });
  assert.deepEqual(changes({ lastName: 'Болд' }), { pub: { lastName: 'Болд', fullName: 'Тэмүүлэн Болд' }, priv: {} });
  assert.deepEqual(changes({ bankName: 'Голомт банк' }), { pub: {}, priv: { bankName: 'Голомт банк' } });
  assert.deepEqual(changes({ bankAccount: '5009 8765' }), { pub: {}, priv: { bankAccount: '50098765' } });
  assert.deepEqual(changes({ bankIban: ' MN99 ' }), { pub: {}, priv: { bankIban: 'MN99' } });
  assert.deepEqual(changes({ mtbogdCode: 'MB-0099' }), { pub: {}, priv: { mtbogdCode: 'MB-0099' } });
  // An emptied field is written as an empty word: it still stands over an older copy of the place.
  assert.deepEqual(changes({ bankName: '', bankAccount: '', bankIban: '  ', mtbogdCode: '' }), { pub: {}, priv: { bankName: '', bankAccount: '', bankIban: '', mtbogdCode: '' } });
  // Typed as it stood — with space around it, in other figures of the same number: no change.
  assert.deepEqual(changes({ username: ' temuulen ', firstName: 'Тэмүүлэн  ', bankIban: ' MN120005005001234567 ', ghinNumber: '123-4567', mtbogdCode: ' MB-0042' }), { pub: {}, priv: {} });
  // A new password is no place of the record.
  assert.deepEqual(settingsChanges(BASE, typing({ password: 'secret' })), { pub: {}, priv: {}, password: 'secret' });
  assert.equal(settingsChanged(BASE, typing({ password: 'secret' })), true);
  assert.equal(settingsChanged(BASE, typing({ gender: 'female' })), true);
  assert.equal(settingsChanged(BASE, typing({ bankIban: '' })), true);
  // Every field at once: every place the form sets, and nothing besides.
  const every = changes({ username: 'u2', firstName: 'A', lastName: 'B', gender: 'female', ghinNumber: '7654321', notifyWeb: false, notifySms: true, country: 'MN', bankName: 'М банк', bankAccount: '1', bankIban: 'MN1', mtbogdCode: 'c' });
  assert.deepEqual(Object.keys(every.pub).sort(), [...PUBLIC_PLACES].sort());
  assert.deepEqual(Object.keys(every.priv).sort(), [...PRIVATE_PLACES].sort());
  assert.deepEqual([PUBLIC_PLACES, PRIVATE_PLACES], [['username', 'name', 'firstName', 'lastName', 'fullName', 'gender', 'ghinNumber', 'notifyWeb', 'notifySms', 'country'], ['bankName', 'bankAccount', 'bankIban', 'mtbogdCode']]);
});

test('settingsWrites: one write, each changed place under the member\'s own two records', () => {
  const writes = (over) => settingsWrites(ME, settingsChanges(BASE, typing(over)));
  assert.deepEqual(writes({ gender: 'female', bankIban: '' }), { [`users/${ME}/gender`]: 'female', [`userPrivate/${ME}/bankIban`]: '' });
  assert.deepEqual(writes({ username: 'temka', notifySms: true }), { [`users/${ME}/username`]: 'temka', [`users/${ME}/name`]: 'temka', [`users/${ME}/notifySms`]: true });
  assert.equal(writes({ password: 'secret' }), null);
  // An id that cannot stand in an address names no record to write.
  const changes = settingsChanges(BASE, typing({ gender: 'female' }));
  for (const id of ['', 'a/b', '../x', 'a.b', 'x'.repeat(65), 'toString', '__proto__', undefined, null, 7, {}, [ME]]) assert.equal(settingsWrites(id, changes), null, show(id));
  // Whatever a form holds, a write is of the places the form sets, under the member's own key, each of its kind.
  const rnd = numbers(20261212);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const refuses = { toString() { throw new Error('no word'); } };
  const anything = [undefined, null, true, false, 0, 7, 1.5, '', ' ', 'x', 'ab', ' Бат  Дорж ', 'male', 'female', 'Male', '1234567', '12-345-678', '123', 'MN12', 'x'.repeat(300), `a${sign(0x202e)}b`, 'a\nb', [], ['x'], {}, refuses, () => 1];
  const kinds = {
    username: (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim(),
    name: (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim(),
    firstName: (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim(),
    lastName: (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim(),
    fullName: (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME * 2 + 1,
    gender: (v) => ['male', 'female', ''].includes(v),
    ghinNumber: (v) => /^(?:\d{7,8})?$/.test(v),
    notifyWeb: (v) => v === true || v === false,
    notifySms: (v) => v === true || v === false,
    bankName: (v) => typeof v === 'string' && Array.from(v).length <= MOST_BANK,
    bankAccount: (v) => /^\d{0,64}$/.test(v),
    // … an IBAN and a club's code as they would be read back: whole.
    bankIban: (v) => typeof v === 'string' && wholeOf(v, MOST_ACCOUNT) === v,
    mtbogdCode: (v) => typeof v === 'string' && wholeOf(v, MOST_CLUB_CODE) === v,
  };
  let written = 0;
  let refused = 0;
  for (let run = 0; run < 3000; run += 1) {
    const form = { ...FORM };
    for (const field of Object.keys(FORM)) if (rnd() < 0.35) form[field] = pick(anything);
    frozen(form);
    const problem = settingsProblem(form, BASE);
    const changed = settingsChanges(BASE, form);
    assert.equal(typeof changed.password, 'string', `run ${run}`);
    if (problem) { refused += 1; continue; }
    const out = settingsWrites(ME, changed);
    for (const [path, v] of Object.entries(out ?? {})) {
      const [half, id, place, ...more] = path.split('/');
      assert.deepEqual([id, more.length], [ME, 0], path);
      assert.ok(half === 'users' ? PUBLIC_PLACES.includes(place) : half === 'userPrivate' && PRIVATE_PLACES.includes(place), path);
      assert.ok(kinds[place](v), `run ${run}: ${path} = ${show(v)}`);
      written += 1;
    }
  }
  assert.ok(written > 300 && refused > 300, `${written} written, ${refused} refused`);
});

test('on a club of sound records a save leaves the record reading as V1\'s save leaves it', () => {
  const rnd = numbers(20261211);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const banks = BANKS.map(b => b.mn);
  const seen = { saved: 0, names: 0, ghin: 0, nothing: 0, places: 0, asked: 0, v1Asked: 0, private: 0 };
  for (let run = 0; run < 1500; run += 1) {
    const pub = { id: ME, role: pick(['user', 'user', 'admin']), status: 'active', createdAt: 1700000000000 + run, communities: pick([[], ['men'], ['all', 'seniors']]) };
    // A member registered before the two names were asked for has one name; one since has all three.
    if (rnd() < 0.8) { pub.firstName = pick(['Бат', 'Сараа', 'Tulga']); pub.lastName = pick(['Дорж', 'Bold']); pub.fullName = pick([`${pub.firstName} ${pub.lastName}`, `${pub.lastName} ${pub.firstName}`]); }
    if (rnd() < 0.7) pub.username = pick(['bat', 'saraa99', 'Тулга']);
    if (rnd() < 0.7) pub.name = pub.username && rnd() < 0.8 ? pub.username : pick(['Бат', 'Saraa']);
    if (rnd() < 0.7) pub.gender = pick(['male', 'female', '']);
    if (rnd() < 0.5) pub.ghinNumber = pick(['1234567', '12345678', '']);
    if (rnd() < 0.5) pub.notifyWeb = rnd() < 0.5;
    if (rnd() < 0.5) pub.notifySms = rnd() < 0.5;
    if (rnd() < 0.5) pub.avatar = pick(['⛳', '🏆', '']);
    const priv = { phone: '99119007' };
    if (rnd() < 0.6) priv.bankName = pick([...banks.slice(0, 4), '']);
    if (rnd() < 0.6) priv.bankAccount = pick(['5001234567', '77', '']);
    if (rnd() < 0.5) priv.bankIban = pick(['MN120005005001234567', 'mn12', '']);
    if (rnd() < 0.5) priv.mtbogdCode = pick(['MB-0042', '1042', '']);
    const tree = frozen({ users: { [ME]: pub, [BAT]: TREE.users[BAT] }, userPrivate: { [ME]: priv } });
    const fresh = mergeMember(pub, priv);

    // What the member types into the form: a few fields, the rest as they opened.
    const edits = {};
    if (rnd() < 0.3) edits.username = pick(['newname', ' temka ', 'Б', '', pub.username ?? 'zz']);
    if (rnd() < 0.3) edits.firstName = pick(['Ану', ' Болд ', '']);
    if (rnd() < 0.3) edits.lastName = pick(['Ганболд', ' Эрдэнэ ', '']);
    if (rnd() < 0.3) edits.gender = pick(['male', 'female', '']);
    if (rnd() < 0.3) edits.bankName = pick([...banks.slice(2, 6), '']);
    if (rnd() < 0.3) edits.bankAccount = pick(['5009876543', ' 5009-8765 43 ', '']);
    if (rnd() < 0.3) edits.bankIban = pick(['MN990005005009876543', '  mn99  ', '']);
    if (rnd() < 0.3) edits.mtbogdCode = pick(['MB-0099', ' 2042 ', '']);
    if (rnd() < 0.3) edits.ghinNumber = pick(['7654321', '76-543-210', '1234567', '123', '']);
    if (rnd() < 0.3) edits.notifyWeb = rnd() < 0.5;
    if (rnd() < 0.3) edits.notifySms = rnd() < 0.5;

    const base = soundSettings(pub, priv, ME);
    // The two forms open on the same fields.
    const { avatar, ...opened } = v1Form(fresh);
    const { country: noCountry, ...shared } = settingsForm(base);
    assert.deepEqual([shared, noCountry], [opened, ''], `run ${run}`);
    const form = frozen({ ...settingsForm(base), ...edits });
    const v1 = v1Record(fresh, { ...v1Form(fresh), ...edits });
    const said = `run ${run}: ${show(fresh)} + ${show(edits)}`;

    // What V1 refuses, the shared rule refuses for the same reason.
    assert.equal(settingsProblem(form, base), v1.refused ?? null, said);
    if (v1.refused) { seen[v1.refused] += 1; continue; }

    const changes = settingsChanges(base, form);
    const writes = settingsWrites(ME, changes);
    const after = writes ? applyWrites(tree, writes) : tree;
    const afterV1 = v1Written(tree, ME, v1.rec, fresh);
    const read = (t) => soundSettings(t.users[ME], t.userPrivate[ME], ME);
    const record = (t) => mergeMember(t.users[ME], t.userPrivate[ME]);

    // After either save the form reads the same, and the member is named the same …
    assert.deepEqual(settingsForm(read(after)), settingsForm(read(afterV1)), said);
    assert.deepEqual([memberName(record(after)), storedUsername(record(after))], [memberName(record(afterV1)), storedUsername(record(afterV1))], said);
    // … every place the shared rule wrote holds what V1 put there …
    for (const [path, v] of Object.entries(writes ?? {})) {
      const [half, , place] = path.split('/');
      assert.deepEqual(afterV1[half][ME][place], v, `${said}: ${path}`);
    }
    // … and what no form sets is as it was, after both: who the member is, what they may do, how they are reached.
    for (const place of ['id', 'role', 'status', 'createdAt', 'communities', 'phone']) {
      assert.deepEqual([record(after)[place], record(afterV1)[place]], [fresh[place], fresh[place]], `${said}: ${place}`);
    }
    // GHIN is read after a save where V1 reads it, though not everywhere V1 does: only for a number that is another one now.
    for (const stage of ['off', 'admin', 'all']) {
      const asked = !!writes && ghinAskedAfter(stage, base.role, changes);
      const numberIsNew = v1.rec.ghinNumber !== '' && v1.rec.ghinNumber !== (fresh.ghinNumber ?? '');
      assert.equal(asked, v1AsksGhin(stage, v1.rec) && numberIsNew, `${said}: ${stage}`);
      if (stage === 'all') { seen.asked += asked ? 1 : 0; seen.v1Asked += v1AsksGhin(stage, v1.rec) ? 1 : 0; }
    }
    seen.saved += 1;
    seen.nothing += writes ? 0 : 1;
    seen.places += Object.keys(writes ?? {}).length;
    seen.private += Object.keys(changes.priv).length ? 1 : 0;
  }
  // The runs had something of everything.
  for (const [key, n] of Object.entries(seen)) assert.ok(n > 40, `${key}: ${n}`);
  assert.ok(seen.v1Asked > seen.asked);
});

// ---- Where the rules are not V1's ----

test('not V1\'s, 2: what somebody else changed meanwhile stays as they left it, and so does every place the form does not show', () => {
  // The form opened; then an admin gave the member another first name, a role and a circle, and the member's other phone turned SMS on.
  const meanwhile = applyWrites(TREE, { [`users/${ME}/firstName`]: 'Тэмүжин', [`users/${ME}/role`]: 'marshal', [`users/${ME}/communities`]: ['men'], [`users/${ME}/notifySms`]: true, [`users/${ME}/hcpIndex`]: 9.9 });
  const form = typing({ gender: 'female', bankIban: 'MN99' });
  const after = applyWrites(meanwhile, settingsWrites(ME, settingsChanges(BASE, form)));
  assert.deepEqual(after.users[ME], { ...meanwhile.users[ME], gender: 'female' });
  assert.deepEqual(after.userPrivate[ME], { ...PRIVATE, bankIban: 'MN99' });
  assert.deepEqual(after.users[BAT], TREE.users[BAT]);
  // V1 lays the form's fields over the record as it is at that moment: the name the form opened with goes back over the new one.
  const fresh = mergeMember(meanwhile.users[ME], meanwhile.userPrivate[ME]);
  const v1 = v1Written(meanwhile, ME, v1Record(fresh, { ...v1Form(mergeMember(PUBLIC, PRIVATE)), gender: 'female', bankIban: 'MN99' }).rec, fresh);
  assert.deepEqual([v1.users[ME].firstName, v1.users[ME].notifySms, v1.users[ME].role], ['Тэмүүлэн', false, 'marshal']);
  // The username where the record had only a name, and the whole name, are V1's to write at every save.
  const old = { id: ME, name: 'Тэмка', firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Бат Тэмүүлэн' };
  const base = soundSettings(old, null, ME);
  const tree = { users: { [ME]: old } };
  assert.deepEqual(settingsWrites(ME, settingsChanges(base, { ...settingsForm(base), gender: 'male' })), { [`users/${ME}/gender`]: 'male' });
  const v1Old = v1Written(tree, ME, v1Record(old, { ...v1Form(old), gender: 'male' }).rec, old).users[ME];
  assert.deepEqual([v1Old.username, v1Old.fullName], ['Тэмка', 'Тэмүүлэн Бат']);
  // A field that reads as empty and is left empty is not written, whatever the record holds there.
  const odd = soundSettings({ ...PUBLIC, gender: 'M' }, { ...PRIVATE, bankIban: ['MN12'], mtbogdCode: 'c'.repeat(200) }, ME);
  assert.deepEqual([odd.gender, odd.bankIban, odd.mtbogdCode], ['', '', '']);
  assert.deepEqual(settingsWrites(ME, settingsChanges(odd, { ...settingsForm(odd), notifySms: true })), { [`users/${ME}/notifySms`]: true });
});

test('not V1\'s, 4: a name is kept as it is shown', () => {
  const pub = (over) => settingsChanges(BASE, typing(over)).pub;
  assert.deepEqual(pub({ firstName: `  Тэмүү \n\t  жин  ` }), { firstName: 'Тэмүү жин', fullName: 'Тэмүү жин Бат' });
  assert.equal(v1Record({}, { ...v1Form(PUBLIC), firstName: 'Тэмүү  жин' }).rec.firstName, 'Тэмүү  жин', 'V1 keeps what was typed between the first letter and the last');
  assert.equal(pub({ username: 'т'.repeat(MOST_NAME + 9) }).username, 'т'.repeat(MOST_NAME));
  assert.deepEqual(pub({ firstName: 'А'.repeat(MOST_NAME), lastName: 'Б'.repeat(MOST_NAME) }).fullName, `${'А'.repeat(MOST_NAME)} ${'Б'.repeat(MOST_NAME)}`);
});

test('not V1\'s, 6: a bank V1\'s form does not list stays the member\'s bank until they choose another', () => {
  const base = soundSettings(PUBLIC, { ...PRIVATE, bankName: 'Bank of Nowhere' }, ME);
  assert.equal(settingsForm(base).bankName, 'Bank of Nowhere');
  // Saving anything else leaves it.
  assert.deepEqual(settingsChanges(base, { ...settingsForm(base), gender: 'female' }).priv, {});
  // V1's form shows no bank for it, and its next save of anything clears it.
  const fresh = mergeMember(PUBLIC, { ...PRIVATE, bankName: 'Bank of Nowhere' });
  assert.equal(v1Form(fresh).bankName, '');
  assert.equal(v1Record(fresh, { ...v1Form(fresh), gender: 'female' }).rec.bankName, '');
  // Choosing another, or none, is a change like any other.
  assert.deepEqual(settingsChanges(base, { ...settingsForm(base), bankName: 'М банк' }).priv, { bankName: 'М банк' });
  assert.deepEqual(settingsChanges(base, { ...settingsForm(base), bankName: '' }).priv, { bankName: '' });
});

// ---- Whose a username is ----

test('usernameTaken: a username is somebody else\'s where it reads the same as theirs', () => {
  const users = TREE.users;
  // Everybody else's username — or their name, where they have none — capitals aside (V1).
  assert.deepEqual(['Bat', 'bat', 'BAT', 'Сараа', 'сараа', 'temuulen', 'TEMUULEN', 'nobody', ''].map(name => usernameTaken(users, ME, name)), [true, true, true, true, true, false, false, false, false]);
  // The member's own does not stand in their way; for anybody else it is taken.
  assert.deepEqual([usernameTaken(users, ME, 'temuulen'), usernameTaken(users, BAT, 'temuulen')], [false, true]);
  // As V1 holds it against the list it reads, on names of one spelling.
  const all = Object.entries(users).map(([key, u]) => ({ ...u, id: key }));
  for (const name of ['Bat', 'bat', 'Сараа', 'САРАА', 'temuulen', 'Temuulen', 'x', 'Тэмүүлэн']) {
    for (const id of [ME, BAT, SARA]) assert.equal(usernameTaken(users, id, name), v1Taken(all, { id }, name), `${id}: ${name}`);
  }
  // Not V1's, 5: where it reads the same — the space around it and a run of spaces inside it aside.
  const spaced = { ...users, x1: { username: ' Bold   Bat ' } };
  assert.deepEqual([usernameTaken(spaced, ME, 'bold bat'), usernameTaken(spaced, ME, ' Bold  Bat')], [true, true]);
  assert.equal(v1Taken([{ id: 'x1', username: ' Bold   Bat ' }], { id: ME }, 'bold bat'), false, 'V1 holds it space for space');
  // A record with a username is known by it alone: its name is not held against the one wanted.
  assert.equal(usernameTaken({ a: { username: 'one', name: 'two' } }, ME, 'two'), false);
  // A whole name is nobody's username (V1), and a username is somebody's whole: one that begins another's is free.
  assert.equal(usernameTaken({ a: { fullName: 'Wanted', firstName: 'Wanted', lastName: 'Wanted' } }, ME, 'wanted'), false);
  assert.deepEqual([usernameTaken({ a: { username: 'Batbold' } }, ME, 'bat'), usernameTaken({ a: { username: 'Bat' } }, ME, 'batbold')], [false, false]);
  // Read the same, taken the same — half a letter at its end and all: what was typed is read once, theirs once.
  const halved = `Bat${sign(0xd83d)} `;
  assert.equal(usernameTaken({ a: { username: halved } }, ME, typedSettings(typing({ username: halved }), BASE).username), true);
  // The whole list is gone through, whatever it holds: what is no record has no username.
  const cannot = Object.create(null);
  const odd = { a: null, b: 'bat', c: 7, d: [], e: { username: 7, name: ['bat'] }, f: { username: { toString() { throw new Error('no word'); } } }, g: cannot, h: { name: 'Wanted' } };
  assert.deepEqual([usernameTaken(odd, ME, 'wanted'), usernameTaken(odd, ME, 'bat'), usernameTaken(odd, 'h', 'wanted')], [true, false, false]);
  for (const none of [undefined, null, 'x', 7, [], [{ username: 'bat' }]]) assert.equal(usernameTaken(none, ME, 'bat'), false, show(none));
  // A very long list is gone through in a moment, and a very long name in it is read no further than a name is shown.
  const many = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`u_${i}`, { username: `m${i}${'x'.repeat(i % 7 === 0 ? 200000 : 3)}` }]));
  const started = Date.now();
  for (let i = 0; i < 20; i += 1) assert.equal(usernameTaken(many, ME, 'm4999xxx'), true);
  assert.ok(Date.now() - started < 2000, `${Date.now() - started} ms`);
});

// ---- GHIN, after a save ----

test('ghinAskedAfter: the server is asked to read GHIN where the save gave the member another number', () => {
  const asked = (stage, role, over) => ghinAskedAfter(stage, role, settingsChanges(BASE, typing(over)));
  // Not V1's, 11: only for a number that is another one now, and never for none.
  assert.deepEqual([asked('all', 'user', { ghinNumber: '7654321' }), asked('all', 'user', { ghinNumber: '' }), asked('all', 'user', { gender: 'female' }), asked('all', 'user', { ghinNumber: '123-4567' })], [true, false, false, false]);
  assert.equal(v1AsksGhin('all', { role: 'user', ghinNumber: '1234567' }), true, 'V1 asks after every save of a member who has a number');
  // Only for a member who is shown what GHIN says (ghin.js: ghinVisibleTo).
  assert.deepEqual([asked('admin', 'user', { ghinNumber: '7654321' }), asked('admin', 'admin', { ghinNumber: '7654321' }), asked('off', 'admin', { ghinNumber: '7654321' })], [false, true, false]);
});

// ---- Saving ----

test('saveSettings: what stands in the way is said, and nothing is sent', async () => {
  for (const [over, problem] of [[{ username: '' }, 'names'], [{ password: 'abc' }, 'password'], [{ bankAccount: '5'.repeat(70) }, 'account'], [{ bankIban: 'M'.repeat(70) }, 'iban'], [{ mtbogdCode: 'c'.repeat(70) }, 'code'], [{ ghinNumber: '123' }, 'ghin']]) {
    const { result, names } = await save(typing(over));
    assert.deepEqual([result, names], [{ ok: false, why: 'problem', problem }, []], problem);
  }
});

test('saveSettings: with nothing changed there is nothing to do, and nothing is asked of anybody', async () => {
  const { result, names } = await save(FORM, { connected: false });
  assert.deepEqual([result, names], [{ ok: true, nothing: true, passwordSet: false, wrote: false, askedGhin: false }, []]);
});

test('saveSettings: a phone that does not reach the database sends nothing', async () => {
  for (const connected of [false, new Error('cannot say'), undefined, null, 0, 1, 'yes']) {
    const { result, names } = await save(typing({ gender: 'female', password: 'secret', username: 'temka' }), { connected });
    assert.deepEqual([result, names], [{ ok: false, why: 'offline' }, ['connected']], show(connected));
  }
});

test('saveSettings: a changed place is written, both halves at once, and the app reads the member again', async () => {
  const form = typing({ gender: 'female', bankIban: 'MN99', notifySms: true });
  const { result, calls, names } = await save(form);
  assert.deepEqual(result, { ok: true, nothing: false, passwordSet: false, wrote: true, askedGhin: false });
  assert.deepEqual(names, ['connected', 'write', 'refresh']);
  assert.deepEqual(calls[1][1], { [`users/${ME}/gender`]: 'female', [`users/${ME}/notifySms`]: true, [`userPrivate/${ME}/bankIban`]: 'MN99' });
  assert.deepEqual(calls[1][1], settingsWrites(ME, settingsChanges(BASE, form)));
  // The member not being read again is nothing a save fails by.
  const unread = await save(form, { refuseRefresh: true });
  assert.deepEqual([unread.result.ok, unread.result.wrote, unread.names], [true, true, ['connected', 'write', 'refresh']]);
});

test('saveSettings: a new username is held against everybody else\'s, read now — and only a new one is', async () => {
  const taken = await save(typing({ username: 'BAT', gender: 'female', password: 'secret' }));
  assert.deepEqual([taken.result, taken.names], [{ ok: false, why: 'taken' }, ['connected', 'loadUsers']]);
  const unread = await save(typing({ username: 'temka', password: 'secret' }), { users: new Error('not read') });
  assert.deepEqual([unread.result, unread.names], [{ ok: false, why: 'names' }, ['connected', 'loadUsers']]);
  const free = await save(typing({ username: 'temka' }));
  assert.deepEqual([free.result.ok, free.names], [true, ['connected', 'loadUsers', 'write', 'refresh']]);
  assert.deepEqual(free.calls[2][1], { [`users/${ME}/username`]: 'temka', [`users/${ME}/name`]: 'temka' });
  // The member's own record is not held against them: the capitals of their own username are theirs to change.
  const own = await save(typing({ username: 'Temuulen' }));
  assert.deepEqual([own.result.ok, own.names], [true, ['connected', 'loadUsers', 'write', 'refresh']]);
  assert.deepEqual(own.calls[2][1], { [`users/${ME}/username`]: 'Temuulen', [`users/${ME}/name`]: 'Temuulen' });
  // Not V1's, 5: a username the member did not change is held against nobody, whoever has come to share it.
  const shared = await save(typing({ gender: 'female' }), { users: { ...TREE.users, x1: { username: 'temuulen' } } });
  assert.deepEqual([shared.result.ok, shared.names], [true, ['connected', 'write', 'refresh']]);
  assert.equal(v1Taken([{ id: 'x1', username: 'temuulen' }], { id: ME }, 'temuulen'), true, 'V1 holds it against them at every save');
});

test('saveSettings: a new password is set by the server before the record is written', async () => {
  // A password alone: nothing of the record is written, and the member is not read again.
  const alone = await save(typing({ password: 'secret' }));
  assert.deepEqual(alone.result, { ok: true, nothing: false, passwordSet: true, wrote: false, askedGhin: false });
  assert.deepEqual(alone.calls, [['connected'], ['setPassword', 'secret']]);
  // As it was typed, space and all.
  assert.deepEqual((await save(typing({ password: '  pass word ' }))).calls[1], ['setPassword', '  pass word ']);
  // With other changes: the password first, then the one write.
  const both = await save(typing({ password: 'secret', gender: 'female' }));
  assert.deepEqual([both.result, both.names], [{ ok: true, nothing: false, passwordSet: true, wrote: true, askedGhin: false }, ['connected', 'setPassword', 'write', 'refresh']]);
  // Refused: nothing is saved, and the refusal is handed back as the server gave it.
  const refusal = Object.assign(new Error('weak'), { code: 'WEAK_PASSWORD', status: 400 });
  const refused = await save(typing({ password: 'secret', gender: 'female' }), { refusePassword: refusal });
  assert.deepEqual([refused.result.ok, refused.result.why, refused.names], [false, 'password', ['connected', 'setPassword']]);
  assert.equal(refused.result.error, refusal);
});

test('saveSettings: where the record cannot be written, the member is told whether the password did change', async () => {
  const refusal = Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' });
  // Not V1's, 9.
  const after = await save(typing({ password: 'secret', gender: 'female' }), { refuseWrite: refusal });
  assert.deepEqual([after.result, after.names], [{ ok: false, why: 'write', passwordSet: true, error: refusal }, ['connected', 'setPassword', 'write']]);
  const without = await save(typing({ gender: 'female' }), { refuseWrite: refusal });
  assert.deepEqual([without.result, without.names], [{ ok: false, why: 'write', passwordSet: false, error: refusal }, ['connected', 'write']]);
  // A record that cannot be named cannot be written: said before the password is touched, and before anything is asked.
  const s = standIn();
  const nameless = await saveSettings({ io: s.io, id: 'a/b', base: BASE, form: typing({ password: 'secret', gender: 'female' }), stage: 'all' });
  assert.deepEqual([nameless, s.names()], [{ ok: false, why: 'write', passwordSet: false, error: null }, []]);
  // … though a password alone names no record here: the server knows whose it is.
  const s2 = standIn();
  const own = await saveSettings({ io: s2.io, id: 'a/b', base: BASE, form: typing({ password: 'secret' }), stage: 'all' });
  assert.deepEqual([own.ok, own.passwordSet, s2.names()], [true, true, ['connected', 'setPassword']]);
});

test('saveSettings: the server is asked to read GHIN after the save, and nobody waits for it', async () => {
  const form = typing({ ghinNumber: '7654321' });
  for (const ghin of ['ok', 'rejects', 'throws', 'never']) {
    const { result, names } = await save(form, { ghin });
    assert.deepEqual([result, names], [{ ok: true, nothing: false, passwordSet: false, wrote: true, askedGhin: true }, ['connected', 'write', 'refresh', 'askGhin']], ghin);
  }
  // Not where the write failed, nor for a member who is not shown GHIN, nor for a number taken away.
  assert.deepEqual((await save(form, { refuseWrite: new Error('x') })).names, ['connected', 'write']);
  assert.deepEqual((await save(form, {}, { stage: 'admin' })).names, ['connected', 'write', 'refresh']);
  assert.deepEqual((await save(typing({ ghinNumber: '' }))).names, ['connected', 'write', 'refresh']);
  const admin = soundSettings({ ...PUBLIC, role: 'admin' }, PRIVATE, ME);
  const s = standIn();
  const asked = await saveSettings({ io: s.io, id: ME, base: admin, form: { ...settingsForm(admin), ghinNumber: '7654321' } });
  assert.deepEqual([asked.askedGhin, s.names()], [true, ['connected', 'write', 'refresh', 'askGhin']]);
});

test('what the rules are given is not changed', async () => {
  const base = frozen(soundSettings(frozen({ ...PUBLIC }), frozen({ ...PRIVATE }), ME));
  const form = frozen(typing({ username: ' temka ', firstName: 'Ану', password: 'secret', bankAccount: '50 09', ghinNumber: '76-543-21', notifySms: true }));
  const users = frozen(JSON.parse(JSON.stringify(TREE.users)));
  const s = standIn({ users });
  const result = await saveSettings(frozen({ io: s.io, id: ME, base, form, stage: 'all' }));
  assert.deepEqual([result.ok, result.passwordSet, result.wrote, result.askedGhin], [true, true, true, true]);
  assert.deepEqual(s.names(), ['connected', 'loadUsers', 'setPassword', 'write', 'refresh', 'askGhin']);
});
