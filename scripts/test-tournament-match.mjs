// packages/core/src/tournament-match.js — a match-play tournament's Match
// Center, apart from any screen: the two teams' score, the member's own
// record, the matches sorted by what they are doing and laid out session by
// session, one match hole by hole, each session's score, every player's
// record, the draw, the cups that are over. V1's page is
// src/matchplay-view.js, which draws straight into the page. This file runs
// that module as it is today, with a stand-in for the page it writes into,
// reads back what it drew, and holds the shared rules to it: the scoreboard
// and what stands under it, the member's line, which matches stand under
// which heading, in which order, under which session, which sessions are
// folded behind their score, what each card says, which carry the way to the
// scorer or the wait for a tee time, the session table, the players' and the
// pairs' records — for every record, every reader and several moments here.
// Then it says where the shared file parts from V1 on purpose. Nothing here
// reads a database.

// V1's module pulls in i18n.js, which reads localStorage when it is loaded: a
// stand-in, pinned to English so the words can be named.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
const { renderMatchCenter, historyHTML } = await import('../src/matchplay-view.js');
const v1Score = await import('../src/matchplay-score.js');
const { t } = await import('../src/i18n.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import * as mc from '../packages/core/src/tournament-match.js';
import {
  HALVED, mpSchedule, mpNextMatch, sessionDate, matchState, holeTimeline, tnKind, mpOutcome, matchLocked,
} from '../packages/core/src/matchplay.js';
import { formatPoints as pts } from '../packages/core/src/tournament-list.js';
import { MOST_LETTERS } from '../packages/core/src/match-record.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, day, HOUR, DAY, OPEN, SHEET, holes, wonBy, allHalved,
  SESSIONS, PLAYOFF_SESSION, PLAYOFF, CUP, CUP_LIVE, CUP_OVER, CUP_LEVEL, CUP_PLAYED_OFF, CUP_PLAYING_OFF, CUP_EMPTY,
  DRAW, ZOO,
} from './tournament-zoo.mjs';

// ---- V1's page, run as it is and read back ----

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const squash = (s) => s.replace(/\s+/g, ' ').trim();

/** V1 asks the clock itself for the wait before a tee time: the clock, held at a moment while it does. */
function at(now, fn) {
  const real = Date.now;
  Date.now = () => now;
  try { return fn(); } finally { Date.now = real; }
}

/**
 * V1's Match Center for a reader at a moment: what it writes into the page,
 * and the card it would open behind a match (`detail(id)`, which V1 keeps
 * for the repaint of a card left open).
 */
function v1Page(tn, user, now) {
  const host = { innerHTML: '', querySelectorAll: () => [] };
  let render = () => null;
  at(now, () => renderMatchCenter(host, tn, {
    user: user || null, userId: user?.id || null,
    refreshModal: (r) => { render = r; }
  }));
  return { html: host.innerHTML, detail: (id) => at(now, () => render(id)) };
}

// A team's mark wherever V1 draws one small: its picture, else a dot of its colour.
const MARK = /(?:<img src="([^"]*)" alt="" style="width:16px;[^"]*" \/>|<span style="width:8px;height:8px;border-radius:50%;background:([^;]*);flex:none;"><\/span>)/.source;

const BOARD_SIDE = /<div style="flex:1;text-align:center;min-width:120px;">\s*<div style="height:4px;border-radius:2px;background:([^;]*);margin-bottom:8px;"><\/div>\s*(?:<img src="([^"]*)" alt="" style="width:38px;[^"]*" \/>)?\s*<div style="font-size:0\.82rem;font-weight:700;line-height:1\.25;">([^<]*)<\/div>\s*<div style="font-size:2\.3rem;font-weight:800;line-height:1\.1;(opacity:0\.72;)?">([^<]*)<\/div>/g;

/** The scoreboard: each side's colour, mark, name, points and whether it is drawn as behind; the line under them. */
function readBoard(html) {
  const sides = [...html.matchAll(BOARD_SIDE)]
    .map(m => ({ color: m[1], logo: m[2] || null, name: unesc(m[3]), behind: !!m[4], points: m[5] }));
  if (!sides.length) return null;
  assert.equal(sides.length, 2, 'a scoreboard has two sides');
  const verdict = /font-weight:800;color:var\(--gold-dark,var\(--text-primary\)\);">\s*([^<]*?)\s*<\/div>/.exec(html);
  const session = /font-weight:700;color:var\(--text-secondary\);letter-spacing:0\.04em;">\s*([^<]*?)\s*<\/div>/.exec(html);
  return { a: sides[0], b: sides[1], foot: verdict ? unesc(verdict[1]) : session ? unesc(session[1]) : null };
}

const ME = /<div class="tn-me-banner mpv-me">\s*<span class="tn-me-av"(?: style="background:([^;]*);")?>[^<]*<\/span>\s*<span class="tn-me-body">\s*<span class="tn-me-cap">[^<]*<\/span>\s*<span class="tn-me-name">([^<]*)<\/span>\s*<\/span>\s*<span class="tn-me-score">\s*<span class="tn-sc">([^<]*)<\/span>\s*<span class="tn-me-thru">([^<]*)<\/span>\s*<\/span>\s*<button type="button" class="tn-me-share" data-mpv-share="([^"]*)"/;

/** The member's own line: their team's colour, the name line, their points, «played · W-L-H», whose card the share button opens. */
function readMe(html) {
  const m = ME.exec(html);
  return m ? { color: m[1] || null, name: unesc(m[2]), points: m[3], record: m[4], pid: unesc(m[5]) } : null;
}

function readCard(id, body) {
  const one = (re) => { const m = re.exec(body); return m ? unesc(m[1]) : null; };
  return {
    id: unesc(id),
    head: one(/<span style="font-size:0\.72rem;font-weight:800;color:[^"]*">\s*([^<]*?)\s*<\/span>/),
    sub: one(/<span style="font-size:0\.66rem;color:var\(--text-muted\);">([^<]*)<\/span>/),
    state: one(/<span class="pill-soft" style="margin-left:auto;font-size:0\.66rem;font-weight:800;">([^<]*)<\/span>/),
    // Each side's names, and how V1 sets them: the winner bold, the loser quiet.
    sides: [...body.matchAll(/<span style="font-size:0\.86rem;(font-weight:800;|font-weight:400;color:var\(--text-secondary\);)?">([^<]*)<\/span>/g)]
      .map(m => [unesc(m[2]), !m[1] ? '' : m[1] === 'font-weight:800;' ? 'won' : 'lost']),
    lead: one(/<b style="font-size:0\.95rem;">([^<]*)<\/b>/),
    sudden: body.includes(`color:var(--amber);">${t('mpSuddenDeath')}</span>`),
    progress: one(/<span style="font-size:0\.76rem;color:var\(--text-secondary\);margin-left:auto;">([^<]*)<\/span>/),
    enter: null
  };
}

// The way to the scorer under a card, or the wait for the tee time.
const GO = /<a href="#\/score\/([^"]*)" data-mpv-go="1"/.source;
const LOCK = /<div class="pill-soft" style="display:block;text-align:center;margin-top:4px;font-weight:700;">\s*🔒 ([^<]*?)\s*<\/div>/.source;

/** The headings with their counts, the sessions under each — a line, or a fold with its score — and the cards under each. */
function readShelves(html) {
  const shelves = [];
  let chunks = null;
  let cards = null;
  const PART = new RegExp([
    /<h2 style="font-size:0\.86rem;">([^<]*) <span[^>]*>\((\d+)\)<\/span><\/h2>/.source,                 // 1, 2: a heading and its count
    /<details class="mpv-fold" data-mpv-fold="([^"]*)">\s*<summary class="mpv-day mpv-fold-sum">\s*<span>([^<]*)<\/span>\s*<span class="mpv-fold-score">([^<]*)<\/span>/.source, // 3, 4, 5: a folded session
    /<div class="mpv-day" style="[^"]*">([^<]*)<\/div>/.source,                                          // 6: a session's line
    /<button data-mpv="open" data-match="([^"]*)"[^>]*>([\s\S]*?)<\/button>/.source,                     // 7, 8: a card
    GO,                                                                                                  // 9
    LOCK                                                                                                 // 10
  ].join('|'), 'g');
  for (const m of html.matchAll(PART)) {
    if (m[1] !== undefined) { chunks = []; cards = null; shelves.push({ label: unesc(m[1]), count: Number(m[2]), chunks }); }
    else if (m[3] !== undefined) { cards = []; chunks.push({ line: unesc(m[4]), fold: [unesc(m[3]), unesc(m[5])], cards }); }
    else if (m[6] !== undefined) { cards = []; chunks.push({ line: unesc(m[6]), fold: null, cards }); }
    else if (m[7] !== undefined) {
      // With no sessions to lay the shelf out by, the cards stand straight under the heading.
      if (!cards) { cards = []; chunks.push({ line: null, fold: null, cards }); }
      cards.push(readCard(m[7], m[8]));
    } else if (m[9] !== undefined) cards[cards.length - 1].enter = `go ${unesc(m[9])}`;
    else cards[cards.length - 1].enter = `wait ${unesc(m[10])}`;
  }
  // Nothing that looks like a card, a way in or a wait was passed over.
  const all = shelves.flatMap(s => s.chunks).flatMap(c => c.cards);
  assert.equal(all.length, (html.match(/data-mpv="open"/g) || []).length, 'every card V1 drew was read');
  assert.equal(all.filter(c => c.enter?.startsWith('go ')).length, (html.match(/#\/score\//g) || []).length);
  assert.equal(all.filter(c => c.enter?.startsWith('wait ')).length, (html.match(/🔒/g) || []).length);
  return shelves;
}

const RECORD = /<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">([^<]*)<\/span>\s*<span style="text-align:center;color:var\(--text-secondary\);">(\d+)<\/span>\s*<span style="text-align:center;color:var\(--text-secondary\);">([^<]*)<\/span>/.source;
const SHARE = /<button type="button" class="tn-me-share sm" data-mpv-share="([^"]*)"[\s\S]*?<\/button>/.source;
const POINTS = /<span style="text-align:right;font-weight:700;">([^<]*)<\/span>/.source;

/** A draw of singles' standings: name, played, W-L-H, points, whose card the share button opens. */
function readStandings(html) {
  const from = html.indexOf(`>${t('mpStandings')}</div>`);
  if (from < 0) return null;
  const ends = [html.indexOf('<div class="section-head"', from), html.indexOf('<div class="empty-state"', from)].filter(i => i >= 0);
  const part = html.slice(from, ends.length ? Math.min(...ends) : undefined);
  return [...part.matchAll(new RegExp(`${RECORD}\\s*${POINTS}\\s*${SHARE}`, 'g'))]
    .map(m => [unesc(m[1]), Number(m[2]), m[3], m[4], unesc(m[5])]);
}

/** The score session by session: the overall line, the playoff's, a row for each session. */
function readSummary(html) {
  const from = html.indexOf(`>${t('mpOverall')}</div>`);
  if (from < 0) return null;
  const to = html.indexOf('<details data-mpv-stats');
  const part = html.slice(from, to < 0 ? undefined : to);
  const overall = /<span>([^<]*) <b>([^<]*)<\/b><\/span>\s*<span style="color:var\(--text-secondary\);">—<\/span>\s*<span><b>([^<]*)<\/b> ([^<]*)<\/span>/.exec(part);
  const playoff = /<span style="margin-left:auto;font-weight:800;">([^<]*)<\/span>/.exec(part);
  const rows = part.slice(part.indexOf(`>${t('mpSessionResults')}</div>`));
  return {
    overall: [unesc(overall[1]), overall[2], overall[3], unesc(overall[4])],
    playoff: playoff ? unesc(playoff[1]) : null,
    rows: [...rows.matchAll(/<span style="color:var\(--text-secondary\);">([^<]*)<\/span>\s*<span style="margin-left:auto;font-weight:700;">([^<]*)<\/span>/g)]
      .map(m => [unesc(m[1]), m[2]])
  };
}

