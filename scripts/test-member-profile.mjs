// packages/core/src/member-profile.js — a member's own page apart from any
// screen: who the member is as the page reads them, and the six figures it
// counts. V1's page still carries these rules inline (src/app.js:
// renderProfile, isMyGame; src/store.js: loadAllGames, loadFollows,
// getFollowerIds); the V2 app runs them from here. So this file keeps V1's
// own lines as they stood on 2026-12-10 and holds the shared rules to them
// on a club of sound records — then goes through the five places where the
// shared rules are not V1's. The first test reads V1's two files and fails
// when one of those lines is no longer there: whoever changed it carries
// the change into the shared file, and into the lines kept here.
//
// Nothing here touches a database: a tree in memory stands in for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { userCommunityIds } from '../packages/core/src/game-list.js';
import { isMyGame } from '../packages/core/src/game-time.js';
import { isGender } from '../packages/core/src/gender.js';
import { MOST_CIRCLES, MOST_NAME } from '../packages/core/src/member-list.js';
import { profileCounts, soundViewer } from '../packages/core/src/member-profile.js';

const flat = (s) => s.replace(/\s+/g, ' ');
const v1File = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const show = (v) => { try { return JSON.stringify(v) ?? String(v); } catch { return typeof v; } };

// ---- V1's own lines, as its two files had them on 2026-12-10 ----

/** store.loadAllGames: the games its page counts over. */
const v1Games = (data) => Object.values(data).filter(g => g.status !== 'deleted');

/** renderProfile: the six figures. `follows` is what store.loadFollows hands over, `followerIds` what store.getFollowerIds does. */
function v1Figures(u, games, follows, followerIds) {
  const myGames = games.filter(g => isMyGame(g, u.id));
  const created = games.filter(g => g.createdBy === u.id).length;
  const invited = games.filter(g => Array.isArray(g.invitedIds) && g.invitedIds.includes(u.id)).length;
  const following = Object.keys(follows || {}).length;
  const followers = new Set(followerIds)?.size || 0;
  const communities = userCommunityIds(u).length;
  return { games: myGames.length, created, invited, followers, following, circles: communities };
}

/** store.getFollowerIds: who follows a member, of the map kept under followers/{id}. */
const v1FollowerIds = (map) => (map ? Object.keys(map) : []);

/** renderProfile: the gender it shows — the record's where it is one of the two. */
const v1Gender = (u) => (isGender(u.gender) ? u.gender : '');

// ---- A club ----

const ME = 'u_1700000000000_me';
const BAT = 'u_1700000000001_bat';
const SARA = 'u_1700000000002_sara';
const TULGA = 'u_1700000000003_tulga';

const player = (id) => ({ id, name: id.slice(-4), hcp: 12 });
const game = (id, over = {}) => ({ id, name: `Game ${id}`, date: '2026-12-20', time: '09:00', createdBy: BAT, status: 'open', groups: [[player(BAT)]], ...over });

const RECORD = {
  id: ME, username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', gender: 'male', role: 'user', status: 'active',
  ghinNumber: '1234567', communities: ['men', 'seniors'], createdAt: Date.UTC(2026, 2, 14),
};

const GAMES = {
  made: game('made', { createdBy: ME, groups: [[player(ME), player(BAT)]] }),                             // made it, plays in it
  second: game('second', { groups: [[player(BAT), player(SARA)], [player(TULGA), player(ME)]] }),         // in the second flight
  waits: game('waits', { waitingList: [player(SARA), player(ME)] }),                                      // waits for a place
  hosts: game('hosts', { createdBy: ME, groups: [[player(SARA)]] }),                                      // made it, does not play
  asked: game('asked', { invitedIds: [SARA, ME] }),                                                       // invited, has not joined
  came: game('came', { invitedIds: [ME], groups: [[player(BAT), player(ME)]] }),                          // invited, and joined
  gone: game('gone', { createdBy: ME, status: 'deleted', invitedIds: [ME], groups: [[player(ME)]] }),     // deleted: no game
  theirs: game('theirs', { invitedIds: [SARA], groups: [[player(BAT), player(SARA)]], waitingList: [player(TULGA)] }),
  // As a database hands back a list that has gaps: a map of its places — flights, a flight's players, the waiting list.
  gaps: game('gaps', { groups: { 0: [player(BAT)], 2: { 1: player(ME), 3: player(SARA) } }, waitingList: { 1: player(TULGA) } }),
};
const FOLLOWS = { [BAT]: true, [SARA]: true };
const FOLLOWERS = { [TULGA]: true };

