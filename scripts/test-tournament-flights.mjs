// packages/core/src/tournament-flights.js — the «Флайтууд» tab of a
// stroke-play tournament's page, apart from any screen: the flights sorted by
// what they are doing, and one flight's card to read. V1's tab is
// src/strokeplay-flights.js, which draws straight into the page. This file
// runs that module as it is today, with a stand-in for the page it writes
// into, reads back what it drew, and holds the shared rules to it: which
// flights stand under which heading, in which order, which rounds are folded,
// which flight is marked as the reader's own, which carry the way to the
// scorer — for every record and every reader here. Then it says where the
// shared file parts from V1 on purpose: above all, that a flight does not
// wait for a player who has left the tournament. Nothing here reads a
// database.

// V1's module pulls in i18n.js, which reads localStorage when it is loaded: a
// stand-in, pinned to English so the words can be named. And it looks for its
// open card in the page: there is none.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
globalThis.document = { querySelector: () => null };
const { renderSpFlights } = await import('../src/strokeplay-flights.js');
const { t } = await import('../src/i18n.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import * as flights from '../packages/core/src/tournament-flights.js';
import * as page from '../packages/core/src/tournament-page.js';
import { SP_HOLES, spFieldComplete, spFlightGrid, tnScoring, teamMemberIds } from '../packages/core/src/strokeplay.js';
import { isRetired } from '../packages/core/src/tournament-sheet.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, card, ON_COURSE, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET, CUP_LIVE, ZOO,
} from './tournament-zoo.mjs';

// ---- V1's tab, run as it is and read back ----

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/**
 * V1's tab for a reader: what it writes into the page, and the card it would
 * open behind a flight (`detail('spf:{round}:{gid}')`, which V1 keeps for the
 * repaint of a card left open). The round's line is the page's to word
 * (src/app.js hands it in); here it is «R1».
 */
function v1Tab(tn, user) {
  const host = { innerHTML: '' };
  let detail = () => null;
  renderSpFlights(host, tn, {
    user: user || null, userId: user?.id || null,
    refreshModal: (render) => { detail = render; },
    roundLabel: (r) => `R${r}`
  });
  return { html: host.innerHTML, detail };
}

// One row of a card: the name, what kind of row it is by how V1 sets it (a
// pair's best ball quiet, a team's ball bold), the score, how far round.
const ROW = /<div style="display:flex;gap:8px;align-items:baseline;margin-top:3px;(color:var\(--text-secondary\);)?">\s*<span style="flex:1;min-width:0;[^"]*?(font-weight:700;)?">([^<]*)<\/span>\s*<b class="tn-sc [^"]*"[^>]*>([^<]*)<\/b>\s*<span[^>]*>([^<]*)<\/span>/g;

function readCard(round, gid, body) {
  const head = /<span style="font-size:0\.72rem;font-weight:800;color:var\(--text-secondary\);">([^<]*)<\/span>/.exec(body);
  const state = /<span class="pill-soft" style="margin-left:auto;[^"]*">([^<]*)<\/span>/.exec(body);
  const thru = /<div style="font-size:0\.72rem;color:var\(--text-secondary\);margin-top:6px;">([^<]*)<\/div>/.exec(body);
  return {
    round: Number(round), gid: unesc(gid),
    head: unesc(head[1]),
    mine: body.includes(`>${t('spMyFlight')}</span>`),
    state: state[1],
    rows: [...body.matchAll(ROW)].map(m => [unesc(m[3]), m[1] ? 'pair' : m[2] ? 'team' : 'player', unesc(m[4]), m[5]]),
    thru: thru ? thru[1] : null,
    enter: null
  };
}