/** Every player's record team by team, and the pairs': each table under its team's mark and short name. */
function readStats(html) {
  const from = html.indexOf('<details data-mpv-stats');
  if (from < 0) return null;
  const part = html.slice(from);
  const teams = [];
  const pairs = [];
  const PART = new RegExp([
    `${MARK}\\s*<b style="font-size:0\\.78rem;">([^<]*)<\\/b>`,                               // 1, 2: a team's mark; 3: its short name
    `${RECORD}\\s*${SHARE}\\s*${POINTS}`,                                                    // 4, 5, 6: name, played, W-L-H; 7: whose card; 8: points
    `${MARK}\\s*<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\\s*([^<]*?)\\s*<\\/span>\\s*<span style="margin-left:auto;color:var\\(--text-secondary\\);white-space:nowrap;">([^<]*)<\\/span>` // 9, 10: a pair's team; 11: the two; 12: «played · W-L-H»
  ].join('|'), 'g');
  for (const m of part.matchAll(PART)) {
    if (m[3] !== undefined) teams.push({ mark: m[1] || m[2], short: unesc(m[3]), rows: [] });
    else if (m[4] !== undefined) teams[teams.length - 1].rows.push([unesc(m[4]), Number(m[5]), m[6], unesc(m[7]), m[8]]);
    else pairs.push([m[9] || m[10], unesc(m[11]), m[12]]);
  }
  assert.equal(teams.flatMap(x => x.rows).length + pairs.length, (part.match(/text-overflow:ellipsis/g) || []).length, 'every row of the statistics was read');
  return { teams, pairs };
}

/** What V1 drew, as plain facts. */
function readPage(html) {
  const cut = [html.indexOf(`>${t('mpOverall')}</div>`), html.indexOf('<details data-mpv-stats')].filter(i => i >= 0);
  return {
    board: readBoard(html),
    me: readMe(html),
    standings: readStandings(html),
    shelves: readShelves(html.slice(0, cut.length ? Math.min(...cut) : undefined)),
    empty: html.includes(`<p>${t('mpNoMatches')}</p>`),
    summary: readSummary(html),
    stats: readStats(html)
  };
}

/** V1's open card behind a match: its line, the two sides, who leads, how far, a cell for each hole, the legend, the way to the scorer. */
function readDetail(html) {
  if (html === null || html === undefined) return null;
  const go = new RegExp(GO).exec(html);
  const wait = new RegExp(LOCK).exec(html);
  return {
    head: squash(unesc(/<div style="font-size:0\.74rem;color:var\(--text-secondary\);font-weight:700;">([\s\S]*?)<\/div>/.exec(html)[1])),
    sides: [...html.matchAll(/<span style="font-size:0\.9rem;font-weight:600;">([^<]*)<\/span>/g)].map(m => unesc(m[1])),
    lead: unesc(/<div style="font-size:1\.25rem;font-weight:800;">([^<]*)<\/div>/.exec(html)[1]),
    state: squash(/<div style="font-size:0\.78rem;color:var\(--text-secondary\);margin-top:2px;">([^<]*)<\/div>/.exec(html)[1]),
    columns: Number(/grid-template-columns:repeat\((\d+),1fr\)/.exec(html)[1]),
    cells: [...html.matchAll(/<div style="font-size:0\.56rem;opacity:0\.75;">([^<]*)<\/div>([^<]*)<\/div>/g)].map(m => [m[1], m[2].trim()]),
    legend: squash(unesc(/<div style="font-size:0\.7rem;color:var\(--text-muted\);margin-top:8px;text-align:center;">([\s\S]*?)<\/div>/.exec(html)[1])),
    enter: go ? `go ${unesc(go[1])}` : wait ? `wait ${unesc(wait[1])}` : null
  };
}

// ---- The shared rules, worded V1's way ----

const stateWord = (state) => ({ LIVE: t('mpLive'), COMPLETED: t('mpFinal'), SUSPENDED: t('mpSuspended') }[state] || t('mpUpcoming'));
const names = (side) => side.map(p => p.name).join(' / ');
const wlh = (r) => `${r.w}-${r.l}-${r.h}`;

/** A session as V1 names it (sessionLabel): «Day 1 — FOURSOMES», and the playoff by its own name. */
const labelOf = (session) => {
  if (!session) return '';
  if (session.playoff) return [t('mpPlayoff'), session.format].filter(Boolean).join(' — ');
  return [session.day ? `${t('mpDay')} ${session.day}` : '', session.format].filter(Boolean).join(' — ');
};

/** How V1 calls a side on a status line: the team's short name in a cup, the players themselves in a draw of singles. */
const sideNamer = (tn, board) => (card, k) => (mc.mcKind(tn) === 'singles'
  ? names(card.sides[k]) || (k === 'a' ? 'A' : 'B')
  : board[k].short);

const enterOf = (tn, c) => (!c.canScore ? null
  : c.opens ? `wait ${t('mpScoreOpens').replace('{time}', c.opens)}`
    : `go ${tn.id}/${c.id}`);

/** The shared rules' answer, in the words V1's page uses. */
function ours(tn, user, now) {
  const board = mc.mcScoreboard(tn);
  const sideName = sideNamer(tn, board);
  const mark = (k) => board[k].logo || board[k].color;
  const card = (c) => {
    const give = c.strokes ? t('mpStrokes').replace('{name}', names(c.sides[c.strokes.side])).replace('{n}', c.strokes.n) : '';
    const progress = [
      c.state === 'UPCOMING' ? (c.teeTime ? `${t('mpTee')} ${c.teeTime}` : '') : (c.finished ? '' : `${t('mpThru')} ${c.thru}`),
      give
    ].filter(Boolean).join(' · ');
    return {
      id: c.id,
      head: c.playoff ? t('mpPlayoff') : `${t('mpMatchNo')}${c.number ?? ''}`,
      sub: c.playoff ? c.format : (labelOf(c.session) || c.format),
      state: stateWord(c.state),
      sides: ['a', 'b'].map(k => [names(c.sides[k]) || '—', !c.finished || !c.winner ? '' : c.winner === k ? 'won' : 'lost']),
      lead: c.state === 'UPCOMING' ? t('mpUpcoming')
        : c.leader ? `${sideName(c, c.leader)} ${c.status}`
          : c.finished ? t('mpTied') : 'AS',
      sudden: c.playoff && c.extraHoles > 0,
      progress: progress || null,
      enter: enterOf(tn, c)
    };
  };
  const record = mc.mcRecord(tn, user);
  const shelves = mc.mcShelves(tn, user, now);
  const standings = mc.mcStandings(tn);
  const summary = mc.mcSummary(tn);
  const stats = mc.mcStats(tn);
  return {
    board: board && {
      ...Object.fromEntries(['a', 'b'].map(k => [k, {
        color: board[k].color, logo: board[k].logo, name: board[k].name, behind: !board[k].ahead, points: pts(board[k].points)
      }])),
      foot: board.verdict?.kind === 'playoff' ? `🏆 ${board[board.verdict.team].short} — ${t('mpPlayoffWon')}`
        : board.verdict?.kind === 'level' ? t('mpPlayoffTied')
          : board.session ? labelOf(board.session).toUpperCase() : null
    },
    me: record && {
      color: record.team ? board[record.team].color : null,
      name: `${record.team ? `${board[record.team].short} · ` : ''}${record.name}`,
      points: pts(record.points), record: `${record.played} · ${wlh(record)}`, pid: record.pid
    },
    standings: standings.length ? standings.map(r => [r.name, r.played, wlh(r), pts(r.points), r.pid]) : null,
    shelves: shelves.map(s => ({
      label: stateWord(s.state),
      count: s.count,
      chunks: s.chunks.map(c => ({
        line: !c.split ? null : c.session ? [labelOf(c.session), c.session.startTime].filter(Boolean).join(' · ') : t('mpUngrouped'),
        fold: c.folded ? [c.sid, `${board.a.short} ${pts(c.totals.a)} – ${pts(c.totals.b)} ${board.b.short}`] : null,
        cards: c.matches.map(card)
      }))
    })),
    empty: shelves.length === 0,
    summary: summary && {
      overall: [board.a.short, pts(summary.overall.a), pts(summary.overall.b), board.b.short],
      playoff: !summary.playoff ? null
        : summary.playoff.winner ? `${board[summary.playoff.winner].short} ${t('mpPlayoffWon')}` : summary.playoff.status,
      rows: summary.rows.map(r => [r.session ? labelOf(r.session) : t('mpUngrouped'), `${pts(r.a)} — ${pts(r.b)}`])
    },
    stats: stats && {
      // V1 leaves a team's table out while nobody of that team has a finished match.
      teams: stats.teams.filter(x => x.rows.length).map(x => ({
        mark: mark(x.team), short: board[x.team].short,
        rows: x.rows.map(r => [r.name, r.played, wlh(r), r.pid, pts(r.points)])
      })),
      pairs: stats.pairs.map(p => [mark(p.team), p.names.join(' / '), `${p.played} · ${wlh(p)}`])
    }
  };
}

/** One match read hole by hole, in the words of V1's open card (detailHTML). */
function oursDetail(tn, id, user, now) {
  const m = mc.mcMatch(tn, id, user, now);
  if (!m) return null;
  const sideName = sideNamer(tn, mc.mcScoreboard(tn));
  return {
    head: squash(`${t('mpMatchNo')}${m.number ?? ''} — ${labelOf(m.session) || m.format}${m.teeTime ? ` · ${m.teeTime}` : ''}`),
    sides: ['a', 'b'].map(k => names(m.sides[k]) || '—'),
    lead: m.leader ? `${sideName(m, m.leader)} ${m.status}` : m.finished ? t('mpTied') : 'AS',
    state: m.state === 'COMPLETED' ? t('mpFinal') : `${t('mpThru')} ${m.thru}`,
    columns: Math.min(9, Math.max(1, m.timeline.length)),
    // V1 marks a hole with the two letters of the club's own cup, whatever the teams are called.
    cells: m.timeline.map(r => [`${r.extra ? '+' : ''}${r.no}`, r.result === 'a' ? 'A' : r.result === 'b' ? 'W' : r.result === HALVED ? '–' : '·']),
    legend: `A = ${sideName(m, 'a')} · W = ${sideName(m, 'b')} · – = ${t('mpHalved')}`,
    enter: enterOf(tn, m)
  };
}

// ---- The tournaments: cups and draws, in every state ----

// A picture kept in the record, and things an admin could have left where one belongs.
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const SVG = 'data:image/svg+xml;base64,PHN2Zy8+';

const TEAMS = () => ({
  a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233', logo: PNG },
  b: { name: 'Wellcom', color: 'red', logo: 'https://example.com/w.png' }   // no short name; a colour and a mark that are neither
});

// Four a side. One is on the roster the old way — an entry of its own that
// carries the member's id — and one has no name.
const ROSTER = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a', hcp: 8 },
  p_a2: { name: 'A Two', teamId: 'a', hcp: 12 },
  p_a3: { name: 'A Three', teamId: 'a', userId: 'u_enkh' },
  p_a4: { name: 'A Four', teamId: 'a' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b', hcp: 15 },
  p_b2: { name: 'B Two', teamId: 'b', hcp: 3 },
  p_b3: { name: 'B Three', teamId: 'b' },
  p_b4: { name: '', teamId: 'b' }
});
const A1 = ['u_gan', 'p_a2'];
const A2 = ['p_a3', 'p_a4'];
const B1 = ['u_tem', 'p_b2'];
const B2 = ['p_b3', 'p_b4'];

