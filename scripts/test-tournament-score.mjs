// packages/core/src/tournament-score.js — entering the strokes of a
// stroke-play tournament, apart from any screen: a flight's cards a hole at a
// time, or one card on its own. V1's pages are src/strokeplay-score.js
// (renderSpGroupScorer, renderSpScorer), which draw straight into the page
// and write when they are tapped. This file runs those two as they are today
// — with a stand-in for the page they draw into, and with V1's store never
// started, so that it writes nowhere — reads back what they drew and what a
// tap made of the record, and holds the shared rules to it: the hole a flight
// is on, its rows and their order, each row's strokes, tally, stepper and
// place, who may mark whom, a Four-Ball pair's better ball, two teams read as
// a match, the clock, what «+» and «−» write and how a place moves — for
// every record and every reader here. Then it says where the shared file
// parts from V1 on purpose. Nothing here reads a database.

// V1's modules pull in i18n.js, which reads localStorage when it is loaded: a
// stand-in, pinned to English so the words can be named. They look for an
// open sheet and for the field being typed in: there is neither. And they
// look a key up in the page by a selector: the key is taken as it is.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
globalThis.document = { querySelector: () => null, activeElement: null };
globalThis.CSS = { escape: (s) => String(s) };
const { renderSpGroupScorer, renderSpScorer } = await import('../src/strokeplay-score.js');
const { scoreText: v1ScoreText } = await import('../src/live-board.js');
const { t } = await import('../src/i18n.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import { tnScoreEntry, tnScoreTarget, tapStroke, playOrder, paceClock, placeMoves, PACE_SHOWN_MS } from '../packages/core/src/tournament-score.js';
import { SP_HOLES, teamMemberIds, canScoreSp } from '../packages/core/src/strokeplay.js';
import { MAX_STROKES } from '../packages/core/src/game-card.js';
import { isRetired } from '../packages/core/src/tournament-sheet.js';
import { tnFlight } from '../packages/core/src/tournament-flights.js';
import { cardKind } from '../packages/core/src/tournament-card.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, PARS, card, ON_COURSE, ALL_IN, OPEN, SCRAMBLE, FOURBALL, CUP_LIVE, HOUR,
} from './tournament-zoo.mjs';

const ADMIN = { id: 'u_adm', role: 'admin', name: 'Админ' };
const MARSHAL = { id: 'u_mar', role: 'marshal', name: 'Маршал' };
const USERS = [['Ганболд', GAN], ['Тэмүүлэн', TEM], ['Энхжин', ENKH], ['Smith', SMITH], ['a member who is not playing', NOBODY],
  ['an admin', ADMIN], ['a marshal', MARSHAL], ['nobody signed in', null]];

const clone = (v) => JSON.parse(JSON.stringify(v));
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fmtToPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);

// ---- A stand-in for the page V1 draws into ----

// What V1 asks of the page: to take the markup; to hand back the buttons and
// fields in it, so that it can say what a tap does; and the place beside a
// row's name, which it fills after the markup is in. Anything else it looks
// for is not there.
function standInPage() {
  let html = '';
  let tags = [];
  const places = new Map();
  const read = (markup) => [...markup.matchAll(/<(button|input)\b([^>]*)>/g)].map(([, tag, attrs]) => {
    const el = { tag, dataset: {}, style: {}, disabled: false, hidden: false, value: '', className: '', innerHTML: '', onclick: null, onchange: null,
      classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {} };
    for (const [, name, value] of attrs.matchAll(/([a-zA-Z][\w-]*)(?:="([^"]*)")?/g)) {
      if (name.startsWith('data-')) el.dataset[name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = unesc(value ?? '');
      else if (name === 'disabled') el.disabled = true;
      else if (name === 'hidden') el.hidden = true;
      else if (name === 'value') el.value = unesc(value ?? '');
    }
    return el;
  });
  const has = (key) => (el) => key in el.dataset;
  return {
    get innerHTML() { return html; },
    set innerHTML(v) { html = String(v); tags = read(html); places.clear(); },
    contains: () => false,
    querySelectorAll(sel) {
      const buttons = tags.filter(el => el.tag === 'button');
      if (sel === 'button[data-spgs-nav]') return buttons.filter(has('spgsNav'));
      if (sel === 'button[data-spgs-goto]') return buttons.filter(has('spgsGoto'));
      if (sel === 'button[data-spgs-step]') return buttons.filter(has('spgsStep'));
      if (sel === '[data-spgs-pos], [data-spgs-board]') return buttons.filter(el => 'spgsPos' in el.dataset || 'spgsBoard' in el.dataset);
      if (sel === '[data-spgs-finish]') return buttons.filter(has('spgsFinish'));
      if (sel === 'button[data-sps-round]') return buttons.filter(has('spsRound'));
      if (sel === '[data-sps-board]') return buttons.filter(has('spsBoard'));
      if (sel === '[data-sps-finish]') return buttons.filter(has('spsFinish'));
      if (sel === 'input[data-sps-hole]') return tags.filter(el => el.tag === 'input' && 'spsHole' in el.dataset);
      return [];
    },
    querySelector(sel) {
      const m = /^\[data-spgs-pos="(.*)"\]$/.exec(sel);
      if (!m) return null;
      const el = tags.find(x => x.tag === 'button' && x.dataset.spgsPos === m[1]) || null;
      if (el) places.set(m[1], el);
      return el;
    },
    place: (pid) => places.get(pid) || null,
    step: (kind, pid) => tags.find(el => el.dataset.spgsStep === kind && el.dataset.pid === pid) || null,
    nav: (dir) => tags.find(el => el.dataset.spgsNav === String(dir)) || null,
    field: (hole) => tags.find(el => el.tag === 'input' && el.dataset.spsHole === String(hole)) || null,
    roundTab: (round) => tags.find(el => el.dataset.spsRound === String(round)) || null,
  };
}

/** Run something of V1's with the clock held at `now` (its pages read the time themselves). */
function at(now, run) {
  const real = Date.now;
  Date.now = () => now;
  try { return run(); } finally { Date.now = real; }
}

// ---- V1's page of a flight, run as it is and read back ----

const ROW = '<div style="display:flex;gap:10px;align-items:center;margin-top:10px;">';

/** A place as V1 fills it in beside a name: null where it shows none. */
function readPlace(el) {
  if (!el || el.hidden) return null;
  const m = /^<b>(🏆 )?([^<]*)<\/b><span class="tn-sc [^"]*">([^<]*)<\/span>$/.exec(el.innerHTML);
  assert.ok(m, `a place V1 filled in could not be read: ${el.innerHTML}`);
  return { label: unesc(m[2]), total: m[3], cup: !!m[1], top: el.className === 'spg-pos spg-top', delta: el.dataset.delta ?? null };
}

function readFlight(page) {
  const html = page.innerHTML;
  if (html.includes('class="empty-state"')) {
    assert.ok(html.includes(`<p>${t('spNoGroups')}</p>`));
    return null;
  }
  const title = /<h2 class="detail-title"[^>]*>([^<]*)<\/h2>/.exec(html)[1];
  const head = /<b style="font-size:1\.3rem;">(\d+(?:\.\d+)?) \/ (\d+)<\/b>\s*(?:<div style="font-size:0\.72rem;color:var\(--text-secondary\);">([^<]*)<\/div>)?/.exec(html);
  const pill = (label) => new RegExp(`<span class="pill-soft" style="font-size:0\\.7rem;">${rx(label)} ([^<]*)</span>`).exec(html)?.[1] ?? null;
  const clock = /<span class="pill-soft" data-spg-clock style="font-size:0\.7rem;"( hidden)?>([^<]*)<\/span>/.exec(html);
  const done = /<span class="pill-soft" data-spg-done [^>]*?"( hidden)?>/.exec(html);
  const finish = /<button type="button" data-spgs-finish [^>]*?"( hidden)?>/.exec(html);
  const pids = [...html.matchAll(/data-spgs-total="([^"]*)"/g)].map(m => m[1]);
  const chunks = html.split(ROW).slice(1);
  assert.equal(chunks.length, pids.length, 'every row V1 drew was read');
  const rows = pids.map((raw, i) => {
    const pid = unesc(raw);
    const before = chunks[i].slice(0, chunks[i].indexOf('data-spgs-total='));
    const name = /font-weight:600;">\s*([\s\S]*?)\s*<\/span>/.exec(before)[1];
    const members = /<span style="display:block;font-size:0\.68rem;[^"]*">\s*([\s\S]*?)\s*<\/span>/.exec(before);
    const tally = new RegExp(`<span data-spgs-total="${rx(raw)}"[^>]*>\\s*([\\s\\S]*?)\\s*</span>`).exec(html)[1];
    const value = new RegExp(`<div data-spgs-val="${rx(raw)}"[^>]*>\\s*([\\s\\S]*?)\\s*</div>`).exec(html)[1];
    const minus = page.step('minus', pid);
    const plus = page.step('plus', pid);
    assert.equal(!!minus, !!plus, 'a row has both buttons or neither');
    return {
      pid, name: unesc(name), members: members ? unesc(members[1]) : null, tally: unesc(tally), value,
      editable: !!plus, canMinus: !!minus && !minus.disabled, canPlus: !!plus && !plus.disabled,
      place: readPlace(page.place(pid)),
    };
  });
  const teams = /<div data-spgs-teams [^>]*>([\s\S]*?)\n        <\/div>/.exec(html);
  const match = /<div data-spgs-match [^>]*>\s*<div style="font-size:1\.05rem;font-weight:800;">([^<]*)<\/div>\s*<div style="font-size:0\.66rem;color:var\(--text-secondary\);">([^<]*)<\/div>/.exec(html);
  return {
    title: unesc(title),
    round: /<b>R([^<]*)<\/b>/.exec(html)[1],
    tee: pill(t('mpTee')), startHole: pill(t('spStartHole')),
    clock: clock[1] ? null : clock[2].replace('⏱ ', ''),
    hole: Number(head[1]), holes: Number(head[2]), facts: head[3] ?? null,
    prevOff: page.nav(-1).disabled, nextOff: page.nav(1).disabled,
    rows,
    complete: !done[1],
    finish: !finish[1],
    teams: teams ? [...teams[1].matchAll(/<div><b>([^<]*)<\/b> · ([^<]*)<\/div>/g)].map(m => [unesc(m[1]), m[2]]) : null,
    match: match ? { status: unesc(match[1]), sub: unesc(match[2]) } : null,
    readOnly: html.includes(t('spReadOnly')),
  };
}