/** What V1 drew, as plain facts: the headings with their counts, the rounds under each, the cards under each round. */
function readTab(html) {
  const shelves = [];
  let rounds = null;
  let cards = null;
  const PART = new RegExp([
    /<h2 style="font-size:0\.86rem;">([^<]*) <span[^>]*>\((\d+)\)<\/span><\/h2>/.source,              // 1, 2: a heading and its count
    /<details class="mpv-fold" data-spf-fold="(\d+)"( open)?>/.source,                               // 3, 4: a folded round begins (the fold itself is read from its line, next)
    /<summary class="mpv-day mpv-fold-sum"><span>([^<]*)<\/span><span class="mpv-fold-score">(\d+) [^<]*<\/span><\/summary>/.source, // 5, 6
    /<div class="mpv-day" style="[^"]*">([^<]*)<\/div>/.source,                                       // 7: a round's line
    /<button data-spf="open" data-round="(\d+)" data-gid="([^"]*)"[^>]*>([\s\S]*?)<\/button>/.source, // 8, 9, 10: a card
    /<a href="#\/spgroup\/([^"]*)" class="btn btn-primary btn-sm"/.source                              // 11: the way to the scorer, under the card before it
  ].join('|'), 'g');
  for (const m of html.matchAll(PART)) {
    if (m[1] !== undefined) { rounds = []; shelves.push({ label: m[1], count: Number(m[2]), rounds }); cards = null; }
    else if (m[5] !== undefined) { cards = []; rounds.push({ label: m[5], fold: Number(m[6]), cards }); }
    else if (m[7] !== undefined) { cards = []; rounds.push({ label: m[7], fold: null, cards }); }
    else if (m[8] !== undefined) cards.push(readCard(m[8], m[9], m[10]));
    else if (m[11] !== undefined) cards[cards.length - 1].enter = unesc(m[11]);
  }
  // Nothing that looks like a card was passed over.
  const drawn = (html.match(/data-spf="open"/g) || []).length;
  assert.equal(shelves.flatMap(s => s.rounds).flatMap(r => r.cards).length, drawn, 'every card V1 drew was read');
  assert.equal((html.match(/#\/spgroup\//g) || []).length, shelves.flatMap(s => s.rounds).flatMap(r => r.cards).filter(c => c.enter).length);
  return shelves;
}

// ---- The shared rules, worded V1's way ----

const fmtToPar = (n) => (n === null || n === undefined ? '' : n === 0 ? 'E' : n < 0 ? `−${Math.abs(n)}` : `+${n}`);
const stateWord = (state) => ({ LIVE: t('mpLive'), COMPLETED: t('mpFinal') }[state] || t('mpUpcoming'));
const headOf = (f, extra = []) => [`${t('spGroup')} ${f.number ?? ''}`, ...extra, f.teeTime, f.startHole ? `${f.startHole}-${t('spStartHoleSuffix')}` : '']
  .filter(Boolean).join(' · ');

/** The shared rules' answer, in the words V1's card uses (src/strokeplay-flights.js: cardHTML). */
function ours(tn, user) {
  const pts = tnScoring(tn) === 'stableford';
  return flights.tnFlights(tn, user).map(shelf => ({
    label: stateWord(shelf.state),
    count: shelf.count,
    rounds: shelf.rounds.map(r => ({
      label: `R${r.round}`,
      fold: r.folded ? r.flights.length : null,
      cards: r.flights.map(f => ({
        round: f.round, gid: f.gid,
        head: headOf(f),
        mine: f.mine,
        state: stateWord(f.state),
        rows: f.rows.map(row => [
          String(row.name), row.kind,
          (!row.holesIn ? '' : pts ? `${row.points} ${t('spPoints')}` : fmtToPar(row.toPar)) || '–',
          row.thru || ''
        ]),
        thru: f.state === 'LIVE' ? `${t('mpThru')} ${f.thru}` : null,
        enter: f.canEnter ? `${tn.id}/${f.round}/${f.gid}` : null
      }))
    }))
  }));
}

// ---- The tournaments: flights drawn, in every state ----

// Put a draw on a record the way V1's save does (src/strokeplay-admin.js:
// spDraftPatch): the flights of each round, and on every player who stands in
// one — a team's members with their team — the pointer to it.
function drawn(tn, groups) {
  const players = { ...tn.sp.players };
  for (const [round, list] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(list)) {
      for (const pid of Object.keys(g?.players || {})) {
        for (const who of [pid, ...teamMemberIds(players[pid])]) {
          if (players[who]) players[who] = { ...players[who], groups: { ...players[who].groups, [round]: gid } };
        }
      }
    }
  }
  return { ...tn, sp: { ...tn.sp, players, groups } };
}

// Two rounds, two flights a round; the second round goes off two tees, and
// its flights were drawn the other way about.
const TWO = () => ({
  1: {
    g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
    g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } }
  },
  2: {
    g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
    g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } }
  }
});
const DRAWN = (extra = {}, groups = TWO()) => drawn(OPEN(extra), groups);

// A field of twelve in one round, three to a flight: Ганболд stands in the third.
function TWELVE(scores = {}) {
  const players = {};
  const groups = { 1: {} };
  const ids = ['u_a', 'u_b', 'u_c', 'u_d', 'u_e', 'u_f', 'u_gan', 'u_h', 'u_i', 'u_j', 'u_k', 'u_l'];
  ids.forEach((id, i) => {
    players[id] = { name: id === 'u_gan' ? 'Ганболд Бат' : `Player ${id.slice(2).toUpperCase()}`, userId: id, hcp: 10 + i };
    const n = Math.floor(i / 3) + 1;
    groups[1][`g${n}`] = groups[1][`g${n}`] || { number: n, teeTime: `08:${n}0`, players: {} };
    groups[1][`g${n}`].players[id] = true;
  });
  return drawn({
    id: 't_twelve', name: 'Captain’s Day', format: 'stroke', course: 'sky', par: 72, rounds: 1, startDate: '2026-08-21',
    sp: { players, scores }
  }, groups);
}

// Teams, each a flight of its own, and both in one.
const TEAMS_APART = { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true } }, g2: { number: 2, teeTime: '08:10', players: { 'u_enkh+u_smith': true } } } };
const TEAMS_TOGETHER = { 1: { g1: { number: 1, teeTime: '08:00', startHole: 1, players: { 'u_gan+u_tem': true, 'u_enkh+u_smith': true } } } };

// A draw somebody mended by hand: a flight numbered nought, one with no
// number and no tee time, one with nobody in it, one whose number is a word,
// a player the roster does not have, a name with signs a page must not read
// as its own.
function ODD() {
  const tn = DRAWN({ players: { p_odd: { name: 'O’Neil <b>&</b> "Sons"' } } }, {
    1: {
      g_zero: { number: 0, teeTime: '07:50', players: { u_gan: true, u_gone: true } },
      g_bare: { players: { u_tem: true, p_odd: true } },
      g_empty: { number: 3, teeTime: '08:20' },
      g_word: { number: 'A', teeTime: '08:30', startHole: 10, players: { u_enkh: true } },
      g_text: { number: '2', teeTime: '08:05', players: { p_guest: true } }
    }
  });
  return tn;
}

