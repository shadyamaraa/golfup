// packages/core/src/tournament-page.js — a tournament's own page, apart from
// any screen. V1's page still carries its own lines for all of it: src/app.js
// decides the tabs, ranks the board and marks each line's movement, draws the
// cut, finds the member's card and lays out the draw and the facts;
// src/tournament-media.js and src/media.js read the pictures and the
// addresses a record carries. The V2 app reads all of it from the shared
// file. So this file keeps V1's lines from src/app.js as they stood on
// 2026-12-08, word for word, imports V1's own media modules as they are
// today, and checks the shared rules against both — and says where the
// shared file parts from V1 on purpose. Nothing here reads a database.

// V1's media module pulls in i18n.js, which reads localStorage when it is
// loaded: a stand-in, pinned to English so the words can be named.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
const v1media = await import('../src/tournament-media.js');
const v1 = await import('../src/media.js');
const { t } = await import('../src/i18n.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../packages/core/src/tournament-page.js';
import * as list from '../packages/core/src/tournament-list.js';
import {
  SP_HOLES, courseByKey, tnScoring, tnHigherWins, tnIsTeam, tnTeamSize, tnHasDivisions, entryDivision,
  spActive, spHasHcp, spEntries, spMetricFor, spFieldComplete, spGroupList, spPlayerGroup, spTodayRound, spTeeOffMs,
} from '../packages/core/src/strokeplay.js';
import * as tsheet from '../packages/core/src/tournament-sheet.js';
import { tnKind, tnRosterCount } from '../packages/core/src/matchplay.js';
import { courseTees } from '../packages/core/src/courses.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, HOUR, DAY, day, card, FIELD, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET,
  CUP_LIVE, CUP_EMPTY, DRAW, ZOO, momentsOf, stamp,
} from './tournament-zoo.mjs';

// ---- V1's own lines, as src/app.js had them on 2026-12-08 ----
// Word for word. What they read from the page around them is stood in for
// here: the signed-in member (`currentUser`, set by `as`), the clock
// (`Date.now`, set by `at`), the reader's gross or net switch (`tnSpMetric`)
// and the round chosen on the schedule tab (`tnSchedRound`). Where V1 writes
// its answer straight into the page, the lines that work the answer out are
// kept and handed back as they are.

let currentUser = null;
let tnSpMetric = 'gross';
let tnSchedRound = null;

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function tnDayMs(dateStr) {
  if (!dateStr) return null;
  const ms = new Date(`${dateStr}T00:00:00`).getTime();
  return isNaN(ms) ? null : ms;
}
function tnStatus(tn) {
  if (tn?.status === 'live' || tn?.status === 'final' || tn?.status === 'upcoming') return tn.status;
  const start = tnDayMs(tn?.startDate);
  if (start === null) return 'upcoming';
  const now = Date.now();
  if (now < start) return 'upcoming';
  // Every card in: the tournament is over the moment the last score lands,
  // whatever the calendar says — and a score cleared brings it back. The
  // admin's stored status, above, still wins either way.
  if (spActive(tn) && spFieldComplete(tn)) return 'final';
  const end = tnDayMs(tn?.endDate || tn?.startDate);
  if (end !== null && now >= end + 86400000) return 'final';
  return 'live';
}
function tnBoards(tn) {
  // In-app scoring recomputes its entries from tn.sp on every call; a
  // legacy record ranks its stored snapshot.
  const b = tnForBoard(tn);
  const higherWins = tnHigherWins(tn);
  return tsheet.rankByDivision(b?.entries, {
    cutAfterRound: b?.cutAfterRound,
    cutSize: b?.cutSize,
    higherWins
  }).map(board => ({ division: board.division, ranked: tnWithDeltas(board.entries, higherWins) }));
}
function tnActiveRound(tn) {
  return tsheet.activeRound(tnForBoard(tn)?.entries, tn?.currentRound);
}
function tnWithDeltas(ranked, higherWins = false) {
  let current = 0;
  ranked.forEach(e => (e.rounds || []).forEach((v, i) => {
    if (v !== null && v !== undefined && v !== '') current = Math.max(current, i + 1);
  }));
  if (current < 2) return ranked;

  const prevTotal = (e) => {
    const parts = (e.rounds || []).slice(0, current - 1)
      .filter(v => v !== null && v !== undefined && v !== '')
      .map(Number).filter(v => !isNaN(v));
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  };
  const prior = ranked.map(e => ({ e, v: prevTotal(e) }))
    .filter(x => x.v !== null && x.e.rank !== Infinity)
    .sort((a, b) => (higherWins ? b.v - a.v : a.v - b.v));

  const prevRank = new Map();
  let pos = 0;
  prior.forEach((x, i) => {
    if (i === 0 || prior[i - 1].v !== x.v) pos = i + 1;
    prevRank.set(x.e, pos);
  });

  return ranked.map(e => {
    const p = prevRank.get(e);
    return p ? { ...e, prevRank: p, delta: p - e.rank } : e;
  });
}
function tnForBoard(tn) {
  if (!spActive(tn)) return tn;
  // Stableford is the tournament's own setting and is already played off
  // handicap, so the viewer's gross/net preference does not reach it.
  const metric = spMetricFor(tn, tnSpMetric === 'net' && spHasHcp(tn) ? 'net' : 'gross');
  return { ...tn, entries: spEntries(tn, metric) };
}
function tnFormatText(tn) {
  const key = {
    stroke: 'fmtStroke', match: 'fmtMatch', ryder: 'fmtRyder',
    scramble: 'fmtScramble', fourball: 'fmtFourball', foursome: 'fmtFoursome'
  }[tn?.format];
  return key ? t(key) : (tn?.format || '');
}
function tnThruText(tn, entry) {
  if (tsheet.isRetired(entry.status)) return String(entry.status).toUpperCase();
  const state = tnStatus(tn);
  if (state === 'final') return 'F';
  if (state === 'live') return entry.thru || '–';
  return '–';
}
function isMatchPlay(tn) {
  return tnKind(tn) !== 'stroke';
}
function tnTabsFor(tn) {
  const tabs = [];
  if (isMatchPlay(tn)) tabs.push('match');
  if (!isMatchPlay(tn) || (tn.entries || []).length) tabs.push('board');
  // Stroke play's Match Center: the flights as cards, once a round is drawn.
  if (!isMatchPlay(tn) && Object.values(tn?.sp?.groups || {}).some(r => r && Object.keys(r).length)) tabs.push('flights');
  // The draw and the facts as tabs of their own, for every kind alike: the
  // schedule shows its empty state until a round has flights, and the info
  // tab carries the course, its tee, PAR, the cut and the rulebook (the
  // Match Center's 📖 jumps here).
  tabs.push('schedule', 'info');
  return tabs;
}
// paintTournamentPage: the two facts beside the days.
function v1Facts(tn) {
  const roundsFact = !tn.rounds ? ''
    : tnKind(tn) === 'stroke' ? `${tn.rounds * SP_HOLES} ${t('tnHoles').toLowerCase()}`
      : `${tn.rounds} ${t('tnRounds')}`;
  const formatFact = tnIsTeam(tn)
    ? `${tnFormatText(tn)} · ${tnTeamSize(tn)} ${t('tnPlayers')}`
    : tnFormatText(tn);
  return [formatFact, roundsFact];
}
// tnInfoHTML: its rows. The days are worded by each app in its own way, so
// they stand here as the record has them.
const tnDatesText = (tn) => [tn.startDate, tn.endDate].filter(Boolean).join(' – ');
function v1InfoRows(tn) {
  const teeText = (x, rating, slope) => {
    const numbers = rating && slope ? `${rating}/${slope}` : x ? `${x.rating}/${x.slope}` : '';
    return [x?.label, numbers].filter(Boolean).join(' · ');
  };
  const tee = courseTees(tn.course).find(x => x.key === tn.tee);
  const womenTee = courseTees(tn.course).find(x => x.key === tn.womenTee);
  const count = tnRosterCount(tn);
  const rows = [
    [t('location'), [tn.venue, tn.city].filter(Boolean).join(' · ')],
    [t('date'), tnDatesText(tn)],
    [t('gameFormat'), tnFormatText(tn)],
    [t('spCourse'), courseByKey(tn.course)?.name || ''],
    [t('spTee'), teeText(tee, tn.rating, tn.slope)],
    tnHasDivisions(tn) ? [t('spWomenTee'), (womenTee ? teeText(womenTee, tn.womenRating, tn.womenSlope) : '') || t('spWomenTeeSame')] : ['', ''],
    [t('tnFPar'), tn.par],
    tnKind(tn) === 'stroke'
      ? [t('tnHoles'), tn.rounds ? tn.rounds * SP_HOLES : null]
      : [t('tnRounds'), tn.rounds],
    tnKind(tn) === 'stroke'
      ? [t('spScoring'), tnScoring(tn) === 'stableford' ? t('spScoringStableford') : t('spScoringStrokes')]
      : ['', ''],
    tn.cutAfterRound ? [t('tnFCutAfter'), `R${tn.cutAfterRound}${tn.cutSize ? ` · ${tn.cutSize}` : ''}`] : ['', ''],
    tnHasDivisions(tn) ? [t('spDivisions'), t('spDivisionsGender')] : ['', ''],
    tnIsTeam(tn)
      ? [t('spTeamSize'), tnTeamSize(tn) === 2 ? t('spTeamSize2') : t('spTeamSize4')]
      : ['', ''],
    [t('tnPlayers'), count || tn.maxPlayers || null]
  ].filter(([, v]) => v !== undefined && v !== null && v !== '');
  return rows.map(([k, v]) => [k, String(v)]);
}
// renderTnBoard: the member's way to their card.
function v1Door(tn) {
  const myPid = spActive(tn) && currentUser
    ? Object.keys(tn.sp.players).find(pid =>
      pid === currentUser.id || tn.sp.players[pid]?.userId === currentUser.id)
    : null;
  const spRound = spActive(tn) ? spTodayRound(tn, tnActiveRound(tn)) : 1;
  const myGid = myPid ? spPlayerGroup(tn.sp.players, myPid, spRound) : null;
  const myCardHref = myGid
    ? `#/spgroup/${esc(tn.id)}/${spRound}/${esc(myGid)}`
    : myPid ? `#/spscore/${esc(tn.id)}/${esc(myPid)}` : null;
  let myTeeWait = null;
  const myTee = myGid ? tn.sp?.groups?.[spRound]?.[myGid]?.teeTime : null;
  if (myCardHref && myTee) {
    const opens = spTeeOffMs(tn, spRound, myTee);
    if (opens !== null && Date.now() < opens) myTeeWait = myTee;
  }
  return { myPid, spRound, myCardHref, myTeeWait };
}
// renderTnBoard: the «Хуваарь» tab — what it works out, flight by flight.
function v1Schedule(tn) {
  const myPid = spActive(tn) && currentUser
    ? Object.keys(tn.sp.players).find(pid =>
      pid === currentUser.id || tn.sp.players[pid]?.userId === currentUser.id)
    : null;
  const spRound = spActive(tn) ? spTodayRound(tn, tnActiveRound(tn)) : 1;
  const roundCount = spActive(tn) ? Math.max(1, Number(tn.rounds) || 1) : 1;
  const drawnRounds = Array.from({ length: roundCount }, (_, i) => i + 1)
    .filter(r => spGroupList(tn, r).length);
  const schedRound = tnSchedRound && tnSchedRound <= roundCount ? tnSchedRound : spRound;
  const myGidHere = myPid ? spPlayerGroup(tn.sp.players, myPid, schedRound) : null;
  const spGroups = spActive(tn) ? spGroupList(tn, schedRound) : [];
  const schedHasHole = spGroups.some(g => g.startHole);
  return {
    drawnRounds, schedRound, schedHasHole,
    groups: spGroups.map(g => {
      const pids = Object.keys(g.players || {});
      const mine = !!myGidHere && g.gid === myGidHere;
      const canIn = currentUser && (['admin', 'marshal'].includes(currentUser.role)
        || (myPid && g.players?.[myPid]));
      const divs = tnHasDivisions(tn) ? [...new Set(pids.map(pid => entryDivision(tn.sp.players, pid)))] : [];
      return {
        gid: g.gid, number: esc(g.number ?? ''), teeTime: esc(g.teeTime || '–'), startHole: g.startHole ? esc(g.startHole) : '–',
        mine, canIn: !!canIn, division: divs.length === 1 ? divs[0] : null,
        players: pids.map(pid => {
          const p = tn.sp.players[pid] || {};
          const hcp = Number.isFinite(Number(p.hcp)) ? `(${t('spHcp')} ${esc(p.hcp)})` : '';
          const tag = divs.length > 1 ? entryDivision(tn.sp.players, pid) : null;
          return [esc(p.name || pid), hcp, tag];
        })
      };
    })
  };
}
// renderTnList: where the cut falls while it is still ahead. `q` is what is typed in the search field.
function v1CutBubble(tn, board, q = '') {
  const cutSize = Number(tn.cutSize) || 0;
  const boardRound = tsheet.activeRound(board.ranked, tn?.currentRound);
  const cutPending = cutSize && Number(tn.cutAfterRound) >= boardRound;
  if (!cutPending || q) return null;
  const inPlay = board.ranked.filter(e => e.rank !== Infinity);
  if (inPlay.length <= cutSize) return null;
  const edge = Number(inPlay[cutSize - 1].total);
  let last = cutSize - 1;
  while (last + 1 < inPlay.length && Number(inPlay[last + 1].total) === edge) last++;
  return inPlay[last];
}

