// src/data/game-read.ts — what the database tells of games/, turned into
// what the screens are handed: every record read soundly
// (@ubgolf/core/game-record, which scripts/test-game-record.mjs tries place
// by place), each game known by the key it is kept under. And that a record
// with any one place wrong, read this way, stops no screen's model. Nothing
// here reads a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingMoneyLine, clubTold, clubToldAt } from '@ubgolf/core/booking-money';
import { bookingState } from '@ubgolf/core/booking-sync';
import { bookingSyncFailed } from '@ubgolf/core/game-join';
import { gameOf, gamesOf } from '../src/data/game-read.ts';
import type { Game } from '../src/data/games.ts';
import { draftOf } from '../src/edit/edit-model.ts';
import { mainCard, upcoming } from '../src/home/home-model.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { gamePage, removal, shareText } from '../src/play/game-model.ts';
import { joinPage } from '../src/play/join-model.ts';
import { feed } from '../src/play/list-model.ts';
import { cardMemberIds, roundOf, scorecard, scorecardShare } from '../src/play/scorecard-model.ts';
import { formatPanel, swapWrite } from '../src/score/format-model.ts';
import { canSetHcp, scoreEntry, scoreFlight, tapScore, tapTeamScore } from '../src/score/score-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const HOUR = 3600000;
type Rec = Record<string, unknown>;

// A place made to hold an entry under any name at all, as a record handed
// over by a database can (an object written out in code cannot say
// `__proto__` and mean an entry).
const withEntry = (key: string, value: unknown, rest: Rec = {}): Rec =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
/** A map that cannot be turned into a word or a number. */
const NO_WORD = () => withEntry('toString', 1);

// ---- The records: few of each thing, so that every place of one can be made to hold every kind of thing ----

const P = (id: string, name: string, joinedAt = at('2026-05-10T10:00:00')) => ({ id, name, joinedAt });
const holes = (...strokes: number[]) => ({ holes: Object.fromEntries(strokes.map((s, i) => [i + 1, s])) });

// Stroke play, the club's 9/9, booked with the club, three holes in.
const STROKE = (): Rec => ({
  id: 'g_stroke', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club', description: 'Бямба гарагийн тоглолт',
  createdBy: 'gan', creatorName: 'Ганзориг', createdAt: at('2026-05-10T09:00:00'), groupSize: 4, holes: 'full18',
  format: 'stroke', scoreMode: 'comp', status: 'open',
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо'), { ...P('nom', 'Номин'), paymentMethod: 'clubhouse' }]],
  waitingList: [P('bil', 'Билгүүн')],
  invitedIds: ['nom'], targetCommunities: ['eagle'],
  course: { name: 'Sky Resort Golf Club', tee: 'white', rating: 69.4, slope: 127, par: 72 },
  hcp: { me: 14, gan: 9 },
  scores: { me: holes(6, 4, 5), gan: holes(5, 4, 4) },
  scoreAudit: { a1: { at: at('2026-05-16T09:30:00'), by: 'me', playerId: 'me', hole: 1, value: 6, prev: null } },
  bookingId: 4512, bookingCode: 'K7Q2', bookingSlotId: 'slot_0920',
  bookingQuote: {
    amount: 960000, unit: 240000, memberUnit: 200000, seats: 4, customerType: 'member', paidSeats: 1, balanceDue: 720000,
    due: { me: 240000 }, paid: { gan: true }, at: at('2026-05-15T12:00:00'),
  },
  booking: { status: 'synced', verifiedAt: at('2026-05-15T12:00:00'), mtbogd: { status: 'confirmed' } },
  bookingLog: {
    l1: { event: 'confirm_ok', at: at('2026-05-10T09:00:00'), by: 'gan' },
    l2: { event: 'players_sync_ok', at: at('2026-05-14T09:00:00'), by: 'gan' },
  },
});
const STROKE_NOW = at('2026-05-16T10:00:00');

// Four-ball over two flights, the order of the first set, two holes set by hand.
const FOURBALL = (): Rec => ({
  id: 'g_four', date: '2026-05-16', time: '08:00', location: 'Sky Resort Golf Club', createdBy: 'me', creatorName: 'Тэмка',
  groupSize: 4, holes: 'front9', format: 'fourball',
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин'), P('bil', 'Билгүүн')], [P('od', 'Од'), P('sar', 'Сараа')]],
  pairing: [['me', 'nom', 'gan', 'bil']],
  hcp: { me: 14, gan: 9, nom: 22, bil: 17 },
  scores: { me: holes(5, 4), gan: holes(4, 5), nom: holes(6, 6), bil: holes(5, 3), od: holes(4) },
  holeOverrides: { 'bil+gan': { 3: 'me+nom' }, 'me+nom': { 3: 'h' } },
});
const FOURBALL_NOW = at('2026-05-16T09:00:00');

