// packages/core/src/game-record.js — a game's record as the V2 app reads it:
// a copy in which each place the rules read holds the kind of thing it
// should, or is not there. This file holds it to three things. A record that
// holds what it should comes back equal to what went in (but for the log of
// who entered what). Each place is held to its kind, and to nothing else.
// And any record at all, read this way, can be handed to the rules that work
// a game out: none stops, and nothing is added up that is not a number.
// Nothing here reads a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { soundGame, MOST_A_FLIGHT, MOST_MONEY, MOST_STROKES, MOST_KEY_LETTERS } from '../packages/core/src/game-record.js';
import { gameScoreLine } from '../packages/core/src/game-card.js';
import {
  gameFormat, gameHasAnyScore, gameUntouched, groupMatches, groupOrder, groupTeamMatches, groupTeams, skinsResult,
  stablefordResult, teamBallLine,
} from '../packages/core/src/game-formats.js';
import { gameBuckets, gameSeats, canSeeGame, gameCommunityIds } from '../packages/core/src/game-list.js';
import { countAllPlayers, ensureArray, ensureGroups, gameStartMs, isGameLive, isPlayerInGame, myComingGames } from '../packages/core/src/game-time.js';
import { bookingMoneyLine, clubTold, clubToldAt } from '../packages/core/src/booking-money.js';
import { bookingState } from '../packages/core/src/booking-sync.js';
import { bookingSyncFailed } from '../packages/core/src/game-join.js';
import { invitedIdsOf } from '../packages/core/src/game-manage.js';
import { rosterLocked } from '../packages/core/src/game-roster.js';

const at = (iso) => new Date(iso).getTime();
const withEntry = (key, value, rest = {}) =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NO_WORD = () => withEntry('toString', 1);   // a map that cannot be turned into a word or a number

const P = (id, name) => ({ id, name, joinedAt: at('2026-05-10T10:00:00') });
const holes = (...s) => ({ holes: Object.fromEntries(s.map((v, i) => [i + 1, v])) });

const GAME = () => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club', description: 'Тоглолт',
  createdBy: 'gan', creatorName: 'Ганзориг', createdAt: at('2026-05-10T09:00:00'), groupSize: 4, holes: 'full18',
  format: 'fourball', scoreMode: 'comp', isPrivate: false,
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо'), { ...P('nom', 'Номин'), paymentMethod: 'qpay' }, P('bil', 'Билгүүн')], [P('od', 'Од')]],
  waitingList: [P('sar', 'Сараа')], invitedIds: ['nom'], targetCommunities: ['eagle'],
  course: { name: 'Sky Resort Golf Club', tee: 'white', rating: 69.4, slope: 127, par: 72 },
  hcp: { me: 14, gan: 9, nom: -1.5 },
  scores: { me: holes(5, 4, 4), gan: holes(4, 4, 5), nom: holes(6, 5), bil: holes(5, 3, 15) },
  teamScores: { 'gan+me': holes(4, 3) },
  pairing: [['me', 'nom', 'gan', 'bil']],
  holeOverrides: { 'bil+gan': { 3: 'me+nom', 4: '' }, 'me+nom': { 3: 'h' } },
  bookingId: 4512, bookingCode: 'K7Q2', bookingSlotId: 'slot_0920',
  bookingQuote: { amount: 960000, unit: 240000, memberUnit: null, seats: 4, customerType: 'member', due: { me: 240000 }, paid: { gan: true }, at: at('2026-05-15T12:00:00') },
  booking: { status: 'synced', verifiedAt: at('2026-05-15T12:00:00'), updatedAt: at('2026-05-15T12:00:00'), mtbogd: { status: 'confirmed' } },
  bookingLog: { l1: { event: 'players_sync_ok', at: at('2026-05-14T09:00:00'), by: 'gan', detail: 'ok' } },
  paidAt: null, paidAmount: 240000,
});

test('a record that holds what it should comes back equal, but for the log of who entered what', () => {
  const g = GAME();
  assert.deepEqual(soundGame(g), g);
  assert.deepEqual(soundGame({ ...g, scoreAudit: { a: { by: 'me', hole: 1, value: 5 } } }), g);
  // A place the rules do not read is kept as copied.
  assert.deepEqual(soundGame({ ...g, extra: { a: [1, 'b'] } }).extra, { a: [1, 'b'] });
  // And the record itself is not changed.
  const before = JSON.stringify(g);
  soundGame(g);
  assert.equal(JSON.stringify(g), before);
});