// ---- The stand-ins ----

const realNow = Date.now;
/** Run `fn` with the clock stopped at `ms`: V1 reads Date.now() itself. */
function at(ms, fn) {
  Date.now = () => ms;
  try { return fn(); } finally { Date.now = realNow; }
}
/** Run `fn` as a signed-in member, or as nobody. */
function as(user, fn) {
  const before = currentUser;
  currentUser = user;
  try { return fn(); } finally { currentUser = before; }
}
/** Run `fn` with the reader's switch on gross or on net. */
function reading(metric, fn) {
  tnSpMetric = metric;
  try { return fn(); } finally { tnSpMetric = 'gross'; }
}

// ---- More tournaments: what a page shows that a list does not ----

const R1 = day('2026-08-21');
const R2 = day('2026-08-22');

// The same stroke play with both rounds drawn: two flights a round, the
// second round's off two tees.
function DRAWN(extra = {}) {
  const tn = OPEN(extra);
  const groups = {
    1: {
      g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
      g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } }
    },
    2: {
      g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
      g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } }
    }
  };
  tn.sp.groups = groups;
  for (const [round, flights] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(flights)) {
      for (const pid of Object.keys(g.players)) {
        tn.sp.players[pid] = { ...tn.sp.players[pid], groups: { ...tn.sp.players[pid].groups, [round]: gid } };
      }
    }
  }
  return tn;
}
// A draw somebody mended by hand.
function ODD_DRAW() {
  const tn = DRAWN();
  tn.sp.groups[1].g_1_a.number = 0;
  delete tn.sp.groups[1].g_1_b.number;
  delete tn.sp.groups[1].g_1_b.teeTime;
  tn.sp.groups[1].g_1_b.players = { u_gone: true };
  return tn;
}
// Only the first round drawn, and only it played.
function DRAWN_R1() {
  const tn = DRAWN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } } });
  delete tn.sp.groups[2];
  for (const p of Object.values(tn.sp.players)) delete p.groups[2];
  return tn;
}
// A field of eight over two rounds, for the cut and for who moved.
const EIGHT = (r2 = {}, extra = {}) => {
  const r1 = { a: -4, b: -2, c: -2, d: 0, e: 0, f: 1, g: 3, h: 5 };
  const players = {}, scores = {};
  for (const k of Object.keys(r1)) {
    players[`u_${k}`] = { name: `Player ${k.toUpperCase()}`, userId: `u_${k}`, hcp: 10 };
    scores[`u_${k}`] = { 1: card(r1[k]), ...(k in r2 ? { 2: card(...[].concat(r2[k])) } : {}) };
  }
  return {
    id: 't_eight', name: 'Club Championship', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club', city: 'Ulaanbaatar',
    par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22', ...extra, sp: { players, scores }
  };
};
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const PAGE_ZOO = [
  ...ZOO,
  ['both rounds drawn', DRAWN()],
  ['both rounds drawn, in divisions', DRAWN({ spDivisions: 'gender' })],
  ['the first round drawn and played', DRAWN_R1()],
  ['a round drawn with nobody in a flight', { ...OPEN(), sp: { ...OPEN().sp, groups: { 1: { g_1_x: { number: 1, teeTime: '08:00' } } } } }],
  ['a draw that was taken away again', { ...OPEN(), sp: { ...OPEN().sp, groups: { 1: {} } } }],
  ['both rounds drawn, the first being played', DRAWN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) } } })],
  ['a draw, and no count of rounds', (() => { const { rounds: _, ...tn } = DRAWN_R1(); return tn; })()],
  ['flights left behind by a field that was taken away', { id: 't_left', name: 'Left behind', format: 'stroke', rounds: 2, startDate: '2026-08-21', sp: { groups: DRAWN().sp.groups } }],
  ['a flight numbered nought, one with no number and no tee time, a player the roster does not have', ODD_DRAW()],
  ['a field of eight, the first round in', EIGHT()],
  ['a field of eight, the cut still ahead', EIGHT({}, { cutAfterRound: 1, cutSize: 3 })],
  ['a field of eight, the cut made', EIGHT({ a: [1, 9], b: [-3, 9], c: [0, 6] }, { cutAfterRound: 1, cutSize: 3 })],
  ['a field of eight, everybody into the second round', EIGHT({ a: 2, b: -3, c: 0, d: -4, e: [1, 9], f: [0, 12], g: [-1, 3], h: [0, 1] })],
  ['a tee, the women their own, the days and the city', OPEN({
    city: 'Ulaanbaatar', tee: 'blue', rating: 71.9, slope: 133, womenTee: 'red', womenRating: 69.1, womenSlope: 122,
    spDivisions: 'gender', cutAfterRound: 1, cutSize: 2, description: 'Two rounds.\nShotgun on the second day.', updatedAt: R2 + 9 * HOUR
  })],
  ['a tee by its name alone', OPEN({ tee: 'white' })],
  ['a tee’s numbers and no name', OPEN({ rating: 70.1, slope: 125 })],
  ['in divisions, the women on the main tee', OPEN({ tee: 'blue', spDivisions: 'gender' })],
  ['in divisions, a women’s tee the course does not have', OPEN({ tee: 'blue', womenTee: 'pink', womenRating: 70, womenSlope: 120, spDivisions: 'gender' })],
  ['a field still to be filled', { id: 't_max', name: 'Open Day', format: 'stroke', startDate: '2026-10-03', maxPlayers: 48 }],
  ['a format the app does not know', { id: 't_x', name: 'Texas', format: 'texas', rounds: 1, startDate: '2026-08-21' }],
  ['a foursome', { ...SCRAMBLE(), id: 't_fs', format: 'foursome' }],
  ['a scramble in fours', { ...SCRAMBLE(), id: 't_s4', spTeamSize: 4 }]
];

