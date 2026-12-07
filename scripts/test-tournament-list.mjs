// packages/core/src/tournament-list.js — the tournaments list, apart from any
// screen. V1's pages still carry their own lines for all of it: src/app.js
// decides which tournaments are live, to come and over, ranks a row's board
// and writes its «who leads, who won» line; src/matchplay-view.js sums a
// cup. The V2 app reads all of it from the shared file. So this file keeps
// V1's lines from src/app.js as they stood on 2026-12-07, word for word,
// imports V1's own match play view as it is today, and checks the shared
// rules against both — and says where the shared file parts from V1 on
// purpose. Nothing here reads a database.

// V1's view module pulls in i18n.js, which reads localStorage when it is
// loaded: a two-method stand-in, pinned to English so the words can be named.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); }
};
const { stripSummary, currentSession: v1CurrentSession, teamShort: v1TeamShort, teamName: v1TeamName, formatPoints: v1FormatPoints } =
  await import('../src/matchplay-view.js');
const { t } = await import('../src/i18n.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import * as list from '../packages/core/src/tournament-list.js';
import { spActive, spEntries, spMetricFor, spFieldComplete, tnScoring, tnHigherWins, SP_HOLES } from '../packages/core/src/strokeplay.js';
import * as tsheet from '../packages/core/src/tournament-sheet.js';
import { tnKind, tnRosterCount, HALVED } from '../packages/core/src/matchplay.js';
import { coursePars } from '../packages/core/src/courses.js';
import { ARCHIVE_AFTER_MS } from '../packages/core/src/game-time.js';

// ---- V1's own lines, as src/app.js had them on 2026-12-07 ----
// Word for word. What they read from the page around them is stood in for
// here: the signed-in member (`currentUser`, set by `as`) and the clock
// (`Date.now`, set by `at`).

let currentUser = null;

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function tnBrowseEntries(tn) {
  return spActive(tn) ? spEntries(tn, spMetricFor(tn, 'gross')) : tn?.entries;
}
function tnBrowseBoards(tn) {
  return tsheet.rankByDivision(tnBrowseEntries(tn), {
    cutAfterRound: tn?.cutAfterRound,
    cutSize: tn?.cutSize,
    higherWins: tnHigherWins(tn),
  });
}
function tnBrowseResultHTML(tn, state) {
  if (state === 'upcoming') return '';
  const cap = state === 'final' ? t('tnWinner') : t('tnLeading');

  const s = isMatchPlay(tn) ? stripSummary(tn) : null;
  if (s) {
    // A bracket of singles has no aggregate result — nobody "wins" a draw —
    // so it gets no line rather than a made-up one.
    if (s.singles) return '';
    // Mirrored the way the home strip writes it: ALTAI 3.5 – 2.5 WELLCOM, the
    // numbers meeting in the middle. Names ride along with them, so the row
    // never depends on the team colour alone.
    const side = (txt, x, win) => `<span class="tn-br-side${win ? ' tn-br-win' : ''}"
      style="border-bottom:2px solid ${x.color};">${esc(txt)}</span>`;
    return `
      <div class="tn-br-result">
        <span class="tn-cap">${cap}</span>
        ${side(`${s.a.name} ${s.a.points}`, s.a, s.a.points > s.b.points)}
        <span class="tn-br-dash">–</span>
        ${side(`${s.b.points} ${s.b.name}`, s.b, s.b.points > s.a.points)}
      </div>`;
  }

  const segs = tnBrowseBoards(tn)
    .map(b => ({ division: b.division, won: tsheet.winners(b.entries) }))
    .filter(x => x.won.length);
  if (!segs.length) return '';
  const pts = tnScoring(tn) === 'stableford';
  // A row has space for a name, not for a leaderboard. One winner is named;
  // two tied are both named, because that is the interesting case and it still
  // fits; beyond that the count says it better than a truncated list would.
  // A divided tournament names each division's, tagged.
  const names = (won) => won.length <= 2
    ? won.map(e => `<span class="tn-br-name${tnIsMe(e) ? ' tn-br-me' : ''}">${esc(e.name || '')}</span>`)
      .join('<span class="tn-br-dash">·</span>')
    : `<span class="tn-br-name">${won.length} ${t('tnPlayers')} ${t('tnTied')}</span>`;
  const seg = ({ division, won }) => `
      ${tnDivisionTagHTML(division)}${names(won)}
      <span class="tn-sc ${tnScoreClass(won[0].total, pts)}">${tnScoreText(won[0].total, pts)}</span>`;
  return `
    <div class="tn-br-result">
      <span class="tn-cap">${cap}</span>${segs.map(seg).join(`
      <span class="tn-br-dash">·</span>`)}
    </div>`;
}
function tnBrowseBuckets(all, now = Date.now()) {
  const endMs = (tn) => tnDayMs(tn.endDate || tn.startDate) || 0;
  const active = [], past = [], archived = [];
  (Array.isArray(all) ? all : []).forEach(tn => {
    if (tnStatus(tn) !== 'final') active.push(tn);
    else if (now - endMs(tn) <= ARCHIVE_AFTER_MS) past.push(tn);
    else archived.push(tn);
  });

  // Live first, then by start date: what is on the course today outranks what
  // opens next month.
  const liveFirst = (a, b) => (tnStatus(a) === 'live' ? 0 : 1) - (tnStatus(b) === 'live' ? 0 : 1)
    || (tnDayMs(a.startDate) || 0) - (tnDayMs(b.startDate) || 0);
  active.sort(liveFirst);
  const newestFirst = (a, b) => endMs(b) - endMs(a);
  past.sort(newestFirst);
  archived.sort(newestFirst);
  return { active, past, archived };
}
function tnScoreText(v, points = false) {
  if (v === undefined || v === null || v === '') return '–';
  const n = Number(v);
  if (isNaN(n)) return String(v);
  if (points) return String(n);
  if (n === 0) return 'E';
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}
function tnScoreClass(v, points = false) {
  const n = Number(v);
  if (v === undefined || v === null || v === '' || isNaN(n)) return 'tn-sc-none';
  if (points) return 'tn-sc-over';   // plain ink: points carry no par colour
  if (n < 0) return 'tn-sc-under';
  if (n > 0) return 'tn-sc-over';
  return 'tn-sc-even';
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
function tnDivisionShort(d) {
  return d === 'female' ? t('tnDivShortFemale') : d === 'male' ? t('tnDivShortMale') : '';
}
function tnDivisionTagHTML(d) {
  return d ? `<span class="tn-div-chip">${tnDivisionShort(d)}</span>` : '';
}
let tnMyKeysFor = null;
let tnMyKeys = [];
function tnMyNameKeys() {
  if (tnMyKeysFor !== currentUser?.id) {
    tnMyKeysFor = currentUser?.id || null;
    tnMyKeys = tsheet.userNameKeys(currentUser);
  }
  return tnMyKeys;
}
function tnIsMe(entry) {
  if (!currentUser) return false;
  if (entry.userId && entry.userId === currentUser.id) return true;
  // A team entry has no userId of its own — a team is nobody's card. A member
  // of it is still "me" for everything that only HIGHLIGHTS a row: watching
  // your own team go past unmarked is the whole complaint this answers.
  if (entry.memberIds?.includes(currentUser.id)) return true;
  return tsheet.nameMatches(tsheet.nameKey(entry.name), tnMyNameKeys());
}
function isMatchPlay(tn) {
  return tnKind(tn) !== 'stroke';
}

// ---- The stand-ins ----

const realNow = Date.now;
/** Run `fn` with the clock stopped at `ms`: V1's tnStatus reads Date.now() itself. */
function at(ms, fn) {
  Date.now = () => ms;
  try { return fn(); } finally { Date.now = realNow; }
}

/** Run `fn` as a signed-in member: V1's tnIsMe reads `currentUser`, and keeps the member's spellings from one call to the next. */
function as(user, fn) {
  const before = currentUser;
  currentUser = user;
  tnMyKeysFor = {};   // nobody's id, so V1 works the spellings out again
  try { return fn(); } finally { currentUser = before; tnMyKeysFor = {}; }
}

// ---- The members who look at the list ----

const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const SMITH = { id: 'u_smith', firstName: 'John', lastName: 'Smith', name: 'John Smith' };
// Another member altogether, whose name is made of the same two words as Ганболд Бат's.
const NAMESAKE = { id: 'u_other', firstName: 'Ганболд', lastName: 'Бат', name: 'Бат Ганболд' };
// A member who plays in none of them.
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// ---- The tournaments ----

const HOUR = 3600000;
const DAY = 86400000;
const day = (s) => new Date(`${s}T00:00:00`).getTime();
const PARS = coursePars('sky');

// A card on Sky Resort: par on every hole as far as `upto`, the first |toPar|
// holes one stroke under it, or over.
const card = (toPar = 0, upto = SP_HOLES) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

const FIELD = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' }   // typed in by hand: no member behind the line
});