test('a record with wrong places is read without being changed, and a copy of it holds nothing a record cannot', () => {
  const wrong = { ...GAME(), scores: { me: { holes: { 1: '5', 2: 'x' } } }, groups: [[{ name: 'Хэн' }]], extra: withEntry('toString', 1, { a: 1 }) };
  const before = JSON.stringify(wrong);
  const g = soundGame(wrong);
  assert.equal(JSON.stringify(wrong), before);
  assert.deepEqual(g.extra, { a: 1 });
  assert.equal(Object.hasOwn(g.extra, 'toString'), false);
});

test('what is no record is no game', () => {
  for (const v of [null, undefined, 0, 'g', true, [GAME()]]) assert.equal(soundGame(v), null, String(v));
});

test('a stroke is a whole number from 1 to as many as a card has room for, under a hole 1 … 18; one written out is read as its number', () => {
  const read = (h) => soundGame({ ...GAME(), scores: { me: { holes: h } } }).scores.me.holes;
  assert.deepEqual(read({ 1: '5', 2: ' 4 ', 3: 4 }), { 1: 5, 2: 4, 3: 4 });
  assert.deepEqual(read({ 1: 0, 2: 0.5, 3: -4, 4: MOST_STROKES, 5: MOST_STROKES + 1, 6: '4.5', 7: 'x', 8: null, 9: true, 10: [4], 11: NO_WORD() }), { 4: MOST_STROKES });
  assert.deepEqual(read({ 0: 4, 19: 4, '01': 4, '1.0': 4, 18: 4 }), { 18: 4 });
  // As a list, the way the database hands back holes kept from 1 on.
  assert.deepEqual(read([null, 4, '5', 'x']), [, 4, 5, ,]);
  // A card that is no card is left out; holes that are none are left out.
  assert.equal(soundGame({ ...GAME(), scores: { me: 5 } }).scores.me, undefined);
  assert.deepEqual(soundGame({ ...GAME(), scores: { me: { holes: 'x' } } }).scores.me, {});
  assert.equal(soundGame({ ...GAME(), scores: [holes(4)] }).scores, undefined);
  // The team's one ball the same.
  assert.deepEqual(soundGame({ ...GAME(), teamScores: { 'gan+me': { holes: { 1: '3', 2: 0 } } } }).teamScores['gan+me'].holes, { 1: 3 });
});

test('a player has an id that is a key; a flight that is no flight is read as an empty one', () => {
  const g = soundGame({
    ...GAME(),
    groups: [[P('me', 'Тэмка'), { name: 'Хэн' }, { id: '' }, { id: 'constructor' }, 'x', { id: 'a'.repeat(MOST_KEY_LETTERS + 1) }, { id: 'gan', name: 5, joinedAt: 'өчигдөр', paymentMethod: 'x'.repeat(65) }], 'x', null, { 0: P('od', 'Од') }],
    waitingList: { a: P('sar', 'Сараа'), b: 7 },
  });
  assert.deepEqual(g.groups[0].filter(Boolean), [P('me', 'Тэмка'), { id: 'gan' }]);
  assert.equal(g.groups[0].length, 7);
  assert.deepEqual(g.groups.slice(1), [[], null, { 0: P('od', 'Од') }].map((f, i) => (i < 2 ? [] : f)));
  assert.deepEqual(g.waitingList, { a: P('sar', 'Сараа') });
  assert.equal(soundGame({ ...GAME(), groups: 'x' }).groups, undefined);
  assert.equal(soundGame({ ...GAME(), waitingList: 5 }).waitingList, undefined);
});