const counts = (over = {}) => profileCounts({ viewer: soundViewer(RECORD, ME), games: Object.values(GAMES), follows: FOLLOWS, followers: FOLLOWERS, ...over });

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

test('V1 still has the lines kept here', () => {
  const kept = {
    'app.js': [
      "import { ARCHIVE_AFTER_MS, gameStartMs, isGameFinished, isGamePast, isGameLive, ensureArray, ensureGroups, countAllPlayers, isPlayerInGame, isMyGame as isMyGameOf } from '../packages/core/src/game-time.js';",
      'function isMyGame(g) { return !!currentUser && isMyGameOf(g, currentUser.id); }',
      'try { games = await store.loadAllGames(); } catch (_) {}',
      "let gender = isGender(u.gender) ? u.gender : '';",
      'if (isGender(rec?.gender)) gender = rec.gender;',
      'const myGames = games.filter(isMyGame);',
      'const created = games.filter(g => g.createdBy === u.id).length;',
      'const invited = games.filter(g => Array.isArray(g.invitedIds) && g.invitedIds.includes(u.id)).length;',
      'const following = Object.keys(currentUserFollows || {}).length;',
      'const followers = currentUserFollowers?.size || 0;',
      'const communities = userCommunityIds(u).length;',
      "const year = u.createdAt ? new Date(u.createdAt).getFullYear() : '';",
      'currentUserFollows = follows; currentUserFollowers = new Set(followerIds);',
      '<div class="st-label">${t(\'statGames\')}</div><div class="st-value">${myGames.length}</div>',
      '<div class="st-label">${t(\'statFollowers\')}</div><div class="st-value">${followers}</div>',
      '<div class="st-value">${created}</div><div class="st-label">${t(\'pfCreated\')}</div>',
      '<div class="st-value">${following}</div><div class="st-label">${t(\'statFollowing\')}</div>',
      '<div class="st-value">${communities}</div><div class="st-label">${t(\'pfCircles\')}</div>',
      '<div class="st-value">${invited}</div><div class="st-label">${t(\'pfInvited\')}</div>',
    ],
    'store.js': [
      "return Object.values(data).filter(g => g.status !== 'deleted').sort((a, b) => b.createdAt - a.createdAt);",
      'const snap = await get(ref(db, `follows/${userId}`)); return snap.exists() ? snap.val() : {};',
      'const snap = await get(ref(db, `followers/${targetUserId}`)); return snap.exists() ? Object.keys(snap.val()) : [];',
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = flat(v1File(name));
    for (const line of lines) assert.ok(text.includes(flat(line)), `${name} no longer has: ${line}`);
  }
});

// ---- The six figures ----

test('the six figures, each by its number — and as V1 counts them', () => {
  const got = counts();
  // Six games: made and plays, second flight, waits, made and does not play, invited and joined, a flight kept as a map — but not the one invited to alone.
  assert.deepEqual(got, { games: 6, created: 2, invited: 2, followers: 1, following: 2, circles: 2 });
  assert.deepEqual(got, v1Figures(RECORD, v1Games(GAMES), FOLLOWS, v1FollowerIds(FOLLOWERS)));
  // Each game by itself: which of the three it is counted in.
  const one = (id) => { const c = counts({ games: [GAMES[id]] }); return [c.games, c.created, c.invited]; };
  assert.deepEqual(Object.fromEntries(Object.keys(GAMES).map(id => [id, one(id)])), {
    made: [1, 1, 0], second: [1, 0, 0], waits: [1, 0, 0], hosts: [1, 1, 0], asked: [0, 0, 1], came: [1, 0, 1], gone: [0, 0, 0], theirs: [0, 0, 0], gaps: [1, 0, 0],
  });
  // Nobody's club: every figure is nought, and known.
  assert.deepEqual(counts({ games: [], follows: {}, followers: {}, viewer: soundViewer({}, ME) }), { games: 0, created: 0, invited: 0, followers: 0, following: 0, circles: 0 });
});

test('on a club of sound records the figures are V1\'s, whoever looks', () => {
  const rnd = numbers(20261210);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const ids = Array.from({ length: 12 }, (_, i) => `u_${1700000000000 + i}_m${i}`);
  const some = (most) => { const out = []; for (const id of ids) if (rnd() < most) out.push(id); return out; };
  const totals = { games: 0, created: 0, invited: 0, followers: 0, following: 0, circles: 0 };
  for (let run = 0; run < 400; run += 1) {
    const games = {};
    for (let i = 0; i < Math.floor(rnd() * 25); i += 1) {
      const flights = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => some(0.2).map(player));
      const g = game(`g${i}`, { createdBy: pick(ids), groups: flights });
      if (rnd() < 0.4) g.waitingList = some(0.15).map(player);
      if (rnd() < 0.5) g.invitedIds = some(0.25);
      if (rnd() < 0.15) g.status = pick(['deleted', 'finished', 'full']);
      // A flight nobody is in is kept as nothing; the list then comes back as a map of the flights that are there.
      if (rnd() < 0.2) g.groups = Object.fromEntries(flights.map((f, k) => [k, f]).filter(([, f]) => f.length));
      if (rnd() < 0.05) delete g.groups;
      games[g.id] = g;
    }
    const me = pick(ids);
    const record = { id: me, username: 'x', gender: pick(['male', 'female', '', undefined]), communities: pick([undefined, [], ['men'], ['women', 'seniors'], ['a', 'b', 'c']]) };
    const follows = pick([{}, null, Object.fromEntries(some(0.3).map(id => [id, true]))]);
    const followers = pick([null, {}, Object.fromEntries(some(0.3).map(id => [id, true]))]);
    const got = profileCounts(frozen({ viewer: soundViewer(record, me), games: Object.values(games), follows: follows ?? {}, followers: followers ?? {} }));
    assert.deepEqual(got, v1Figures(record, v1Games(games), follows, v1FollowerIds(followers)), `run ${run}`);
    assert.equal(soundViewer(record, me).gender, v1Gender(record), `run ${run}`);
    for (const key of Object.keys(totals)) totals[key] += got[key];
  }
  // The runs counted something of every figure.
  for (const [key, n] of Object.entries(totals)) assert.ok(n > 100, `${key}: ${n}`);
});