/** V1's page of a flight for a reader, at a moment: what it drew, and the page itself to tap. */
function v1Flight(tn, round, gid, user, now = Date.parse('2026-01-01T00:00:00')) {
  const page = standInPage();
  at(now, () => renderSpGroupScorer(page, tn.id, round, gid, { user, tn }));
  return { page, drawn: readFlight(page) };
}

// ---- The shared rules, worded V1's way ----

/** A row's tally in V1's words (tallyText). */
function tallyOf(row) {
  const { gross, holesIn, toPar } = row.total;
  if (!holesIn) return '–';
  const base = toPar !== null ? `${fmtToPar(toPar)} · ${holesIn}/${SP_HOLES}` : `${gross} · ${holesIn}/${SP_HOLES}`;
  return row.roundPoints === null ? base : `${base} · ${row.roundPoints} ${t('spPoints')}`;
}

const placeWords = (place, points) => (place
  ? { label: String(place.label), total: v1ScoreText(place.total, points), cup: place.rank === 1, top: place.rank <= 3, delta: null }
  : null);

/** A match in V1's words (matchLineHTML). */
function matchWords(m) {
  if (!m) return null;
  const s = m.settled;
  const lead = s.leader === 'a' ? m.a.name : s.leader === 'b' ? m.b.name : '';
  const status = s.finished ? (s.winner ? `${lead} ${m.status}` : t('mpHalved')) : (s.leader ? `${lead} ${m.status}` : 'AS');
  const sub = s.finished ? t('mpFinal') : `${t('mpThru')} ${s.thru}${s.dormie ? ` · ${t('mpDormie')}` : ''}`;
  const allow = !m.allowance.net ? t('gsGrossPlay')
    : (m.allowance.a || m.allowance.b)
      ? `${m.allowance.a ? m.a.name : m.b.name} +${m.allowance.a || m.allowance.b} ${t('gsStrokesShort')}`
      : t('gsNet');
  return { status, sub: `${sub} · ${allow}` };
}

/** The shared rules' answer for a flight, in the words V1's page uses. */
function ours(tn, round, gid, user, { hole = null, now = Date.parse('2026-01-01T00:00:00') } = {}) {
  const e = tnScoreEntry(tn, { round, gid, viewer: user, hole });
  if (!e) return null;
  const g = tn.sp.groups[round][gid];
  const facts = e.par ? `${t('gsPar')} ${e.par}${e.si ? ` · SI ${e.si}` : ''}` : null;
  return {
    entry: e,
    title: `${t('spGroupCard')} ${e.flight.number ?? ''}`,
    round: String(round),
    tee: e.flight.teeTime || null, startHole: e.flight.startHole ? String(e.flight.startHole) : null,
    clock: paceClock(tn, round, g.teeTime, now),
    hole: e.hole, holes: SP_HOLES, facts,
    rows: e.rows.map(r => ({
      pid: r.pid, name: String(r.name), members: r.kind === 'team' ? r.members.map(m => m.name).join(' · ') : null,
      tally: tallyOf(r), value: r.strokes === null ? '·' : String(r.strokes),
      editable: r.editable, canMinus: r.canMinus, canPlus: r.canPlus,
      place: placeWords(r.place, e.points),
    })),
    complete: e.complete,
    teams: tn.format === 'fourball' ? e.pairs.map(p => [String(p.name), !p.holesIn ? '–'
      : `${p.gross.toPar !== null ? fmtToPar(p.gross.toPar) : p.gross.gross} · ${t('spNet')} ${p.net.toPar !== null ? fmtToPar(p.net.toPar) : p.net.gross} · ${p.holesIn}/${SP_HOLES}`]) : null,
    match: matchWords(e.match),
    readOnly: !e.canEnter,
  };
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

// Two rounds, two flights a round; the second round goes off two tees.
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

// The holes `from` to `to` as the course is played from `from`: par on each.
const stretch = (from, count) => Object.fromEntries(playOrder(from).slice(0, count).map(h => [h, PARS[h]]));

const TEAMS_APART = () => ({ 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true } }, g2: { number: 2, teeTime: '08:10', players: { 'u_enkh+u_smith': true } } } });
const TEAMS_TOGETHER = () => ({ 1: { g1: { number: 1, teeTime: '08:00', startHole: 1, players: { 'u_gan+u_tem': true, 'u_enkh+u_smith': true } } } });
const WD = { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male', status: 'WD' };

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

const SCORE_ZOO = [
  ['both rounds drawn, the second on the course', DRAWN()],
  ['both rounds drawn, nobody out yet', DRAWN({ scores: {} })],
  ['both rounds drawn, every card in', DRAWN({ scores: ALL_IN() })],
  ['the first round on the course: one flight out, one waiting', DRAWN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) } } })],
  ['a flight off the tenth, round the turn', DRAWN({
    scores: { ...ON_COURSE(), u_enkh: { 1: card(4), 2: stretch(10, 9) }, p_guest: { 1: card(-3), 2: stretch(10, 12) } }
  })],
  ['a flight off the tenth, every hole in', DRAWN({
    scores: { ...ON_COURSE(), u_enkh: { 1: card(4), 2: card(1) }, p_guest: { 1: card(-3), 2: card(0) } }
  })],
  ['in divisions', DRAWN({ spDivisions: 'gender' })],
  ['a cut after the first round', DRAWN({ cutAfterRound: 1, cutSize: 2 })],
  ['Stableford', DRAWN({ spScoring: 'stableford' })],
  ['Stableford, every card in', DRAWN({ spScoring: 'stableford', scores: ALL_IN() })],
  ['a course with no card', DRAWN({ course: '', venue: 'Somewhere Else' })],
  ['Stableford on a course with no card', DRAWN({ spScoring: 'stableford', course: '', venue: 'Somewhere Else' })],
  ['a hole with more strokes than the stepper goes to', DRAWN({ scores: { ...ON_COURSE(), u_tem: { 1: card(-3), 2: { ...card(0, 9), 10: 17 } } } })],
  ['only the first round drawn', DRAWN({}, { 1: TWO()[1] })],
  ['one round, and flights left under a second', DRAWN({ rounds: 1, endDate: '2026-08-21' })],
  ['a round with nobody in its one flight', DRAWN({}, { 1: { g_x: { number: 1, teeTime: '08:00' } } })],
  ['a draw mended by hand', DRAWN({ players: { p_odd: { name: 'O’Neil <b>&</b> "Sons"' } } }, {
    1: {
      g_zero: { number: 0, teeTime: '07:50', players: { u_gan: true, u_gone: true } },
      g_bare: { players: { u_tem: true, p_odd: true } },
      g_empty: { number: 3, teeTime: '08:20' },
      g_word: { number: 'A', teeTime: '08:30', startHole: 10, players: { u_enkh: true } },
      g_text: { number: '2', teeTime: '08:05', players: { p_guest: true } }
    }
  })],
  ['twelve in four flights, two out, one in', TWELVE({
    u_a: { 1: card(-1) }, u_b: { 1: card(2) }, u_c: { 1: card(0) },
    u_d: { 1: card(1, 12) }, u_e: { 1: card(0, 12) }, u_f: { 1: card(-2, 11) },
    u_gan: { 1: card(0, 6) }, u_h: { 1: card(3, 6) }
  })],
  ['a scramble, a flight a team', drawn(SCRAMBLE(), TEAMS_APART())],
  ['a scramble, two teams in a flight', drawn(SCRAMBLE(), TEAMS_TOGETHER())],
  ['a foursome whose teams play a match', drawn({ ...SCRAMBLE(), id: 't_fs', format: 'foursome', spTeamRank: 'match' }, TEAMS_TOGETHER())],
  ['a foursome match that is over', drawn({
    ...SCRAMBLE(), id: 't_fs2', format: 'foursome', spTeamRank: 'match',
    sp: { ...SCRAMBLE().sp, scores: { 'u_gan+u_tem': { 1: card(-9) }, 'u_enkh+u_smith': { 1: card(9) } } }
  }, TEAMS_TOGETHER())],
  ['a foursome match with no handicaps, all square', drawn({
    ...SCRAMBLE(), id: 't_fs3', format: 'foursome', spTeamRank: 'match',
    sp: {
      players: Object.fromEntries(Object.entries(SCRAMBLE().sp.players).map(([k, p]) => { const { hcp: _, ...rest } = p; return [k, rest]; })),
      scores: { 'u_gan+u_tem': { 1: card(0, 6) }, 'u_enkh+u_smith': { 1: card(0, 6) } }
    }
  }, TEAMS_TOGETHER())],
  ['a fourball, two pairs in a flight', drawn(FOURBALL(), TEAMS_TOGETHER())],
  ['a fourball whose pairs play a match', drawn({ ...FOURBALL(), spTeamRank: 'match' }, TEAMS_TOGETHER())],
  ['a fourball, a flight a pair, nobody out', drawn({ ...FOURBALL(), sp: { ...FOURBALL().sp, scores: {} } }, TEAMS_APART())],
];