test('the words, the moments, the counts', () => {
  const g = soundGame({
    ...GAME(), date: 'x'.repeat(65), time: 9, location: 5, description: ['x'], creatorName: NO_WORD(), createdBy: '',
    createdAt: -1, finishedAt: 'x', deletedAt: 9e15, groupSize: MOST_A_FLIGHT + 1, holes: 18, format: {}, scoreMode: true,
    status: 'x'.repeat(65), id: 5, targetCommunity: 1, paidAt: 5, paidAmount: -1,
  });
  for (const key of ['date', 'time', 'location', 'description', 'creatorName', 'createdBy', 'createdAt', 'finishedAt', 'deletedAt',
    'groupSize', 'holes', 'format', 'scoreMode', 'status', 'id', 'targetCommunity', 'paidAt', 'paidAmount']) {
    assert.equal(key in g, false, key);
  }
  assert.equal(soundGame({ ...GAME(), groupSize: '4' }).groupSize, '4');
  assert.equal(soundGame({ ...GAME(), groupSize: MOST_A_FLIGHT }).groupSize, MOST_A_FLIGHT);
  assert.equal(soundGame({ ...GAME(), bookingId: 'a'.repeat(65) }).bookingId, undefined);
  // A booking is known by the club's own number, however many bookings it has taken, or by a short word.
  for (const key of ['bookingId', 'bookingCode', 'bookingSlotId']) {
    for (const id of [0, 7, 9999, 10000, 4051277, Number.MAX_SAFE_INTEGER, 'bk-501', '']) assert.equal(soundGame({ ...GAME(), [key]: id })[key], id, `${key} ${id}`);
    for (const id of [-1, 4.5, 2 ** 53, true, [7], { id: 7 }]) assert.equal(key in soundGame({ ...GAME(), [key]: id }), false, `${key} ${JSON.stringify(id)}`);
  }
  assert.equal(soundGame({ ...GAME(), bookingCode: null }).bookingCode, null);
  assert.equal(soundGame({ ...GAME(), bookingSlotId: { a: 1 } }).bookingSlotId, undefined);
});

test('lists of members and circles keep their keys; handicaps are numbers', () => {
  const g = soundGame({ ...GAME(), invitedIds: ['a', 5, '', 'toString', 'b'], targetCommunities: { 0: 'eagle', 1: null }, hcp: { a: '9', b: 100, c: -99, d: 4.2, toString: 1 } });
  assert.deepEqual(g.invitedIds.filter(Boolean), ['a', 'b']);
  assert.deepEqual(g.targetCommunities, { 0: 'eagle' });
  assert.deepEqual(g.hcp, { c: -99, d: 4.2 });
  // Kept under no key: an empty one, one longer than the database keeps.
  assert.deepEqual(soundGame({ ...GAME(), hcp: { '': 5, ['a'.repeat(MOST_KEY_LETTERS + 1)]: 5, me: 5 } }).hcp, { me: 5 });
  assert.equal(soundGame({ ...GAME(), invitedIds: 'a' }).invitedIds, undefined);
  assert.equal(soundGame({ ...GAME(), hcp: [1, 2] }).hcp, undefined);
});

test('the order of play, and the holes set by hand', () => {
  const g = soundGame({
    ...GAME(),
    pairing: { 0: ['me', 5, 'gan'], 1: 'x', '-1': ['a'], x: ['a'], 2: { a: 'od', b: '' } },
    holeOverrides: { 'bil+gan': { 1: 'h', 2: 5, 3: null, 19: 'h', 4: 'x'.repeat(MOST_KEY_LETTERS + 1) }, toString: { 1: 'h' }, x: 'h' },
  });
  assert.deepEqual(g.pairing, { 0: ['me', , 'gan'], 2: { a: 'od' } });
  assert.deepEqual(g.holeOverrides, { 'bil+gan': { 1: 'h', 3: null } });
});

test('the tee, and what the club says of the booking', () => {
  const g = soundGame({
    ...GAME(),
    course: { name: 5, tee: 'x'.repeat(65), rating: 0, slope: 'x', par: '72' },
    bookingQuote: { amount: '960000', unit: -1, memberUnit: MOST_MONEY + 1, seats: null, customerType: 5, at: 'x', due: { me: 'x', gan: 5 }, paid: 'x' },
    booking: { status: 5, verifiedAt: 'x', mtbogd: 'x' },
    bookingLog: { l1: { event: 5, by: '', at: 'x' }, l2: 'x' },
  });
  assert.deepEqual(g.course, { par: '72' });
  assert.deepEqual(g.bookingQuote, { seats: null, due: { gan: 5 } });
  assert.deepEqual(g.booking, {});
  assert.deepEqual(g.bookingLog, { l1: {} });
  for (const key of ['course', 'bookingQuote', 'booking', 'bookingLog']) assert.equal(soundGame({ ...GAME(), [key]: 'x' })[key], undefined, key);
});

