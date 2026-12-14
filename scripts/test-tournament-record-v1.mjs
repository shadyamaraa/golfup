// src/tournament-record.js — a tournament's record as the app reads it: a
// copy in which each place the rules read holds the kind of thing it should,
// or is not there. This file holds it to three things. A record that holds
// what it should comes back equal to what went in. Whatever one place holds
// that it should not, every rule says of the record what it says of it with
// that place taken out. And any record at all, read this way, can be handed
// to every rule: none stops, none is kept busy, and nothing is left where it
// does not belong. Nothing here reads a database.
//
// The rules asked are the ones the pages stand on (strokeplay.js,
// tournament-sheet.js, matchplay.js, tournament-results.js) and the two
// pages that can be drawn without a browser (the Флайтууд tab and the Match
// Center). Those pull in i18n.js and store.js, which read localStorage when
// they are imported, so a stub stands in for the browser first.

globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
globalThis.document = { querySelector: () => null };

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  soundTournament, MOST_ROUNDS, MOST_STROKES, MOST_HCP, MOST_FIELD, MOST_RATING, MOST_NUMBER, MOST_KEY_LETTERS, LAST_MOMENT,
} from '../src/tournament-record.js';
import { MOST_NAME_LETTERS } from '../src/record-kinds.js';
import { soundMp, MOST_LETTERS, MOST_A_SIDE } from '../src/match-record.js';
import {
  SP_HOLES, spActive, spEntries, spFieldComplete, spFlightCards, spGroupList, spLiveStandings, spPlayerCard,
  spPlayerStats, teamMemberIds, spHasHcp, spTeams, spTodayRound, spScoredRemovals, spFlightGrid, spPlayerGroup,
  tnHigherWins, tnScoring, tnPars, tnIsTeam, tnHasDivisions, tnTeeFor,
} from '../src/strokeplay.js';
import { rankByDivision, rankEntries, winners, activeRound, totalThrough } from '../src/tournament-sheet.js';
import {
  HALVED, tnKind, tnRoster, tnRosterCount, teamTotals, sessionTotals, mpSchedule, mpNextMatch, matchOpensAt, matchLocked,
  participation, playerStats, pairStats, tournamentComplete, mpOutcome, mpScoredRemovals, matchState, matchPoints,
  holeTimeline, matchAllowance, matchHoleStrokes, sortMatchesForDisplay, lineupIssues,
} from '../src/matchplay.js';
import {
  GAN, FIELD, card, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET, CUP, CUP_LIVE, CUP_PLAYING_OFF, DRAW, ZOO, holes, SESSIONS,
  PLAYOFF_SESSION, PLAYOFF, day, HOUR,
} from './tournament-zoo.mjs';

const { tnResultModel, playerShareModel } = await import('../src/tournament-results.js');
const { renderSpFlights } = await import('../src/strokeplay-flights.js');
const { renderMatchCenter } = await import('../src/matchplay-view.js');

// ---- The records ----

const clone = (v) => JSON.parse(JSON.stringify(v));
// A place made to hold an entry under any name at all, as a record handed
// over by a database can.
const withEntry = (key, value, rest = {}) =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NO_WORD = () => withEntry('toString', 1);   // a map that cannot be turned into a word or a number

// Put a draw on a record the way V1's save does: the flights of each round,
// and on every player who stands in one — a team's members with their team —
// the pointer to it.
function drawn(tn, groups) {
  const players = { ...tn.sp.players };
  for (const [round, flightsOf] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(flightsOf)) {
      for (const pid of Object.keys(g?.players || {})) {
        for (const who of [pid, ...teamMemberIds(players[pid])]) {
          if (players[who]) players[who] = { ...players[who], groups: { ...players[who].groups, [round]: gid } };
        }
      }
    }
  }
  return { ...tn, sp: { ...tn.sp, players, groups } };
}
const TWO = () => ({
  1: {
    g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
    g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } },
  },
  2: {
    g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
    g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } },
  },
});
const TEAMS = () => ({ 1: { g1: { number: 1, teeTime: '08:00', startHole: 1, players: { 'u_gan+u_tem': true, 'u_enkh+u_smith': true } } } });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// Stroke play with a bit of everything a record carries: two rounds drawn,
// divisions, a cut, tees, partners, a guide.
const EVERYTHING = () => ({
  city: 'Улаанбаатар', description: 'Хоёр өдрийн тэмцээн.', logo: PNG, hashtag: '#UBOpen', updatedAt: day('2026-08-22') + 9 * HOUR,
  maxPlayers: 80, currentRound: 2, tee: 'blue', rating: 71.4, slope: 128, womenTee: 'red', womenRating: 70.1, womenSlope: 121,
  spDivisions: 'gender', cutAfterRound: 1, cutSize: 2,
  sponsors: [{ name: 'Sponsor', logo: PNG, link: 'https://example.mn' }, { name: 'Other' }],
  guide: { text: 'Дүрэм', image: PNG },
});
const RICH = (extra = {}) => drawn(OPEN({ ...EVERYTHING(), ...extra }), TWO());
const PLAIN = (extra = {}) => drawn(OPEN(extra), TWO());
const SCRAMBLE_DRAWN = () => drawn(SCRAMBLE(), TEAMS());
const FOURBALL_DRAWN = () => drawn(FOURBALL(), TEAMS());

// The same kinds of record with few of each thing in them — a card of three
// holes, a round of one flight — so that every place of one can be made to
// hold every kind of thing.
const SMALL = () => drawn(OPEN({
  ...EVERYTHING(),
  scores: { u_gan: { 1: card(-1, 3), 2: card(0, 2) }, u_tem: { 1: card(1, 3) }, p_guest: { 1: card(0, 2) } },
}), {
  1: { g_1_a: { number: 1, teeTime: '08:00', startHole: 10, players: { u_gan: true, u_tem: true } } },
  2: { g_2_a: { number: 'A', teeTime: '09:00', players: { u_gan: true, p_guest: true } } },
});
const withCards = (tn, scores) => ({ ...tn, sp: { ...tn.sp, scores } });
const SMALL_TEAMS = () => drawn(withCards(SCRAMBLE(), { 'u_gan+u_tem': { 1: card(-1, 3) } }), TEAMS());
const SMALL_PAIRS = () => drawn(withCards(FOURBALL(), { u_gan: { 1: card(-1, 3) }, u_tem: { 1: card(1, 2) }, u_smith: { 1: card(0, 1) } }), TEAMS());
const SMALL_CUP = () => CUP([['s1', holes('a', 'b')], ['sPo', holes(HALVED), PLAYOFF]], { sessions: { s1: SESSIONS().s1, sPo: PLAYOFF_SESSION() } });

const NOW = day('2026-08-22') + 10 * HOUR;
const ADMIN = { id: 'u_adm', role: 'admin' };
const READERS = [null, GAN, ADMIN];

// ---- What the rules say of a record ----