// A cup shaped like the club's own, 5 and 6 September 2026. `rows` is one
// [session, side a, side b, holes, more] for each match, numbered as they come.
function BIG(rows, mp = {}, extra = {}) {
  return {
    id: 't_big', name: 'M Cup 2026', format: 'ryder', venue: 'Chinggis Khaan Golf Course',
    startDate: '2026-09-05', endDate: '2026-09-06',
    ...extra,
    mp: {
      teams: TEAMS(), roster: ROSTER(), sessions: SESSIONS(),
      matches: Object.fromEntries(rows.map(([sessionId, a, b, hs, more], i) => [`m${i + 1}`, {
        id: `m${i + 1}`, ...(sessionId ? { sessionId } : {}), number: i + 1, players: { a, b }, holes: hs, ...more
      }])),
      ...mp
    }
  };
}
const lastGreen = (k) => holes(...Array(17).fill(HALVED), k);   // level to the last green: 1 UP
const run = (word) => holes(...word.split(''));                // run('aah') → a, a, halved

// The first afternoon: the morning's foursomes are in — one won, one halved —
// the four-balls are out, stopped, waiting; the singles are tomorrow's. One
// finished match lost its session, one was never given any.
const AFTERNOON = () => [
  ['s1', A1, B1, wonBy('a'), { teeTime: '08:00' }],
  ['s1', A2, B2, allHalved(), { teeTime: '08:10' }],
  ['s2', ['u_gan', 'p_a3'], ['u_tem', 'p_b3'], run('ahh'), { teeTime: '13:00' }],
  ['s2', ['p_a2', 'p_a4'], ['p_b2', 'p_b4'], run('bb'), { teeTime: '13:10', stateOverride: 'SUSPENDED' }],
  ['s2', A1, B1, {}, { teeTime: '13:20', scorerIds: { u_smith: true } }],
  ['s2', A2, B2, {}],
  ['s3', ['u_gan'], ['u_tem'], {}, { teeTime: '08:00' }],
  ['s3', ['p_a2'], ['p_b2'], {}, { teeTime: '08:10' }],
  ['s3', ['p_a3'], ['p_b3'], {}],
  ['s3', ['p_a4'], ['p_b4'], {}, { teeTime: '08:30' }],
  ['gone', A2, B1, wonBy('b')],
  [null, ['p_a4'], ['p_b3'], {}]
];
// The second morning: both of the first day's sessions are in, the singles are out.
const SUNDAY = () => [
  ['s1', A1, B1, wonBy('a'), { teeTime: '08:00' }],
  ['s1', A2, B2, allHalved(), { teeTime: '08:10' }],
  ['s2', ['u_gan', 'p_a3'], ['u_tem', 'p_b3'], wonBy('b'), { teeTime: '13:00' }],
  ['s2', ['p_a2', 'p_a4'], ['p_b2', 'p_b4'], lastGreen('a'), { teeTime: '13:10' }],
  ['s3', ['u_gan'], ['u_tem'], run('aabhhbbbhh'), { teeTime: '08:00' }],
  ['s3', ['p_a2'], ['p_b2'], run('hhhhhhhhhhhhhhha'), { teeTime: '08:10' }],
  ['s3', ['p_a3'], ['p_b3'], wonBy('a'), { teeTime: '08:20' }],
  ['s3', ['p_a4'], ['p_b4'], {}, { teeTime: '08:30' }]
];
// Everything played, level at a point and a half each; then the playoff, as far as it has got.
const LEVEL = () => [
  ['s1', A1, B1, wonBy('a'), { teeTime: '08:00' }],
  ['s2', A2, B2, wonBy('b'), { teeTime: '13:00' }],
  ['s3', ['u_gan'], ['u_tem'], allHalved(), { teeTime: '08:00' }]
];
const PLAYING_OFF = (hs, more = {}, session = {}) => BIG(
  [...LEVEL(), ['sPo', A1, B1, hs, { ...PLAYOFF, ...more }]],
  { sessions: { ...SESSIONS(), sPo: { ...PLAYOFF_SESSION(), ...session } } },
);

// A plain draw of singles, 6 and 7 June 2026: no teams, no sessions; some
// play off handicap, one has no name.
function SINGLES(matches, roster = {}, extra = {}) {
  return {
    id: 't_singles', name: 'Club Match Play', format: 'match', venue: 'Sky Resort Golf Club',
    startDate: '2026-06-06', endDate: '2026-06-07',
    ...extra,
    mp: {
      roster: {
        u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 },
        u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 15 },
        p_e: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20.4 },
        p_guest: { name: 'John Smith' },
        p_x: { name: '' },
        p_y: { name: 'Y Player', hcp: 20.4 },
        ...roster
      },
      matches
    }
  };
}
const single = (id, number, a, b, hs, more = {}) => [id, { id, number, format: 'SINGLES', players: { a: [a], b: [b] }, holes: hs, ...more }];
const ROUND_ONE = () => Object.fromEntries([
  single('m1', 1, 'u_gan', 'u_tem', run('aa'), { teeTime: '08:00' }),            // out, Тэмүүлэн receives 7
  single('m2', 2, 'p_e', 'p_guest', wonBy('b'), { teeTime: '08:10' }),           // in; the guest has no handicap: played level
  single('m3', 3, 'u_gan', 'p_e', {}, { teeTime: '09:00' }),                     // to come, Энхжин receives 12
  single('m4', 4, 'u_tem', 'p_y', allHalved(), { teeTime: '08:20' }),            // halved, Y received 5
  single('m5', 5, 'p_x', 'p_guest', run('a')),                                   // the side that leads has no name
  single('m6', 6, 'p_e', 'p_y', run('hb'), { stateOverride: 'SUSPENDED' }),      // stopped; the same handicap: nobody receives
  single('m7', 7, 'p_x', 'u_tem', {}, { scorerIds: { u_smith: true } })          // to come, no tee time; a scorer who does not play
]);

// A cup somebody mended by hand: numbers that are nought, a word, missing; a
// match of nine holes; one with nobody on a side; holes that are no result;
// sessions with half their facts; names with signs a page must not read as
// its own.
function ODD() {
  return BIG([
    ['s1', A1, B1, run('aaaaa'), { number: 0, totalHoles: 9, format: 'SINGLES' }],   // 5 & 4 over nine; a format of its own that is not its session's
    ['s1', ['p_odd'], [], run('ab'), { number: 'A', teeTime: '8:05' }],
    ['sBare', A2, B2, { 1: 'a', 2: 'x', 3: 'b' }, { number: undefined, format: 'FOURBALL' }],
    ['sDay', A1, B2, {}, { format: 'SINGLES' }],
    ['sFmt', ['p_gone'], ['u_tem'], lastGreen('b')],
    ['s2', A2, B1, undefined],
    ['s3', undefined, undefined, {}, { players: undefined }]
  ], {
    roster: { ...ROSTER(), p_odd: { name: 'O’Neil <b>&</b> "Sons"', teamId: 'a' } },
    teams: { a: { name: 'A & <i>Co</i>', short: 'A&C' }, b: { name: '"B"' } },
    sessions: {
      ...SESSIONS(),
      sBare: { id: 'sBare' },                      // neither a day nor a format
      sDay: { id: 'sDay', day: 3 },                // a day and no format
      sFmt: { id: 'sFmt', format: 'SINGLES' }      // a format and no day
    }
  });
}

const MATCH_ZOO = [
  ['a cup, the first afternoon', BIG(AFTERNOON())],
  ['a cup, the second morning', BIG(SUNDAY())],
  ['a cup, the second morning, every single in', BIG([...SUNDAY().slice(0, 4), ...SUNDAY().slice(4).map(([s, a, b, , more]) => [s, a, b, wonBy('b'), more])])],
  ['a cup level with everything played', BIG(LEVEL())],
  ['a cup with its playoff drawn', PLAYING_OFF({})],
  ['a cup in its playoff', PLAYING_OFF(run('ah'), { teeTime: '15:00' })],
  ['a cup whose playoff has gone to extra holes', PLAYING_OFF(run('hhhh'))],
  ['a cup settled on the second extra hole', PLAYING_OFF(run('abhha'))],
  ['a cup settled by its playoff inside its own holes', PLAYING_OFF(run('aa'))],
  ['a cup whose playoff session was given another format than its match', PLAYING_OFF(run('ah'), {}, { format: 'FOURBALL' })],
  ['a cup with no sessions', BIG(AFTERNOON().map(([, ...rest]) => [null, ...rest]), { sessions: undefined })],
  ['a cup with an empty list of sessions', BIG(AFTERNOON(), { sessions: {} })],
  ['a cup with teams that have no names', BIG(AFTERNOON(), { teams: undefined })],
  ['a cup whose marks are both pictures', BIG(AFTERNOON(), { teams: { a: { ...TEAMS().a, logo: SVG }, b: { ...TEAMS().b, short: 'WELLCOM', color: '#B3382C', logo: PNG } } })],
  ['a cup with a roster that names no teams', BIG(SUNDAY(), { roster: Object.fromEntries(Object.entries(ROSTER()).map(([pid, { teamId: _, ...p }]) => [pid, p])) })],
  ['a cup with nobody on its roster', BIG(SUNDAY(), { roster: undefined })],
  ['a cup before the first tee time', BIG(AFTERNOON().map(([s, a, b, , more]) => [s, a, b, {}, more]))],
  ['a cup with no start date', BIG(AFTERNOON(), {}, { startDate: undefined, endDate: undefined })],
  ['a cup mended by hand', ODD()],
  ['a draw of singles, the first round', SINGLES(ROUND_ONE())],
  ['a draw of singles, nothing played', SINGLES(Object.fromEntries(Object.entries(ROUND_ONE()).map(([id, m]) => [id, { ...m, holes: {}, stateOverride: undefined }])))],
  ['a draw of singles, all in', SINGLES(Object.fromEntries(Object.entries(ROUND_ONE()).map(([id, m], i) => [id, { ...m, holes: i % 3 ? wonBy(i % 2 ? 'a' : 'b') : allHalved() }])))],
  ['a draw of singles with nothing drawn', SINGLES({})],
  ['a draw of singles with no list of matches', SINGLES(undefined)],
  ['a draw of singles with no start date', SINGLES(ROUND_ONE(), {}, { startDate: '' })],
  ['a draw of singles whose roster still names teams', SINGLES(ROUND_ONE(), {
    u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, teamId: 'a' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 15, teamId: 'b' }
  })]
];
// Every record a list or a page can be handed, and the ones above.
const EVERY = [...ZOO, ...MATCH_ZOO];
const PLAYED = EVERY.filter(([, tn]) => mc.mcKind(tn));

const USERS = [
  null, GAN, TEM, ENKH, SMITH, NOBODY,
  { ...NOBODY, role: 'admin' }, { ...NOBODY, role: 'marshal' }, { ...GAN, role: 'admin' }, { ...TEM, role: 'member' }
];
const who = (u) => (u ? `${u.id}${u.role ? `/${u.role}` : ''}` : 'nobody');

// The moments a wait for a tee time turns on: before the first day, just
// after each session's start, long after.
const momentsOf = (tn) => {
  const first = day(tn.startDate || '2026-09-05');
  return [first - 1, first + 8 * HOUR + 5 * 60000, first + 13 * HOUR + 15 * 60000, first + DAY + 8 * HOUR + 5 * 60000, first + 5 * DAY];
};
const clock = (ms) => new Date(ms).toISOString();

const keysAreIds = (tn) => Object.entries(tn.mp?.matches || {}).every(([key, m]) => m && m.id === key);
const allCards = (shelves) => shelves.flatMap(s => s.chunks).flatMap(c => c.matches);
const cup = (name) => MATCH_ZOO.find(([n]) => n === name)[1];

// ---- The page ----