// The first round is in and the second is on the course: Тэмүүлэн and the
// guest are level at −3 after nine, Ганболд is −1 after twelve, Энхжин (+4)
// is not out yet.
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) }
});

// Every card of both rounds: Ганболд wins it at −5.
const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) }
});

// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026.
function OPEN({ scores = ON_COURSE(), players = {}, ...extra } = {}) {
  return {
    id: 't_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
    par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
    ...extra,
    sp: { players: { ...FIELD(), ...players }, scores }
  };
}

// One ball a team, two to a team; the teams stand in the roster beside their
// members. The second team is three holes from home.
const SCRAMBLE = () => ({
  id: 't_scr', name: 'Scramble Day', format: 'scramble', course: 'sky', par: 72, rounds: 1, spTeamSize: 2,
  startDate: '2026-07-11',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', hcp: 9, members: { u_gan: true, u_tem: true } },
      'u_enkh+u_smith': { kind: 'team', name: 'Энхжин / Smith', hcp: 5, members: { u_enkh: true, u_smith: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 },
      u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 },
      u_smith: { name: 'John Smith', userId: 'u_smith', hcp: 4 }
    },
    scores: { 'u_gan+u_tem': { 1: card(-6) }, 'u_enkh+u_smith': { 1: card(-4, 15) } }
  }
});

// A fourball: every member on their own card, the pair's score its best ball.
const FOURBALL = () => ({
  id: 't_fb', name: 'Fourball Open', format: 'fourball', course: 'sky', par: 72, rounds: 1, spTeamRank: 'board',
  startDate: '2026-07-18',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_enkh+u_smith': { kind: 'team', name: 'Энхжин / Smith', members: { u_enkh: true, u_smith: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 },
      u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 },
      u_smith: { name: 'John Smith', userId: 'u_smith', hcp: 4 }
    },
    scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(2) }, u_enkh: { 1: card(0, 9) }, u_smith: { 1: card(1, 9) } }
  }
});

// A record from before scores were kept in the app: only the lines its sheet
// was saved with, names and no ids.
const SHEET = (extra = {}) => ({
  id: 't_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', par: 72, rounds: 2,
  startDate: '2025-09-13', endDate: '2025-09-14',
  entries: [
    { name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', sheetPos: '1', rounds: [-2, -2], grossRounds: [70, 70] },
    { name: 'Дорж Тэмүүлэн', total: 1, gross: 145, thru: 'F', status: '', sheetPos: '2', rounds: [0, 1], grossRounds: [72, 73] },
    { name: 'Smith John', total: null, gross: 75, thru: 'WD', status: 'WD', sheetPos: '', rounds: [null, null], grossRounds: [75, null] }
  ],
  ...extra
});

// Match play. holes('a', 'h', 'b') → { 1: 'a', 2: 'h', 3: 'b' }
const holes = (...results) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
const wonBy = (k) => holes(...Array(10).fill(k));           // ten holes in a row: 10 & 8
const allHalved = () => holes(...Array(18).fill(HALVED));

const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' }
});
const PLAYOFF_SESSION = () => ({ id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', startTime: '', playoff: true, holeList: [1, 8, 9] });
const PLAYOFF = { playoff: true, holeList: [1, 8, 9], totalHoles: 3, format: 'FOURSOMES' };

// A cup in two teams over two days, 5 and 6 September 2026. `rows` is one
// [session, holes, more] for each match, numbered as they come.
function CUP(rows, mp = {}, extra = {}) {
  return {
    id: 't_cup', name: 'M Cup', format: 'ryder', venue: 'Chinggis Khaan Golf Course',
    startDate: '2026-09-05', endDate: '2026-09-06',
    ...extra,
    mp: {
      teams: { a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233' }, b: { name: 'Wellcom' } },
      roster: {
        u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' },
        u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' },
        p_a2: { name: 'A Two', teamId: 'a' },
        p_b2: { name: 'B Two', teamId: 'b' }
      },
      sessions: SESSIONS(),
      matches: Object.fromEntries(rows.map(([sessionId, hs, more], i) => [`m${i + 1}`, {
        id: `m${i + 1}`, sessionId, number: i + 1, players: { a: ['u_gan'], b: ['u_tem'] }, holes: hs, ...more
      }])),
      ...mp
    }
  };
}

// The first afternoon: one won and one halved in the morning, one match out, one waiting.
const CUP_LIVE = () => CUP([
  ['s1', wonBy('a')], ['s1', allHalved()], ['s2', holes('a', HALVED, HALVED)], ['s2', {}], ['s3', {}], ['s3', {}]
]);
// Lunch on the first day: the morning is done, nobody is out.
const CUP_BETWEEN = () => CUP([['s1', wonBy('a')], ['s1', wonBy('b')], ['s2', {}], ['s3', {}]]);
// Play stopped for a while.
const CUP_STOPPED = () => CUP([['s1', wonBy('a')], ['s2', holes('b'), { stateOverride: 'SUSPENDED' }], ['s3', {}]]);
// Over: Wellcom 2.5, Altai 1.5.
const CUP_OVER = () => CUP([['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', wonBy('b')], ['s3', allHalved()]]);
// Everything played and the two are level: a playoff is owed.
const LEVEL_ROWS = () => [['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', allHalved()]];
const CUP_LEVEL = () => CUP(LEVEL_ROWS());
// The playoff is out on its first hole.
const CUP_PLAYING_OFF = () => CUP([...LEVEL_ROWS(), ['sPo', holes(HALVED), PLAYOFF]],
  { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } });
// Wellcom took it on the first extra hole.
const CUP_PLAYED_OFF = () => CUP([...LEVEL_ROWS(), ['sPo', holes(HALVED, HALVED, HALVED, 'b'), PLAYOFF]],
  { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } });
// Set up, nothing drawn.
const CUP_EMPTY = () => CUP([]);
// A cup with nothing filled in but one match.
const CUP_BARE = () => ({ id: 't_bare', format: 'ryder', startDate: '2026-09-05', mp: { matches: { m1: { id: 'm1', holes: wonBy('a') } } } });
// A record from before 'ryder' was a format of its own: 'match', with teams.
const CUP_OLD = () => ({ ...CUP_LIVE(), id: 't_old', format: 'match' });

// A plain draw of singles: no teams, no sessions.
const DRAW = () => ({
  id: 't_draw', name: 'Match Play Championship', format: 'match', venue: 'Sky Resort Golf Club',
  startDate: '2026-06-06', endDate: '2026-06-07',
  mp: {
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh' }, p_guest: { name: 'John Smith' }
    },
    matches: {
      m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: holes('a', 'a') },
      m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: wonBy('b') }
    }
  }
});