const own = (v) => (v && typeof v === 'object' ? Object.keys(v) : []);
const hostStub = () => ({ innerHTML: '', querySelectorAll: () => [] });
/** The board as the tournament's page works it out: the app's own cards, or the lines the record was saved with. */
function boards(tn, metric = 'gross') {
  const entries = spActive(tn) ? spEntries(tn, metric) : tn?.entries;
  const ranked = rankByDivision(entries, { cutAfterRound: tn?.cutAfterRound, cutSize: tn?.cutSize, higherWins: tnHigherWins(tn) });
  return ranked.map(b => [b.division, b.entries, winners(b.entries), activeRound(b.entries, tn?.currentRound),
    b.entries.map(e => [1, 2, 3].map(upto => totalThrough(e, upto)))]);
}
/** Everything the tournament pages' rules say of a record to a reader. */
function asked(tn, viewer, now = NOW) {
  const clock = Date.now;
  Date.now = () => now;
  try {
    const pids = [...own(tn?.sp?.players), 'u_nobody'];
    const gids = [];
    for (const r of own(tn?.sp?.groups)) for (const g of own(tn.sp.groups[r])) gids.push([Number(r), g]);
    gids.push([1, 'g_none']);
    const mp = tn?.mp;
    const matches = Object.values(mp?.matches || {});
    const sis = { 1: 7, 2: 3, 3: 15 };
    const flightsPage = hostStub();
    renderSpFlights(flightsPage, tn, { user: viewer });
    const matchCenter = hostStub();
    renderMatchCenter(matchCenter, tn, { user: viewer, userId: viewer?.id });
    return {
      kind: [tnKind(tn), own(tnRoster(tn)), tnRosterCount(tn), tnScoring(tn), tnHigherWins(tn), tnIsTeam(tn), tnHasDivisions(tn), tnPars(tn),
        tnTeeFor(tn, 'male'), tnTeeFor(tn, 'female')],
      board: ['gross', 'net'].map(metric => boards(tn, metric)),
      saved: [rankEntries(Array.isArray(tn?.entries) ? tn.entries : [], { cutAfterRound: tn?.cutAfterRound, cutSize: tn?.cutSize }), activeRound(tn?.entries, tn?.currentRound)],
      field: [spActive(tn), spHasHcp(tn), spTeams(tn), spFieldComplete(tn), spFlightCards(tn), spLiveStandings(tn, pids), spScoredRemovals(tn, pids),
        spTodayRound(tn, 1, '2026-08-22'), [1, 2, 3].map(r => spGroupList(tn, r))],
      flights: [flightsPage.innerHTML, gids.map(([r, g]) => spFlightGrid(tn, r, g))],
      cards: pids.map(pid => [1, 2, 3].map(r => [spPlayerCard(tn, pid, r), spPlayerGroup(tn?.sp?.players || {}, pid, r)])
        .concat([spPlayerStats(tn, pid, null), spPlayerStats(tn, pid, 1)])),
      match: mp ? [
        matchCenter.innerHTML, teamTotals(matches), sessionTotals(matches), mpSchedule(mp), mpNextMatch(mp, viewer?.id, { startDate: tn.startDate }),
        participation(mp.roster || {}, matches), playerStats(mp), pairStats(mp), tournamentComplete(mp), mpOutcome(mp),
        mpScoredRemovals(mp, own(mp.roster)), sortMatchesForDisplay(matches, mp.sessions || {}).map(m => m?.id),
        own(mp.sessions).map(sid => lineupIssues(matches.filter(m => m?.sessionId === sid), mp.roster || {})),
        matches.map(m => [matchState(m), matchPoints(m), holeTimeline(m), matchAllowance(mp, m), [1, 2, 3].map(h => matchHoleStrokes(mp, m, h, sis)),
          matchOpensAt(tn, m), matchLocked(tn, m, viewer, now)]),
      ] : [matchCenter.innerHTML],
      // The results, as the tournament stands and as they would read with it closed.
      results: ['live', 'final'].map(state => [
        ['gross', 'net'].map(metric => tnResultModel(tn, { state, metric })),
        pids.map(pid => playerShareModel(tn, pid, { state })),
      ]),
    };
  } finally {
    Date.now = clock;
  }
}
// Some rules hand back a part of the record as it holds it — a match, a roster entry — and the database hands
// what is kept under numbers back as a map or as a list: written out, a match's holes and the flights a player
// stands in are the same either way.
const holesAlike = (key, v) => ((key === 'holes' || key === 'groups') && Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).filter(([, r]) => r !== null && r !== undefined)) : v);
/** The same, written out: two records the rules say the same of give the same words. */
const says = (tn, viewer, now = NOW) => JSON.stringify(asked(tn, viewer, now), holesAlike);

// ---- A record that holds what it should ----

const SOUND = [
  ...ZOO,
  ['stroke play with everything a record carries', RICH()],
  ['both rounds drawn', PLAIN()],
  ['both rounds drawn, every card in', PLAIN({ scores: ALL_IN() })],
  ['Stableford, drawn', PLAIN({ spScoring: 'stableford' })],
  ['a scramble, drawn', SCRAMBLE_DRAWN()],
  ['a fourball, drawn', FOURBALL_DRAWN()],
  ['a draw mended by hand', drawn(OPEN(), { 1: { g_zero: { number: 0, teeTime: '07:50', players: { u_gan: true, u_gone: true } }, g_bare: { players: { u_tem: true } }, g_word: { number: 'A', teeTime: '08:30', startHole: 10 } } })],
];

test('a record that holds what it should comes back equal to what went in, and is not the record itself', () => {
  for (const [name, tn] of SOUND) {
    const before = JSON.stringify(tn);
    const read = soundTournament(tn);
    assert.deepEqual(read, tn, name);
    assert.notEqual(read, tn, name);
    if (tn.sp) assert.notEqual(read.sp, tn.sp, name);
    assert.equal(JSON.stringify(tn), before, `${name}: the record handed in is as it was`);
    assert.deepEqual(soundTournament(read), read, `${name}: read twice, it is what it was read once`);
  }
});

// The database keeps a list as a map of its places, and hands a map back as
// a list when its keys are whole numbers that mostly follow on: a card's
// rounds and holes, a round's flights, a player's flight by round.
function asHandedBack(v) {
  if (!v || typeof v !== 'object') return v;
  const keys = Object.keys(v);
  const out = Array.isArray(v) ? v.map(asHandedBack) : Object.fromEntries(keys.map(k => [k, asHandedBack(v[k])]));
  if (Array.isArray(v) || !keys.length || !keys.every(k => /^(0|[1-9]\d*)$/.test(k))) return out;
  const most = Math.max(...keys.map(Number));
  if (most >= 2 * keys.length) return out;
  const asList = [];
  for (const k of keys) asList[k] = out[k];
  return asList;
}

test('a record as the database hands it back — a card’s rounds and holes as lists — reads the same', () => {
  for (const [name, tn] of SOUND) {
    const handed = asHandedBack(tn);
    const read = soundTournament(handed);
    assert.deepEqual(read, handed, name);
    for (const viewer of READERS) assert.equal(says(read, viewer), says(tn, viewer), `${name}, read by ${viewer?.id || 'a visitor'}`);
  }
  const handed = asHandedBack(PLAIN());
  assert.equal(Array.isArray(handed.sp.scores.u_gan), true, 'the rounds of a card come back as a list');
  assert.equal(Array.isArray(handed.sp.scores.u_gan[1]), true, 'and so do its holes');
  assert.equal(Array.isArray(handed.sp.groups), true, 'and the rounds of the draw');
  assert.equal(0 in handed.sp.scores.u_gan[1], false, 'with a gap where there is no hole 0');
});