const FLIGHT_ZOO = [
  ['both rounds drawn, the second on the course', DRAWN()],
  ['both rounds drawn, nobody out yet', DRAWN({ scores: {} })],
  ['both rounds drawn, every card in', DRAWN({ scores: ALL_IN() })],
  ['the first round on the course: one flight out, one waiting', DRAWN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) } } })],
  ['the first round: one flight in, one out', DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } })],
  ['the first round in, the second not begun', DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } } })],
  ['a late flight of the first round still out while the second begins', DRAWN({
    scores: { u_gan: { 1: card(-2), 2: card(0, 3) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 16) }, p_guest: { 1: card(-3) } }
  })],
  ['in divisions', DRAWN({ spDivisions: 'gender' })],
  ['Stableford', DRAWN({ spScoring: 'stableford' })],
  ['Stableford, every card in', DRAWN({ spScoring: 'stableford', scores: ALL_IN() })],
  ['a course with no card', DRAWN({ course: '', venue: 'Somewhere Else' })],
  ['a withdrawal with half a card, the rest of the flight in', DRAWN({
    scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } },
    players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male', status: 'WD' } }
  })],
  ['only the first round drawn', DRAWN({}, { 1: TWO()[1] })],
  ['only the second round drawn', DRAWN({}, { 2: TWO()[2] })],
  ['one round, and flights left under a second', DRAWN({ rounds: 1, endDate: '2026-08-21' })],
  ['no count of rounds', (() => { const { rounds: _, ...tn } = DRAWN(); return tn; })()],
  ['a round with nobody in its one flight', DRAWN({}, { 1: { g_x: { number: 1, teeTime: '08:00' } } })],
  ['a draw that was taken away again', DRAWN({}, { 1: {} })],
  ['a draw mended by hand', ODD()],
  ['twelve in four flights, nobody out', TWELVE()],
  ['twelve in four flights, two out, one in', TWELVE({
    u_a: { 1: card(-1) }, u_b: { 1: card(2) }, u_c: { 1: card(0) },
    u_d: { 1: card(1, 12) }, u_e: { 1: card(0, 12) }, u_f: { 1: card(-2, 11) },
    u_gan: { 1: card(0, 6) }, u_h: { 1: card(3, 6) }
  })],
  ['a scramble, a flight a team', drawn(SCRAMBLE(), TEAMS_APART)],
  ['a scramble, two teams in a flight', drawn(SCRAMBLE(), TEAMS_TOGETHER)],
  ['a foursome', drawn({ ...SCRAMBLE(), id: 't_fs', format: 'foursome' }, TEAMS_TOGETHER)],
  ['a fourball, two pairs in a flight', drawn(FOURBALL(), TEAMS_TOGETHER)],
  ['a fourball, a flight a pair, every card in', drawn({
    ...FOURBALL(), sp: { ...FOURBALL().sp, scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(2) }, u_enkh: { 1: card(0) }, u_smith: { 1: card(1) } } }
  }, TEAMS_APART)],
  ['flights left behind by a field that was taken away', { id: 't_left', name: 'Left behind', format: 'stroke', rounds: 2, startDate: '2026-08-21', sp: { groups: TWO() } }]
];
// Every record a list or a page can be handed, drawn or not: with nothing drawn the tab has nothing.
const EVERY = [...ZOO, ...FLIGHT_ZOO];

// V1's tab waits for every card, whoever has left the tournament: it reads a
// record the way this file's rules read it with nobody gone. The same record,
// with the status of everyone who has left taken off.
const someoneLeft = (tn) => Object.values(tn?.sp?.players || {}).some(p => isRetired(p?.status));
const asV1Reads = (tn) => (!someoneLeft(tn) ? tn : {
  ...tn,
  sp: { ...tn.sp, players: Object.fromEntries(Object.entries(tn.sp.players).map(([pid, p]) => [pid, isRetired(p?.status) ? { ...p, status: '' } : p])) }
});

const USERS = [
  null, GAN, TEM, ENKH, SMITH, NOBODY,
  { ...NOBODY, role: 'admin' }, { ...NOBODY, role: 'marshal' }, { ...GAN, role: 'admin' }, { ...TEM, role: 'member' }
];
const who = (u) => (u ? `${u.id}${u.role ? `/${u.role}` : ''}` : 'nobody');
const hasTab = (tn) => page.tnTabs(tn).includes('flights');
const allFlights = (shelves) => shelves.flatMap(s => s.rounds).flatMap(r => r.flights);

// ---- The tab ----

test('the tab is V1’s: the headings, the rounds, the order, the fold, the reader’s own flight, the way to the scorer — for every record and reader', () => {
  let cards = 0;
  let gone = 0;
  for (const [name, tn] of EVERY) {
    if (!hasTab(tn)) continue;
    if (someoneLeft(tn)) gone += 1;
    for (const user of USERS) {
      const theirs = readTab(v1Tab(tn, user).html);
      assert.deepEqual(ours(asV1Reads(tn), user), theirs, `${name}, read by ${who(user)}`);
      cards += theirs.flatMap(s => s.rounds).flatMap(r => r.cards).length;
    }
  }
  assert.ok(cards > 400, `the check read ${cards} cards`);
  assert.ok(gone > 0, 'a record where somebody has left was among them');
});