// Every shape of record the list can be handed, each under the name a failed
// check is reported by.
const ZOO = [
  ['stroke play, the second round on the course', OPEN()],
  ['stroke play, every card in', OPEN({ scores: ALL_IN() })],
  ['stroke play in divisions', OPEN({ spDivisions: 'gender' })],
  ['stroke play in divisions, every card in', OPEN({ spDivisions: 'gender', scores: ALL_IN() })],
  ['Stableford', OPEN({ spScoring: 'stableford' })],
  ['Stableford, every card in', OPEN({ spScoring: 'stableford', scores: ALL_IN() })],
  ['a cut after the first round', OPEN({ cutAfterRound: 1, cutSize: 2 })],
  ['a withdrawal', OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } })],
  ['every card in but a withdrawal’s', OPEN({
    scores: { ...ALL_IN(), u_enkh: { 1: card(4) } }, players: { u_enkh: { ...FIELD().u_enkh, status: 'WD' } }
  })],
  ['nobody has a score', OPEN({ scores: {} })],
  ['three level in front', OPEN({
    rounds: 1, endDate: '2026-08-21',
    scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } }
  })],
  ['a course with no card', OPEN({ course: '', venue: 'Somewhere Else' })],
  ['a scramble', SCRAMBLE()],
  ['a fourball', FOURBALL()],
  ['a sheet-era record', SHEET()],
  ['a sheet-era record an admin left live', SHEET({ status: 'live' })],
  ['a sheet-era record with no entries', SHEET({ entries: [] })],
  ['a cup, one match out', CUP_LIVE()],
  ['a cup between sessions', CUP_BETWEEN()],
  ['a cup, play stopped', CUP_STOPPED()],
  ['a cup that is over', CUP_OVER()],
  ['a cup level with everything played', CUP_LEVEL()],
  ['a cup in its playoff', CUP_PLAYING_OFF()],
  ['a cup settled by its playoff', CUP_PLAYED_OFF()],
  ['a cup with nothing drawn', CUP_EMPTY()],
  ['a cup with nothing filled in', CUP_BARE()],
  ['a cup stored as «match»', CUP_OLD()],
  ['a draw of singles', DRAW()],
  ['stroke play with a draw somebody left on it', { ...OPEN(), mp: CUP_LIVE().mp }],
  ['a cup with stroke play cards left on it', { ...CUP_LIVE(), sp: OPEN().sp }],
  ['a cup with nothing drawn and stroke play cards left on it', { ...CUP_EMPTY(), sp: OPEN().sp }],
  ['to come, registration open', {
    id: 't_soon', name: 'Autumn Classic', format: 'stroke', course: 'chinggis', venue: 'Chinggis Khaan Golf Course',
    startDate: '2026-10-10', endDate: '2026-10-11', registerOpen: true, sp: { players: FIELD() }
  }],
  ['no dates at all', { id: 't_tbd', name: 'Winter Indoor' }],
  ['one day, no last day named', { id: 't_one', name: 'Captain’s Day', startDate: '2026-08-21' }],
  ['stored as to come, with cards in', OPEN({ status: 'upcoming', scores: ALL_IN() })],
  ['stored as over, a year ahead', { id: 't_ahead', name: 'Next Year', startDate: '2027-06-01', status: 'final' }],
  ['a stored status the app does not know', OPEN({ status: 'done' })]
];

// The moments a record's state can turn on, and a few that have nothing to do with it.
const momentsOf = (tn) => {
  const first = day(tn.startDate || '2026-08-21');
  const last = day(tn.endDate || tn.startDate || '2026-08-21');
  return [
    first - 1, first, first + 15 * HOUR, last + DAY - 1, last + DAY,
    last + DAY + ARCHIVE_AFTER_MS - 1, last + ARCHIVE_AFTER_MS, last + ARCHIVE_AFTER_MS + 1,
    day('2020-01-01'), day('2026-08-22') + 10 * HOUR, day('2030-01-01')
  ];
};
const stamp = (ms) => new Date(ms).toISOString();

// ---- When ----

test('a day is the moment it begins on this calendar, and nothing else is a day', () => {
  for (const s of ['2026-08-21', '2026-02-30', '2026-13-01', '21.08.2026', 'soon', ' ', '', null, undefined, 0]) {
    assert.equal(list.tnDayMs(s), tnDayMs(s), String(s));
  }
  assert.equal(list.tnDayMs('2026-08-21'), new Date(2026, 7, 21).getTime());
  assert.equal(list.tnDayMs('soon'), null);
  assert.equal(list.tnDayMs(''), null);
  assert.equal(list.tnDayMs(undefined), null);
});

test('live, to come or over: V1’s answer for every record at every moment', () => {
  for (const [label, tn] of ZOO) {
    for (const ms of momentsOf(tn)) {
      assert.equal(list.tnState(tn, ms), at(ms, () => tnStatus(tn)), `${label} @ ${stamp(ms)}`);
    }
  }
  // Left to itself the shared rule reads the same clock V1's does.
  const noon = day('2026-08-21') + 12 * HOUR;
  assert.equal(at(noon, () => list.tnState(OPEN())), 'live');
  assert.equal(at(noon - DAY, () => list.tnState(OPEN())), 'upcoming');
});