test('the log of who entered what is left out, and nothing else', () => {
  const tn = PLAIN();
  tn.sp.audit = { a1: { at: 1, by: 'u_gan', pid: 'u_gan', round: 1, hole: 1, value: 4, prev: null } };
  const cup = CUP_LIVE();
  cup.mp.audit = { a1: { at: 1, by: 'u_gan', matchId: 'm1', hole: 1, value: 'a', prev: null } };
  assert.deepEqual(soundTournament(tn), PLAIN());
  assert.deepEqual(soundTournament(cup), CUP_LIVE());
  assert.equal(Object.hasOwn(tn.sp, 'audit') && Object.hasOwn(cup.mp, 'audit'), true, 'the records handed in keep theirs');
  // Whatever the log holds, it is not read.
  tn.sp.audit = NO_WORD();
  assert.deepEqual(soundTournament(tn), PLAIN());
});

test('asked for, the log is carried along as the copy made it, and the rest reads the same', () => {
  const line = { at: 1, by: 'u_gan', pid: 'u_gan', round: 1, hole: 1, value: 4, prev: null };
  const tn = PLAIN();
  tn.sp.audit = { a1: line, a2: withEntry('toString', 1, { at: 2 }), a3: NO_WORD() };
  const cup = CUP_LIVE();
  cup.mp.audit = { a1: { at: 1, by: 'u_gan', matchId: 'm1', hole: 1, value: 'a', prev: null } };
  const read = soundTournament(tn, { log: true });
  assert.deepEqual(read.sp.audit, { a1: line, a2: { at: 2 }, a3: {} });
  assert.notEqual(read.sp.audit.a1, line);
  assert.deepEqual({ ...read, sp: (({ audit: _, ...rest }) => rest)(read.sp) }, PLAIN());
  assert.deepEqual(soundTournament(cup, { log: true }), cup);
  for (const viewer of READERS) assert.equal(says(read, viewer), says(PLAIN(), viewer));
  // A record with no log has none made up.
  assert.deepEqual(soundTournament(PLAIN(), { log: true }), PLAIN());
});

test('what is no record is none', () => {
  for (const v of [null, undefined, '', 'x', 0, 5, true, [], [OPEN()], () => OPEN()]) assert.equal(soundTournament(v), null);
  assert.deepEqual(soundTournament({}), {});
});

// What a record answers with to a name is not always what it holds: a child
// kept under `__proto__` is handed over as what the record inherits from.
test('what a record only answers with, and does not hold, is not the record’s: stroke play, match play, the lines of a board', () => {
  const held = { id: 'tn_ghost', name: 'Own', format: 'stroke' };
  const ghost = Object.setPrototypeOf({ ...held }, { sp: PLAIN().sp, mp: CUP_LIVE().mp, entries: SHEET().entries, city: 'Улаанбаатар', rounds: 3 });
  assert.equal(spActive(ghost), true, 'as it is handed over, it answers with a roster');
  assert.equal(ghost.mp.matches !== undefined && Array.isArray(ghost.entries), true, 'and with matches, and with a board');
  assert.deepEqual(soundTournament(ghost), held);
  // The same of a part: a log stroke play only answers with is none to leave out of what it holds.
  const sp = Object.setPrototypeOf({ ...PLAIN().sp }, { audit: { a1: { at: 1 } }, extra: 1 });
  assert.deepEqual(soundTournament({ ...PLAIN(), sp }), PLAIN());
});

// ---- The places a rule reads, each held to its kind ----

/** What is left of `place` in the record once it is read: `at` picks the place out. */
const kept = (make, put, at) => { const tn = make(); put(tn); return at(soundTournament(tn)); };

test('the numbers a rule goes round by have an end: rounds and the cut are small whole numbers, or the record does not say', () => {
  assert.equal(MOST_ROUNDS, 9);
  assert.equal(MOST_FIELD, 9999);
  for (const key of ['rounds', 'currentRound', 'cutAfterRound']) {
    for (const v of [1, 2, MOST_ROUNDS, '2', ' 3 ', '02']) assert.equal(kept(OPEN, (tn) => { tn[key] = v; }, tn => tn[key]), v, `${key}: ${JSON.stringify(v)}`);
    for (const v of [0, -1, 2.5, MOST_ROUNDS + 1, 1e9, 1e21, '1e3', '0x2', 'two', '', true, [2], { 0: 2 }, NO_WORD()]) {
      assert.equal(kept(OPEN, (tn) => { tn[key] = v; }, tn => key in tn), false, `${key}: ${JSON.stringify(v)}`);
    }
  }
  for (const v of [1, 60, MOST_FIELD, '60']) assert.equal(kept(OPEN, (tn) => { tn.cutSize = v; }, tn => tn.cutSize), v);
  for (const v of [0, -1, 2.5, MOST_FIELD + 1, 1e9, 'x', '+60', true, [], {}]) assert.equal(kept(OPEN, (tn) => { tn.cutSize = v; }, tn => 'cutSize' in tn), false, JSON.stringify(v));

  // A record that says a thousand million rounds is read as one that does not say: one round.
  const endless = soundTournament(OPEN({ rounds: 1e9, currentRound: 1e9 }));
  assert.equal('rounds' in endless, false);
  assert.equal(spEntries(endless)[0].rounds.length, 1);
  assert.equal(spPlayerStats(endless, 'u_gan').rounds.length, 1);
  // A cut that keeps a part of a place, or fewer than none, is no cut: the board is the board without one.
  for (const cutSize of [-1, 2.5, 0]) {
    const tn = soundTournament(OPEN({ cutAfterRound: 1, cutSize }));
    assert.equal(JSON.stringify(boards(tn)), JSON.stringify(boards(OPEN({ cutAfterRound: 1 }))), String(cutSize));
  }
});

