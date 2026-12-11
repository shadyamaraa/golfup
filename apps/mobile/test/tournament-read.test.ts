// src/data/tournament-read.ts — what the database tells of tournaments/,
// turned into what the screens are handed: every record read soundly
// (@ubgolf/core/tournament-record, which scripts/test-tournament-record.mjs
// tries place by place), each tournament known by the key it is kept under.
// And that a record with any one place wrong, read this way, stops no
// screen's model. Nothing here reads a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import { tournamentOf, tournamentsOf } from '../src/data/tournament-read.ts';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { flightPage, flightsTab } from '../src/play/flights-model.ts';
import { matchPage, matchSchedule, matchTab } from '../src/play/match-model.ts';
import { cardShare, cardStats, playerCard } from '../src/play/player-card-model.ts';
import { resultsPage, resultsShare } from '../src/play/results-model.ts';
import { boardTab, infoTab, pageHead, scheduleTab, underBoard, type PageViewer } from '../src/play/tournament-model.ts';
import { tournamentFeed } from '../src/play/tournaments-model.ts';
import { matchReading, matchScorePage, pressOf, type Press } from '../src/score/match-score-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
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

const PARS = coursePars('sky') as Record<number, number>;
const card = (upto: number) => Object.fromEntries(Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1]]));

// Stroke play over two days, in divisions, with a cut: the second round is out.
const OPEN = (): Rec => ({
  id: 'tn_open', name: 'UB Open 2026', format: 'stroke', course: 'sky', venue: 'Sky Resort', city: 'Улаанбаатар',
  startDate: '2026-08-21', endDate: '2026-08-22', rounds: 2, currentRound: 2, par: 72, tee: 'blue', rating: 71.4, slope: 128,
  cutAfterRound: 1, cutSize: 2, spDivisions: 'gender', maxPlayers: 80, updatedAt: day('2026-08-22') + 9 * HOUR,
  description: 'Хоёр өдрийн тэмцээн.', hashtag: '#UBOpen',
  sponsors: [{ name: 'Sponsor', link: 'https://example.mn' }], guide: { text: 'Дүрэм' },
  sp: {
    players: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male', groups: { 1: 'g_1_a', 2: 'g_2_a' } },
      u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male', status: 'WD', groups: { 1: 'g_1_a' } },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female', groups: { 1: 'g_1_a', 2: 'g_2_a' } },
    },
    scores: { u_gan: { 1: card(18), 2: card(2) }, u_tem: { 1: card(2) }, u_enkh: { 1: card(18) } },
    groups: {
      1: { g_1_a: { number: 1, teeTime: '08:00', startHole: 10, players: { u_gan: true, u_tem: true, u_enkh: true } } },
      2: { g_2_a: { number: 'A', teeTime: '09:00', players: { u_gan: true, u_enkh: true } } },
    },
    audit: { a1: { at: 1, by: 'u_gan', pid: 'u_gan', round: 1, hole: 1, value: 4 } },
  },
});
const OPEN_NOW = day('2026-08-22') + 10 * HOUR;

// A board from before scores were kept in the app, its lines saved as they were typed.
const SAVED = (): Rec => ({
  id: 'tn_old', name: 'Autumn Classic 2025', format: 'stroke', status: 'live', course: 'chinggis', startDate: '2025-09-13', endDate: '2025-09-14',
  rounds: 2,
  entries: [
    { name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', sheetPos: '1', rounds: [-2, -2], grossRounds: [70, 70] },
    { name: 'Дорж Тэмүүлэн', total: 0, thru: 14, status: '', rounds: [0, 0] },
    { name: 'Сараа Энхжин', total: 3, thru: 'F', status: 'WD', rounds: [3] },
  ],
});
const SAVED_NOW = day('2025-09-14') + 10 * HOUR;

// A cup of two teams: a foursome decided on the first day, the singles of the second out or still to go.
const CUP = (): Rec => ({
  id: 'tn_cup', name: 'M Cup 2026', format: 'ryder', venue: 'Sky Resort', startDate: '2026-05-15', endDate: '2026-05-16',
  mp: {
    teams: { a: { name: 'Altai Eagles', short: 'ALTAI' }, b: { name: 'Wellcom Diesels', short: 'WELLCOM' } },
    handicap: { mode: 'net', allowance: 100 },
    roster: {
      u_gan: { name: 'Б. Ганболд', userId: 'u_gan', teamId: 'a', hcp: 14 }, p_a2: { name: 'С. Мөнх-Эрдэнэ', teamId: 'a' },
      u_tem: { name: 'Б. Тэмүүлэн', userId: 'u_tem', teamId: 'b', hcp: 7 }, p_b2: { name: 'Б. Ундрам', teamId: 'b' },
    },
    sessions: {
      s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
      s2: { id: 's2', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' },
    },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, teeTime: '08:00', players: { a: ['u_gan', 'p_a2'], b: ['u_tem', 'p_b2'] },
        holes: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 'a'])) },
      // Out on the second day: each of its two holes entered by one of its players, and each asked to be changed by the other.
      m2: { id: 'm2', sessionId: 's2', number: 2, teeTime: '08:00', players: { a: ['u_gan'], b: ['u_tem'] }, holes: { 1: 'b', 2: 'h' }, scorerIds: { u_mar: true },
        holeMeta: { 1: { by: 'u_tem' }, 2: { by: 'u_gan' } },
        pending: { 1: { value: 'a', by: 'u_gan', byName: 'Ганболд Бат', at: 1 }, 2: { value: 'clear', by: 'u_tem', byName: 'Б. Тэмүүлэн', at: 2 } } },
      m3: { id: 'm3', sessionId: 's2', number: 3, teeTime: '08:10', players: { a: ['p_a2'], b: ['p_b2'] }, holeList: [1, 8, 9], totalHoles: 3 },
    },
    audit: { a1: { at: 1, by: 'u_mar', match: 'm1', hole: 1, value: 'a' } },
  },
});
const CUP_NOW = day('2026-05-16') + 9 * HOUR;