test('a figure that is not known is not written as nought', () => {
  // The games are not read yet: the three figures counted over them are not known. The others are.
  for (const games of [undefined, null, {}, 'x', 7, GAMES]) {
    assert.deepEqual(counts({ games }), { games: null, created: null, invited: null, followers: 1, following: 2, circles: 2 }, show(games));
  }
  assert.deepEqual(counts({ follows: undefined }), { games: 6, created: 2, invited: 2, followers: 1, following: null, circles: 2 });
  assert.deepEqual(counts({ followers: null }), { games: 6, created: 2, invited: 2, followers: null, following: 2, circles: 2 });
  // Read, and nobody there: the database keeps nothing where a map is empty, and whoever read it says so with an empty one.
  assert.deepEqual(counts({ follows: {}, followers: {} }), { games: 6, created: 2, invited: 2, followers: 0, following: 0, circles: 2 });
});

// ---- Where the rules are not V1's ----

test('not V1\'s, 2: «all» is no circle of a member\'s own, and a circle named twice is one', () => {
  const circles = (communities) => profileCounts({ viewer: soundViewer({ ...RECORD, communities }, ME), games: [], follows: {}, followers: {} }).circles;
  assert.deepEqual([circles(['all']), circles(['all', 'men']), circles(['men', 'men', 'seniors']), circles([])], [0, 1, 2, 0]);
  assert.deepEqual([['all'], ['all', 'men'], ['men', 'men', 'seniors']].map(c => userCommunityIds({ communities: c }).length), [1, 2, 3], 'V1 counts whatever the list holds');
  // Only a list names circles, as in V1; and only words do, forty of them at most.
  assert.deepEqual([circles('men'), circles({ 0: 'men' }), circles(null), circles(undefined)], [0, 0, 0, 0]);
  assert.equal(circles(['men', 7, null, '', ['x'], { id: 'y' }, 'x'.repeat(65), 'seniors']), 2);
  assert.equal(circles(Array.from({ length: 500 }, (_, i) => `c${i}`)), MOST_CIRCLES);
});

