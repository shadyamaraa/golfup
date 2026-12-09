// packages/core/src/match-score.js — entering the holes of a match, apart
// from any screen. V1's page is src/matchplay-score.js (renderScorerPage),
// which draws straight into the page and, when it is tapped, writes through
// V1's store (src/store.js). This file runs both as they are today — the
// page with a stand-in for what it draws into, the store over a database
// kept in this process (scripts/stand-in-firebase.mjs), so that a tap goes
// all the way through V1's own lines and nothing leaves the process — reads
// back what the page drew and what a tap left in the record, and holds the
// shared rules to it: who is let in, the wait for a tee time, the hole a
// match is on and the holes that open, the two sides and how they stand,
// the strokes a side receives, the changes that wait for consent and who
// may answer them, what a tap, an undo, an answer and a stop write, and the
// line each leaves in the tournament's log — for every record, every reader
// and several moments here. Then it says where the shared file parts from
// V1 on purpose, each with what V1 does there.
//
// V1's store is built with the club's real settings, so it is started here
// only once the three packages it asks for are known to be answered by the
// stand-in (scripts/stand-in-firebase-hooks.mjs); otherwise this file stops
// before it starts anything.

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchScoreEntry, tapHole, undoHole, answerRequest, withdrawRequest, pauseMatch, matchWrites, scoresMatches,
} from '../packages/core/src/match-score.js';
import { HALVED, settleMatchOf, matchState } from '../packages/core/src/matchplay.js';
import { soundTournament } from '../packages/core/src/tournament-record.js';
import { mcKind } from '../packages/core/src/tournament-match.js';
import { courseSIs } from '../packages/core/src/courses.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, day, HOUR, PARS, OPEN, holes, wonBy, SESSIONS, PLAYOFF_SESSION, PLAYOFF,
  LEVEL_ROWS, CUP, CUP_LIVE, CUP_STOPPED, CUP_PLAYING_OFF, CUP_PLAYED_OFF, CUP_BARE, CUP_OLD, DRAW,
} from './tournament-zoo.mjs';

// ---- V1's store, over a database kept in this process ----

// V1's modules pull in i18n.js, which reads localStorage when it is loaded: a
// stand-in, pinned to English so the words can be named, and with no member
// signed in to V1 itself — the page is told its reader. The page looks for
// two places of its own in the document: there is no document. And nothing
// here reaches out of the process: what could is taken away first.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
globalThis.document = { getElementById: () => null, querySelector: () => null, activeElement: null };
for (const name of ['fetch', 'WebSocket', 'EventSource', 'XMLHttpRequest']) {
  globalThis[name] = function none() { throw new Error(`${name}: this test reaches nothing outside its process`); };
}

register('./stand-in-firebase-hooks.mjs', import.meta.url);
const db = await import('./stand-in-firebase.mjs');
for (const name of ['firebase/app', 'firebase/database', 'firebase/auth']) {
  const answers = await import(name);
  if (answers.STAND_IN !== true || answers !== db) {
    console.error(`${name} is not answered by the stand-in: V1's store is not started, and nothing is tested.`);
    process.exit(1);
  }
}
const { standIn } = db;
const store = await import('../src/store.js');
const { renderScorerPage, canScore: v1CanScore } = await import('../src/matchplay-score.js');
const { t } = await import('../src/i18n.js');

/** Run something of V1's with what it says to the console kept: V1 says so when a write of its own fails. */
async function hushed(run) {
  const real = { log: console.log, warn: console.warn, error: console.error };
  const said = [];
  for (const kind of Object.keys(real)) console[kind] = (...words) => said.push([kind, ...words]);
  try { await run(); } finally { Object.assign(console, real); }
  return said;
}

await hushed(() => store.initStore());
if (store.firebaseApp?.STAND_IN !== true || !store.isUsingFirebase()) {
  console.error('V1\'s store did not start over the stand-in: nothing is tested.');
  process.exit(1);
}
const database = db.getDatabase();

// ---- The members who look, the records they look at ----

const H = HALVED;
const ADMIN = { id: 'u_adm', role: 'admin', name: 'Админ' };
const MARSHAL = { id: 'u_mar', role: 'marshal', name: 'Маршал' };
const READERS = [['Ганболд', GAN], ['Тэмүүлэн', TEM], ['Энхжин', ENKH], ['Smith', SMITH], ['a member who is not playing', NOBODY],
  ['an admin', ADMIN], ['a marshal', MARSHAL], ['nobody signed in', null]];

const D1 = day('2026-09-05');
const D2 = day('2026-09-06');
const OPEN_AT = D2 + 9.5 * HOUR;
// Before anything is out; the first morning is out and the afternoon waits; the second day, everything open.
const CUP_MOMENTS = [D1 + 7 * HOUR, D1 + 10 * HOUR, D2 + 9.5 * HOUR];

// Smith is on the roster under a key that is not the member's own.
const ROSTER = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' },
  p_a2: { name: 'A Two', teamId: 'a' },
  p_x: { name: 'John Smith', userId: 'u_smith', teamId: 'b' }
});
const FOURS = { a: ['u_gan', 'p_a2'], b: ['u_tem', 'p_x'] };

// A fourball five holes in, every hole somebody's: Ганболд entered the first
// two, Тэмүүлэн the third, the fourth is from before a name was kept, and
// Энхжин — who plays in nothing and was given this match to score — the
// fifth. Three changes wait: Тэмүүлэн's to the second, Ганболд's to take the
// third away (which is no longer the last), Smith's to take the fifth away.
const OWNED = () => CUP([
  ['s1', wonBy('a'), { players: FOURS }],
  ['s2', holes('a', H, 'b', 'a', H), {
    players: FOURS, scorerIds: { u_enkh: true },
    holeMeta: { 1: { by: 'u_gan' }, 2: { by: 'u_gan' }, 3: { by: 'u_tem' }, 5: { by: 'u_enkh' } },
    pending: {
      2: { value: 'b', by: 'u_tem', byName: 'Дорж', at: 1 },
      3: { value: 'clear', by: 'u_gan', byName: 'Бат', at: 2 },
      5: { value: 'clear', by: 'u_smith', byName: 'John', at: 3 }
    }
  }],
  ['s2', {}, { players: FOURS }],
  ['s3', {}, { teeTime: '09:10' }]
], { roster: ROSTER() });

// A match that is over, with changes still waiting on it: one to take its
// last hole away, one to an early hole. And a match that was stopped, with a
// change a marshal asked for.
const OVER_WAITING = () => CUP([
  ['s1', wonBy('a'), {
    holeMeta: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { by: 'u_gan' }])),
    pending: { 4: { value: 'b', by: 'u_tem', byName: 'Дорж', at: 1 }, 10: { value: 'clear', by: 'u_tem', byName: 'Дорж', at: 2 } }
  }],
  ['s2', holes('b', 'b'), {
    stateOverride: 'SUSPENDED', holeMeta: { 1: { by: 'u_tem' }, 2: { by: 'u_tem' } },
    pending: { 1: { value: 'a', by: 'u_mar', byName: 'Маршал', at: 3 } }
  }]
]);

const WITH_PLAYOFF = { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } };
// A playoff past its own three holes: sudden death, on the first extra hole and on the second.
const SUDDEN = (n) => CUP([...LEVEL_ROWS(), ['sPo', holes(...Array(3 + n).fill(H)), PLAYOFF]], WITH_PLAYOFF);
// A playoff on its second extra hole with a change waiting on its second hole — the course's eighth.
const PLAYOFF_ASKED = () => CUP([...LEVEL_ROWS(), ['sPo', holes(H, 'a', 'b', H), {
  ...PLAYOFF, holeMeta: { 2: { by: 'u_gan' } }, pending: { 2: { value: H, by: 'u_tem', byName: 'Дорж', at: 1 } }
}]], WITH_PLAYOFF);
// Two up with two to play.
const DORMIE = () => CUP([['s1', holes(...Array(14).fill(H), 'a', 'a')]]);

// A draw of singles played off handicap on a course whose card is known:
// Тэмүүлэн receives four strokes from Ганболд; the next two are level on
// twenty; and in the third match it is the first side that receives —
// nineteen strokes, one on every hole and a second on the hardest. The first
// match has a tee time of its own.
const NET = () => ({
  ...DRAW(), course: 'sky',
  mp: {
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12.4 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, p_guest: { name: 'John Smith', hcp: 20 },
      p_high: { name: 'High Handicap', hcp: 22 }, p_low: { name: 'Low Handicap', hcp: 3 }
    },
    matches: {
      m1: { id: 'm1', number: 1, format: 'SINGLES', teeTime: '10:30', players: { a: ['u_gan'], b: ['u_tem'] },
        holes: holes('a', 'b', H), holeMeta: { 1: { by: 'u_gan' }, 2: { by: 'u_tem' }, 3: { by: 'u_gan' } } },
      m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: {} },
      m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['p_high'], b: ['p_low'] }, holes: holes('b', H) }
    }
  }
});
const DRAW_DAY = day('2026-06-06');

const RECORDS = [
  ['a cup, one match out', CUP_LIVE, CUP_MOMENTS],
  ['a fourball with every hole somebody’s and three changes waiting', OWNED, CUP_MOMENTS],
  ['a finished match with changes waiting, and one stopped', OVER_WAITING, CUP_MOMENTS],
  ['a cup, play stopped', CUP_STOPPED, [D2 + 9.5 * HOUR]],
  ['a cup in its playoff', CUP_PLAYING_OFF, [D2 + 15 * HOUR]],
  ['a playoff on its first extra hole', () => SUDDEN(0), [D2 + 15 * HOUR]],
  ['a playoff on its second extra hole', () => SUDDEN(1), [D2 + 15 * HOUR]],
  ['a playoff that has gone on for as many holes as a match is read over', () => SUDDEN(33), [D2 + 15 * HOUR]],
  ['a playoff with a change waiting on one of its holes', PLAYOFF_ASKED, [D2 + 15 * HOUR]],
  ['a match two up with two to play', DORMIE, [D1 + 10 * HOUR]],
  ['a cup settled by its playoff', CUP_PLAYED_OFF, [D2 + 15 * HOUR]],
  ['a cup with nothing filled in', CUP_BARE, [D1 + 10 * HOUR]],
  ['a cup stored as «match»', CUP_OLD, [D2 + 9.5 * HOUR]],
  ['a draw of singles', DRAW, [DRAW_DAY + 9 * HOUR]],
  ['a draw of singles off handicap', NET, [DRAW_DAY + 9 * HOUR, DRAW_DAY + 11 * HOUR]]
];