test('a place read as a word holds a word, and a number the record says of itself is one it can be — or is not there', () => {
  const WORDS = ['id', 'name', 'format', 'status', 'startDate', 'endDate', 'venue', 'city', 'course', 'tee', 'womenTee',
    'spScoring', 'spDivisions', 'spTeamRank', 'description', 'logo', 'hashtag'];
  // A name is held to MOST_NAME_LETTERS letters, a day to MOST_LETTERS: a longer one is none.
  const MOST = { name: MOST_NAME_LETTERS, startDate: MOST_LETTERS, endDate: MOST_LETTERS };
  for (const key of WORDS) {
    const most = MOST[key] ?? 5000;
    for (const v of ['', 'x', 'x'.repeat(most)]) assert.equal(kept(RICH, (tn) => { tn[key] = v; }, tn => tn[key]), v, key);
    const over = key in MOST ? ['x'.repeat(most + 1)] : [];
    for (const v of [0, 5, true, false, ['x'], { mn: 'x' }, NO_WORD(), ...over]) assert.equal(kept(RICH, (tn) => { tn[key] = v; }, tn => key in tn), false, `${key}: ${JSON.stringify(v).slice(0, 40)}`);
  }
  const table = (key, yes, no) => {
    for (const v of yes) assert.equal(kept(RICH, (tn) => { tn[key] = v; }, tn => tn[key]), v, `${key}: ${JSON.stringify(v)}`);
    for (const v of no) assert.equal(kept(RICH, (tn) => { tn[key] = v; }, tn => key in tn), false, `${key}: ${JSON.stringify(v)}`);
  };
  const NO_NUMBER = ['', 'x', '1e2', '+72', '0x48', '72 strokes', '9'.repeat(400), true, [72], { n: 72 }, NO_WORD()];
  // What a course says of itself — its par, a tee's rating and slope: above nought, and below two hundred.
  assert.equal(MOST_RATING, 199);
  for (const key of ['par', 'rating', 'slope', 'womenRating', 'womenSlope']) {
    table(key, [1, 72, 71.4, 0.5, MOST_RATING, '72', '71.4', ' 72 '], [0, -3, '-3', '0', MOST_RATING + 0.5, 1e9, 1e308, ...NO_NUMBER]);
  }
  // The most that may enter, and how many make a team: counts.
  table('maxPlayers', [1, 80, MOST_FIELD, '80'], [0, -1, 80.5, MOST_FIELD + 1, 1e9, ...NO_NUMBER]);
  table('spTeamSize', [1, 2, 4, '2'], [0, 5, 2.5, 1e9, ...NO_NUMBER]);
  // When it was last changed: a moment a date can say.
  assert.equal(LAST_MOMENT, 8.64e15);
  assert.equal(Number.isNaN(new Date(LAST_MOMENT).getTime()), false);
  assert.equal(Number.isNaN(new Date(LAST_MOMENT + 1).getTime()), true);
  table('updatedAt', [1, 1787000000000, LAST_MOMENT, '1787000000000'], [0, -1, LAST_MOMENT + 1, 1e21, 1e308, ...NO_NUMBER]);
  // What is neither is the record's own business: left as it was.
  assert.deepEqual(kept(RICH, (tn) => { tn.somethingElse = { a: [1, 'x'] }; tn.registerOpen = 'yes'; }, tn => [tn.somethingElse, tn.registerOpen]), [{ a: [1, 'x'] }, 'yes']);
  // A first day that is no word is no first day.
  assert.deepEqual(kept(OPEN, (tn) => { tn.startDate = 20260821; tn.endDate = { d: 1 }; }, tn => ['startDate' in tn, 'endDate' in tn]), [false, false]);
  // A par no course has is no par: a course with no card of its own is scored against 72, as one that does not say.
  const bare = (par) => {
    const tn = OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN(), par });
    if (par === undefined) delete tn.par;
    return tn;
  };
  for (const par of [0, -72, 200, 1e9, 1e308]) {
    for (const viewer of READERS) assert.equal(says(soundTournament(bare(par)), viewer), says(bare(), viewer), String(par));
  }
  assert.notEqual(says(soundTournament(bare(70)), null), says(bare(), null), 'and a par one has is read');
});

test('a card is strokes under the holes 1 … 18 of the rounds 1 … MOST_ROUNDS; anything else on it is not read', () => {
  assert.equal(MOST_STROKES, 99);
  const holes = (v) => kept(OPEN, (tn) => { tn.sp.scores.u_gan[1] = v; }, tn => tn.sp.scores.u_gan[1]);
  // A stroke count: a whole number from 1 to MOST_STROKES, as a number or written out.
  for (const v of [1, 4, 19, MOST_STROKES, '4', '04', ' 5 ']) assert.deepEqual(holes({ 1: v, 2: 4 }), { 1: v, 2: 4 }, JSON.stringify(v));
  for (const v of [0, -1, 4.5, MOST_STROKES + 1, 1e9, '', 'x', '4.5', '1e1', true, false, [4], { 0: 4 }, NO_WORD()]) {
    assert.deepEqual(holes({ 1: v, 2: 4 }), { 2: 4 }, JSON.stringify(v));
  }
  // A hole: 1 … 18, written the one way a number is.
  assert.deepEqual(holes({ 0: 3, 1: 4, 18: 5, 19: 4, 20: 4, x: 4, '01': 4, '1.5': 4, '-1': 4, ' 2': 4 }), { 1: 4, 18: 5 });
  assert.equal(SP_HOLES, 18);
  // A round the same, 1 … MOST_ROUNDS, and what it holds a card's holes: a map or a list.
  const rounds = (v) => kept(OPEN, (tn) => { tn.sp.scores.u_gan = v; }, tn => tn.sp.scores.u_gan);
  assert.deepEqual(rounds({ 0: card(0), 1: card(0), [MOST_ROUNDS]: card(1), [MOST_ROUNDS + 1]: card(0), x: card(0), '01': card(0) }), { 1: card(0), [MOST_ROUNDS]: card(1) });
  assert.deepEqual(rounds({ 1: 'ab', 2: 5, 3: true, 4: card(0, 3) }), { 4: card(0, 3) });
  assert.deepEqual(Object.entries(rounds({ 1: [null, 4, 5, 3] })[1]), [['1', 4], ['2', 5], ['3', 3]], 'a list of holes keeps the holes 1 and on, and not a hole 0');
  assert.deepEqual(Object.entries(rounds({ 2: [4, 4, 'x', 5] })[2]), [['1', 4], ['3', 5]]);
  // What is no card at all — and a card under what is no key — is nobody's.
  assert.equal(MOST_KEY_LETTERS, 768);
  const scores = (put) => kept(OPEN, put, tn => tn.sp.scores);
  for (const v of ['x', 5, true]) assert.equal('u_gan' in scores((tn) => { tn.sp.scores.u_gan = v; }), false, JSON.stringify(v));
  assert.deepEqual(Object.keys(scores((tn) => { tn.sp.scores = { ['k'.repeat(MOST_KEY_LETTERS + 1)]: { 1: card(0) }, ['k'.repeat(MOST_KEY_LETTERS)]: { 1: card(0) }, u_gan: { 1: card(0) } }; })),
    ['k'.repeat(MOST_KEY_LETTERS), 'u_gan']);
  for (const v of ['x', 5, true, ['x'], [card(0)]]) assert.equal(kept(OPEN, (tn) => { tn.sp.scores = v; }, tn => 'scores' in tn.sp), false, JSON.stringify(v));
});

test('a hole that holds what is no stroke count is a hole not played: the board, the flights and the card say so', () => {
  for (const wrong of [0, 4.5, 150, 'x', true, [4], { strokes: 4 }, NO_WORD()]) {
    const bad = PLAIN();
    const mended = PLAIN();
    bad.sp.scores.u_gan[2][5] = wrong;
    delete mended.sp.scores.u_gan[2][5];
    for (const viewer of READERS) assert.equal(says(soundTournament(bad), viewer), says(mended, viewer), JSON.stringify(wrong));
  }
  // And one kept under a hole the course does not have is no hole at all.
  const bad = PLAIN();
  bad.sp.scores.u_gan[2][19] = 4;
  bad.sp.scores.u_gan[2][0] = 4;
  bad.sp.scores.u_gan[2].x = 4;
  assert.equal(says(soundTournament(bad), GAN), says(PLAIN(), GAN));
  assert.notEqual(JSON.stringify(spEntries(bad)), JSON.stringify(spEntries(PLAIN())), 'which the board, handed the record as it is, counts');
});