const USERS = [null, GAN, TEM, ENKH, SMITH, NOBODY, { ...NOBODY, role: 'admin' }, { ...NOBODY, role: 'marshal' }, { ...GAN, role: 'admin' }];
const who = (u) => (u ? `${u.id}${u.role ? `/${u.role}` : ''}` : 'nobody');

// ---- The tabs ----

test('the tabs are V1’s, for every record', () => {
  for (const [name, tn] of PAGE_ZOO) assert.deepEqual(page.tnTabs(tn), tnTabsFor(tn), name);
});

test('stroke play: the board, the flights once a round is drawn, the schedule, the facts', () => {
  assert.deepEqual(page.tnTabs(OPEN()), ['board', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs(DRAWN()), ['board', 'flights', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs({ ...OPEN(), sp: { ...OPEN().sp, groups: { 1: {} } } }), ['board', 'schedule', 'info'], 'a round with no flights is not drawn');
  assert.deepEqual(page.tnTabs(SHEET()), ['board', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs(null), ['board', 'schedule', 'info']);
});

test('match play: the matches first, and a board only where the record carries one', () => {
  assert.deepEqual(page.tnTabs(CUP_LIVE()), ['match', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs(DRAW()), ['match', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs({ ...CUP_LIVE(), entries: SHEET().entries }), ['match', 'board', 'schedule', 'info']);
  assert.deepEqual(page.tnTabs({ ...CUP_LIVE(), sp: DRAWN().sp }), ['match', 'schedule', 'info'], 'no flights tab on match play, whatever was left on it');
});

// ---- The line under the name ----

function wordedFacts(tn) {
  const f = page.tnFacts(tn);
  const format = f.formatKey ? t(f.formatKey) : f.format;
  return [
    f.teamSize ? `${format} · ${f.teamSize} ${t('tnPlayers')}` : format,
    f.holes !== null ? `${f.holes} ${t('tnHoles').toLowerCase()}` : f.rounds !== null ? `${f.rounds} ${t('tnRounds')}` : ''
  ];
}

test('the format and the length are V1’s, for every record', () => {
  for (const [name, tn] of PAGE_ZOO) assert.deepEqual(wordedFacts(tn), v1Facts(tn), name);
});

test('stroke play is counted in holes, anything else in rounds; a team event says its size', () => {
  assert.deepEqual(page.tnFacts(OPEN()), { format: 'stroke', formatKey: 'fmtStroke', teamSize: null, holes: 36, rounds: null });
  assert.deepEqual(page.tnFacts({ format: 'ryder', rounds: 3 }), { format: 'ryder', formatKey: 'fmtRyder', teamSize: null, holes: null, rounds: 3 });
  assert.deepEqual(page.tnFacts(SCRAMBLE()), { format: 'scramble', formatKey: 'fmtScramble', teamSize: 2, holes: 18, rounds: null });
  assert.equal(page.tnFacts({ ...SCRAMBLE(), spTeamSize: 4 }).teamSize, 4);
  assert.equal(page.tnFacts(FOURBALL()).teamSize, 2);
  assert.deepEqual(page.tnFacts({ format: 'stroke', rounds: '2' }).holes, 36, 'a count kept as text');
  assert.deepEqual(page.tnFacts({}), { format: '', formatKey: null, teamSize: null, holes: null, rounds: null });
  assert.deepEqual(page.tnFacts(null), { format: '', formatKey: null, teamSize: null, holes: null, rounds: null });
});

test('a format the app does not know is handed over as the record wrote it', () => {
  assert.deepEqual(page.tnFacts({ format: 'texas', rounds: 1 }), { format: 'texas', formatKey: null, teamSize: null, holes: 18, rounds: null });
});

test('parting from V1: a format or a length that is no such thing is left out', () => {
  // V1 looks the format up in a plain object, so a word every object answers to finds something there.
  assert.equal(page.tnFacts({ format: 'constructor' }).formatKey, null);
  assert.equal(page.tnFacts({ format: 'toString' }).formatKey, null);
  assert.equal(page.tnFacts({ format: 7 }).format, '');
  // V1 multiplies whatever is there: «NaN holes».
  assert.equal(v1Facts({ format: 'stroke', rounds: 'two' })[1], 'NaN holes');
  for (const rounds of ['two', -1, 0, NaN, Infinity, {}, [], true]) {
    assert.equal(page.tnFacts({ format: 'stroke', rounds }).holes, rounds === true ? 18 : null, String(rounds));
    assert.equal(page.tnFacts({ format: 'ryder', rounds }).rounds, rounds === true ? 1 : null, String(rounds));
  }
});

// ---- The board ----

test('the board is V1’s — the same lines, ranked and marked the same — gross and net, for every record', () => {
  for (const [name, tn] of PAGE_ZOO) {
    for (const metric of ['gross', 'net']) {
      const mine = page.pageBoards(tn, metric === 'net');
      const theirs = reading(metric, () => tnBoards(tn));
      assert.deepEqual(mine, theirs, `${name} (${metric})`);
      assert.deepEqual(page.pageEntries(tn, metric === 'net'), reading(metric, () => tnForBoard(tn)?.entries), `${name} (${metric}): entries`);
    }
  }
});

test('net is offered where the tournament is scored in the app, somebody has a handicap, and it is not Stableford', () => {
  assert.equal(page.canNet(OPEN()), true);
  assert.equal(page.canNet(OPEN({ spScoring: 'stableford' })), false);
  assert.equal(page.canNet(SHEET()), false);
  assert.equal(page.canNet({ ...OPEN(), sp: { players: { p_a: { name: 'A' }, p_b: { name: 'B' } }, scores: {} } }), false, 'nobody has a handicap');
  assert.equal(page.canNet(CUP_LIVE()), false);
  assert.equal(page.canNet(null), false);
  // Asked for net where there is none to give, the board stays gross.
  const bare = { ...OPEN(), sp: { players: { p_a: { name: 'A' } }, scores: { p_a: { 1: card(2) } } } };
  assert.deepEqual(page.pageBoards(bare, true), page.pageBoards(bare, false));
  // And Stableford is the same board whichever way the switch stands.
  const stb = OPEN({ spScoring: 'stableford' });
  assert.deepEqual(page.pageBoards(stb, true), page.pageBoards(stb, false));
});

test('net takes each line’s handicap off every round it has posted', () => {
  const gross = page.pageBoards(OPEN({ scores: ALL_IN() }), false)[0].ranked;
  const net = page.pageBoards(OPEN({ scores: ALL_IN() }), true)[0].ranked;
  const of = (rows, pid) => rows.find(e => e.pid === pid);
  assert.equal(of(gross, 'u_gan').total, -5);
  assert.equal(of(net, 'u_gan').total, -5 - 2 * 8);
  assert.equal(of(net, 'u_enkh').total, 6 - 2 * 20);
  assert.equal(of(net, 'p_guest').total, of(gross, 'p_guest').total, 'no handicap, nothing off');
  assert.equal(net[0].pid, 'u_enkh', 'and the board is ranked on it');
});

const moves = (board) => board.ranked.map(e => [e.pid, e.posLabel, e.prevRank ?? null, e.delta ?? null]);

test('who moved since the round before: the places gained, none until a second round has a score', () => {
  assert.deepEqual(moves(page.pageBoards(EIGHT())[0]).map(m => m.slice(2)), Array(8).fill([null, null]), 'one round in: nobody has moved');
  const tn = EIGHT({ a: 2, b: -3, c: 0, d: -4, e: [1, 9], f: [0, 12], g: [-1, 3], h: [0, 1] });
  assert.deepEqual(moves(page.pageBoards(tn)[0]), [
    ['u_b', '1', 2, 1],          // −2, then −3: from T2 to the top
    ['u_d', '2', 4, 2],          // level, then −4
    ['u_a', 'T3', 1, -2],        // led at −4, then +2
    ['u_c', 'T3', 2, -1],
    ['u_e', 'T5', 4, -1],
    ['u_f', 'T5', 6, 1],
    ['u_g', '7', 7, 0],
    ['u_h', '8', 8, 0]
  ]);
});

test('a line that held no place then, or holds none now, is not marked', () => {
  // G withdrew after the first round; H did not play it.
  const tn = EIGHT({ a: 0, b: 0, h: 0 });
  tn.sp.players.u_g.status = 'WD';
  delete tn.sp.scores.u_h[1];
  const rows = Object.fromEntries(moves(page.pageBoards(tn)[0]).map(m => [m[0], m.slice(1)]));
  assert.deepEqual(rows.u_g, ['WD', null, null]);
  assert.deepEqual(rows.u_h.slice(1), [null, null], 'no first round: nowhere to have moved from');
  assert.deepEqual(rows.u_a, ['1', 1, 0]);
});

test('Stableford: more points is further up, then as now', () => {
  const tn = EIGHT({ a: 4, h: -6 }, { spScoring: 'stableford' });
  const rows = Object.fromEntries(moves(page.pageBoards(tn)[0]).map(m => [m[0], m.slice(1)]));
  const theirs = Object.fromEntries(tnBoards(tn)[0].ranked.map(e => [e.pid, [e.posLabel, e.prevRank ?? null, e.delta ?? null]]));
  assert.deepEqual(rows, theirs);
  assert.ok(rows.u_h[2] > 0, 'the last after one round climbed');
  assert.ok(rows.u_a[2] <= 0);
});

test('withMoves is V1’s on any ranked list, and leaves a list of one round as it was handed', () => {
  const ranked = tsheet.rankEntries(SHEET().entries);
  assert.deepEqual(page.withMoves(ranked), tnWithDeltas(ranked));
  assert.deepEqual(page.withMoves(ranked, true), tnWithDeltas(ranked, true));
  const one = tsheet.rankEntries([{ name: 'A', total: -1, rounds: [-1] }, { name: 'B', total: 2, rounds: [2] }]);
  assert.equal(page.withMoves(one), one);
  assert.deepEqual(page.withMoves([]), []);
});

// ---- How far round ----

test('how far round a line is: V1’s answer for every line of every record at every moment', () => {
  for (const [name, tn] of PAGE_ZOO) {
    for (const ms of momentsOf(tn)) {
      const state = list.tnState(tn, ms);
      for (const board of page.pageBoards(tn)) {
        for (const e of board.ranked) {
          assert.equal(page.thruText(e, state), at(ms, () => tnThruText(tn, e)), `${name} @ ${stamp(ms)}: ${e.name}`);
        }
      }
    }
  }
});

test('how far round: a withdrawal says so; over is «F»; to come has nothing', () => {
  assert.equal(page.thruText({ thru: '12' }, 'live'), '12');
  assert.equal(page.thruText({ thru: 'F' }, 'live'), 'F');
  assert.equal(page.thruText({ thru: '' }, 'live'), '–');
  assert.equal(page.thruText({}, 'live'), '–');
  assert.equal(page.thruText({ thru: '12' }, 'final'), 'F');
  assert.equal(page.thruText({ thru: '12' }, 'upcoming'), '–');
  for (const state of ['live', 'final', 'upcoming']) {
    assert.equal(page.thruText({ thru: '9', status: 'wd' }, state), 'WD');
    assert.equal(page.thruText({ thru: '9', status: 'DQ' }, state), 'DQ');
  }
  assert.equal(page.thruText({ thru: '9', status: 'CUT' }, 'live'), '9', 'missing the cut is not withdrawing: the line keeps what it played');
  assert.equal(page.thruText(null, 'live'), '–');
});

// ---- The cut ----

test('where the cut falls while it is ahead is where V1 draws it, for every record', () => {
  for (const [name, tn] of PAGE_ZOO) {
    for (const metric of ['gross', 'net']) {
      for (const board of page.pageBoards(tn, metric === 'net')) {
        assert.equal(page.cutEdge(board, tn), v1CutBubble(tn, board), `${name} (${metric}, ${board.division})`);
      }
    }
  }
});

test('the cut still ahead: under the last line that would make it, and everybody level with it', () => {
  const tn = EIGHT({}, { cutAfterRound: 1, cutSize: 3 });
  const [board] = page.pageBoards(tn);
  assert.deepEqual(board.ranked.map(e => [e.pid, e.total]), [
    ['u_a', -4], ['u_b', -2], ['u_c', -2], ['u_d', 0], ['u_e', 0], ['u_f', 1], ['u_g', 3], ['u_h', 5]
  ]);
  assert.equal(page.cutEdge(board, tn).pid, 'u_c', 'the third place');
  assert.equal(page.cutEdge(board, { ...tn, cutSize: 2 }).pid, 'u_c', 'B and C are level: both make it');
  assert.equal(page.cutEdge(board, { ...tn, cutSize: 4 }).pid, 'u_e', 'D and E are level on the fourth place');
  assert.equal(page.cutEdge(board, { ...tn, cutSize: 1 }).pid, 'u_a');
  assert.equal(page.cutEdge(board, { ...tn, cutSize: 7 }).pid, 'u_g');
});

test('no line to draw: no cut, a cut that lets everybody through, a cut that has been made', () => {
  const [board] = page.pageBoards(EIGHT());
  assert.equal(page.cutEdge(board, EIGHT()), null, 'a tournament with no cut');
  assert.equal(page.cutEdge(board, EIGHT({}, { cutAfterRound: 1 })), null, 'a round named and no size');
  assert.equal(page.cutEdge(board, EIGHT({}, { cutSize: 3 })), null, 'a size and no round');
  assert.equal(page.cutEdge(board, EIGHT({}, { cutAfterRound: 1, cutSize: 8 })), null, 'everybody makes it');
  assert.equal(page.cutEdge(board, EIGHT({}, { cutAfterRound: 1, cutSize: 20 })), null);
  // The second round is under way: the cut has been made, and the lines that missed it say so.
  const made = EIGHT({ a: [1, 9], b: [-3, 9], c: [0, 6] }, { cutAfterRound: 1, cutSize: 3 });
  const [after] = page.pageBoards(made);
  assert.equal(page.cutEdge(after, made), null);
  assert.deepEqual(after.ranked.filter(e => e.status === 'CUT').map(e => e.pid), ['u_d', 'u_e', 'u_f', 'u_g', 'u_h']);
  assert.equal(page.cutEdge(null, made), null);
  assert.equal(page.cutEdge({ ranked: [] }, EIGHT({}, { cutAfterRound: 1, cutSize: 3 })), null);
});

test('a withdrawal is not counted towards the cut', () => {
  const tn = EIGHT({}, { cutAfterRound: 1, cutSize: 3 });
  tn.sp.players.u_b.status = 'WD';
  const [board] = page.pageBoards(tn);
  assert.equal(page.cutEdge(board, tn).pid, 'u_e', 'A, C, then D and E level on the third place');
});

test('the cut counts the lines in play: with no more of them than it lets through, there is no line to draw', () => {
  const tn = EIGHT({}, { cutAfterRound: 1, cutSize: 6 });
  for (const k of ['u_f', 'u_g', 'u_h']) tn.sp.players[k].status = 'WD';
  const [board] = page.pageBoards(tn);
  assert.equal(board.ranked.filter(e => e.rank !== Infinity).length, 5);
  assert.equal(page.cutEdge(board, tn), null, 'five in play, six make it');
  assert.equal(v1CutBubble(tn, board), null);
  assert.equal(page.cutEdge(board, { ...tn, cutSize: 4 }).pid, 'u_e');
});

test('a board nobody has a round on is in the round the record says', () => {
  // Lines kept from a sheet: totals, and no round by round.
  const sheet = (extra) => ({
    id: 't_sheet', name: 'From the sheet', format: 'stroke', rounds: 2, cutAfterRound: 1, cutSize: 2, ...extra,
    entries: [{ name: 'A', total: -3 }, { name: 'B', total: -1 }, { name: 'C', total: 0 }, { name: 'D', total: 4 }]
  });
  const first = sheet({});
  const [board] = page.pageBoards(first);
  assert.equal(page.cutEdge(board, first).name, 'B', 'no round named: the first, and the cut is ahead');
  assert.equal(v1CutBubble(first, board).name, 'B');
  const second = sheet({ currentRound: 2 });
  assert.equal(page.cutEdge(page.pageBoards(second)[0], second), null, 'the record says the second round: the cut is behind');
  assert.equal(v1CutBubble(second, page.pageBoards(second)[0]), null);
});

test('each division has its own cut', () => {
  const tn = OPEN({ spDivisions: 'gender', cutAfterRound: 2, cutSize: 1, scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(1) } } });
  const boards = page.pageBoards(tn);
  assert.deepEqual(boards.map(b => [b.division, page.cutEdge(b, tn)?.pid ?? null]), [['male', 'u_tem'], ['female', null]]);
});

test('parting from V1: a cut size that is no count draws no line, where V1’s page stops', () => {
  const [board] = page.pageBoards(EIGHT());
  for (const cutSize of [-2, 0, 'three', null, NaN]) {
    assert.equal(page.cutEdge(board, EIGHT({}, { cutAfterRound: 1, cutSize })), null, String(cutSize));
  }
  assert.equal(page.cutEdge(board, EIGHT({}, { cutAfterRound: 1, cutSize: 2.9 })).pid, 'u_c', 'a part of a place is not a place');
  assert.throws(() => v1CutBubble(EIGHT({}, { cutAfterRound: 1, cutSize: -2 }), board));
});

// ---- Results, and being told ----

test('results to lead to: once somebody can be named, or once it is over; never before it starts', () => {
  const open = OPEN();
  assert.equal(page.hasResults(open, 'live'), true);
  assert.equal(page.hasResults(open, 'final'), true);
  assert.equal(page.hasResults(open, 'upcoming'), false);
  assert.equal(page.hasResults(OPEN({ scores: {} }), 'live'), false, 'nobody has a score');
  assert.equal(page.hasResults(OPEN({ scores: {} }), 'final'), true, 'over is over');
  assert.equal(page.hasResults(DRAW(), 'live'), false, 'nobody leads a draw of singles');
  assert.equal(page.hasResults(DRAW(), 'final'), true);
  assert.equal(page.hasResults(CUP_LIVE(), 'live'), true);
  assert.equal(page.hasResults(CUP_EMPTY(), 'live'), false);
  // V1's card: the list's own line, or the tournament being over (scripts/test-tournament-list.mjs
  // checks that line against V1's for every record, state and reader).
  for (const [name, tn] of PAGE_ZOO) {
    for (const state of ['live', 'final', 'upcoming']) {
      assert.equal(page.hasResults(tn, state), state !== 'upcoming' && (!!list.tnResult(tn, state) || state === 'final'), `${name} (${state})`);
    }
  }
});

test('a member can ask to be told until the tournament is over', () => {
  assert.equal(page.canSubscribe('live'), true);
  assert.equal(page.canSubscribe('upcoming'), true);
  assert.equal(page.canSubscribe('final'), false);
});

// ---- The member's own card ----

const doorMoments = [R1 - 1, R1 + 7 * HOUR, R1 + 8 * HOUR, R1 + 8 * HOUR + 10 * 60000, R1 + 15 * HOUR, R2 + 1, R2 + 9 * HOUR, R2 + 9 * HOUR + 10 * 60000 - 1, R2 + 9 * HOUR + 10 * 60000, R2 + DAY + HOUR];

function hrefOf(tn, door) {
  if (!door) return null;
  return door.gid ? `#/spgroup/${esc(tn.id)}/${door.round}/${esc(door.gid)}` : `#/spscore/${esc(tn.id)}/${esc(door.pid)}`;
}

test('the way to the card is V1’s: for every record, reader and moment', () => {
  for (const [name, tn] of PAGE_ZOO) {
    for (const user of USERS) {
      for (const ms of [...doorMoments, ...momentsOf(tn)]) {
        const theirs = at(ms, () => as(user, () => v1Door(tn)));
        const mine = page.scoreDoor(tn, user?.id, ms);
        const label = `${name} as ${who(user)} @ ${stamp(ms)}`;
        assert.equal(mine ? mine.pid : null, theirs.myPid ?? null, label);
        assert.equal(hrefOf(tn, mine), theirs.myCardHref, label);
        assert.equal(mine ? mine.teeTime : null, theirs.myTeeWait, label);
        if (mine) assert.equal(mine.round, theirs.spRound, label);
        assert.equal(page.playerId(tn, user?.id), theirs.myPid ?? null, label);
      }
    }
  }
});

test('the card is the flight’s once the round is drawn, and waits for the flight to tee off', () => {
  const tn = DRAWN_R1();
  assert.deepEqual(page.scoreDoor(tn, 'u_gan', R1 + 7 * HOUR), { pid: 'u_gan', round: 1, gid: 'g_1_a', teeTime: '08:00', opensAt: R1 + 8 * HOUR });
  assert.deepEqual(page.scoreDoor(tn, 'u_gan', R1 + 8 * HOUR - 1), { pid: 'u_gan', round: 1, gid: 'g_1_a', teeTime: '08:00', opensAt: R1 + 8 * HOUR });
  assert.deepEqual(page.scoreDoor(tn, 'u_gan', R1 + 8 * HOUR), { pid: 'u_gan', round: 1, gid: 'g_1_a', teeTime: null, opensAt: null }, 'open from the tee time on');
  assert.deepEqual(page.scoreDoor(tn, 'u_enkh', R1 + 8 * HOUR), { pid: 'u_enkh', round: 1, gid: 'g_1_b', teeTime: '08:10', opensAt: R1 + 8 * HOUR + 10 * 60000 }, 'each flight by its own');
  // The day before: the round is the first, and it waits.
  assert.equal(page.scoreDoor(tn, 'u_gan', R1 - HOUR).teeTime, '08:00');
});

test('the morning after a round, the card is the next round’s once that is drawn', () => {
  const played = { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } };
  const both = DRAWN({ scores: played });
  assert.deepEqual(page.scoreDoor(both, 'u_gan', R2 + 8 * HOUR), { pid: 'u_gan', round: 2, gid: 'g_2_b', teeTime: '09:10', opensAt: R2 + 9 * HOUR + 10 * 60000 });
  assert.equal(page.scoreDoor(both, 'u_gan', R1 + 20 * HOUR).round, 1, 'the evening of the first day is still the first round');
  const onlyFirst = DRAWN_R1();
  assert.equal(page.scoreDoor(onlyFirst, 'u_gan', R2 + 8 * HOUR).round, 1, 'the second round is not drawn: the first stays');
  assert.equal(page.scoreDoor(onlyFirst, 'u_gan', R2 + 8 * HOUR).teeTime, null);
});

test('no draw: the card is the member’s own, and waits for nothing', () => {
  assert.deepEqual(page.scoreDoor(OPEN(), 'u_gan', R1 - DAY), { pid: 'u_gan', round: 2, gid: null, teeTime: null, opensAt: null });
  assert.deepEqual(page.scoreDoor(OPEN({ scores: {} }), 'u_tem', R1 - DAY), { pid: 'u_tem', round: 1, gid: null, teeTime: null, opensAt: null });
});

test('a flight with no tee time, and a tournament with no first day, wait for nothing', () => {
  const noTime = DRAWN_R1();
  delete noTime.sp.groups[1].g_1_a.teeTime;
  assert.equal(page.scoreDoor(noTime, 'u_gan', R1 - HOUR).opensAt, null);
  noTime.sp.groups[1].g_1_a.teeTime = 'morning';
  assert.equal(page.scoreDoor(noTime, 'u_gan', R1 - HOUR).opensAt, null);
  const noDay = DRAWN_R1();
  delete noDay.startDate;
  assert.deepEqual(page.scoreDoor(noDay, 'u_gan', R1 - HOUR), { pid: 'u_gan', round: 1, gid: 'g_1_a', teeTime: null, opensAt: null });
});

test('who is playing: the entry under the member’s id, or an older one that carries it', () => {
  assert.equal(page.playerId(OPEN(), 'u_gan'), 'u_gan');
  const older = { sp: { players: { p_old: { name: 'Ганболд Бат', userId: 'u_gan' }, p_x: { name: 'X' } } } };
  assert.equal(page.playerId(older, 'u_gan'), 'p_old');
  assert.equal(page.playerId(OPEN(), 'u_none'), null);
  assert.equal(page.playerId(OPEN(), 'p_guest'), 'p_guest', 'a guest is told by the key alone');
  assert.equal(page.playerId(OPEN(), ''), null);
  assert.equal(page.playerId(OPEN(), undefined), null);
  assert.equal(page.playerId(SHEET(), 'u_gan'), null, 'a record with no roster');
  assert.equal(page.playerId(CUP_LIVE(), 'u_gan'), null);
  assert.equal(page.playerId(null, 'u_gan'), null);
  // In a team event the member's own entry is theirs, not the team's.
  assert.equal(page.playerId(SCRAMBLE(), 'u_gan'), 'u_gan');
  assert.equal(page.scoreDoor(SHEET(), 'u_gan', R1), null);
  assert.equal(page.scoreDoor(OPEN(), 'u_none', R1), null);
  assert.equal(page.scoreDoor(OPEN(), null, R1), null);
});

// ---- The draw ----

function v1Shape(tn, round, viewer) {
  const s = page.tnSchedule(tn, round, viewer);
  return {
    schedHasHole: s.hasHole,
    groups: s.groups.map(g => ({
      gid: g.gid, number: esc(g.number ?? ''), teeTime: esc(g.teeTime || '–'), startHole: g.startHole ? esc(g.startHole) : '–',
      mine: g.mine, canIn: g.canOpen, division: g.division,
      players: g.players.map(p => [esc(p.name), p.hcp !== null ? `(${t('spHcp')} ${p.hcp})` : '', p.division])
    }))
  };
}

test('the draw is V1’s: the rounds drawn, the round shown, every flight — for every record, reader, moment and round chosen', () => {
  for (const [name, tn] of PAGE_ZOO) {
    for (const user of USERS) {
      for (const ms of [R1 - 1, R1 + 12 * HOUR, R2 + 8 * HOUR, R2 + 2 * DAY]) {
        for (const chosen of [null, 1, 2, 3]) {
          tnSchedRound = chosen;
          const theirs = at(ms, () => as(user, () => v1Schedule(tn)));
          tnSchedRound = null;
          const label = `${name} as ${who(user)} @ ${stamp(ms)}, R${chosen}`;
          assert.deepEqual(page.drawnRounds(tn), theirs.drawnRounds, label);
          const round = page.scheduleRound(tn, chosen, ms);
          assert.equal(round, theirs.schedRound, label);
          const { drawnRounds: _d, schedRound: _r, ...rest } = theirs;
          assert.deepEqual(v1Shape(tn, round, user), rest, label);
        }
      }
    }
  }
});

test('a round’s flights in the draw’s own order, each with its tee time, its start hole and who is in it', () => {
  const tn = DRAWN();
  const two = page.tnSchedule(tn, 2, GAN);
  assert.equal(two.hasHole, true);
  assert.deepEqual(two.groups.map(g => [g.gid, g.number, g.teeTime, g.startHole, g.mine, g.canOpen]), [
    ['g_2_a', 1, '09:00', 10, false, false],
    ['g_2_b', 2, '09:10', 1, true, true]
  ]);
  assert.deepEqual(two.groups[1].players, [
    { pid: 'u_gan', name: 'Ганболд Бат', hcp: 8, division: null },
    { pid: 'u_tem', name: 'Тэмүүлэн Дорж', hcp: 12, division: null }
  ]);
  assert.deepEqual(two.groups[0].players[1], { pid: 'p_guest', name: 'John Smith', hcp: null, division: null }, 'no handicap, none shown');
  const one = page.tnSchedule(tn, 1, GAN);
  assert.equal(one.hasHole, false, 'nobody starts anywhere but the first');
  assert.deepEqual(one.groups.map(g => [g.gid, g.mine]), [['g_1_a', true], ['g_1_b', false]]);
});

test('a flight a hand has been at: what it lacks is said to be lacking, and a player the roster has lost goes by their key', () => {
  const { groups } = page.tnSchedule(ODD_DRAW(), 1, GAN);
  assert.deepEqual(groups.map(g => g.gid), ['g_1_b', 'g_1_a'], 'nought and no number sort alike, and then the tee time decides: none comes first');
  assert.equal(groups[1].number, 0, 'a flight numbered nought is numbered');
  assert.deepEqual(groups[0], {
    gid: 'g_1_b', number: null, teeTime: '', startHole: null, mine: false, canOpen: false, division: null,
    players: [{ pid: 'u_gone', name: 'u_gone', hcp: null, division: null }]
  });
  // Flights and no field: V1 counts the round as drawn and shows nobody.
  const left = { id: 't_left', format: 'stroke', rounds: 2, startDate: '2026-08-21', sp: { groups: DRAWN().sp.groups } };
  assert.deepEqual(page.drawnRounds(left), [1], 'one round is all a record with no field is counted to have');
  assert.deepEqual(page.tnSchedule(left, 1, GAN), { hasHole: false, groups: [] });
  assert.equal(page.scheduleRound(left, 2, R1), 1);
});

test('whose card it is to open: the flight’s own players, an admin and a marshal for every flight, nobody else', () => {
  const tn = DRAWN();
  const can = (viewer) => page.tnSchedule(tn, 1, viewer).groups.map(g => g.canOpen);
  assert.deepEqual(can(GAN), [true, false]);
  assert.deepEqual(can(ENKH), [false, true]);
  assert.deepEqual(can(NOBODY), [false, false]);
  assert.deepEqual(can(null), [false, false]);
  assert.deepEqual(can({ ...NOBODY, role: 'admin' }), [true, true]);
  assert.deepEqual(can({ ...NOBODY, role: 'marshal' }), [true, true]);
  assert.deepEqual(can({ ...NOBODY, role: 'coach' }), [false, false]);
  assert.deepEqual(page.tnSchedule(tn, 1, { ...NOBODY, role: 'admin' }).groups.map(g => g.mine), [false, false], 'an official is in no flight');
});

test('a flight of one division carries it; one mixed by hand names each player’s', () => {
  const tn = DRAWN({ spDivisions: 'gender' });
  const flights = page.tnSchedule(tn, 1, null).groups;
  assert.equal(flights[0].division, 'male');
  assert.deepEqual(flights[0].players.map(p => p.division), [null, null]);
  assert.equal(flights[1].division, null, 'Энхжин and the guest: a woman and a man');
  assert.deepEqual(flights[1].players.map(p => [p.pid, p.division]), [['u_enkh', 'female'], ['p_guest', 'male']]);
  assert.deepEqual(page.tnSchedule(DRAWN(), 1, null).groups.map(g => g.division), [null, null], 'no divisions, none named');
});

test('the rounds that are drawn, and the round the tab opens on', () => {
  assert.deepEqual(page.drawnRounds(DRAWN()), [1, 2]);
  assert.deepEqual(page.drawnRounds(DRAWN_R1()), [1]);
  assert.deepEqual(page.drawnRounds(OPEN()), []);
  assert.deepEqual(page.drawnRounds(SHEET()), []);
  assert.deepEqual(page.drawnRounds(null), []);
  const tn = DRAWN_R1();
  assert.equal(page.scheduleRound(tn, null, R1 + HOUR), 1);
  assert.equal(page.scheduleRound(tn, 2, R1 + HOUR), 2, 'the round the reader chose');
  assert.equal(page.scheduleRound(tn, 3, R1 + HOUR), 1, 'a round the tournament does not have');
  assert.equal(page.scheduleRound(tn, 0, R1 + HOUR), 1);
  assert.equal(page.scheduleRound(DRAWN(), null, R2 + HOUR), 2);
  assert.equal(page.scheduleRound(SHEET(), 2, R1), 1);
  assert.deepEqual(page.tnSchedule(SHEET(), 1, GAN), { hasHole: false, groups: [] });
  assert.deepEqual(page.tnSchedule(OPEN(), 1, GAN), { hasHole: false, groups: [] });
});

test('parting from V1: a handicap that is no number is not shown', () => {
  const tn = DRAWN();
  tn.sp.players.u_gan.hcp = '';
  tn.sp.players.u_tem.hcp = '12.4';
  tn.sp.players.u_enkh.hcp = 'scratch';
  const [flight, other] = page.tnSchedule(tn, 1, null).groups;
  assert.deepEqual(flight.players.map(p => p.hcp), [null, 12.4]);
  assert.deepEqual(other.players.map(p => p.hcp), [null, null], 'a word is no handicap, and the guest has none');
  // V1 takes the empty one for a number, and prints the brackets round nothing.
  tnSchedRound = 1;
  const theirs = at(R1, () => v1Schedule(tn));
  tnSchedRound = null;
  assert.deepEqual(theirs.groups.find(g => g.gid === 'g_1_a').players.map(p => p[1]), ['(HCP )', '(HCP 12.4)']);
});

// ---- The facts ----

function wordedInfo(tn) {
  const i = page.tnInfo(tn);
  const teeText = (x) => [x.label, x.rating && x.slope ? `${x.rating}/${x.slope}` : ''].filter(Boolean).join(' · ');
  return [
    [t('location'), [i.venue, i.city].filter(Boolean).join(' · ')],
    [t('date'), [i.startDate, i.endDate].filter(Boolean).join(' – ')],
    [t('gameFormat'), i.formatKey ? t(i.formatKey) : i.format],
    [t('spCourse'), i.course],
    [t('spTee'), i.tee ? teeText(i.tee) : ''],
    i.womenTee ? [t('spWomenTee'), i.womenTee.same ? t('spWomenTeeSame') : teeText(i.womenTee)] : ['', ''],
    [t('tnFPar'), i.par],
    i.holes !== null ? [t('tnHoles'), i.holes] : [t('tnRounds'), i.rounds],
    i.scoring ? [t('spScoring'), i.scoring === 'stableford' ? t('spScoringStableford') : t('spScoringStrokes')] : ['', ''],
    i.cut ? [t('tnFCutAfter'), `R${i.cut.round}${i.cut.size ? ` · ${i.cut.size}` : ''}`] : ['', ''],
    i.divided ? [t('spDivisions'), t('spDivisionsGender')] : ['', ''],
    i.teamSize ? [t('spTeamSize'), i.teamSize === 2 ? t('spTeamSize2') : t('spTeamSize4')] : ['', ''],
    [t('tnPlayers'), i.players]
  ].filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]);
}
const notPlayers = (rows) => rows.filter(([k]) => k !== t('tnPlayers'));