test('the page is V1’s: the scoreboard, the member’s line, the headings, the sessions, the order, the folds, every card, the session table, the records — for every record, reader and moment', () => {
  let cards = 0;
  let waits = 0;
  for (const [name, tn] of PLAYED) {
    assert.ok(keysAreIds(tn), `${name}: every match is kept under its own id`);
    const drawn = Object.keys(tn.mp?.matches || {}).length > 0;
    for (const user of USERS) {
      for (const now of momentsOf(tn)) {
        const label = `${name}, read by ${who(user)} at ${clock(now)}`;
        const theirs = readPage(v1Page(tn, user, now).html);
        // Over a draw of singles with nothing drawn V1 puts a scoreboard of two teams there are none of (below).
        if (mc.mcKind(tn) === 'singles' && !drawn) {
          assert.ok(theirs.board, label);
          theirs.board = null;
        }
        assert.deepEqual(ours(tn, user, now), theirs, label);
        const read = theirs.shelves.flatMap(s => s.chunks).flatMap(c => c.cards);
        cards += read.length;
        waits += read.filter(c => c.enter?.startsWith('wait ')).length;
      }
    }
  }
  assert.ok(cards > 5000, `the check read ${cards} cards`);
  assert.ok(waits > 100, `and ${waits} waits for a tee time`);
});

test('a match read hole by hole is V1’s open card: its line, its sides, who leads, a cell for each hole, the way to the scorer — for every match, reader and moment', () => {
  let read = 0;
  for (const [name, tn] of PLAYED) {
    for (const user of USERS) {
      for (const now of momentsOf(tn)) {
        const v1 = v1Page(tn, user, now);
        for (const id of Object.keys(tn.mp?.matches || {})) {
          const label = `${name}, match ${id}, read by ${who(user)} at ${clock(now)}`;
          assert.deepEqual(oursDetail(tn, id, user, now), readDetail(v1.detail(id)), label);
          // What the page said of the match, its own card says too.
          const onPage = allCards(mc.mcShelves(tn, user, now)).find(c => c.id === id);
          const { timeline, ...card } = mc.mcMatch(tn, id, user, now);
          assert.deepEqual(card, onPage, label);
          assert.deepEqual(timeline, holeTimeline(tn.mp.matches[id]), label);
          read += 1;
        }
      }
    }
  }
  assert.ok(read > 5000, `the check read ${read} cards`);
});

test('who may enter a match’s holes is the scorer’s own rule, for every match and reader', () => {
  const users = [...USERS, undefined, {}, { id: '' }, { id: 'u_smith', role: 'scorer' }];
  let asked = 0;
  for (const [name, tn] of PLAYED) {
    const roster = tn.mp?.roster;
    for (const match of [...Object.values(tn.mp?.matches || {}), null, undefined, {}]) {
      for (const user of users) {
        const label = `${name}, match ${match?.id}, ${who(user)}`;
        assert.equal(mc.canScoreMatch(user, match, roster), v1Score.canScore(user, match, roster), label);
        assert.equal(mc.isFielded(user?.id, match, roster), v1Score.isFielded(user?.id, match, roster), label);
        asked += 1;
      }
    }
  }
  assert.ok(asked > 3000, `${asked} asked`);
});

test('a tournament that is not match play has no Match Center, whatever was left on its record — V1’s lines would draw it, its page never asks', () => {
  const left = { ...OPEN(), mp: CUP_LIVE().mp };
  assert.equal(mc.mcKind(left), null);
  assert.ok(readPage(v1Page(left, GAN, 0).html).shelves.length > 0, 'V1’s own lines draw what is there');
  for (const tn of [left, OPEN(), SHEET(), null, undefined, {}, { mp: {} }]) {
    assert.equal(mc.mcScoreboard(tn), null);
    assert.equal(mc.mcRecord(tn, GAN), null);
    assert.deepEqual(mc.mcShelves(tn, GAN), []);
    assert.equal(mc.mcMatch(tn, 'm1', GAN), null);
    assert.equal(mc.mcDoor(tn, GAN), null);
    assert.deepEqual(mc.mcStandings(tn), []);
    assert.equal(mc.mcSummary(tn), null);
    assert.equal(mc.mcStats(tn), null);
    assert.deepEqual(mc.mcSchedule(tn, GAN), []);
  }
  for (const [name, tn] of EVERY) {
    assert.equal(mc.mcKind(tn), { ryder: 'cup', match: 'singles', stroke: null }[tnKind(tn)], name);
  }
});

// ---- The scoreboard and the member's line ----

test('the scoreboard: each team’s name, short name, colour, mark and points, who is ahead, what a level cup waits for', () => {
  const board = mc.mcScoreboard(BIG(AFTERNOON()));
  assert.deepEqual(board.a, { name: 'Altai Holding', short: 'ALTAI', color: '#112233', logo: PNG, points: 1.5, ahead: false });
  assert.deepEqual(board.b, { name: 'Wellcom', short: 'Wellcom', color: '#B45A1B', logo: null, points: 1.5, ahead: false },
    'no short name: the name; a colour that is no colour: the side’s own; an address is no picture');
  assert.equal(board.verdict, null);
  assert.equal(board.session.id, 's2', 'the session with matches out');
  const sunday = mc.mcScoreboard(BIG(SUNDAY()));
  assert.deepEqual([sunday.a.points, sunday.a.ahead, sunday.b.points, sunday.b.ahead], [3.5, true, 1.5, false]);
  assert.equal(sunday.session.id, 's3');
  assert.deepEqual(mc.mcScoreboard(BIG(LEVEL())).verdict, { kind: 'level' }, 'everything played, level, no playoff drawn');
  assert.deepEqual(mc.mcScoreboard(PLAYING_OFF(run('ah'))).verdict, { kind: 'level' }, 'still level while the playoff is out');
  assert.deepEqual(mc.mcScoreboard(PLAYING_OFF(run('abhha'))).verdict, { kind: 'playoff', team: 'a' });
  assert.deepEqual(mc.mcScoreboard(PLAYING_OFF(run('abhha'))).a.points, 1.5, 'the playoff pays no point');
  assert.equal(mc.mcScoreboard(CUP_OVER()).verdict, null, 'a cup won on points needs no verdict');
  const bare = mc.mcScoreboard(BIG(AFTERNOON(), { teams: undefined, sessions: undefined }));
  assert.deepEqual([bare.a.name, bare.a.short, bare.a.color, bare.b.name, bare.b.color, bare.session], ['Team A', 'Team A', '#3D5A99', 'Team B', '#B45A1B', null]);
  assert.ok(mc.mcScoreboard(CUP_EMPTY()), 'a cup with nothing drawn still has its two teams');
  assert.deepEqual([board.drawn, mc.mcScoreboard(CUP_EMPTY()).drawn], [true, false], 'whether a match is drawn yet');
});

test('the member’s own line: who they are on the roster, their team, their record over the finished matches', () => {
  const tn = BIG(SUNDAY());
  assert.deepEqual(mc.mcRecord(tn, GAN), { pid: 'u_gan', name: 'Ганболд Бат', team: 'a', played: 2, w: 1, l: 1, h: 0, points: 1 });
  assert.deepEqual(mc.mcRecord(tn, ENKH), { pid: 'p_a3', name: 'A Three', team: 'a', played: 3, w: 1, l: 1, h: 1, points: 1.5 },
    'a member on the roster the old way: the entry that carries their id');
  assert.deepEqual(mc.mcRecord(BIG(AFTERNOON().map(([s, a, b, , more]) => [s, a, b, {}, more])), TEM),
    { pid: 'u_tem', name: 'Тэмүүлэн Дорж', team: 'b', played: 0, w: 0, l: 0, h: 0, points: 0 }, 'nothing finished yet');
  assert.equal(mc.mcRecord(tn, NOBODY), null, 'a member who is not playing');
  assert.equal(mc.mcRecord(tn, null), null);
  assert.equal(mc.mcRecord(tn, { ...NOBODY, role: 'admin' }), null, 'an official has no record');
  assert.equal(mc.mcRecord(CUP_EMPTY(), GAN), null, 'on the roster, and nothing drawn yet');
  assert.equal(mc.mcRecord(SINGLES(ROUND_ONE()), GAN).team, null, 'a draw of singles has no teams');
  assert.deepEqual(mc.mcRecord(SINGLES(ROUND_ONE()), ENKH), { pid: 'p_e', name: 'Энхжин Сараа', team: null, played: 1, w: 0, l: 1, h: 0, points: 0 });
});

// ---- The shelves ----

const shape = (tn, user = null, now = 0) => mc.mcShelves(tn, user, now)
  .map(s => [s.state, s.count, s.chunks.map(c => [c.sid, c.folded, c.matches.map(m => m.id)])]);

test('the shelves: on the course, stopped, to come, finished — each only when it has a match — and within each the sessions in the draw’s order', () => {
  assert.deepEqual(mc.MATCH_STATES, ['LIVE', 'SUSPENDED', 'UPCOMING', 'COMPLETED']);
  assert.deepEqual(shape(BIG(AFTERNOON())), [
    ['LIVE', 1, [['s2', false, ['m3']]]],
    ['SUSPENDED', 1, [['s2', false, ['m4']]]],
    // The match that was never given a session stands first: it has no day.
    ['UPCOMING', 7, [['', false, ['m12']], ['s2', false, ['m5', 'm6']], ['s3', false, ['m7', 'm8', 'm10', 'm9']]]],
    ['COMPLETED', 3, [['gone', false, ['m11']], ['s1', true, ['m1', 'm2']]]]
  ]);
  assert.deepEqual(shape(BIG(LEVEL())).map(([state]) => state), ['COMPLETED']);
  assert.deepEqual(shape(CUP_EMPTY()), []);
  // A chunk says whether the shelf is laid out by session, and which session it is.
  const [live, , soon, done] = mc.mcShelves(BIG(AFTERNOON()), null, 0);
  assert.deepEqual(live.chunks.map(c => [c.split, c.session?.format, c.totals]), [[true, 'FOURBALL', null]]);
  assert.deepEqual(soon.chunks.map(c => [c.split, c.session?.id ?? null]), [[true, null], [true, 's2'], [true, 's3']]);
  assert.deepEqual(done.chunks.map(c => [c.session?.id ?? null, c.folded, c.totals]), [[null, false, null], ['s1', true, { a: 1.5, b: 0.5 }]],
    'a match whose session was taken away stands open under no session; the morning stands behind its score');
});

test('a session is folded only once every match of it is decided, only on the finished shelf, and never the playoff', () => {
  const folds = (tn) => mc.mcShelves(tn, null, 0).filter(s => s.state === 'COMPLETED').flatMap(s => s.chunks.map(c => [c.sid, c.folded, c.totals]));
  assert.deepEqual(folds(BIG(SUNDAY())), [
    ['s1', true, { a: 1.5, b: 0.5 }], ['s2', true, { a: 1, b: 1 }], ['s3', false, null]
  ], 'the singles still have matches out: their finished one stands open');
  assert.deepEqual(folds(PLAYING_OFF(run('abhha'))), [
    ['s1', true, { a: 1, b: 0 }], ['s2', true, { a: 0, b: 1 }], ['s3', true, { a: 0.5, b: 0.5 }], ['sPo', false, null]
  ]);
  for (const [, tn] of PLAYED) {
    for (const shelf of mc.mcShelves(tn, null, 0)) {
      if (shelf.state !== 'COMPLETED') assert.ok(shelf.chunks.every(c => !c.folded && c.totals === null));
      assert.equal(shelf.count, shelf.chunks.reduce((n, c) => n + c.matches.length, 0));
    }
  }
});