/** Every flight the draw of a record names, round by round — and one it does not. */
const flightsOf = (tn) => [
  ...Object.entries(tn.sp.groups || {}).flatMap(([round, list]) => Object.keys(list || {}).map(gid => [Number(round), gid])),
  [1, 'g_nowhere'],
];

// V1's page waits for every card, whoever has left the tournament: it reads a
// record the way this file's rules read it with nobody gone. The same record,
// with the status of everyone who has left taken off.
const someoneLeft = (tn) => Object.values(tn?.sp?.players || {}).some(p => isRetired(p?.status));
const asV1Reads = (tn) => (!someoneLeft(tn) ? tn : {
  ...tn,
  sp: { ...tn.sp, players: Object.fromEntries(Object.entries(tn.sp.players).map(([pid, p]) => [pid, isRetired(p?.status) ? { ...p, status: '' } : p])) }
});

// ---- The flight's page, held to V1's ----

test('a flight’s page is V1’s: the hole it is on, its rows, their tallies, steppers and places, for every record and reader', () => {
  let pages = 0;
  let rows = 0;
  let matches = 0;
  let pairLists = 0;
  let empty = 0;
  const marked = Object.fromEntries(USERS.map(([who]) => [who, 0]));
  for (const [name, tn] of SCORE_ZOO) {
    assert.equal(someoneLeft(tn), false, `${name}: nobody has left (that parting has its own tests)`);
    for (const [round, gid] of flightsOf(tn)) {
      for (const [who, user] of USERS) {
        const v1 = v1Flight(clone(tn), round, gid, user).drawn;
        const label = `${name} · R${round} ${gid} · ${who}`;
        // A flight V1 draws and the «Флайтууд» tab does not show — one left under a round the tournament does not
        // have — is not entered here (below, with the partings).
        if (v1 && !tnFlight(tn, round, gid, user)) { assert.equal(tnScoreEntry(tn, { round, gid, viewer: user }), null, label); continue; }
        // Nor is a flight V1 draws its head over and no row under: one with no card in it (below, with the partings).
        if (v1 && v1.rows.length === 0) { assert.equal(tnScoreEntry(tn, { round, gid, viewer: user }), null, label); empty += 1; continue; }
        // The rows are compared on the hole V1 shows — which is the hole this file's rules say the flight is on.
        const o = ours(tn, round, gid, user, { hole: v1 ? v1.hole : null });
        if (!v1 || !o) { assert.equal(o, null, label); assert.equal(v1, null, label); continue; }
        assert.equal(o.entry.follow, v1.hole, `${label}: the hole the flight is on`);
        assert.equal(v1.holes, SP_HOLES);
        for (const key of ['title', 'round', 'tee', 'startHole', 'clock', 'facts', 'complete', 'teams', 'match', 'readOnly']) {
          assert.deepEqual(o[key], v1[key], `${label}: ${key}`);
        }
        assert.equal(v1.finish, v1.complete, 'V1 offers to finish exactly when the flight is complete');
        assert.deepEqual(o.rows, v1.rows, `${label}: the rows`);
        pages += 1;
        rows += o.rows.length;
        matches += v1.match ? 1 : 0;
        pairLists += v1.teams ? 1 : 0;
        marked[who] += v1.rows.filter(r => r.editable).length;
      }
    }
  }
  // Counted by hand from the records above, each flight read by the eight readers. Flights: four in each of the
  // first thirteen records; two where only the first round is drawn, and two where the second round's are left under
  // a round the tournament does not have; the one with nobody in it; the five mended by hand; four of the twelve;
  // two, one, one, one, one of the scrambles and foursomes; one, one, two of the fourballs: 76 flights. Two of them
  // hold no card and are not entered here — the one with nobody in it, and one of the five mended by hand: 74 pages.
  // Rows: two a flight in the first fifteen records (56 flights), then 1 + 2 + 1 + 1, three a flight of the twelve, a
  // row a team (1 + 1, then 2 four times), a row a member of a fourball (4, 4, 2 + 2): 151 rows.
  assert.equal(empty, 2 * USERS.length);
  assert.equal(pages, 74 * USERS.length);
  assert.equal(rows, 151 * USERS.length);
  // A match is read in the three foursomes and in the fourball whose pairs play one; pairs stand under their members
  // in the four flights of the fourballs.
  assert.equal(matches, 4 * USERS.length);
  assert.equal(pairLists, 4 * USERS.length);
  // The rows each reader may mark, counted by hand: an official all of them; a player the rows of the flights they
  // stand in. Ганболд: four in each of the first thirteen records, then 2, 2, 0, 1 (alone in his mended flight), 3,
  // 1 (his team), 2 four times, 4 twice, 2. Тэмүүлэн: the same but for 2 in the mended draw and none among the twelve.
  // Энхжин: 52, then 2, 2, 0, 1, 0, 1, 8, 8, 2. Smith is a member in the team tournaments only: 1, 8, 8, 2.
  assert.deepEqual(marked, {
    'Ганболд': 79, 'Тэмүүлэн': 77, 'Энхжин': 76, 'Smith': 19, 'a member who is not playing': 0,
    'an admin': 151, 'a marshal': 151, 'nobody signed in': 0,
  });
});

test('what V1’s page says, by hand: the second round of the open, the second flight', () => {
  const tn = DRAWN();
  const { drawn: v1 } = v1Flight(clone(tn), 2, 'g_2_b', GAN);
  // Ганболд is twelve holes into the round, Тэмүүлэн nine: the tenth is the first one somebody has empty.
  assert.equal(v1.hole, 10);
  assert.equal(v1.facts, `Par ${PARS[10]} · SI 18`);
  assert.deepEqual(v1.rows.map(r => [r.name, r.tally, r.value, r.editable]), [
    ['Ганболд Бат', '+1 · 12/18', String(PARS[10]), true],
    ['Тэмүүлэн Дорж', 'E · 9/18', '·', true],
  ]);
  // Over both rounds: Тэмүүлэн −3 and the guest −3 lead, Ганболд is −1.
  assert.deepEqual(v1.rows.map(r => r.place && [r.place.label, r.place.total]), [['3', '−1'], ['T1', '−3']]);
  const e = tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN });
  assert.deepEqual(e.rows.map(r => [r.name, r.total.toPar, r.total.holesIn, r.strokes, r.cls, r.thru, r.place.label, r.place.total, r.mine]), [
    ['Ганболд Бат', 1, 12, PARS[10], 'par', '12', '3', -1, true],
    ['Тэмүүлэн Дорж', 0, 9, null, null, '9', 'T1', -3, false],
  ]);
  // How a hole reads against par goes with its strokes: his one stroke over on the 1st, and — in the first round,
  // where he was two under — one under there.
  const first = tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN, hole: 1 });
  assert.deepEqual(first.rows.map(r => [r.strokes, r.cls]), [[PARS[1] + 1, 'bogey'], [PARS[1], 'par']]);
  // The par and the stroke index are the hole's that is shown — the 1st is a par 5, index 5 — not the one the flight is on.
  assert.deepEqual([first.follow, first.hole, first.at, first.par, first.si], [10, 1, 1, 5, 5]);
  assert.deepEqual(tnScoreEntry(tn, { round: 1, gid: 'g_1_a', viewer: GAN, hole: 1 }).rows.map(r => [r.strokes, r.cls, r.thru]), [[PARS[1] - 1, 'birdie', 'F'], [PARS[1] - 1, 'birdie', 'F']]);
  assert.deepEqual([e.kind, e.round, e.gid, e.follow, e.hole, e.at, e.prev, e.next, e.par, e.si], ['flight', 2, 'g_2_b', 10, 10, 10, 9, 11, PARS[10], 18]);
  assert.deepEqual(e.flight, { number: 2, teeTime: '09:10', startHole: 1, state: 'LIVE', mine: true });
  assert.deepEqual(e.full, [...Array(9).fill(true), ...Array(9).fill(false)]);
  assert.equal(e.complete, false);
  // The board over both rounds, the flight's own lines marked: Тэмүүлэн −3 + E and the guest −3 + E lead, Ганболд is
  // −2 + 1, Энхжин (+4) has not gone out again.
  assert.deepEqual(e.standings.boards.map(b => b.rows.map(r => [r.posLabel, r.name, r.total, r.thru, r.mine])), [[
    ['T1', 'John Smith', -3, '9', false],
    ['T1', 'Тэмүүлэн Дорж', -3, '9', true],
    ['3', 'Ганболд Бат', -1, '12', true],
    ['4', 'Энхжин Сараа', 4, 'F', false],
  ]]);
  assert.deepEqual([e.points, e.hasPars, e.rows[0].roundPoints], [false, true, null]);
  // Played for points, a row says the round's so far; on a course with no card there is no par to count them from.
  const pts = tnScoreEntry(DRAWN({ spScoring: 'stableford' }), { round: 2, gid: 'g_2_b', viewer: GAN });
  assert.deepEqual([pts.points, pts.hasPars, typeof pts.rows[0].roundPoints], [true, true, 'number']);
  const bare = tnScoreEntry(DRAWN({ spScoring: 'stableford', course: '', venue: 'Somewhere Else' }), { round: 2, gid: 'g_2_b', viewer: GAN });
  assert.deepEqual([bare.points, bare.hasPars, bare.par, bare.si, bare.rows[0].roundPoints, bare.rows[0].total.toPar], [true, false, null, null, null, null]);
});