test('the dates decide, and the last day counts whole', () => {
  const tn = { startDate: '2026-08-21', endDate: '2026-08-22' };
  assert.equal(list.tnState(tn, day('2026-08-21') - 1), 'upcoming');
  assert.equal(list.tnState(tn, day('2026-08-21')), 'live');
  assert.equal(list.tnState(tn, day('2026-08-22') + DAY - 1), 'live');
  assert.equal(list.tnState(tn, day('2026-08-22') + DAY), 'final');
  // One day, and nobody named a last one.
  const one = { startDate: '2026-08-21' };
  assert.equal(list.tnState(one, day('2026-08-21') + DAY - 1), 'live');
  assert.equal(list.tnState(one, day('2026-08-21') + DAY), 'final');
  // No first day: still to come, however long ago its last day was.
  assert.equal(list.tnState({ endDate: '2020-01-01' }, day('2030-01-01')), 'upcoming');
  assert.equal(list.tnState({}, 0), 'upcoming');
  assert.equal(list.tnState(null, 0), 'upcoming');
  // A last day that is not a day never ends it.
  assert.equal(list.tnState({ startDate: '2026-08-21', endDate: 'later' }, day('2030-01-01')), 'live');
});

test('what an admin stored wins over the dates and over the cards', () => {
  const long = day('2030-01-01');
  assert.equal(list.tnState(SHEET({ status: 'live' }), long), 'live');
  assert.equal(list.tnState(OPEN({ status: 'upcoming', scores: ALL_IN() }), long), 'upcoming');
  assert.equal(list.tnState({ startDate: '2027-06-01', status: 'final' }, day('2026-08-21')), 'final');
  // Anything else stored there is not a status: the dates decide.
  assert.equal(list.tnState(OPEN({ status: 'done' }), day('2026-08-21') - 1), 'upcoming');
  assert.equal(list.tnState(OPEN({ status: 'done' }), day('2026-08-21')), 'live');
});

test('scored in the app: over the moment the last card is in, and back when a score is cleared', () => {
  const firstAfternoon = day('2026-08-21') + 15 * HOUR;
  assert.equal(list.tnState(OPEN(), firstAfternoon), 'live');
  assert.equal(list.tnState(OPEN({ scores: ALL_IN() }), firstAfternoon), 'final');
  // Never before its first day, whatever is on the cards.
  assert.equal(list.tnState(OPEN({ scores: ALL_IN() }), day('2026-08-21') - 1), 'upcoming');

  const cleared = OPEN({ scores: ALL_IN() });
  delete cleared.sp.scores.u_enkh[2][18];
  assert.equal(list.tnState(cleared, firstAfternoon), 'live');

  // A withdrawal's card is not waited for.
  const wd = OPEN({ scores: { ...ALL_IN(), u_enkh: { 1: card(4) } }, players: { u_enkh: { ...FIELD().u_enkh, status: 'WD' } } });
  assert.equal(list.tnState(wd, firstAfternoon), 'final');

  // Nobody has scored: the calendar has it.
  assert.equal(list.tnState(OPEN({ scores: {} }), firstAfternoon), 'live');
  assert.equal(list.tnState(OPEN({ scores: {} }), day('2026-08-22') + DAY), 'final');

  // A record that was never scored in the app is over only when its days are.
  assert.equal(list.tnState(SHEET(), day('2025-09-14') + DAY - 1), 'live');
});

// ---- The shelves ----

test('the three shelves hold what V1’s three lists hold, in V1’s order', () => {
  const all = ZOO.map(([, tn]) => tn);
  const where = (shelf) => shelf.map(tn => all.indexOf(tn));
  const moments = new Set(all.flatMap(momentsOf));
  for (const ms of moments) {
    const v1 = at(ms, () => tnBrowseBuckets(all, ms));
    const mine = list.tnShelves(all, ms);
    assert.deepEqual(where([...mine.live, ...mine.upcoming]), where(v1.active), `on and to come @ ${stamp(ms)}`);
    assert.deepEqual(where(mine.past), where([...v1.past, ...v1.archived]), `over @ ${stamp(ms)}`);
    // Each shelf holds its own kind and nothing is lost or held twice.
    mine.live.forEach(tn => assert.equal(list.tnState(tn, ms), 'live'));
    mine.upcoming.forEach(tn => assert.equal(list.tnState(tn, ms), 'upcoming'));
    mine.past.forEach(tn => assert.equal(list.tnState(tn, ms), 'final'));
    assert.equal(mine.live.length + mine.upcoming.length + mine.past.length, all.length);
  }
  // With no clock handed in, the same one V1's reads.
  const noon = day('2026-08-22') + 12 * HOUR;
  assert.deepEqual(at(noon, () => list.tnShelves(all)), list.tnShelves(all, noon));
});

test('on the course and to come: the soonest first day first. Over: the latest last day first', () => {
  const tn = (id, startDate, endDate, status) => ({ id, startDate, endDate, ...(status ? { status } : {}) });
  const all = [
    tn('over-last-year', '2025-06-01', '2025-06-02'),
    tn('to-come-far', '2026-10-10', '2026-10-11'),
    tn('on-since-21', '2026-08-21', '2026-08-23'),
    tn('over-at-start-of-month', '2026-08-01', '2026-08-02'),
    tn('to-come-near', '2026-08-29', '2026-08-30'),
    tn('on-since-20', '2026-08-20', '2026-08-22'),
    tn('no-dates', '', ''),
    tn('over-no-dates', '', '', 'final'),
    tn('over-last-week', '2026-08-15', '2026-08-16'),
    tn('on-by-hand', '2026-01-10', '2026-01-10', 'live')
  ];
  const s = list.tnShelves(all, day('2026-08-22') + 10 * HOUR);
  assert.deepEqual(s.live.map(x => x.id), ['on-by-hand', 'on-since-20', 'on-since-21']);
  assert.deepEqual(s.upcoming.map(x => x.id), ['no-dates', 'to-come-near', 'to-come-far']);
  assert.deepEqual(s.past.map(x => x.id), ['over-last-week', 'over-at-start-of-month', 'over-last-year', 'over-no-dates']);
});

test('the shelves of nothing are empty, and an empty slot in the list is stepped over', () => {
  for (const nothing of [undefined, null, {}, 'tournaments', 3]) {
    assert.deepEqual(list.tnShelves(nothing, 0), { live: [], upcoming: [], past: [] });
  }
  const one = { id: 't_one', startDate: '2026-08-21' };
  assert.deepEqual(list.tnShelves([null, one, undefined], day('2026-08-21')), { live: [one], upcoming: [], past: [] });
});

test('hidden from the home screen is still on the list', () => {
  const hidden = { id: 't_hidden', startDate: '2026-08-21', homeHidden: true };
  assert.deepEqual(list.tnShelves([hidden], day('2026-08-21')).live, [hidden]);
  assert.deepEqual(at(day('2026-08-21'), () => tnBrowseBuckets([hidden])).active, [hidden]);
});

// ---- A board ----

test('a row’s board is V1’s: the same entries, ranked the same way', () => {
  for (const [label, tn] of ZOO) {
    assert.deepEqual(list.tnEntries(tn), tnBrowseEntries(tn), label);
    assert.deepEqual(list.tnBoards(tn), tnBrowseBoards(tn), label);
    assert.equal(list.tnRound(tn), tsheet.activeRound(tnBrowseEntries(tn), tn?.currentRound), label);
  }
});

const places = (board) => board.entries.map(e => [e.pid || e.name, e.posLabel, e.total, e.thru]);