test('with no sessions to lay it out by — a draw of singles, a cup without any — a shelf is one run of matches', () => {
  assert.deepEqual(shape(SINGLES(ROUND_ONE())), [
    ['LIVE', 2, [['', false, ['m1', 'm5']]]],
    ['SUSPENDED', 1, [['', false, ['m6']]]],
    ['UPCOMING', 2, [['', false, ['m3', 'm7']]]],
    ['COMPLETED', 2, [['', false, ['m2', 'm4']]]]
  ]);
  const noSessions = cup('a cup with no sessions');
  assert.ok(mc.mcShelves(noSessions, null, 0).every(s => s.chunks.length === 1 && !s.chunks[0].split && s.chunks[0].session === null));
  assert.equal(mc.mcSummary(noSessions), null, 'and there is no score session by session');
  // Sessions somebody left on a draw of singles would make it a cup: a draw of singles never has any.
  assert.equal(mc.mcKind({ ...SINGLES(ROUND_ONE()), mp: { ...SINGLES(ROUND_ONE()).mp, sessions: SESSIONS() } }), 'cup');
});

test('every match as a card, for a reader that lays them out its own way: each once, in the order the record keeps them, the card a shelf holds of it', () => {
  let asked = 0;
  for (const [name, tn] of EVERY) {
    for (const user of USERS) {
      for (const now of momentsOf(tn)) {
        const cards = mc.mcCards(tn, user, now);
        const said = `${name}, read by ${who(user)} at ${clock(now)}`;
        if (!mc.mcKind(tn)) { assert.deepEqual(cards, [], said); continue; }
        const onShelves = new Map(allCards(mc.mcShelves(tn, user, now)).map(c => [c.id, c]));
        // What is no match is no card, and a match stands under one key: the keys are the cards.
        assert.deepEqual(cards.map(c => c.id), Object.keys(tn.mp.matches || {}).filter(key => onShelves.has(key)), said);
        assert.equal(cards.length, onShelves.size, said);
        for (const c of cards) assert.deepEqual(c, onShelves.get(c.id), `${said}: ${c.id}`);
        asked += cards.length;
      }
    }
  }
  assert.ok(asked > 3000, `${asked} asked`);
  // Whatever each is doing: the afternoon's twelve stand in the order they were drawn.
  assert.deepEqual(mc.mcCards(BIG(AFTERNOON()), null, 0).map(c => [c.id, c.state]).slice(0, 5),
    [['m1', 'COMPLETED'], ['m2', 'COMPLETED'], ['m3', 'LIVE'], ['m4', 'SUSPENDED'], ['m5', 'UPCOMING']]);
  for (const tn of [null, undefined, {}, { mp: {} }, OPEN(), SHEET(), { ...OPEN(), mp: CUP_LIVE().mp }]) assert.deepEqual(mc.mcCards(tn, GAN), []);
  assert.deepEqual(mc.mcCards(CUP_EMPTY(), GAN, 0), []);
});

// ---- A card ----

test('a card: its number, session and format, its state, who plays, who leads and how, how far, its tee time', () => {
  const tn = BIG(AFTERNOON());
  const card = (id, user = null, now = 0) => allCards(mc.mcShelves(tn, user, now)).find(c => c.id === id);
  const live = card('m3');
  assert.deepEqual(
    [live.number, live.playoff, live.session.id, live.format, live.state, live.leader, live.finished, live.winner, live.status, live.thru, live.teeTime],
    [3, false, 's2', 'FOURBALL', 'LIVE', 'a', false, null, '1 UP', 3, '13:00'],
  );
  assert.deepEqual(live.sides, {
    a: [{ pid: 'u_gan', name: 'Ганболд Бат' }, { pid: 'p_a3', name: 'A Three' }],
    b: [{ pid: 'u_tem', name: 'Тэмүүлэн Дорж' }, { pid: 'p_b3', name: 'B Three' }]
  });
  assert.equal(live.strokes, null, 'a pair’s match is played level');
  const won = card('m1');
  assert.deepEqual([won.state, won.leader, won.finished, won.winner, won.status, won.thru], ['COMPLETED', 'a', true, 'a', '10 & 8', 10]);
  const halved = card('m2');
  assert.deepEqual([halved.state, halved.leader, halved.finished, halved.winner, halved.status], ['COMPLETED', null, true, null, 'HALVED']);
  assert.deepEqual(halved.sides.b, [{ pid: 'p_b3', name: 'B Three' }], 'a player with no name is left out');
  const stopped = card('m4');
  assert.deepEqual([stopped.state, stopped.leader, stopped.status, stopped.thru], ['SUSPENDED', 'b', '2 UP', 2]);
  const soon = card('m6');
  assert.deepEqual([soon.state, soon.leader, soon.status, soon.thru, soon.teeTime], ['UPCOMING', null, 'AS', 0, '']);
  const lost = card('m11');
  assert.deepEqual([lost.session, lost.format, lost.winner], [null, '', 'b'], 'its session is gone: it has none');
  const sunday = allCards(mc.mcShelves(BIG(SUNDAY()), null, 0));
  assert.deepEqual(sunday.find(c => c.id === 'm4').status, '1 UP', 'won on the last green');
  assert.deepEqual([sunday.find(c => c.id === 'm6').status, sunday.find(c => c.id === 'm6').thru], ['1 UP', 16]);
});

test('singles played off handicap: who receives how many strokes — nobody in a pair’s match, nobody where a handicap is missing or the same', () => {
  const strokes = (tn) => Object.fromEntries(allCards(mc.mcShelves(tn, null, 0)).map(c => [c.id, c.strokes]));
  assert.deepEqual(strokes(SINGLES(ROUND_ONE())), {
    m1: { side: 'b', n: 7 }, m2: null, m3: { side: 'b', n: 12 }, m4: { side: 'b', n: 5 }, m5: null, m6: null, m7: null
  });
  const cupStrokes = strokes(BIG(AFTERNOON()));
  assert.deepEqual([cupStrokes.m7, cupStrokes.m8, cupStrokes.m9, cupStrokes.m1], [{ side: 'b', n: 7 }, { side: 'a', n: 9 }, null, null],
    'a cup’s singles too, where both have a handicap');
});

test('the playoff: it is the playoff and not a numbered match, it goes round its own holes, and past them it is sudden death', () => {
  const card = (tn) => allCards(mc.mcShelves(tn, null, 0)).find(c => c.playoff);
  const drawn = card(PLAYING_OFF({}));
  assert.deepEqual([drawn.state, drawn.session.id, drawn.format, drawn.extraHoles], ['UPCOMING', 'sPo', 'FOURSOMES', 0]);
  const extra = card(PLAYING_OFF(run('hhhh')));
  assert.deepEqual([extra.state, extra.status, extra.thru, extra.extraHoles, extra.finished], ['LIVE', 'AS', 4, 1, false]);
  const settled = card(PLAYING_OFF(run('abhha')));
  assert.deepEqual([settled.state, settled.winner, settled.status, settled.thru, settled.extraHoles], ['COMPLETED', 'a', '1 UP', 5, 2]);
  const read = mc.mcMatch(PLAYING_OFF(run('abhha')), 'm4', null, 0);
  assert.deepEqual(read.timeline.map(r => [r.hole, r.no, r.extra, r.result, r.status]), [
    [1, 1, false, 'a', '1 UP'], [2, 8, false, 'b', 'AS'], [3, 9, false, 'h', 'AS'], [4, 1, true, 'h', 'AS'], [5, 8, true, 'a', '1 UP']
  ], 'the holes it is played on, and which of them are past its own three');
  assert.equal(mc.mcMatch(PLAYING_OFF(run('hhhh')), 'm4', null, 0).timeline.length, 5, 'a playoff still level shows the next hole to play');
});

// ---- Whose match, and who may enter it ----

test('the reader’s own matches are marked, whichever way they are on the roster', () => {
  const mine = (tn, user) => allCards(mc.mcShelves(tn, user, 0)).filter(c => c.mine).map(c => c.id).sort();
  assert.deepEqual(mine(BIG(AFTERNOON()), GAN), ['m1', 'm3', 'm5', 'm7']);
  assert.deepEqual(mine(BIG(AFTERNOON()), ENKH), ['m11', 'm2', 'm3', 'm6', 'm9'], 'the entry that carries their id');
  assert.deepEqual(mine(BIG(AFTERNOON()), SMITH), [], 'a scorer plays in none');
  assert.deepEqual(mine(BIG(AFTERNOON()), { ...NOBODY, role: 'admin' }), []);
  assert.deepEqual(mine(BIG(AFTERNOON()), null), []);
  assert.deepEqual(mine(SINGLES(ROUND_ONE()), ENKH), ['m2', 'm3', 'm6']);
});