test('who may mark whom is V1’s rule: an official anybody, a player their own flight that round, nobody else', () => {
  const tn = DRAWN();
  const marks = (user, round, gid) => tnScoreEntry(tn, { round, gid, viewer: user }).rows.map(r => r.editable);
  assert.deepEqual(marks(GAN, 2, 'g_2_b'), [true, true], 'his own flight: his card and his partner’s');
  assert.deepEqual(marks(GAN, 2, 'g_2_a'), [false, false], 'another flight');
  assert.deepEqual(marks(ENKH, 2, 'g_2_a'), [true, true]);
  assert.deepEqual(marks(NOBODY, 2, 'g_2_b'), [false, false]);
  assert.deepEqual(marks(ADMIN, 2, 'g_2_a'), [true, true]);
  assert.deepEqual(marks(MARSHAL, 1, 'g_1_b'), [true, true]);
  assert.deepEqual(marks({ role: 'admin' }, 2, 'g_2_a'), [true, true], 'an official is one by their role');
  assert.deepEqual(marks({ role: 'marshal' }, 2, 'g_2_a'), [true, true]);
  assert.deepEqual(marks(null, 2, 'g_2_b'), [false, false]);
  assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: GAN }).canEnter, false);
  assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN }).canEnter, true);
  // A reader with no id is nobody — though the guest's card names no member either, and V1's rule would let such
  // a reader in. No member is signed in without one.
  assert.equal(canScoreSp({ role: 'user' }, 'p_guest', tn.sp.players, 2), true);
  assert.deepEqual(marks({ role: 'user' }, 2, 'g_2_a'), [false, false]);
  assert.equal(tapStroke(tn, { role: 'user' }, { pid: 'p_guest', round: 2, hole: 10, dir: 1 }), null);
  // The same for an id that is empty, beside a line a hand left with an empty one.
  const blank = DRAWN({ players: { p_guest: { name: 'John Smith', userId: '' } } });
  assert.equal(canScoreSp({ id: '' }, 'p_guest', blank.sp.players, 2), true);
  assert.deepEqual(tnScoreEntry(blank, { round: 2, gid: 'g_2_a', viewer: { id: '' } }).rows.map(r => r.editable), [false, false]);
  assert.equal(tapStroke(blank, { id: '' }, { pid: 'p_guest', round: 2, hole: 10, dir: 1 }), null);
});

test('the clock is V1’s: hours and minutes since the off, for eight hours', () => {
  const tn = DRAWN();
  const off = new Date('2026-08-22T09:10:00').getTime();   // the second round's day, the flight's tee time
  const moments = [off - 1, off, off + 1, off + 59_999, off + 60_000, off + 170 * 60_000, off + PACE_SHOWN_MS - 1, off + PACE_SHOWN_MS, off + 24 * HOUR, off - 24 * HOUR];
  const expected = [null, null, '0:00', '0:00', '0:01', '2:50', '7:59', null, null, null];
  moments.forEach((now, i) => {
    assert.equal(paceClock(tn, 2, '09:10', now), expected[i], `at ${i}`);
    assert.equal(v1Flight(clone(tn), 2, 'g_2_b', GAN, now).drawn.clock, expected[i], `V1 at ${i}`);
  });
  // The first round is the day before; a flight with no tee time and a tournament with no first day have no clock.
  assert.equal(paceClock(tn, 1, '08:00', new Date('2026-08-21T09:30:00').getTime()), '1:30');
  assert.equal(paceClock(tn, 1, '', off), null);
  assert.equal(paceClock(tn, 1, '8 o’clock', off), null);
  assert.equal(paceClock({ ...tn, startDate: '' }, 2, '09:10', off + HOUR), null);
  // No off is no clock at any moment — five minutes into 1970 as well.
  assert.equal(paceClock(tn, 1, '', 5 * 60_000), null);
  assert.equal(paceClock({ ...tn, startDate: '' }, 2, '09:10', 5 * 60_000), null);
  assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN }).teeOff, off);
  assert.equal(tnScoreEntry({ ...tn, startDate: '' }, { round: 2, gid: 'g_2_b', viewer: GAN }).teeOff, null);
});

// ---- What a tap writes ----

test('a tap writes what V1’s tap writes: every row, «+» and «−», on the hole the flight is on and on one already in', async () => {
  let taps = 0;
  for (const [name, tn] of SCORE_ZOO) {
    for (const [round, gid] of flightsOf(tn)) {
      if (!tnFlight(tn, round, gid, ADMIN)) continue;
      for (const [who, user] of [['Ганболд', GAN], ['an admin', ADMIN], ['a member who is not playing', NOBODY]]) {
        const first = v1Flight(clone(tn), round, gid, user).drawn;
        // The hole V1 opens on, and — by its own «previous» — the one before it, which is in.
        for (const back of [0, 1]) {
          for (const row of first.rows) {
            for (const [kind, dir] of [['plus', 1], ['minus', -1]]) {
              const record = clone(tn);
              const { page, drawn } = v1Flight(record, round, gid, user);
              if (back) { if (page.nav(-1).disabled) continue; page.nav(-1).onclick(); }
              const hole = readFlight(page).hole;
              assert.equal(hole, drawn.hole - back);
              const before = record.sp.scores?.[row.pid]?.[round]?.[hole] ?? null;
              const button = page.step(kind, row.pid);
              const write = tapStroke(tn, user, { pid: row.pid, round, hole, dir });
              const label = `${name} · R${round} ${gid} · ${who} · ${row.pid} ${kind} on ${hole}`;
              // A button that is not there, or is off, cannot be tapped.
              if (!button || button.disabled) { assert.equal(write, null, label); continue; }
              await button.onclick();
              const after = record.sp.scores?.[row.pid]?.[round]?.[hole] ?? null;
              assert.deepEqual(write, after === before ? null : { strokes: after, prev: before }, label);
              taps += 1;
            }
          }
        }
      }
    }
  }
  // Counted by hand. A row that may be marked takes one tap on an empty hole («+»), two on a hole that is in, one on
  // a hole holding fifteen or more («−»); V1 goes back from every hole but the first. An admin marks every row,
  // Ганболд the rows of his own flight, the member who is not playing none. Record by record, the admin's taps and
  // Ганболд's: 28 + 15 where the second round is on the course (six records), 10 + 4 with nobody out, 32 + 16 with
  // every card in (two records), 15 + 9, 26 + 15, 31 + 15, 27 + 14, 16 + 8 (two records), none, 15 + 4, 31 + 5,
  // 7 + 4, 7 + 7 (two records), 8 + 8, 6 + 6, 14 + 14 (two records), 4 + 2.
  assert.equal(taps, 752);
});

test('what a tap writes, by hand', () => {
  const tn = DRAWN();
  const tap = (pid, hole, dir, user = GAN, round = 2) => tapStroke(tn, user, { pid, round, hole, dir });
  assert.deepEqual(tap('u_tem', 10, 1), { strokes: PARS[10], prev: null }, 'the first «+» on an empty hole puts its par');
  assert.equal(tap('u_tem', 10, -1), null, '«−» on an empty hole changes nothing');
  assert.deepEqual(tap('u_gan', 10, 1), { strokes: PARS[10] + 1, prev: PARS[10] });
  assert.deepEqual(tap('u_gan', 10, -1), { strokes: PARS[10] - 1, prev: PARS[10] });
  assert.equal(tap('u_tem', 10, 1, NOBODY), null, 'not the reader’s to mark');
  assert.equal(tap('u_enkh', 10, 1), null, 'a card in another flight');
  assert.deepEqual(tap('u_enkh', 10, 1, ADMIN), { strokes: PARS[10], prev: null });
  for (const hole of [0, 19, 1.5, '3', null, undefined]) assert.equal(tap('u_tem', hole, 1), null, `no hole ${hole}`);
  for (const round of [0, 3, 1.5, '2', null]) assert.equal(tap('u_gan', 10, 1, GAN, round), null, `no round ${round}`);
  assert.equal(tap('u_nobody', 10, 1, ADMIN), null, 'nobody’s card');
  assert.equal(tap('constructor', 10, 1, ADMIN), null);

  const one = (strokes) => DRAWN({ scores: { ...ON_COURSE(), u_tem: { 1: card(-3), 2: { 10: strokes } } } });
  const step = (strokes, dir) => tapStroke(one(strokes), GAN, { pid: 'u_tem', round: 2, hole: 10, dir });
  assert.deepEqual(step(1, -1), { strokes: null, prev: 1 }, '«−» at one stroke empties the hole');
  assert.deepEqual(step(14, 1), { strokes: 15, prev: 14 });
  assert.equal(step(MAX_STROKES, 1), null, 'nothing goes past fifteen');
  assert.equal(step(17, 1), null, 'a hole holding more is never stepped up — nor down to fifteen by «+»');
  assert.deepEqual(step(17, -1), { strokes: 16, prev: 17 });
  // And the row says so: «+» is off from fifteen on.
  const row = (strokes) => tnScoreEntry(one(strokes), { round: 2, gid: 'g_2_b', viewer: GAN, hole: 10 }).rows[1];
  assert.deepEqual([14, 15, 16].map(n => [row(n).pid, row(n).strokes, row(n).canPlus, row(n).canMinus]),
    [['u_tem', 14, true, true], ['u_tem', 15, false, true], ['u_tem', 16, false, true]]);

  // A course with no card: the first «+» puts four.
  const bare = DRAWN({ course: '', venue: 'Somewhere Else' });
  assert.deepEqual(tapStroke(bare, GAN, { pid: 'u_tem', round: 2, hole: 10, dir: 1 }), { strokes: 4, prev: null });
});