/** Every record here, each of its matches, each reader, each moment. */
function* asks({ last = false } = {}) {
  for (const [name, make, moments] of RECORDS) {
    const start = make();
    for (const matchId of Object.keys(start.mp.matches)) {
      for (const [who, viewer] of READERS) {
        for (const now of last ? moments.slice(-1) : moments) {
          yield { start, tnId: start.id, matchId, viewer, now, label: `${name}, ${matchId}, ${who}, ${new Date(now).toISOString()}` };
        }
      }
    }
  }
}

/** A record as the database hands it to V1 and to the app alike: lists where the SDK makes them. */
function handed(start) {
  standIn.reset({ tournaments: { [start.id]: start } });
  return standIn.read(`tournaments/${start.id}`);
}

// ---- A stand-in for the page V1 draws into ----

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const words = (s) => squash(unesc(s.replace(/<[^>]*>/g, '')));
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// What V1 asks of the page: to take the markup, and to hand back the buttons
// in it so that it can say what a tap does.
function standInPage() {
  let html = '';
  let buttons = [];
  const read = (markup) => [...markup.matchAll(/<button\b([^>]*)>/g)].map(([, attrs]) => {
    const el = { dataset: {}, disabled: false, onclick: null };
    for (const [, name, value] of attrs.matchAll(/([a-zA-Z][\w-]*)(?:="([^"]*)")?/g)) {
      if (name.startsWith('data-')) el.dataset[name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = unesc(value ?? '');
      else if (name === 'disabled') el.disabled = true;
    }
    return el;
  });
  return {
    get innerHTML() { return html; },
    set innerHTML(v) { html = String(v); buttons = read(html); },
    querySelectorAll: (sel) => (sel === 'button[data-sc]' ? buttons.filter(el => 'sc' in el.dataset) : []),
    button: (want) => buttons.find(el => Object.entries(want).every(([k, v]) => el.dataset[k] === String(v))) || null,
  };
}

// V1's page and store ask the clock themselves — for the wait before a tee
// time, for the time a write is made at: the clock, held at a moment while
// they run, through every step that waits.
const RealDate = Date;
function holdClock(now) {
  globalThis.Date = class extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(now); }
    static now() { return now; }
  };
  return () => { globalThis.Date = RealDate; };
}

/** Everything V1 set going has run: its writes are made, its page is drawn again. */
const settled = async () => { for (let i = 0; i < 2; i++) await new Promise(resolve => setImmediate(resolve)); };

/**
 * V1's scorer opened on a match by a reader at a moment, over the stand-in
 * database started from `start`; `run` is handed what a person at that page
 * has — what it shows, and its buttons — and what the database then holds.
 * The page is left as V1's router leaves it: its listeners and timer stopped.
 */
async function v1({ start, tnId = start.id, matchId, viewer, now }, run) {
  standIn.reset({ tournaments: { [tnId]: start } });
  const letGo = holdClock(now);
  const page = standInPage();
  const closers = [];
  const toasts = [];
  let alive = true;
  const at = `tournaments/${tnId}`;
  try {
    await renderScorerPage(tnId, matchId, {
      main: () => page, user: viewer, showToast: (said, kind) => toasts.push({ said, kind }),
      onUnsub: (fn) => closers.push(fn), alive: () => alive,
    });
    await settled();
    return await run({
      html: () => page.innerHTML,
      screen: () => readScreen(page.innerHTML),
      button: (want) => page.button(want),
      async press(want) {
        const el = page.button(want);
        assert.ok(el, `V1's page has the button ${JSON.stringify(want)}`);
        assert.ok(!el.disabled && typeof el.onclick === 'function', `the button ${JSON.stringify(want)} can be pressed`);
        el.onclick();
        await settled();
      },
      match: () => standIn.read(`${at}/mp/matches/${matchId}`),
      lines: () => Object.values(standIn.read(`${at}/mp/audit`) || {}),
      toasts,
    });
  } finally {
    alive = false;
    closers.forEach(fn => fn());
    letGo();
  }
}

/**
 * What a step of the shared rule leaves in the same database: its places in
 * one update, then its line in the log. `refuse` picks writes the database
 * does not take (standIn.refuse); `refused` says the update was one.
 */
async function v2Leaves({ start, tnId = start.id, matchId, now }, step, { refuse = null } = {}) {
  standIn.reset({ tournaments: { [tnId]: start } });
  if (refuse) standIn.refuse(refuse);
  const { paths, line } = matchWrites(step, { matchId, now });
  let refused = false;
  await db.update(db.ref(database, `tournaments/${tnId}/mp/matches/${matchId}`), paths)
    .then(() => db.push(db.ref(database, `tournaments/${tnId}/mp/audit`), line), () => { refused = true; });
  return {
    match: standIn.read(`tournaments/${tnId}/mp/matches/${matchId}`),
    lines: Object.values(standIn.read(`tournaments/${tnId}/mp/audit`) || {}),
    refused,
  };
}

// ---- V1's screen, read back ----

const MARKS = { A: 'a', W: 'b', '–': H, '·': null };

/**
 * What V1's page shows:
 *   { kind: 'wait' }                       nothing yet
 *   { kind: 'said', said, back }           one sentence in place of the page
 *   { kind: 'locked', head, names, said }  the wait before a tee time
 *   { kind: 'open', … }                    the scorer
 */