test('a page with no flights tab has no flights', () => {
  for (const [name, tn] of EVERY) {
    if (hasTab(tn)) continue;
    for (const user of USERS) assert.deepEqual(flights.tnFlights(tn, user), [], `${name}, read by ${who(user)}`);
  }
  assert.deepEqual(flights.tnFlights(null, GAN), []);
  assert.deepEqual(flights.tnFlights(undefined, null), []);
});

test('match play has no flights, whatever was left on its record — V1’s lines would draw them, its page never asks', () => {
  const cup = { ...CUP_LIVE(), sp: DRAWN().sp };
  assert.ok(!hasTab(cup));
  assert.ok(readTab(v1Tab(cup, GAN).html).length > 0, 'V1’s own lines draw what is there');
  assert.deepEqual(flights.tnFlights(cup, GAN), []);
  assert.equal(flights.tnFlight(cup, 1, 'g_1_a', GAN), null);
  assert.deepEqual(flights.tnFlights(SHEET(), GAN), [], 'a record from before scores were kept in the app has no flights');
});

test('the shelves: on the course, then to come, then finished — each only when it has a flight', () => {
  const tn = DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } });
  const shelves = flights.tnFlights(tn, null);
  assert.deepEqual(shelves.map(s => [s.state, s.count]), [['LIVE', 1], ['UPCOMING', 2], ['COMPLETED', 1]]);
  assert.deepEqual(flights.FLIGHT_STATES, ['LIVE', 'UPCOMING', 'COMPLETED']);
  assert.deepEqual(shelves.map(s => s.rounds.map(r => [r.round, r.flights.map(f => f.gid)])), [
    [[1, ['g_1_b']]],
    [[2, ['g_2_a', 'g_2_b']]],
    [[1, ['g_1_a']]]
  ]);
  assert.deepEqual(flights.tnFlights(DRAWN({ scores: {} }), null).map(s => s.state), ['UPCOMING'], 'nobody out: one shelf');
  assert.deepEqual(flights.tnFlights(DRAWN({ scores: ALL_IN() }), null).map(s => s.state), ['COMPLETED']);
});

test('a flight is its card: its state, how far it has got, a row for each line of it', () => {
  const [live] = flights.tnFlights(DRAWN(), null);
  const f = live.rounds[0].flights[0];
  assert.deepEqual([f.round, f.gid, f.number, f.teeTime, f.startHole, f.state, f.thru], [2, 'g_2_a', 1, '09:00', 10, 'LIVE', 9]);
  assert.deepEqual(f.rows.map(r => [r.name, r.kind, r.holesIn, r.toPar, r.thru]), [
    ['John Smith', 'player', 9, 0, '9'],
    ['Энхжин Сараа', 'player', 0, null, '']
  ]);
  const scramble = allFlights(flights.tnFlights(drawn(SCRAMBLE(), TEAMS_TOGETHER), null))[0];
  assert.deepEqual(scramble.rows.map(r => [r.name, r.kind, r.toPar, r.thru]), [
    ['Ганболд / Тэмүүлэн', 'team', -6, 'F'], ['Энхжин / Smith', 'team', -4, '15']
  ], 'a scramble’s rows are its teams');
  const fourball = allFlights(flights.tnFlights(drawn(FOURBALL(), TEAMS_TOGETHER), null))[0];
  assert.deepEqual(fourball.rows.map(r => [r.kind, r.link]), [
    ['player', true], ['player', true], ['pair', false], ['player', true], ['player', true], ['pair', false]
  ], 'a fourball’s members, each pair’s best ball under them');
});

test('within a round the member’s own flight comes first, then the draw’s order', () => {
  const order = (user) => allFlights(flights.tnFlights(TWELVE(), user)).map(f => f.gid);
  assert.deepEqual(order(null), ['g1', 'g2', 'g3', 'g4']);
  assert.deepEqual(order(GAN), ['g3', 'g1', 'g2', 'g4']);
  assert.deepEqual(order({ ...NOBODY, role: 'admin' }), ['g1', 'g2', 'g3', 'g4'], 'an official stands in no flight');
  const mine = (user) => allFlights(flights.tnFlights(TWELVE(), user)).filter(f => f.mine).map(f => f.gid);
  assert.deepEqual(mine(GAN), ['g3']);
  assert.deepEqual(mine(NOBODY), []);
  // The rounds stay in order all the same: a member's flight leads its round, not the shelf.
  const two = flights.tnFlights(DRAWN({ scores: {} }), GAN)[0];
  assert.deepEqual(two.rounds.map(r => [r.round, r.flights.map(f => [f.gid, f.mine])]), [
    [1, [['g_1_a', true], ['g_1_b', false]]],
    [2, [['g_2_b', true], ['g_2_a', false]]]
  ]);
});

test('a team’s member stands in the team’s flight', () => {
  const tn = drawn(SCRAMBLE(), TEAMS_APART);
  const mine = (user) => allFlights(flights.tnFlights(tn, user)).filter(f => f.mine).map(f => f.gid);
  assert.deepEqual(mine(GAN), ['g1']);
  assert.deepEqual(mine(SMITH), ['g2']);
  assert.deepEqual(mine(NOBODY), []);
});