// ---- How a place moves ----

test('a place moves as V1’s does: nothing on the first reading, then by how many places', async () => {
  const tn = DRAWN();
  const record = clone(tn);
  const { page, drawn } = v1Flight(record, 2, 'g_2_b', GAN);
  assert.deepEqual(drawn.rows.map(r => r.place.delta), [null, null], 'V1 marks no move on its first painting');
  let entry = tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN, hole: 10 });
  let seen = placeMoves(null, entry.rows);
  assert.deepEqual([...seen.moves], []);
  assert.deepEqual([...seen.ranks], [['u_gan', 3], ['u_tem', 1]]);

  // Ганболд, −1 and third, takes strokes off his tenth hole: at −3 he is level with the two in front.
  const words = (moves, pid) => (!moves.has(pid) ? null : `${moves.get(pid) > 0 ? '▲' : '▼'}${Math.abs(moves.get(pid))}`);
  const marks = [];
  for (const dir of [-1, -1, 1, 1, 1]) {
    await page.step(dir > 0 ? 'plus' : 'minus', 'u_gan').onclick();
    entry = tnScoreEntry(record, { round: 2, gid: 'g_2_b', viewer: GAN, hole: 10 });
    const next = placeMoves(seen.ranks, entry.rows);
    for (const pid of ['u_gan', 'u_tem']) {
      assert.equal(words(next.moves, pid), page.place(pid).dataset.delta ?? null, `${pid} after a tap of ${dir}`);
      // V1 leaves the mark of a move in place until its animation ends: take it off as that would.
      delete page.place(pid).dataset.delta;
    }
    marks.push(words(next.moves, 'u_gan'));
    seen = next;
  }
  assert.deepEqual(marks, [null, '▲2', '▼2', null, null], 'third to level first, and back');
});

test('how a place moves, by hand', () => {
  const line = (pid, rank) => ({ pid, place: rank === null ? null : { rank } });
  const first = placeMoves(null, [line('a', 1), line('b', 4), line('c', null)]);
  assert.deepEqual([...first.moves], []);
  assert.deepEqual([...first.ranks], [['a', 1], ['b', 4]]);
  const second = placeMoves(first.ranks, [line('a', 3), line('b', 2), line('c', 5), line('d', 1)]);
  assert.deepEqual([...second.moves], [['a', -2], ['b', 2]], 'down two, up two; one new to the board has not moved');
  assert.deepEqual([...second.ranks], [['a', 3], ['b', 2], ['c', 5], ['d', 1]]);
  const third = placeMoves(second.ranks, [line('a', 3), line('b', null), line('c', 4)]);
  assert.deepEqual([...third.moves], [['c', 1]]);
  assert.equal(third.ranks.has('b'), false, 'one that holds no place is forgotten');
  assert.deepEqual([...placeMoves(third.ranks, [line('b', 2)]).moves], [], 'so coming back is no move');
  // A key every object answers to is a key like any other.
  const odd = placeMoves(new Map([['constructor', 2], ['__proto__', 1]]), [line('constructor', 1), line('__proto__', 2)]);
  assert.deepEqual([...odd.moves], [['constructor', 1], ['__proto__', -1]]);
});

// ---- A card on its own ----

/** V1's page of one card for a reader, on a round: what it drew, and the page itself to type into. */
function v1Card(tn, pid, round, user) {
  const page = standInPage();
  renderSpScorer(page, tn.id, pid, { user, tn });
  if (page.innerHTML.includes('class="empty-state"')) return { page, drawn: null };
  page.roundTab(round).onclick();
  return { page, drawn: readCard(page) };
}

function readCard(page) {
  const html = page.innerHTML;
  const total = /<b style="font-size:1\.1rem;">[^:]*: ([^<]*)<\/b>\s*<span style="font-size:0\.8rem;color:var\(--text-secondary\);">\s*([^<]*?)\s*<\/span>\s*(?:<b style="font-size:0\.95rem;margin-left:auto;">([^<]*)<\/b>)?/.exec(html);
  const chip = /<button type="button" data-sps-board class="spg-pos( spg-top)?">\s*<b>(🏆 )?([^<]*)<\/b>\s*<span class="tn-sc [^"]*">([^<]*)<\/span>/.exec(html);
  const fields = page.querySelectorAll('input[data-sps-hole]');
  assert.equal(fields.length, SP_HOLES);
  return {
    holes: fields.map(f => (f.value === '' ? null : Number(f.value))),
    editable: !fields[0].disabled,
    total: total[1], line: total[2], points: total[3] ?? null,
    place: chip ? { label: unesc(chip[3]), total: chip[4], cup: !!chip[2], top: !!chip[1], delta: null } : null,
    finish: page.querySelectorAll('[data-sps-finish]').length > 0,
    readOnly: html.includes(t('spReadOnly')),
  };
}

/** The shared rules' answer for a card on its own, in the words V1's page uses (totalsHTML). */
function oursCard(tn, pid, round, user) {
  const e = tnScoreEntry(tn, { round, pid, viewer: user });
  if (!e) return null;
  const [row] = e.rows;
  const { gross, holesIn, toPar } = row.total;
  const par = Number(tn.par) || 72;
  const score = toPar !== null && holesIn ? fmtToPar(toPar) : holesIn >= SP_HOLES ? fmtToPar(gross - par) : null;
  const card = tn.sp.scores?.[pid]?.[round] || {};
  return {
    entry: e,
    holes: Array.from({ length: SP_HOLES }, (_, i) => card[i + 1] ?? null),
    editable: row.editable,
    total: holesIn ? String(gross) : '–',
    line: holesIn >= SP_HOLES ? `${t('spHoleOut')} · ${score}` : score !== null ? `${score} · ${holesIn}/${SP_HOLES}` : `${holesIn}/${SP_HOLES}`,
    points: row.roundPoints !== null && holesIn ? `${row.roundPoints} ${t('spPoints')}` : null,
    place: placeWords(row.place, e.points),
    finish: e.complete,
    readOnly: !e.canEnter,
  };
}

// Nothing drawn: every card is entered on its own.
const CARD_ZOO = [
  ['the second round on the course', OPEN()],
  ['every card in', OPEN({ scores: ALL_IN() })],
  ['nobody has a score', OPEN({ scores: {} })],
  ['in divisions', OPEN({ spDivisions: 'gender' })],
  ['a cut after the first round', OPEN({ cutAfterRound: 1, cutSize: 2 })],
  ['Stableford', OPEN({ spScoring: 'stableford' })],
  ['Stableford, every card in', OPEN({ spScoring: 'stableford', scores: ALL_IN() })],
  ['a course with no card', OPEN({ course: '', venue: 'Somewhere Else' })],
  ['a course with no card, every card in', OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN() })],
  ['a withdrawal', OPEN({ players: { u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male', status: 'WD' } } })],
  ['only the second round drawn, and the first asked for', DRAWN({}, { 2: TWO()[2] })],
];

test('a card on its own is V1’s page of one card: its strokes, its total, its place, who may mark it', () => {
  let cards = 0;
  for (const [name, tn] of CARD_ZOO) {
    for (const pid of ['u_gan', 'u_tem', 'u_enkh', 'p_guest']) {
      for (const round of [1, 2]) {
        if (tn.sp.groups?.[round]) continue;      // drawn: the card is entered with its flight
        for (const [who, user] of USERS) {
          const v1 = v1Card(clone(tn), pid, round, user).drawn;
          const o = oursCard(tn, pid, round, user);
          const label = `${name} · ${pid} R${round} · ${who}`;
          assert.equal(o.entry.kind, 'card', label);
          for (const key of ['holes', 'editable', 'total', 'line', 'points', 'place', 'finish', 'readOnly']) assert.deepEqual(o[key], v1[key], `${label}: ${key}`);
          cards += 1;
        }
      }
    }
  }
  assert.equal(cards, (10 * 2 + 1) * 4 * 8);
});

test('a card on its own, by hand', () => {
  const tn = OPEN();
  const e = tnScoreEntry(tn, { round: 2, pid: 'u_gan', viewer: GAN });
  assert.deepEqual([e.kind, e.round, e.gid, e.flight, e.follow, e.hole, e.at, e.prev, e.next, e.teeOff], ['card', 2, null, null, 13, 13, 13, 12, 14, null]);
  assert.equal(e.rows.length, 1);
  assert.deepEqual([e.rows[0].pid, e.rows[0].kind, e.rows[0].mine, e.rows[0].editable, e.rows[0].strokes, e.rows[0].total.holesIn, e.rows[0].place.label], ['u_gan', 'player', true, true, null, 12, '3']);
  assert.deepEqual(e.order, playOrder(1));
  assert.deepEqual(e.full, [...Array(12).fill(true), ...Array(6).fill(false)]);
  assert.deepEqual([e.pairs, e.match, e.complete, e.canEnter], [[], null, false, true]);
  assert.deepEqual(e.standings.boards.map(b => b.rows.filter(r => r.mine).map(r => r.pid)), [['u_gan']], 'the card’s own line is marked on the board');
  // It is finished with its eighteenth hole, and not with its seventeenth.
  const upto = (n) => tnScoreEntry(OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: card(1, n) } } }), { round: 2, pid: 'u_gan', viewer: GAN });
  assert.deepEqual([upto(17).complete, upto(17).follow, upto(17).full.filter(Boolean).length], [false, 18, 17]);
  assert.deepEqual([upto(18).complete, upto(18).follow, upto(18).full.filter(Boolean).length], [true, 18, 18]);
  // Asked for by a card whose round is drawn, it is the card's flight.
  const d = tnScoreEntry(DRAWN(), { round: 2, pid: 'u_gan', viewer: GAN });
  assert.deepEqual([d.kind, d.gid, d.rows.map(r => r.pid)], ['flight', 'g_2_b', ['u_gan', 'u_tem']]);
  // Another member's card on its own is theirs to mark, and an official's: not a flight-mate's, with no flight.
  assert.equal(tnScoreEntry(tn, { round: 2, pid: 'u_tem', viewer: GAN }).canEnter, false);
  assert.equal(tnScoreEntry(tn, { round: 2, pid: 'u_tem', viewer: ADMIN }).canEnter, true);
  // One who left has a card still, with what they left as.
  const wd = OPEN({ players: { u_tem: { ...tn.sp.players.u_tem, status: ' wd ' } } });
  assert.equal(tnScoreEntry(wd, { round: 2, pid: 'u_tem', viewer: TEM }).rows[0].left, 'WD');
  assert.equal(tnScoreEntry(wd, { round: 2, pid: 'u_tem', viewer: TEM }).rows[0].place, null);
  assert.equal(tnScoreEntry(tn, { round: 2, pid: 'u_tem', viewer: TEM }).rows[0].left, '');
});