test('the board as the list ranks it: gross, ties named, the cut and a withdrawal below', () => {
  assert.deepEqual(list.tnBoards(OPEN()).map(b => [b.division, places(b)]), [[null, [
    ['p_guest', 'T1', -3, '9'], ['u_tem', 'T1', -3, '9'], ['u_gan', '3', -1, '12'], ['u_enkh', '4', 4, 'F']
  ]]]);
  // In divisions each board starts again at 1; a line with no division stands with the men.
  assert.deepEqual(list.tnBoards(OPEN({ spDivisions: 'gender' })).map(b => [b.division, places(b)]), [
    ['male', [['p_guest', 'T1', -3, '9'], ['u_tem', 'T1', -3, '9'], ['u_gan', '3', -1, '12']]],
    ['female', [['u_enkh', '1', 4, 'F']]]
  ]);
  // The cut after round one keeps two and ties; the others keep what they were cut on.
  assert.deepEqual(places(list.tnBoards(OPEN({ cutAfterRound: 1, cutSize: 2 }))[0]), [
    ['p_guest', 'T1', -3, '9'], ['u_tem', 'T1', -3, '9'], ['u_gan', 'CUT', -1, '12'], ['u_enkh', 'CUT', 4, 'F']
  ]);
  assert.deepEqual(places(list.tnBoards(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } }))[0]), [
    ['p_guest', '1', -3, '9'], ['u_gan', '2', -1, '12'], ['u_enkh', '3', 4, 'F'], ['u_tem', 'WD', -3, '9']
  ]);
  // A team event ranks its teams, never their members.
  assert.deepEqual(places(list.tnBoards(SCRAMBLE())[0]), [
    ['u_gan+u_tem', '1', -6, 'F'], ['u_enkh+u_smith', '2', -4, '15']
  ]);
  // A sheet-era record ranks the lines it was saved with.
  assert.deepEqual(places(list.tnBoards(SHEET())[0]), [
    ['Бат Ганболд', '1', -4, 'F'], ['Дорж Тэмүүлэн', '2', 1, 'F'], ['Smith John', 'WD', null, 'WD']
  ]);
  assert.deepEqual(list.tnBoards({}), [{ division: null, entries: [] }]);
  assert.deepEqual(list.tnBoards(null), [{ division: null, entries: [] }]);
});

test('Stableford ranks points, the most first', () => {
  const tn = OPEN({ spScoring: 'stableford' });
  // Тэмүүлэн (12): 51 and 24 after nine. Ганболд (8): 46 and 28 after twelve.
  // The guest has no handicap: 39 and 18. Энхжин (20): 52.
  assert.deepEqual(places(list.tnBoards(tn)[0]), [
    ['u_tem', '1', 75, '9'], ['u_gan', '2', 74, '12'], ['p_guest', '3', 57, '9'], ['u_enkh', '4', 52, 'F']
  ]);
});

test('the round the field is in, and how many rounds there are', () => {
  assert.equal(list.tnRound(OPEN()), 2);
  assert.equal(list.tnRound(OPEN({ scores: { u_gan: { 1: card(0, 3) } } })), 1);
  // Nobody out yet: the round the record names, else the first.
  assert.equal(list.tnRound(OPEN({ scores: {}, currentRound: 2 })), 2);
  assert.equal(list.tnRound(OPEN({ scores: {} })), 1);
  assert.equal(list.tnRound(SHEET()), 2);
  assert.equal(list.tnRound(null), 1);

  assert.equal(list.tnRounds(OPEN()), 2);
  assert.equal(list.tnRounds({ rounds: '3' }), 3);
  for (const none of [{}, null, { rounds: 0 }, { rounds: 'two' }, { rounds: -1 }]) assert.equal(list.tnRounds(none), 1);
});

test('the field is counted in people: a team is not a player', () => {
  for (const [label, tn] of ZOO) {
    const teams = Object.values(tn.sp?.players || {}).filter(p => p?.kind === 'team').length;
    assert.equal(list.tnPlayerCount(tn), tnRosterCount(tn) - teams, label);
  }
  assert.equal(list.tnPlayerCount(OPEN()), 4);
  // Two teams of two: four people here, six «players» on V1's row.
  assert.equal(list.tnPlayerCount(SCRAMBLE()), 4);
  assert.equal(tnRosterCount(SCRAMBLE()), 6);
  assert.equal(list.tnPlayerCount(FOURBALL()), 4);
  // A cup counts its roster, a sheet-era record the lines it was saved with.
  assert.equal(list.tnPlayerCount(CUP_LIVE()), 4);
  assert.equal(list.tnPlayerCount(SHEET()), 3);
  assert.equal(list.tnPlayerCount({}), 0);
  assert.equal(list.tnPlayerCount(null), 0);
  // A hole in the roster (a player taken out) is not a player.
  assert.equal(list.tnPlayerCount({ sp: { players: { u1: { name: 'A B' }, u2: null } } }), 1);
});

// ---- A cup ----

const sessionLabel = (s) => {
  if (!s) return '';
  if (s.playoff) return ['Playoff', s.format].filter(Boolean).join(' — ');
  return [s.day ? `Day ${s.day}` : '', s.format].filter(Boolean).join(' — ');
};

test('match play in one reading is V1’s: the points, the matches under way, the session', () => {
  for (const [label, tn] of ZOO) {
    const v1 = stripSummary(tn);
    const mine = list.cupSummary(tn);
    if (!v1) { assert.equal(mine, null, label); continue; }
    assert.equal(mine.liveCount, v1.liveCount, label);
    assert.equal(mine.singles, !!v1.singles, label);
    // V1 hands the session back in words; here it is the session, and the words are the screen's.
    assert.equal(sessionLabel(mine.session), v1.session, label);
    assert.deepEqual(mine.session, tn.mp && !mine.singles ? v1CurrentSession(tn.mp) : null, label);
    if (v1.singles) { assert.deepEqual(Object.keys(mine).sort(), ['liveCount', 'session', 'singles'], label); continue; }
    assert.deepEqual(mine.a, v1.a, label);
    assert.deepEqual(mine.b, v1.b, label);
  }
  for (const [label, tn] of ZOO) {
    assert.deepEqual(list.currentSession(tn.mp), v1CurrentSession(tn.mp), label);
    for (const k of ['a', 'b']) {
      assert.equal(list.teamName(tn.mp, k), v1TeamName(tn.mp, k), label);
      assert.equal(list.teamShort(tn.mp, k), v1TeamShort(tn.mp, k), label);
    }
  }
  for (const n of [0, 1, 1.5, 12, 12.5, 0.5, '3', '2.5', 14.0, 1.25, 2.75]) assert.equal(list.formatPoints(n), v1FormatPoints(n), String(n));
  assert.deepEqual([8, 8.5, '8.50', 0].map(list.formatPoints), ['8', '8.5', '8.5', '0']);
});