test('who may go on to enter a match’s holes: an official any match’s, a scorer the ones they were given, a player their own, nobody a finished match’s', () => {
  const tn = BIG(AFTERNOON());
  const late = day('2026-09-10');
  const may = (user, now = late) => allCards(mc.mcShelves(tn, user, now)).filter(c => c.canScore).map(c => c.id).sort();
  const open = ['m10', 'm12', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'];
  assert.deepEqual(may(null), [], 'nobody signed in');
  assert.deepEqual(may(NOBODY), [], 'a member who is not playing');
  assert.deepEqual(may(GAN), ['m3', 'm5', 'm7'], 'their morning match is finished');
  assert.deepEqual(may(SMITH), ['m5'], 'the match they were given');
  assert.deepEqual(may({ ...NOBODY, role: 'admin' }), open);
  assert.deepEqual(may({ ...NOBODY, role: 'marshal' }), open);
  assert.deepEqual(may({ ...TEM, role: 'member' }), ['m3', 'm5', 'm7'], 'a role that is no official’s');
  // A finished match is nobody's, though V1's scorer page would let an official in.
  assert.ok(allCards(mc.mcShelves(tn, { ...NOBODY, role: 'admin' }, late)).filter(c => c.state === 'COMPLETED').every(c => !c.canScore && c.opens === null));
});

test('before a match’s tee time a player and a scorer wait, told when it opens; an official never waits', () => {
  const tn = BIG(AFTERNOON());
  const waits = (user, now) => Object.fromEntries(allCards(mc.mcShelves(tn, user, now)).filter(c => c.canScore).map(c => [c.id, c.opens]));
  const first = day('2026-09-05');
  assert.deepEqual(waits(GAN, first), { m3: '13:00', m5: '13:20', m7: '08:00' }, 'the day’s first morning');
  assert.deepEqual(waits(GAN, first + 13 * HOUR), { m3: null, m5: '13:20', m7: '08:00' }, 'on the tee time itself it is open');
  assert.deepEqual(waits(GAN, first + DAY + 8 * HOUR), { m3: null, m5: null, m7: null }, 'the second day’s singles open on their own day');
  assert.deepEqual(waits(ENKH, first + 14 * HOUR), { m3: null, m6: null, m9: '08:00' }, 'with no tee time of its own, the session’s start');
  assert.deepEqual(waits(SMITH, first), { m5: '13:20' });
  assert.ok(Object.values(waits({ ...NOBODY, role: 'admin' }, first)).every(v => v === null));
  assert.ok(Object.values(waits({ ...GAN, role: 'marshal' }, first)).every(v => v === null));
  // Nothing honest to wait for: no start date, or a match with no time and no session.
  assert.ok(Object.values(waits(GAN, first - 30 * DAY)).every(v => v !== null));
  const undated = cup('a cup with no start date');
  assert.ok(allCards(mc.mcShelves(undated, GAN, 0)).every(c => c.opens === null));
  assert.equal(allCards(mc.mcShelves(tn, { ...NOBODY, role: 'admin' }, first)).find(c => c.id === 'm12').opens, null);
});

test('the member’s way to their own match: the earliest they play in that is not finished, and the wait for it', () => {
  const tn = BIG(AFTERNOON());
  const first = day('2026-09-05');
  assert.deepEqual(mc.mcDoor(tn, GAN, first), { matchId: 'm3', opens: '13:00' });
  assert.deepEqual(mc.mcDoor(tn, GAN, first + 13 * HOUR), { matchId: 'm3', opens: null });
  assert.deepEqual(mc.mcDoor(tn, ENKH, first + 13 * HOUR), { matchId: 'm3', opens: null }, 'on the roster the old way');
  assert.deepEqual(mc.mcDoor(tn, { ...GAN, role: 'admin' }, first), { matchId: 'm3', opens: null }, 'an official who plays never waits');
  assert.equal(mc.mcDoor(tn, SMITH, first), null, 'a scorer who does not play has no match of their own');
  assert.equal(mc.mcDoor(tn, NOBODY, first), null);
  assert.equal(mc.mcDoor(tn, null, first), null);
  assert.equal(mc.mcDoor(BIG(LEVEL()), GAN, first), null, 'every match they play in is finished');
  assert.deepEqual(mc.mcDoor(BIG(SUNDAY()), GAN, first + DAY + 9 * HOUR), { matchId: 'm5', opens: null });
  assert.deepEqual(mc.mcDoor(SINGLES(ROUND_ONE()), GAN, day('2026-06-06')), { matchId: 'm1', opens: '08:00' });
  // It is the match V1's home page leads the member to, for every record and reader.
  for (const [name, record] of PLAYED) {
    for (const user of USERS) {
      const next = user ? mpNextMatch(record.mp, user.id, { startDate: record.startDate }) : null;
      const door = mc.mcDoor(record, user, first);
      assert.equal(door?.matchId ?? null, next ? next.match.id : null, `${name}, ${who(user)}`);
      if (door) assert.equal(door.opens, matchLocked(record, next.match, user, first)?.time ?? null, `${name}, ${who(user)}`);
    }
  }
});

// ---- One match ----

test('a match hole by hole: who took each hole and how the match stood after it; the holes not played yet wait empty', () => {
  const m = mc.mcMatch(BIG(SUNDAY()), 'm5', GAN, day('2026-09-06') + 9 * HOUR);
  assert.deepEqual([m.id, m.number, m.state, m.status, m.leader, m.thru, m.mine, m.canScore, m.opens], ['m5', 5, 'LIVE', '2 UP', 'b', 10, true, true, null]);
  assert.deepEqual(m.strokes, { side: 'b', n: 7 });
  assert.equal(m.timeline.length, 18);
  assert.deepEqual(m.timeline.slice(0, 11).map(r => [r.no, r.result, r.status]), [
    [1, 'a', '1 UP'], [2, 'a', '2 UP'], [3, 'b', '1 UP'], [4, 'h', '1 UP'], [5, 'h', '1 UP'],
    [6, 'b', 'AS'], [7, 'b', '1 UP'], [8, 'b', '2 UP'], [9, 'h', '2 UP'], [10, 'h', '2 UP'], [11, null, '']
  ]);
  assert.ok(m.timeline.every(r => r.extra === false));
  const nine = mc.mcMatch(ODD(), 'm1', null, 0);
  assert.deepEqual([nine.status, nine.thru, nine.timeline.length], ['5 & 4', 5, 9], 'a match of nine holes');
  assert.deepEqual(nine.timeline.map(r => r.result), ['a', 'a', 'a', 'a', 'a', null, null, null, null], 'the holes after it was decided stay empty');
  const stray = mc.mcMatch(ODD(), 'm3', null, 0);
  assert.deepEqual([stray.thru, stray.status, stray.timeline.slice(0, 3).map(r => r.result)], [1, '1 UP', ['a', null, null]],
    'what is no result ends the count: the hole after it is a stray');
});

test('no card for a match the tournament does not have', () => {
  const tn = BIG(AFTERNOON());
  assert.ok(mc.mcMatch(tn, 'm1', GAN, 0));
  assert.equal(mc.mcMatch(tn, 'm99', GAN, 0), null);
  assert.equal(mc.mcMatch(tn, '', GAN, 0), null);
  assert.equal(mc.mcMatch(tn, null, GAN, 0), null);
  assert.equal(mc.mcMatch(tn, 1, GAN, 0), null, 'a key is a word');
  assert.equal(mc.mcMatch(tn, 'constructor', GAN, 0), null, 'a word every object answers to is no match');
  assert.equal(mc.mcMatch(tn, '__proto__', GAN, 0), null);
  assert.equal(mc.mcMatch(tn, 'toString', GAN, 0), null);
  assert.equal(mc.mcMatch(CUP_EMPTY(), 'm1', GAN, 0), null);
  assert.equal(mc.mcMatch({ ...tn, mp: { ...tn.mp, matches: { m1: null, m2: 'x' } } }, 'm1', GAN, 0), null);
  assert.equal(mc.mcMatch({ ...tn, mp: { ...tn.mp, matches: { m1: null, m2: 'x' } } }, 'm2', GAN, 0), null, 'what is kept there is no match');
});

// ---- The scores under the matches ----

test('a cup’s score session by session: a line for each in the draw’s order, one for the matches of no session, the playoff apart', () => {
  const summary = mc.mcSummary(BIG(AFTERNOON()));
  assert.deepEqual(summary.overall, { a: 1.5, b: 1.5 });
  assert.deepEqual(summary.rows.map(r => [r.session?.id ?? null, r.a, r.b]), [['s1', 1.5, 0.5], ['s2', 0, 0], ['s3', 0, 0], [null, 0, 0]],
    'the match that names no session has a line; the point of the one whose session was taken away is in the score and in no line, as on V1’s page');
  assert.equal(summary.playoff, null);
  assert.deepEqual(mc.mcSummary(BIG(SUNDAY())).rows.map(r => [r.session.id, r.a, r.b]), [['s1', 1.5, 0.5], ['s2', 1, 1], ['s3', 1, 0]]);
  const out = mc.mcSummary(PLAYING_OFF(run('ah')));
  assert.deepEqual(out.rows.map(r => r.session.id), ['s1', 's2', 's3'], 'the playoff has no line: it pays no point');
  assert.deepEqual(out.playoff, { winner: null, leader: 'a', status: '1 UP' });
  assert.deepEqual(mc.mcSummary(PLAYING_OFF({})).playoff, { winner: null, leader: null, status: 'AS' });
  assert.deepEqual(mc.mcSummary(PLAYING_OFF(run('abhha'))).playoff, { winner: 'a', leader: 'a', status: '1 UP' });
  assert.equal(mc.mcSummary(CUP_EMPTY()), null, 'nothing drawn: nothing to add up');
  assert.equal(mc.mcSummary(SINGLES(ROUND_ONE())), null, 'a draw of singles has no sessions');
});

test('every player’s record in a cup, team by team, and the pairs’: only finished matches count', () => {
  const stats = mc.mcStats(BIG(SUNDAY()));
  assert.deepEqual(stats.teams.map(x => [x.team, x.rows.map(r => [r.pid, r.name, r.played, r.w, r.l, r.h, r.points])]), [
    ['a', [['p_a2', 'A Two', 2, 2, 0, 0, 2], ['p_a4', 'A Four', 2, 1, 0, 1, 1.5], ['p_a3', 'A Three', 3, 1, 1, 1, 1.5], ['u_gan', 'Ганболд Бат', 2, 1, 1, 0, 1]]],
    ['b', [['p_b3', 'B Three', 3, 1, 1, 1, 1.5], ['u_tem', 'Тэмүүлэн Дорж', 2, 1, 1, 0, 1], ['p_b4', 'p_b4', 2, 0, 1, 1, 0.5], ['p_b2', 'B Two', 2, 0, 2, 0, 0]]]
  ], 'the most points first, then the most wins, then by name; a player with no name by their key');
  assert.deepEqual(stats.pairs.map(p => [p.team, p.names, p.played, p.w, p.l, p.h]), [
    ['a', ['A Two', 'Ганболд Бат'], 1, 1, 0, 0],
    ['b', ['B Three', 'Тэмүүлэн Дорж'], 1, 1, 0, 0],
    ['a', ['A Two', 'A Four'], 1, 1, 0, 0],
    ['a', ['A Three', 'A Four'], 1, 0, 0, 1],
    ['b', ['B Three', 'p_b4'], 1, 0, 0, 1],
    ['b', ['B Two', 'Тэмүүлэн Дорж'], 1, 0, 1, 0],
    ['a', ['A Three', 'Ганболд Бат'], 1, 0, 1, 0],
    ['b', ['B Two', 'p_b4'], 1, 0, 1, 0]
  ], 'the pairs with the best balance of wins first; among equals, as the draw comes');
  assert.equal(mc.mcStats(BIG(AFTERNOON().map(([s, a, b, , more]) => [s, a, b, {}, more]))), null, 'until a match is finished there is nothing');
  assert.equal(mc.mcStats(SINGLES(ROUND_ONE())), null, 'a draw of singles has its standings instead');
  // A roster that gives nobody a team: nobody stands in either table.
  assert.deepEqual(mc.mcStats(cup('a cup with a roster that names no teams')).teams.map(x => x.rows.length), [0, 0]);
});

test('a draw of singles’ standings: everybody with a finished match, the most points first', () => {
  assert.deepEqual(mc.mcStandings(SINGLES(ROUND_ONE())).map(r => [r.pid, r.name, r.played, r.w, r.l, r.h, r.points]), [
    ['p_guest', 'John Smith', 1, 1, 0, 0, 1],
    ['p_y', 'Y Player', 1, 0, 0, 1, 0.5],
    ['u_tem', 'Тэмүүлэн Дорж', 1, 0, 0, 1, 0.5],
    ['p_e', 'Энхжин Сараа', 1, 0, 1, 0, 0]
  ]);
  assert.deepEqual(mc.mcStandings(cup('a draw of singles, nothing played')), []);
  assert.deepEqual(mc.mcStandings(BIG(SUNDAY())), [], 'a cup’s headline is the two teams’ score');
});

// ---- The draw ----

test('the draw is the scoring engine’s own, session by session, a finished session moved to the end — and every match on it reads as its card does', () => {
  let read = 0;
  for (const [name, tn] of PLAYED) {
    const keys = new Map(Object.entries(tn.mp?.matches || {}).map(([key, m]) => [m, key]));
    const blocks = mpSchedule(tn.mp, { doneLast: true }).filter(b => b.matches.length);
    for (const user of [null, GAN, SMITH, { ...NOBODY, role: 'admin' }]) {
      for (const now of momentsOf(tn).slice(0, 3)) {
        const label = `${name}, read by ${who(user)} at ${clock(now)}`;
        const draw = mc.mcSchedule(tn, user, now);
        assert.deepEqual(draw.map(b => [b.session, b.finished, b.matches.map(c => c.id)]),
          blocks.map(b => [b.session, b.finished, b.matches.map(m => keys.get(m))]), label);
        for (const block of draw) {
          assert.equal(block.folded, block.finished && !!block.session && !block.session.playoff, label);
          assert.equal(block.date, block.session ? sessionDate(tn.startDate, block.session.day) : '', label);
          for (const c of block.matches) {
            const { timeline: _, ...card } = mc.mcMatch(tn, c.id, user, now);
            assert.deepEqual(c, card, label);
            read += 1;
          }
        }
      }
    }
  }
  assert.ok(read > 1000, `the check read ${read} matches`);
});

test('the draw of a cup: the sessions still being played in their order, then the finished ones folded behind their score; the playoff stands open', () => {
  const draw = (tn) => mc.mcSchedule(tn, null, 0).map(b => [b.session?.id ?? null, b.finished, b.folded, b.date, b.totals, b.matches.map(c => c.id)]);
  assert.deepEqual(draw(BIG(AFTERNOON())), [
    ['s2', false, false, '2026-09-05', { a: 0, b: 0 }, ['m3', 'm4', 'm5', 'm6']],
    ['s3', false, false, '2026-09-06', { a: 0, b: 0 }, ['m7', 'm8', 'm10', 'm9']],
    // The match that names no session comes in a block of its own; the one whose session was taken away stands in no block, as on V1's tab.
    [null, false, false, '', null, ['m12']],
    ['s1', true, true, '2026-09-05', { a: 1.5, b: 0.5 }, ['m1', 'm2']]
  ]);
  assert.deepEqual(draw(PLAYING_OFF(run('abhha'))).map(([sid, finished, folded]) => [sid, finished, folded]), [
    ['s1', true, true], ['s2', true, true], ['s3', true, true], ['sPo', true, false]
  ]);
  assert.deepEqual(draw(SINGLES(ROUND_ONE())), [[null, false, false, '', null, ['m1', 'm2', 'm4', 'm3', 'm5', 'm6', 'm7']]],
    'a draw of singles is one block, by the clock');
  assert.deepEqual(draw(CUP_EMPTY()), [], 'a session with no match is left out');
  assert.deepEqual(mc.mcSchedule(cup('a cup with no start date'), null, 0).map(b => b.date), ['', '', '', '']);
});

// ---- Where the rules part from V1 ----

test('a match is known by the key it is kept under — V1 reads the id written inside it, and opens nothing where the two differ', () => {
  const tn = CUP_LIVE();
  const { id: _, ...noId } = tn.mp.matches.m3;
  const mended = { ...tn, mp: { ...tn.mp, matches: { ...tn.mp.matches, m3: noId, m4: { ...tn.mp.matches.m4, id: 'other' } } } };
  const late = day('2026-09-10');
  // V1: the two cards carry what is written inside them, the way to the scorer with them — and behind neither is a card to open.
  const v1 = v1Page(mended, GAN, late);
  const theirs = readPage(v1.html).shelves.flatMap(s => s.chunks).flatMap(c => c.cards);
  assert.deepEqual(theirs.map(c => [c.id, c.enter]), [
    ['', 'go t_cup/'], ['other', 'go t_cup/other'], ['m5', 'go t_cup/m5'], ['m6', 'go t_cup/m6'], ['m1', null], ['m2', null]
  ]);
  assert.equal(v1.detail('other'), null, 'V1 looks a match up by its key all the same');
  // Here: every match is the key it is kept under, and can be opened by it.
  const cards = allCards(mc.mcShelves(mended, GAN, late));
  assert.deepEqual(cards.map(c => c.id), ['m3', 'm4', 'm5', 'm6', 'm1', 'm2']);
  assert.deepEqual([mc.mcMatch(mended, 'm3', GAN, late).status, mc.mcMatch(mended, 'm4', GAN, late).state], ['1 UP', 'UPCOMING']);
  assert.equal(mc.mcMatch(mended, 'other', GAN, late), null);
  assert.deepEqual(mc.mcDoor(mended, GAN, late), { matchId: 'm3', opens: null });
  assert.deepEqual(mc.mcSchedule(mended, GAN, late).flatMap(b => b.matches.map(c => c.id)).sort(), ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']);
});

test('only a cup has a scoreboard — over a draw of singles with nothing drawn V1 puts «Team A — Team B»', () => {
  const empty = SINGLES({});
  const theirs = readPage(v1Page(empty, GAN, 0).html);
  assert.deepEqual([theirs.board.a.name, theirs.board.b.name, theirs.board.a.points, theirs.empty], ['Team A', 'Team B', '0', true]);
  assert.equal(mc.mcScoreboard(empty), null);
  assert.equal(mc.mcScoreboard(SINGLES(ROUND_ONE())), null);
  assert.equal(readPage(v1Page(SINGLES(ROUND_ONE()), GAN, 0).html).board, null, 'once a match is drawn V1 has none either');
  assert.deepEqual(mc.mcShelves(empty, GAN, 0), []);
});

// The cups that are over, as V1 lists them: id, name, year, each side's «SHORT points» and whether it is set as the winner.
const HISTORY_ROW = /<a href="#\/tournament\/([^"]*)"[^>]*>\s*<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\s*([^<]*?)(?: <span style="color:var\(--text-muted\);font-size:0\.72rem;">([^<]*)<\/span>)?\s*<\/span>\s*<span style="margin-left:auto;white-space:nowrap;"><span style="(font-weight:800;)?">([^<]*)<\/span> <span style="color:var\(--text-secondary\);">—<\/span> <span style="(font-weight:800;)?">([^<]*)<\/span><\/span>/g;
const readHistory = (html) => [...html.matchAll(HISTORY_ROW)]
  .map(m => [unesc(m[1]), unesc(m[2]), m[3] || '', unesc(m[5]), !!m[4], unesc(m[7]), !!m[6]]);