test('a round that is wholly in is folded; while one flight of it is out, its finished flights stand open', () => {
  const folds = (tn) => flights.tnFlights(tn, null).filter(s => s.state === 'COMPLETED').flatMap(s => s.rounds.map(r => [r.round, r.folded]));
  assert.deepEqual(folds(DRAWN()), [[1, true]], 'the first round is in, the second on the course');
  assert.deepEqual(folds(DRAWN({ scores: ALL_IN() })), [[1, true], [2, true]]);
  assert.deepEqual(folds(DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } })), [[1, false]]);
  // Only a finished shelf has folded rounds.
  for (const [, tn] of FLIGHT_ZOO) {
    for (const shelf of flights.tnFlights(tn, null)) {
      if (shelf.state !== 'COMPLETED') assert.ok(shelf.rounds.every(r => !r.folded));
    }
  }
});

test('who may go on to enter a flight’s strokes: an official any flight’s, a member their own, nobody a finished flight’s', () => {
  const tn = DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } });
  const may = (user) => allFlights(flights.tnFlights(tn, user)).filter(f => f.canEnter).map(f => `${f.round}:${f.gid}`).sort();
  assert.deepEqual(may(null), [], 'nobody signed in');
  assert.deepEqual(may(NOBODY), [], 'a member who is not playing');
  assert.deepEqual(may(GAN), ['2:g_2_b'], 'their first-round flight is finished; their second is theirs');
  assert.deepEqual(may(ENKH), ['1:g_1_b', '2:g_2_a']);
  assert.deepEqual(may({ ...NOBODY, role: 'admin' }), ['1:g_1_b', '2:g_2_a', '2:g_2_b'], 'every flight but the finished one');
  assert.deepEqual(may({ ...NOBODY, role: 'marshal' }), may({ ...NOBODY, role: 'admin' }));
  assert.deepEqual(may({ ...TEM, role: 'member' }), ['2:g_2_b'], 'a role that is no official’s');
});

test('the reader is found the scorer’s way: the entry under their id, else an older one that carries it', () => {
  const players = { u_old: { name: 'Old', userId: 'u_gan' }, u_gan: { name: 'Ганболд Бат' } };
  assert.equal(flights.flightViewer(players, 'u_gan'), 'u_gan', 'their own key first, though an older entry stands before it');
  assert.equal(flights.flightViewer({ p_1: { name: 'Old', userId: 'u_gan' } }, 'u_gan'), 'p_1');
  assert.equal(flights.flightViewer(players, 'u_none'), null);
  assert.equal(flights.flightViewer(players, ''), null);
  assert.equal(flights.flightViewer(null, 'u_gan'), null);
});

// ---- Where the rules part from V1: a player who has left is not waited for ----

const WD = { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male', status: 'WD' };
const shape = (tn, user = null) => flights.tnFlights(tn, user).map(s => [s.state, s.rounds.map(r => [r.round, r.folded, r.flights.map(f => f.gid)])]);

test('a flight does not wait for a player who has left: it is finished once every card still being played is in — V1’s tab keeps it on the course for ever', () => {
  const tn = FLIGHT_ZOO.find(([name]) => name.startsWith('a withdrawal'))[1];
  // V1: the flight Ганболд walked off after nine holes is still «Live», the day's other flight alone is final.
  const v1 = readTab(v1Tab(tn, null).html);
  assert.deepEqual(v1.map(s => [s.label, s.rounds.map(r => [r.fold, r.cards.map(c => c.gid)])]), [
    [t('mpLive'), [[null, ['g_1_a']]]],
    [t('mpUpcoming'), [[null, ['g_2_a', 'g_2_b']]]],
    [t('mpFinal'), [[null, ['g_1_b']]]]
  ]);
  // Here: both of the first round's flights are in, so the round is, and it is folded away.
  assert.deepEqual(shape(tn), [
    ['UPCOMING', [[2, false, ['g_2_a', 'g_2_b']]]],
    ['COMPLETED', [[1, true, ['g_1_a', 'g_1_b']]]]
  ]);
  const flight = allFlights(flights.tnFlights(tn, null)).find(f => f.gid === 'g_1_a');
  assert.deepEqual(flight.rows.map(r => [r.name, r.holesIn, r.left]), [['Ганболд Бат', 9, 'WD'], ['Тэмүүлэн Дорж', 18, '']]);
  assert.equal(flight.thru, 18, 'how far the flight got is still its furthest card');
  // Nobody goes on to enter a finished flight's strokes: not the one who left, not an official.
  const may = (user) => allFlights(flights.tnFlights(tn, user)).filter(f => f.canEnter).map(f => `${f.round}:${f.gid}`).sort();
  assert.deepEqual(may(GAN), ['2:g_2_b']);
  assert.deepEqual(may({ ...NOBODY, role: 'admin' }), ['2:g_2_a', '2:g_2_b']);
  // The card says the same as the tab.
  const read = flights.tnFlight(tn, 1, 'g_1_a', { ...NOBODY, role: 'admin' });
  assert.deepEqual([read.state, read.grid.complete, read.canEnter], ['COMPLETED', true, false]);
  assert.equal(spFlightGrid(tn, 1, 'g_1_a').complete, false, 'V1’s grid waits for the nine holes that will not come');
  assert.deepEqual(read.grid.rows.map(r => [r.name, r.left]), [['Ганболд Бат', 'WD'], ['Тэмүүлэн Дорж', '']]);
});

test('V1 itself leaves those who have left out when it calls the whole field finished', () => {
  // Every card of both rounds is in but for the one who withdrew in the first: V1 calls the tournament final.
  const tn = DRAWN({ scores: { ...ALL_IN(), u_gan: { 1: card(-2, 9) } }, players: { u_gan: WD } });
  assert.equal(spFieldComplete(tn), true);
  assert.ok(readTab(v1Tab(tn, null).html).some(s => s.label === t('mpLive')), 'and still shows a flight of it as on the course');
  assert.deepEqual(flights.tnFlights(tn, null).map(s => [s.state, s.count]), [['COMPLETED', 4]], 'here the flights say what the field says');
});

test('while a card is still being played the flight is on the course, on the hole that card is at', () => {
  // Ганболд stopped after nine; Тэмүүлэн has played twelve.
  const tn = DRAWN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3, 12) } }, players: { u_gan: WD } }, { 1: TWO()[1] });
  assert.deepEqual(shape(tn), [['LIVE', [[1, false, ['g_1_a']]]], ['UPCOMING', [[1, false, ['g_1_b']]]]]);
  const flight = flights.tnFlight(tn, 1, 'g_1_a', TEM);
  assert.deepEqual([flight.state, flight.grid.complete, flight.grid.hole, flight.canEnter], ['LIVE', false, 13, true]);
  assert.equal(spFlightGrid(tn, 1, 'g_1_a').hole, 10, 'V1’s grid stays on the hole where the one who left stopped');
  assert.deepEqual(flight.grid.full.slice(8, 13), [true, true, true, true, false], 'a hole is whole once every card still being played has it');
  assert.deepEqual(spFlightGrid(tn, 1, 'g_1_a').full.slice(8, 13), [true, false, false, false, false]);
  // The one still playing has not begun: the nine holes of the one who left are still a flight that has been out.
  const waiting = DRAWN({ scores: { u_gan: { 1: card(-2, 9) } }, players: { u_gan: WD } }, { 1: TWO()[1] });
  assert.equal(flights.tnFlight(waiting, 1, 'g_1_a', null).state, 'LIVE');
  assert.equal(flights.tnFlight(waiting, 1, 'g_1_a', null).grid.hole, 1);
});