test('the session to look at: one that is out, else the earliest still to finish, else the last', () => {
  const session = (id, dayNo, number) => ({ id, day: dayNo, number, format: 'SINGLES' });
  const match = (id, sessionId, hs = {}, more = {}) => ({ id, sessionId, holes: hs, ...more });
  const pick = (mp) => {
    assert.deepEqual(list.currentSession(mp), v1CurrentSession(mp));
    return list.currentSession(mp)?.id ?? null;
  };
  // Stored in no order at all: the day decides, and then the number within the day.
  const sessions = { late: session('late', 2, 1), noon: session('noon', 1, 2), early: session('early', 1, 1) };
  assert.equal(pick({ sessions, matches: { m1: match('m1', 'late'), m2: match('m2', 'noon'), m3: match('m3', 'early') } }), 'early');
  // A match out there outranks an earlier session that has one still to start…
  assert.equal(pick({ sessions, matches: { m1: match('m1', 'early'), m2: match('m2', 'noon', holes('a')) } }), 'noon');
  // …and so does play that was stopped for a while.
  assert.equal(pick({
    sessions, matches: { m1: match('m1', 'early'), m2: match('m2', 'late', holes('a'), { stateOverride: 'SUSPENDED' }) }
  }), 'late');
  // The morning is done: the next one with a match still to finish.
  assert.equal(pick({ sessions, matches: { m1: match('m1', 'early', wonBy('a')), m2: match('m2', 'noon'), m3: match('m3', 'late') } }), 'noon');
  // A session with nothing drawn in it is not waited for.
  assert.equal(pick({ sessions, matches: { m1: match('m1', 'early', wonBy('a')), m3: match('m3', 'late') } }), 'late');
  // Everything played — or nothing drawn at all: the last.
  assert.equal(pick({ sessions, matches: { m1: match('m1', 'early', wonBy('a')), m2: match('m2', 'noon', wonBy('b')) } }), 'late');
  assert.equal(pick({ sessions, matches: {} }), 'late');
  assert.equal(pick({ sessions: {} }), null);
  assert.equal(pick(null), null);
});

test('a row reads its matches where V1’s does, and its board everywhere else', () => {
  for (const [label, tn] of ZOO) {
    const v1 = isMatchPlay(tn) ? stripSummary(tn) : null;
    assert.equal(!!list.tnCup(tn), !!v1, label);
    assert.deepEqual(list.tnCup(tn), v1 ? list.cupSummary(tn) : null, label);
  }
  assert.equal(list.tnCup(null), null);
});

test('a cup: the short names, the points, what is out and the session to look at', () => {
  assert.deepEqual(list.cupSummary(CUP_LIVE()), {
    singles: false,
    a: { name: 'ALTAI', points: 1.5, color: '#112233' },
    b: { name: 'Wellcom', points: 0.5, color: '#B45A1B' },
    liveCount: 1,
    session: SESSIONS().s2
  });
  // Nobody out: the earliest session with a match still to finish.
  assert.equal(list.cupSummary(CUP_BETWEEN()).session.id, 's2');
  assert.equal(list.cupSummary(CUP_BETWEEN()).liveCount, 0);
  // Stopped for a while is not «under way», but it is still the session to look at.
  assert.equal(list.cupSummary(CUP_STOPPED()).liveCount, 0);
  assert.equal(list.cupSummary(CUP_STOPPED()).session.id, 's2');
  // Everything played: the last one.
  assert.equal(list.cupSummary(CUP_OVER()).session.id, 's3');
  assert.deepEqual([list.cupSummary(CUP_OVER()).a.points, list.cupSummary(CUP_OVER()).b.points], [1.5, 2.5]);
  // A playoff pays no point, and it is the session while it is played and after.
  assert.equal(list.cupSummary(CUP_PLAYING_OFF()).session.id, 'sPo');
  assert.equal(list.cupSummary(CUP_PLAYING_OFF()).liveCount, 1);
  assert.deepEqual([list.cupSummary(CUP_PLAYED_OFF()).a.points, list.cupSummary(CUP_PLAYED_OFF()).b.points], [1.5, 1.5]);
  // Nothing filled in: the stand-in names and the club's two colours, and no session.
  assert.deepEqual(list.cupSummary(CUP_BARE()), {
    singles: false,
    a: { name: 'Team A', points: 1, color: '#3D5A99' },
    b: { name: 'Team B', points: 0, color: '#B45A1B' },
    liveCount: 0,
    session: null
  });
  // A record stored as «match» with teams is a cup all the same.
  assert.equal(list.cupSummary(CUP_OLD()).singles, false);
  // A draw of singles has no team score.
  assert.deepEqual(list.cupSummary(DRAW()), { singles: true, liveCount: 1, session: null });
  // Nothing drawn, or not match play at all: nothing to read.
  assert.equal(list.cupSummary(CUP_EMPTY()), null);
  assert.equal(list.cupSummary(OPEN()), null);
  assert.equal(list.cupSummary(null), null);
  assert.equal(list.currentSession(null), null);
  assert.equal(list.currentSession({ sessions: {} }), null);
});

// ---- Who leads, who won ----

// V1's row, built from what the shared rule hands back: the same marks, in
// the same order. Only the spacing between them is not compared.
const tight = (html) => html.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();
function rowOf(tn, state, viewer) {
  const r = list.tnResult(tn, state);
  if (!r) return '';
  const cap = `<span class="tn-cap">${state === 'final' ? t('tnWinner') : t('tnLeading')}</span>`;
  const dash = (mark) => `<span class="tn-br-dash">${mark}</span>`;
  if (r.kind === 'cup') {
    // V1 marks the side with more points; `ahead` is checked on its own below.
    const side = (txt, x, win) =>
      `<span class="tn-br-side${win ? ' tn-br-win' : ''}" style="border-bottom:2px solid ${x.color};">${esc(txt)}</span>`;
    return `<div class="tn-br-result">${cap}${side(`${r.a.name} ${r.a.points}`, r.a, r.a.points > r.b.points)}${dash('–')}`
      + `${side(`${r.b.points} ${r.b.name}`, r.b, r.b.points > r.a.points)}</div>`;
  }
  const tag = (d) => (d ? `<span class="tn-div-chip">${d === 'female' ? t('tnDivShortFemale') : t('tnDivShortMale')}</span>` : '');
  const names = (won) => (won.length <= 2
    ? won.map(e => `<span class="tn-br-name${list.isMine(e, viewer) ? ' tn-br-me' : ''}">${esc(e.name || '')}</span>`).join(dash('·'))
    : `<span class="tn-br-name">${won.length} ${t('tnPlayers')} ${t('tnTied')}</span>`);
  const seg = (s) => `${tag(s.division)}${names(s.won)}`
    + `<span class="tn-sc tn-sc-${list.scoreTone(s.total, r.points)}">${list.scoreText(s.total, r.points)}</span>`;
  return `<div class="tn-br-result">${cap}${r.segments.map(seg).join(dash('·'))}</div>`;
}

test('a row’s one line is V1’s, for every record, state and reader', () => {
  let rows = 0;
  for (const [label, tn] of ZOO) {
    for (const state of ['live', 'final', 'upcoming']) {
      for (const viewer of [null, GAN, TEM, ENKH, SMITH, NOBODY]) {
        const v1 = as(viewer, () => tnBrowseResultHTML(tn, state));
        assert.equal(rowOf(tn, state, viewer), tight(v1), `${label}, ${state}, read by ${viewer?.name || 'nobody'}`);
        if (v1) rows += 1;
      }
    }
  }
  assert.ok(rows > 200, `only ${rows} rows had a line to compare`);
});