test('not V1\'s, 3: a game\'s invited members are a list, or the map a database makes of a list that has gaps', () => {
  const invited = (invitedIds) => counts({ games: [game('g', { invitedIds })] }).invited;
  assert.deepEqual([invited([ME]), invited([SARA, ME]), invited({ 0: SARA, 2: ME }), invited({ 5: ME })], [1, 1, 1, 1]);
  assert.equal(v1Figures(RECORD, [game('g', { invitedIds: { 0: SARA, 2: ME } })], {}, []).invited, 0, 'V1 counts a list only');
  // Their id among the invited, and nothing else: not a word that holds it, not a key that is it.
  assert.deepEqual([invited([SARA]), invited(ME), invited(`${ME},${SARA}`), invited({ [ME]: true }), invited([[ME]]), invited([{ id: ME }]), invited(null), invited(7)], [0, 0, 0, 0, 0, 0, 0, 0]);
});

test('not V1\'s, 4: who follows whom is counted as the members\' list reads it — kept with anything but nothing', () => {
  const pair = (follows, followers) => { const c = counts({ follows, followers }); return [c.following, c.followers]; };
  assert.deepEqual(pair({ [BAT]: true, [SARA]: 1, [TULGA]: 'yes' }, { [BAT]: { at: 5 } }), [3, 1]);
  // Kept with nothing — false, nought, no word: not followed. (A database keeps no such place; a record put together by hand might.)
  assert.deepEqual(pair({ [BAT]: true, [SARA]: false, [TULGA]: 0 }, { [BAT]: '', [SARA]: true }), [1, 1]);
  assert.equal(v1Figures(RECORD, [], { [BAT]: true, [SARA]: false, [TULGA]: 0 }, []).following, 3, 'V1 counts every key');
  // Nothing but a map is one: read, and nobody in it.
  for (const wrong of ['x', 7, true, [BAT, SARA], () => ({})]) assert.deepEqual(pair(wrong, wrong), [0, 0], show(wrong));
});

test('not V1\'s, 5: nothing but a list or a map is gone through, and no further than a thousand places', () => {
  const plays = (over) => counts({ games: [game('g', over)] }).games;
  // What stands where a list should — a word, a number, a yes — holds nobody.
  for (const wrong of ['x', ME, 7, true, null, undefined]) {
    assert.equal(plays({ groups: wrong }), 0, show(wrong));
    assert.equal(plays({ groups: [wrong] }), 0, show(wrong));
    assert.equal(plays({ groups: [[wrong]] }), 0, show(wrong));
    assert.equal(plays({ waitingList: wrong }), 0, show(wrong));
  }
  // A player is a record with their id: not the id by itself, not a list that holds it.
  assert.deepEqual([plays({ groups: [[ME]] }), plays({ groups: [[[ME]]] }), plays({ groups: [[{ id: ME }]] }), plays({ groups: [{ a: { id: ME } }] }), plays({ waitingList: { x: { id: ME } } })], [0, 0, 1, 1, 1]);
  // The thousandth flight is read, the one after it is not; so with a flight's players and with the invited.
  const filler = Array.from({ length: 999 }, () => []);
  assert.deepEqual([plays({ groups: [...filler, [player(ME)]] }), plays({ groups: [...filler, [], [player(ME)]] })], [1, 0]);
  const others = Array.from({ length: 999 }, (_, i) => player(`u_${i}`));
  assert.deepEqual([plays({ groups: [[...others, player(ME)]] }), plays({ groups: [[...others, player(BAT), player(ME)]] })], [1, 0]);
  assert.deepEqual([plays({ waitingList: [...others, player(ME)] }), plays({ waitingList: Object.fromEntries([...others, player(BAT), player(ME)].map((p, i) => [`k${i}`, p])) })], [1, 0]);
  const ids = others.map(p => p.id);
  const invited = (invitedIds) => counts({ games: [game('g', { invitedIds })] }).invited;
  assert.deepEqual([invited([...ids, ME]), invited([...ids, BAT, ME])], [1, 0]);
  // A game that is no record is no game; neither is one that is deleted, whatever else it says.
  assert.deepEqual(counts({ games: [null, undefined, 'x', 7, [], [GAMES.made], Object.assign([], GAMES.made), GAMES.gone] }), { ...counts({ games: [] }) });
  // A word is not gone through letter by letter: a member whose id is one letter is not in every word that holds it.
  const letter = soundViewer(RECORD, 'a');
  assert.equal(letter.id, 'a');
  assert.deepEqual(profileCounts({ viewer: letter, games: [game('g', { invitedIds: 'abc', groups: 'abc', waitingList: 'abc' })], follows: {}, followers: {} }),
    { games: 0, created: 0, invited: 0, followers: 0, following: 0, circles: 2 });
  // A player's id is theirs as it is written: the number five is not the member «5».
  const five = soundViewer(RECORD, '5');
  assert.equal(five.id, '5');
  assert.equal(profileCounts({ viewer: five, games: [game('g', { groups: [[{ id: 5 }]], waitingList: [{ id: 5 }] })], follows: {}, followers: {} }).games, 0);
  assert.equal(profileCounts({ viewer: five, games: [game('g', { groups: [[{ id: '5' }]] })], follows: {}, followers: {} }).games, 1);
});