const GAN: PageViewer = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const ADMIN: PageViewer = { id: 'u_adm', role: 'admin' };

// ---- Every screen that shows a tournament ----

/**
 * A match's score entry (11) as its screen uses the model: the page with the
 * match followed and with a hole stepped back to, and what every press it
 * offers would write — a key for each result, the last hole taken away, the
 * match stopped and taken up again, each waiting change approved, refused
 * and taken back — with two presses made on what the page does not show.
 */
function matchScores(tn: Tournament, viewer: PageViewer, matchId: string, now: number) {
  return [null, 1, 2].map((hole) => {
    const reading = matchReading(tn, { viewer, matchId, hole, now });
    if (!reading) return null;
    const page = matchScorePage(tn, reading, { viewer, now, t, lang: 'mn' });
    const presses: Press[] = [
      { kind: 'result', hole: 3, value: 'h' }, { kind: 'answer', hole: 1, approve: true, seen: { value: 'a', by: 'u_gan' } },
      { kind: 'pause', suspend: true }, { kind: 'pause', suspend: false },
    ];
    if (page.state === 'open') {
      for (const value of ['a', 'h', 'b'] as const) if (page.hole !== null) presses.push({ kind: 'result', hole: page.hole, value });
      presses.push({ kind: 'undo', hole: page.thru });
      for (const band of page.requests) {
        presses.push(
          { kind: 'answer', hole: band.hole, approve: true, seen: band.seen }, { kind: 'answer', hole: band.hole, approve: false, seen: band.seen },
          { kind: 'withdraw', hole: band.hole, seen: band.seen },
        );
      }
    }
    return [page, presses.map(press => pressOf(tn, viewer, matchId, press, now))];
  });
}