const wonNames = (r) => r.segments.map(s => [s.division, s.won.map(e => e.name), s.total]);

test('who leads a board, and who won it', () => {
  // Two level in front: both are named.
  const live = list.tnResult(OPEN(), 'live');
  assert.equal(live.kind, 'board');
  assert.equal(live.points, false);
  assert.deepEqual(wonNames(live), [[null, ['John Smith', 'Тэмүүлэн Дорж'], -3]]);
  // Every card in: one winner.
  assert.deepEqual(wonNames(list.tnResult(OPEN({ scores: ALL_IN() }), 'final')), [[null, ['Ганболд Бат'], -5]]);
  // Three level: all three are handed back, for the screen to count.
  const three = ZOO.find(([label]) => label === 'three level in front')[1];
  assert.deepEqual(list.tnResult(three, 'final').segments.map(s => [s.won.length, s.total]), [[3, -1]]);
  // In divisions: each one's own, the men first.
  assert.deepEqual(wonNames(list.tnResult(OPEN({ spDivisions: 'gender' }), 'live')), [
    ['male', ['John Smith', 'Тэмүүлэн Дорж'], -3], ['female', ['Энхжин Сараа'], 4]
  ]);
  // Stableford: the total is points.
  const pts = list.tnResult(OPEN({ spScoring: 'stableford' }), 'live');
  assert.equal(pts.points, true);
  assert.deepEqual(wonNames(pts), [[null, ['Тэмүүлэн Дорж'], 75]]);
  // A withdrawal leads nothing, and neither does a line that was cut.
  assert.deepEqual(wonNames(list.tnResult(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } }), 'live')),
    [[null, ['John Smith'], -3]]);
  // A team event names the team.
  assert.deepEqual(wonNames(list.tnResult(SCRAMBLE(), 'final')), [[null, ['Ганболд / Тэмүүлэн'], -6]]);
  assert.deepEqual(wonNames(list.tnResult(SHEET(), 'final')), [[null, ['Бат Ганболд'], -4]]);
});

test('nothing to name: still to come, nobody with a score, a draw of singles', () => {
  for (const [label, tn] of ZOO) assert.equal(list.tnResult(tn, 'upcoming'), null, label);
  assert.equal(list.tnResult(OPEN({ scores: {} }), 'live'), null);
  assert.equal(list.tnResult(SHEET({ entries: [] }), 'final'), null);
  assert.equal(list.tnResult(DRAW(), 'live'), null);
  assert.equal(list.tnResult(CUP_EMPTY(), 'live'), null);
  assert.equal(list.tnResult({}, 'final'), null);
  assert.equal(list.tnResult(null, 'live'), null);
});

test('a cup’s line: the two teams, and which is ahead', () => {
  assert.deepEqual(list.tnResult(CUP_LIVE(), 'live'), {
    kind: 'cup',
    a: { name: 'ALTAI', points: 1.5, color: '#112233' },
    b: { name: 'Wellcom', points: 0.5, color: '#B45A1B' },
    ahead: 'a'
  });
  assert.equal(list.tnResult(CUP_OVER(), 'final').ahead, 'b');
  assert.equal(list.tnResult(CUP_BETWEEN(), 'live').ahead, null);
  assert.equal(list.tnResult(CUP_LEVEL(), 'final').ahead, null);
  // Wherever the points differ, the side ahead is the one V1's row marks.
  for (const [label, tn] of ZOO) {
    const r = list.tnResult(tn, 'final');
    if (r?.kind !== 'cup' || r.a.points === r.b.points) continue;
    assert.equal(r.ahead, r.a.points > r.b.points ? 'a' : 'b', label);
  }
});

test('parting from V1: a cup settled by its playoff names the playoff’s winner', () => {
  const settled = list.tnResult(CUP_PLAYED_OFF(), 'final');
  // The points stay level, for a playoff pays none…
  assert.deepEqual([settled.a.points, settled.b.points], [1.5, 1.5]);
  // …and the cup is Wellcom's.
  assert.equal(settled.ahead, 'b');
  // V1's row compares the points alone, and marks neither side.
  assert.ok(!tnBrowseResultHTML(CUP_PLAYED_OFF(), 'final').includes('tn-br-win'));
  // While the playoff is still out, nobody is ahead here either.
  assert.equal(list.tnResult(CUP_PLAYING_OFF(), 'live').ahead, null);
});

// ---- The member's own line ----

test('whose line it is: V1’s answer wherever an id or a bare name decides it', () => {
  const team = { userId: null, memberIds: ['u_gan', 'u_tem'], name: 'Ганболд / Тэмүүлэн' };
  const cases = [
    [{ userId: 'u_gan', name: 'Ганболд Бат' }, GAN, true],
    [{ userId: 'u_gan', name: 'Written Otherwise' }, GAN, true],      // the id, whatever the card says
    [{ userId: 'u_gan', name: 'Ганболд Бат' }, TEM, false],
    [team, GAN, true],
    [team, TEM, true],
    [team, ENKH, false],
    [{ userId: null, name: 'John Smith' }, SMITH, true],              // typed in by hand: the name is all there is
    [{ userId: null, name: 'John Smith' }, GAN, false],
    [{ name: 'Бат Ганболд' }, GAN, true],                             // a sheet's line, the words the other way round
    [{ name: 'Бат Ганболт' }, GAN, true],                             // …and one letter off
    [{ name: 'Бат Гамболт' }, GAN, false],                            // two letters off is somebody else
    [{ name: 'Ганболд' }, GAN, false],                                // one word is nobody
    [{ name: '' }, GAN, false],
    [{}, GAN, false]
  ];
  for (const [entry, viewer, mine] of cases) {
    const label = `${JSON.stringify(entry)} read by ${viewer.name}`;
    assert.equal(as(viewer, () => tnIsMe(entry)), mine, `V1: ${label}`);
    assert.equal(list.isMine(entry, viewer), mine, label);
    // The spellings worked out once and handed in read the same.
    assert.equal(list.isMine(entry, viewer, tsheet.userNameKeys(viewer)), mine, label);
  }
  // Nobody signed in, or nothing to look at.
  assert.equal(list.isMine({ userId: 'u_gan', name: 'Ганболд Бат' }, null), false);
  assert.equal(list.isMine({ name: 'Ганболд Бат' }, undefined), false);
  assert.equal(list.isMine({ name: 'Ганболд Бат' }, { name: 'Ганболд Бат' }), false);
  assert.equal(list.isMine(null, GAN), false);
});