test('the facts are V1’s rows, for every record', () => {
  for (const [name, tn] of PAGE_ZOO) {
    // A team event's field is counted in people here: the row is checked on its own below.
    const cmp = tnIsTeam(tn) ? notPlayers : (rows) => rows;
    assert.deepEqual(cmp(wordedInfo(tn)), cmp(v1InfoRows(tn)), name);
  }
});

test('the facts of a tournament with everything filled in', () => {
  const [, tn] = PAGE_ZOO.find(([name]) => name === 'a tee, the women their own, the days and the city');
  assert.deepEqual(page.tnInfo(tn), {
    venue: 'Sky Resort Golf Club', city: 'Ulaanbaatar', startDate: '2026-08-21', endDate: '2026-08-22',
    format: 'stroke', formatKey: 'fmtStroke', teamSize: null, holes: 36, rounds: null,
    course: 'Sky Resort Golf Club',
    tee: { label: 'Blue', rating: 71.9, slope: 133 },
    womenTee: { label: 'Red (L)', rating: 69.1, slope: 122 },
    par: 72, scoring: 'strokes', cut: { round: 1, size: 2 }, divided: true, players: 4,
    description: 'Two rounds.\nShotgun on the second day.', updatedAt: R2 + 9 * HOUR
  });
});

test('the facts of a record with nothing in it: every one is there, and empty', () => {
  const empty = {
    venue: '', city: '', startDate: '', endDate: '',
    format: '', formatKey: null, teamSize: null, holes: null, rounds: null,
    course: '', tee: null, womenTee: null, par: null, scoring: 'strokes', cut: null, divided: false, players: null,
    description: '', updatedAt: null
  };
  assert.deepEqual(page.tnInfo({}), empty);
  assert.deepEqual(page.tnInfo(null), empty);
  assert.deepEqual(page.tnInfo({ maxPlayers: 0, updatedAt: 0, rounds: 0, par: '', description: 7, format: 5 }), empty, 'nought and what is no text are nothing');
  assert.equal(page.tnInfo({ par: 0 }).par, 0);
});