// A scramble, played out: the teams' one ball.
const SCRAMBLE = (): Rec => ({
  id: 'g_scr', date: '2026-05-13', time: '10:00', location: 'Sky Resort Golf Club', createdBy: 'gan', creatorName: 'Ганзориг',
  groupSize: 4, holes: 'back9', format: 'scramble', finishedAt: at('2026-05-13T13:00:00'),
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин'), P('bil', 'Билгүүн')]],
  pairing: { 0: ['me', 'gan', 'nom', 'bil'] },
  hcp: { me: 14, gan: 9 },
  teamScores: { 'gan+me': holes(4, 3, 5, 3, 4, 4, 3, 4, 5), 'bil+nom': holes(5, 4) },
});
const SCRAMBLE_NOW = at('2026-05-13T15:00:00');

// Skins, two holes in.
const SKINS = (): Rec => ({
  id: 'g_skins', date: '2026-05-16', time: '11:00', location: 'Sky Resort Golf Club', createdBy: 'gan', creatorName: 'Ганзориг',
  groupSize: 3, format: 'skins',
  groups: { 0: [P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин')] },
  scores: { me: holes(4, 4), gan: holes(5, 4), nom: holes(5, 5) },
});
const SKINS_NOW = at('2026-05-16T12:00:00');

const ME = { id: 'me', role: 'member', firstName: 'Тэмүүлэн', lastName: 'Бат', name: 'Бат Тэмүүлэн' };
const ADMIN = { id: 'adm', role: 'admin', firstName: 'Админ', lastName: 'А', name: 'А Админ' };
const MEMBERS = { me: { firstName: 'Тэмүүлэн', lastName: 'Бат' }, gan: { firstName: 'Ганзориг', lastName: 'Дорж' } };
const CIRCLES = [{ id: 'eagle', label: 'Eagle' }];

// ---- Every screen that shows a game ----

/** What the models of the list, the home, a game's page, its joining, its edit form, its score entry and its card hand over for one game. */
function everyScreen(game: Game, viewer: typeof ME, now: number) {
  const ids = [...new Set([...cardMemberIds(game), 'me', 'p_none'])];
  const page = gamePage(game, { viewer, members: MEMBERS, follows: { gan: true }, followers: {}, circles: CIRCLES, now, t });
  const flights = [null, 1, 2, 3];
  return {
    feed: (['all', 'mine', 'joined'] as const).map(filter => feed([game], { filter, viewer, follows: {}, circles: CIRCLES, now, t })),
    later: feed([game], { viewer, circles: CIRCLES, now: now + 40 * 24 * HOUR, t }),
    home: [mainCard([game], viewer.id, now - 2 * HOUR), upcoming([game, { ...game, id: 'other' }], viewer.id, now - 2 * HOUR)],
    page,
    removals: ids.map(id => removal(page, id)),
    share: shareText(game, 'Бямба', 'https://ubgolf.club', t),
    join: joinPage(game, { viewer, members: MEMBERS, now: now - 30 * 24 * HOUR, t }),
    draft: draftOf(game),
    money: [bookingMoneyLine(game), clubTold(game), clubToldAt(game), bookingState(game), bookingSyncFailed(game)],
    scoreFlight: scoreFlight(game, viewer),
    entries: flights.map(flight => [null, 1, 9].map(hole => scoreEntry(game, { viewer, members: MEMBERS, flight, hole, t }))),
    taps: ids.map(id => [tapScore(game, viewer, id, 1, 1), tapScore(game, viewer, id, 2, -1), canSetHcp(game, viewer, id)]),
    teamTaps: ['gan+me', 'bil+nom', 'me'].map(key => [tapTeamScore(game, viewer, 1, key, 1, 1), tapTeamScore(game, viewer, 1, key, 2, -1)]),
    panels: [1, 2].map(flight => formatPanel(game, { viewer, flight, nameOf: (id: string) => id, t })),
    swaps: [1, 2].map(flight => swapWrite(game, viewer, flight)),
    cards: flights.map(flight => scorecard(game, { viewer, members: MEMBERS, flight, now, t })),
    rounds: ids.map(id => roundOf(game, id)),
    cardShare: scorecardShare(game, 'https://ubgolf.club', t),
  };
}

/** Everything in what a model hands over, down to its words and numbers. */
function leaves(v: unknown, path: string, into: (path: string, leaf: unknown) => void): void {
  if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${path}[${i}]`, into));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${path}.${k}`, into);
  else into(path, v);
}

// ---- Known by the key it is kept under ----

test('the games of the place: each one that is a game, known by the key it is kept under', () => {
  const games = gamesOf({ g_stroke: STROKE(), moved: { ...SKINS(), id: 'g_old' } });
  assert.deepEqual(games.map(g => g.id), ['g_stroke', 'moved']);
  assert.equal(gameOf('g_four', FOURBALL())?.format, 'fourball');
});

test('what is no game is not one of them: a record with no id of its own, a deleted one, what is no record', () => {
  const { id: _, ...noId } = STROKE();
  assert.equal(gameOf('g_stroke', noId), null);
  assert.equal(gameOf('g_stroke', { ...STROKE(), id: '' }), null);
  assert.equal(gameOf('g_stroke', { ...STROKE(), status: 'deleted' }), null);
  // What a late stroke leaves of a game that was taken out.
  assert.equal(gameOf('g_gone', { scores: { me: holes(5) } }), null);
  for (const v of [null, undefined, 5, 'g', true, [STROKE()]]) assert.equal(gameOf('g_stroke', v), null, String(v));
  assert.deepEqual(gamesOf({ a: { status: 'deleted', id: 'a' }, b: 7, c: null }), []);
});

test('a name every object answers to is nobody’s key: what is kept under one is no game', () => {
  for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '']) assert.equal(gameOf(key, STROKE()), null, key);
  assert.deepEqual(gamesOf(withEntry('__proto__', STROKE(), { toString: SKINS(), g_four: FOURBALL() })).map(g => g.id), ['g_four']);
});