// ---- Teams ----

test('a team that plays one ball: the row is the team’s, its members named, and any of the flight marks it', () => {
  const tn = drawn(SCRAMBLE(), TEAMS_TOGETHER());
  const e = tnScoreEntry(tn, { round: 1, gid: 'g1', viewer: GAN });
  assert.deepEqual(e.rows.map(r => [r.pid, r.kind, r.members.map(m => m.name), r.mine, r.editable]), [
    ['u_gan+u_tem', 'team', ['Ганболд Бат', 'Тэмүүлэн Дорж'], true, true],
    ['u_enkh+u_smith', 'team', ['Энхжин Сараа', 'John Smith'], false, true],
  ]);
  assert.deepEqual([e.pairs, e.match], [[], null]);
  // Asked for by the team's card, and — a member having none of their own — not by a member's.
  assert.equal(tnScoreEntry(tn, { round: 1, pid: 'u_gan+u_tem', viewer: GAN }).gid, 'g1');
  assert.equal(tnScoreEntry(tn, { round: 1, pid: 'u_gan', viewer: GAN }), null);
  // With nothing drawn the team's card stands on its own: an official's to mark, and not yet its members'.
  const bare = tnScoreEntry(SCRAMBLE(), { round: 1, pid: 'u_gan+u_tem', viewer: GAN });
  assert.deepEqual([bare.kind, bare.rows[0].kind, bare.rows[0].mine, bare.canEnter], ['card', 'team', true, false]);
  assert.equal(tnScoreEntry(SCRAMBLE(), { round: 1, pid: 'u_gan+u_tem', viewer: MARSHAL }).canEnter, true);
});

test('a Four-Ball: the rows are the members, pair by pair, and each pair’s better ball stands under them', () => {
  const tn = drawn(FOURBALL(), TEAMS_TOGETHER());
  const e = tnScoreEntry(tn, { round: 1, gid: 'g1', viewer: ENKH });
  assert.deepEqual(e.rows.map(r => [r.pid, r.kind, r.pair, r.mine, r.editable, r.place]), [
    ['u_gan', 'player', { pid: 'u_gan+u_tem', name: 'Ганболд / Тэмүүлэн' }, false, true, null],
    ['u_tem', 'player', { pid: 'u_gan+u_tem', name: 'Ганболд / Тэмүүлэн' }, false, true, null],
    ['u_enkh', 'player', { pid: 'u_enkh+u_smith', name: 'Энхжин / Smith' }, true, true, null],
    ['u_smith', 'player', { pid: 'u_enkh+u_smith', name: 'Энхжин / Smith' }, false, true, null],
  ]);
  // Ганболд −1 and Тэмүүлэн +2 over eighteen: the better ball is Ганболд's 71. Энхжин level and Smith +1 after nine.
  assert.deepEqual(e.pairs.map(p => [p.pid, p.name, p.holesIn, p.gross, p.place.label]), [
    ['u_gan+u_tem', 'Ганболд / Тэмүүлэн', 18, { gross: 71, toPar: -1 }, '1'],
    ['u_enkh+u_smith', 'Энхжин / Smith', 9, { gross: 36, toPar: 0 }, '2'],
  ]);
  assert.equal(e.match, null, 'ranked on the board, not played as a match');
  // Nothing is entered on a pair's card; a member's own leads to the flight.
  assert.equal(tnScoreEntry(tn, { round: 1, pid: 'u_gan+u_tem', viewer: ADMIN }), null);
  assert.equal(tapStroke(tn, ADMIN, { pid: 'u_gan+u_tem', round: 1, hole: 1, dir: 1 }), null);
  assert.equal(tnScoreEntry(tn, { round: 1, pid: 'u_smith', viewer: SMITH }).gid, 'g1');
  // With nothing drawn a member's card stands on its own, and says nothing of a pair.
  const lone = tnScoreEntry(FOURBALL(), { round: 1, pid: 'u_enkh', viewer: ENKH });
  assert.deepEqual([lone.kind, lone.rows[0].pair, lone.rows[0].place, lone.pairs, lone.canEnter], ['card', null, null, [], true]);
});

test('two teams in a flight read as a match, where the tournament’s teams play matches', () => {
  const tn = drawn({ ...SCRAMBLE(), id: 't_fs', format: 'foursome', spTeamRank: 'match' }, TEAMS_TOGETHER());
  const { match } = tnScoreEntry(tn, { round: 1, gid: 'g1', viewer: GAN });
  // The teams' handicaps are 9 and 5: the first plays off four strokes, on the holes of stroke index 1 to 4 — the
  // 9th, 12th, 2nd and 15th at Sky Resort.
  assert.deepEqual([match.a, match.b], [{ pid: 'u_gan+u_tem', name: 'Ганболд / Тэмүүлэн' }, { pid: 'u_enkh+u_smith', name: 'Энхжин / Smith' }]);
  assert.deepEqual([match.allowance.net, match.allowance.a, match.allowance.b], [true, 4, 0]);
  // The first team is one under par on the first six holes and the second on the first four, par after that. So the
  // first team wins the 2nd (its stroke), the 5th and 6th (its birdies), the 9th and the 12th (its strokes): five up
  // after the 14th with four to play, and the match is over there.
  assert.deepEqual([match.settled.thru, match.settled.wins, match.settled.halved], [14, { a: 5, b: 0 }, 9]);
  assert.deepEqual([match.settled.finished, match.settled.winner, match.status], [true, 'a', '5 & 4']);
  assert.equal(v1Flight(clone(tn), 1, 'g1', GAN).drawn.match.status, 'Ганболд / Тэмүүлэн 5 & 4', 'as V1’s line reads');
  // The sides are the flight's teams as its rows stand, by name — however the draw keeps them.
  const turned = drawn({ ...SCRAMBLE(), id: 't_fs', format: 'foursome', spTeamRank: 'match' },
    { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_enkh+u_smith': true, 'u_gan+u_tem': true } } } });
  const again = tnScoreEntry(turned, { round: 1, gid: 'g1', viewer: GAN });
  assert.deepEqual(again.rows.map(r => r.pid), ['u_gan+u_tem', 'u_enkh+u_smith']);
  assert.deepEqual([again.match.a.pid, again.match.b.pid, again.match.settled.winner, again.match.allowance.a], ['u_gan+u_tem', 'u_enkh+u_smith', 'a', 4]);
  // A key the roster has lost, left in the flight, is nobody: the two teams are still a match, as on V1's page.
  const ghost = drawn({ ...SCRAMBLE(), id: 't_fs', format: 'foursome', spTeamRank: 'match' },
    { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true, u_gone: true, 'u_enkh+u_smith': true } } } });
  assert.equal(v1Flight(clone(ghost), 1, 'g1', GAN).drawn.match.status, 'Ганболд / Тэмүүлэн 5 & 4');
  assert.equal(tnScoreEntry(ghost, { round: 1, gid: 'g1', viewer: GAN }).match.status, '5 & 4');
  // One team in the flight, or teams that are ranked on the board: no match.
  assert.equal(tnScoreEntry(drawn({ ...SCRAMBLE(), spTeamRank: 'match' }, TEAMS_APART()), { round: 1, gid: 'g1', viewer: GAN }).match, null);
  assert.equal(tnScoreEntry(drawn(SCRAMBLE(), TEAMS_TOGETHER()), { round: 1, gid: 'g1', viewer: GAN }).match, null);
});

// ---- Where an ask leads ----

test('where an ask leads is where score entry opens: for every flight, and every card in every round', () => {
  let asks = 0;
  let flights = 0;
  let cards = 0;
  const same = (tn, ask) => {
    const e = tnScoreEntry(tn, ask);
    const to = tnScoreTarget(tn, ask);
    assert.deepEqual(to, e && { round: ask.round, gid: e.gid, pid: e.kind === 'card' ? e.rows[0].pid : null }, JSON.stringify(ask));
    asks += 1;
    flights += to && to.gid !== null ? 1 : 0;
    cards += to && to.pid !== null ? 1 : 0;
  };
  for (const [, tn] of [...SCORE_ZOO, ...CARD_ZOO]) {
    for (const [round, gid] of flightsOf(tn)) same(tn, { round, gid, viewer: GAN });
    for (const pid of [...Object.keys(tn.sp.players), 'u_nobody']) for (const round of [1, 2, 3]) same(tn, { round, pid, viewer: GAN });
  }
  // Counted by hand. Asks: every flight a record's draw names and one it does not (104 and 13 in the two lists), and
  // every key of its roster and one more, in three rounds (465 and 165). To a flight: the 78 flights the «Флайтууд»
  // tab shows but for the two that hold no card, and each card that stands in one — 8 in each of the first thirteen
  // records, then 4, 4, 0, 5, 12, a team a time in the five tournaments of one ball (2 each: a member has no card), a
  // member a time in the fourballs (4 each: a pair has none), and the 4 of the list of cards whose second round is
  // drawn. To a card on its own: 4 + 8 + 5 where a round is not drawn, and 8 in each of ten records, 4 in the
  // eleventh.
  assert.deepEqual([asks, flights, cards], [117 + 630, 76 + 151 + 4, 17 + 84]);
});