function readScreen(html) {
  if (html.includes('class="loading-spinner"')) return { kind: 'wait' };
  const back = /<a href="([^"]*)" class="back-link">/.exec(html)?.[1] ?? null;
  const said = /<div class="empty-state" style="padding:40px 20px;"><p>([^<]*)<\/p><\/div>/.exec(html);
  if (said) return { kind: 'said', said: unesc(said[1]), back };
  const head = words(/<div style="font-size:0\.75rem;color:var\(--text-secondary\);font-weight:700;">([\s\S]*?)<\/div>/.exec(html)[1]);
  const names = [...html.matchAll(/align-items:center;margin-top:(?:6|3)px;">\s*(?:<img [^>]*\/>|<span [^>]*><\/span>)\s*<b>([^<]*)<\/b>/g)].map(m => unesc(m[1]));
  assert.equal(names.length, 2, 'both sides of the match were read');
  const lock = /<p style="font-size:1\.5rem;margin:0 0 8px;">🔒<\/p>\s*<p>([^<]*)<\/p>/.exec(html);
  if (lock) return { kind: 'locked', head, names, said: unesc(lock[1]), back };

  const allowance = /<div data-sc-allowance [^>]*>([\s\S]*?)<\/div>/.exec(html);
  const standing = /<div style="font-size:1\.5rem;font-weight:800;">([\s\S]*?)<\/div>\s*<div style="font-size:0\.8rem;color:var\(--text-secondary\);margin-top:2px;">([\s\S]*?)<\/div>/.exec(html);
  const requests = [...html.matchAll(/<span><b>([^<]*)<\/b> · ([^<]*?) (\d+): ([^<]*?) → <b>([^<]*)<\/b><\/span>\s*(?:<span style="margin-left:auto;display:flex;gap:6px;">([\s\S]*?)<\/span>|<span style="margin-left:auto;font-size:0\.72rem;color:var\(--amber\);">⏳ ([^<]*)<\/span>)/g)]
    .map(([, byName, word, no, from, to, buttons, waits]) => ({
      byName: unesc(byName), word, no: Number(no), from: unesc(from), to: unesc(to),
      answers: buttons === undefined ? null : [...buttons.matchAll(/data-sc="resolve" data-hole="(\d+)" data-ok="([01])"[^>]*>([^<]*)</g)].map(([, hole, ok, label]) => ({ hole: Number(hole), ok, label })),
      waits: waits === undefined ? null : unesc(waits),
    }));
  assert.equal(html.includes(`<b style="font-size:0.76rem;">${t('mpPendingTitle')}</b>`), requests.length > 0, 'the changes waiting stand under their heading, and only they');
  const doneNote = new RegExp(`<div style="text-align:center;margin-top:14px;font-size:0\\.85rem;color:var\\(--text-secondary\\);">\\s*${rx(t('mpMatchDone'))}\\s*</div>`).test(html);
  const title = /<div style="text-align:center;font-size:1\.15rem;font-weight:800;letter-spacing:0\.04em;">([\s\S]*?)<\/div>/.exec(html);
  const holeStroke = /<div data-sc-hole-stroke [^>]*>([\s\S]*?)<\/div>/.exec(html);
  const sudden = /<div style="text-align:center;font-size:0\.72rem;color:var\(--amber\);font-weight:700;margin-top:2px;">([\s\S]*?)<\/div>/.exec(html);
  const keys = [...html.matchAll(/<button data-sc="hole" data-value="(a|b|h)"[^>]*>([\s\S]*?)<\/button>/g)].map(([, value, inner]) => ({
    value,
    label: words(inner.split('<div')[0]),
    stroke: Number(/<div data-sc-stroke [^>]*>⛳ \+(\d+)<\/div>/.exec(inner)?.[1] ?? 0),
    marked: />✓<\/div>/.test(inner),
  }));
  assert.equal(!!title, keys.length === 3, 'a hole on the screen has its three results, and nothing else has them');
  assert.equal(!!title, !doneNote, 'the page shows a hole to enter or says the match is over, one of the two');
  const undo = /<button data-sc="undo" class="btn btn-outline btn-sm" (disabled)?\s*style="flex:1;">/.exec(html);
  assert.ok(undo, 'the undo button was read');
  const pause = /<button data-sc="suspend"[^>]*>\s*([^<]*?)\s*<\/button>/.exec(html);
  const stopped = /<div style="text-align:center;margin-top:8px;font-size:0\.78rem;font-weight:700;color:var\(--amber\);">\s*([^<]*?)\s*<\/div>/.exec(html);
  const cells = [...html.matchAll(/<button data-sc="goto" data-hole="(\d+)"( data-sc-stroke-hole)?\s+style="[^"]*?border:(2px solid var\(--text-primary\)|1px solid var\(--border-color\));\s*background:([^;]*);[^"]*">\s*<div style="font-size:0\.58rem;opacity:0\.75;">([^<]*)<\/div>([^<]*?)\s*<\/button>/g)]
    .map(([, hole, stroke, border, background, label, mark]) => ({
      hole: Number(hole), stroke: !!stroke, on: border.startsWith('2px'), label, mark,
      side: background === 'var(--mp-a)' ? 'a' : background === 'var(--mp-b)' ? 'b' : null,
    }));
  assert.equal(cells.length, (html.match(/data-sc="goto"/g) || []).length, 'every cell of the strip was read');
  const legend = /<div style="font-size:0\.7rem;color:var\(--text-muted\);margin-top:6px;text-align:center;">([\s\S]*?)<\/div>/.exec(html);
  const sides = /^A = (.*) · W = (.*) · – = (.*)$/.exec(words(legend[1]));
  return {
    kind: 'open', head, names, back,
    allowance: allowance ? words(allowance[1]) : null,
    standing: words(standing[1]), under: words(standing[2]),
    requests, doneNote,
    title: title ? words(title[1]) : null,
    holeStroke: holeStroke ? words(holeStroke[1]) : null,
    sudden: sudden ? words(sudden[1]) : null,
    keys,
    undo: !undo[1],
    follow: html.includes('data-sc="follow"'),
    pause: pause ? pause[1] : null,
    stopped: stopped ? stopped[1] : null,
    cells,
    side: { a: sides[1], b: sides[2] },
  };
}

// ---- The shared rule's reading, held to V1's screen ----

/** How V1 names a side where a change is spelled out (its teamLabel): the team's short name, its name, or the letter. */
const v1Team = (tn, k) => tn.mp?.teams?.[k]?.short || tn.mp?.teams?.[k]?.name || k.toUpperCase();
const v1Value = (tn, v) => (v === 'a' || v === 'b' ? v1Team(tn, v) : v === H ? t('mpHalved') : v === 'clear' ? t('mpPendingClear') : '—');

function holdNames(screen, e, label) {
  assert.deepEqual(screen.names, ['a', 'b'].map(k => e.card.sides[k].map(p => p.name).join(' / ') || '—'), `${label}: who plays`);
}

/** V1's open scorer against the rule's reading of the same match for the same reader: every part of it that is a rule. */
function holdOpen(screen, e, { tn, label }) {
  assert.equal(screen.kind, 'open', `${label}: V1 shows the scorer`);
  assert.ok(e.mayScore && !e.lock, `${label}: the reader is let in, and does not wait`);
  holdNames(screen, e, label);
  const { card } = e;
  assert.equal(screen.head, squash(card.playoff
    ? `${t('mpPlayoff')} · ${card.session?.format || ''} · ${e.timeline.slice(0, e.holes).map(r => r.no).join(', ')}`
    : `${t('mpMatchNo')}${card.number ?? ''} · ${card.session?.format || ''} · ${card.session?.startTime || card.teeTime || ''}`), `${label}: the head`);

  const strokesTo = (k, n) => t('mpStrokes').replace('{name}', screen.side[k]).replace('{n}', n);
  assert.equal(screen.allowance, e.allowance
    ? squash(`${t('mpHcpLine').replace('{a}', e.allowance.hcp.a).replace('{b}', e.allowance.hcp.b)}${e.allowance.side ? ` → ${strokesTo(e.allowance.side, e.allowance.n)}` : ''}`)
    : null, `${label}: the handicaps and who receives`);

  assert.equal(screen.standing, `${card.leader ? `${screen.side[card.leader]} ` : ''}${card.status}`, `${label}: how it stands`);
  assert.equal(screen.under, [
    e.done ? t('mpFinal') : `${t('mpThru')} ${card.thru}`,
    e.dormie && !e.done ? t('mpDormie') : null,
    card.playoff && card.extraHoles ? t('mpSuddenDeath') : null,
  ].filter(Boolean).join(' · '), `${label}: how far it has got`);

  assert.equal(screen.requests.length, e.requests.length, `${label}: as many changes wait`);
  screen.requests.forEach((row, i) => {
    const q = e.requests[i];
    const at = `${label}: the change waiting on hole ${q.hole}`;
    assert.equal(row.byName, q.byName || '?', `${at}: who asked`);
    assert.equal(row.no, q.no, `${at}: its hole of the course`);
    assert.equal(row.from, v1Value(tn, q.from), `${at}: from`);
    assert.equal(row.to, v1Value(tn, q.to), `${at}: to`);
    assert.equal(!!row.answers, q.canAnswer, `${at}: whether the reader may answer`);
    if (row.answers) assert.deepEqual(row.answers.map(a => [a.hole, a.ok]), [[q.hole, '1'], [q.hole, '0']], `${at}: its two answers`);
    else assert.equal(row.waits, q.mine ? t('mpProposeSent') : t('mpPendingWaiting'), `${at}: whose it is`);
  });

  assert.equal(screen.doneNote, e.hole === null, `${label}: no hole on the screen of a decided match`);
  if (e.hole !== null) {
    assert.equal(screen.title, `${t('mpHole')} ${e.no}${e.current ? ` · ${t('mpEditing')}` : ''}`, `${label}: the hole on the screen`);
    assert.deepEqual(screen.keys.map(k => [k.value, k.marked, k.stroke]),
      ['a', H, 'b'].map(v => [v, e.current === v, v === H ? 0 : e.strokes[v]]), `${label}: the three results`);
    const receives = e.strokes.a ? 'a' : e.strokes.b ? 'b' : null;
    assert.equal(screen.holeStroke, receives ? `⛳ ${strokesTo(receives, e.strokes[receives])}${e.si ? ` · SI ${e.si}` : ''}` : null, `${label}: the stroke on this hole`);
    assert.equal(screen.sudden, card.playoff && e.extra ? `${t('mpSuddenDeath')} · ${e.extra}. ${t('mpExtraHole')}` : null, `${label}: which extra hole`);
  }
  assert.deepEqual([e.can.enter, e.action !== null], [e.hole !== null, e.hole !== null], `${label}: a hole on the screen can be marked, and only that`);

  assert.equal(screen.undo, e.can.undo, `${label}: undo`);
  assert.equal(screen.pause, e.can.pause === 'suspend' ? t('mpSuspend') : e.can.pause === 'resume' ? t('mpResume') : null, `${label}: stopping the match`);
  assert.equal(screen.stopped, card.state === 'SUSPENDED' ? t('mpSuspended') : null, `${label}: stopped`);

  assert.deepEqual(screen.cells.map(c => c.hole), e.timeline.map(r => r.hole), `${label}: the holes of the strip`);
  assert.equal(e.total, screen.cells.length, `${label}: as many holes as V1's strip has`);
  screen.cells.forEach((cell, i) => {
    const row = e.timeline[i];
    const at = `${label}: the strip's hole ${row.hole}`;
    assert.equal(cell.label, `${row.extra ? '+' : ''}${row.no}${row.stroke ? '•' : ''}`, `${at}: its number`);
    assert.equal(cell.stroke, row.stroke, `${at}: a stroke falls on it`);
    assert.equal(cell.mark, row.pending ? '⏳' : row.result === 'a' ? 'A' : row.result === 'b' ? 'W' : row.result === H ? '–' : '·', `${at}: its mark`);
    assert.equal(cell.side, row.result === 'a' || row.result === 'b' ? row.result : null, `${at}: whose it is`);
    if (e.hole !== null) assert.equal(cell.on, row.hole === e.hole, `${at}: whether it is the one on the screen`);
  });
}

/** What V1's page says to somebody who has to wait for the tee time (its lockedHTML). */
function v1Wait(lock, now) {
  const d = new RealDate(now);
  const pad = (n) => String(n).padStart(2, '0');
  const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return t('mpScoreLocked').replace('{when}', lock.date === today ? lock.time : `${lock.date} · ${lock.time}`);
}

/** Every step there is, asked for a reader who enters nothing: each is nothing. */
function holdNothing(tn, { matchId, viewer, now, label }, e) {
  for (const hole of [1, 2, 3, 5, 6, 10]) {
    for (const value of ['a', H, 'b']) assert.equal(tapHole(tn, viewer, { matchId, hole, value, now }), null, `${label}: no tap on hole ${hole}`);
    for (const approve of [true, false]) assert.equal(answerRequest(tn, viewer, { matchId, hole, approve, now }), null, `${label}: no answer on hole ${hole}`);
    assert.equal(withdrawRequest(tn, viewer, { matchId, hole, now }), null, `${label}: no request taken back on hole ${hole}`);
  }
  assert.equal(undoHole(tn, viewer, { matchId, now }), null, `${label}: no undo`);
  assert.equal(pauseMatch(tn, viewer, { matchId, now }), null, `${label}: no stop`);
  assert.deepEqual([e.action, e.can], [null, { enter: false, undo: false, pause: null }], `${label}: and the reading offers none`);
  assert.ok(e.requests.every(q => !q.canAnswer && !q.canApprove && !q.canWithdraw), `${label}: nor an answer`);
}

// ---- The screen ----

test('the stand-in is what V1’s store runs over, and a page that is closed listens to nothing', async () => {
  assert.equal(store.firebaseApp.STAND_IN, true);
  await v1({ start: CUP_LIVE(), matchId: 'm3', viewer: GAN, now: D1 + 14 * HOUR }, async (page) => {
    assert.equal(page.screen().kind, 'open');
    assert.equal(standIn.listening(), 1, 'V1 listens to the tournament while its page is open');
  });
  assert.equal(standIn.listening(), 0);
});

test('who is let in, who waits for the tee time and what the scorer shows are V1’s, for every record, reader and moment', async () => {
  const seen = { open: 0, locked: 0, refused: 0, done: 0, requests: 0, strokes: 0, extra: 0, stopped: 0, dormie: 0, toA: 0, toB: 0, level: 0, far: 0 };
  for (const ask of asks()) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const e = matchScoreEntry(tn, { matchId, viewer, now });
    assert.ok(e, `${label}: the match is read`);
    assert.deepEqual([e.matchId, e.kind], [matchId, mcKind(tn)], `${label}: which match, of which kind of tournament`);
    assert.equal(e.mayScore, v1CanScore(viewer, tn.mp.matches[matchId], tn.mp.roster), `${label}: who may enter its holes`);
    await v1(ask, async (page) => {
      const screen = page.screen();
      if (!e.mayScore) {
        assert.deepEqual(screen, { kind: 'said', said: t('mpNoScorerAccess'), back: `#/tournament/${start.id}` }, `${label}: V1 turns the reader away`);
        assert.equal(e.lock, null, `${label}: nobody waits for a match they do not enter`);
        holdNothing(tn, ask, e);
        seen.refused += 1;
        return;
      }
      if (e.lock) {
        assert.equal(screen.kind, 'locked', `${label}: V1 has the reader wait`);
        holdNames(screen, e, label);
        assert.equal(screen.head, squash(`${t('mpMatchNo')}${e.card.number ?? ''} · ${e.card.session?.format || ''} · ${e.lock.time}`), `${label}: the head of the wait`);
        assert.equal(screen.said, v1Wait(e.lock, now), `${label}: until when`);
        assert.equal(e.card.opens, e.card.state === 'COMPLETED' ? null : e.lock.time, `${label}: the card of the Match Center says the same time`);
        holdNothing(tn, ask, e);
        seen.locked += 1;
        return;
      }
      holdOpen(screen, e, { tn, label });
      assert.equal(screen.follow, false, `${label}: V1 follows the match`);
      assert.equal(e.stepped, false);
      assert.equal(e.hole, e.follow);
      seen.open += 1;
      seen.done += e.done ? 1 : 0;
      seen.requests += e.requests.length;
      seen.strokes += e.timeline.filter(r => r.stroke).length;
      seen.extra += e.extra ? 1 : 0;
      seen.stopped += e.card.state === 'SUSPENDED' ? 1 : 0;
      seen.dormie += e.dormie && !e.done ? 1 : 0;
      // Strokes to the first side, to the second, and a match off handicap between two on the same one.
      seen.toA += e.allowance?.side === 'a' ? 1 : 0;
      seen.toB += e.allowance?.side === 'b' ? 1 : 0;
      seen.level += e.allowance && e.allowance.side === null ? 1 : 0;
      // A change waiting on a hole whose number on the course is another.
      seen.far += e.requests.filter(q => q.no !== q.hole).length;
    });
  }
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 0, `the records here have ${what}`);
});