test('a tee is its name from the course list and the numbers the tournament is played off', () => {
  assert.deepEqual(page.tnInfo(OPEN({ tee: 'white' })).tee, { label: 'White', rating: 69.4, slope: 127 }, 'the list’s numbers, where the record has none');
  assert.deepEqual(page.tnInfo(OPEN({ tee: 'white', rating: 70, slope: 128 })).tee, { label: 'White', rating: 70, slope: 128 }, 'its own, where it has them');
  assert.deepEqual(page.tnInfo(OPEN({ tee: 'white', rating: 70 })).tee, { label: 'White', rating: 69.4, slope: 127 }, 'both numbers or the list’s');
  assert.deepEqual(page.tnInfo(OPEN({ rating: 70.1, slope: 125 })).tee, { label: '', rating: 70.1, slope: 125 }, 'numbers and no name');
  assert.equal(page.tnInfo(OPEN()).tee, null);
  assert.equal(page.tnInfo(OPEN({ tee: 'pink' })).tee, null, 'a tee the course does not have, and no numbers');
  assert.equal(page.tnInfo(OPEN({ tee: 'blue' })).womenTee, null, 'no divisions, no women’s tee');
  assert.deepEqual(page.tnInfo(OPEN({ tee: 'blue', spDivisions: 'gender' })).womenTee, { same: true });
  assert.deepEqual(page.tnInfo(OPEN({ spDivisions: 'gender', womenTee: 'pink', womenRating: 70, womenSlope: 120 })).womenTee, { same: true }, 'a tee the course does not have');
  assert.deepEqual(page.tnInfo(OPEN({ spDivisions: 'gender', womenTee: 'red' })).womenTee, { label: 'Red (L)', rating: 69.1, slope: 122 });
});