test('where an ask leads, by hand: a flight, a card’s flight, a card on its own — and by both', () => {
  const tn = DRAWN();
  assert.deepEqual(tnScoreTarget(tn, { round: 2, gid: 'g_2_b' }), { round: 2, gid: 'g_2_b', pid: null });
  assert.deepEqual(tnScoreTarget(tn, { round: 2, pid: 'u_gan' }), { round: 2, gid: 'g_2_b', pid: null }, 'the flight his card stands in');
  assert.deepEqual(tnScoreTarget(OPEN(), { round: 2, pid: 'u_gan' }), { round: 2, gid: null, pid: 'u_gan' }, 'nothing drawn: the card on its own');
  assert.equal(tnScoreTarget(tn, { round: 2, gid: 'g_gone' }), null);
  assert.equal(tnScoreTarget(tn, { round: 3, gid: 'g_2_b', pid: 'u_gan' }), null);
  assert.equal(tnScoreTarget(tn, {}), null);
  assert.equal(tnScoreTarget(tn), null);
  // By both, the flight asked for comes first — whoever's card came with it.
  assert.deepEqual(tnScoreTarget(tn, { round: 2, gid: 'g_2_a', pid: 'u_gan' }), { round: 2, gid: 'g_2_a', pid: null });
  // A flight that is gone leads to what the card leads to: its own flight, or the card on its own.
  assert.deepEqual(tnScoreTarget(tn, { round: 2, gid: 'g_gone', pid: 'u_gan' }), { round: 2, gid: 'g_2_b', pid: null });
  assert.deepEqual(tnScoreTarget(OPEN(), { round: 2, gid: 'g_gone', pid: 'u_gan' }), { round: 2, gid: null, pid: 'u_gan' });
  assert.equal(tnScoreTarget(OPEN(), { round: 2, gid: 'g_gone', pid: 'u_nobody' }), null);
  // A member of a team that plays one ball has no card of his own: his flight is found by its key, and with nothing
  // drawn there is nowhere for him to enter.
  const scr = drawn(SCRAMBLE(), TEAMS_TOGETHER());
  assert.deepEqual(tnScoreTarget(scr, { round: 1, gid: 'g1', pid: 'u_gan' }), { round: 1, gid: 'g1', pid: null });
  assert.equal(tnScoreTarget(scr, { round: 1, pid: 'u_gan' }), null);
  assert.equal(tnScoreTarget(SCRAMBLE(), { round: 1, gid: null, pid: 'u_gan' }), null);
  assert.deepEqual(tnScoreTarget(SCRAMBLE(), { round: 1, gid: null, pid: 'u_gan+u_tem' }), { round: 1, gid: null, pid: 'u_gan+u_tem' });
  // The page asked for the same way is the same page.
  assert.deepEqual(tnScoreEntry(tn, { round: 2, gid: 'g_gone', pid: 'u_gan', viewer: GAN }), tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN }));
});

// ---- Where the shared rules part from V1's lines, on purpose ----

test('NOT V1’S: the holes are stepped through in the order the flight plays them', () => {
  assert.deepEqual(playOrder(1), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.deepEqual(playOrder(10), [10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(playOrder(18), [18, ...Array.from({ length: 17 }, (_, i) => i + 1)]);
  for (const none of [undefined, null, 0, 19, 20, 100, 2.5, 'x', '', -3]) assert.deepEqual(playOrder(none), playOrder(1), `no start hole: ${none}`);
  assert.deepEqual(playOrder('12').slice(0, 3), [12, 13, 14], 'a start hole kept as figures');

  // A flight off the tenth, nine holes in on one card and twelve on the other: it is on the first.
  const tn = SCORE_ZOO.find(([name]) => name === 'a flight off the tenth, round the turn')[1];
  const first = v1Flight(clone(tn), 2, 'g_2_a', ENKH);
  assert.equal(first.drawn.hole, 1, 'V1 follows the round the same way');
  const e = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH });
  assert.deepEqual([e.follow, e.at, e.prev, e.next], [1, 10, 18, 2], 'the tenth hole of the round: the 18th before it, the 2nd after');
  // V1 is at the first hole of the course there, and steps no further back.
  assert.equal(first.drawn.prevOff, true);
  const at18 = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: 18 });
  assert.deepEqual([at18.at, at18.prev, at18.next], [9, 17, 1], '18 leads on to 1');
  first.page.querySelectorAll('button[data-spgs-goto]');   // (V1's own way from 18 to 1 is a tap on the grid's head)
  const at9 = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: 9 });
  assert.deepEqual([at9.at, at9.prev, at9.next], [18, 8, null], 'the ninth is the last: nothing after it');
  const at10 = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: 10 });
  assert.deepEqual([at10.at, at10.prev, at10.next], [1, null, 11], 'and the tenth the first: nothing before it');
  const at11 = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: 11 });
  assert.deepEqual([at11.at, at11.prev, at11.next], [2, 10, 12], 'one in from the start');
  const at8 = tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: 8 });
  assert.deepEqual([at8.at, at8.prev, at8.next], [17, 7, 9], 'and one in from the end');
  // A hole asked for that is none is not asked for.
  for (const none of [0, 19, 2.5, '4', null, undefined]) assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ENKH, hole: none }).hole, 1);
  // Every hole in: the flight is on the last hole of its round, the ninth — as V1 says.
  const done = SCORE_ZOO.find(([name]) => name === 'a flight off the tenth, every hole in')[1];
  assert.equal(v1Flight(clone(done), 2, 'g_2_a', ENKH).drawn.hole, 9);
  assert.deepEqual([tnScoreEntry(done, { round: 2, gid: 'g_2_a', viewer: ENKH }).follow, tnScoreEntry(done, { round: 2, gid: 'g_2_a', viewer: ENKH }).complete], [9, true]);
});

test('NOT V1’S: a flight does not wait for a player who has left the tournament', () => {
  // Ганболд withdrew nine holes into the first round; Тэмүүлэн, in his flight, is in.
  const scores = { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } };
  const tn = DRAWN({ scores, players: { u_gan: WD } });
  const v1 = v1Flight(clone(tn), 1, 'g_1_a', TEM).drawn;
  assert.deepEqual([v1.hole, v1.complete, v1.finish], [10, false, false], 'V1 waits on the tenth for a card that will never come');
  const e = tnScoreEntry(tn, { round: 1, gid: 'g_1_a', viewer: TEM });
  assert.deepEqual([e.follow, e.complete], [18, true]);
  assert.deepEqual(e.full, Array(18).fill(true));
  assert.deepEqual(e.rows.map(r => [r.pid, r.left, r.total.holesIn, r.editable, r.place?.label ?? null]), [
    ['u_gan', 'WD', 9, true, null],       // his card can still be put right, and holds no place
    ['u_tem', '', 18, true, 'T1'],
  ]);
  // Everything else on the page is V1's still: the rows on V1's hole, with nobody taken for gone.
  const o = ours(tn, 1, 'g_1_a', TEM, { hole: v1.hole });
  assert.deepEqual(o.rows, v1.rows);
  // With his status taken off, the shared rules wait as V1 does.
  const waits = tnScoreEntry(asV1Reads(tn), { round: 1, gid: 'g_1_a', viewer: TEM });
  assert.deepEqual([waits.follow, waits.complete], [v1.hole, v1.complete]);
  // A flight everybody has left is finished, on the last hole of its order.
  const all = DRAWN({ scores, players: { u_gan: WD, u_tem: { ...tn.sp.players.u_tem, status: 'DQ' } } });
  assert.deepEqual([tnScoreEntry(all, { round: 1, gid: 'g_1_a', viewer: ADMIN }).complete, tnScoreEntry(all, { round: 1, gid: 'g_1_a', viewer: ADMIN }).follow], [true, 18]);
});

test('NOT V1’S: a card on its own is stepped too, and nothing past fifteen is entered', async () => {
  const tn = OPEN();
  const record = clone(tn);
  const { page } = v1Card(record, 'u_gan', 2, GAN);
  // V1's page of one card takes a typed figure, up to nineteen.
  const field = page.field(13);
  field.value = '25';
  await field.onchange();
  assert.equal(record.sp.scores.u_gan[2][13], 19);
  // Here the same hole is stepped: par first, then a stroke at a time, to fifteen and no further.
  let now = clone(tn);
  const taps = [];
  for (let i = 0; i < 14; i++) {
    const write = tapStroke(now, GAN, { pid: 'u_gan', round: 2, hole: 13, dir: 1 });
    if (!write) break;
    taps.push(write.strokes);
    now.sp.scores.u_gan[2][13] = write.strokes;
  }
  assert.deepEqual(taps, Array.from({ length: MAX_STROKES - PARS[13] + 1 }, (_, i) => PARS[13] + i));
  // What V1's field left there is read as it is, and only ever stepped down.
  const e = tnScoreEntry(record, { round: 2, pid: 'u_gan', viewer: GAN, hole: 13 });
  assert.deepEqual([e.rows[0].strokes, e.rows[0].canPlus, e.rows[0].canMinus], [19, false, true]);
  assert.deepEqual(tapStroke(record, GAN, { pid: 'u_gan', round: 2, hole: 13, dir: -1 }), { strokes: 18, prev: 19 });
});