const PAST = () => [
  CUP_OVER(),
  { ...CUP_OVER(), id: 't_2025', name: 'M Cup 2025', startDate: '2025-09-06' },
  { ...CUP_PLAYED_OFF(), id: 't_2024', name: 'M Cup 2024', startDate: '2024-09-07' },
  { ...CUP_LEVEL(), id: 't_2023', name: 'M Cup 2023', startDate: '2023-09-02' },
  { ...CUP_PLAYING_OFF(), id: 't_2022', name: 'M Cup 2022', startDate: '2022-09-03' },   // its playoff was never finished
  { ...BIG(LEVEL().map(([s, a, b]) => [s, a, b, wonBy('a')])), id: 't_2021', name: '', startDate: '' },
  { ...CUP_OVER(), id: 't_old', format: 'match', name: 'A cup stored as «match»', startDate: '2020-09-05' },
  CUP_LIVE(), CUP_EMPTY(), DRAW(), SINGLES(ROUND_ONE()), OPEN(), SHEET(), null, undefined,
  { id: 't_nomp', format: 'ryder', name: 'No draw at all', startDate: '2026-01-01' }
];

test('the cups that are over are V1’s list: which, in which order, each side’s points — for every page they could stand under', () => {
  const list = PAST();
  for (const current of [undefined, 't_cup', 't_2025', 't_2024', 't_none']) {
    const theirs = readHistory(historyHTML(list, current));
    // V1 compares the points alone (below): the rows as it would set them.
    const mine = mc.mcHistory(list, current).map(r => [
      r.id, r.name || '—', r.year,
      `${r.a.short} ${pts(r.a.points)}`, r.a.points > r.b.points,
      `${r.b.short} ${pts(r.b.points)}`, r.b.points > r.a.points
    ]);
    assert.deepEqual(mine, theirs, `under ${current}`);
  }
  assert.deepEqual(mc.mcHistory(list, 't_cup').map(r => r.id), ['t_2025', 't_2024', 't_2023', 't_old', 't_2021'],
    'the latest first; the cup on the page, one still being played and what is no cup are left out');
  assert.deepEqual(mc.mcHistory(list, 't_cup')[0], {
    id: 't_2025', name: 'M Cup 2025', year: '2025', a: { short: 'ALTAI', points: 1.5 }, b: { short: 'Wellcom', points: 2.5 }, winner: 'b'
  });
  assert.deepEqual(mc.mcHistory(null, 't_cup'), []);
  assert.deepEqual(mc.mcHistory({}, 't_cup'), []);
  assert.equal(historyHTML([CUP_LIVE()], 'x'), '', 'V1 draws nothing with no cup to list');
});

test('a cup that a playoff settled names its winner among the cups that are over — V1 compares the points alone, and they are level', () => {
  const list = PAST();
  const theirs = readHistory(historyHTML(list, 't_cup')).find(r => r[0] === 't_2024');
  assert.deepEqual(theirs, ['t_2024', 'M Cup 2024', '2024', 'ALTAI 1.5', false, 'Wellcom 1.5', false], 'V1: nobody');
  const rows = Object.fromEntries(mc.mcHistory(list, 't_cup').map(r => [r.id, r.winner]));
  assert.equal(rows.t_2024, 'b', 'Wellcom took it on the first extra hole');
  assert.equal(mpOutcome(list[2].mp).winner, 'b', 'as the scoring engine says of the cup itself');
  assert.equal(rows.t_2023, null, 'level, and no playoff was ever played: nobody');
  assert.equal(mc.mcHistory(list, 't_cup').some(r => r.id === 't_2022'), false, 'a playoff left unfinished leaves the cup unfinished');
  assert.equal(rows.t_2025, 'b');
  assert.equal(rows.t_2021, 'a');
});

test('a side reads the same wherever it stands: the names of those who have one — V1’s «Хуваарь» prints the key of a player who has none', () => {
  const tn = BIG(AFTERNOON());
  const onDraw = mc.mcSchedule(tn, null, 0).flatMap(b => b.matches).find(c => c.id === 'm2');
  const onPage = allCards(mc.mcShelves(tn, null, 0)).find(c => c.id === 'm2');
  assert.deepEqual(onDraw.sides.b, [{ pid: 'p_b3', name: 'B Three' }]);
  assert.deepEqual(onDraw, onPage);
  // A side with nobody who has a name is empty: a screen writes its dash.
  assert.deepEqual(mc.mcMatch(ODD(), 'm5', null, 0).sides.a, [], 'a player the roster does not have');
  assert.deepEqual(mc.mcMatch(ODD(), 'm7', null, 0).sides, { a: [], b: [] }, 'a match with nobody on it');
});

// ---- Odd records ----

test('a cup mended by hand is read as V1 reads it', () => {
  const tn = ODD();
  assert.deepEqual(allCards(mc.mcShelves(tn, null, 0)).map(c => [c.state, c.id, c.number, c.session?.id ?? null, c.format, c.status, c.teeTime]), [
    ['LIVE', 'm3', null, 'sBare', 'FOURBALL', '1 UP', ''],
    ['LIVE', 'm2', 'A', 's1', 'FOURSOMES', 'AS', '8:05'],
    ['UPCOMING', 'm6', 6, 's2', 'FOURBALL', 'AS', ''],
    ['UPCOMING', 'm7', 7, 's3', 'SINGLES', 'AS', ''],
    ['UPCOMING', 'm4', 4, 'sDay', 'SINGLES', 'AS', ''],
    ['COMPLETED', 'm5', 5, 'sFmt', 'SINGLES', '1 UP', ''],
    ['COMPLETED', 'm1', 0, 's1', 'FOURSOMES', '5 & 4', '']
  ], 'a session with no day stands first; a number that is nought or a word stands as the draw left it; a match takes its session’s format, else its own');
  assert.equal(tn.mp.matches.m1.format, 'SINGLES', 'the session’s format wins over one left on the match');
  assert.equal(mc.mcRecord(cup('a draw of singles whose roster still names teams'), GAN).team, null, 'a draw of singles has no teams, whatever its roster says');
  assert.deepEqual(mc.mcMatch(tn, 'm2', null, 0).sides, { a: [{ pid: 'p_odd', name: 'O’Neil <b>&</b> "Sons"' }], b: [] }, 'a name is kept sign for sign');
  assert.deepEqual([mc.mcScoreboard(tn).a.name, mc.mcScoreboard(tn).a.short, mc.mcScoreboard(tn).b.short], ['A & <i>Co</i>', 'A&C', '"B"']);
  // Nothing here throws, whatever the record is missing.
  for (const mp of [{}, { matches: {} }, { matches: { m1: {} } }, { matches: { m1: { players: {} } } }, { matches: { m1: { holes: 'x' } } }, { roster: {}, sessions: { s: null }, matches: { m1: { sessionId: 's' } } }]) {
    for (const format of ['ryder', 'match']) {
      const record = { id: 't_x', format, mp };
      mc.mcScoreboard(record); mc.mcRecord(record, GAN); mc.mcShelves(record, GAN, 0); mc.mcMatch(record, 'm1', GAN, 0);
      mc.mcDoor(record, GAN, 0); mc.mcStandings(record); mc.mcSummary(record); mc.mcStats(record); mc.mcSchedule(record, GAN, 0);
      mc.mcHistory([record], 't_y');
    }
  }
});

// ---- A record that holds what it should not ----