test('a flight nobody is left to play is finished, card or no card', () => {
  const alone = (status, holes) => DRAWN({
    scores: holes ? { u_gan: { 1: card(0, holes) } } : {}, players: { u_gan: { ...WD, status } }
  }, { 1: { g_x: { number: 1, teeTime: '08:00', players: { u_gan: true } } } });
  const state = (tn) => flights.tnFlight(tn, 1, 'g_x', null).state;
  assert.equal(state(alone('WD', 9)), 'COMPLETED');
  assert.equal(state(alone('DNS', 0)), 'COMPLETED', 'one who never started');
  assert.equal(state(alone('DQ', 18)), 'COMPLETED');
  assert.equal(state(alone('', 9)), 'LIVE', 'nobody has left: the card is waited for');
  assert.equal(state(alone('', 0)), 'UPCOMING');
  // V1 for the same two: on the course for ever, and waiting for ever.
  assert.equal(readTab(v1Tab(alone('WD', 9), null).html)[0].label, t('mpLive'));
  assert.equal(readTab(v1Tab(alone('DNS', 0), null).html)[0].label, t('mpUpcoming'));
});

test('who has left: the roster’s status, as the board reads it', () => {
  const left = (status) => {
    const tn = DRAWN({ scores: {}, players: { u_gan: { ...WD, status } } }, { 1: TWO()[1] });
    return allFlights(flights.tnFlights(tn, null)).find(f => f.gid === 'g_1_a').rows.map(r => r.left);
  };
  assert.deepEqual(left('WD'), ['WD', '']);
  assert.deepEqual(left(' wd '), ['WD', ''], 'trimmed, in capitals');
  for (const status of ['dq', 'DNS', 'dnf', 'NC', 'rtd', 'MDF']) assert.deepEqual(left(status), [status.toUpperCase(), ''], status);
  assert.deepEqual(left('CUT'), ['', ''], 'missing the cut is not leaving: a card already in the draw is waited for');
  assert.deepEqual(left('injured'), ['', ''], 'a word the board does not know');
  assert.deepEqual(left(''), ['', '']);
  assert.deepEqual(left(undefined), ['', '']);
});

