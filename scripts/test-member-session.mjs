// packages/core/src/member-session.js — the member a phone is signed in as,
// as far as the app reads them. V1 keeps the record as it stands for its
// session (src/store.js: loadUserById, saveUser), and every rule that reads
// the signed-in member — who sees a game, how a member is named, what the
// club's booking is given, whose line on a board is theirs — is one V1 runs
// too (packages/core). So this file holds the copy to the record on a club
// of sound records: each of those rules answers of the copy as it answers
// of the record itself. Then it goes through the places where the copy is
// not the record. The first test reads V1's file and fails when one of the
// lines kept here is no longer there.
//
// Nothing here touches a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { customerOf } from '../packages/core/src/food-order.js';
import { bookingCustomer, bookingPlayerOf, storedUsername } from '../packages/core/src/game-create.js';
import { rosterPlayer } from '../packages/core/src/game-join.js';
import { canSeeGame, userCommunityIds } from '../packages/core/src/game-list.js';
import { ghinFor, ghinVisibleTo } from '../packages/core/src/ghin.js';
import { MOST_CIRCLES, MOST_NAME, circleNames, circleTabs, wholeOf } from '../packages/core/src/member-list.js';
import { soundViewer } from '../packages/core/src/member-profile.js';
import { mergeMember, memberName } from '../packages/core/src/member-record.js';
import { MOST_CLUB_CODE, MOST_PHONE, sameMember, sessionMember, soundMember } from '../packages/core/src/member-session.js';
import { memberSystems } from '../packages/core/src/member-systems.js';
import { userNameKeys } from '../packages/core/src/tournament-sheet.js';

const flat = (s) => s.replace(/\s+/g, ' ');
const v1File = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const show = (v) => { try { return JSON.stringify(v) ?? String(v); } catch { return typeof v; } };

const ME = 'u_1700000000000_me';
const BAT = 'u_1700000000001_bat';
const SARA = 'u_1700000000002_sara';

/** users/{id}, and userPrivate/{id} beside it. */
const PUBLIC = {
  id: ME, username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', gender: 'male', role: 'user', status: 'active',
  ghinNumber: '1234567', communities: ['men', 'seniors'], createdAt: Date.UTC(2026, 2, 14), avatar: '⛳', notifyWeb: true,
};
const PRIVATE = { phone: '99119007', bankName: 'Хаан банк', bankAccount: '5001234567', bankIban: 'MN120005005001234567', mtbogdCode: 'MB-0042' };
const RECORD = mergeMember(PUBLIC, PRIVATE);

/** Every place of the copy, and nothing besides. */
const PLACES = ['avatar', 'communities', 'createdAt', 'firstName', 'fullName', 'gender', 'ghinNumber', 'id', 'lastName', 'mtbogdCode', 'name', 'phone', 'role', 'status', 'username'];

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

const player = (id) => ({ id, name: id.slice(-4), hcp: 12 });
const game = (id, over = {}) => ({ id, name: `Game ${id}`, date: '2026-12-20', time: '09:00', createdBy: BAT, status: 'open', groups: [[player(BAT)]], ...over });

/**
 * What each rule that reads the signed-in member answers of one: how they
 * are named, what a game's roster and the club's booking are given, which
 * games and circles they are shown, whose line on a board is theirs, and
 * what GHIN® is to them.
 */
function answers(member, games) {
  const circles = [{ id: 'men', label: 'Эрэгтэй' }, { id: 'women', label: 'Эмэгтэй' }, { id: 'seniors', label: 'Ахмад' }];
  const ghinRecord = { number: '1234567', found: true, hi: '12.3' };
  return {
    named: memberName(member),
    stored: storedUsername(member),
    seat: rosterPlayer(member, 5, 'qpay'),
    customer: bookingCustomer(member),
    onBooking: bookingPlayerOf(member),
    order: customerOf(member),
    circles: userCommunityIds(member),
    circleNames: circleNames({ communities: userCommunityIds(member) }, circles),
    tabs: circleTabs({ members: [], viewerId: member.id, viewer: member, circles }).map(t => t.id),
    sees: games.map(g => canSeeGame(g, member, { [SARA]: true })),
    lines: userNameKeys(member),
    systems: memberSystems(member),
    ghin: ['off', 'admin', 'all'].map(stage => ghinVisibleTo(stage, member)),
    ghinIsTheirs: ghinFor(member, ghinRecord) === ghinRecord,
    onHold: member.status === 'hold',
    admin: member.role === 'admin',
  };
}