test('the roster: an entry that is no record is nobody, and each thing an entry says is held to its kind', () => {
  assert.equal(MOST_HCP, 99);
  const players = (put) => kept(PLAIN, put, tn => tn.sp.players);
  assert.deepEqual(Object.keys(players((tn) => { Object.assign(tn.sp.players, { u_w: 'x', u_x: 5, u_y: true, u_z: ['a'], u_ok: {} }); })),
    ['u_gan', 'u_tem', 'u_enkh', 'p_guest', 'u_ok']);
  // And one under what is no key — none at all, or one longer than any — is nobody either.
  assert.deepEqual(Object.keys(players((tn) => { Object.assign(tn.sp.players, { '': { name: 'A' }, ['k'.repeat(MOST_KEY_LETTERS + 1)]: { name: 'B' }, ['k'.repeat(MOST_KEY_LETTERS)]: { name: 'C' } }); })),
    ['u_gan', 'u_tem', 'u_enkh', 'p_guest', 'k'.repeat(MOST_KEY_LETTERS)]);
  const entry = (key, v) => players((tn) => { tn.sp.players.u_gan[key] = v; }).u_gan;
  for (const key of ['name', 'status', 'kind', 'division']) {
    for (const v of ['', 'x']) assert.equal(entry(key, v)[key], v, key);
    for (const v of [5, true, ['x'], { mn: 'x' }, NO_WORD()]) assert.equal(key in entry(key, v), false, `${key}: ${JSON.stringify(v)}`);
  }
  for (const v of [0, 8, -2, 54, 7.5, MOST_HCP, -MOST_HCP, '12', '-2', ' 7.5 ']) assert.equal(entry('hcp', v).hcp, v);
  for (const v of [MOST_HCP + 1, -100, 1e9, 1e308, '', 'x', '1e1', '+8', '0x8', '8 strokes', '9'.repeat(400), true, [5], { n: 5 }, NO_WORD()]) {
    assert.equal('hcp' in entry('hcp', v), false, JSON.stringify(v));
  }
  for (const v of ['u_gan', 'k'.repeat(MOST_KEY_LETTERS)]) assert.equal(entry('userId', v).userId, v);
  for (const v of ['', 'constructor', '__proto__', 'toString', 'k'.repeat(MOST_KEY_LETTERS + 1), 5, true, ['u_gan'], {}]) assert.equal('userId' in entry('userId', v), false, JSON.stringify(v));
  // A team's members are the keys of a map, four of them at most.
  assert.deepEqual(entry('members', { u_gan: true, u_tem: 1, ['k'.repeat(MOST_KEY_LETTERS + 1)]: true }).members, { u_gan: true, u_tem: 1 });
  assert.equal(MOST_A_SIDE, 4);
  assert.deepEqual(Object.keys(entry('members', { u_a: true, u_b: true, u_c: true, u_d: true }).members), ['u_a', 'u_b', 'u_c', 'u_d']);
  assert.deepEqual(Object.keys(entry('members', { u_a: true, '': true, u_b: true, u_c: true, u_d: true, u_e: true, u_f: true }).members), ['u_a', 'u_b', 'u_c', 'u_d'],
    'a fifth is not read, nor a three-thousandth');
  for (const v of ['u_gan', 5, true, ['u_gan', 'u_tem']]) assert.equal('members' in entry('members', v), false, JSON.stringify(v));
  // The flight an entry stands in, round by round: a key under a round's number.
  assert.deepEqual(entry('groups', { 0: 'g', 1: 'g_1_a', 2: 5, 3: { gid: 'g' }, 4: 'constructor', 5: '', [MOST_ROUNDS]: 'g_9', [MOST_ROUNDS + 1]: 'g', x: 'g' }).groups,
    { 1: 'g_1_a', [MOST_ROUNDS]: 'g_9' });
  assert.deepEqual(Object.entries(entry('groups', [null, 'g_1_a', 7, 'g_3']).groups), [['1', 'g_1_a'], ['3', 'g_3']]);
  for (const v of ['g_1_a', 5, true]) assert.equal('groups' in entry('groups', v), false, JSON.stringify(v));
  // A roster that is no map of entries is no roster: the tournament is not one scored in the app.
  for (const v of ['x', 5, true, ['u_gan'], [FIELD().u_gan]]) {
    const tn = soundTournament({ ...PLAIN(), sp: { ...PLAIN().sp, players: v } });
    assert.equal('players' in tn.sp, false, JSON.stringify(v));
    assert.equal(spActive(tn), false);
  }
  // And stroke play that is no record is none.
  for (const v of ['x', 5, true, [PLAIN().sp]]) assert.equal('sp' in soundTournament({ ...PLAIN(), sp: v }), false, JSON.stringify(v));
});

test('a name that is no word is no name: the line is called by its key, as one with no name is', () => {
  for (const wrong of [5, true, ['Ганболд'], { mn: 'Ганболд' }, NO_WORD()]) {
    const bad = PLAIN();
    const mended = PLAIN();
    bad.sp.players.u_gan.name = wrong;
    delete mended.sp.players.u_gan.name;
    for (const viewer of READERS) assert.equal(says(soundTournament(bad), viewer), says(mended, viewer), JSON.stringify(wrong));
  }
  assert.equal(spEntries(soundTournament({ ...PLAIN(), sp: { ...PLAIN().sp, players: { ...PLAIN().sp.players, u_gan: { name: 7 } } } }))
    .some(e => e.name === 'u_gan'), true);
});

test('the draw: a round’s flights by key, each with a number, a tee time, a start hole and its players', () => {
  const groups = (put) => kept(PLAIN, put, tn => tn.sp.groups);
  assert.deepEqual(Object.keys(groups((tn) => { Object.assign(tn.sp.groups, { 0: TWO()[1], [MOST_ROUNDS + 1]: TWO()[1], x: TWO()[1], 3: 'x', 4: 5, 5: ['g'], 6: [TWO()[1].g_1_a] }); })), ['1', '2'],
    'a round is one of 1 … MOST_ROUNDS, and its flights are kept by key');
  assert.deepEqual(Object.keys(groups((tn) => { tn.sp.groups = [null, TWO()[1], TWO()[2]]; })), ['1', '2'], 'the rounds themselves may come back as a list');
  assert.deepEqual(Object.keys(groups((tn) => { Object.assign(tn.sp.groups[1], { g_w: 'x', g_x: 5, g_y: true, g_z: ['a'], g_ok: {} }); })[1]), ['g_1_a', 'g_1_b', 'g_ok']);
  assert.deepEqual(Object.keys(groups((tn) => { Object.assign(tn.sp.groups[1], { '': TWO()[1].g_1_a, ['g'.repeat(MOST_KEY_LETTERS + 1)]: TWO()[1].g_1_a }); })[1]), ['g_1_a', 'g_1_b'],
    'and under a key');
  const flight = (key, v) => groups((tn) => { tn.sp.groups[1].g_1_a[key] = v; })[1].g_1_a;
  assert.equal(MOST_NUMBER, 9999);
  for (const v of [0, 1, 12, -1, 2.5, MOST_NUMBER, -MOST_NUMBER, '2', 'A', '']) assert.equal(flight('number', v).number, v);
  for (const v of [MOST_NUMBER + 1, -MOST_NUMBER - 1, 1e9, 1e308, true, [1], { n: 1 }, 'x'.repeat(MOST_LETTERS + 1), NO_WORD()]) {
    assert.equal('number' in flight('number', v), false, JSON.stringify(v));
  }
  for (const v of ['08:00', '', 'x'.repeat(MOST_LETTERS)]) assert.equal(flight('teeTime', v).teeTime, v);
  for (const v of [800, true, ['08:00'], { h: 8 }, 'x'.repeat(MOST_LETTERS + 1)]) assert.equal('teeTime' in flight('teeTime', v), false, JSON.stringify(v));
  for (const v of [1, 10, SP_HOLES, '10']) assert.equal(flight('startHole', v).startHole, v);
  for (const v of [0, -1, 2.5, SP_HOLES + 1, 'x', true, [10], {}]) assert.equal('startHole' in flight('startHole', v), false, JSON.stringify(v));
  assert.deepEqual(flight('players', { u_gan: true, u_gone: 1, ['k'.repeat(MOST_KEY_LETTERS + 1)]: true }).players, { u_gan: true, u_gone: 1 });
  // A flight is as many as the draw put in it: a team is four at most, a flight is not held to that.
  const six = { u_a: true, u_b: true, u_c: true, u_d: true, u_e: true, u_f: true };
  assert.deepEqual(flight('players', six).players, six);
  for (const v of ['u_gan', 5, true, ['u_gan', 'u_tem']]) assert.equal('players' in flight('players', v), false, JSON.stringify(v));
  for (const v of ['x', 5, true]) assert.equal(kept(PLAIN, (tn) => { tn.sp.groups = v; }, tn => 'groups' in tn.sp), false, JSON.stringify(v));
});