test('parting from V1: a line that carries an id is never told by its name', () => {
  // Another member's line, and their name is made of the same words.
  const line = { userId: 'u_gan', name: 'Ганболд Бат' };
  assert.equal(as(NAMESAKE, () => tnIsMe(line)), true);
  assert.equal(list.isMine(line, NAMESAKE), false);
  // A team the member is not in, however it is named.
  const team = { userId: null, memberIds: ['u_tem', 'u_enkh'], name: 'Бат Ганболд' };
  assert.equal(as(GAN, () => tnIsMe(team)), true);
  assert.equal(list.isMine(team, GAN), false);
  assert.equal(list.isMine({ userId: null, memberIds: [], name: 'Бат Ганболд' }, GAN), false);
  // Where no id was ever kept, the name is still all there is: both say yes.
  assert.equal(as(NAMESAKE, () => tnIsMe({ name: 'Ганболд Бат' })), true);
  assert.equal(list.isMine({ name: 'Ганболд Бат' }, NAMESAKE), true);

  // So on a row that names the winner, V1 marks it as this reader's own…
  const won = OPEN({ scores: ALL_IN() });
  assert.ok(as(NAMESAKE, () => tnBrowseResultHTML(won, 'final')).includes('tn-br-me'));
  assert.ok(as(GAN, () => tnBrowseResultHTML(won, 'final')).includes('tn-br-me'));
  // …and here it is only the winner's.
  const [winner] = list.tnResult(won, 'final').segments[0].won;
  assert.equal(list.isMine(winner, NAMESAKE), false);
  assert.equal(list.isMine(winner, GAN), true);
  assert.equal(list.tnMine(won, NAMESAKE), null);
});

// The first line V1's tnIsMe marks on V1's own boards, with the board it
// stands on — where V1's row reads a board at all (tnBrowseResultHTML).
function v1Mine(tn) {
  if (isMatchPlay(tn) && stripSummary(tn)) return null;
  for (const b of tnBrowseBoards(tn)) {
    const e = b.entries.find(tnIsMe);
    if (e) return { ...e, division: b.division };
  }
  return null;
}

test('the member’s own line is the one V1 marks, with the place the list gives it', () => {
  for (const [label, tn] of ZOO) {
    for (const viewer of [GAN, TEM, ENKH, SMITH, NOBODY]) {
      assert.deepEqual(list.tnMine(tn, viewer), as(viewer, () => v1Mine(tn)), `${label}, read by ${viewer.name}`);
    }
    assert.equal(list.tnMine(tn, null), null, label);
    assert.equal(list.tnMine(tn, {}), null, label);
  }
});

const mineOf = (tn, viewer) => {
  const e = list.tnMine(tn, viewer);
  return e && [e.pid || e.name, e.rank, e.posLabel, e.total, e.thru, e.division];
};

test('the member’s own line: place, total, how far round, and the division', () => {
  assert.deepEqual(mineOf(OPEN(), GAN), ['u_gan', 3, '3', -1, '12', null]);
  assert.deepEqual(mineOf(OPEN(), TEM), ['u_tem', 1, 'T1', -3, '9', null]);
  assert.deepEqual(mineOf(OPEN(), ENKH), ['u_enkh', 4, '4', 4, 'F', null]);
  // A member whose name a hand-typed line carries: that line has no id, so it is read as theirs.
  assert.deepEqual(mineOf(OPEN(), SMITH), ['p_guest', 1, 'T1', -3, '9', null]);
  assert.equal(mineOf(OPEN(), NOBODY), null);
  // In divisions: the place on their own board.
  assert.deepEqual(mineOf(OPEN({ spDivisions: 'gender' }), ENKH), ['u_enkh', 1, '1', 4, 'F', 'female']);
  assert.deepEqual(mineOf(OPEN({ spDivisions: 'gender' }), GAN), ['u_gan', 3, '3', -1, '12', 'male']);
  // Cut, or withdrawn: the line is still theirs, with no place.
  assert.deepEqual(mineOf(OPEN({ cutAfterRound: 1, cutSize: 2 }), GAN), ['u_gan', Infinity, 'CUT', -1, '12', null]);
  assert.deepEqual(mineOf(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } }), TEM), ['u_tem', Infinity, 'WD', -3, '9', null]);
  // Not out yet: on the board with nothing against the name.
  assert.deepEqual(mineOf(OPEN({ scores: {} }), GAN), ['u_gan', Infinity, '–', null, '', null]);
  // A team event: the team's line is each member's.
  assert.deepEqual(mineOf(SCRAMBLE(), TEM), ['u_gan+u_tem', 1, '1', -6, 'F', null]);
  assert.deepEqual(mineOf(SCRAMBLE(), SMITH), ['u_enkh+u_smith', 2, '2', -4, '15', null]);
  assert.equal(mineOf(FOURBALL(), GAN)[0], 'u_gan+u_tem');
  // A sheet-era record: by name.
  assert.deepEqual(mineOf(SHEET(), GAN), ['Бат Ганболд', 1, '1', -4, 'F', null]);
  // Match play has no board, whoever is on the roster — and whatever cards were left on the record.
  assert.equal(list.tnMine(CUP_LIVE(), GAN), null);
  assert.equal(list.tnMine(DRAW(), GAN), null);
  assert.equal(list.tnMine({ ...CUP_LIVE(), sp: OPEN().sp }, GAN), null);
  assert.equal(list.tnResult({ ...CUP_LIVE(), sp: OPEN().sp }, 'live').kind, 'cup');
  // A stroke play record is never read as a cup for a draw somebody left on it.
  assert.deepEqual(mineOf({ ...OPEN(), mp: CUP_LIVE().mp }, GAN), ['u_gan', 3, '3', -1, '12', null]);
  assert.equal(list.tnResult({ ...OPEN(), mp: CUP_LIVE().mp }, 'live').kind, 'board');
  // Match play with nothing drawn yet reads whatever board the record holds, as V1's row does.
  const undrawn = { ...CUP_EMPTY(), course: 'sky', rounds: 2, sp: OPEN().sp };
  assert.deepEqual(mineOf(undrawn, GAN), ['u_gan', 3, '3', -1, '12', null]);
  assert.equal(list.tnResult(undrawn, 'live').kind, 'board');
  assert.equal(list.tnMine(null, GAN), null);
});

// ---- Writing a score ----

test('a total is written and coloured as V1 writes and colours it', () => {
  const tone = { 'tn-sc-none': 'none', 'tn-sc-over': 'over', 'tn-sc-under': 'under', 'tn-sc-even': 'even' };
  for (const v of [undefined, null, '', 0, '0', -2, '-2', 3, '4', 12, 0.5, -0.5, 'WD', 'E', NaN, 75]) {
    for (const points of [false, true]) {
      assert.equal(list.scoreText(v, points), tnScoreText(v, points), `${String(v)} ${points}`);
      assert.equal(list.scoreTone(v, points), tone[tnScoreClass(v, points)], `${String(v)} ${points}`);
    }
    assert.equal(list.scoreText(v), tnScoreText(v), String(v));
    assert.equal(list.scoreTone(v), tone[tnScoreClass(v)], String(v));
  }
  assert.deepEqual([0, -2, 3, null, 'WD'].map(v => list.scoreText(v)), ['E', '−2', '+3', '–', 'WD']);
  assert.deepEqual([0, -2, 3, null, 'WD'].map(v => list.scoreTone(v)), ['even', 'under', 'over', 'none', 'none']);
  // Points are the number as it is, in plain ink: a bigger one is the better one and none is «under».
  assert.deepEqual([75, 0, null].map(v => list.scoreText(v, true)), ['75', '0', '–']);
  assert.deepEqual([75, 0, null].map(v => list.scoreTone(v, true)), ['over', 'over', 'none']);
});
