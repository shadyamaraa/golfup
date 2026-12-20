import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANKS } from '@ubgolf/core/member-list';
import { PRIVATE_PLACES, PUBLIC_PLACES, saveSettings, settingsChanges, settingsWrites } from '@ubgolf/core/member-settings';
import { setLang, t } from '../src/i18n/index.ts';
import {
  FIELD_MOST, TYPED_MOST, checkAnswer, checkRefused, checkStart, fieldText, isChanged, openForm, readSettings, savedSettings, settingsPage, withChange,
  type Check, type Form, type Refused, type Settings, type SettingsPage, type TextPlace,
} from '../src/settings/settings-model.ts';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A member, as the database keeps them in two halves (stand-ins: nobody's real record) ----

const ME = 'u_1767225600000_ab12';
const PUB = {
  id: 'u_someone_else', firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka', name: 'temka', fullName: 'Тэмүүлэн Бат',
  gender: 'male', ghinNumber: '1234567', role: 'admin', status: 'active', createdAt: Date.UTC(2026, 2, 1),
  communities: ['all', 'c_seniors', 'c_friends'], notifyWeb: true, notifySms: false, avatar: '⛳', fcmToken: 'tok',
};
const PRIV = { phone: '99112233', bankName: 'Хаан банк', bankAccount: '5012345678', bankIban: 'MN120005005012345678', mtbogdCode: 'MB-0042' };
const CIRCLES = [{ id: 'all', label: 'Бүгд' }, { id: 'c_seniors', label: 'Ахмадууд' }, { id: 'c_friends', label: 'Найзууд' }, { id: 'c_other', label: 'Бусад' }];

const settingsOf = (pub: Record<string, unknown> = {}, priv: Record<string, unknown> | null = {}): Settings => {
  const read = readSettings({ ...PUB, ...pub }, priv === null ? null : { ...PRIV, ...priv }, ME);
  assert.ok(read);
  return read;
};
const BASE = settingsOf();
const FORM = openForm(BASE);
const IDLE: Check = { state: 'idle' };

const pageOf = (over: {
  base?: Settings; form?: Form; circles?: unknown; check?: Check; refused?: Refused | null; stage?: string; lang?: 'mn' | 'en';
} = {}): SettingsPage => settingsPage({
  base: over.base ?? BASE, form: over.form ?? openForm(over.base ?? BASE), circles: 'circles' in over ? over.circles : CIRCLES, check: over.check ?? IDLE,
  refused: over.refused ?? null, lang: over.lang ?? 'mn', t, stage: over.stage,
});

const refusal = (code: string | null, status: number, more: Record<string, unknown> = {}) => Object.assign(new Error(code ?? String(status)), { code, status, ...more });
/** The server's answer about a number (functions/ghin.js: lookup). */
const answerFor = (number: string, golfer: Record<string, unknown> = {}, env = 'production') => ({
  ok: true, env, golfer: { number, name: 'Temuulen Bat', club: 'UB Golf Club', association: 'MGA', status: 'Active', hi: '14.2', hiValue: 14.2, ...golfer },
});

/** The record once a set of writes is made: each path set, as the database would. */
function written(pub: Record<string, unknown>, priv: Record<string, unknown>, writes: Record<string, unknown> | null) {
  const out = { users: { ...pub } as Record<string, unknown>, userPrivate: { ...priv } as Record<string, unknown> };
  for (const [path, value] of Object.entries(writes ?? {})) {
    const [half, id, place, ...rest] = path.split('/');
    assert.equal(id, ME);
    assert.equal(rest.length, 0);
    assert.ok(half === 'users' || half === 'userPrivate');
    out[half as 'users' | 'userPrivate'][place] = value;
  }
  return out;
}

// ---- The record and the form ----

test('the form opens on the record: every field as it is kept, no new password', () => {
  assert.deepEqual(FORM, {
    username: 'temka', firstName: 'Тэмүүлэн', lastName: 'Бат', gender: 'male', password: '',
    bankName: 'Хаан банк', bankAccount: '5012345678', bankIban: 'MN120005005012345678', mtbogdCode: 'MB-0042', ghinNumber: '1234567',
    notifyWeb: true, notifySms: false, country: '',
  });
  assert.equal(BASE.id, ME, 'the member is who the phone is signed in as, whatever the record says of itself');
  assert.equal(BASE.phone, '99112233');
  assert.equal(isChanged(BASE, FORM), false);
});

test('no record, no form: a public half that is no record reads as nothing to set', () => {
  for (const pub of [null, undefined, 'x', 7, [], true]) assert.equal(readSettings(pub, PRIV, ME), null);
  // The private half may be missing: the bank's fields are empty then.
  const bare = readSettings(PUB, null, ME);
  assert.ok(bare);
  assert.deepEqual([bare.bankName, bare.bankAccount, bare.bankIban, bare.mtbogdCode, bare.phone], ['', '', '', '', '']);
});

// ---- What a field takes ----

test('a field takes figures alone where a number stands, and no more than can be kept', () => {
  assert.equal(fieldText('ghinNumber', '12 34-567'), '1234567');
  assert.equal(fieldText('ghinNumber', '123456789012'), '123456789012', 'figures beyond a number are kept, to be refused in words');
  assert.equal(fieldText('ghinNumber', 'abc'), '');
  assert.equal(fieldText('bankAccount', '5012 345 678'), '5012345678');
  assert.equal(fieldText('bankAccount', '9'.repeat(80)).length, FIELD_MOST.bankAccount);
  assert.equal(fieldText('bankIban', ' mn12 0005 '), ' mn12 0005 ', 'an IBAN is left as it is typed: the space around it goes when it is saved');
  assert.equal(fieldText('bankIban', 'M'.repeat(70)).length, 64);
  assert.equal(fieldText('mtbogdCode', 'c'.repeat(70)).length, 64);
  assert.equal(fieldText('password', 'p'.repeat(200)).length, 200, 'a password longer than the server takes is kept, to be refused in words');
  assert.equal(fieldText('password', 'p'.repeat(300)).length, 256);
  assert.equal(fieldText('password', '  a b  '), '  a b  ', 'a password is what was typed, space and all');
  assert.equal(fieldText('username', 'я'.repeat(61)), 'я'.repeat(60));
  assert.equal(fieldText('firstName', 'Тэмүүлэн'), 'Тэмүүлэн');
  // The most each takes, by its number: a text of that length is kept whole, and one letter more is not taken.
  assert.deepEqual(FIELD_MOST, { username: 60, firstName: 60, lastName: 60, password: 256, bankAccount: 64, bankIban: 64, mtbogdCode: 64, ghinNumber: 16 });
  for (const place of Object.keys(FIELD_MOST) as TextPlace[]) {
    const most = FIELD_MOST[place];
    assert.equal(fieldText(place, '7'.repeat(most)), '7'.repeat(most), place);
    assert.equal(fieldText(place, '7'.repeat(most + 1)), '7'.repeat(most), place);
  }
});

test('a number pasted with spaces or dashes reaches the field whole; figures beyond a number are refused in words, not cut to one that looks right', async () => {
  // What a field lets in, by its number: one kept in its figures alone lets in twice what it keeps, the rest what they keep.
  assert.deepEqual(TYPED_MOST, { username: 60, firstName: 60, lastName: 60, password: 256, bankAccount: 128, bankIban: 64, mtbogdCode: 64, ghinNumber: 32 });
  for (const place of Object.keys(FIELD_MOST) as TextPlace[]) assert.ok(TYPED_MOST[place] >= FIELD_MOST[place], place);
  // The longest number there is, however it is written: the phone's own limit lets it in whole, and its figures are kept.
  const pasted = [' 12345678', '12345678 ', '1234 5678', '1234-5678', '12 34 56 78', ' 1-2-3-4-5-6-7-8 ', 'GHIN 12345678', 'GHIN Number: 1234 5678', '\n12345678\n'];
  for (const typed of pasted) {
    assert.ok(typed.length <= TYPED_MOST.ghinNumber, JSON.stringify(typed));
    assert.equal(fieldText('ghinNumber', typed), '12345678', JSON.stringify(typed));
    assert.deepEqual(checkStart(IDLE, fieldText('ghinNumber', typed)), { ask: '12345678' }, JSON.stringify(typed));
  }
  // (Cut at the eight letters a number has, the first of these is the seven figures of another golfer's number.)
  assert.equal(fieldText('ghinNumber', pasted[0].slice(0, 8)), '1234567');
  // An account number of the most figures there are, a space after each.
  const spaced = Array.from({ length: FIELD_MOST.bankAccount }, (_, i) => `${i % 10}`).join(' ');
  assert.ok(spaced.length <= TYPED_MOST.bankAccount);
  assert.equal(fieldText('bankAccount', spaced), spaced.replace(/ /g, ''));
  // Figures beyond a number — a phone number pasted where the GHIN® number goes, a figure typed twice — stay in sight …
  const calls: string[] = [];
  const io = {
    connected: async () => { calls.push('connected'); return true; },
    loadUsers: async () => { calls.push('users'); return {}; },
    setPassword: async () => { calls.push('password'); },
    write: async () => { calls.push('write'); },
    refresh: async () => { calls.push('refresh'); },
    askGhin: async () => { calls.push('ghin'); },
  };
  for (const [typed, kept] of [['+976 9911 2233', '97699112233'], ['112345678', '112345678'], ['1234 5678 9', '123456789']]) {
    const form = withChange(FORM, { ghinNumber: typed });
    assert.equal(form.ghinNumber, kept, typed);
    // … the button sends nothing and says what a number is, and so does a save.
    const start = checkStart(IDLE, form.ghinNumber);
    assert.ok(start && 'check' in start && start.check.state === 'failed', typed);
    assert.equal(pageOf({ form, check: start.check }).ghin.result?.words, 'GHIN дугаар 7–8 оронтой тоо байна.', typed);
    const out = await saveSettings({ io, id: ME, base: BASE, form });
    assert.deepEqual(out, { ok: false, why: 'problem', problem: 'ghin' }, typed);
    assert.equal(pageOf({ form, refused: out as Refused }).trouble, 'GHIN® дугаар 7–8 оронтой тоо байна.', typed);
  }
  assert.deepEqual(calls, []);
});

test('a password longer than the server takes is refused in words, not cut to one the member does not keep', async () => {
  // The field keeps twice what the server takes and lets all of that in. It shows nothing of what is in it.
  assert.equal(FIELD_MOST.password, 256);
  assert.equal(TYPED_MOST.password, FIELD_MOST.password);
  const calls: string[] = [];
  const sent: string[] = [];
  const io = {
    connected: async () => { calls.push('connected'); return true; },
    loadUsers: async () => { calls.push('users'); return {}; },
    setPassword: async (password: string) => { calls.push('password'); sent.push(password); },
    write: async () => { calls.push('write'); },
    refresh: async () => { calls.push('refresh'); },
    askGhin: async () => { calls.push('ghin'); },
  };
  // One letter more than the server takes, and many more: what was pasted is still in the field …
  for (const length of [129, 130, 200, 256, 300, 1000]) {
    const form = withChange(FORM, { password: 'p'.repeat(length) });
    assert.equal(form.password.length, Math.min(length, 256), `${length}`);
    // … nothing is sent, and the page says how long a password is.
    const out = await saveSettings({ io, id: ME, base: BASE, form });
    assert.deepEqual(out, { ok: false, why: 'problem', problem: 'password' }, `${length}`);
    assert.equal(pageOf({ form, refused: out as Refused }).trouble, 'Нууц үг 4-өөс 128 тэмдэгт байна.', `${length}`);
  }
  assert.deepEqual(calls, []);
  // (Cut at what the server takes, the first of these would have been set: a password of 128 letters, not the member's.)
  assert.equal('p'.repeat(129).slice(0, 128).length, 128);
  // The longest the server takes goes to it as it was typed, space and all.
  const longest = `${'p'.repeat(125)} q `;
  assert.equal(longest.length, 128);
  const out = await saveSettings({ io, id: ME, base: BASE, form: withChange(FORM, { password: longest }) });
  assert.deepEqual(out, { ok: true, nothing: false, passwordSet: true, wrote: false, askedGhin: false });
  assert.deepEqual(sent, [longest]);
  assert.deepEqual(calls, ['connected', 'password']);
});

test('a letter written in two halves is never left as one half where a field ends', () => {
  const two = String.fromCodePoint(0x1f3cc);   // a golfer, written in two halves
  assert.equal(two.length, 2);
  // A name is counted in letters, as it is kept: sixty of them, each whole.
  for (const place of ['username', 'firstName', 'lastName'] as TextPlace[]) {
    const name = fieldText(place, two.repeat(70));
    assert.equal(Array.from(name).length, 60, place);
    assert.equal(name, two.repeat(60), place);
  }
  // The rest are counted as the record and the server count them: the last letter is left out whole.
  for (const place of ['password', 'bankIban', 'mtbogdCode'] as TextPlace[]) {
    const most = FIELD_MOST[place];
    const kept = fieldText(place, `${'a'.repeat(most - 1)}${two}`);
    assert.equal(kept, 'a'.repeat(most - 1), place);
    assert.equal(fieldText(place, `${'a'.repeat(most - 2)}${two}`), `${'a'.repeat(most - 2)}${two}`, place);
    // Only where the field ends: a text that fits is left as it was typed, half a letter at its end and all.
    const half = two.slice(0, 1);
    assert.equal(fieldText(place, `${'a'.repeat(most - 1)}${half}`), `${'a'.repeat(most - 1)}${half}`, place);
  }
});

test('a change goes through the field it is typed in, and touches nothing else', () => {
  const next = withChange(FORM, { ghinNumber: '76 54 321x', bankAccount: 'a1b2', firstName: 'Тэмка' });
  assert.deepEqual(next, { ...FORM, ghinNumber: '7654321', bankAccount: '12', firstName: 'Тэмка' });
  assert.notEqual(next, FORM);
  assert.deepEqual(withChange(FORM, {}), FORM);
  assert.deepEqual(withChange(FORM, { gender: 'female', notifyWeb: false, notifySms: true, bankName: 'Голомт банк' }),
    { ...FORM, gender: 'female', notifyWeb: false, notifySms: true, bankName: 'Голомт банк' });
  assert.deepEqual(withChange(FORM, { gender: '' }), { ...FORM, gender: '' });
  // … and back again, each of them.
  const other: Form = { ...FORM, gender: 'female', notifyWeb: false, notifySms: true, bankName: '' };
  assert.deepEqual(withChange(other, { gender: 'male', notifyWeb: true, notifySms: false, bankName: 'Хаан банк' }), FORM);
  // What is no value of its field is not taken.
  const odd = { gender: 'other', notifyWeb: 'yes', notifySms: 1, username: 7, bankName: null, role: 'admin', id: 'u_other' } as unknown as Partial<Form>;
  assert.deepEqual(withChange(FORM, odd), FORM);
  assert.equal(Object.isFrozen(Object.freeze({ ...FORM })) && withChange(Object.freeze({ ...FORM }), { firstName: 'А' }).firstName, 'А');
});

// ---- After a save ----

const FORMS: [string, Partial<Form>][] = [
  ['nothing', {}],
  ['a first name', { firstName: '  Тэмка ' }],
  ['a last name of several words', { lastName: 'Бат   Эрдэнэ' }],
  ['a username', { username: ' Temka  B ' }],
  ['a gender', { gender: 'female' }],
  ['no gender', { gender: '' }],
  ['a password alone', { password: 'four' }],
  ['another bank', { bankName: 'Голомт банк' }],
  ['no bank', { bankName: '' }],
  ['an account', { bankAccount: '4400112233' }],
  ['no account', { bankAccount: '' }],
  ['an IBAN with space around it', { bankIban: '  MN550004000440011223  ' }],
  ['a code', { mtbogdCode: ' MB-7 ' }],
  ['no code', { mtbogdCode: '' }],
  ['another GHIN number', { ghinNumber: '7654321' }],
  ['no GHIN number', { ghinNumber: '' }],
  ['the switches', { notifyWeb: false, notifySms: true }],
  // The whole name these two make is longer than a name is read: it is kept whole, as V1 keeps it, and read to its sixtieth letter.
  ['two names of sixty letters each', { firstName: 'А'.repeat(60), lastName: 'Б'.repeat(60) }],
  ['a name that ends in half a letter', { firstName: `Тэмка${String.fromCharCode(0xd83d)} `, username: `temka${String.fromCharCode(0xd83d)}` }],
  ['everything', { username: 'batka', firstName: 'Бат', lastName: 'Дорж', gender: 'female', password: 'secret', bankName: '', bankAccount: '1', bankIban: 'MN1', mtbogdCode: 'X', ghinNumber: '12345678', notifyWeb: false, notifySms: true }],
];

test('once saved, the page goes on from the record as a new reading would give it', () => {
  for (const [name, part] of FORMS) {
    const form = withChange(FORM, part);
    const saved = savedSettings(BASE, form);
    const after = written(PUB, PRIV, settingsWrites(ME, settingsChanges(BASE, form)) as Record<string, unknown> | null);
    assert.deepEqual(saved, readSettings(after.users, after.userPrivate, ME), name);
    // The form opens on it with nothing changed, and no password in it.
    const again = openForm(saved);
    assert.equal(again.password, '', name);
    assert.equal(isChanged(saved, again), false, name);
    // What the form does not set is as it was.
    for (const place of ['id', 'role', 'status', 'phone', 'createdAt', 'communities'] as const) assert.deepEqual(saved[place], BASE[place], `${name}: ${place}`);
  }
  assert.equal(savedSettings(BASE, FORM) === BASE, false);
  assert.deepEqual(savedSettings(BASE, FORM), BASE);
});

test('the save itself, as the page hands it over: the changed places and no others', async () => {
  const calls: string[] = [];
  let sent: Record<string, unknown> | null = null;
  const io = {
    connected: async () => true,
    loadUsers: async () => { calls.push('users'); return { [ME]: PUB, u_2: { username: 'other' } }; },
    setPassword: async () => { calls.push('password'); },
    write: async (writes: Record<string, unknown>) => { calls.push('write'); sent = writes; },
    refresh: async () => { calls.push('refresh'); },
    askGhin: async () => { calls.push('ghin'); },
  };
  const form = withChange(FORM, { firstName: 'Тэмка', bankAccount: '44 00', password: 'four' });
  const out = await saveSettings({ io, id: ME, base: BASE, form });
  assert.deepEqual(out, { ok: true, nothing: false, passwordSet: true, wrote: true, askedGhin: false });
  assert.deepEqual(sent, { [`users/${ME}/firstName`]: 'Тэмка', [`users/${ME}/fullName`]: 'Тэмка Бат', [`userPrivate/${ME}/bankAccount`]: '4400' });
  assert.deepEqual(calls, ['password', 'write', 'refresh']);
  for (const path of Object.keys(sent ?? {})) {
    const [half, , place] = path.split('/');
    assert.ok((half === 'users' ? PUBLIC_PLACES : PRIVATE_PLACES).includes(place), path);
  }
});

// ---- The page ----

test('the circles are named as the member\'s list names them; with none, the page says so', () => {
  assert.equal(pageOf().circles, 'Ахмадууд, Найзууд');
  assert.equal(pageOf({ base: settingsOf({ communities: ['all'] }) }).circles, 'Одоогоор тойрог оноогоогүй байна');
  assert.equal(pageOf({ base: settingsOf({ communities: null }) }).circles, 'Одоогоор тойрог оноогоогүй байна');
  // A circle nobody knows is named by its id; circles that could not be read name none of them.
  assert.equal(pageOf({ base: settingsOf({ communities: ['c_gone', 'c_seniors'] }) }).circles, 'c_gone, Ахмадууд');
  assert.equal(pageOf({ circles: null }).circles, 'c_seniors, c_friends');
  inEnglish(() => assert.equal(pageOf({ base: settingsOf({ communities: [] }), lang: 'en' }).circles, 'No circle assigned yet'));
});

test('the bank is one of the list, shown in the viewer\'s language and kept in Mongolian', () => {
  const page = pageOf();
  assert.equal(page.bank.value, 'Хаан банк');
  assert.equal(page.bank.rows.length, BANKS.length + 1);
  assert.deepEqual(page.bank.rows[0], { name: '', label: '— Банк сонгох —', on: false });
  assert.deepEqual(page.bank.rows.slice(1).map(row => row.name), (BANKS as { mn: string }[]).map(bank => bank.mn));
  assert.deepEqual(page.bank.rows.slice(1).map(row => row.label), (BANKS as { mn: string }[]).map(bank => bank.mn));
  assert.deepEqual(page.bank.rows.filter(row => row.on).map(row => row.name), ['Хаан банк']);
  inEnglish(() => {
    const english = pageOf({ lang: 'en' });
    assert.equal(english.bank.value, 'Khan Bank');
    assert.deepEqual(english.bank.rows[0], { name: '', label: '— Select bank —', on: false });
    assert.deepEqual(english.bank.rows.find(row => row.on), { name: 'Хаан банк', label: 'Khan Bank', on: true });
    assert.deepEqual(english.bank.rows.slice(1).map(row => row.label), (BANKS as { en: string }[]).map(bank => bank.en));
  });
  // With no bank, the field says to choose one, and the first row is the one ticked.
  const none = pageOf({ form: withChange(FORM, { bankName: '' }) });
  assert.equal(none.bank.value, '— Банк сонгох —');
  assert.deepEqual(none.bank.rows.filter(row => row.on).map(row => row.name), ['']);
});

test('a bank the list does not have stays the member\'s until they choose another, and can be chosen back', () => {
  const base = settingsOf({}, { bankName: 'Миний банк' });
  const page = pageOf({ base });
  assert.equal(page.bank.value, 'Миний банк');
  assert.equal(page.bank.rows.length, BANKS.length + 2);
  assert.deepEqual(page.bank.rows[1], { name: 'Миний банк', label: 'Миний банк', on: true });
  assert.equal(isChanged(base, openForm(base)), false, 'left alone, it is not written');
  // Another is chosen: the old one is still offered, until the save.
  const other = pageOf({ base, form: withChange(openForm(base), { bankName: 'Голомт банк' }) });
  assert.deepEqual(other.bank.rows[1], { name: 'Миний банк', label: 'Миний банк', on: false });
  assert.equal(other.bank.value, 'Голомт банк');
  assert.equal(other.changed, true);
  // Once saved with another, it is offered no more.
  const saved = savedSettings(base, withChange(openForm(base), { bankName: 'Голомт банк' }));
  assert.equal(pageOf({ base: saved }).bank.rows.length, BANKS.length + 1);
});

test('«Хадгалах» has something to save only where the form parts from the record', () => {
  assert.equal(pageOf().changed, false);
  for (const [name, part] of FORMS.slice(1)) assert.equal(pageOf({ form: withChange(FORM, part) }).changed, true, name);
  // Typed and taken back, space and capitals as they were: nothing to save.
  assert.equal(pageOf({ form: withChange(withChange(FORM, { firstName: 'Х' }), { firstName: 'Тэмүүлэн' }) }).changed, false);
  assert.equal(pageOf({ form: withChange(FORM, { firstName: ' Тэмүүлэн  ' }) }).changed, false, 'the space around a name is not a change');
  assert.equal(pageOf({ form: withChange(FORM, { username: 'Temka' }) }).changed, true, 'a capital is');
});

// ---- GHIN® ----

test('a member who is shown GHIN® has the button and is told what the number is read for; anyone else is told what a number looks like', () => {
  const page = pageOf();
  assert.deepEqual(page.ghin, {
    label: 'GHIN® дугаар',
    check: { label: 'GHIN дугаар шалгах', busy: false, off: false },
    result: null,
    hint: 'Handicap Index® болон онооны бүртгэлийг энэ дугаараар уншина.',
  });
  const plain = pageOf({ base: settingsOf({ role: 'member' }) });
  assert.deepEqual(plain.ghin, { label: 'GHIN® дугаар', check: null, result: null, hint: '7–8 оронтой тоо.' });
  // The switch decides, and nothing else: on for everyone, off for everyone.
  assert.ok(pageOf({ base: settingsOf({ role: 'member' }), stage: 'all' }).ghin.check);
  assert.equal(pageOf({ stage: 'off' }).ghin.check, null);
  // Whatever was looked up, a member who is not shown GHIN® is shown none of it.
  const found = checkAnswer('1234567', answerFor('1234567'));
  assert.equal(pageOf({ base: settingsOf({ role: 'member' }), check: found }).ghin.result, null);
  inEnglish(() => {
    assert.deepEqual(pageOf({ lang: 'en' }).ghin, {
      label: 'GHIN® number', check: { label: 'Check GHIN number', busy: false, off: false }, result: null,
      hint: 'Your Handicap Index® and scoring record are read by this number.',
    });
    assert.equal(pageOf({ base: settingsOf({ role: 'member' }), lang: 'en' }).ghin.hint, '7 or 8 digits.');
  });
});

test('a press looks the number up once: not while one is being looked up, not again while its answer stands, never a number that is none', () => {
  assert.deepEqual(checkStart(IDLE, '1234567'), { ask: '1234567' });
  assert.deepEqual(checkStart(IDLE, '12345678'), { ask: '12345678' });
  // The number in its figures, however it is written.
  assert.deepEqual(checkStart(IDLE, ' 12-345-67 '), { ask: '1234567' });
  assert.equal(checkStart(checkAnswer('1234567', answerFor('1234567')), '123 4567'), null, 'the same number, written apart');
  // Not seven or eight figures: nothing is sent, and the page says what a number is.
  for (const typed of ['', '123', '123456']) {
    const start = checkStart(IDLE, typed);
    assert.ok(start && 'check' in start, typed);
    assert.equal(start.check.state, 'failed');
    assert.equal(pageOf({ form: withChange(FORM, { ghinNumber: typed }), check: start.check }).ghin.result?.words, 'GHIN дугаар 7–8 оронтой тоо байна.', typed);
  }
  // (More figures than a number has are no number either.)
  assert.deepEqual(checkStart(IDLE, '123456789'), { check: { state: 'failed', of: '123456789', why: { status: 400, code: 'BAD_GHIN' } } });
  assert.equal(checkStart({ state: 'asking', of: '1234567' }, '1234567'), null);
  assert.equal(checkStart({ state: 'asking', of: '1234567' }, '7654321'), null, 'one at a time');
  const found = checkAnswer('1234567', answerFor('1234567'));
  assert.equal(found.state, 'found');
  assert.equal(checkStart(found, '1234567'), null, 'its answer stands on the page');
  assert.deepEqual(checkStart(found, '7654321'), { ask: '7654321' });
  // A number that could not be looked up can be asked about again.
  assert.deepEqual(checkStart(checkRefused('1234567', refusal('GHIN_UNREACHABLE', 502)), '1234567'), { ask: '1234567' });
});

test('what GHIN® has under the number: who, where, their Handicap Index®, and whether it is trial data', () => {
  const found = checkAnswer('1234567', answerFor('1234567'));
  const page = pageOf({ check: found });
  assert.deepEqual(page.ghin.result, { found: true, words: 'Temuulen Bat · UB Golf Club · Handicap Index® 14.2' });
  assert.deepEqual(page.ghin.check, { label: 'GHIN дугаар шалгах', busy: false, off: true });
  // The index is named above the line under the field now: there it is bare.
  assert.equal(page.ghin.hint, 'Handicap Index болон онооны бүртгэлийг энэ дугаараар уншина.');

  const words = (golfer: Record<string, unknown>, env?: string) => pageOf({ check: checkAnswer('1234567', answerFor('1234567', golfer, env)) }).ghin.result?.words;
  assert.equal(words({}, 'staging'), 'Temuulen Bat · UB Golf Club · Handicap Index® 14.2 · Туршилт');
  assert.equal(words({ hi: '+1.2', hiValue: -1.2 }), 'Temuulen Bat · UB Golf Club · Handicap Index® +1.2');
  assert.equal(words({ hi: '12.3M', hiValue: 12.3 }), 'Temuulen Bat · UB Golf Club · Handicap Index® 12.3M', 'the index as GHIN® writes it, its letter and all');
  assert.equal(words({ hi: 'NH', hiValue: undefined }), 'Temuulen Bat · UB Golf Club · Handicap Index® NH');
  assert.equal(words({ hi: undefined, hiValue: 9 }), 'Temuulen Bat · UB Golf Club · Handicap Index® 9.0');
  assert.equal(words({ hi: undefined, hiValue: undefined }), 'Temuulen Bat · UB Golf Club · Handicap Index® —');
  assert.equal(words({ name: '', club: '' }), '1234567 · Handicap Index® 14.2', 'a golfer with no name is known by the number');
  assert.equal(words({ name: 'A\nB   C', club: { no: 'word' } }), 'A B C · Handicap Index® 14.2');
  inEnglish(() => assert.equal(pageOf({ lang: 'en', check: checkAnswer('1234567', answerFor('1234567', {}, 'staging')) }).ghin.result?.words,
    'Temuulen Bat · UB Golf Club · Handicap Index® 14.2 · Trial'));
});

test('an answer is shown only while the field holds the number it is about', () => {
  const found = checkAnswer('1234567', answerFor('1234567'));
  const other = pageOf({ form: withChange(FORM, { ghinNumber: '12345678' }), check: found });
  assert.equal(other.ghin.result, null);
  assert.equal(other.ghin.check?.off, false);
  assert.equal(other.ghin.hint, 'Handicap Index® болон онооны бүртгэлийг энэ дугаараар уншина.', 'with no answer above it, the line names the index first');
  // (The number, however the field came to hold it written.)
  assert.ok(pageOf({ form: { ...FORM, ghinNumber: '123 4567' }, check: found }).ghin.result);
  // Typed back, it is there again: nothing is asked twice.
  assert.ok(pageOf({ form: withChange(withChange(FORM, { ghinNumber: '1' }), { ghinNumber: '1234567' }), check: found }).ghin.result);
  // While a number is looked up the button says so and cannot be pressed, whatever the field holds.
  for (const typed of ['1234567', '7654321']) {
    const asking = pageOf({ form: withChange(FORM, { ghinNumber: typed }), check: { state: 'asking', of: '1234567' } });
    assert.deepEqual(asking.ghin.check, { label: 'Шалгаж байна…', busy: true, off: true });
    assert.equal(asking.ghin.result, null);
  }
});

test('an answer that is not about the number asked is no answer', () => {
  for (const answer of [null, undefined, 'x', {}, { ok: true }, { ok: true, golfer: null }, answerFor('7654321'), { golfer: { name: 'No number' } }, { golfer: [] }]) {
    const check = checkAnswer('1234567', answer);
    assert.equal(check.state, 'failed');
    assert.deepEqual(pageOf({ check }).ghin.result, { found: false, words: 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.' });
  }
  // A number kept with a nought before it is the same number.
  assert.equal(checkAnswer('01234567', answerFor('1234567')).state, 'found');
});

test('why a number could not be looked up, in the page\'s words', () => {
  const said = (why: unknown, lang: 'mn' | 'en' = 'mn') => pageOf({ check: checkRefused('1234567', why), lang }).ghin.result;
  const cases: [unknown, string, string][] = [
    [refusal('NOT_FOUND', 404), 'Энэ GHIN дугаартай тоглогч олдсонгүй.', 'No golfer was found under this GHIN number.'],
    [refusal('BAD_GHIN', 400), 'GHIN дугаар 7–8 оронтой тоо байна.', 'A GHIN number is 7 or 8 digits.'],
    [refusal('TOO_MANY', 429, { retryAfter: 1800 }), 'GHIN дугаарыг хэт олон удаа шалгалаа. Нэг цагийн дараа дахин оролдоно уу.', 'Too many GHIN number checks. Try again in an hour.'],
    [refusal('UNAUTHENTICATED', 401), 'Үүнийг уншихын тулд аппаас гараад дахин нэвтэрнэ үү.', 'To read this, sign out of the app and sign in again.'],
    [refusal('NOT_CONFIGURED', 500), 'GHIN холболт хараахан идэвхжээгүй байна.', 'The GHIN connection is not switched on yet.'],
    [refusal('LOGIN_REFUSED', 502), 'GHIN холболт хараахан идэвхжээгүй байна.', 'The GHIN connection is not switched on yet.'],
    [refusal(null, 404), 'GHIN холболт хараахан идэвхжээгүй байна.', 'The GHIN connection is not switched on yet.'],
    [refusal('GHIN_UNREACHABLE', 502), 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 'The GHIN connection failed. Try again later.'],
    [refusal('GHIN_ERROR', 502), 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 'The GHIN connection failed. Try again later.'],
    [new TypeError('Network request failed'), 'Сүлжээний алдаа. Холболтоо шалгаад дахин оролдоно уу.', 'Network error. Check your connection and try again.'],
    [new Error('timeout'), 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 'The GHIN connection failed. Try again later.'],
    [null, 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 'The GHIN connection failed. Try again later.'],
    // A refusal that holds anything but a word where its name should stand has no name.
    [{ code: { toString() { throw new Error('no'); } }, status: 502 }, 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 'The GHIN connection failed. Try again later.'],
    [{ code: ['NOT_FOUND'], status: 404 }, 'GHIN холболт хараахан идэвхжээгүй байна.', 'The GHIN connection is not switched on yet.'],
  ];
  for (const [why, mn] of cases) assert.deepEqual(said(why), { found: false, words: mn });
  inEnglish(() => { for (const [why, , en] of cases) assert.deepEqual(said(why, 'en'), { found: false, words: en }); });
  // After a refusal the button can be pressed again.
  assert.equal(pageOf({ check: checkRefused('1234567', refusal('NOT_FOUND', 404)) }).ghin.check?.off, false);
});

// ---- A save that did not go ahead ----

test('what stands in the way of a save, in the page\'s words', () => {
  const said = (refused: Refused, lang: 'mn' | 'en' = 'mn') => pageOf({ refused, lang }).trouble;
  const cases: [Refused, string, string][] = [
    [{ ok: false, why: 'problem', problem: 'names' }, 'Хэрэглэгчийн нэр (2-оос доошгүй тэмдэгт), нэр, овгоо бүрэн оруулна уу.', 'Enter a username of at least 2 characters, a first name and a last name.'],
    [{ ok: false, why: 'problem', problem: 'password' }, 'Нууц үг 4-өөс 128 тэмдэгт байна.', 'A password has 4 to 128 characters.'],
    [{ ok: false, why: 'problem', problem: 'account' }, 'Дансны дугаар хэт урт байна.', 'The account number is too long.'],
    [{ ok: false, why: 'problem', problem: 'iban' }, 'IBAN-д хадгалах боломжгүй тэмдэгт орсон байна. Арилгаад дахин бичнэ үү.', 'The IBAN holds a character that cannot be kept. Clear it and type it again.'],
    [{ ok: false, why: 'problem', problem: 'code' }, 'Клубын кодод хадгалах боломжгүй тэмдэгт орсон байна. Арилгаад дахин бичнэ үү.', 'The club code holds a character that cannot be kept. Clear it and type it again.'],
    [{ ok: false, why: 'problem', problem: 'ghin' }, 'GHIN® дугаар 7–8 оронтой тоо байна.', 'A GHIN® number is 7 or 8 digits.'],
    [{ ok: false, why: 'offline' }, 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.', 'No internet connection. Check it and try again.'],
    [{ ok: false, why: 'names' }, 'Хэрэглэгчийн нэр давхцаж буй эсэхийг шалгаж чадсангүй. Дахин оролдоно уу.', 'Could not check whether the username is free. Try again.'],
    [{ ok: false, why: 'taken' }, 'Энэ хэрэглэгчийн нэрийг өөр гишүүн ашиглаж байна. Өөр нэр сонгоно уу.', 'Another member has this username. Choose another.'],
    [{ ok: false, why: 'write', passwordSet: false, error: refusal('PERMISSION_DENIED', 0) }, 'Хадгалж чадсангүй. Аппаас гараад SMS-ээр дахин нэвтрээд үзнэ үү.', 'Could not save. Sign out, sign in again by SMS and try once more.'],
    [{ ok: false, why: 'write', passwordSet: false, error: null }, 'Хадгалж чадсангүй. Аппаас гараад SMS-ээр дахин нэвтрээд үзнэ үү.', 'Could not save. Sign out, sign in again by SMS and try once more.'],
    [{ ok: false, why: 'write', passwordSet: true, error: new Error('refused') },
      'Нууц үг солигдсон. Бусад өөрчлөлтийг хадгалж чадсангүй: аппаас гараад SMS-ээр дахин нэвтрээд үзнэ үү.',
      'The password was changed. The other changes could not be saved: sign out, sign in again by SMS and try once more.'],
  ];
  for (const [refused, mn] of cases) assert.equal(said(refused), mn);
  inEnglish(() => { for (const [refused, , en] of cases) assert.equal(said(refused, 'en'), en); });
  assert.equal(pageOf().trouble, null);
  // A problem the rules come to name later is still a save that did not go ahead.
  assert.equal(said({ ok: false, why: 'problem', problem: 'later' as never }), 'Хадгалж чадсангүй. Аппаас гараад SMS-ээр дахин нэвтрээд үзнэ үү.');
});

test('a new password that was not set: nothing was saved where the server said no, and it is not known where it said nothing', () => {
  const said = (error: unknown, lang: 'mn' | 'en' = 'mn') => pageOf({ refused: { ok: false, why: 'password', error }, lang }).trouble;
  const NOTHING = 'Юу ч хадгалагдаагүй.';
  const UNSURE = 'Сервер хариу өгсөнгүй: нууц үг солигдсон эсэх тодорхойгүй, бусад зүйл хадгалагдаагүй. Дахин оролдоно уу.';
  assert.equal(said(refusal('UNAUTHENTICATED', 401)), `Нууц үг солихын тулд аппаас гараад дахин нэвтэрнэ үү. ${NOTHING}`);
  assert.equal(said(refusal('FORBIDDEN', 403)), `Өөр гишүүний нууц үгийг зөвхөн админ солино. ${NOTHING}`);
  assert.equal(said(refusal('WEAK_PASSWORD', 400)), `Нууц үг 4-өөс 128 тэмдэгт байна. ${NOTHING}`);
  assert.equal(said(refusal('USER_NOT_FOUND', 404)), `Хэрэглэгч олдсонгүй. Админаар бүртгүүлнэ үү. ${NOTHING}`);
  // The server answered, and not in any word the page knows: the password was not set.
  for (const error of [refusal(null, 404), refusal(null, 500), refusal('SOMETHING_NEW', 418), refusal('LOCKED', 429), { status: 503 },
    // … among them the words that belong to signing in, and a failure of the network that came with an answer's number.
    refusal('WRONG_PASSWORD', 401), refusal('NO_PASSWORD', 400), refusal('USER_HELD', 403), { status: 500, name: 'TypeError' }, Object.assign(new TypeError('Network request failed'), { status: 502 })]) {
    assert.equal(said(error), `Нууц үгийг сольж чадсангүй. ${NOTHING}`);
  }
  // No answer at all: the wait ran out, the connection broke, or something nobody foresaw.
  for (const error of [new Error('timeout'), new TypeError('Network request failed'), null, undefined, 'x', {}, { code: 'WEAK_PASSWORD' }, { status: '400', code: 'WEAK_PASSWORD' }]) {
    assert.equal(said(error), UNSURE);
  }
  // A refusal that holds anything but a word where its name should stand is told by its status alone.
  assert.equal(said({ code: { toString() { throw new Error('no'); } }, status: 400 }), `Нууц үгийг сольж чадсангүй. ${NOTHING}`);
  inEnglish(() => {
    assert.equal(said(refusal('UNAUTHENTICATED', 401), 'en'), 'To change a password, sign out and sign in again. Nothing was saved.');
    assert.equal(said(refusal(null, 500), 'en'), 'The password could not be changed. Nothing was saved.');
    assert.equal(said(new Error('timeout'), 'en'), 'The server did not answer: it is not known whether the password was changed, and nothing else was saved. Try again.');
  });
});

// ---- The marks ----

test('each mark has its symbol where the page first names it, and is bare after that', () => {
  // The field's name is the first to name GHIN®; the button under it is the second.
  const page = pageOf();
  assert.equal(page.ghin.label, 'GHIN® дугаар');
  assert.equal(page.ghin.check?.label, 'GHIN дугаар шалгах');
  // Said over the form, a refusal that names GHIN® is the first: the field's name is bare then.
  const refused = pageOf({ refused: { ok: false, why: 'problem', problem: 'ghin' } });
  assert.equal(refused.trouble, 'GHIN® дугаар 7–8 оронтой тоо байна.');
  assert.equal(refused.ghin.label, 'GHIN дугаар');
  assert.equal(refused.ghin.check?.label, 'GHIN дугаар шалгах');
  // A refusal that does not name it leaves the symbol where it was.
  assert.equal(pageOf({ refused: { ok: false, why: 'offline' } }).ghin.label, 'GHIN® дугаар');
  // The button that is busy names nothing, and what came of the check is said under the field's name: bare.
  assert.equal(pageOf({ check: checkRefused('1234567', refusal('NOT_FOUND', 404)) }).ghin.result?.words, 'Энэ GHIN дугаартай тоглогч олдсонгүй.');
  // On every page: one «GHIN®» and no more, one «Handicap Index®» at the most.
  const checks: Check[] = [IDLE, { state: 'asking', of: '1234567' }, checkAnswer('1234567', answerFor('1234567')), checkRefused('1234567', refusal('TOO_MANY', 429)), checkRefused('1234567', new Error('timeout'))];
  const all: (Refused | null)[] = [null, { ok: false, why: 'problem', problem: 'ghin' }, { ok: false, why: 'taken' }, { ok: false, why: 'password', error: null }];
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    try {
      for (const role of ['admin', 'member']) for (const check of checks) for (const refusedCase of all) {
        const p = pageOf({ base: settingsOf({ role }), check, refused: refusedCase, lang });
        const text = [p.trouble, p.ghin.label, p.ghin.check?.label, p.ghin.result?.words, p.ghin.hint].filter(Boolean).join('\n');
        assert.equal(text.split('GHIN®').length - 1, 1, text);
        assert.ok(text.split('Handicap Index®').length - 1 <= 1, text);
        assert.equal(text.indexOf('GHIN'), text.indexOf('GHIN®'), `the first naming has the symbol:\n${text}`);
        if (text.includes('Handicap Index')) assert.equal(text.indexOf('Handicap Index'), text.indexOf('Handicap Index®'), text);
        // A mark takes no ending, and is never made a possessive.
        assert.doesNotMatch(text, /(?:GHIN|Handicap Index)[®™]?(?:-|'s|’s)/, text);
      }
    } finally { setLang('mn'); }
  }
});

// ---- The words ----

const OWN_KEYS = [
  'usernameLabel', 'firstName', 'lastName', 'gender', 'noCommunitiesAssigned', 'newPass', 'bankName', 'selectBank', 'bankAccount', 'clubCodes',
  'clubCodeMtbogd', 'notificationSettings', 'notifySms', 'memberSaveRefused', 'saved', 'stProfile', 'stSignIn', 'stBank', 'stMust', 'stPasswordHint',
  'stGhinNumber', 'stGhinCheck', 'stGhinChecking', 'stGhinHintStage', 'stGhinHintPlain', 'stGhinFigures', 'stGhinTooMany', 'stPush', 'stPushSub',
  'stSmsSub', 'stSaving', 'stNeedNames', 'stUsernameTaken', 'stNamesUnread', 'stAccountBad', 'stIbanBad', 'stCodeBad', 'stReadFailed',
  'stPasswordFailed', 'stNothingSaved', 'stPasswordUnsure', 'stPasswordSetRestNot', 'stLeaveTitle', 'stLeaveText', 'stLeaveDiscard', 'stLeaveStay',
  'stSlowLeave',
] as const;

test('the form\'s words are there in both languages, with the same places to fill', () => {
  const places = (words: string) => [...words.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const key of OWN_KEYS) {
    const mn = t(key);
    let en = '';
    inEnglish(() => { en = t(key); });
    assert.notEqual(mn, key, key);
    assert.notEqual(en, key, key);
    assert.deepEqual(places(en), places(mn), key);
    // English is written in Latin letters; Mongolian in Cyrillic, but for what has no Mongolian name.
    assert.doesNotMatch(en, /[Ѐ-ӿ]/, key);
    if (!['stPush'].includes(key)) assert.match(mn, /[Ѐ-ӿ]/, key);
    // No mark is given an ending in either.
    for (const words of [mn, en]) assert.doesNotMatch(words, /\{(?:ghin|handicapIndex)\}(?:-|'s|’s)/, key);
  }
  // The field's names are V1's own in Mongolian (src/i18n.js), word for word.
  assert.deepEqual(['usernameLabel', 'firstName', 'lastName', 'gender', 'newPass', 'bankName', 'bankAccount', 'clubCodes', 'clubCodeMtbogd', 'notificationSettings', 'notifySms'].map(key => t(key as typeof OWN_KEYS[number])),
    ['Хэрэглэгчийн нэр', 'Нэр', 'Овог', 'Хүйс', 'Шинэ нууц үг', 'Банкны нэр', 'Дансны дугаар', 'Клубын гишүүнчлэл', 'MTBogd клубын код', 'Мэдэгдэл тохиргоо', 'SMS мэдэгдэл']);
});

test('an English page says nothing in Mongolian but what the member wrote', () => {
  inEnglish(() => {
    const base = settingsOf({ firstName: 'Temuulen', lastName: 'Bat', communities: ['c_x'] }, { bankName: 'Хаан банк' });
    const pages = [
      pageOf({ base, circles: [{ id: 'c_x', label: 'Seniors' }], lang: 'en' }),
      pageOf({ base, circles: [], lang: 'en', check: checkAnswer('1234567', answerFor('1234567', {}, 'staging')), refused: { ok: false, why: 'taken' } }),
      pageOf({ base, circles: [], lang: 'en', check: checkRefused('1234567', refusal('TOO_MANY', 429)), refused: { ok: false, why: 'password', error: null } }),
    ];
    for (const page of pages) {
      const text = JSON.stringify({ ...page, bank: { value: page.bank.value, rows: page.bank.rows.map(row => row.label) } });
      assert.doesNotMatch(text, /[Ѐ-ӿ]/, text);
    }
  });
});

test('what the page is given is not changed', () => {
  const base = Object.freeze({ ...BASE, communities: Object.freeze([...BASE.communities]) as unknown as string[] });
  const form = Object.freeze({ ...FORM });
  const circles = Object.freeze(CIRCLES.map(circle => Object.freeze({ ...circle })));
  const check = Object.freeze(checkAnswer('1234567', answerFor('1234567')));
  const refused = Object.freeze({ ok: false, why: 'taken' } as const);
  assert.doesNotThrow(() => settingsPage({ base, form, circles, check, refused, lang: 'mn', t }));
  assert.doesNotThrow(() => savedSettings(base, withChange(form, { firstName: 'А' })));
  assert.doesNotThrow(() => openForm(base));
});

test('the country (step 68): one of the list by its code, or none; the change writes users/{id}/country alone', () => {
  assert.equal(withChange(FORM, { country: 'KR' }).country, 'KR');
  assert.equal(withChange(withChange(FORM, { country: 'KR' }), { country: '' }).country, '');
  // A value that is no country's changes nothing.
  for (const v of ['kr', 'XX', 'Korea', 7 as unknown as string]) assert.equal(withChange(withChange(FORM, { country: 'KR' }), { country: v }).country, 'KR', String(v));
  assert.equal(isChanged(BASE, withChange(FORM, { country: 'JP' })), true);
  assert.equal(readSettings({ ...PUB, country: 'JP' }, PRIV, ME)?.country, 'JP');
  assert.equal(readSettings({ ...PUB, country: 'jp' }, PRIV, ME)?.country, '');
});