test('a very long record is gone through in the time a short one takes', () => {
  const row = Array.from({ length: 50000 }, (_, i) => player(`u_${i}`));
  const big = game('big', { groups: Array.from({ length: 50000 }, () => row), waitingList: row, invitedIds: row.map(p => p.id) });
  const started = process.hrtime.bigint();
  const got = counts({ games: Array.from({ length: 50 }, () => big) });
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.deepEqual([got.games, got.created, got.invited], [0, 0, 0]);
  assert.ok(ms < 3000, `${ms} ms`);
});

// ---- The member as their page reads them ----

test('soundViewer: a member\'s record as far as their page reads it', () => {
  assert.deepEqual(soundViewer(frozen({ ...RECORD }), ME), {
    id: ME, firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temuulen', name: '', fullName: '', gender: 'male', ghinNumber: '1234567', role: 'user',
    createdAt: Date.UTC(2026, 2, 14), communities: ['men', 'seniors'],
  });
  // A record may name the member in one word, or in full, beside the two names: each is read as a line.
  const named = soundViewer({ ...RECORD, name: ' Тэмка ', fullName: 'Бат  Тэмүүлэн' }, ME);
  assert.deepEqual([named.name, named.fullName, named.firstName, named.username], ['Тэмка', 'Бат Тэмүүлэн', 'Тэмүүлэн', 'temuulen']);
  // What the record holds besides — a password, a phone, a bank — is not read.
  const more = soundViewer({ ...RECORD, password: 'x', phone: '99119007', bankAccount: '5001234567', hcpIndex: 12.3, status: 'active' }, ME);
  assert.deepEqual(Object.keys(more).sort(), ['communities', 'createdAt', 'firstName', 'fullName', 'gender', 'ghinNumber', 'id', 'lastName', 'name', 'role', 'username']);
});

test('soundViewer: the member is whoever the phone is signed in as, never who the record says it is', () => {
  assert.equal(soundViewer({ ...RECORD, id: BAT }, ME).id, ME);
  assert.equal(soundViewer({ ...RECORD, id: undefined }, ME).id, ME);
  // A key that cannot stand in an address is nobody's: and nobody has games, follows or circles of their own to count.
  for (const key of ['', 'a/b', '../x', 'a.b', 'x'.repeat(65), 'toString', '__proto__', 'constructor', undefined, null, 7, {}, [ME]]) {
    const viewer = soundViewer(RECORD, key);
    assert.equal(viewer.id, '', show(key));
    assert.deepEqual(profileCounts({ viewer, games: Object.values(GAMES), follows: {}, followers: {} }), { games: 0, created: 0, invited: 0, followers: 0, following: 0, circles: 2 }, show(key));
  }
  // … even where a game was made by nobody, or holds a player with no id.
  const nobody = soundViewer(RECORD, '');
  assert.equal(profileCounts({ viewer: nobody, games: [game('g', { createdBy: '', invitedIds: [''], groups: [[{ id: '' }]] })], follows: {}, followers: {} }).games, 0);
});