test('a hole stepped back to is the hole V1 opens: its result, its strokes, the way back', async () => {
  let stepped = 0;
  let shut = 0;
  let last = 0;
  for (const ask of asks({ last: true })) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const following = matchScoreEntry(tn, { matchId, viewer, now });
    if (!following.mayScore || following.lock) continue;
    const thru = following.card.thru;
    for (const row of following.timeline) {
      const at = `${label}, hole ${row.hole}`;
      // V1 opens a hole that is played, or the next (its goto): the rule's `opens`, but for the hole after a finished match's last.
      assert.equal(row.opens, row.hole <= (following.done ? thru : thru + 1), `${at}: whether it opens`);
      if (row.hole > thru + 1) {
        if (row.hole !== following.timeline.length) continue;
        await v1(ask, async (page) => {
          await page.press({ sc: 'goto', hole: row.hole });
          const screen = page.screen();
          assert.equal(screen.follow, false, `${at}: V1 does not open a hole that far`);
          holdOpen(screen, following, { tn, label: at });
        });
        assert.deepEqual(matchScoreEntry(tn, { matchId, viewer, now, hole: row.hole }), following, `${at}: nor does the rule`);
        shut += 1;
        continue;
      }
      if (row.hole > thru) continue;
      const e = matchScoreEntry(tn, { matchId, viewer, now, hole: row.hole });
      // A playoff still level after as many holes as a match is read over has no hole after its last: the match is
      // on that one, and asking for it is no step back. V1 shows the same hole, pinned (its way back is offered).
      const followed = row.hole === following.follow;
      assert.deepEqual([e.hole, e.stepped, e.current], [row.hole, !followed, row.result], `${at}: the rule opens it`);
      if (followed) {
        assert.deepEqual(e, following, `${at}: the hole the match is on, asked for by its number, is that hole`);
        last += 1;
      }
      await v1(ask, async (page) => {
        await page.press({ sc: 'goto', hole: row.hole });
        const screen = page.screen();
        holdOpen(screen, e, { tn, label: at });
        assert.equal(screen.follow, true, `${at}: V1 offers the way back`);
        await page.press({ sc: 'follow' });
        holdOpen(page.screen(), following, { tn, label: `${at}, and back` });
      });
      stepped += followed ? 0 : 1;
    }
  }
  assert.ok(stepped > 100 && shut > 10 && last > 0, `holes were stepped back to (${stepped}), holes stayed shut (${shut}), a hole was at once the last played and the one followed (${last})`);
});

test('a record read soundly first gives the same reading, and the same steps', () => {
  for (const { start, matchId, viewer, now, label } of asks()) {
    const tn = handed(start);
    const sound = soundTournament(tn);
    for (const hole of [null, 1, 3, 11]) {
      assert.deepEqual(matchScoreEntry(sound, { matchId, viewer, now, hole }), matchScoreEntry(tn, { matchId, viewer, now, hole }), `${label}, hole ${hole}`);
      if (hole === null) continue;
      for (const value of ['a', H]) {
        assert.deepEqual(tapHole(sound, viewer, { matchId, hole, value, now }), tapHole(tn, viewer, { matchId, hole, value, now }), `${label}, a tap on hole ${hole}`);
      }
      for (const approve of [true, false]) {
        assert.deepEqual(answerRequest(sound, viewer, { matchId, hole, approve, now }), answerRequest(tn, viewer, { matchId, hole, approve, now }), `${label}, an answer on hole ${hole}`);
      }
      assert.deepEqual(withdrawRequest(sound, viewer, { matchId, hole, now }), withdrawRequest(tn, viewer, { matchId, hole, now }), `${label}, a request taken back on hole ${hole}`);
    }
    assert.deepEqual(undoHole(sound, viewer, { matchId, now }), undoHole(tn, viewer, { matchId, now }), `${label}, undo`);
    assert.deepEqual(pauseMatch(sound, viewer, { matchId, now }), pauseMatch(tn, viewer, { matchId, now }), `${label}, a stop`);
    assert.equal(scoresMatches(sound, viewer), scoresMatches(tn, viewer), `${label}, whether the reader scores here at all`);
  }
});

test('whether a reader scores in a tournament at all is whether V1 lets them into one of its matches — and an official always', () => {
  for (const [name, make] of RECORDS) {
    const tn = handed(make());
    for (const [who, viewer] of READERS) {
      const official = viewer?.role === 'admin' || viewer?.role === 'marshal';
      const some = Object.values(tn.mp.matches).some(m => v1CanScore(viewer, m, tn.mp.roster));
      assert.equal(scoresMatches(tn, viewer), official || some, `${name}, ${who}`);
    }
  }
  assert.equal(scoresMatches(handed(CUP([])), ADMIN), true, 'an official, of a cup with nothing drawn yet');
  assert.equal(scoresMatches(handed(CUP([])), MARSHAL), true, 'a marshal is one');
  assert.equal(scoresMatches(handed(CUP([])), GAN), false);
  assert.equal(scoresMatches(handed(OPEN()), ADMIN), false, 'nobody, of a tournament that is not match play');
  assert.equal(scoresMatches(null, ADMIN), false);
});

// ---- What a step writes ----

const results = (match) => Object.fromEntries(Object.entries(match?.holes || {}).filter(([, v]) => v !== undefined && v !== null));
const holdSame = (viaV1, viaV2, label) => {
  assert.equal(viaV2.refused, false, `${label}: the rule's update is taken`);
  assert.deepEqual(viaV1.match, viaV2.match, `${label}: what the match holds afterwards`);
  assert.deepEqual(viaV1.lines, viaV2.lines, `${label}: the line in the log`);
};

test('a tap writes what V1 writes: the result and whose hole it is, or a request to whoever entered it', async () => {
  const seen = { direct: 0, request: 0, same: 0, again: 0 };
  for (const ask of asks({ last: true })) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const before = tn.mp.matches[matchId];
    const following = matchScoreEntry(tn, { matchId, viewer, now });
    if (!following.mayScore || following.lock) continue;
    const thru = following.card.thru;
    // Stepped back to: every early hole of a match whose holes are somebody's, the first and the last of any other.
    const steps = [...new Set(before.holeMeta || before.pending ? [1, 2, 3, 4, 5, thru] : [1, thru])].filter(h => h >= 1 && h <= thru);
    for (const hole of [...(following.hole === null ? [] : [following.hole]), ...steps]) {
      for (const value of ['a', H, 'b']) {
        const at = `${label}, ${value} on hole ${hole}`;
        const viaV1 = await v1(ask, async (page) => {
          if (hole !== following.hole) await page.press({ sc: 'goto', hole });
          await page.press({ sc: 'hole', value });
          const screen = page.screen();
          if (screen.kind === 'open') assert.equal(screen.follow, false, `${at}: V1 goes back to the hole being played`);
          return { match: page.match(), lines: page.lines() };
        });
        const step = tapHole(tn, viewer, { matchId, hole, value, now });
        if (step) {
          holdSame(viaV1, await v2Leaves(ask, step), at);
          assert.equal(step.kind === 'hole' ? 'direct' : 'propose', matchScoreEntry(tn, { matchId, viewer, now, hole }).action, `${at}: as the reading said it would`);
          seen[step.kind === 'hole' ? 'direct' : 'request'] += 1;
          continue;
        }
        // The rule writes nothing where nothing would change: V1 writes, and no result is another for it.
        assert.deepEqual(results(viaV1.match), results(before), `${at}: V1 wrote, and every hole holds what it held`);
        if (before.holes?.[hole] === value) { seen.same += 1; continue; }
        const mine = before.pending?.[hole];
        assert.deepEqual([mine?.value, mine?.by], [value, viewer.id], `${at}: the only other tap the rule lets go is the reader’s own request, asked again`);
        seen.again += 1;
      }
    }
  }
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 0, `taps here are ${what} (${n})`);
});

test('undo takes the last hole away, or asks to: V1’s write', async () => {
  const seen = { direct: 0, request: 0, none: 0, again: 0 };
  for (const ask of asks({ last: true })) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const before = tn.mp.matches[matchId];
    const following = matchScoreEntry(tn, { matchId, viewer, now });
    const step = undoHole(tn, viewer, { matchId, now });
    if (!following.can.undo) {
      assert.equal(step, null, `${label}: nothing to undo`);
      seen.none += 1;
      continue;
    }
    const thru = following.card.thru;
    const viaV1 = await v1(ask, async (page) => {
      await page.press({ sc: 'undo' });
      return { match: page.match(), lines: page.lines() };
    });
    if (!step) {
      const mine = before.pending?.[thru];
      assert.deepEqual([mine?.value, mine?.by], ['clear', viewer.id], `${label}: the rule lets an undo go only where the reader has already asked for it`);
      assert.deepEqual(results(viaV1.match), results(before), `${label}: V1 asks again, and every hole holds what it held`);
      seen.again += 1;
      continue;
    }
    assert.equal(step.hole, thru, `${label}: only ever the last hole counted`);
    assert.equal(step.kind === 'hole' ? step.value : step.value === 'clear' ? null : step.value, null, `${label}: taken away`);
    holdSame(viaV1, await v2Leaves(ask, step), `${label}, undo`);
    if (step.kind === 'hole') assert.equal(settleMatchOf(viaV1.match).thru, thru - 1, `${label}: one hole fewer is counted`);
    seen[step.kind === 'hole' ? 'direct' : 'request'] += 1;
  }
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 0, `undos here are ${what} (${n})`);
});