/** What the models of the list, the page and its tabs, a flight's page, a card's, a match's, its score entry's and the results' hand over for one tournament. */
function everyScreen(tn: Tournament, viewer: PageViewer, now: number) {
  const words = { t, lang: 'mn' as const };
  const head = pageHead(tn, { now, ...words });
  const own = (v: unknown) => (v && typeof v === 'object' ? Object.keys(v) : []);
  const flights: [number, string][] = [[1, 'g_none']];
  for (const round of own(tn.sp?.groups)) for (const gid of own((tn.sp?.groups as Rec)[round])) flights.push([Number(round), gid]);
  // Every card the roster has, and one it has not.
  const cards = [...own(tn.sp?.players), 'p_none'];
  return {
    feed: tournamentFeed([tn], { viewer, now, ...words }),
    head,
    boards: [false, true].map(net => ['all', 'female'].map(division => boardTab(tn, { viewer, now, net, division, query: '', limit: 20, wide: true, ...words }))),
    narrow: boardTab(tn, { viewer, now, query: 'ган', limit: 2, wide: false, ...words }),
    under: underBoard(tn, head.state, words),
    schedule: [null, 1, 2].map(chosen => scheduleTab(tn, { viewer, now, chosen, ...words })),
    info: infoTab(tn, { now, ...words }),
    flights: flightsTab(tn, { viewer, ...words }),
    flightPages: flights.map(([round, gid]) => flightPage(tn, { viewer, round, gid, ...words })),
    cards: cards.map(pid => [
      ([null, 1, 2, 'all'] as const).map(choice => [false, true].map(net => playerCard(tn, { viewer, pid, choice, net, t }))),
      ([1, 2, 'all'] as const).map(scope => cardStats(tn, { pid, scope, t })),
      cardShare(tn, pid, 'https://ubgolf.club', t),
    ]),
    matches: matchTab(tn, { viewer, now, ...words }),
    matchSchedule: matchSchedule(tn, { viewer, now, ...words }),
    matchPages: [...own(tn.mp?.matches), 'm_none'].map(matchId => matchPage(tn, { viewer, matchId, now, ...words })),
    matchScores: [...own(tn.mp?.matches), 'm_none'].map(matchId => matchScores(tn, viewer, matchId, now)),
    // The results while it is played and a month on, when it is over: on a phone with room for the rounds' columns and
    // on one without, a page of the table at a time and the whole of it; and what sharing them says.
    results: [now, now + 30 * 24 * HOUR].map(when => [
      [390, 320].map(width => [2, undefined].map(limit => resultsPage(tn, { viewer, now: when, width, limit, ...words }))),
      resultsShare(tn, 'https://ubgolf.club', { now: when, t }),
    ]),
  };
}

/** Everything in what a model hands over, down to its words and numbers. */
function leaves(v: unknown, path: string, into: (path: string, leaf: unknown) => void): void {
  if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${path}[${i}]`, into));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${path}.${k}`, into);
  else into(path, v);
}

// ---- Known by the key it is kept under ----

test('the tournaments of the place: each one that is a tournament, known by the key it is kept under', () => {
  const got = tournamentsOf({ tn_open: OPEN(), tn_cup: CUP(), tn_else: { ...SAVED(), id: 'tn_other_name' } });
  assert.deepEqual(got.map(tn => [tn.id, tn.name]), [['tn_open', 'UB Open 2026'], ['tn_cup', 'M Cup 2026'], ['tn_else', 'Autumn Classic 2025']],
    'whatever a record says of itself, the address its page is asked for by is its key');
  assert.equal(tournamentOf('tn_else', { ...SAVED(), id: 'tn_other_name' })?.id, 'tn_else');
});

test('what is no tournament is not one of them: a record with no id of its own, a deleted one, what is no record', () => {
  const leftOver = { sp: { scores: { u_gan: { 1: { 5: 4 } } } } };   // a stroke written after its tournament was deleted
  const place = {
    tn_open: OPEN(), tn_left: leftOver, tn_gone: { ...OPEN(), status: 'deleted' }, tn_noid: { ...OPEN(), id: '' }, tn_numid: { ...OPEN(), id: 7 },
    tn_word: 'x', tn_no: 5, tn_yes: true, tn_list: [OPEN()], tn_none: null,
  };
  assert.deepEqual(tournamentsOf(place).map(tn => tn.id), ['tn_open']);
  for (const [key, record] of Object.entries(place)) {
    assert.equal(tournamentOf(key, record) === null, key !== 'tn_open', key);
  }
});

test('a name every object answers to is nobody’s key: what is kept under one is no tournament', () => {
  const place = withEntry('__proto__', OPEN(), { constructor: OPEN(), toString: OPEN(), tn_open: OPEN() });
  assert.deepEqual(tournamentsOf(place).map(tn => tn.id), ['tn_open']);
  for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '']) assert.equal(tournamentOf(key, OPEN()), null, key);
});

test('a place that keeps no tournaments by key holds none', () => {
  for (const data of [null, undefined, '', 'x', 0, 5, true, [], [OPEN()]]) assert.deepEqual(tournamentsOf(data), [], JSON.stringify(data));
  assert.deepEqual(tournamentsOf({}), []);
});

// ---- Read soundly ----

test('a screen is handed a copy read soundly, and the record is left as it was', () => {
  const freeze = (v: unknown): unknown => {
    if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
    return v;
  };
  const record = OPEN();
  const before = JSON.stringify(record);
  freeze(record);
  const tn = tournamentOf('tn_open', record);
  assert.ok(tn);
  assert.equal(JSON.stringify(record), before);
  assert.notEqual(tn.sp, record.sp);
  // The log of who entered what is not handed on: no screen reads it.
  assert.equal('audit' in (tn.sp as Rec), false);
  assert.equal('audit' in (tournamentOf('tn_cup', CUP())?.mp as Rec), false);
  // Apart from that log, a record that holds what it should is handed on as it is.
  const { audit: _, ...sp } = record.sp as Rec;
  assert.deepEqual(tn, { ...record, sp });
});