test('soundViewer: every place is held to its kind, whatever it holds', () => {
  const cannot = Object.create(null);
  const refuses = { toString() { throw new Error('no word'); }, valueOf() { throw new Error('no number'); } };
  const wrong = [undefined, null, true, false, 0, 1, -1, 1.5, NaN, Infinity, 1e21, '', ' ', 'x', 'male', 'female', 'Male', 'admin', '1234567', '12345678', '123456', '01234567', '1700000000000',
    'x'.repeat(70000), 'a\n b\t\tc', [], ['men'], [['men']], {}, { 0: 'men' }, cannot, refuses, () => 'x', Symbol('s'), 10n];
  const places = ['firstName', 'lastName', 'username', 'name', 'fullName', 'gender', 'ghinNumber', 'role', 'createdAt', 'communities'];
  const whole = soundViewer(RECORD, ME);
  const isLine = (v) => typeof v === 'string' && Array.from(v).length <= MOST_NAME && v === v.trim() && !/\s{2}|[^\S ]/.test(v);
  for (const place of places) {
    for (const v of wrong) {
      const got = soundViewer(frozen({ ...RECORD, [place]: v }), ME);
      const said = `${place} = ${show(v)}`;
      for (const name of ['firstName', 'lastName', 'username', 'name', 'fullName']) assert.ok(isLine(got[name]), said);
      assert.ok(['male', 'female', ''].includes(got.gender), said);
      assert.match(got.ghinNumber, /^(?:\d{7,8})?$/, said);
      assert.ok(typeof got.role === 'string' && got.role.length <= 64, said);
      assert.ok(got.createdAt === null || (typeof got.createdAt === 'number' && Number.isFinite(got.createdAt) && got.createdAt > 0), said);
      assert.ok(Array.isArray(got.communities) && got.communities.length <= MOST_CIRCLES && got.communities.every(c => typeof c === 'string' && c && c !== 'all' && c.length <= 64), said);
      // The other places are read as they were.
      for (const other of places) if (other !== place) assert.deepEqual(got[other], whole[other], `${said}: ${other}`);
      profileCounts({ viewer: got, games: Object.values(GAMES), follows: FOLLOWS, followers: FOLLOWERS });
    }
  }
  // What each place does with a few of them, said outright.
  const one = (place, v) => soundViewer({ ...RECORD, [place]: v }, ME)[place];
  assert.equal(one('firstName', `  Тэмүү \n лэн ${'x'.repeat(500)}`), `Тэмүү лэн ${'x'.repeat(MOST_NAME - 10)}`);
  assert.deepEqual([one('gender', 'female'), one('gender', 'Male'), one('gender', 'm'), one('gender', 1)], ['female', '', '', '']);
  assert.deepEqual([one('ghinNumber', '1234567'), one('ghinNumber', 12345678), one('ghinNumber', '12-345-67'), one('ghinNumber', '123456'), one('ghinNumber', '123456789'), one('ghinNumber', [1234567])],
    ['1234567', '12345678', '1234567', '', '', '']);
  assert.deepEqual([one('role', 'admin'), one('role', 'x'.repeat(64)), one('role', 'x'.repeat(65)), one('role', true)], ['admin', 'x'.repeat(64), '', '']);
  // When the record was made: a number above nought, or one written out in figures.
  assert.deepEqual([one('createdAt', 1700000000000), one('createdAt', '1700000000000'), one('createdAt', 1), one('createdAt', '2026-03-14'), one('createdAt', '1e12'), one('createdAt', '9'.repeat(17)), one('createdAt', NaN), one('createdAt', '1'.repeat(16))],
    [1700000000000, 1700000000000, 1, null, null, null, null, 1111111111111111]);
  // Nought is no time a record was made — with a minus before it, or written out — and nothing below it is, nor a number with no end.
  for (const none of [0, -0, -1, -1700000000000, '0', '000', Infinity, -Infinity]) assert.equal(one('createdAt', none), null, show(none));
  // A record that is no record reads as a member with nothing to their name.
  for (const none of [undefined, null, 'x', 7, true, [], [RECORD], Object.assign([], RECORD)]) {
    assert.deepEqual(soundViewer(none, ME), { id: ME, firstName: '', lastName: '', username: '', name: '', fullName: '', gender: '', ghinNumber: '', role: '', createdAt: null, communities: [] }, show(none));
  }
});

test('what the rules are given is not changed', () => {
  const given = frozen({ record: { ...RECORD, communities: ['all', 'men'] }, games: Object.values(GAMES), follows: { ...FOLLOWS }, followers: { ...FOLLOWERS } });
  const viewer = frozen(soundViewer(given.record, ME));
  assert.deepEqual(profileCounts({ viewer, games: given.games, follows: given.follows, followers: given.followers }), { games: 6, created: 2, invited: 2, followers: 1, following: 2, circles: 1 });
});