test('what the kind adds: the scoring and the cut for stroke play, rounds for match play', () => {
  assert.equal(page.tnInfo(OPEN({ spScoring: 'stableford' })).scoring, 'stableford');
  assert.equal(page.tnInfo(CUP_LIVE()).scoring, null);
  assert.deepEqual(page.tnInfo(OPEN({ cutAfterRound: 1 })).cut, { round: 1, size: null });
  assert.equal(page.tnInfo(OPEN({ cutSize: 8 })).cut, null, 'a size and no round is no cut');
  const cup = page.tnInfo({ ...CUP_LIVE(), rounds: 3 });
  assert.deepEqual([cup.holes, cup.rounds, cup.formatKey], [null, 3, 'fmtRyder']);
  assert.equal(page.tnInfo({ id: 't', description: 5, updatedAt: 'soon', par: '' }).description, '');
  assert.equal(page.tnInfo({ id: 't', updatedAt: 'soon' }).updatedAt, null);
  assert.equal(page.tnInfo({ id: 't', par: '' }).par, null);
  assert.equal(page.tnInfo(null).players, null);
});

test('parting from V1: the field is counted in people', () => {
  assert.equal(page.tnInfo(SCRAMBLE()).players, 4);
  assert.deepEqual(v1InfoRows(SCRAMBLE()).at(-1), [t('tnPlayers'), '6'], 'V1 counts the two teams as two more players');
  assert.equal(page.tnInfo(OPEN()).players, 4);
  assert.equal(page.tnInfo(SHEET()).players, 3, 'a sheet-era record: its saved lines');
  assert.equal(page.tnInfo({ id: 't_max', maxPlayers: 48 }).players, 48, 'nobody in yet: the places there are');
  assert.equal(page.tnInfo({ id: 't_max', maxPlayers: 'many' }).players, null);
});