test('a flight a player is said to stand in, under a name every object answers to, is no flight', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const bad = PLAIN();
    const mended = PLAIN();
    bad.sp.players.u_gan.groups[2] = name;
    delete mended.sp.players.u_gan.groups[2];
    for (const viewer of READERS) assert.equal(says(soundTournament(bad), viewer), says(mended, viewer), name);
  }
});

test('the lines of a record from before scores were kept in the app: a list of records, each with a list of rounds', () => {
  const entries = (v) => soundTournament(SHEET({ entries: v })).entries;
  const line = () => ({ name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', sheetPos: '1', rounds: [-2, -2], grossRounds: [70, 70] });
  assert.deepEqual(entries([null, line(), 'x', 5, true, ['x'], line()]), [line(), line()]);
  const withGap = [line()];
  withGap[2] = line();
  assert.deepEqual(entries(withGap), [line(), line()], 'a gap in the list is closed');
  for (const v of ['x', 5, true, { 0: line() }, { length: 1e9 }]) assert.equal('entries' in soundTournament(SHEET({ entries: v })), false, JSON.stringify(v));
  const one = (key, v) => entries([{ ...line(), [key]: v }])[0];
  for (const key of ['rounds', 'grossRounds']) {
    assert.deepEqual(one(key, [-2, '1', null, '', 0])[key], [-2, '1', null, '', 0]);
    assert.deepEqual(one(key, ['x', true, { n: 1 }, [1], NO_WORD(), 3])[key], [null, null, null, null, null, 3], 'what is no score is a round not played');
    assert.equal(one(key, Array.from({ length: 500 }, () => 1))[key].length, MOST_ROUNDS);
    const gap = [];
    gap[1] = 71;
    assert.deepEqual(one(key, gap)[key], [null, 71]);
    // A list saved with blanks at its start comes back as a map of its places.
    assert.deepEqual(one(key, { 0: -2 })[key], [-2]);
    assert.deepEqual(one(key, { 2: 71 })[key], [null, null, 71]);
    assert.deepEqual(one(key, { 1: 'x', 3: 70, x: 5, '04': 1, 9: 68, '-1': 2, 1.5: 3 })[key], [null, null, null, 70]);
    assert.deepEqual(one(key, { [MOST_ROUNDS - 1]: 70 })[key], [...Array.from({ length: MOST_ROUNDS - 1 }, () => null), 70]);
    assert.deepEqual(one(key, [])[key], []);
    for (const v of ['-2,-2', 5, true, {}, { length: 1e9 }, { x: 1 }, { [MOST_ROUNDS]: 70 }, { '02': 70 }, { '-1': 70 }, { 1.5: 70 }]) {
      assert.equal(key in one(key, v), false, `${key}: ${JSON.stringify(v)}`);
    }
  }
  // A score is shown as it stands, so it is a number of four figures at most — or a blank.
  for (const key of ['total', 'gross']) {
    for (const v of [0, -4, 140, MOST_NUMBER, -MOST_NUMBER, '', null, '-4']) assert.equal(one(key, v)[key], v, key);
    for (const v of [MOST_NUMBER + 1, -MOST_NUMBER - 1, 1e9, -1e9, 1e308, 'x', '+4', true, [1], { n: 1 }, NO_WORD()]) {
      assert.equal(key in one(key, v), false, `${key}: ${JSON.stringify(v)}`);
    }
  }
  for (const key of ['rounds', 'grossRounds']) {
    assert.deepEqual(one(key, [MOST_NUMBER, MOST_NUMBER + 1, -1e9, 1e308, -MOST_NUMBER])[key], [MOST_NUMBER, null, null, null, -MOST_NUMBER]);
  }
  for (const v of [0, 8, -2, 7.5, MOST_HCP, '12']) assert.equal(one('hcp', v).hcp, v);
  for (const v of [MOST_HCP + 1, -1e9, '', 'x', true, [8], { n: 8 }]) assert.equal('hcp' in one('hcp', v), false, JSON.stringify(v));
  for (const key of ['thru', 'sheetPos']) {
    for (const v of ['F', '', 12, 0, MOST_NUMBER, 'T3']) assert.equal(one(key, v)[key], v, key);
    for (const v of [MOST_NUMBER + 1, -1e9, 1e308, true, ['F'], { n: 1 }, 'x'.repeat(MOST_LETTERS + 1)]) assert.equal(key in one(key, v), false, `${key}: ${JSON.stringify(v)}`);
  }
  for (const key of ['name', 'status', 'division']) {
    for (const v of [5, true, ['x'], { mn: 'x' }]) assert.equal(key in one(key, v), false, `${key}: ${JSON.stringify(v)}`);
  }
});

test('a saved line whose only score is in a late round — a map of its places, as the database hands it back — reads as the list it was', () => {
  const sheet = SHEET();
  const late = (rounds, grossRounds) => SHEET({ rounds: 4, entries: [{ ...sheet.entries[0], rounds, grossRounds }, ...sheet.entries.slice(1)] });
  const written = late([null, null, null, -1], [null, null, null, 71]);
  const handed = late({ 3: -1 }, { 3: 71 });
  assert.deepEqual(soundTournament(handed), written);
  const now = day('2025-09-14') + 10 * HOUR;
  for (const viewer of READERS) assert.equal(says(soundTournament(handed), viewer, now), says(written, viewer, now));
  // Read as it is handed over, the board cannot be worked out at all.
  assert.throws(() => boards(handed), TypeError);
});

test('a saved list that holds what is no line, or a line whose rounds are no list, is ranked without them', () => {
  const sheet = SHEET();
  const bad = SHEET({ entries: [null, sheet.entries[0], 'x', sheet.entries[1], { ...sheet.entries[2], rounds: 'WD', grossRounds: 5 }] });
  const mended = SHEET({ entries: [sheet.entries[0], sheet.entries[1], (({ rounds: _, grossRounds: __, ...rest }) => rest)(sheet.entries[2])] });
  const now = day('2025-09-14') + 10 * HOUR;
  for (const viewer of READERS) assert.equal(says(soundTournament(bad), viewer, now), says(mended, viewer, now));
  assert.equal(boards(soundTournament(bad))[0][1].length, 3);
});

test('the partners and the guide: records with words in them', () => {
  const sponsors = (v) => soundTournament(RICH({ sponsors: v })).sponsors;
  assert.deepEqual(sponsors([{ name: 'A', logo: PNG, link: 'a.mn' }, null, 'x', 5, { name: 7, logo: { a: 1 }, link: ['a.mn'] }]), Object.assign([{ name: 'A', logo: PNG, link: 'a.mn' }], { 4: {} }));
  assert.deepEqual(sponsors({ 0: { name: 'A' }, 3: 'x', 5: { name: 'B', link: 5 } }), { 0: { name: 'A' }, 5: { name: 'B' } });
  for (const v of ['x', 5, true]) assert.equal('sponsors' in soundTournament(RICH({ sponsors: v })), false, JSON.stringify(v));
  assert.deepEqual(sponsors([null, { name: NO_WORD() }, { name: 'B', link: NO_WORD() }]), Object.assign([], { 1: {}, 2: { name: 'B' } }));
  assert.deepEqual(soundTournament(RICH({ guide: { text: 5, image: ['x'], more: 1 } })).guide, { more: 1 });
  for (const v of ['x', 5, true, ['x']]) assert.equal('guide' in soundTournament(RICH({ guide: v })), false, JSON.stringify(v));
  assert.deepEqual(soundTournament(RICH({ guide: { text: NO_WORD(), image: NO_WORD() } })).guide, {});
});

test('match play in a record is read as the Match Center’s rules read it', () => {
  for (const make of [CUP_LIVE, CUP_PLAYING_OFF, DRAW]) {
    assert.deepEqual(soundTournament(make()).mp, soundMp(make().mp));
    const bad = make();
    const id = Object.keys(bad.mp.matches)[0];
    bad.mp.matches[id].players = { a: 'u_gan', b: 7 };
    bad.mp.matches[id].totalHoles = 1e9;
    assert.deepEqual(soundTournament(bad).mp, soundMp(bad.mp));
  }
  for (const v of ['x', 5, true, [CUP_LIVE().mp]]) assert.equal('mp' in soundTournament({ ...CUP_LIVE(), mp: v }), false, JSON.stringify(v));
});

// ---- Whatever one place holds ----

// What a place is made to hold: each kind of thing a database can keep
// there, and the ones that are no kind a rule expects anywhere.
const deep = (n) => { let v = 5; for (let i = 0; i < n; i++) v = { d: v }; return v; };
const JUNK = [
  () => 1e9, () => 'x', () => true, () => [{ a: 1 }], () => ({ 1: 4, x: 'y' }), () => NO_WORD(), () => [NO_WORD()],
];
// More, tried on the parts of a record: what stands one or two steps in.
const RARE = [
  () => null, () => -1, () => '', () => [], () => [null], () => ({}),
  () => 1e308, () => 2.5, () => 'constructor', () => '__proto__', () => 'x'.repeat(2000), () => ({ length: 1e9 }),
  () => withEntry('valueOf', 1, withEntry('toString', 'x')), () => withEntry('__proto__', { toString: 1 }),
  () => withEntry('constructor', { name: 'x' }), () => Object.setPrototypeOf({ x: 1 }, { toString: 1, name: 'Ghost', 1: { 1: 4 } }),
  () => deep(60), () => Object.fromEntries(Array.from({ length: 400 }, (_, i) => [i + 1, { 1: 4, 2: 5 }])),
];
function places(v, path = [], out = []) {
  if (path.length) out.push(path);
  if (Array.isArray(v)) v.forEach((x, i) => places(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) places(x, [...path, k], out);
  return out;
}
const at = (root, path) => path.reduce((o, k) => o[k], root);
const labelOf = (junk) => String(junk).slice(6, 60);

test('any record at all, read this way, can be handed to every rule: none stops, and nothing is left where it does not belong', () => {
  const bases = [
    ['stroke play', SMALL, NOW], ['a scramble', SMALL_TEAMS, day('2026-07-11') + 10 * HOUR], ['a fourball', SMALL_PAIRS, day('2026-07-18') + 10 * HOUR],
    ['a saved board', () => SHEET({ status: 'live' }), day('2025-09-14') + 10 * HOUR],
    ['a cup', SMALL_CUP, day('2026-09-06') + 15 * HOUR], ['a draw of singles', DRAW, day('2026-06-06') + 10 * HOUR],
  ];
  let tried = 0;
  const attempt = (name, bad, now, what) => {
    let read;
    assert.doesNotThrow(() => { read = soundTournament(bad); }, `${name}, reading it: ${what}`);
    assert.notEqual(read, null, `${name}: a record with one place wrong is still a record (${what})`);
    assert.doesNotThrow(() => asked(read, tried % 2 ? GAN : ADMIN, now), `${name}: ${what}`);
    tried++;
  };
  for (const [name, make, now] of bases) {
    const base = make();
    for (const path of places(base)) {
      // Every place with each kind of thing, and the parts of the record with more.
      for (const junk of path.length <= 2 ? [...JUNK, ...RARE] : JUNK) {
        const bad = make();
        at(bad, path.slice(0, -1))[path[path.length - 1]] = junk();
        attempt(name, bad, now, `${path.join('.')} = ${labelOf(junk)}`);
      }
    }
    // An entry under a name every object answers to, or under none, in each place that keeps entries.
    for (const path of [[], ...places(base)]) {
      const held = at(base, path);
      if (!held || typeof held !== 'object' || Array.isArray(held)) continue;
      for (const key of ['constructor', '__proto__', 'toString', '']) {
        for (const value of [Object.values(held)[0] ?? {}, NO_WORD()]) {
          const bad = make();
          const entry = Object.hasOwn(Object(value), 'toString') ? value : clone(value);
          Object.defineProperty(at(bad, path), key, { value: entry, enumerable: true, writable: true, configurable: true });
          attempt(name, bad, now, `${path.join('.') || 'the record'} has an entry under «${key}»`);
        }
      }
    }
  }
  assert.ok(tried > 4000, `${tried} records were tried`);
  // Nothing was written onto what every object is made from.
  assert.deepEqual(Object.keys(Object.prototype), []);
  assert.equal(typeof ({}).constructor, 'function');
  assert.equal(({}).name, undefined);
  assert.equal(({}).played, undefined);
});

test('whatever a place holds that it should not, the rules say what they say of the record with that place taken out', () => {
  // A place that holds a word or a number: where it is put, the record with it taken out — and what the record
  // must have for the place to be one the rules read.
  const LEAVES = [
    ['a hole of a card', (tn, v) => { tn.sp.scores.u_tem[1][7] = v; }, (tn) => { delete tn.sp.scores.u_tem[1][7]; }],
    ['a handicap', (tn, v) => { tn.sp.players.u_gan.hcp = v; }, (tn) => { delete tn.sp.players.u_gan.hcp; }],
    ['a status', (tn, v) => { tn.sp.players.u_enkh.status = v; }, (tn) => { delete tn.sp.players.u_enkh.status; },
      { players: { u_enkh: { ...FIELD().u_enkh, status: 'WD' } } }],
    ['a division', (tn, v) => { tn.sp.players.u_enkh.division = v; }, (tn) => { delete tn.sp.players.u_enkh.division; }],
    ['a member’s id', (tn, v) => { tn.sp.players.p_guest.userId = v; }, (tn) => { delete tn.sp.players.p_guest.userId; },
      { players: { p_guest: { ...FIELD().p_guest, userId: 'u_smith' } } }],
    ['the flight a player stands in', (tn, v) => { tn.sp.players.u_gan.groups[2] = v; }, (tn) => { delete tn.sp.players.u_gan.groups[2]; }],
    ['a flight’s number', (tn, v) => { tn.sp.groups[1].g_1_b.number = v; }, (tn) => { delete tn.sp.groups[1].g_1_b.number; }],
    ['a flight’s tee time', (tn, v) => { tn.sp.groups[1].g_1_a.teeTime = v; }, (tn) => { delete tn.sp.groups[1].g_1_a.teeTime; }],
    ['a flight’s start hole', (tn, v) => { tn.sp.groups[2].g_2_a.startHole = v; }, (tn) => { delete tn.sp.groups[2].g_2_a.startHole; }],
    ['the number of rounds', (tn, v) => { tn.rounds = v; }, (tn) => { delete tn.rounds; }],
    ['the round being played', (tn, v) => { tn.currentRound = v; }, (tn) => { delete tn.currentRound; }, { scores: {} }],
    ['the round the cut follows', (tn, v) => { tn.cutAfterRound = v; }, (tn) => { delete tn.cutAfterRound; }],
    ['the size of the cut', (tn, v) => { tn.cutSize = v; }, (tn) => { delete tn.cutSize; }],
    ['the format', (tn, v) => { tn.format = v; }, (tn) => { delete tn.format; }],
    ['the course', (tn, v) => { tn.course = v; }, (tn) => { delete tn.course; }],
    ['the first day', (tn, v) => { tn.startDate = v; }, (tn) => { delete tn.startDate; }],
    ['the last day', (tn, v) => { tn.endDate = v; }, (tn) => { delete tn.endDate; }],
    ['the stored status', (tn, v) => { tn.status = v; }, (tn) => { delete tn.status; }, { status: 'final' }],
    ['the par', (tn, v) => { tn.par = v; }, (tn) => { delete tn.par; }],
    ['the women’s slope', (tn, v) => { tn.womenSlope = v; }, (tn) => { delete tn.womenSlope; }],
    ['how it is scored', (tn, v) => { tn.spScoring = v; }, (tn) => { delete tn.spScoring; }, { spScoring: 'stableford' }],
    ['whether it is divided', (tn, v) => { tn.spDivisions = v; }, (tn) => { delete tn.spDivisions; }],
  ];
  // A place that holds a record, or things kept by key or by number.
  const RECORDS = [
    ['a round of a card', (tn, v) => { tn.sp.scores.u_tem[2] = v; }, (tn) => { delete tn.sp.scores.u_tem[2]; }],
    ['a card', (tn, v) => { tn.sp.scores.p_guest = v; }, (tn) => { delete tn.sp.scores.p_guest; }],
    ['the cards', (tn, v) => { tn.sp.scores = v; }, (tn) => { delete tn.sp.scores; }],
    ['a roster entry', (tn, v) => { tn.sp.players.p_guest = v; }, (tn) => { delete tn.sp.players.p_guest; }],
    ['a player’s flights', (tn, v) => { tn.sp.players.u_gan.groups = v; }, (tn) => { delete tn.sp.players.u_gan.groups; }],
    ['a flight', (tn, v) => { tn.sp.groups[2].g_2_a = v; }, (tn) => { delete tn.sp.groups[2].g_2_a; }],
    ['a flight’s players', (tn, v) => { tn.sp.groups[1].g_1_b.players = v; }, (tn) => { delete tn.sp.groups[1].g_1_b.players; }],
    ['a round of the draw', (tn, v) => { tn.sp.groups[1] = v; }, (tn) => { delete tn.sp.groups[1]; }],
    ['the draw', (tn, v) => { tn.sp.groups = v; }, (tn) => { delete tn.sp.groups; }],
    ['the partners', (tn, v) => { tn.sponsors = v; }, (tn) => { delete tn.sponsors; }],
    ['the guide', (tn, v) => { tn.guide = v; }, (tn) => { delete tn.guide; }],
  ];
  // A number that is one, and further than the place can hold.
  const TOO_FAR = {
    'a hole of a card': [0, -1, 4.5, 100, 1e9], 'a handicap': [100, -100, 1e9, 1e308], 'a flight’s number': [10000, -1e9],
    'a flight’s start hole': [0, 19, 2.5], 'the number of rounds': [0, 10, 1.5, 1e9], 'the round being played': [0, 10, 1e9],
    'the round the cut follows': [0, 10, 1.5], 'the size of the cut': [0, 2.5, 10000, 1e9], 'the par': [0, -3, 200, 1e308], 'the women’s slope': [0, 200, 1e9],
  };
  // What is neither a word nor a number.
  const NO_LEAF = [() => true, () => [{ a: 1 }], () => ({ a: { b: 1 } }), NO_WORD, () => [NO_WORD()], () => withEntry('__proto__', { toString: 1 })];
  // What is no record and keeps nothing: a yes, a number, a word.
  const NO_RECORD = [() => true, () => 5, () => 'x'];
  // A record that says nothing a rule reads — and cannot be turned into a word or a number.
  const SAYS_NOTHING = [NO_WORD, () => withEntry('__proto__', { toString: 1 }), () => withEntry('valueOf', 1, withEntry('toString', 'x'))];

  const whatIsSaid = (tn) => READERS.map(viewer => says(tn, viewer));
  // The places the page reads itself (app.js: the state, the facts, the partners), and no rule that can be asked here.
  const READ_BY_THE_PAGE = ['the format', 'the course', 'the last day', 'the stored status', 'the par', 'the partners', 'the guide'];
  const unread = [];
  let checked = 0;
  const hold = (what, make, put, value, expected) => {
    const bad = make();
    put(bad, value());
    assert.deepEqual(whatIsSaid(soundTournament(bad)), expected, `${what} = ${labelOf(value)}`);
    checked++;
  };
  for (const [what, put, takeOut, needs = {}] of LEAVES) {
    const make = () => RICH(needs);
    const mended = make();
    takeOut(mended);
    const without = whatIsSaid(mended);
    if (JSON.stringify(without) === JSON.stringify(whatIsSaid(make()))) unread.push(what);
    for (const value of NO_LEAF) hold(what, make, put, value, without);
    for (const n of TOO_FAR[what] || []) hold(what, make, put, () => n, without);
  }
  for (const [what, put, takeOut] of RECORDS) {
    const mended = RICH();
    takeOut(mended);
    const without = whatIsSaid(mended);
    if (JSON.stringify(without) === JSON.stringify(whatIsSaid(RICH()))) unread.push(what);
    for (const value of NO_RECORD) hold(what, RICH, put, value, without);
    const bare = RICH();
    put(bare, {});
    const withNothingInIt = whatIsSaid(bare);
    for (const value of SAYS_NOTHING) hold(what, RICH, put, value, withNothingInIt);
  }
  assert.deepEqual(Object.keys(TOO_FAR).filter(what => !LEAVES.some(([name]) => name === what)), []);
  assert.equal(checked, LEAVES.length * NO_LEAF.length + Object.values(TOO_FAR).flat().length + RECORDS.length * (NO_RECORD.length + SAYS_NOTHING.length));
  assert.deepEqual(unread, READ_BY_THE_PAGE, 'and every other one of these places is one the rules read');
});