test('a match is stopped and taken up again as V1 does it', async () => {
  const seen = { suspend: 0, resume: 0, none: 0 };
  for (const ask of asks({ last: true })) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const following = matchScoreEntry(tn, { matchId, viewer, now });
    const step = pauseMatch(tn, viewer, { matchId, now });
    if (!following.can.pause) {
      assert.equal(step, null, `${label}: nothing to stop`);
      seen.none += 1;
      continue;
    }
    assert.deepEqual(step, { kind: 'pause', suspended: following.can.pause === 'suspend', by: viewer.id }, label);
    const viaV1 = await v1(ask, async (page) => {
      await page.press({ sc: 'suspend' });
      const screen = page.screen();
      assert.equal(screen.pause, step.suspended ? t('mpResume') : t('mpSuspend'), `${label}: V1 offers the other next`);
      return { match: page.match(), lines: page.lines() };
    });
    holdSame(viaV1, await v2Leaves(ask, step), `${label}, ${following.can.pause}`);
    assert.equal(matchState(viaV1.match) === 'SUSPENDED', step.suspended, `${label}: the match is ${step.suspended ? 'stopped' : 'on again'}`);
    seen[following.can.pause] += 1;
  }
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 0, `stops here are ${what} (${n})`);
});

test('a change that waits is approved or refused as V1 does it, by whoever V1 lets answer', async () => {
  const seen = { approved: 0, refused: 0, notMine: 0, tooLate: 0 };
  for (const ask of asks({ last: true })) {
    const { start, matchId, viewer, now, label } = ask;
    const tn = handed(start);
    const before = tn.mp.matches[matchId];
    const following = matchScoreEntry(tn, { matchId, viewer, now });
    for (const q of following.requests) {
      const at = `${label}, the change on hole ${q.hole}`;
      for (const approve of [true, false]) {
        const step = answerRequest(tn, viewer, { matchId, hole: q.hole, approve, now });
        if (!q.canAnswer) {
          assert.equal(step, null, `${at}: not this reader’s to answer`);
          seen.notMine += 1;
          continue;
        }
        const viaV1 = await v1(ask, async (page) => {
          await page.press({ sc: 'resolve', hole: q.hole, ok: approve ? 1 : 0 });
          return { match: page.match(), lines: page.lines() };
        });
        if (approve && !q.canApprove) {
          // V1 approves a change that can no longer be entered: holes are left that count for nothing.
          assert.equal(step, null, `${at}: the rule does not approve it`);
          const counted = settleMatchOf(viaV1.match).thru;
          assert.ok(Object.keys(results(viaV1.match)).length > counted, `${at}: V1 approved, and the record holds holes that are not counted`);
          seen.tooLate += 1;
          continue;
        }
        assert.deepEqual(step, { kind: 'answer', hole: q.hole, approve, value: q.to, proposedBy: q.by, by: viewer.id }, at);
        holdSame(viaV1, await v2Leaves(ask, step), `${at}, ${approve ? 'approved' : 'refused'}`);
        assert.equal(viaV1.match.pending?.[q.hole], undefined, `${at}: answered, it waits no longer`);
        if (approve && q.to !== 'clear') assert.deepEqual([viaV1.match.holes[q.hole], viaV1.match.holeMeta[q.hole]], [q.to, { by: q.by }], `${at}: the hole is the hole of whoever asked`);
        if (!approve) assert.deepEqual(results(viaV1.match), results(before), `${at}: refused, every hole holds what it held`);
        seen[approve ? 'approved' : 'refused'] += 1;
      }
    }
    for (const hole of [1, 6, 18]) {
      if (following.requests.some(q => q.hole === hole)) continue;
      assert.equal(answerRequest(tn, viewer, { matchId, hole, approve: true, now }), null, `${label}: no change waits on hole ${hole}`);
    }
  }
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 0, `answers here are ${what} (${n})`);
  // An answer is a yes or a no, whatever stands for it.
  const tn = handed(OWNED());
  const yesOrNo = (approve) => answerRequest(tn, ENKH, { matchId: 'm2', hole: 5, approve, now: D2 + 9.5 * HOUR }).approve;
  assert.deepEqual([1, 'yes', {}, 0, '', null, undefined].map(yesOrNo), [true, true, true, false, false, false, false]);
});

test('the places a step writes go in one update, and the steps are the five there are', () => {
  const at = { matchId: 'm2', now: 1000 };
  assert.deepEqual(matchWrites({ kind: 'hole', hole: 6, value: 'a', prev: null, by: 'u_gan' }, at), {
    paths: { 'holes/6': 'a', 'holeMeta/6': { by: 'u_gan' } },
    line: { at: 1000, by: 'u_gan', matchId: 'm2', hole: 6, value: 'a', prev: null },
  });
  assert.deepEqual(matchWrites({ kind: 'hole', hole: 6, value: 'a', prev: H, by: null }, at).paths, { 'holes/6': 'a' },
    'entered by a reader with no key of their own, a hole keeps the name it had: V1’s write');
  assert.deepEqual(matchWrites({ kind: 'hole', hole: 5, value: null, prev: H, by: 'u_gan' }, at).paths, { 'holes/5': null, 'holeMeta/5': null });
  assert.deepEqual(matchWrites({ kind: 'request', hole: 2, value: 'clear', by: 'u_tem', byName: 'Дорж' }, at), {
    paths: { 'pending/2': { value: 'clear', by: 'u_tem', byName: 'Дорж', at: 1000 } },
    line: { at: 1000, by: 'u_tem', matchId: 'm2', hole: 2, action: 'propose', value: 'clear' },
  });
  assert.deepEqual(matchWrites({ kind: 'answer', hole: 2, approve: true, value: 'b', proposedBy: 'u_tem', by: 'u_gan' }, at), {
    paths: { 'holes/2': 'b', 'holeMeta/2': { by: 'u_tem' }, 'pending/2': null },
    line: { at: 1000, by: 'u_gan', matchId: 'm2', hole: 2, action: 'approve', value: 'b', proposedBy: 'u_tem' },
  });
  assert.deepEqual(matchWrites({ kind: 'answer', hole: 5, approve: true, value: 'clear', proposedBy: 'u_smith', by: 'u_enkh' }, at).paths,
    { 'holes/5': null, 'holeMeta/5': null, 'pending/5': null });
  assert.deepEqual(matchWrites({ kind: 'answer', hole: 2, approve: false, value: 'b', proposedBy: 'u_tem', by: 'u_gan' }, at), {
    paths: { 'pending/2': null },
    line: { at: 1000, by: 'u_gan', matchId: 'm2', hole: 2, action: 'reject', value: 'b', proposedBy: 'u_tem' },
  });
  assert.deepEqual(matchWrites({ kind: 'withdraw', hole: 2, value: 'b', by: 'u_tem' }, at), {
    paths: { 'pending/2': null },
    line: { at: 1000, by: 'u_tem', matchId: 'm2', hole: 2, action: 'withdraw', value: 'b' },
  });
  assert.deepEqual(matchWrites({ kind: 'pause', suspended: true, by: 'u_mar' }, at), {
    paths: { stateOverride: 'SUSPENDED' }, line: { at: 1000, by: 'u_mar', matchId: 'm2', action: 'suspend' },
  });
  assert.deepEqual(matchWrites({ kind: 'pause', suspended: false, by: 'u_mar' }, at), {
    paths: { stateOverride: null }, line: { at: 1000, by: 'u_mar', matchId: 'm2', action: 'resume' },
  });
  assert.throws(() => matchWrites({ kind: 'other' }, at), /no such step/);
});

test('the hole on the screen has the course’s par and stroke index, where the app holds the course’s card', () => {
  const sis = courseSIs('sky');
  const net = handed(NET());
  for (const hole of [null, 1, 2, 3]) {
    const e = matchScoreEntry(net, { matchId: 'm1', viewer: ADMIN, now: DRAW_DAY + 11 * HOUR, hole });
    assert.deepEqual([e.no, e.par, e.si], [e.hole, PARS[e.hole], sis[e.hole]], `hole ${e.hole} of Sky Resort`);
    assert.deepEqual(e.strokes, { a: 0, b: sis[e.hole] <= 4 ? 1 : 0 }, 'four strokes fall on the four hardest holes');
  }
  assert.ok(matchScoreEntry(net, { matchId: 'm1', viewer: ADMIN, now: DRAW_DAY + 11 * HOUR }).timeline.filter(r => r.stroke).length === 4);
  // A playoff goes round its own holes: the par is that hole's.
  const playoff = handed({ ...SUDDEN(1), course: 'sky' });
  const extra = matchScoreEntry(playoff, { matchId: 'm4', viewer: ADMIN, now: OPEN_AT });
  assert.deepEqual([extra.hole, extra.no, extra.extra, extra.par, extra.si], [5, 8, 2, PARS[8], sis[8]]);
  // A course the app has no card of: neither.
  const bare = matchScoreEntry(handed(CUP_BARE()), { matchId: 'm1', viewer: ADMIN, now: OPEN_AT, hole: 4 });
  assert.deepEqual([bare.hole, bare.par, bare.si], [4, null, null]);
  // With no hole on the screen there is none to say.
  const over = matchScoreEntry(handed({ ...CUP_LIVE(), course: 'sky' }), { matchId: 'm1', viewer: ADMIN, now: OPEN_AT });
  assert.deepEqual([over.hole, over.no, over.par, over.si, over.extra, over.current, over.strokes], [null, null, null, null, 0, null, { a: 0, b: 0 }]);
});