test('a team that has left takes its members’ cards with it; a member may leave on their own account', () => {
  const fb = (patch) => {
    const tn = drawn(FOURBALL(), TEAMS_TOGETHER);
    return { ...tn, sp: { ...tn.sp, players: { ...tn.sp.players, ...Object.fromEntries(Object.entries(patch).map(([pid, more]) => [pid, { ...tn.sp.players[pid], ...more }])) } } };
  };
  const rows = (tn) => allFlights(flights.tnFlights(tn, null))[0].rows.map(r => [r.name, r.kind, r.left]);
  // As it stands: Ганболд and Тэмүүлэн are in, Энхжин and Smith are nine holes out.
  assert.equal(allFlights(flights.tnFlights(fb({}), null))[0].state, 'LIVE');
  // The pair still out withdraws: nobody is waited for.
  const pairGone = fb({ 'u_enkh+u_smith': { status: 'WD' } });
  assert.equal(allFlights(flights.tnFlights(pairGone, null))[0].state, 'COMPLETED');
  assert.deepEqual(rows(pairGone), [
    ['Ганболд Бат', 'player', ''], ['Тэмүүлэн Дорж', 'player', ''], ['Ганболд / Тэмүүлэн', 'pair', ''],
    ['Энхжин Сараа', 'player', 'WD'], ['John Smith', 'player', 'WD'], ['Энхжин / Smith', 'pair', 'WD']
  ]);
  // One of the two walks off: the partner plays on alone, and is waited for.
  const oneGone = fb({ u_smith: { status: 'WD' } });
  assert.equal(allFlights(flights.tnFlights(oneGone, null))[0].state, 'LIVE');
  assert.deepEqual(rows(oneGone).filter(r => r[2]), [['John Smith', 'player', 'WD']]);
  assert.equal(flights.tnFlight(oneGone, 1, 'g1', null).grid.hole, 10, 'the partner’s tenth');
  // Both walk off, each on their own account: their better ball is nobody's card, and is not waited for either.
  const bothGone = fb({ u_enkh: { status: 'WD' }, u_smith: { status: 'DQ' } });
  assert.equal(allFlights(flights.tnFlights(bothGone, null))[0].state, 'COMPLETED');
  assert.deepEqual(rows(bothGone).filter(r => r[2]), [['Энхжин Сараа', 'player', 'WD'], ['John Smith', 'player', 'DQ']]);
  // One ball a team: the team's card is the one that counts.
  const scr = drawn(SCRAMBLE(), TEAMS_TOGETHER);
  const scrGone = { ...scr, sp: { ...scr.sp, players: { ...scr.sp.players, 'u_enkh+u_smith': { ...scr.sp.players['u_enkh+u_smith'], status: 'DQ' } } } };
  assert.equal(allFlights(flights.tnFlights(scr, null))[0].state, 'LIVE');
  assert.equal(allFlights(flights.tnFlights(scrGone, null))[0].state, 'COMPLETED');
  assert.deepEqual(allFlights(flights.tnFlights(scrGone, null))[0].rows.map(r => [r.name, r.left]), [['Ганболд / Тэмүүлэн', ''], ['Энхжин / Smith', 'DQ']]);
  const memberGone = { ...scr, sp: { ...scr.sp, players: { ...scr.sp.players, u_smith: { ...scr.sp.players.u_smith, status: 'WD' } } } };
  assert.equal(allFlights(flights.tnFlights(memberGone, null))[0].state, 'LIVE', 'a member of a one-ball team is not a card');
});

test('a draw mended by hand is read as V1 reads it', () => {
  const all = allFlights(flights.tnFlights(ODD(), null));
  assert.deepEqual(all.map(f => [f.state, f.gid, f.number, f.teeTime, f.startHole, f.rows.map(r => r.name)]), [
    ['LIVE', 'g_bare', null, '', null, ['O’Neil <b>&</b> "Sons"', 'Тэмүүлэн Дорж']],
    ['UPCOMING', 'g_empty', 3, '08:20', null, []],
    ['COMPLETED', 'g_zero', 0, '07:50', null, ['Ганболд Бат']],
    ['COMPLETED', 'g_word', 'A', '08:30', 10, ['Энхжин Сараа']],
    ['COMPLETED', 'g_text', '2', '08:05', null, ['John Smith']]
  ], 'a flight with nobody in it waits for ever; a word for a number stands where the draw left it; a player the roster lacks is left out; a name is kept sign for sign');
});

// ---- One flight's card ----

// V1's open card, read back: its line, whether it says the round is complete,
// the way to the scorer, and the names down its first page with which of
// them lead to a card.
function readDetail(html) {
  const head = /<div style="font-size:0\.74rem;color:var\(--text-secondary\);font-weight:700;">([^<]*)<\/div>/.exec(html);
  const firstPage = html.split('<div class="spg-page">')[1] || '';
  return {
    head: unesc(head[1]),
    complete: html.includes(`>${t('spRoundComplete')}</div>`),
    enter: (/<a href="#\/spgroup\/([^"]*)"/.exec(html) || [])[1] ?? null,
    names: [...firstPage.matchAll(/<(a|span) class="spg-name( spg-pair)?"(?: href="#\/spcard\/([^"]*)")? title="([^"]*)"/g)]
      .map(m => [unesc(m[4]), m[2] ? 'pair' : 'row', m[3] ? unesc(m[3]) : null])
  };
}

test('a flight’s card is V1’s: its line, its rows, whether it is finished, the way to the scorer — for every flight and reader', () => {
  let read = 0;
  for (const [name, record] of FLIGHT_ZOO) {
    if (!hasTab(record)) continue;
    // As V1 reads it: nobody counted as gone (above).
    const tn = asV1Reads(record);
    for (const user of USERS) {
      const v1 = v1Tab(record, user);
      for (const f of allFlights(flights.tnFlights(tn, user))) {
        const label = `${name}, flight ${f.round}:${f.gid}, read by ${who(user)}`;
        const theirs = readDetail(v1.detail(`spf:${f.round}:${f.gid}`));
        const card = flights.tnFlight(tn, f.round, f.gid, user);
        assert.ok(card, label);
        assert.equal(headOf(card, [`R${card.round}`]), theirs.head, label);
        assert.equal(card.state === 'COMPLETED', theirs.complete, label);
        assert.equal(card.canEnter ? `${tn.id}/${card.round}/${card.gid}` : null, theirs.enter && unesc(theirs.enter), label);
        // The grid is V1's — the hole the flight is on, whether it is done, the holes that are whole — with nobody marked as gone.
        const grid = spFlightGrid(tn, f.round, f.gid);
        assert.deepEqual(card.grid, { ...grid, rows: grid.rows.map(r => ({ ...r, left: '' })) }, label);
        assert.deepEqual(
          card.grid.rows.map(r => [String(r.name), r.kind === 'pair' ? 'pair' : 'row', r.link ? `${tn.id}/${r.pid}` : null]),
          theirs.names, label,
        );
        // What the tab said of the flight, the card says too.
        assert.deepEqual(
          [card.round, card.gid, card.number, card.teeTime, card.startHole, card.state, card.thru, card.mine, card.canEnter],
          [f.round, f.gid, f.number, f.teeTime, f.startHole, f.state, f.thru, f.mine, f.canEnter], label,
        );
        read += 1;
      }
    }
  }
  assert.ok(read > 400, `the check read ${read} cards`);
});