/** Everything the rules say of a tournament to a reader at a moment, each of `ids` asked for as a match. */
const says = (tn, viewer, now, ids) => JSON.stringify([
  mc.mcKind(tn), mc.mcScoreboard(tn), mc.mcRecord(tn, viewer), mc.mcShelves(tn, viewer, now), mc.mcDoor(tn, viewer, now),
  mc.mcStandings(tn), mc.mcSummary(tn), mc.mcStats(tn), mc.mcSchedule(tn, viewer, now), mc.mcHistory([tn], 't_other'),
  ids.map(id => mc.mcMatch(tn, id, viewer, now)), mc.mcCards(tn, viewer, now),
]);

const LONG = 'x'.repeat(MOST_LETTERS + 1);
const show = (v) => (v === LONG ? 'a word longer than any' : Array.isArray(v) && v.length > 9 ? `a list of ${v.length}` : JSON.stringify(v));
// A place of the record's own, whatever its name — as the database's reader makes one.
const put = (o, key, value) => Object.defineProperty(o, key, { value, enumerable: true, writable: true, configurable: true });
const sixtyHalved = () => Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i + 1, HALVED]));
// A change to a part only a cup has: it answers false for a record without the part.
const cupOnly = (part, change) => Object.assign((mp) => (mp[part] ? change(mp) : false), { cupOnly: true });

// One wrong place at a time: [what it is, putting it into a record (`m` is one of the record's matches), the same
// place taken out by hand].
const WRONG = [
  ['a side that is a word', (mp, m) => { m.players.a = 'u_gan'; }, (mp, m) => { delete m.players.a; }],
  ['a side that is a record', (mp, m) => { m.players.b = { 5: 'u_tem' }; }, (mp, m) => { delete m.players.b; }],
  ['the two sides as one list', (mp, m) => { m.players = ['u_gan', 'u_tem']; }, (mp, m) => { delete m.players; }],
  ['on a side, what is no player’s key', (mp, m) => { m.players.a = ['u_gan', null, 7, {}, '', 'toString', LONG]; }, (mp, m) => { m.players.a = ['u_gan']; }],
  ['a fifth player on a side', (mp, m) => { m.players.a = ['u_gan', 'p_a2', 'p_x', 'p_y', 'p_z']; }, (mp, m) => { m.players.a = ['u_gan', 'p_a2', 'p_x', 'p_y']; }],
  ['holes that are a word', (mp, m) => { m.holes = 'aaaaaaaaaa'; }, (mp, m) => { delete m.holes; }],
  ['holes past the thirty-sixth', (mp, m) => { m.holes = sixtyHalved(); }, (mp, m) => { m.holes = Object.fromEntries(Object.entries(sixtyHalved()).slice(0, 36)); }],
  ...[0, -3, 2.5, 37, 1e9, 'many', true, {}].map(v => [`${show(v)} for the holes a match is played over`, (mp, m) => { m.totalHoles = v; }, (mp, m) => { delete m.totalHoles; }]),
  ...[{}, 5, '', 'toString', LONG].map(v => [`${show(v)} for the session a match names`, (mp, m) => { m.sessionId = v; }, (mp, m) => { delete m.sessionId; }]),
  ...[{}, [3], LONG].map(v => [`${show(v)} for a match’s number`, (mp, m) => { m.number = v; }, (mp, m) => { delete m.number; }]),
  ...[13.1, {}, LONG].map(v => [`${show(v)} for a tee time`, (mp, m) => { m.teeTime = v; }, (mp, m) => { delete m.teeTime; }]),
  ...[{}, ['SINGLES'], LONG].map(v => [`${show(v)} for a match’s format`, (mp, m) => { m.format = v; }, (mp, m) => { delete m.format; }]),
  ...['u_gan', ['u_gan'], 1].map(v => [`${show(v)} for a match’s scorers`, (mp, m) => { m.scorerIds = v; }, (mp, m) => { delete m.scorerIds; }]),
  ...['1, 8, 9', 189, Array(40).fill(1)].map(v => [`${show(v)} for the holes a playoff goes round`, (mp, m) => { m.holeList = v; }, (mp, m) => { delete m.holeList; }]),
  ...[true, 'm', 5, ['m']].map(v => [`${show(v)} where a match is kept`, (mp) => { mp.matches.mX = v; }, () => {}]),
  ...['', 'toString', LONG].map(key => [`a match kept under ${show(key)}`, (mp, m) => { put(mp.matches, key, { ...m }); }, () => {}]),
  ...['Тэмүүлэн', true, ['Тэмүүлэн']].map(v => [`${show(v)} where a player is kept`, (mp) => { mp.roster.u_tem = v; }, (mp) => { delete mp.roster.u_tem; }]),
  ...[{ first: 'Т' }, 7, ['Т']].map(v => [`${show(v)} for a player’s name`, (mp) => { mp.roster.u_tem.name = v; }, (mp) => { delete mp.roster.u_tem.name; }]),
  ['a session that is a word', cupOnly('sessions', (mp) => { mp.sessions.s2 = 'FOURBALL'; }), (mp) => { delete mp.sessions.s2; }],
  ...[{}, 5, 'toString'].map(v => [`${show(v)} for a session’s id`, cupOnly('sessions', (mp) => { mp.sessions.s2.id = v; }), (mp) => { delete mp.sessions.s2.id; }]),
  ...[{}, LONG].map(v => [`${show(v)} for a session’s format`, cupOnly('sessions', (mp) => { mp.sessions.s2.format = v; }), (mp) => { delete mp.sessions.s2.format; }]),
  ...[800, LONG].map(v => [`${show(v)} for a session’s start`, cupOnly('sessions', (mp) => { mp.sessions.s2.startTime = v; }), (mp) => { delete mp.sessions.s2.startTime; }]),
  ...[{}, 'c', 5].map(v => [`${show(v)} for a player’s team`, cupOnly('teams', (mp) => { mp.roster.u_gan.teamId = v; }), (mp) => { delete mp.roster.u_gan.teamId; }]),
  ['a team that is a word', cupOnly('teams', (mp) => { mp.teams.b = 'WELLCOM'; }), (mp) => { delete mp.teams.b; }],
  ...[{}, 5, ['ALTAI']].map(v => [`${show(v)} for a team’s name`, cupOnly('teams', (mp) => { mp.teams.a.name = v; }), (mp) => { delete mp.teams.a.name; }]),
  ...[{}, 5].map(v => [`${show(v)} for a team’s short name`, cupOnly('teams', (mp) => { mp.teams.a.short = v; }), (mp) => { delete mp.teams.a.short; }]),
  ['the teams as a word', cupOnly('teams', (mp) => { mp.teams = 'ALTAI v WELLCOM'; }), (mp) => { mp.teams = {}; }],
  ['the sessions as a number', cupOnly('sessions', (mp) => { mp.sessions = 3; }), (mp) => { mp.sessions = {}; }],
  ['the roster as a word', (mp) => { mp.roster = 'everybody'; }, (mp) => { delete mp.roster; }],
  ['the matches as a word', (mp) => { mp.matches = 'none'; }, (mp) => { delete mp.matches; }],
];

test('what a record holds that it should not is read past: every rule says what it says of the record with that place taken out', () => {
  // The record, the match the wrong place is put into, a moment while it is played.
  const bases = [
    ['a cup, one match out', CUP_LIVE, 'm3', day('2026-09-05') + 14 * HOUR],
    ['a cup in its playoff', CUP_PLAYING_OFF, 'm4', day('2026-09-06') + 15 * HOUR],
    ['a draw of singles', DRAW, 'm1', day('2026-06-06') + 10 * HOUR],
  ];
  const readers = [null, GAN, TEM, { ...NOBODY, role: 'admin' }];
  let checked = 0;
  let mattered = 0;
  for (const [name, make, id, now] of bases) {
    const ids = [...Object.keys(make().mp.matches), 'mX', '', 'toString', LONG];
    const sound = readers.map(viewer => says(make(), viewer, now, ids));
    for (const [what, wrong, without] of WRONG) {
      const bad = make();
      const mended = make();
      if (wrong(bad.mp, bad.mp.matches[id]) === false) continue;
      without(mended.mp, mended.mp.matches[id]);
      readers.forEach((viewer, i) => {
        const said = says(bad, viewer, now, ids);
        assert.equal(said, says(mended, viewer, now, ids), `${name}: ${what}, read by ${who(viewer)}`);
        if (said !== sound[i]) mattered++;
      });
      checked++;
    }
  }
  assert.equal(checked, 2 * WRONG.length + WRONG.filter(([, wrong]) => !wrong.cupOnly).length, 'every wrong place was tried in each record that has it');
  assert.ok(mattered > checked, 'and the places are ones the rules read');
});

test('a match is read over thirty-six holes at most — a playoff’s sudden death with them — and one that does not say how many, over eighteen', () => {
  const now = day('2026-09-06') + 15 * HOUR;
  const tn = CUP_PLAYING_OFF();
  tn.mp.matches.m4.holes = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [i + 1, HALVED]));
  const playoff = mc.mcMatch(tn, 'm4', null, now);
  assert.deepEqual([playoff.state, playoff.finished, playoff.thru, playoff.extraHoles, playoff.timeline.length], ['LIVE', false, 36, 33, 36],
    'three holes of its own and thirty-three more, and no thirty-seventh to wait for');
  const cupLive = CUP_LIVE();
  cupLive.mp.matches.m1.totalHoles = 1e9;
  const first = mc.mcMatch(cupLive, 'm1', null, now);
  assert.deepEqual([first.state, first.status, first.timeline.length], ['COMPLETED', '10 & 8', 18]);
});

test('a `teams` that is no record still makes a cup, of two teams nobody named; and what is no match is not a match drawn', () => {
  const tn = DRAW();
  tn.mp.teams = 'ALTAI v WELLCOM';
  assert.equal(mc.mcKind(tn), 'cup');
  const board = mc.mcScoreboard(tn);
  assert.deepEqual([board.a.name, board.b.name, board.drawn], ['Team A', 'Team B', true]);
  assert.deepEqual(mc.mcStandings(tn), [], 'a cup has no standings');
  const none = CUP_EMPTY();
  none.mp.matches = { m1: true, m2: 'x' };
  assert.equal(mc.mcScoreboard(none).drawn, false);
});

test('a cup among those that are over: a name or a first day that is no word is none', () => {
  const [past] = mc.mcHistory([{ ...CUP_OVER(), name: { mn: 'M Cup' }, startDate: 20260905 }], 't_other');
  assert.deepEqual(past, { id: 't_cup', name: '', year: '', a: { short: 'ALTAI', points: 1.5 }, b: { short: 'Wellcom', points: 2.5 }, winner: 'b' });
});

test('whether a member plays in a match, asked of the match as it is kept: a side that is no list has nobody', () => {
  assert.equal(mc.isFielded('u_gan', { players: { a: 'u_gan', b: { 0: 'u_gan' } } }, {}), false);
  assert.equal(mc.isFielded('u_gan', { players: { a: 7, b: ['u_gan'] } }, {}), true);
  assert.equal(mc.isFielded('u_gan', { players: 'u_gan' }, {}), false);
});

test('nothing here changes the record it is given', () => {
  for (const [name, tn] of PLAYED) {
    const before = JSON.stringify(tn);
    mc.mcScoreboard(tn); mc.mcRecord(tn, GAN); mc.mcShelves(tn, GAN, 0); mc.mcDoor(tn, GAN, 0);
    mc.mcStandings(tn); mc.mcSummary(tn); mc.mcStats(tn); mc.mcSchedule(tn, GAN, 0); mc.mcHistory([tn], 't_y'); mc.mcCards(tn, GAN, 0);
    for (const id of Object.keys(tn.mp?.matches || {})) mc.mcMatch(tn, id, GAN, 0);
    assert.equal(JSON.stringify(tn), before, name);
  }
});