test('what is asked of no match, of no hole, or for no result is nothing', () => {
  const tn = handed(OWNED());
  const now = D2 + 9.5 * HOUR;
  for (const matchId of ['m9', '', 'constructor', '__proto__', 2, null, undefined]) {
    assert.equal(matchScoreEntry(tn, { matchId, viewer: ADMIN, now }), null, `the match under ${String(matchId)}`);
    assert.equal(tapHole(tn, ADMIN, { matchId, hole: 1, value: 'a', now }), null);
    assert.equal(undoHole(tn, ADMIN, { matchId, now }), null);
    assert.equal(pauseMatch(tn, ADMIN, { matchId, now }), null);
    assert.equal(answerRequest(tn, ADMIN, { matchId, hole: 2, approve: false, now }), null);
    assert.equal(withdrawRequest(tn, ADMIN, { matchId, hole: 2, now }), null);
  }
  for (const hole of [0, -1, 1.5, '3', 7, 19, 37, NaN, null, undefined]) {
    assert.equal(tapHole(tn, ADMIN, { matchId: 'm2', hole, value: 'a', now }), null, `a tap on hole ${String(hole)}: the match is on its sixth`);
    assert.equal(answerRequest(tn, ADMIN, { matchId: 'm2', hole, approve: false, now }), null);
    assert.equal(withdrawRequest(tn, ADMIN, { matchId: 'm2', hole, now }), null);
    assert.deepEqual(matchScoreEntry(tn, { matchId: 'm2', viewer: ADMIN, now, hole }), matchScoreEntry(tn, { matchId: 'm2', viewer: ADMIN, now }),
      `hole ${String(hole)} asked for: the screen stays on the hole being played`);
  }
  for (const value of ['x', 'clear', '', 'A', null, undefined, 1, true]) {
    assert.equal(tapHole(tn, ADMIN, { matchId: 'm2', hole: 6, value, now }), null, `a tap for ${String(value)}`);
  }
  for (const record of [null, undefined, {}, { format: 'ryder' }, { format: 'match', mp: null }]) {
    assert.equal(matchScoreEntry(record, { matchId: 'm1', viewer: ADMIN, now }), null);
    assert.equal(tapHole(record, ADMIN, { matchId: 'm1', hole: 1, value: 'a', now }), null);
    assert.equal(scoresMatches(record, ADMIN), false);
  }
  assert.equal(matchScoreEntry(tn), null, 'and with nothing asked');
});

// ---- Where the shared rule parts from V1, on purpose ----

const OPEN_DAY = D2 + 9.5 * HOUR;
const owned = (viewer) => ({ start: OWNED(), matchId: 'm2', viewer, now: OPEN_DAY });
const placeOf = (start, matchId) => `tournaments/${start.id}/mp/matches/${matchId}`;
/** A record with something more in one of its matches, as another phone would have left it. */
const with_ = (start, matchId, change) => { change(start.mp.matches[matchId]); return start; };

test('a tap is for the hole its screen showed: V1 works the hole out again when the tap lands', async () => {
  const ask = owned(GAN);
  // Ганболд has hole 6 before him. As his finger comes down, another phone enters hole 6 for Wellcom.
  const viaV1 = await v1(ask, async (page) => {
    assert.equal(page.screen().title, `${t('mpHole')} 6`);
    standIn.write(`${placeOf(ask.start, 'm2')}/holes/6`, 'b');
    standIn.write(`${placeOf(ask.start, 'm2')}/holeMeta/6`, { by: 'u_tem' });
    await settled();
    await page.press({ sc: 'hole', value: 'a' });
    return page.match();
  });
  assert.deepEqual([viaV1.holes[6], viaV1.holes[7], viaV1.holeMeta[7]], ['b', 'a', { by: 'u_gan' }], 'V1 marks hole 7 with what was meant for hole 6');

  const tn = handed(with_(OWNED(), 'm2', (m) => { m.holes[6] = 'b'; m.holeMeta[6] = { by: 'u_tem' }; }));
  assert.deepEqual(tapHole(tn, GAN, { matchId: 'm2', hole: 6, value: 'a', now: OPEN_DAY }),
    { kind: 'request', hole: 6, value: 'a', by: 'u_gan', byName: store.memberName(GAN) },
    'the rule keeps the tap to hole 6: somebody else has entered it meanwhile, so it asks them');
  assert.equal(tapHole(tn, GAN, { matchId: 'm2', hole: 6, value: 'b', now: OPEN_DAY }), null, 'and where the two agree there is nothing to write');
});

test('a tap that would change nothing writes nothing: V1 writes it again, and the hole changes hands', async () => {
  const again = async (ask, hole, value) => v1(ask, async (page) => {
    await page.press({ sc: 'goto', hole });
    await page.press({ sc: 'hole', value });
    return { match: page.match(), lines: page.lines() };
  });
  // A marshal taps the result hole 1 already holds: V1 makes Ганболд's hole the marshal's.
  const marshal = await again(owned(MARSHAL), 1, 'a');
  assert.deepEqual([marshal.match.holes[1], marshal.match.holeMeta[1], marshal.lines.length], ['a', { by: 'u_mar' }, 1]);
  assert.equal(tapHole(handed(OWNED()), MARSHAL, { matchId: 'm2', hole: 1, value: 'a', now: OPEN_DAY }), null);

  // Тэмүүлэн taps it: the hole is Ганболд's, so V1 files a request — for the result the hole has.
  const tem = await again(owned(TEM), 1, 'a');
  assert.deepEqual(tem.match.pending[1], { value: 'a', by: 'u_tem', byName: store.memberName(TEM), at: OPEN_DAY });
  assert.equal(tapHole(handed(OWNED()), TEM, { matchId: 'm2', hole: 1, value: 'a', now: OPEN_DAY }), null);

  // Approved, such a request changes no result, only whose hole it is: the rule reads one V1 left as V1 does.
  const asked = () => with_(OWNED(), 'm2', (m) => { m.pending[1] = { value: 'a', by: 'u_tem', byName: 'Дорж', at: 5 }; });
  const ask = { start: asked(), matchId: 'm2', viewer: GAN, now: OPEN_DAY };
  const approved = await v1(ask, async (page) => {
    await page.press({ sc: 'resolve', hole: 1, ok: 1 });
    return { match: page.match(), lines: page.lines() };
  });
  assert.deepEqual([approved.match.holes[1], approved.match.holeMeta[1]], ['a', { by: 'u_tem' }]);
  holdSame(approved, await v2Leaves(ask, answerRequest(handed(asked()), GAN, { matchId: 'm2', hole: 1, approve: true, now: OPEN_DAY })), 'a request V1 left for the same result, approved');

  // The reader's own request, asked a second time: V1 files it again.
  const twice = await again(owned(TEM), 2, 'b');
  assert.deepEqual(twice.match.pending[2], { value: 'b', by: 'u_tem', byName: store.memberName(TEM), at: OPEN_DAY });
  assert.equal(tapHole(handed(OWNED()), TEM, { matchId: 'm2', hole: 2, value: 'b', now: OPEN_DAY }), null);
  assert.deepEqual(tapHole(handed(OWNED()), TEM, { matchId: 'm2', hole: 2, value: 'a', now: OPEN_DAY }),
    { kind: 'request', hole: 2, value: 'a', by: 'u_tem', byName: store.memberName(TEM) }, 'asked for another result, it is a new request in the place of the old');
});

test('a hole opens only as far as the match goes: V1 opens the hole after a finished match’s last, and keeps a hole whatever becomes of the match', async () => {
  // 10 & 8. V1 opens hole 11 and takes a result for it, which counts for nothing and stays in the record.
  const over = { start: CUP_LIVE(), matchId: 'm1', viewer: GAN, now: OPEN_DAY };
  const stray = await v1(over, async (page) => {
    await page.press({ sc: 'goto', hole: 11 });
    assert.deepEqual([page.screen().title, page.screen().follow], [`${t('mpHole')} 11`, true]);
    await page.press({ sc: 'hole', value: 'b' });
    return page.match();
  });
  assert.deepEqual([stray.holes[11], settleMatchOf(stray).thru, matchState(stray)], ['b', 10, 'COMPLETED']);
  const done = handed(CUP_LIVE());
  const e = matchScoreEntry(done, { matchId: 'm1', viewer: GAN, now: OPEN_DAY, hole: 11 });
  assert.deepEqual([e.hole, e.stepped, e.timeline[9].opens, e.timeline[10].opens], [null, false, true, false]);
  assert.equal(tapHole(done, GAN, { matchId: 'm1', hole: 11, value: 'b', now: OPEN_DAY }), null);
  assert.deepEqual(tapHole(done, GAN, { matchId: 'm1', hole: 10, value: 'b', now: OPEN_DAY }), { kind: 'hole', hole: 10, value: 'b', prev: 'a', by: 'u_gan' },
    'the last hole counted is still corrected');

  // Тэмүүлэн steps back to hole 3. Other phones take the holes back to the first: V1 stays on hole 3 and
  // takes a result for it, with hole 2 not played — which counts for nothing either.
  const ask = owned(TEM);
  const gap = await v1(ask, async (page) => {
    await page.press({ sc: 'goto', hole: 3 });
    for (const hole of [5, 4, 3, 2]) {
      standIn.write(`${placeOf(ask.start, 'm2')}/holes/${hole}`, null);
      standIn.write(`${placeOf(ask.start, 'm2')}/holeMeta/${hole}`, null);
    }
    await settled();
    assert.deepEqual([page.screen().title, page.screen().under], [`${t('mpHole')} 3`, `${t('mpThru')} 1`]);
    await page.press({ sc: 'hole', value: 'b' });
    return page.match();
  });
  assert.deepEqual([gap.holes[2], gap.holes[3], settleMatchOf(gap).thru], [undefined, 'b', 1]);
  const back = handed(with_(OWNED(), 'm2', (m) => { m.holes = holes('a'); m.holeMeta = { 1: { by: 'u_gan' } }; }));
  const e2 = matchScoreEntry(back, { matchId: 'm2', viewer: TEM, now: OPEN_DAY, hole: 3 });
  assert.deepEqual([e2.hole, e2.stepped, e2.follow], [2, false, 2], 'the rule’s screen is on the hole to play');
  assert.equal(tapHole(back, TEM, { matchId: 'm2', hole: 3, value: 'b', now: OPEN_DAY }), null);

  // The hole being played, pressed in the strip, is no hole stepped back to: V1 pins it, and stays on it
  // once another phone has entered it.
  await v1(owned(GAN), async (page) => {
    await page.press({ sc: 'goto', hole: 6 });
    assert.deepEqual([page.screen().title, page.screen().follow], [`${t('mpHole')} 6`, true]);
    standIn.write(`${placeOf(ask.start, 'm2')}/holes/6`, 'b');
    await settled();
    assert.equal(page.screen().title, `${t('mpHole')} 6 · ${t('mpEditing')}`);
  });
  const e3 = matchScoreEntry(handed(OWNED()), { matchId: 'm2', viewer: GAN, now: OPEN_DAY, hole: 6 });
  assert.deepEqual([e3.hole, e3.stepped], [6, false], 'the rule reads it as following the match');
});