test('a flight’s grid: every row hole by hole, the hole the flight is on, whether it is done', () => {
  const card = flights.tnFlight(DRAWN(), 2, 'g_2_b', GAN);
  assert.deepEqual([card.number, card.teeTime, card.startHole, card.state, card.thru, card.mine, card.canEnter], [2, '09:10', 1, 'LIVE', 12, true, true]);
  assert.equal(card.grid.holeCount, SP_HOLES);
  assert.equal(card.grid.hole, 10, 'the first hole a row still has empty');
  assert.equal(card.grid.complete, false);
  assert.deepEqual(card.grid.rows.map(r => [r.name, r.total.holesIn, r.total.gross, r.total.toPar, r.thru]), [
    ['Ганболд Бат', 12, 50, 1, '12'],
    ['Тэмүүлэн Дорж', 9, 36, 0, '9']
  ]);
  assert.deepEqual(card.grid.rows[0].holes.slice(0, 3).map(h => [h.hole, h.par, h.strokes, h.cls]), [[1, 5, 6, 'bogey'], [2, 4, 4, 'par'], [3, 4, 4, 'par']]);
  const done = flights.tnFlight(DRAWN(), 1, 'g_1_a', GAN);
  assert.deepEqual([done.state, done.grid.complete, done.mine, done.canEnter], ['COMPLETED', true, true, false], 'a finished flight is nobody’s to enter');
  assert.equal(flights.tnFlight(DRAWN(), 1, 'g_1_a', { ...NOBODY, role: 'admin' }).canEnter, false);
});

test('no card for a flight the tab does not show', () => {
  const tn = DRAWN();
  assert.equal(flights.tnFlight(tn, 1, 'g_none', GAN), null, 'a flight that is not there');
  assert.equal(flights.tnFlight(tn, 3, 'g_1_a', GAN), null, 'a round the tournament does not have');
  assert.equal(flights.tnFlight(tn, '1', 'g_1_a', GAN), null, 'the round is a number');
  assert.equal(flights.tnFlight(tn, 1.5, 'g_1_a', GAN), null);
  assert.equal(flights.tnFlight(tn, 1, null, GAN), null);
  assert.equal(flights.tnFlight(tn, 1, 'constructor', GAN), null, 'a word every object answers to is no flight');
  assert.equal(flights.tnFlight(tn, 1, '__proto__', GAN), null);
  assert.equal(flights.tnFlight(null, 1, 'g_1_a', GAN), null);
  // Flights left under a round the tournament no longer has: V1's open card would follow one, its tab shows none.
  const one = DRAWN({ rounds: 1, endDate: '2026-08-21' });
  assert.ok(v1Tab(one, GAN).detail('spf:2:g_2_a'), 'V1’s lines read a card there');
  assert.equal(flights.tnFlight(one, 2, 'g_2_a', GAN), null);
  assert.ok(flights.tnFlight(one, 1, 'g_1_a', GAN));
});

// A draw whose flights count how often their players are read — every flight's, or every one but those named.
function counted(tn, but = []) {
  let reads = 0;
  for (const [round, list] of Object.entries(tn.sp.groups)) {
    for (const [gid, g] of Object.entries(list)) {
      if (but.includes(`${round}:${gid}`)) continue;
      const players = g.players;
      Object.defineProperty(g, 'players', { get() { reads += 1; return players; }, enumerable: true, configurable: true });
    }
  }
  return { tn, reads: () => reads };
}

test('a flight’s card is read from its own flight: asking for one reads nothing of the rest of the draw', () => {
  for (const user of USERS) {
    const { tn, reads } = counted(DRAWN(), ['2:g_2_b']);
    const card = flights.tnFlight(tn, 2, 'g_2_b', user);
    assert.equal(reads(), 0, `read by ${who(user)}`);
    assert.deepEqual(card, flights.tnFlight(DRAWN(), 2, 'g_2_b', user), `the same card, read by ${who(user)}`);
  }
  // A field of twelve, three to a flight: the third flight alone.
  const twelve = counted(TWELVE(), ['1:g3']);
  assert.ok(flights.tnFlight(twelve.tn, 1, 'g3', GAN).mine);
  assert.equal(twelve.reads(), 0);
  // The tab reads every flight, as it must — the count is one that counts.
  const all = counted(DRAWN());
  flights.tnFlights(all.tn, GAN);
  assert.ok(all.reads() >= 4, `the tab read the flights ${all.reads()} times`);
  // And a flight that is not there is not looked for among the others.
  const none = counted(DRAWN());
  assert.equal(flights.tnFlight(none.tn, 1, 'g_none', GAN), null);
  assert.equal(none.reads(), 0);
});