// ---- Pictures and addresses ----

const IMAGES = [
  PNG, PNG.replace('image/png', 'image/jpeg'), PNG.replace('image/png', 'image/webp'), PNG.replace('image/png', 'image/gif'),
  PNG.replace('image/png', 'image/svg+xml'), PNG.replace('image/png', 'image/bmp'), PNG.replace('image/png', 'text/html'),
  `${PNG} `, ` ${PNG}`, `${PNG}"onerror="x`, 'data:image/png;base64,', 'data:image/png,AAAA', 'https://ubgolf.club/logo.png',
  'javascript:alert(1)', '', null, undefined, 5, {}, [PNG]
];

test('a picture is an image written out as a data URI and nothing else: V1’s test', () => {
  for (const v of IMAGES) assert.equal(page.validImageData(v), v1.validImageData(v), String(v).slice(0, 40));
  assert.equal(page.validImageData(PNG), true);
  assert.equal(page.validImageData('https://ubgolf.club/logo.png'), false);
  assert.equal(page.validImageData(`${PNG}"onerror="x`), false);
});

test('the mark, the partners and the «Удирдамж» are read as V1 reads them', () => {
  const sponsors = [
    { name: ' Mobicom ', logo: PNG, link: 'https://mobicom.mn/golf' },
    { name: 'Хаан банк', logo: 'https://khanbank.com/logo.png', link: 'khanbank.com' },
    { name: '', logo: PNG },
    { name: '', logo: 'nothing', link: 'https://nobody.mn' },
    null,
    { name: 'Тэтгэгч', link: 'javascript:alert(1)' }
  ];
  const records = [
    {}, null, { logo: PNG }, { logo: 'https://ubgolf.club/logo.png' }, { logo: 5 },
    { sponsors }, { sponsors: Object.fromEntries(sponsors.map((s, i) => [`k${i}`, s])) }, { sponsors: [] }, { sponsors: 'none' },
    { sponsors: Array.from({ length: 15 }, (_, i) => ({ name: `Partner ${i + 1}` })) },
    { guide: { text: '  Rule 1.\n\nRule 2.  ', image: PNG } }, { guide: { text: 'Text only' } }, { guide: { image: PNG } },
    { guide: { text: '   ', image: 'nothing' } }, { guide: {} }, { guide: 'text' }, { guide: null }
  ];
  for (const tn of records) {
    const label = JSON.stringify(tn)?.slice(0, 80);
    assert.equal(page.tnLogo(tn), v1media.tnLogo(tn), label);
    assert.deepEqual(page.tnGuide(tn), v1media.tnGuide(tn), label);
    // An address is written out by V1's browser and left as it was typed here: both lead to the same place.
    const same = (a) => a.map(s => ({ ...s, link: s.link ? new URL(s.link).href : null }));
    assert.deepEqual(same(page.tnSponsors(tn)), v1media.tnSponsors(tn), label);
  }
  assert.equal(page.MAX_SPONSORS, v1media.MAX_SPONSORS);
});

// V1's line for the hashtags of a shared result (src/tournament-results-page.js: hashtagOf), as it stood on
// 2026-12-08, word for word; the organiser's own line is read by V1's media module as it is today.
function v1Hashtags(tn) {
  const own = v1media.tnHashtag(tn);
  if (own) return own;
  const slug = String(tn?.name || '').replace(/[^\p{L}\p{N}]+/gu, '');
  return `#UBGolf${slug ? ` #${slug}` : ''}`;
}

test('the hashtags a shared result carries are V1’s: the organiser’s own line, or «#UBGolf» and one made of the name', () => {
  const records = [
    ...PAGE_ZOO.map(([, tn]) => tn), {}, null, undefined,
    { name: 'M Cup 2026' }, { name: 'Хаврын цом 2027' }, { name: ' M-Cup: «2026»! ' }, { name: '한국 오픈 2027' }, { name: '  ' }, { name: '—' },
    { hashtag: ' #MCup2026 #UBGolf ' }, { hashtag: '#Хаврын_цом', name: 'Хаврын цом 2027' }, { hashtag: '   ', name: 'Spring Open' },
    { hashtag: '', name: '' }, { hashtag: null, name: 'Open' }, { name: 2027 }, { hashtag: 0, name: 'Zero' }, { hashtag: 7 },
  ];
  for (const tn of records) assert.equal(page.tnHashtags(tn), v1Hashtags(tn), JSON.stringify(tn)?.slice(0, 80));

  assert.equal(page.tnHashtags({ name: 'M Cup 2026' }), '#UBGolf #MCup2026');
  assert.equal(page.tnHashtags({ name: 'Хаврын цом 2027' }), '#UBGolf #Хаврынцом2027');
  // Whatever is no letter and no figure goes: a space, a dash, a quotation mark.
  assert.equal(page.tnHashtags({ name: ' M-Cup: «2026»! ' }), '#UBGolf #MCup2026');
  assert.equal(page.tnHashtags({ name: '한국 오픈 2027' }), '#UBGolf #한국오픈2027');
  // A name with no letter in it, or no name: the club's own tag alone.
  assert.equal(page.tnHashtags({ name: '—' }), '#UBGolf');
  assert.equal(page.tnHashtags({}), '#UBGolf');
  // The organiser's line as it was typed, without the room around it — and never the name's beside it.
  assert.equal(page.tnHashtags({ hashtag: ' #MCup2026 #UBGolf ', name: 'M Cup 2026' }), '#MCup2026 #UBGolf');
  assert.equal(page.tnHashtags({ hashtag: '   ', name: 'Spring Open' }), '#UBGolf #SpringOpen');
});

test('the partners: a name, a mark that is a picture, an address that can be opened — in the organiser’s order, twelve at most', () => {
  assert.deepEqual(page.tnSponsors({ sponsors: [
    { name: ' Mobicom ', logo: PNG, link: 'mobicom.mn/golf' }, { name: 'Bank', logo: 'x', link: 'ftp://bank.mn' }, { name: '', logo: '' }, { logo: PNG }
  ] }), [
    { name: 'Mobicom', logo: PNG, link: 'https://mobicom.mn/golf' },
    { name: 'Bank', logo: null, link: null },
    { name: '', logo: PNG, link: null }
  ]);
  assert.equal(page.tnSponsors({ sponsors: Array.from({ length: 15 }, (_, i) => ({ name: `P${i}` })) }).length, 12);
  assert.deepEqual(page.tnSponsors(null), []);
  assert.deepEqual(page.tnGuide({ guide: { text: '  Rule 1.\n\nRule 2.  ' } }), { text: 'Rule 1.\n\nRule 2.', image: null }, 'the lines an organiser typed are kept');
  assert.equal(page.tnGuide({}), null);
});