test('a change is approved only where it could be entered now: V1 approves any', async () => {
  // Тэмүүлэн entered hole 3, and Ганболд asks for it to be taken away — with two holes played since.
  const ask = owned(TEM);
  const tn = handed(OWNED());
  const q = matchScoreEntry(tn, { matchId: 'm2', viewer: TEM, now: OPEN_DAY }).requests.find(r => r.hole === 3);
  assert.deepEqual([q.to, q.canAnswer, q.canApprove], ['clear', true, false]);
  assert.equal(answerRequest(tn, TEM, { matchId: 'm2', hole: 3, approve: true, now: OPEN_DAY }), null);
  assert.deepEqual(answerRequest(tn, TEM, { matchId: 'm2', hole: 3, approve: false, now: OPEN_DAY }),
    { kind: 'answer', hole: 3, approve: false, value: 'clear', proposedBy: 'u_gan', by: 'u_tem' }, 'it can still be refused');
  const viaV1 = await v1(ask, async (page) => {
    await page.press({ sc: 'resolve', hole: 3, ok: 1 });
    return page.match();
  });
  assert.deepEqual([viaV1.holes[3], viaV1.holes[4], viaV1.holes[5], settleMatchOf(viaV1).thru], [undefined, 'a', H, 2],
    'V1 took the hole out of the middle, and the two after it count no more');

  // The same asked of the last hole counted can be approved: it is what undo would do.
  const last = matchScoreEntry(tn, { matchId: 'm2', viewer: ENKH, now: OPEN_DAY }).requests.find(r => r.hole === 5);
  assert.deepEqual([last.to, last.canAnswer, last.canApprove], ['clear', true, true]);

  // A result asked for a hole the match has not come to.
  const far = () => CUP([['s2', holes('a', 'b'), { pending: { 6: { value: 'a', by: 'u_tem', byName: 'Дорж', at: 1 } } }]]);
  const early = matchScoreEntry(handed(far()), { matchId: 'm1', viewer: MARSHAL, now: OPEN_DAY }).requests[0];
  assert.deepEqual([early.hole, early.canAnswer, early.canApprove], [6, true, false]);
  const strayed = await v1({ start: far(), matchId: 'm1', viewer: MARSHAL, now: OPEN_DAY }, async (page) => {
    await page.press({ sc: 'resolve', hole: 6, ok: 1 });
    return page.match();
  });
  assert.deepEqual([strayed.holes[6], settleMatchOf(strayed).thru], ['a', 2], 'V1 entered it, three holes ahead of the match');
  // …and for the hole it has come to, which can be entered: so it can be approved.
  const next = () => CUP([['s2', holes('a', 'b'), { pending: { 3: { value: 'a', by: 'u_tem', byName: 'Дорж', at: 1 } } }]]);
  assert.equal(matchScoreEntry(handed(next()), { matchId: 'm1', viewer: MARSHAL, now: OPEN_DAY }).requests[0].canApprove, true);
  assert.deepEqual(answerRequest(handed(next()), MARSHAL, { matchId: 'm1', hole: 3, approve: true, now: OPEN_DAY }),
    { kind: 'answer', hole: 3, approve: true, value: 'a', proposedBy: 'u_tem', by: 'u_mar' });
  // The hole after that one is already too far.
  const after = () => CUP([['s2', holes('a', 'b'), { pending: { 4: { value: 'a', by: 'u_tem', byName: 'Дорж', at: 1 } } }]]);
  assert.equal(matchScoreEntry(handed(after()), { matchId: 'm1', viewer: MARSHAL, now: OPEN_DAY }).requests[0].canApprove, false);
  assert.equal(answerRequest(handed(after()), MARSHAL, { matchId: 'm1', hole: 4, approve: true, now: OPEN_DAY }), null);
});

test('whoever asked for a change can take the request back: V1 has no way to', async () => {
  const tn = handed(OWNED());
  const ask = owned(TEM);
  await v1(ask, async (page) => {
    const mine = page.screen().requests.find(r => r.no === 2);
    assert.deepEqual([mine.answers, mine.waits], [null, t('mpProposeSent')], 'V1 says it waits, and offers nothing');
    assert.equal(page.button({ sc: 'resolve', hole: 2 }), null);
  });
  const q = matchScoreEntry(tn, { matchId: 'm2', viewer: TEM, now: OPEN_DAY }).requests.find(r => r.hole === 2);
  assert.deepEqual([q.mine, q.canWithdraw, q.canAnswer], [true, true, false]);
  const step = withdrawRequest(tn, TEM, { matchId: 'm2', hole: 2, now: OPEN_DAY });
  assert.deepEqual(step, { kind: 'withdraw', hole: 2, value: 'b', by: 'u_tem' });
  const left = await v2Leaves(ask, step);
  const expected = handed(with_(OWNED(), 'm2', (m) => { delete m.pending[2]; })).mp.matches.m2;
  assert.deepEqual(left.match, expected, 'the request is gone, and nothing else is touched');
  assert.deepEqual(left.lines, [{ at: OPEN_DAY, by: 'u_tem', matchId: 'm2', hole: 2, action: 'withdraw', value: 'b' }]);

  for (const [who, viewer] of READERS) {
    for (const hole of [1, 2, 3, 5]) {
      const theirs = tn.mp.matches.m2.pending[hole]?.by === viewer?.id;
      assert.equal(withdrawRequest(tn, viewer, { matchId: 'm2', hole, now: OPEN_DAY }) !== null, !!viewer && theirs, `${who}, hole ${hole}: only one's own`);
    }
  }
  assert.equal(withdrawRequest(tn, TEM, { matchId: 'm2', hole: 2, now: D1 + 7 * HOUR }), null, 'and not while the match waits for its tee time');
});

test('a press that names what it was made on is taken only while that still holds: V1 reads each off the match when the press lands', async () => {
  const at = { matchId: 'm2', now: OPEN_DAY };
  const place = placeOf(OWNED(), 'm2');
  const tn = handed(OWNED());

  // «Undo», pressed with hole 5 the last one counted — as another phone's undo of that hole arrives.
  const undone = () => with_(OWNED(), 'm2', (m) => { delete m.holes[5]; delete m.holeMeta[5]; });
  const viaV1 = await v1(owned(ADMIN), async (page) => {
    standIn.write(`${place}/holes/5`, null);
    standIn.write(`${place}/holeMeta/5`, null);
    await settled();
    await page.press({ sc: 'undo' });
    return page.match();
  });
  assert.deepEqual(Object.keys(results(viaV1)), ['1', '2', '3'], 'V1 takes hole 4 away as well');
  assert.equal(undoHole(handed(undone()), ADMIN, { ...at, hole: 5 }), null, 'the rule keeps the press to hole 5, which is gone already');
  assert.deepEqual(undoHole(handed(undone()), ADMIN, { ...at, hole: 4 }), { kind: 'hole', hole: 4, value: null, prev: 'a', by: 'u_adm' });
  assert.deepEqual(undoHole(handed(undone()), ADMIN, at), undoHole(handed(undone()), ADMIN, { ...at, hole: 4 }), 'with no hole named it is whatever is last, as in V1');
  assert.deepEqual(undoHole(tn, ADMIN, { ...at, hole: 5 }), { kind: 'hole', hole: 5, value: null, prev: H, by: 'u_adm' });
  assert.deepEqual(undoHole(tn, GAN, { ...at, hole: 5 }), { kind: 'request', hole: 5, value: 'clear', by: 'u_gan', byName: store.memberName(GAN) }, 'named, it still asks where the hole is somebody else’s');
  for (const hole of [4, 6, 1, 0, -5, 5.5, '5', [5], true, NaN]) assert.equal(undoHole(tn, ADMIN, { ...at, hole }), null, `hole ${String(hole)} is not the last one counted`);
  assert.deepEqual(undoHole(tn, ADMIN, { ...at, hole: undefined }), undoHole(tn, ADMIN, at));

  // «Approve», pressed on Тэмүүлэн's request for hole 2 — as Энхжин's for the same hole takes its place.
  const replaced = () => with_(OWNED(), 'm2', (m) => { m.pending[2] = { value: H, by: 'u_enkh', byName: 'Энх', at: 9 }; });
  const passed = await v1(owned(GAN), async (page) => {
    assert.deepEqual(page.screen().requests.find(r => r.no === 2)?.answers?.map(a => a.ok), ['1', '0'], 'Ганболд entered hole 2: the request is his to answer');
    standIn.write(`${place}/pending/2`, { value: H, by: 'u_enkh', byName: 'Энх', at: 9 });
    await settled();
    await page.press({ sc: 'resolve', hole: 2, ok: 1 });
    return page.match();
  });
  assert.deepEqual([passed.holes[2], passed.holeMeta[2], passed.pending?.[2]], [H, { by: 'u_enkh' }, undefined], 'V1 approves the request that took its place');
  const theirs = { value: 'b', by: 'u_tem' };
  for (const approve of [true, false]) {
    assert.equal(answerRequest(handed(replaced()), GAN, { ...at, hole: 2, approve, seen: theirs }), null, 'the rule keeps the answer to the request it was made on');
    assert.deepEqual(answerRequest(handed(replaced()), GAN, { ...at, hole: 2, approve, seen: { value: H, by: 'u_enkh' } }),
      { kind: 'answer', hole: 2, approve, value: H, proposedBy: 'u_enkh', by: 'u_gan' });
    assert.deepEqual(answerRequest(tn, GAN, { ...at, hole: 2, approve, seen: theirs }), answerRequest(tn, GAN, { ...at, hole: 2, approve }));
    assert.deepEqual(answerRequest(tn, GAN, { ...at, hole: 2, approve, seen: theirs }), { kind: 'answer', hole: 2, approve, value: 'b', proposedBy: 'u_tem', by: 'u_gan' });
    // The same request asks for the same, and the same member asks.
    for (const seen of [{ value: H, by: 'u_tem' }, { value: 'b', by: 'u_enkh' }, { value: 'b', by: null }, { value: 'b' }, { by: 'u_tem' }, {}, 'b', 7, true, []]) {
      assert.equal(answerRequest(tn, GAN, { ...at, hole: 2, approve, seen }), null, `${JSON.stringify(seen)} is not the request that waits`);
    }
    assert.deepEqual(answerRequest(tn, GAN, { ...at, hole: 2, approve, seen: undefined }), answerRequest(tn, GAN, { ...at, hole: 2, approve }));
  }
  // One that names nobody is told by what it asks, with nobody for its member.
  const nameless = handed(with_(OWNED(), 'm2', (m) => { m.pending[2] = { value: H, byName: 'Somebody', at: 9 }; }));
  for (const seen of [{ value: H, by: null }, { value: H }]) {
    assert.deepEqual(answerRequest(nameless, GAN, { ...at, hole: 2, approve: false, seen }), { kind: 'answer', hole: 2, approve: false, value: H, proposedBy: null, by: 'u_gan' });
  }
  assert.equal(answerRequest(nameless, GAN, { ...at, hole: 2, approve: false, seen: { value: H, by: 'u_tem' } }), null);

  // A request taken back is the one its member saw.
  assert.deepEqual(withdrawRequest(tn, TEM, { ...at, hole: 2, seen: theirs }), { kind: 'withdraw', hole: 2, value: 'b', by: 'u_tem' });
  assert.deepEqual(withdrawRequest(tn, TEM, { ...at, hole: 2, seen: undefined }), withdrawRequest(tn, TEM, { ...at, hole: 2 }));
  const changed = handed(with_(OWNED(), 'm2', (m) => { m.pending[2] = { value: H, by: 'u_tem', byName: 'Дорж', at: 9 }; }));
  assert.equal(withdrawRequest(changed, TEM, { ...at, hole: 2, seen: theirs }), null, 'asked again for something else from another phone of theirs: not the request that was seen');
  assert.deepEqual(withdrawRequest(changed, TEM, { ...at, hole: 2, seen: { value: H, by: 'u_tem' } }), { kind: 'withdraw', hole: 2, value: H, by: 'u_tem' });
  for (const seen of [{ value: 'b', by: 'u_gan' }, { value: 'b' }, {}, 'b']) assert.equal(withdrawRequest(tn, TEM, { ...at, hole: 2, seen }), null, JSON.stringify(seen));

  // «Suspend», pressed as another phone stops the match.
  const stopped = () => with_(OWNED(), 'm2', (m) => { m.stateOverride = 'SUSPENDED'; });
  const toggled = await v1(owned(MARSHAL), async (page) => {
    assert.equal(page.screen().pause, t('mpSuspend'));
    standIn.write(`${place}/stateOverride`, 'SUSPENDED');
    await settled();
    await page.press({ sc: 'suspend' });
    return page.match();
  });
  assert.equal(matchState(toggled), 'LIVE', 'V1 takes the match up again: the press that was to stop it');
  assert.equal(pauseMatch(handed(stopped()), MARSHAL, { ...at, suspend: true }), null, 'the rule lets it go: the match is stopped already');
  assert.deepEqual(pauseMatch(handed(stopped()), MARSHAL, { ...at, suspend: false }), { kind: 'pause', suspended: false, by: 'u_mar' });
  assert.deepEqual(pauseMatch(tn, MARSHAL, { ...at, suspend: true }), { kind: 'pause', suspended: true, by: 'u_mar' });
  assert.equal(pauseMatch(tn, MARSHAL, { ...at, suspend: false }), null, 'nothing to take up again in a match that is on');
  // Which of the two is a yes or a no, whatever stands for it; with neither named it is the other of what the match is, as in V1.
  const stops = (suspend) => pauseMatch(tn, MARSHAL, { ...at, suspend }) !== null;
  assert.deepEqual([1, 'yes', {}, 0, '', false].map(stops), [true, true, true, false, false, false]);
  for (const record of [tn, handed(stopped())]) {
    assert.deepEqual(pauseMatch(record, MARSHAL, { ...at, suspend: undefined }), pauseMatch(record, MARSHAL, at));
    assert.ok(pauseMatch(record, MARSHAL, at));
  }
});