test('a place that keeps no games by key holds none', () => {
  for (const v of [null, undefined, 0, 'games', true, [STROKE(), SKINS()]]) assert.deepEqual(gamesOf(v), [], String(v));
});

test('a screen is handed a copy read soundly, and the record is left as it was', () => {
  for (const make of [STROKE, FOURBALL, SCRAMBLE, SKINS]) {
    const record = make();
    const before = JSON.stringify(record);
    const game = gameOf(record.id as string, record) as Game;
    assert.equal(JSON.stringify(record), before, 'the record is not changed');
    // Whole, but for the log of who entered what.
    const { scoreAudit: _, ...rest } = make();
    assert.deepEqual(game, rest);
  }
});

test('a stroke written in figures is read as its number: the card adds it up', () => {
  setLang('mn');
  const written = STROKE();
  (written.scores as Rec).me = { holes: { 1: '6', 2: '4', 3: ' 5 ' } };
  const game = gameOf('g_stroke', written) as Game;
  assert.deepEqual(game.scores?.me?.holes, { 1: 6, 2: 4, 3: 5 });
  assert.deepEqual(everyScreen(game, ME, STROKE_NOW), everyScreen(gameOf('g_stroke', STROKE()) as Game, ME, STROKE_NOW));
  assert.equal(roundOf(game, 'me').line.total, 15);
});

test('what a place should not hold is not handed on: the screens read the record as though it were not there', () => {
  setLang('mn');
  const cases: [string, (r: Rec) => void, (r: Rec) => void][] = [
    ['a stroke that is no whole number', r => { (r.scores as Rec).me = { holes: { 1: 6, 2: 0.5, 3: 5 } }; }, r => { (r.scores as Rec).me = { holes: { 1: 6, 3: 5 } }; }],
    ['a stroke past a card’s room', r => { (r.scores as Rec).gan = { holes: { 1: 5, 2: 100, 3: 4 } }; }, r => { (r.scores as Rec).gan = { holes: { 1: 5, 3: 4 } }; }],
    ['a hole no card has', r => { (r.scores as Rec).gan = { holes: { 1: 5, 2: 4, 3: 4, 19: 3, 0: 4 } }; }, () => {}],
    // Read as a gap in the flight, as the database hands one back where a place was taken out.
    ['a player with no id', r => { (r.groups as Rec[][])[0].splice(1, 0, { name: 'Хэн нэгэн' }); },
      r => { const f = (r.groups as Rec[][])[0]; f.splice(1, 0, {}); delete f[1]; }],
    ['a handicap written in figures', r => { (r.hcp as Rec).gan = '9'; }, r => { delete (r.hcp as Rec).gan; }],
    ['a flight that is no flight', r => { (r.groups as unknown[]).push('x'); }, r => { (r.groups as unknown[]).push([]); }],
    ['a price written in words', r => { (r.bookingQuote as Rec).amount = 'олон'; }, r => { delete (r.bookingQuote as Rec).amount; }],
    ['a day longer than any day', r => { r.date = '2026-05-16'.repeat(20); }, r => { delete r.date; }],
  ];
  for (const [what, spoil, mend] of cases) {
    const bad = STROKE();
    spoil(bad);
    const mended = STROKE();
    mend(mended);
    for (const viewer of [ME, ADMIN]) {
      assert.deepEqual(everyScreen(gameOf('g_stroke', bad) as Game, viewer, STROKE_NOW), everyScreen(gameOf('g_stroke', mended) as Game, viewer, STROKE_NOW), what);
    }
  }
});