// ---- Any record, read this way, can be handed to the rules ----

/** What the rules that work a game out say of one, from every side. */
function everyRule(g) {
  const viewer = { id: 'me', role: 'member', communities: ['eagle'] };
  const now = at('2026-05-16T10:00:00');
  const flights = ensureGroups(g.groups).map((f) => ensureArray(f).filter(Boolean));
  const hcps = { me: 14, gan: 9 };
  return [
    gameFormat(g), gameHasAnyScore(g), gameUntouched(g), gameSeats(g), countAllPlayers(g), isPlayerInGame(g, 'me'),
    // (When it starts is NaN for a game with no day, and every rule that asks says so first.)
    Number.isNaN(gameStartMs(g)) ? null : gameStartMs(g), isGameLive(g, now), rosterLocked(g, now), canSeeGame(g, viewer, {}), gameCommunityIds(g), invitedIdsOf(g),
    gameBuckets([g], { viewer, now }), myComingGames([g], 'me', now - 3600000),
    ['me', 'gan', 'nom'].map((id) => [gameScoreLine(g, id, 14), gameScoreLine(g, id, null)]),
    flights.map((players, i) => [
      groupOrder(g, i, players), groupTeams(g, i, players), groupMatches(g, i, players, hcps, g.holeOverrides),
      groupTeamMatches(g, i, players, hcps, g.holeOverrides), skinsResult(g, players, hcps), stablefordResult(g, players, hcps),
    ]),
    ['gan+me', 'x'].map((id) => teamBallLine(g, id, 2)),
    bookingMoneyLine(g), clubTold(g), clubToldAt(g), bookingState(g), bookingSyncFailed(g),
  ];
}
/** Whether something a rule says has a number in it that is none, or a word glued from what was no word. */
function unsound(v) {
  if (typeof v === 'number') return Number.isNaN(v) || v === Infinity || v === -Infinity;
  if (typeof v === 'string') return /\[object|NaN/.test(v);
  if (Array.isArray(v)) return v.some(unsound);
  if (v && typeof v === 'object') return Object.values(v).some(unsound);
  return false;
}

const JUNK = [() => null, () => 0, () => -1, () => 2.5, () => 1e9, () => true, () => 'x', () => '', () => '18', () => [], () => ['x', 5], () => ({}), () => ({ x: 1 }), NO_WORD];
function places(v, path = [], out = []) {
  if (path.length) out.push(path);
  if (Array.isArray(v)) v.forEach((x, i) => places(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) places(x, [...path, k], out);
  return out;
}
const atPath = (root, path) => path.reduce((o, k) => o[k], root);

test('a record with any one place wrong, read this way, stops no rule, and no rule says what is no number', () => {
  let tried = 0;
  const attempt = (record, what) => {
    let g;
    assert.doesNotThrow(() => { g = soundGame(record); }, what);
    let said;
    assert.doesNotThrow(() => { said = everyRule(g); }, what);
    assert.equal(unsound(said), false, what);
    tried++;
  };
  for (const path of places(GAME())) {
    for (const junk of JUNK) {
      const bad = GAME();
      atPath(bad, path.slice(0, -1))[path[path.length - 1]] = junk();
      attempt(bad, `${path.join('.')} = ${String(junk).slice(6, 40)}`);
    }
  }
  for (const path of [[], ...places(GAME())]) {
    if (!atPath(GAME(), path) || typeof atPath(GAME(), path) !== 'object' || Array.isArray(atPath(GAME(), path))) continue;
    for (const entry of ['constructor', '__proto__', 'toString']) {
      const bad = GAME();
      Object.defineProperty(atPath(bad, path), entry, { value: NO_WORD(), enumerable: true, writable: true, configurable: true });
      attempt(bad, `${path.join('.') || 'the record'} has an entry under «${entry}»`);
    }
  }
  assert.ok(tried > 1500, `${tried} records were tried`);
  assert.deepEqual(Object.keys(Object.prototype), []);
});