test('a request is a reader’s own only where the reader is somebody: V1 reads one that names nobody as the own of a reader with no key', async () => {
  const start = () => CUP([['s2', holes('a', 'b'), { pending: { 1: { value: H, byName: 'Somebody', at: 1 } } }]]);
  const KEYLESS = { role: 'admin', name: 'Админ' };
  await v1({ start: start(), matchId: 'm1', viewer: KEYLESS, now: OPEN_DAY }, async (page) => {
    const [row] = page.screen().requests;
    assert.deepEqual([row.answers, row.waits], [null, t('mpProposeSent')]);
  });
  const [q] = matchScoreEntry(handed(start()), { matchId: 'm1', viewer: KEYLESS, now: OPEN_DAY }).requests;
  assert.deepEqual([q.by, q.mine, q.canAnswer, q.canApprove, q.canWithdraw], [null, false, true, true, false]);
  assert.deepEqual(answerRequest(handed(start()), KEYLESS, { matchId: 'm1', hole: 1, approve: true, now: OPEN_DAY }),
    { kind: 'answer', hole: 1, approve: true, value: H, proposedBy: null, by: null });
  // An empty key is no key either: what such a reader enters is nobody's, as V1 writes it.
  const EMPTY = { id: '', role: 'marshal' };
  assert.deepEqual(tapHole(handed(start()), EMPTY, { matchId: 'm1', hole: 3, value: 'a', now: OPEN_DAY }), { kind: 'hole', hole: 3, value: 'a', prev: null, by: null });
  assert.equal(matchScoreEntry(handed(start()), { matchId: 'm1', viewer: EMPTY, now: OPEN_DAY }).requests[0].mine, false);
  // Nor is one that is no word: a member's key is one.
  for (const id of [7, 0, true, ['u_gan'], { id: 'u_gan' }]) {
    assert.deepEqual(tapHole(handed(start()), { id, role: 'admin' }, { matchId: 'm1', hole: 3, value: 'a', now: OPEN_DAY }),
      { kind: 'hole', hole: 3, value: 'a', prev: null, by: null }, `a reader whose key is ${JSON.stringify(id)}`);
  }
  // Approved, a request that names nobody leaves the hole with the name it had: V1's write.
  const named = () => CUP([['s2', holes('a', 'b'), { holeMeta: { 1: { by: 'u_gan' } }, pending: { 1: { value: H, byName: 'Somebody', at: 1 } } }]]);
  const ask = { start: named(), matchId: 'm1', viewer: MARSHAL, now: OPEN_DAY };
  const viaV1 = await v1(ask, async (page) => {
    await page.press({ sc: 'resolve', hole: 1, ok: 1 });
    return { match: page.match(), lines: page.lines() };
  });
  assert.deepEqual([viaV1.match.holes[1], viaV1.match.holeMeta[1], viaV1.match.pending], [H, { by: 'u_gan' }, undefined]);
  holdSame(viaV1, await v2Leaves(ask, answerRequest(handed(named()), MARSHAL, { matchId: 'm1', hole: 1, approve: true, now: OPEN_DAY })), 'a request that names nobody, approved');
  // And a request with no name to it has none: a screen says what it says of a member it cannot name.
  const nameless = handed(CUP([['s2', holes('a', 'b'), { pending: { 2: { value: H, by: 'u_tem', at: 1 } } }]]));
  assert.equal(matchScoreEntry(nameless, { matchId: 'm1', viewer: GAN, now: OPEN_DAY }).requests[0].byName, '');
});

test('a request that asks for nothing a hole can hold is no request', () => {
  const tn = handed(CUP([['s2', holes('a', 'b'), {
    holeMeta: { 1: { by: 'u_gan' } },
    pending: { 1: { value: 'x', by: 'u_tem', byName: 'Дорж', at: 1 }, 2: 'b' }
  }]]));
  const e = matchScoreEntry(tn, { matchId: 'm1', viewer: GAN, now: OPEN_DAY });
  assert.deepEqual(e.requests, []);
  assert.deepEqual(e.timeline.slice(0, 2).map(r => r.pending), [false, false]);
  for (const approve of [true, false]) assert.equal(answerRequest(tn, GAN, { matchId: 'm1', hole: 1, approve, now: OPEN_DAY }), null);
  assert.equal(withdrawRequest(tn, TEM, { matchId: 'm1', hole: 1, now: OPEN_DAY }), null);
});

test('only a match-play tournament’s match is entered: V1 opens the match of any record that has one under the key', async () => {
  const start = () => ({ ...OPEN(), mp: CUP_LIVE().mp });
  const now = day('2026-08-21') + 14 * HOUR;
  await v1({ start: start(), matchId: 'm3', viewer: GAN, now }, async (page) => {
    assert.equal(page.screen().kind, 'open');
  });
  const tn = handed(start());
  assert.equal(matchScoreEntry(tn, { matchId: 'm3', viewer: GAN, now }), null);
  assert.equal(tapHole(tn, GAN, { matchId: 'm3', hole: 4, value: 'a', now }), null);
  assert.equal(undoHole(tn, GAN, { matchId: 'm3', now }), null);
  assert.equal(pauseMatch(tn, GAN, { matchId: 'm3', now }), null);
  assert.equal(scoresMatches(tn, GAN), false);
});

test('what a step writes goes in together: V1 writes a hole and whose it is apart, and passes over the second failing', async () => {
  const ask = owned(GAN);
  const before = handed(OWNED()).mp.matches.m2;
  const noNames = ({ path }) => path.includes('/holeMeta/');
  let viaV1 = null;
  const said = await hushed(async () => {
    viaV1 = await v1(ask, async (page) => {
      standIn.refuse(noNames);
      await page.press({ sc: 'hole', value: 'a' });
      return { match: page.match(), toasts: [...page.toasts] };
    });
  });
  assert.deepEqual([viaV1.match.holes[6], viaV1.match.holeMeta[6]], ['a', undefined], 'V1 left hole 6 with nobody’s name to it');
  assert.deepEqual(viaV1.toasts, [], 'and told the scorer nothing');
  assert.ok(said.some(([kind]) => kind === 'warn'), 'its console alone heard of it');

  const step = tapHole(handed(OWNED()), GAN, { matchId: 'm2', hole: 6, value: 'a', now: OPEN_DAY });
  const viaV2 = await v2Leaves(ask, step, { refuse: noNames });
  assert.equal(viaV2.refused, true);
  assert.deepEqual([viaV2.match, viaV2.lines], [before, []], 'the rule’s places go in whole or not at all');
});

test('V1 takes no second tap while a write of its own waits to be taken: the rule has nothing to wait for', async () => {
  await v1(owned(GAN), async (page) => {
    standIn.hold();
    await page.press({ sc: 'hole', value: 'a' });
    assert.deepEqual([page.match().holes[6], page.screen().title], ['a', `${t('mpHole')} 7`], 'hole 6 is in, and the page is on hole 7');
    await page.press({ sc: 'hole', value: H });
    assert.deepEqual([page.match().holes[7], page.match().holeMeta[6]], [undefined, undefined],
      'V1 let the tap for hole 7 go, and hole 6 has no name to it yet');
    standIn.release();
    await settled();
    assert.deepEqual(page.match().holeMeta[6], { by: 'u_gan' });
    await page.press({ sc: 'hole', value: H });
    assert.equal(page.match().holes[7], H, 'once the first write is taken, V1 takes the next');
  });
  const tn = handed(with_(OWNED(), 'm2', (m) => { m.holes[6] = 'a'; }));
  assert.deepEqual(tapHole(tn, GAN, { matchId: 'm2', hole: 7, value: H, now: OPEN_DAY }), { kind: 'hole', hole: 7, value: H, prev: null, by: 'u_gan' });
});