// ---- One place wrong, and no screen stops ----

const JUNK: (() => unknown)[] = [
  () => null, () => 0, () => -1, () => 2.5, () => 1e9, () => true, () => 'x', () => '', () => '18', () => [], () => ['x', 5], () => ({}), () => ({ x: 1 }), NO_WORD,
];
function places(v: unknown, path: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  if (path.length) out.push(path);
  if (Array.isArray(v)) v.forEach((x, i) => places(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) places(x, [...path, k], out);
  return out;
}
const atPath = (root: unknown, path: (string | number)[]) => path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)[k], root);
/** What a screen must never be handed in a word. */
const NO_SUCH_WORD = /\[object|undefined|NaN|Infinity/;

test('a record with any one place wrong stops no screen, and no screen is handed what is no word or number', () => {
  setLang('mn');
  const bases: [string, () => Rec, number][] = [
    ['stroke play', STROKE, STROKE_NOW], ['a four-ball', FOURBALL, FOURBALL_NOW], ['a scramble', SCRAMBLE, SCRAMBLE_NOW], ['skins', SKINS, SKINS_NOW],
  ];
  let tried = 0;
  const attempt = (name: string, key: string, record: Rec, now: number, what: string) => {
    let game: Game | null = null;
    assert.doesNotThrow(() => { game = gameOf(key, record); }, `${name}, reading it: ${what}`);
    // With no id of its own left, or deleted, it is no game.
    if (typeof record.id !== 'string' || record.id === '' || record.id.length > 64 || record.status === 'deleted') { assert.equal(game, null, what); return; }
    assert.notEqual(game, null, `${name}: a record with one place wrong is still a game (${what})`);
    const viewer = tried % 2 ? ME : ADMIN;
    let screens: unknown;
    assert.doesNotThrow(() => { screens = everyScreen(game as unknown as Game, viewer, now); }, `${name}: ${what}`);
    leaves(screens, '', (path, leaf) => {
      if (typeof leaf === 'string') assert.equal(NO_SUCH_WORD.test(leaf), false, `${name}: ${what} — ${path} says «${leaf.slice(0, 60)}»`);
      else if (typeof leaf === 'number') assert.equal(Number.isFinite(leaf), true, `${name}: ${what} — ${path} is ${leaf}`);
      else assert.ok(leaf === null || leaf === undefined || typeof leaf === 'boolean', `${name}: ${what} — ${path} is a ${typeof leaf}`);
    });
    tried++;
  };
  for (const [name, make, now] of bases) {
    const base = make();
    const key = base.id as string;
    for (const path of places(base)) {
      for (const junk of JUNK) {
        const bad = make();
        (atPath(bad, path.slice(0, -1)) as Record<string | number, unknown>)[path[path.length - 1]] = junk();
        attempt(name, key, bad, now, `${path.join('.')} = ${String(junk).slice(6, 40)}`);
      }
    }
    // An entry under a name every object answers to, in each place that keeps entries.
    for (const path of [[], ...places(base)]) {
      const held = atPath(base, path);
      if (!held || typeof held !== 'object' || Array.isArray(held)) continue;
      for (const entry of ['constructor', '__proto__', 'toString']) {
        const bad = make();
        Object.defineProperty(atPath(bad, path), entry, { value: NO_WORD(), enumerable: true, writable: true, configurable: true });
        attempt(name, key, bad, now, `${path.join('.') || 'the record'} has an entry under «${entry}»`);
      }
    }
  }
  assert.ok(tried > 3000, `${tried} records were tried`);
  // Nothing was written onto what every object is made from.
  assert.deepEqual(Object.keys(Object.prototype), []);
});