// Addresses V1's browser and this file read alike: the same place, or no place.
const LINKS = [
  'https://mobicom.mn/golf', 'http://golf.mn', 'HTTPS://Golf.MN/Open', 'golf.mn', 'www.golf.mn/open?x=1&y=2#top', 'golf.mn:8080/x',
  'https://golf.mn:443', 'https://golf.mn/a b', '  https://golf.mn  ', 'https://xn--c1ar.mn/', 'https://golf.mn/Тэмцээн', 'sub.domain.golf.mn/path/',
  'гольф.мн/нээлттэй тэмцээн?жил=2026#дүн', 'golf.mn.', 'https://golf.mn?x=1', 'golf.mn#top', 'golf.mn:65535', 'http://golf.mn:80/',
  // What an organiser pastes.
  'https://www.facebook.com/ubgolf.club/?ref=page_internal', 'facebook.com/profile.php?id=100064', 'https://m.me/ubgolf',
  'instagram.com/ubgolf_club', 'https://bit.ly/3xYz', 'https://maps.app.goo.gl/XyZ?g_st=ic', 'https://youtu.be/dQw4w9WgXcQ?t=10',
  'https://www.mobicom.mn/mn/p/golf-2026?utm_source=ubgolf&utm_medium=banner', 'https://docs.google.com/forms/d/e/1FAIpQLSc/viewform?usp=sf_link',
  'https://www.tiktok.com/@ubgolf', 'https://medium.com/@ubgolf/open-2026', 'https://golf.mn/path;p=1?x=a,b|c', 'https://golf.mn/a(b)c/~d',
  'https://golf.mn/redirect?to=https://x.mn', 'https://sky_resort.mn', 'https://ub-golf.mn/100%25', 'https://golf.mn/%D0%A2',
  // And what is no address to either.
  '', '   ', null, undefined, 'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:x',
  'ftp://golf.mn', 'file:///etc/passwd', 'https://', 'tel:99112233', 'golf.mn:99999999', 'golf.mn:99999', 'golf.mn:65536', 'ht tp://golf.mn',
  'https://golf.mn:port/', 'https:golf.mn', 'golf.mn/redirect?to=https://x.mn', 'https://golf mn/', 'https://golf.mn%40evil.mn', 'https://a.b%00c.mn',
  'https://golf.123/', 'https://golf.0x1f/', 'golf.mn<script>', {}, 0
];
// And the ones this file refuses where V1's browser finds a site: each is a
// reading no organiser meant, or a slip to put right where it was typed.
const REFUSED_HERE = [
  ['mailto:info@golf.mn', 'https://mailto:info@golf.mn/'],           // read as a site «golf.mn» with a name and a password
  ['https://user:secret@golf.mn/', 'https://user:secret@golf.mn/'],
  ['https://golf.mn@evil.mn/', 'https://golf.mn@evil.mn/'],          // leads to evil.mn
  ['https://golf.mn%2F@evil.mn', 'https://golf.mn%2F@evil.mn/'],     // and so does this
  ['golf', 'https://golf/'],                                           // one word is no site
  ['intranet/page', 'https://intranet/page'],
  ['localhost:3000', 'https://localhost:3000/'],
  ['//golf.mn', 'https://golf.mn/'],
  ['https:/golf.mn', 'https://https/golf.mn'],                        // a slip V1 reads as a site called «https»
  ['http:///golf.mn', 'http://golf.mn/'],
  ['https://golf.mn\nhttps://evil.mn', 'https://golf.mnhttps//evil.mn'],   // a line break is taken out by a browser
  ['https://golf.mn/x\ty', 'https://golf.mn/xy'],
  ['golf.mn/a\\b', 'https://golf.mn/a/b'],                           // a backslash: a slash to a browser, a letter to a phone
  ['https://golf.mn\\@evil.mn', 'https://golf.mn/@evil.mn'],        // …which would take this one to evil.mn
  ['https://evil.mn\\.golf.mn', 'https://evil.mn/.golf.mn'],
  ['https://127.0.0.1/', 'https://127.0.0.1/'],                       // a site in numbers
  ['https://2130706433/', 'https://127.0.0.1/'],
  ['https://[::1]/', 'https://[::1]/'],
  ['https://golf..mn', 'https://golf..mn/'],
  ['https://.golf.mn', 'https://.golf.mn/'],
  ['https://golf.mn:', 'https://golf.mn/'],                           // a port with no number
  ['https://go%6cf.mn', 'https://golf.mn/'],                          // a letter of the name written as a code
  ['https://golf.mn!', 'https://golf.mn!/'],
  ['https://го\u0301льф.мн', 'https://xn--lsa52dzak6a9b.xn--l1ac/']   // a letter and its accent typed as two
];

test('an address: the place V1 opens, wherever both open one', () => {
  for (const v of LINKS) {
    const mine = page.safeLink(v);
    const theirs = v1.safeLink(v);
    assert.equal(mine ? new URL(mine).href : null, theirs, JSON.stringify(v));
  }
  assert.equal(page.safeLink('golf.mn'), 'https://golf.mn', 'typed without the scheme: https');
  assert.equal(page.safeLink('golf.mn:8080/x'), 'https://golf.mn:8080/x', 'a port is not a scheme');
  assert.equal(page.safeLink('https://golf.mn/a b'), 'https://golf.mn/a%20b');
  assert.equal(page.safeLink('HTTPS://Golf.MN/Open'), 'https://Golf.MN/Open', 'handed back as it was typed, the scheme in small letters: a phone tells «HTTPS» from «https»');
  assert.equal(page.safeLink('https://golf.mn/Тэмцээн?жил=2026#дүн'), 'https://golf.mn/%D0%A2%D1%8D%D0%BC%D1%86%D1%8D%D1%8D%D0%BD?%D0%B6%D0%B8%D0%BB=2026#%D0%B4%D2%AF%D0%BD',
    'letters after the name are written as a browser sends them');
  assert.equal(page.safeLink('гольф.мн/a'), 'https://гольф.мн/a', 'and the name itself is left for the phone to read');
  assert.equal(page.safeLink('https://golf.mn/%D0%A2%20x'), 'https://golf.mn/%D0%A2%20x', 'what is already written so is not written again');
  assert.equal(page.safeLink('https://golf.mn/\ud83c'), null, 'half a letter');
  assert.equal(page.safeLink('https://golf.mn/\ud83c\udfcc'), 'https://golf.mn/%F0%9F%8F%8C');
  assert.equal(page.safeLink(['golf.mn']), 'https://golf.mn', 'whatever is not text is read as V1 reads it: written out');
});

test('parting from V1: an address that names another scheme, carries a name and a password, has a backslash or a line break, or whose site is not a name with a dot', () => {
  for (const [v, v1Reads] of REFUSED_HERE) {
    assert.equal(page.safeLink(v), null, JSON.stringify(v));
    assert.equal(v1.safeLink(v), v1Reads, `V1 reads ${JSON.stringify(v)}`);
  }
});

test('nothing but http and https ever comes out', () => {
  for (const v of [...LINKS, ...REFUSED_HERE.map(([x]) => x), 'JaVaScRiPt://golf.mn/%0aalert(1)', 'intent://golf.mn#Intent;end', 'golf.mn\u0000.evil', '\u0001https://golf.mn']) {
    const out = page.safeLink(v);
    if (out !== null) {
      assert.match(out, /^https?:\/\/[^\s\\@]+?(?:[/?#]|$)/, JSON.stringify(v));
      assert.ok(['http:', 'https:'].includes(new URL(out).protocol), JSON.stringify(v));
      assert.equal(/[\s\\]/.test(out), false, JSON.stringify(v));
    }
  }
  assert.equal(page.safeLink('JaVaScRiPt://golf.mn/%0aalert(1)'), null);
  assert.equal(page.safeLink('intent://golf.mn#Intent;end'), null);
});

// The table above is the cases thought of. This is the rest: addresses put
// together from parts, good and bad, in an order drawn from a fixed seed, so
// the same ones are tried every time.
function drawer(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}

test('whatever address is taken here, V1’s browser takes for the same place', () => {
  const draw = drawer(20261208);
  const of = (list) => list[Math.floor(draw() * list.length)];
  const SCHEMES = ['', '', '', 'https://', 'http://', 'HTTPS://', 'Http://', 'https:/', 'https:', 'ftp://', 'javascript:', 'mailto:', '//', '://'];
  const NAMES = ['golf', 'mn', 'www', 'ub-golf', 'sky_resort', 'a', 'B', '1', '80', '0x1f', '0X', '127', 'гольф', 'мон', 'ГОЛЬФ', 'é', 'e\u0301', '-', '',
    'golf mn', 'go%6cf', 'g@lf', 'a:b', '[::1]', '\uff47\uff4f', 'go\\lf', '\u0663', '\uff11\uff12', 'x1f', '0x1g'];
  const PORTS = ['', '', '', '', ':80', ':443', ':8080', ':65535', ':65536', ':0', ':', ':99999', ':123456', ':8a', ':-1', ':\u0663'];
  const TAILS = ['', '', '/', '/open', '/a b', '/a%20b', '/Тэмцээн/2026', '?x=1&y=2', '?q=гольф', '#top', '#хэсэг', '/a/../b', '/./x', '/x?y#z',
    '/\ud83c\udfcc', '/\ud83c', '/a\\b', '/x\ty', '/x\ny', '/@evil.mn', '?to=https://x.mn', '/"<>`{}|^', "/'", '/%', '/%zz', '/%E0%A4%A', '//double',
    '/;p=1', '?', '#', '?#', '/?#', '\\x', '@evil.mn', '.', '..'];
  const SLIPS = ['', '', '', '', '', '', ' ', '\n', '\t', '\u0000', '\u200b', '\\', '@', '%', '.', ':'];
  let taken = 0;
  let refusedHere = 0;
  for (let i = 0; i < 60000; i++) {
    const names = Array.from({ length: 1 + Math.floor(draw() * 4) }, () => of(NAMES));
    let v = of(SCHEMES) + names.join('.') + (draw() < 0.1 ? '.' : '') + of(PORTS) + of(TAILS);
    const slip = of(SLIPS);
    if (slip) {
      const where = Math.floor(draw() * (v.length + 1));
      v = v.slice(0, where) + slip + v.slice(where);
    }
    const mine = page.safeLink(v);
    const theirs = v1.safeLink(v);
    if (mine === null) {
      if (theirs !== null) refusedHere++;
      continue;
    }
    taken++;
    assert.match(mine, /^https?:\/\/[^\s\\@/?#]+(?:[/?#][\x21-\x5b\x5d-\x7e]*)?$/, JSON.stringify(v));
    assert.equal(new URL(mine).href, theirs, JSON.stringify(v));
  }
  // The parts are such that a fair share of the addresses are good ones.
  assert.ok(taken > 1000, `${taken} taken`);
  assert.ok(refusedHere > 1000, `${refusedHere} refused here alone`);
});

test('an address taken here is one to try, not one known to answer', () => {
  // A name written in «xn--» that is no name: a browser refuses it, and a
  // page that does not open is all that comes of taking it here.
  assert.equal(v1.safeLink('https://xn--a.mn/'), null);
  assert.equal(page.safeLink('https://xn--a.mn/'), 'https://xn--a.mn/');
});

test('how many rows a board shows before «Цааш үзэх» is V1’s', () => {
  assert.equal(page.TN_PAGE_SIZE, 20);
});