test('V1 still has the lines kept here', () => {
  const kept = {
    'store.js': [
      // The session's member is the record's two halves put together, as they stand.
      "return snap.exists() ? remember(mergeMember(snap.val(), priv === undefined ? ownPrivate(id) : priv), id) : null;",
      "localStorage.setItem('golfup_user', JSON.stringify(clean));",
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = flat(v1File(name));
    for (const line of lines) assert.ok(text.includes(flat(line)), `${name} no longer has: ${line}`);
  }
});

// ---- The copy ----

test('soundMember: a member\'s record, both halves, as far as the app reads it', () => {
  assert.deepEqual(soundMember(frozen({ ...RECORD }), ME), {
    id: ME, firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temuulen', name: '', fullName: '', gender: 'male', ghinNumber: '1234567', role: 'user',
    createdAt: Date.UTC(2026, 2, 14), communities: ['men', 'seniors'], status: 'active', phone: '99119007', mtbogdCode: 'MB-0042', avatar: '',
  });
  // It is the member as their own page reads them, and five places more.
  const { communities, status, phone, mtbogdCode, avatar, ...rest } = soundMember(RECORD, ME);
  assert.deepEqual({ ...rest, communities }, soundViewer(RECORD, ME));
  assert.deepEqual([status, phone, mtbogdCode], ['active', '99119007', 'MB-0042']);
  // What the record holds besides — a bank, a password, a switch, a place nobody knows — is not carried.
  const more = soundMember({ ...RECORD, password: 'x', passwordHash: 'y', hcpIndex: 12.3, fcmToken: 't', notifySms: true, anything: { deep: [1, 2] } }, ME);
  assert.deepEqual(Object.keys(more).sort(), PLACES);
  // A member with one half only: a visitor's copy has no private places, and reads as having none.
  assert.deepEqual([soundMember(PUBLIC, ME).phone, soundMember(PUBLIC, ME).mtbogdCode], ['', '']);
  // A record that is no record reads as a member with nothing to their name.
  for (const none of [undefined, null, 'x', 7, true, [], [RECORD], Object.assign([], RECORD)]) {
    assert.deepEqual(soundMember(none, ME), {
      id: ME, firstName: '', lastName: '', username: '', name: '', fullName: '', gender: '', ghinNumber: '', role: '', createdAt: null,
      communities: [], status: '', phone: '', mtbogdCode: '', avatar: '',
    }, show(none));
  }
});

test('soundMember: the member is whoever the phone is signed in as, never who the record says it is', () => {
  assert.equal(soundMember({ ...RECORD, id: BAT }, ME).id, ME);
  assert.equal(soundMember({ ...RECORD, id: undefined }, ME).id, ME);
  // So a game's roster is given the member's own id, whatever their record says.
  assert.equal(rosterPlayer(soundMember({ ...RECORD, id: BAT }, ME), 5).id, ME);
  // A key that cannot stand in an address is nobody's.
  for (const key of ['', 'a/b', '../x', 'a.b', 'x'.repeat(65), 'toString', '__proto__', 'constructor', undefined, null, 7, {}, [ME]]) {
    assert.equal(soundMember(RECORD, key).id, '', show(key));
  }
});

test('sessionMember: the member a session holds, of the two halves as the database hands them over', () => {
  assert.deepEqual(sessionMember(frozen({ ...PUBLIC }), frozen({ ...PRIVATE }), ME), soundMember(RECORD, ME));
  // The private half wins where both hold a place, as V1 puts the two together (member-record.js: mergeMember).
  assert.equal(sessionMember({ ...PUBLIC, phone: '11112222' }, PRIVATE, ME).phone, '99119007');
  // The private half not read — refused, or not there: the member has no phone number and no club's code this time.
  for (const none of [undefined, null, 'x', 7, true, [], [PRIVATE], Object.assign([], PRIVATE)]) {
    assert.deepEqual(sessionMember(PUBLIC, none, ME), soundMember(PUBLIC, ME), show(none));
    assert.deepEqual([sessionMember(PUBLIC, none, ME).phone, sessionMember(PUBLIC, none, ME).mtbogdCode], ['', ''], show(none));
  }
  // Of the private half only its own places are read: a role, a name or a circle written there is nobody's.
  const more = { ...PRIVATE, id: BAT, role: 'admin', status: 'hold', firstName: 'Х', username: 'x', gender: 'female', ghinNumber: '7654321', communities: ['all'], createdAt: 1 };
  assert.deepEqual(sessionMember(PUBLIC, more, ME), soundMember(RECORD, ME));
  // A private place that holds nothing leaves what the public half still has there: a record not yet moved (V1).
  assert.equal(sessionMember({ ...PUBLIC, phone: '11112222' }, { ...PRIVATE, phone: null }, ME).phone, '11112222');
  // No record, nobody: what stands where a record should is none either.
  for (const none of [undefined, null, '', 'x', 7, true, [], [PUBLIC], Object.assign([], PUBLIC)]) assert.equal(sessionMember(none, PRIVATE, ME), null, show(none));
  // A key no member is kept at names nobody, whatever is read under it.
  for (const key of ['', 'a/b', '../x', 'a.b', 'x'.repeat(65), 'toString', '__proto__', undefined, null, 7, {}, [ME]]) assert.equal(sessionMember(PUBLIC, PRIVATE, key), null, show(key));
  // A record with nothing to its name is still a member: whoever the phone is signed in as.
  assert.deepEqual(sessionMember({}, null, ME), soundMember({}, ME));
});

test('sameMember: two readings of a member are the same where every place is', () => {
  const a = soundMember(RECORD, ME);
  assert.equal(sameMember(a, soundMember({ ...RECORD }, ME)), true);
  assert.equal(sameMember(a, a), true);
  // Any one place read otherwise, and they are not.
  const others = {
    firstName: 'Тэмка', lastName: 'Болд', username: 'temka', name: 'x', fullName: 'x', gender: 'female', ghinNumber: '7654321', role: 'admin', status: 'hold',
    createdAt: 5, phone: '88001122', mtbogdCode: 'MB-0099', avatar: 'data:image/jpeg;base64,AAAA',
  };
  assert.deepEqual(Object.keys(others).sort(), PLACES.filter(place => place !== 'id' && place !== 'communities'));
  for (const [place, v] of Object.entries(others)) assert.equal(sameMember(a, soundMember({ ...RECORD, [place]: v }, ME)), false, place);
  assert.equal(sameMember(a, soundMember(RECORD, BAT)), false, 'id');
  for (const circles of [[], ['men'], ['seniors', 'men'], ['men', 'seniors', 'all'], ['men', 'women']]) assert.equal(sameMember(a, soundMember({ ...RECORD, communities: circles }, ME)), false, show(circles));
  // A place one has and the other has not.
  assert.equal(sameMember(a, { ...a, more: undefined }), true);
  assert.equal(sameMember(a, { ...a, more: 1 }), false);
  assert.equal(sameMember({ ...a, more: 1 }, a), false);
  // A number is not the word it is written with.
  assert.deepEqual([sameMember(a, { ...a, createdAt: String(a.createdAt) }), sameMember({ ...a, phone: 99119007 }, a)], [false, false]);
  // Nobody is the same as nobody, and as nobody else.
  assert.deepEqual([sameMember(null, null), sameMember(a, null), sameMember(null, a), sameMember(undefined, null)], [true, false, false, false]);
});

test('on a club of sound records every rule that reads the signed-in member answers of the copy as of the record', () => {
  const rnd = numbers(20261211);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const ids = Array.from({ length: 8 }, (_, i) => `u_${1700000000000 + i}_m${i}`);
  const seen = { sees: 0, hidden: 0, lines: 0, ghin: 0, code: 0, phone: 0, hold: 0, admin: 0, tabs: 0 };
  for (let run = 0; run < 600; run += 1) {
    const me = pick(ids);
    const pub = { id: me, role: pick(['user', 'user', 'user', 'admin', 'marshal', 'coach']), status: pick(['active', 'active', 'active', 'hold']), createdAt: 1700000000000 + run };
    // A member registered before the two names were asked for has one name, or a whole name; one since has both.
    if (rnd() < 0.7) { pub.firstName = pick(['Бат', 'Сараа', 'Tulga', 'Ану']); pub.lastName = pick(['Дорж', 'Bold', 'Ганболд']); }
    if (rnd() < 0.5) pub.username = pick(['bat', 'saraa99', 'Тулга', 'x y']);
    if (rnd() < 0.5) pub.name = pick(['Бат', 'Saraa', 'tulga']);
    if (rnd() < 0.3) pub.fullName = pick(['Дорж Бат', 'Bold Saraa']);
    if (rnd() < 0.7) pub.gender = pick(['male', 'female', '']);
    if (rnd() < 0.5) pub.ghinNumber = pick(['1234567', '12345678', '7654321', '']);
    if (rnd() < 0.8) pub.communities = pick([[], ['men'], ['women', 'seniors'], ['all'], ['all', 'men'], ['a', 'b', 'c']]);
    const priv = {};
    if (rnd() < 0.8) priv.phone = pick(['99119007', '+976 9911-9007', '88001122']);
    if (rnd() < 0.4) priv.mtbogdCode = pick(['MB-0042', '1042', 'A 17']);
    if (rnd() < 0.3) priv.bankAccount = '5001234567';
    const games = Array.from({ length: 12 }, (_, i) => {
      const g = game(`g${i}`, { createdBy: pick(ids), groups: [[player(pick(ids))], [player(pick(ids)), player(pick(ids))]] });
      if (rnd() < 0.5) g.targetCommunities = pick([['men'], ['women'], ['seniors', 'a'], ['all'], []]);
      if (rnd() < 0.15) g.targetCommunity = pick(['men', 'all', 'b']);
      if (rnd() < 0.2) g.isPrivate = true;
      if (rnd() < 0.2) g.audience = 'followers';
      if (rnd() < 0.3) g.invitedIds = [pick(ids), pick(ids)];
      if (rnd() < 0.2) g.waitingList = [player(pick(ids))];
      return g;
    });
    const record = frozen(mergeMember(pub, rnd() < 0.9 ? priv : null));
    const of = answers(soundMember(record, me), games);
    assert.deepEqual(of, answers(record, games), `run ${run}: ${show(record)}`);
    seen.sees += of.sees.filter(Boolean).length;
    seen.hidden += of.sees.filter(s => !s).length;
    seen.lines += of.lines.length;
    seen.ghin += of.ghinIsTheirs ? 1 : 0;
    seen.code += of.customer.clubCode ? 1 : 0;
    seen.phone += of.onBooking.phone ? 1 : 0;
    seen.hold += of.onHold ? 1 : 0;
    seen.admin += of.admin ? 1 : 0;
    seen.tabs += of.tabs.length > 2 ? 1 : 0;
  }
  // The runs had something of every answer.
  for (const [key, n] of Object.entries(seen)) assert.ok(n > 40, `${key}: ${n}`);
});

// ---- Where the copy is not the record ----

test('the circles are those the record lists, «all» among them, each once', () => {
  const circles = (communities) => soundMember({ ...RECORD, communities }, ME).communities;
  assert.deepEqual([circles(['all']), circles(['all', 'men']), circles(['men', 'men', 'seniors']), circles([])], [['all'], ['all', 'men'], ['men', 'seniors'], []]);
  // The member's own page counts their circles without it (member-profile.js); who sees a game is the same either way.
  assert.deepEqual(soundViewer({ ...RECORD, communities: ['all', 'men'] }, ME).communities, ['men']);
  // Only a list names circles, as in V1; and only words do, forty of them at most.
  assert.deepEqual([circles('men'), circles({ 0: 'men' }), circles(null), circles(undefined)], [[], [], [], []]);
  assert.deepEqual(circles(['men', 7, null, '', ['x'], { id: 'y' }, 'x'.repeat(65), 'seniors']), ['men', 'seniors']);
  assert.equal(circles(Array.from({ length: 500 }, (_, i) => `c${i}`)).length, MOST_CIRCLES);
});

test('a phone number and a club\'s code are the whole of what is kept, or nothing', () => {
  const one = (place, v) => soundMember({ ...RECORD, [place]: v }, ME)[place];
  // As it is kept, without the space around it; a whole number above nought written out.
  assert.deepEqual([one('phone', '99119007'), one('phone', ' +976 9911-9007 '), one('phone', 99119007), one('phone', '')], ['99119007', '+976 9911-9007', '99119007', '']);
  assert.deepEqual([one('mtbogdCode', 'MB-0042'), one('mtbogdCode', ' A 17 '), one('mtbogdCode', 1042), one('mtbogdCode', '')], ['MB-0042', 'A 17', '1042', '']);
  // Never a part of one: a number longer than any is, is none.
  assert.deepEqual([one('phone', '9'.repeat(MOST_PHONE)), one('phone', '9'.repeat(MOST_PHONE + 1))], ['9'.repeat(MOST_PHONE), '']);
  assert.deepEqual([one('mtbogdCode', 'c'.repeat(MOST_CLUB_CODE)), one('mtbogdCode', 'c'.repeat(MOST_CLUB_CODE + 1))], ['c'.repeat(MOST_CLUB_CODE), '']);
  // … thirty-two letters for a phone number, sixty-four for a code.
  assert.deepEqual([MOST_PHONE, MOST_CLUB_CODE], [32, 64]);
  // Nought is no number, nor is one that is not whole, below nought, or with no end.
  for (const none of [0, -0, -1, 1.5, NaN, Infinity, 2 ** 53]) assert.deepEqual([one('phone', none), one('mtbogdCode', none)], ['', ''], show(none));
  // A line break in it, or a sign that is not seen, and it is none: it would read one way and be sent another.
  for (const sign of ['\n', '\t', '\u0000', '\u200b', '\u202e', '\u00ad', '\ufeff', '\ud800']) {
    assert.deepEqual([one('phone', `9911${sign}9007`), one('mtbogdCode', `MB${sign}0042`)], ['', ''], show(sign));
  }
  // Both are read by the rule the members' list reads an account number by.
  assert.deepEqual([one('phone', ' 8800 1122 '), one('mtbogdCode', 'К-17')], [wholeOf(' 8800 1122 ', MOST_PHONE), wholeOf('К-17', MOST_CLUB_CODE)]);
  // What the club's booking is given of the member, then: their number and their code, or neither.
  assert.deepEqual(bookingCustomer(soundMember({ ...RECORD, phone: ' 99119007 ', mtbogdCode: ' MB-0042 ' }, ME)), { firstName: 'Тэмүүлэн Бат', phone: '99119007', clubCode: 'MB-0042' });
  assert.deepEqual(bookingCustomer(soundMember({ ...RECORD, phone: ['99119007'], mtbogdCode: { code: 'MB-0042' } }, ME)), { firstName: 'Тэмүүлэн Бат', phone: '' });
});

test('whether the member is on hold is a word; anything else is no word', () => {
  const one = (v) => soundMember({ ...RECORD, status: v }, ME).status;
  assert.deepEqual([one('active'), one('hold'), one(''), one('x'.repeat(64)), one('x'.repeat(65))], ['active', 'hold', '', 'x'.repeat(64), '']);
  for (const none of [undefined, null, true, 1, ['hold'], { hold: true }]) assert.equal(one(none), '', show(none));
  // The word as it stands, letter for letter and space for space: whether the member is on hold is told of the copy
  // by the very word it is told of the record by.
  for (const word of [' hold ', 'hold ', 'Hold', 'HOLD', 'Active']) assert.equal(one(word), word, show(word));
});

test('every place is held to its kind, whatever it holds', () => {
  const cannot = Object.create(null);
  const refuses = { toString() { throw new Error('no word'); }, valueOf() { throw new Error('no number'); } };
  const wrong = [undefined, null, true, false, 0, 1, -1, 1.5, NaN, Infinity, 1e21, '', ' ', 'x', 'male', 'female', 'Male', 'admin', 'hold', '1234567', '12345678', '123456', '01234567', '1700000000000',
    'x'.repeat(70000), 'a\n b\t\tc', '9911\u202e9007', [], ['men'], [['men']], ['all'], {}, { 0: 'men' }, cannot, refuses, () => 'x', Symbol('s'), 10n];
  const places = PLACES.filter(place => place !== 'id');
  const whole = soundMember(RECORD, ME);
  const games = [game('a'), game('b', { targetCommunities: ['men'] }), game('c', { invitedIds: [ME] }), game('d', { isPrivate: true })];
  const isLine = (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim() && !/\s{2}|[^\S ]/.test(v);
  const isWhole = (most) => (v) => typeof v === 'string' && v.length <= most && v === v.trim() && !/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/.test(v);
  for (const place of places) {
    for (const v of wrong) {
      const got = soundMember(frozen({ ...RECORD, [place]: v }), ME);
      const said = `${place} = ${show(v)}`;
      assert.deepEqual(Object.keys(got).sort(), PLACES, said);
      for (const name of ['firstName', 'lastName', 'username', 'name', 'fullName']) assert.ok(isLine(got[name]), said);
      assert.ok(['male', 'female', ''].includes(got.gender), said);
      assert.match(got.ghinNumber, /^(?:\d{7,8})?$/, said);
      for (const word of ['role', 'status']) assert.ok(typeof got[word] === 'string' && got[word].length <= 64, said);
      assert.ok(got.createdAt === null || (typeof got.createdAt === 'number' && Number.isFinite(got.createdAt) && got.createdAt > 0), said);
      assert.ok(Array.isArray(got.communities) && got.communities.length <= MOST_CIRCLES && got.communities.every(c => typeof c === 'string' && c && c.length <= 64), said);
      assert.ok(isWhole(MOST_PHONE)(got.phone), said);
      assert.ok(isWhole(MOST_CLUB_CODE)(got.mtbogdCode), said);
      assert.ok(got.avatar === '' || /^(data:image\/|https:\/\/)/.test(got.avatar), said);
      // The other places are read as they were.
      for (const other of places) if (other !== place) assert.deepEqual(got[other], whole[other], `${said}: ${other}`);
      // And every rule that reads the member has an answer of the copy.
      const of = answers(got, games);
      assert.equal(of.seat.id, ME, said);
      assert.ok(typeof of.named === 'string' && typeof of.stored === 'string' && of.lines.every(line => typeof line === 'string'), said);
      assert.ok(typeof of.customer.phone === 'string' && typeof of.order.phone === 'string', said);
    }
  }
});

test('a picture: a small image data address or an https address, nothing else (avatar.js)', async () => {
  const { avatarOf, squareCrop, MOST_AVATAR } = await import('../packages/core/src/avatar.js');
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  assert.equal(soundMember({ ...RECORD, avatar: jpeg }, ME).avatar, jpeg);
  assert.equal(soundMember(RECORD, ME).avatar, '', 'an emoji is no picture');
  assert.equal(avatarOf('https://example.org/a.jpg'), 'https://example.org/a.jpg');
  for (const bad of ['http://example.org/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'data:image/jpeg;base64,<b>',
    'javascript:alert(1)', 'https://a b', 'data:image/png;base64,' + 'A'.repeat(MOST_AVATAR), 7, null]) assert.equal(avatarOf(bad), '', show(bad));
  assert.deepEqual(squareCrop(400, 300), { originX: 50, originY: 0, width: 300, height: 300 });
  assert.deepEqual(squareCrop(300, 500), { originX: 0, originY: 100, width: 300, height: 300 });
});

test('what the rule is given is not changed, and a very long record is read in the time a short one takes', () => {
  const given = frozen({ ...RECORD, communities: ['all', 'men'] });
  assert.deepEqual(soundMember(given, ME).communities, ['all', 'men']);
  const long = 'x'.repeat(4_000_000);
  const record = { ...RECORD, firstName: long, lastName: ` ${long}`, username: long, name: long, fullName: long, role: long, status: long, phone: long, mtbogdCode: long, ghinNumber: long, gender: long,
    communities: Array.from({ length: 200000 }, (_, i) => `c${i}`) };
  const started = Date.now();
  for (let i = 0; i < 50; i += 1) soundMember(record, ME);
  assert.ok(Date.now() - started < 2000, `${Date.now() - started} ms`);
});