test('NOT V1’S: strokes are entered on a card that is somebody’s', async () => {
  // A member of a team that plays one ball has no card: the ball, and the card, are the team's.
  const scr = SCRAMBLE();
  assert.equal(cardKind(scr, 'u_gan'), null);
  assert.equal(tnScoreEntry(scr, { round: 1, pid: 'u_gan', viewer: GAN }), null);
  assert.equal(tapStroke(scr, GAN, { pid: 'u_gan', round: 1, hole: 1, dir: 1 }), null);
  // V1 opens one for him, and keeps what is typed there — where no board reads it.
  const record = clone(scr);
  const { page, drawn: v1 } = v1Card(record, 'u_gan', 1, GAN);
  assert.equal(v1.editable, true);
  page.field(1).value = '4';
  await page.field(1).onchange();
  assert.equal(record.sp.scores.u_gan[1][1], 4);
  // The same for a player a hand put into a flight of teams: V1 gives the row a stepper, this file does not.
  const mixed = drawn(SCRAMBLE(), { 1: { g1: { number: 1, players: { 'u_gan+u_tem': true, u_enkh: true } } } });
  const v1Rows = v1Flight(clone(mixed), 1, 'g1', ADMIN).drawn.rows;
  assert.deepEqual(v1Rows.map(r => [r.pid, r.editable]), [['u_gan+u_tem', true], ['u_enkh', true]]);
  assert.deepEqual(tnScoreEntry(mixed, { round: 1, gid: 'g1', viewer: ADMIN }).rows.map(r => [r.pid, r.editable]), [['u_gan+u_tem', true], ['u_enkh', false]]);
  // Put beside his own team, he is no pair's member either: only a Four-Ball has pairs.
  const beside = drawn(SCRAMBLE(), { 1: { g1: { number: 1, players: { 'u_gan+u_tem': true, u_gan: true } } } });
  assert.deepEqual(tnScoreEntry(beside, { round: 1, gid: 'g1', viewer: ADMIN }).rows.map(r => [r.pid, r.kind, r.editable, r.pair]),
    [['u_gan+u_tem', 'team', true, null], ['u_gan', 'player', false, null]]);
  // A pair's card, a key the roster does not hold, a name every object answers to: nobody's.
  for (const pid of ['u_gan+u_tem']) assert.equal(tnScoreEntry(FOURBALL(), { round: 1, pid, viewer: ADMIN }), null);
  for (const pid of ['u_nobody', 'constructor', '__proto__', '', null, undefined, 7]) {
    assert.equal(tnScoreEntry(OPEN(), { round: 1, pid, viewer: ADMIN }), null, String(pid));
    assert.equal(tapStroke(OPEN(), ADMIN, { pid, round: 1, hole: 1, dir: 1 }), null, String(pid));
  }
});

test('NOT V1’S: a team’s members are the ones the roster holds', () => {
  const scr = drawn(SCRAMBLE(), TEAMS_TOGETHER());
  delete scr.sp.players.u_tem;
  const v1 = v1Flight(clone(scr), 1, 'g1', ADMIN).drawn;
  assert.equal(v1.rows[0].members, 'Ганболд Бат · u_tem', 'V1 names the one the roster has lost by their key');
  assert.deepEqual(tnScoreEntry(scr, { round: 1, gid: 'g1', viewer: ADMIN }).rows[0].members, [{ pid: 'u_gan', name: 'Ганболд Бат' }]);
});

test('NOT V1’S: a flight with no card left in it has nothing to enter', () => {
  // The roster has lost every player the draw put in the flight: V1's page draws its head over no rows.
  const tn = DRAWN();
  tn.sp.groups[2].g_2_a.players = { u_gone: true, u_lost: true };
  const v1 = v1Flight(clone(tn), 2, 'g_2_a', ADMIN).drawn;
  assert.deepEqual([v1.title, v1.rows], [`${t('spGroupCard')} 1`, []]);
  assert.notEqual(tnFlight(tn, 2, 'g_2_a', ADMIN), null, 'the «Флайтууд» tab still shows it');
  assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ADMIN }), null);
  assert.equal(tnScoreTarget(tn, { round: 2, gid: 'g_2_a', viewer: ADMIN }), null);
  // Asked for with a card as well, it is what the card leads to.
  assert.deepEqual(tnScoreTarget(tn, { round: 2, gid: 'g_2_a', pid: 'u_gan', viewer: ADMIN }), { round: 2, gid: 'g_2_b', pid: null });
  // One card left in it, and it is a flight to enter.
  tn.sp.groups[2].g_2_a.players = { u_gone: true, u_enkh: true };
  assert.deepEqual(tnScoreEntry(tn, { round: 2, gid: 'g_2_a', viewer: ADMIN }).rows.map(r => r.pid), ['u_enkh']);
  // A Four-Ball's flight whose pairs are there and whose members are not: the pairs have no strokes of their own.
  const pairs = drawn(FOURBALL(), TEAMS_TOGETHER());
  for (const pid of ['u_gan', 'u_tem', 'u_enkh', 'u_smith']) delete pairs.sp.players[pid];
  assert.equal(tnScoreTarget(pairs, { round: 1, gid: 'g1', viewer: ADMIN }), null);
});

test('NOT V1’S: only a flight the «Флайтууд» tab shows is entered, and only a round the tournament has', () => {
  // One round, and flights left under a second: V1's page draws them, by the address alone.
  const tn = DRAWN({ rounds: 1, endDate: '2026-08-21' });
  assert.notEqual(v1Flight(clone(tn), 2, 'g_2_b', GAN).drawn, null);
  assert.equal(tnScoreEntry(tn, { round: 2, gid: 'g_2_b', viewer: GAN }), null);
  assert.equal(tnScoreEntry(tn, { round: 2, pid: 'u_gan', viewer: GAN }), null);
  assert.equal(tapStroke(tn, GAN, { pid: 'u_gan', round: 2, hole: 1, dir: 1 }), null);
  assert.notEqual(tnScoreEntry(tn, { round: 1, gid: 'g_1_a', viewer: GAN }), null);
  for (const round of [0, 3, 1.5, '1', null, undefined]) {
    assert.equal(tnScoreEntry(DRAWN(), { round, gid: 'g_1_a', viewer: GAN }), null, `no round ${round}`);
    assert.equal(tnScoreEntry(OPEN(), { round, pid: 'u_gan', viewer: GAN }), null, `no round ${round}`);
  }
  // A tournament that is not stroke play has nothing to enter here, whatever was left on its record.
  const left = { ...CUP_LIVE(), sp: DRAWN().sp };
  assert.equal(tnScoreEntry(left, { round: 1, gid: 'g_1_a', viewer: ADMIN }), null);
  assert.equal(tnScoreEntry(left, { round: 1, pid: 'u_gan', viewer: ADMIN }), null);
  assert.equal(tapStroke(left, ADMIN, { pid: 'u_gan', round: 1, hole: 1, dir: 1 }), null);
  // A flight a hand took the card out of, though the card still points at it: the card is entered on its own.
  const out = DRAWN();
  delete out.sp.groups[2].g_2_b.players.u_gan;
  assert.deepEqual([tnScoreEntry(out, { round: 2, pid: 'u_gan', viewer: GAN }).kind, tnScoreEntry(out, { round: 2, pid: 'u_tem', viewer: TEM }).kind], ['card', 'flight']);
  // A pointer to a flight that is not there: on its own as well.
  const gone = DRAWN();
  delete gone.sp.groups[2].g_2_b;
  assert.equal(tnScoreEntry(gone, { round: 2, pid: 'u_gan', viewer: GAN }).kind, 'card');
});

test('a flight is entered from its own cards: nothing of the rest of the draw is read to find it, or to enter it', () => {
  // Every flight but the one asked for counts how often its players are read.
  const counted = (tn, but) => {
    let reads = 0;
    for (const [round, list] of Object.entries(tn.sp.groups)) {
      for (const [gid, g] of Object.entries(list)) {
        if (`${round}:${gid}` === but) continue;
        const players = g.players;
        Object.defineProperty(g, 'players', { get() { reads += 1; return players; }, enumerable: true, configurable: true });
      }
    }
    return { tn, reads: () => reads };
  };
  for (const [name, user] of USERS) {
    const where = counted(DRAWN(), '2:g_2_b');
    assert.deepEqual(tnScoreTarget(where.tn, { round: 2, gid: 'g_2_b', viewer: user }), { round: 2, gid: 'g_2_b', pid: null }, name);
    assert.deepEqual(tnScoreTarget(where.tn, { round: 2, pid: 'u_tem', viewer: user }), { round: 2, gid: 'g_2_b', pid: null }, name);
    assert.equal(where.reads(), 0, `found for ${name}`);
    const entry = counted(DRAWN(), '2:g_2_b');
    const read = tnScoreEntry(entry.tn, { round: 2, gid: 'g_2_b', viewer: user });
    assert.equal(entry.reads(), 0, `entered by ${name}`);
    assert.deepEqual(read, tnScoreEntry(DRAWN(), { round: 2, gid: 'g_2_b', viewer: user }), `the same reading for ${name}`);
  }
});