test('what a place should not hold is not handed on: the screens read the record as though it were not there', () => {
  const bad = OPEN();
  const sp = bad.sp as { players: Record<string, Rec>; scores: Record<string, Record<number, Rec>>; groups: Record<number, Record<string, Rec>> };
  bad.rounds = 1e9;                                 // a rule goes round once for each
  bad.par = NO_WORD();
  bad.cutSize = -2;
  sp.scores.u_gan[2][2] = NO_WORD();                // a hole that cannot be turned into a number
  sp.scores.u_gan[2][19] = 4;                       // a hole no course has
  sp.players.u_enkh.hcp = [20];
  sp.players.u_tem.name = { first: 'Дорж' };
  sp.groups[1].g_1_a.teeTime = 800;
  Object.defineProperty(sp.players, 'constructor', { value: { name: 'Nobody' }, enumerable: true, writable: true, configurable: true });

  const mended = OPEN();
  const m = mended.sp as typeof sp;
  delete mended.rounds;
  delete mended.par;
  delete mended.cutSize;
  delete m.scores.u_gan[2][2];
  delete m.players.u_enkh.hcp;
  delete m.players.u_tem.name;
  delete m.groups[1].g_1_a.teeTime;

  assert.deepEqual(tournamentOf('tn_open', bad), tournamentOf('tn_open', mended));
  setLang('mn');
  for (const viewer of [GAN, ADMIN, null]) {
    assert.deepEqual(everyScreen(tournamentOf('tn_open', bad) as Tournament, viewer, OPEN_NOW), everyScreen(mended as Tournament, viewer, OPEN_NOW));
  }
});

// ---- One place wrong, and no screen stops ----

const JUNK: (() => unknown)[] = [
  () => null, () => 0, () => -1, () => 2.5, () => 1e9, () => true, () => 'x', () => '', () => [], () => ['x', 5], () => ({}), () => ({ x: 1 }), NO_WORD,
];
function places(v: unknown, path: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  if (path.length) out.push(path);
  if (Array.isArray(v)) v.forEach((x, i) => places(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) places(x, [...path, k], out);
  return out;
}
const at = (root: unknown, path: (string | number)[]) => path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)[k], root);
/** What a screen must never be handed in a word. */
const NO_SUCH_WORD = /\[object|undefined|null|NaN|Infinity/;

test('a record with any one place wrong stops no screen, and no screen is handed what is no word or number', () => {
  setLang('mn');
  const bases: [string, () => Rec, number][] = [['stroke play', OPEN, OPEN_NOW], ['a saved board', SAVED, SAVED_NOW], ['a cup', CUP, CUP_NOW]];
  let tried = 0;
  const attempt = (name: string, key: string, record: Rec, now: number, what: string) => {
    let tn: Tournament | null = null;
    assert.doesNotThrow(() => { tn = tournamentOf(key, record); }, `${name}, reading it: ${what}`);
    // With no id of its own left, it is no tournament.
    if (typeof record.id !== 'string' || record.id === '') { assert.equal(tn, null, what); return; }
    assert.notEqual(tn, null, `${name}: a record with one place wrong is still a tournament (${what})`);
    const viewer = tried % 2 ? GAN : ADMIN;
    let screens: unknown;
    assert.doesNotThrow(() => { screens = everyScreen(tn as unknown as Tournament, viewer, now); }, `${name}: ${what}`);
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
        (at(bad, path.slice(0, -1)) as Record<string | number, unknown>)[path[path.length - 1]] = junk();
        attempt(name, key, bad, now, `${path.join('.')} = ${String(junk).slice(6, 40)}`);
      }
    }
    // An entry under a name every object answers to, in each place that keeps entries.
    for (const path of [[], ...places(base)]) {
      const held = at(base, path);
      if (!held || typeof held !== 'object' || Array.isArray(held)) continue;
      for (const entry of ['constructor', '__proto__', 'toString']) {
        const bad = make();
        Object.defineProperty(at(bad, path), entry, { value: NO_WORD(), enumerable: true, writable: true, configurable: true });
        attempt(name, key, bad, now, `${path.join('.') || 'the record'} has an entry under «${entry}»`);
      }
    }
  }
  assert.ok(tried > 3000, `${tried} records were tried`);
  // Nothing was written onto what every object is made from.
  assert.deepEqual(Object.keys(Object.prototype), []);
});
