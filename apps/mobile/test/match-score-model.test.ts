import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Tournament } from '../src/data/tournaments.ts';
import { getLang, setLang, t } from '../src/i18n/index.ts';
import type { MatchRow, RowSide } from '../src/play/match-model.ts';
import type { PageViewer } from '../src/play/tournament-model.ts';
import {
  matchReading, matchScorePage, pressOf,
  type LockedPage, type MatchScorePage, type OpenPage, type Press, type RequestBand, type StripCell,
} from '../src/score/match-score-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const MIN = 60000;

// The members who read the page: the four of the design's match — Тэмүүлэн, who entered its holes, and Ганзориг for
// ALTAI, Номин and Билгүүн for WELLCOM —, a scorer a match names, a member who is in none, and two officials.
const TEM = { id: 'u_tem', firstName: 'Тэмүүлэн', lastName: 'Бат', name: 'Бат Тэмүүлэн' };
const GZ = { id: 'u_gz', firstName: 'Ганзориг', lastName: 'Дорж', name: 'Дорж Ганзориг' };
const NOM = { id: 'u_nom', firstName: 'Номин', lastName: 'Эрдэнэ', name: 'Эрдэнэ Номин' };
const SCORER = { id: 'u_sc', firstName: 'Сараа', lastName: 'Энх', name: 'Энх Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };
const ADMIN = { id: 'u_adm', firstName: 'Админ', lastName: 'Клуб', role: 'admin' };
const MARSHAL = { id: 'u_mar', firstName: 'Маршал', lastName: 'Клуб', role: 'marshal' };

// A match as its holes decide it: one side takes the first ten of eighteen, 10 & 8; or every hole is shared, and so is the point.
const TAKEN = (side: 'a' | 'b') => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, side]));
const SHARED = () => Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'h']));
// Who entered the holes as far as `upto`.
const enteredBy = (who: string, upto: number) => Object.fromEntries(Array.from({ length: upto }, (_, i) => [i + 1, { by: who }]));

type Mp = NonNullable<Tournament['mp']>;
type Rec = Record<string, unknown>;

// Sky Resort, as the registry holds it:
//   hole  1  2  3  4  5  6  7  8  9 | 10 11 12 13 14 15 16 17 18
//   par   5  4  4  3  5  4  4  3  4 |  4  4  5  3  4  4  4  3  5
//   SI    5  3  9 11  7 15 13 17  1 | 18 10  2 12 16  4  6 14  8
//
// M Cup 2026 there, 15 and 16 May, twelve a side — the match the design draws. The morning's six foursomes are in:
// three to ALTAI, two to WELLCOM, one shared — 3.5 – 2.5. The afternoon's four-balls: five are out and the sixth is
// still to tee off. №7 went off at 13:00: Тэмүүлэн and Ганзориг for ALTAI, Номин and Билгүүн for WELLCOM. Eleven holes
// are in, all entered by Тэмүүлэн — ALTAI took the 1st, the 3rd and the 7th, WELLCOM the 6th, the rest were shared:
// ALTAI 2 UP — and Номин asks for the 9th, entered as shared, to be WELLCOM's.
const others = (team: 'a' | 'b') => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [
  `p_${team}${i + 3}`, { name: `${team === 'a' ? 'Алтай' : 'Вэлком'} ${i + 3}`, teamId: team },
]));
const pair = (team: 'a' | 'b', first: number) => [`p_${team}${first}`, `p_${team}${first + 1}`];
const FOUR = { a: ['u_tem', 'u_gz'], b: ['u_nom', 'u_bil'] };
const D1 = day('2026-05-15');
const ASKED_AT = D1 + 15 * HOUR;
/** `m7`: what a test puts onto the design's match; `mp`: onto the cup. */
const CUP = ({ m7 = {}, mp = {}, ...extra }: { m7?: Rec; mp?: Rec; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_cup', name: 'M Cup 2026', format: 'ryder', course: 'sky', venue: 'Sky Resort Golf Club', startDate: '2026-05-15', endDate: '2026-05-16',
  ...extra,
  mp: {
    teams: { a: { name: 'Altai Eagles', short: 'ALTAI' }, b: { name: 'Wellcom Diesels', short: 'WELLCOM' } },
    roster: {
      u_tem: { name: 'Тэмүүлэн', userId: 'u_tem', teamId: 'a' }, u_gz: { name: 'Ганзориг', userId: 'u_gz', teamId: 'a' }, ...others('a'),
      u_nom: { name: 'Номин', userId: 'u_nom', teamId: 'b' }, u_bil: { name: 'Билгүүн', userId: 'u_bil', teamId: 'b' }, ...others('b'),
    },
    sessions: {
      s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
      s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
    },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, teeTime: '08:00', players: FOUR, holes: TAKEN('a'), holeMeta: enteredBy('u_tem', 10) },
      m2: { id: 'm2', sessionId: 's1', number: 2, teeTime: '08:10', players: { a: pair('a', 3), b: pair('b', 3) }, holes: TAKEN('a') },
      m3: { id: 'm3', sessionId: 's1', number: 3, teeTime: '08:20', players: { a: pair('a', 5), b: pair('b', 5) }, holes: TAKEN('a') },
      m4: { id: 'm4', sessionId: 's1', number: 4, teeTime: '08:30', players: { a: pair('a', 7), b: pair('b', 7) }, holes: TAKEN('b') },
      m5: { id: 'm5', sessionId: 's1', number: 5, teeTime: '08:40', players: { a: pair('a', 9), b: pair('b', 9) }, holes: TAKEN('b') },
      m6: { id: 'm6', sessionId: 's1', number: 6, teeTime: '08:50', players: { a: pair('a', 11), b: pair('b', 11) }, holes: SHARED() },
      m7: {
        id: 'm7', sessionId: 's2', number: 7, teeTime: '13:00', players: FOUR,
        holes: { 1: 'a', 2: 'h', 3: 'a', 4: 'h', 5: 'h', 6: 'b', 7: 'a', 8: 'h', 9: 'h', 10: 'h', 11: 'h' },
        holeMeta: enteredBy('u_tem', 11),
        pending: { 9: { value: 'b', by: 'u_nom', byName: 'Номин', at: ASKED_AT } },
        ...m7,
      },
      m8: { id: 'm8', sessionId: 's2', number: 8, teeTime: '13:10', players: { a: pair('a', 3), b: pair('b', 3) }, holes: { 1: 'b', 2: 'h', 3: 'h' } },
      m9: { id: 'm9', sessionId: 's2', number: 9, teeTime: '13:20', players: { a: pair('a', 5), b: pair('b', 5) }, holes: { 1: 'h', 2: 'h' } },
      m10: { id: 'm10', sessionId: 's2', number: 10, teeTime: '13:30', players: { a: pair('a', 7), b: pair('b', 7) }, holes: { 1: 'a', 2: 'a' } },
      m11: { id: 'm11', sessionId: 's2', number: 11, teeTime: '13:40', players: { a: pair('a', 9), b: pair('b', 9) }, holes: { 1: 'h' } },
      m12: { id: 'm12', sessionId: 's2', number: 12, teeTime: '13:50', players: { a: pair('a', 11), b: pair('b', 11) }, scorerIds: { u_sc: true } },
    },
    ...mp,
  } as Mp,
});
// The first day, half past three: №7 is on its 12th.
const NOW = D1 + 15 * HOUR + 30 * MIN;
// The eleven holes of the design's match.
const HOLES_7 = (CUP().mp!.matches as Record<string, { holes: Record<number, string> }>).m7.holes;
/** The design's match with nothing waiting on it. */
const QUIET = (m7: Rec = {}) => CUP({ m7: { pending: null, ...m7 } });

// A draw of one against one, with no teams and no sessions, played off handicap on the same course: Тэмүүлэн, off 8,
// gives Номин, off 15, seven strokes — on the holes whose stroke index is 7 or under: the 1st, 2nd, 5th, 9th, 12th,
// 15th and 16th. Four holes are in, each entered by the player who took it.
const DRAW = ({ d1 = {}, roster = {}, ...extra }: { d1?: Rec; roster?: Rec; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', course: 'sky', startDate: '2026-05-15', endDate: '2026-05-16',
  ...extra,
  mp: {
    roster: {
      u_tem: { name: 'Б. Тэмүүлэн', userId: 'u_tem', hcp: 8 }, u_nom: { name: 'Э. Номин', userId: 'u_nom', hcp: 15 },
      p_3: { name: 'Д. Энхжин', hcp: 10 }, p_4: { name: 'Ж. Маргад' },
      ...roster,
    },
    matches: {
      d1: {
        id: 'd1', number: 1, teeTime: '08:00', players: { a: ['u_tem'], b: ['u_nom'] }, holes: { 1: 'a', 2: 'a', 3: 'h', 4: 'b' },
        holeMeta: { 1: { by: 'u_tem' }, 2: { by: 'u_tem' }, 3: { by: 'u_tem' }, 4: { by: 'u_nom' } },
        ...d1,
      },
      d2: { id: 'd2', number: 2, teeTime: '08:10', players: { a: ['p_3'], b: ['p_4'] }, holes: TAKEN('b') },
      d3: { id: 'd3', number: 3, players: { a: ['u_tem'], b: ['p_3'] } },
    },
  } as Mp,
});
const MORNING = D1 + 9 * HOUR;

// A cup level after its two singles, and the playoff that settles it: a foursome over three holes — the 1st, the 8th
// and the 9th — and then the same three again, one at a time, until one is won.
const PLAYOFF = (holes: Record<number, string>, more: Rec = {}): Tournament => CUP({
  mp: {
    sessions: {
      s1: { id: 's1', day: 1, number: 1, format: 'SINGLES', startTime: '08:00' },
      sp: { id: 'sp', day: 1, number: 2, format: 'FOURSOMES', startTime: '15:00', playoff: true, holeList: [1, 8, 9] },
    },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, teeTime: '08:00', players: { a: ['u_tem'], b: ['u_nom'] }, holes: TAKEN('a') },
      m2: { id: 'm2', sessionId: 's1', number: 2, teeTime: '08:10', players: { a: ['u_gz'], b: ['u_bil'] }, holes: TAKEN('b') },
      mp1: { id: 'mp1', sessionId: 'sp', number: 1, teeTime: '15:00', playoff: true, totalHoles: 3, holeList: [1, 8, 9], players: FOUR, holes, ...more },
    },
  },
});

const reading = (tn: Tournament, matchId: string, viewer: PageViewer, { hole = null, now = NOW }: { hole?: number | null; now?: number } = {}) => {
  const out = matchReading(tn, { viewer, matchId, hole, now });
  assert.ok(out, `the tournament has the match ${matchId}`);
  return out;
};
const pageOf = (tn: Tournament, matchId: string, viewer: PageViewer, at: { hole?: number | null; now?: number } = {}): MatchScorePage =>
  matchScorePage(tn, reading(tn, matchId, viewer, at), { viewer, now: at.now ?? NOW, t, lang: getLang() });
/** The page of one who may enter the match's holes now. */
const open = (tn: Tournament, matchId: string, viewer: PageViewer, at: { hole?: number | null; now?: number } = {}): OpenPage => {
  const p = pageOf(tn, matchId, viewer, at);
  assert.equal(p.state, 'open');
  return p as OpenPage;
};
const inEnglish = (check: () => void) => {
  setLang('en');
  try { check(); } finally { setLang('mn'); }
};

// A side on one line: its names — the reader's own marked —, «+» for the side that took the match and «−» for the
// one that lost it, and in brackets what stands under the names.
const sideLine = (side: RowSide) => [
  side.names.map(n => `${n.text}${n.you ? ' (ТА)' : ''}`).join(' / ') || '—',
  side.won ? ' +' : side.lost ? ' −' : '',
  side.strokes ? ` [${side.strokes}]` : '',
].join('');
// The standing on one line: the first side, what stands over the standing, the standing — with the pointer of a draw
// of singles —, what stands under it, the second side.
const standing = (p: OpenPage | LockedPage) => [
  sideLine(p.score.a), p.score.over ?? '', `${p.score.pointer === 'a' ? '◀ ' : ''}${p.score.main}${p.score.pointer === 'b' ? ' ▶' : ''}`, p.score.under ?? '', sideLine(p.score.b),
].join(' | ');
// A hole of the strip in a word: its number and its mark; «?» a change waits on it, «•» a stroke falls on it; in
// square brackets the hole on the screen; «·» before one that may not be opened.
const cell = (c: StripCell) => `${c.on ? '[' : ''}${c.opens ? '' : '·'}${c.label}${c.mark}${c.pending ? '?' : ''}${c.stroke ? '•' : ''}${c.on ? ']' : ''}`;
const strip = (p: OpenPage) => p.strip.map(row => row.map(cell).join(' '));
// The three keys: «✓» on the result the hole holds, and in brackets the stroke a side receives.
const keys = (p: OpenPage) => p.keys?.list.map(k => `${k.held ? '✓' : ''}${k.label}${k.strokes ? ` (${k.strokes})` : ''}`) ?? null;
const band = (b: RequestBand) => [b.title, b.line, b.can ?? 'read', b.note ?? ''].join(' | ');
const rowLine = (r: MatchRow) => [
  `${r.mine ? '★ ' : ''}${sideLine(r.a)}`, r.top, `${r.team ? `${r.team} ` : ''}${r.main}`, sideLine(r.b),
].join(' | ');

// ---- The design's own match ----

test('the design’s own match: the head, the standing, the change that waits, the holes, the three keys and the cup along the edge', () => {
  const p = open(CUP(), 'm7', TEM);
  assert.deepEqual([p.name, p.where, p.count, p.title, p.facts], ['M Cup 2026', '7-р матч', '12 / 18', '12-р нүх', 'FOUR-BALL · 13:00 · Пар 5 · SI 2']);
  // Nothing stands under a side's names in a match that is not played off handicap.
  assert.deepEqual([p.score.a.strokes, p.score.b.strokes], [null, null]);
  assert.deepEqual(p.score.teams, { a: 'ALTAI', b: 'WELLCOM' });
  assert.equal(standing(p), 'Тэмүүлэн (ТА) / Ганзориг | ALTAI | 2 UP | THRU 11 | Номин / Билгүүн');
  assert.equal(p.score.spoken, 'Тэмүүлэн, Ганзориг – Номин, Билгүүн, ALTAI 2 UP, THRU 11');

  // Тэмүүлэн entered the 9th: the change Номин asks for is theirs to approve or to refuse.
  assert.deepEqual(p.requests, [{
    key: '9:b:u_nom', hole: 9, title: 'Засварын хүсэлт · Номин', line: '9-р нүх: ТЭНЦСЭН → WELLCOM', can: 'answer', note: null,
    seen: { value: 'b', by: 'u_nom' }, spoken: 'Засварын хүсэлт · Номин, 9-р нүх: ТЭНЦСЭН → WELLCOM',
  }]);

  // The 9th keeps its result while the change waits; the 12th is the hole on the screen; nothing past it opens.
  assert.deepEqual(strip(p), ['1A 2– 3A 4– 5– 6W 7A 8– 9–?', '10– 11– [12] ·13 ·14 ·15 ·16 ·17 ·18']);
  assert.equal(p.legend, 'A = ALTAI · W = WELLCOM · – = ТЭНЦСЭН');
  assert.equal(p.stripSpoken, '1 ALTAI, 2 Тэнцсэн, 3 ALTAI, 4 Тэнцсэн, 5 Тэнцсэн, 6 WELLCOM, 7 ALTAI, 8 Тэнцсэн, 9 Тэнцсэн, 10 Тэнцсэн, 11 Тэнцсэн');
  assert.deepEqual(p.strip[0][8], {
    key: '9', hole: 9, label: '9', mark: '–', won: 'h', on: false, pending: true, stroke: false, opens: true, spoken: '9-р нүх, Тэнцсэн, засвар хүлээж байна',
  });
  assert.equal(p.strip[1][2].spoken, '12-р нүх');

  assert.deepEqual(p.keys, {
    title: '12-р нүх · хэн хожсон бэ?', hint: null,
    list: [
      { value: 'a', label: 'ALTAI', strokes: null, held: false, spoken: 'ALTAI' },
      { value: 'h', label: 'ТЭНЦСЭН', strokes: null, held: false, spoken: 'ТЭНЦСЭН' },
      { value: 'b', label: 'WELLCOM', strokes: null, held: false, spoken: 'WELLCOM' },
    ],
  });
  assert.equal(p.done, null);
  assert.deepEqual([p.hole, p.thru, p.stepped, p.suspended], [12, 11, false, false]);
  assert.deepEqual(p.can, { undo: true, pause: 'suspend' });
  assert.equal(p.marker, 'Маркер: матчийн тоглогчид');
  assert.deepEqual(p.edge, { title: 'Самбар', text: 'ALTAI 3.5 – 2.5 WELLCOM · 5 матч шууд' });
});

test('the matches behind the edge: a shelf for what each is doing, the session over its matches, the reader’s own among them', () => {
  const m = open(CUP(), 'm7', TEM).matches;
  assert.equal(m.hint, 'ALTAI 3.5 – 2.5 WELLCOM');
  assert.deepEqual(m.shelves.map(s => [s.key, s.mark, s.count, s.groups.map(g => [g.label, g.matches.length])]), [
    ['LIVE', 'Шууд', '5 матч', [['1 дэх өдөр — FOUR-BALL', 5]]],
    ['UPCOMING', 'Удахгүй', '1 матч', [['1 дэх өдөр — FOUR-BALL', 1]]],
    ['COMPLETED', 'Дууссан', '6 матч', [['1 дэх өдөр — FOURSOMES', 6]]],
  ]);
  const rows = (state: string) => m.shelves.find(s => s.key === state)!.groups.flatMap(g => g.matches.map(rowLine));
  // The reader's own match stands first among those out; the others as they were drawn.
  assert.deepEqual(rows('LIVE'), [
    '★ Тэмүүлэн (ТА) / Ганзориг | №7 · THRU 11 | ALTAI 2 UP | Номин / Билгүүн',
    'Алтай 3 / Алтай 4 | №8 · THRU 3 | WELLCOM 1 UP | Вэлком 3 / Вэлком 4',
    'Алтай 5 / Алтай 6 | №9 · THRU 2 | AS | Вэлком 5 / Вэлком 6',
    'Алтай 7 / Алтай 8 | №10 · THRU 2 | ALTAI 2 UP | Вэлком 7 / Вэлком 8',
    'Алтай 9 / Алтай 10 | №11 · THRU 1 | AS | Вэлком 9 / Вэлком 10',
  ]);
  assert.deepEqual(rows('UPCOMING'), ['Алтай 11 / Алтай 12 | №12 · Tee time | 13:50 | Вэлком 11 / Вэлком 12']);
  assert.deepEqual(rows('COMPLETED').slice(0, 2), [
    '★ Тэмүүлэн (ТА) / Ганзориг + | №1 | ALTAI 10 & 8 | Номин / Билгүүн −',
    'Алтай 3 / Алтай 4 + | №2 | ALTAI 10 & 8 | Вэлком 3 / Вэлком 4 −',
  ]);
  assert.equal(rows('COMPLETED')[5], 'Алтай 11 / Алтай 12 | №6 | ТЭНЦСЭН | Вэлком 11 / Вэлком 12');
  // A row leads to the match's own page, should a screen want it to.
  assert.deepEqual(m.shelves[0].groups[0].matches[1].route, { pathname: '/play/match/[id]', params: { id: 'tn_cup', mid: 'm8' } });

  // A match that stands in no session — or in one that is no longer there — says so, in a cup laid out by session.
  const loose = CUP({ mp: { sessions: { s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' } } } });
  const done = open(loose, 'm7', TEM).matches.shelves.find(s => s.key === 'COMPLETED')!;
  assert.deepEqual(done.groups.map(g => [g.label, g.matches.length]), [['Session-гүй', 6]]);
});

// ---- Who enters a match's holes, and from when ----

test('no page for a match the tournament has not, nor for a tournament that is not match play', () => {
  assert.equal(matchReading(CUP(), { viewer: TEM, matchId: 'm_none', now: NOW }), null);
  assert.equal(matchReading(CUP(), { viewer: TEM, matchId: 'toString', now: NOW }), null);
  const stroke: Tournament = { id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', startDate: '2026-05-15', mp: CUP().mp };
  assert.equal(matchReading(stroke, { viewer: ADMIN, matchId: 'm7', now: NOW }), null);
});

test('a match is entered by its players, the scorers it names and the officials: anybody else is refused', () => {
  for (const viewer of [TEM, GZ, NOM, ADMIN, MARSHAL] as PageViewer[]) assert.equal(pageOf(CUP(), 'm7', viewer).state, 'open', viewer?.id);
  // One who plays in other matches of the cup, a scorer another match names, a member in none, nobody.
  for (const viewer of [{ id: 'p_a3' }, SCORER, NOBODY, { id: '' }, null, undefined] as PageViewer[]) {
    assert.deepEqual(pageOf(CUP(), 'm7', viewer), { state: 'refused' }, String(viewer?.id));
  }
  assert.equal(pageOf(CUP({ m7: { scorerIds: { u_sc: true } } }), 'm7', SCORER).state, 'open');
  // A player the roster keeps under an older key is told by the member's id on the entry.
  const older = CUP({ m7: { players: { a: ['p_old', 'u_gz'], b: FOUR.b } }, mp: {} });
  (older.mp!.roster as Rec).p_old = { name: 'Цэнд Болд', userId: 'u_none', teamId: 'a' };
  assert.equal(pageOf(older, 'm7', NOBODY).state, 'open');
});

test('before its tee time a match shows who plays it and when its holes open; an official does not wait', () => {
  // №12 is off at 13:50. At half past one its players, and the scorer it names, wait.
  const early = D1 + 13 * HOUR + 30 * MIN;
  for (const viewer of [{ id: 'p_a11' }, SCORER] as PageViewer[]) {
    const p = pageOf(CUP(), 'm12', viewer, { now: early });
    assert.equal(p.state, 'locked');
    const locked = p as LockedPage;
    assert.deepEqual([locked.name, locked.where, locked.words], ['M Cup 2026', '12-р матч', 'Матч эхлээгүй байна. Оноо оруулах 13:50-д нээгдэнэ.']);
  }
  assert.equal(standing(pageOf(CUP(), 'm12', { id: 'p_a11' }, { now: early }) as LockedPage),
    'Алтай 11 (ТА) / Алтай 12 | Tee time | 13:50 |  | Вэлком 11 / Вэлком 12');
  // On another day the day is said with the time.
  assert.equal((pageOf(CUP(), 'm12', SCORER, { now: D1 - 4 * HOUR }) as LockedPage).words, 'Матч эхлээгүй байна. Оноо оруулах 5-р сарын 15 · 13:50-д нээгдэнэ.');
  // From the tee time on it is open; and to an official at any time.
  assert.equal(pageOf(CUP(), 'm12', SCORER, { now: D1 + 13 * HOUR + 50 * MIN }).state, 'open');
  for (const viewer of [ADMIN, MARSHAL]) {
    const p = open(CUP(), 'm12', viewer, { now: early });
    assert.deepEqual([p.count, p.title, p.facts, p.hole, p.thru], ['1 / 18', '1-р нүх', 'FOUR-BALL · 13:50 · Пар 5 · SI 5', 1, 0]);
    assert.deepEqual(p.can, { undo: false, pause: 'suspend' });
    assert.equal(p.strip[0].map(cell).join(' '), '[1] ·2 ·3 ·4 ·5 ·6 ·7 ·8 ·9');
  }
  // A match with no tee time of its own waits for its session's start, and says that time in its head.
  const bare = CUP({ mp: {} });
  delete (bare.mp!.matches as Record<string, Rec>).m12.teeTime;
  assert.equal(pageOf(bare, 'm12', SCORER, { now: D1 + 12 * HOUR }).state, 'locked');
  assert.equal(open(bare, 'm12', SCORER, { now: D1 + 13 * HOUR }).facts, 'FOUR-BALL · 13:00 · Пар 5 · SI 5');
});

// ---- A hole stepped back to ----

test('a hole stepped back to: its own number in the head, the result it holds on its key, and how a change to it is made', () => {
  // Тэмүүлэн entered the 6th: theirs to change outright.
  const own = open(QUIET(), 'm7', TEM, { hole: 6 });
  assert.deepEqual([own.count, own.title, own.facts, own.hole, own.thru, own.stepped], ['6 / 18', '6-р нүх', 'FOUR-BALL · 13:00 · Пар 4 · SI 15', 6, 11, true]);
  assert.deepEqual([own.keys?.title, own.keys?.hint], ['6-р нүх · засаж байна', null]);
  assert.deepEqual(keys(own), ['ALTAI', 'ТЭНЦСЭН', '✓WELLCOM']);
  assert.deepEqual(strip(own), ['1A 2– 3A 4– 5– [6W] 7A 8– 9–', '10– 11– 12 ·13 ·14 ·15 ·16 ·17 ·18']);
  // The standing is the match's, not the hole's.
  assert.equal(standing(own), 'Тэмүүлэн (ТА) / Ганзориг | ALTAI | 2 UP | THRU 11 | Номин / Билгүүн');

  // Номин did not: a tap asks for Тэмүүлэн's consent, and the screen says so beforehand.
  const others = open(QUIET(), 'm7', NOM, { hole: 6 });
  assert.equal(others.keys?.hint, 'Энэ нүхийг өөр гишүүн оруулсан. Таны өөрчлөлт түүний зөвшөөрлийг хүлээнэ.');
  assert.deepEqual(keys(others), ['ALTAI', 'ТЭНЦСЭН', '✓WELLCOM']);
  // An official changes any hole outright; and so does anybody a hole nobody is named for.
  assert.equal(open(QUIET(), 'm7', MARSHAL, { hole: 6 }).keys?.hint, null);
  assert.equal(open(QUIET({ holeMeta: null }), 'm7', NOM, { hole: 6 }).keys?.hint, null);
  // The hole being played is nobody's yet.
  assert.equal(open(QUIET(), 'm7', NOM).keys?.hint, null);
});

test('only a hole that is in, or the next to play, is stepped to: asked for any other, the page follows the match', () => {
  for (const hole of [12, 13, 18, 19, 0, -1, 2.5, NaN]) {
    const p = open(QUIET(), 'm7', TEM, { hole });
    assert.deepEqual([p.hole, p.stepped, p.title, p.keys?.title], [12, false, '12-р нүх', '12-р нүх · хэн хожсон бэ?'], String(hole));
  }
  assert.deepEqual([1, 11].map(hole => open(QUIET(), 'm7', TEM, { hole }).stepped), [true, true]);
});

// ---- A change that waits ----

test('a change that waits: what its band says to whoever entered the hole, to whoever asked, to an official and to the others', () => {
  const bands = (viewer: PageViewer, tn = CUP()) => open(tn, 'm7', viewer).requests.map(band);
  assert.deepEqual(bands(TEM), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → WELLCOM | answer | ']);
  assert.deepEqual(bands(ADMIN), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → WELLCOM | answer | ']);
  assert.deepEqual(bands(MARSHAL), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → WELLCOM | answer | ']);
  // Whoever asked may take it back, and reads «Та» where their name would be.
  assert.deepEqual(bands(NOM), ['Засварын хүсэлт · Та | 9-р нүх: ТЭНЦСЭН → WELLCOM | withdraw | Зөвшөөрөл хүлээж байна']);
  // Their partner, and the other player of the side that entered it, only read it.
  assert.deepEqual(bands(GZ), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → WELLCOM | read | Хүлээгдэж байна']);
  assert.deepEqual(bands({ id: 'u_bil' }), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → WELLCOM | read | Хүлээгдэж байна']);
  assert.equal(open(CUP(), 'm7', NOM).requests[0].spoken, 'Засварын хүсэлт · Та, 9-р нүх: ТЭНЦСЭН → WELLCOM, Зөвшөөрөл хүлээж байна');

  // An official's own request is not theirs to answer either.
  const asked = CUP({ m7: { pending: { 9: { value: 'a', by: 'u_adm', byName: 'Админ Клуб', at: ASKED_AT } } } });
  assert.deepEqual(bands(ADMIN, asked), ['Засварын хүсэлт · Та | 9-р нүх: ТЭНЦСЭН → ALTAI | withdraw | Зөвшөөрөл хүлээж байна']);
  assert.deepEqual(bands(TEM, asked), ['Засварын хүсэлт · Админ Клуб | 9-р нүх: ТЭНЦСЭН → ALTAI | answer | ']);
});

test('what a change asks for: a result, a hole taken away, a hole with nothing on it yet; and one nobody is named for', () => {
  const bands = (pending: Rec) => open(CUP({ m7: { pending } }), 'm7', TEM).requests.map(band);
  const q = (value: string, by: string | null = 'u_nom', byName: string | null = 'Номин') => ({ value, ...(by ? { by } : {}), ...(byName ? { byName } : {}), at: ASKED_AT });
  // In the order of their holes, whatever order they were asked in.
  assert.deepEqual(bands({ 11: q('clear'), 6: q('h'), 1: q('b', 'u_gz', 'Ганзориг') }), [
    'Засварын хүсэлт · Ганзориг | 1-р нүх: ALTAI → WELLCOM | answer | ',
    'Засварын хүсэлт · Номин | 6-р нүх: WELLCOM → ТЭНЦСЭН | answer | ',
    'Засварын хүсэлт · Номин | 11-р нүх: ТЭНЦСЭН → арилгах | answer | ',
  ]);
  // A hole can be taken away only while it is the last one counted: an earlier one's request is only refused.
  assert.deepEqual(bands({ 9: q('clear') }), ['Засварын хүсэлт · Номин | 9-р нүх: ТЭНЦСЭН → арилгах | refuse | Матч өөрчлөгдсөн тул одоо зөвшөөрөх боломжгүй.']);
  // A request left on a hole that holds nothing: «—» where its result would be. On the next to play it can be
  // entered; further on it cannot. Nobody is named for such a hole, so it is an official's to answer.
  const ahead = open(CUP({ m7: { pending: { 12: q('a'), 14: q('b') } } }), 'm7', ADMIN).requests.map(band);
  assert.deepEqual(ahead, [
    'Засварын хүсэлт · Номин | 12-р нүх: — → ALTAI | answer | ',
    'Засварын хүсэлт · Номин | 14-р нүх: — → WELLCOM | refuse | Матч өөрчлөгдсөн тул одоо зөвшөөрөх боломжгүй.',
  ]);
  assert.deepEqual(bands({ 12: q('a') }), ['Засварын хүсэлт · Номин | 12-р нүх: — → ALTAI | read | Хүлээгдэж байна']);
  // One that names nobody is headed bare, and is nobody's own.
  assert.deepEqual(bands({ 9: q('b', null, null) }), ['Засварын хүсэлт | 9-р нүх: ТЭНЦСЭН → WELLCOM | answer | ']);
  assert.deepEqual(open(CUP({ m7: { pending: { 9: q('b', null, null) } } }), 'm7', NOM).requests.map(band),
    ['Засварын хүсэлт | 9-р нүх: ТЭНЦСЭН → WELLCOM | read | Хүлээгдэж байна']);
  // What the band's press names: the request as it is shown.
  assert.deepEqual(open(CUP({ m7: { pending: { 11: q('clear'), 9: q('b', null, null) } } }), 'm7', TEM).requests.map(r => [r.key, r.hole, r.seen]), [
    ['9:b:', 9, { value: 'b', by: null }], ['11:clear:u_nom', 11, { value: 'clear', by: 'u_nom' }],
  ]);
});

// ---- A press ----

const step = (tn: Tournament, viewer: PageViewer, press: Press, matchId = 'm7', now = NOW) => pressOf(tn, viewer, matchId, press, now);
const said = (by: string, matchId = 'm7') => ({ at: NOW, by, matchId });

test('a key: the hole’s result with who entered it; on a hole somebody else entered, a request for their consent', () => {
  // The hole being played is nobody's: whoever taps first enters it.
  assert.deepEqual(step(CUP(), TEM, { kind: 'result', hole: 12, value: 'a' }), {
    paths: { 'holes/12': 'a', 'holeMeta/12': { by: 'u_tem' } }, line: { ...said('u_tem'), hole: 12, value: 'a', prev: null },
  });
  assert.deepEqual(step(CUP(), NOM, { kind: 'result', hole: 12, value: 'h' }), {
    paths: { 'holes/12': 'h', 'holeMeta/12': { by: 'u_nom' } }, line: { ...said('u_nom'), hole: 12, value: 'h', prev: null },
  });
  // One's own hole, stepped back to, is changed outright — and so is any hole by an official, who becomes the one named for it.
  assert.deepEqual(step(CUP(), TEM, { kind: 'result', hole: 6, value: 'h' }), {
    paths: { 'holes/6': 'h', 'holeMeta/6': { by: 'u_tem' } }, line: { ...said('u_tem'), hole: 6, value: 'h', prev: 'b' },
  });
  assert.deepEqual(step(CUP(), MARSHAL, { kind: 'result', hole: 6, value: 'a' }), {
    paths: { 'holes/6': 'a', 'holeMeta/6': { by: 'u_mar' } }, line: { ...said('u_mar'), hole: 6, value: 'a', prev: 'b' },
  });
  // Somebody else's: the hole stays as it is, and the change waits — in the name the member goes by.
  assert.deepEqual(step(CUP(), NOM, { kind: 'result', hole: 6, value: 'h' }), {
    paths: { 'pending/6': { value: 'h', by: 'u_nom', byName: 'Номин Эрдэнэ', at: NOW } }, line: { ...said('u_nom'), hole: 6, action: 'propose', value: 'h' },
  });
  // A newer request takes the place of the one that waits on the hole.
  assert.deepEqual(step(CUP(), GZ, { kind: 'result', hole: 9, value: 'a' })?.paths, { 'pending/9': { value: 'a', by: 'u_gz', byName: 'Ганзориг Дорж', at: NOW } });
});

test('a key that would change nothing writes nothing; nor does one made on a hole that is no longer one to enter', () => {
  // The result the hole holds already; the request the member already has waiting.
  assert.equal(step(CUP(), TEM, { kind: 'result', hole: 6, value: 'b' }), null);
  assert.equal(step(CUP(), NOM, { kind: 'result', hole: 9, value: 'b' }), null);
  // Past the next hole to play, or none of the match's.
  for (const hole of [13, 18, 19, 0, -1, 2.5, NaN]) assert.equal(step(CUP(), TEM, { kind: 'result', hole, value: 'a' }), null, String(hole));
  // The tap was made on the 12th while it was the hole to play — and lands after another phone's entry of it: the
  // 12th is what it names still. The same result changes nothing; another is a change to somebody else's hole.
  const landed = CUP({ m7: { holes: { ...HOLES_7, 12: 'a' }, holeMeta: { ...enteredBy('u_tem', 11), 12: { by: 'u_gz' } } } });
  assert.equal(step(landed, NOM, { kind: 'result', hole: 12, value: 'a' }), null);
  assert.deepEqual(step(landed, NOM, { kind: 'result', hole: 12, value: 'b' })?.paths, { 'pending/12': { value: 'b', by: 'u_nom', byName: 'Номин Эрдэнэ', at: NOW } });
  // What is no result is not entered.
  assert.equal(step(CUP(), TEM, { kind: 'result', hole: 12, value: 'x' as 'a' }), null);
});

test('«Сүүлийн нүхийг буцаах»: the last hole counted goes, with the name of who entered it — or the request to, where that is somebody else', () => {
  assert.deepEqual(step(CUP(), TEM, { kind: 'undo', hole: 11 }), {
    paths: { 'holes/11': null, 'holeMeta/11': null }, line: { ...said('u_tem'), hole: 11, value: null, prev: 'h' },
  });
  assert.deepEqual(step(CUP(), ADMIN, { kind: 'undo', hole: 11 })?.paths, { 'holes/11': null, 'holeMeta/11': null });
  assert.deepEqual(step(CUP(), NOM, { kind: 'undo', hole: 11 }), {
    paths: { 'pending/11': { value: 'clear', by: 'u_nom', byName: 'Номин Эрдэнэ', at: NOW } }, line: { ...said('u_nom'), hole: 11, action: 'propose', value: 'clear' },
  });
  // The press names the hole that was the last on its screen: once another is, it takes nothing away.
  for (const hole of [10, 12, 1]) assert.equal(step(CUP(), TEM, { kind: 'undo', hole }), null, String(hole));
  // With no hole in there is nothing to take away.
  assert.equal(step(CUP(), ADMIN, { kind: 'undo', hole: 0 }, 'm12'), null);
});

test('an answer: approved, the hole takes the result asked for and becomes the hole of whoever asked; refused, the request alone goes', () => {
  const seen = { value: 'b', by: 'u_nom' };
  assert.deepEqual(step(CUP(), TEM, { kind: 'answer', hole: 9, approve: true, seen }), {
    paths: { 'holes/9': 'b', 'holeMeta/9': { by: 'u_nom' }, 'pending/9': null },
    line: { ...said('u_tem'), hole: 9, action: 'approve', value: 'b', proposedBy: 'u_nom' },
  });
  assert.deepEqual(step(CUP(), TEM, { kind: 'answer', hole: 9, approve: false, seen }), {
    paths: { 'pending/9': null }, line: { ...said('u_tem'), hole: 9, action: 'reject', value: 'b', proposedBy: 'u_nom' },
  });
  assert.deepEqual(step(CUP(), MARSHAL, { kind: 'answer', hole: 9, approve: true, seen })?.line, { ...said('u_mar'), hole: 9, action: 'approve', value: 'b', proposedBy: 'u_nom' });
  // The last hole, asked to be taken away: approved, it goes with the name on it.
  const clear = CUP({ m7: { pending: { 11: { value: 'clear', by: 'u_nom', byName: 'Номин', at: ASKED_AT } } } });
  assert.deepEqual(step(clear, TEM, { kind: 'answer', hole: 11, approve: true, seen: { value: 'clear', by: 'u_nom' } })?.paths,
    { 'holes/11': null, 'holeMeta/11': null, 'pending/11': null });

  // Not whoever asked, nor a player who did not enter the hole.
  for (const viewer of [NOM, GZ, { id: 'u_bil' }] as PageViewer[]) {
    for (const approve of [true, false]) assert.equal(step(CUP(), viewer, { kind: 'answer', hole: 9, approve, seen }), null, `${viewer?.id} ${approve}`);
  }
  // The band showed another request than the one that waits now — it was replaced, or it has gone: nothing is answered.
  assert.equal(step(CUP(), TEM, { kind: 'answer', hole: 9, approve: true, seen: { value: 'a', by: 'u_nom' } }), null);
  assert.equal(step(CUP(), TEM, { kind: 'answer', hole: 9, approve: true, seen: { value: 'b', by: 'u_gz' } }), null);
  assert.equal(step(QUIET(), TEM, { kind: 'answer', hole: 9, approve: false, seen }), null);
  assert.equal(step(CUP(), TEM, { kind: 'answer', hole: 8, approve: true, seen }), null);
  // A change that can no longer be entered is refused, not approved.
  const late = CUP({ m7: { pending: { 9: { value: 'clear', by: 'u_nom', byName: 'Номин', at: ASKED_AT } } } });
  assert.equal(step(late, TEM, { kind: 'answer', hole: 9, approve: true, seen: { value: 'clear', by: 'u_nom' } }), null);
  assert.deepEqual(step(late, TEM, { kind: 'answer', hole: 9, approve: false, seen: { value: 'clear', by: 'u_nom' } })?.paths, { 'pending/9': null });
});

test('«Буцааж авах»: one’s own request goes, and nobody else’s', () => {
  const seen = { value: 'b', by: 'u_nom' };
  assert.deepEqual(step(CUP(), NOM, { kind: 'withdraw', hole: 9, seen }), {
    paths: { 'pending/9': null }, line: { ...said('u_nom'), hole: 9, action: 'withdraw', value: 'b' },
  });
  for (const viewer of [TEM, GZ, ADMIN] as PageViewer[]) assert.equal(step(CUP(), viewer, { kind: 'withdraw', hole: 9, seen }), null, viewer?.id);
  assert.equal(step(CUP(), NOM, { kind: 'withdraw', hole: 9, seen: { value: 'a', by: 'u_nom' } }), null);
  assert.equal(step(QUIET(), NOM, { kind: 'withdraw', hole: 9, seen }), null);
});

test('«Түр зогсоох» and «Үргэлжлүүлэх»: the match stopped for a while, and taken up again', () => {
  assert.deepEqual(step(CUP(), TEM, { kind: 'pause', suspend: true }), { paths: { stateOverride: 'SUSPENDED' }, line: { ...said('u_tem'), action: 'suspend' } });
  const stopped = CUP({ m7: { stateOverride: 'SUSPENDED' } });
  assert.deepEqual(step(stopped, NOM, { kind: 'pause', suspend: false }), { paths: { stateOverride: null }, line: { ...said('u_nom'), action: 'resume' } });
  // The press says which of the two its button offered: what the match already is, is not set again.
  assert.equal(step(CUP(), TEM, { kind: 'pause', suspend: false }), null);
  assert.equal(step(stopped, TEM, { kind: 'pause', suspend: true }), null);
  // A decided match is over, whatever was set.
  assert.equal(step(CUP(), ADMIN, { kind: 'pause', suspend: true }, 'm1'), null);

  const p = open(stopped, 'm7', TEM);
  assert.deepEqual([p.suspended, p.can.pause, p.can.undo], [true, 'resume', true]);
  // Stopped, its holes are still entered: the keys stay.
  assert.deepEqual(keys(p), ['ALTAI', 'ТЭНЦСЭН', 'WELLCOM']);
  // It is not among the matches out, and the edge counts four.
  assert.equal(p.edge.text, 'ALTAI 3.5 – 2.5 WELLCOM · 4 матч шууд');
  assert.deepEqual(p.matches.shelves.map(s => [s.key, s.mark, s.count]), [
    ['LIVE', 'Шууд', '4 матч'], ['SUSPENDED', 'Түр зогссон', '1 матч'], ['UPCOMING', 'Удахгүй', '1 матч'], ['COMPLETED', 'Дууссан', '6 матч'],
  ]);
});

test('whoever enters nothing presses nothing: one who is refused, and one who still waits for the tee time', () => {
  const presses: Press[] = [
    { kind: 'result', hole: 12, value: 'a' }, { kind: 'undo', hole: 11 }, { kind: 'pause', suspend: true },
    { kind: 'answer', hole: 9, approve: false, seen: { value: 'b', by: 'u_nom' } }, { kind: 'withdraw', hole: 9, seen: { value: 'b', by: 'u_nom' } },
  ];
  for (const viewer of [NOBODY, SCORER, { id: 'p_a3' }, null] as PageViewer[]) {
    for (const press of presses) assert.equal(step(CUP(), viewer, press), null, `${viewer?.id} ${press.kind}`);
  }
  // №12 before its tee time: its scorer's first hole is not taken, an official's is.
  const early = D1 + 13 * HOUR + 30 * MIN;
  assert.equal(pressOf(CUP(), SCORER, 'm12', { kind: 'result', hole: 1, value: 'a' }, early), null);
  assert.equal(pressOf(CUP(), SCORER, 'm12', { kind: 'pause', suspend: true }, early), null);
  assert.deepEqual(pressOf(CUP(), ADMIN, 'm12', { kind: 'result', hole: 1, value: 'a' }, early)?.paths, { 'holes/1': 'a', 'holeMeta/1': { by: 'u_adm' } });
  // A match the tournament has not.
  assert.equal(step(CUP(), ADMIN, { kind: 'result', hole: 1, value: 'a' }, 'm_none'), null);
});

// ---- A decided match ----

test('a decided match: no keys until one of its holes is opened, and then that hole’s', () => {
  // №1 went to ALTAI on the 10th, 10 & 8.
  const p = open(CUP(), 'm1', TEM);
  assert.deepEqual([p.count, p.title, p.facts, p.hole, p.thru, p.stepped], ['10 / 18', 'Дууссан', 'FOURSOMES · 08:00', null, 10, false]);
  assert.equal(standing(p), 'Тэмүүлэн (ТА) / Ганзориг + | ALTAI | 10 & 8 |  | Номин / Билгүүн −');
  assert.equal(p.score.under, null);
  assert.equal(p.keys, null);
  // No hole on the screen, so no map either.
  assert.equal(p.map, null);
  assert.equal(p.done, 'Матч дууссан. Засах бол дээрх нүхнүүдээс сонгоно уу.');
  // Its last hole can still be taken away; it is not stopped or taken up again.
  assert.deepEqual(p.can, { undo: true, pause: null });
  // Only the holes that were played open: the match ended on the 10th.
  assert.deepEqual(strip(p), ['1A 2A 3A 4A 5A 6A 7A 8A 9A', '10A ·11 ·12 ·13 ·14 ·15 ·16 ·17 ·18']);

  const last = open(CUP(), 'm1', TEM, { hole: 10 });
  assert.deepEqual([last.count, last.title, last.facts, last.stepped, last.done], ['10 / 18', '10-р нүх', 'FOURSOMES · 08:00 · Пар 4 · SI 18', true, null]);
  assert.deepEqual([last.keys?.title, keys(last)], ['10-р нүх · засаж байна', ['✓ALTAI', 'ТЭНЦСЭН', 'WELLCOM']]);
  // The hole after its last is not one to enter.
  assert.equal(open(CUP(), 'm1', TEM, { hole: 11 }).keys, null);
  assert.equal(step(CUP(), TEM, { kind: 'result', hole: 11, value: 'b' }, 'm1'), null);
  // A halved match reads so.
  assert.equal(standing(open(CUP(), 'm6', ADMIN)), 'Алтай 11 / Алтай 12 |  | ТЭНЦСЭН |  | Вэлком 11 / Вэлком 12');
});

test('dormie is said under the standing', () => {
  // ALTAI two up with two to play.
  const holes = { ...SHARED(), 1: 'a', 2: 'a' } as Record<number, string>;
  delete holes[17];
  delete holes[18];
  const p = open(QUIET({ holes, holeMeta: enteredBy('u_tem', 16) }), 'm7', TEM);
  assert.equal(standing(p), 'Тэмүүлэн (ТА) / Ганзориг | ALTAI | 2 UP | THRU 16 · dormie | Номин / Билгүүн');
  assert.equal(p.score.spoken, 'Тэмүүлэн, Ганзориг – Номин, Билгүүн, ALTAI 2 UP, THRU 16, dormie');
  assert.equal(open(QUIET(), 'm7', TEM).score.under, 'THRU 11');
});

// ---- The playoff ----

test('the playoff: its own few holes, then the same again one at a time, each said by the hole of the course it is played on', () => {
  const at = { now: D1 + 16 * HOUR };
  // Two of its three holes are in: the third — the course's 9th — is on.
  const third = open(PLAYOFF({ 1: 'a', 2: 'b' }), 'mp1', TEM, at);
  assert.deepEqual([third.where, third.count, third.title, third.facts], ['Playoff', '3 / 3', '9-р нүх', 'FOURSOMES · 15:00 · Пар 4 · SI 1']);
  assert.deepEqual(strip(third), ['1A 8W [9]']);
  // The third is the last of its own holes, not an extra one.
  assert.equal(third.strip[0][2].spoken, '9-р нүх');
  assert.equal(third.keys?.title, '9-р нүх · хэн хожсон бэ?');

  // Level after the three, and after the first of the extra ones: the fifth hole is the course's 8th again.
  const fifth = open(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), 'mp1', TEM, at);
  assert.deepEqual([fifth.count, fifth.title, fifth.facts, fifth.hole, fifth.thru], [null, '8-р нүх', 'FOURSOMES · 15:00 · 2-р нэмэлт нүх · Пар 3 · SI 17', 5, 4]);
  assert.deepEqual(strip(fifth), ['1A 8W 9– +1– [+8]']);
  assert.equal(fifth.strip[0][3].spoken, '1-р нүх (1-р нэмэлт нүх), Тэнцсэн');
  assert.equal(fifth.strip[0][4].spoken, '8-р нүх (2-р нэмэлт нүх)');
  // A cell steps to the place its result is kept under, whatever hole of the course it is played on.
  assert.deepEqual(fifth.strip[0].map(c => c.hole), [1, 2, 3, 4, 5]);
  // Stepped back to one of the playoff's own holes, the count is of those: the extra ones are not among them.
  const second = open(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), 'mp1', TEM, { ...at, hole: 2 });
  assert.deepEqual([second.count, second.title, second.hole], ['2 / 3', '8-р нүх', 2]);
  // The map opens at the hole of the course, not at the place the result is kept under.
  assert.deepEqual(fifth.map, { flat: 'https://course.ubgolf.club/?hole=8&view=2d', terrain: 'https://course.ubgolf.club/?hole=8&view=3d' });
  assert.equal(third.map?.flat, 'https://course.ubgolf.club/?hole=9&view=2d');
  assert.equal(standing(fifth), 'Тэмүүлэн (ТА) / Ганзориг |  | AS | THRU 4 · Sudden death | Номин / Билгүүн');
  // A key names the place the result is kept under, not the hole of the course.
  assert.deepEqual(step(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), TEM, { kind: 'result', hole: 5, value: 'b' }, 'mp1', at.now)?.paths,
    { 'holes/5': 'b', 'holeMeta/5': { by: 'u_tem' } });

  // A change asked on an extra hole says which.
  const asked = PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }, { holeMeta: enteredBy('u_tem', 4), pending: { 4: { value: 'a', by: 'u_nom', byName: 'Номин', at: ASKED_AT } } });
  assert.deepEqual(open(asked, 'mp1', TEM, at).requests.map(band), ['Засварын хүсэлт · Номин | 1-р нүх (1-р нэмэлт нүх): ТЭНЦСЭН → ALTAI | answer | ']);
  // …and its band names the place, for the answer to be written under.
  assert.deepEqual(open(asked, 'mp1', TEM, at).requests.map(q => [q.hole, q.seen]), [[4, { value: 'a', by: 'u_nom' }]]);
  // Won on an extra hole, it is over: no hole is added after it.
  const won = open(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'b' }), 'mp1', TEM, at);
  assert.deepEqual([won.count, won.title, won.keys], [null, 'Дууссан', null]);
  assert.deepEqual(strip(won), ['1A 8W 9– +1W']);
});

// ---- A draw of singles, played off handicap ----

test('singles off handicap: the handicaps under the names, the strokes one receives, the stroke on the key and on the holes', () => {
  const p = open(DRAW(), 'd1', TEM, { now: MORNING });
  assert.deepEqual([p.name, p.where, p.count, p.title, p.facts], ['Match Play Championship', '1-р матч', '5 / 18', '5-р нүх', '08:00 · Пар 5 · SI 7']);
  assert.equal(p.score.teams, null);
  assert.equal(standing(p), 'Б. Тэмүүлэн (ТА) [HCP 8] |  | ◀ 1 UP | THRU 4 | Э. Номин [HCP 15 · +7 цох.]');
  // The 5th has stroke index 7: the seventh of Номин's strokes falls there, and stands on their key.
  assert.deepEqual(p.keys?.list.map(k => [k.label, k.strokes, k.spoken]), [
    ['Б. Тэмүүлэн', null, 'Б. Тэмүүлэн'], ['ТЭНЦСЭН', null, 'ТЭНЦСЭН'], ['Э. Номин', '+1 цох.', 'Э. Номин, +1 цох.'],
  ]);
  assert.deepEqual(strip(p), ['1A• 2A• 3– 4B [5•] ·6 ·7 ·8 ·9•', '·10 ·11 ·12• ·13 ·14 ·15• ·16• ·17 ·18']);
  assert.equal(p.legend, 'A = Б. Тэмүүлэн · B = Э. Номин · – = ТЭНЦСЭН · • = нэмэлт цохилттой');
  assert.equal(p.strip[0][0].spoken, '1-р нүх, Б. Тэмүүлэн, нэмэлт цохилттой');
  assert.equal(p.stripSpoken, '1 Б. Тэмүүлэн, 2 Б. Тэмүүлэн, 3 Тэнцсэн, 4 Э. Номин');
  // A hole no stroke falls on has none on its keys: the 3rd, stroke index 9.
  assert.deepEqual(keys(open(DRAW(), 'd1', TEM, { now: MORNING, hole: 3 })), ['Б. Тэмүүлэн', '✓ТЭНЦСЭН', 'Э. Номин']);
  // The 4th was entered by Номин: Тэмүүлэн's change to it waits for them.
  assert.equal(open(DRAW(), 'd1', TEM, { now: MORNING, hole: 4 }).keys?.hint, 'Энэ нүхийг өөр гишүүн оруулсан. Таны өөрчлөлт түүний зөвшөөрлийг хүлээнэ.');
  // A request names the players.
  const asked = DRAW({ d1: { pending: { 4: { value: 'h', by: 'u_tem', byName: 'Тэмүүлэн Бат', at: 1 } } } });
  assert.deepEqual(open(asked, 'd1', NOM, { now: MORNING }).requests.map(band), ['Засварын хүсэлт · Тэмүүлэн Бат | 4-р нүх: Э. Номин → ТЭНЦСЭН | answer | ']);
});

test('singles between equal handicaps, and with a handicap missing', () => {
  // Both off 8: the handicaps are said, nobody receives a stroke.
  const level = open(DRAW({ roster: { u_nom: { name: 'Э. Номин', userId: 'u_nom', hcp: 8 } } }), 'd1', TEM, { now: MORNING });
  assert.equal(standing(level), 'Б. Тэмүүлэн (ТА) [HCP 8] |  | ◀ 1 UP | THRU 4 | Э. Номин [HCP 8]');
  assert.deepEqual(strip(level), ['1A 2A 3– 4B [5] ·6 ·7 ·8 ·9', '·10 ·11 ·12 ·13 ·14 ·15 ·16 ·17 ·18']);
  assert.equal(level.legend, 'A = Б. Тэмүүлэн · B = Э. Номин · – = ТЭНЦСЭН');
  // One has none: the match is played level, and no handicap is said.
  const none = open(DRAW({ roster: { u_nom: { name: 'Э. Номин', userId: 'u_nom' } } }), 'd1', TEM, { now: MORNING });
  assert.equal(standing(none), 'Б. Тэмүүлэн (ТА) |  | ◀ 1 UP | THRU 4 | Э. Номин');
  assert.deepEqual(keys(none), ['Б. Тэмүүлэн', 'ТЭНЦСЭН', 'Э. Номин']);
  // On a course the app holds no card for, the strokes are known and where they fall is not: the head has no par.
  const elsewhere = open(DRAW({ course: 'Nowhere Links' }), 'd1', TEM, { now: MORNING });
  assert.deepEqual([elsewhere.facts, standing(elsewhere)], ['08:00', 'Б. Тэмүүлэн (ТА) [HCP 8] |  | ◀ 1 UP | THRU 4 | Э. Номин [HCP 15 · +7 цох.]']);
  assert.deepEqual(keys(elsewhere), ['Б. Тэмүүлэн', 'ТЭНЦСЭН', 'Э. Номин']);
  assert.equal(elsewhere.legend, 'A = Б. Тэмүүлэн · B = Э. Номин · – = ТЭНЦСЭН');
});

test('the edge of a draw of singles: how many matches are out, or how many there are', () => {
  const p = open(DRAW(), 'd1', TEM, { now: MORNING });
  assert.deepEqual(p.edge, { title: 'Самбар', text: '1 матч шууд' });
  assert.equal(p.matches.hint, null);
  // No sessions: no session is named over the matches.
  assert.deepEqual(p.matches.shelves.map(s => [s.key, s.count, s.groups.map(g => g.label)]), [
    ['LIVE', '1 матч', [null]], ['UPCOMING', '1 матч', [null]], ['COMPLETED', '1 матч', [null]],
  ]);
  // Two out.
  const two = DRAW();
  (two.mp!.matches as Record<string, Rec>).d3.holes = { 1: 'h' };
  assert.equal(open(two, 'd1', TEM, { now: MORNING }).edge.text, '2 матч шууд');
  // None out: the count of the matches.
  const quiet = DRAW({ d1: { holes: TAKEN('a'), holeMeta: enteredBy('u_tem', 10) } });
  assert.equal(open(quiet, 'd1', TEM, { now: MORNING }).edge.text, '3 матч');
});

// ---- When the keys rest ----

test('the keys rest when what they act on changes — the hole, its result, what a tap does, the last hole, the match stopped — and for nothing else', () => {
  const rest = (tn: Tournament, viewer: PageViewer = TEM, hole: number | null = null) => open(tn, 'm7', viewer, { hole }).rest;
  const base = rest(CUP());
  assert.deepEqual(base, { keys: '12||direct|11|LIVE', requests: '9:b:u_nom:answer' });
  // Another match's hole, a minute gone by, the same record read again: nothing rests.
  const elsewhere = CUP();
  (elsewhere.mp!.matches as Record<string, Rec>).m8.holes = { 1: 'b', 2: 'h', 3: 'h', 4: 'a' };
  assert.deepEqual(rest(elsewhere), base);
  assert.deepEqual(open(CUP(), 'm7', TEM, { now: NOW + MIN }).rest, base);
  // Another phone entered the 12th: the keys are the 13th's now.
  const on = CUP({ m7: { holes: { ...HOLES_7, 12: 'a' }, holeMeta: { ...enteredBy('u_tem', 11), 12: { by: 'u_gz' } } } });
  assert.equal(rest(on).keys, '13||direct|12|LIVE');
  // The last hole was taken away.
  const back = CUP({ m7: { holes: { 1: 'a', 2: 'h', 3: 'a', 4: 'h', 5: 'h', 6: 'b', 7: 'a', 8: 'h', 9: 'h', 10: 'h' }, holeMeta: enteredBy('u_tem', 10) } });
  assert.equal(rest(back).keys, '11||direct|10|LIVE');
  // The match was stopped.
  assert.equal(rest(CUP({ m7: { stateOverride: 'SUSPENDED' } })).keys, '12||direct|11|SUSPENDED');
  // A hole stepped back to; its result changed from another phone; the hole became somebody else's.
  assert.equal(rest(CUP(), TEM, 6).keys, '6|b|direct|11|LIVE');
  const changed = CUP({ m7: { holes: { ...HOLES_7, 6: 'h' } } });
  assert.equal(rest(changed, TEM, 6).keys, '6|h|direct|11|LIVE');
  assert.equal(rest(CUP(), NOM, 6).keys, '6|b|propose|11|LIVE');

  // A band's buttons rest when a request comes, goes, is replaced, or changes what may be done with it.
  assert.equal(rest(QUIET()).requests, '');
  assert.equal(rest(CUP({ m7: { pending: { 9: { value: 'a', by: 'u_nom', byName: 'Номин', at: 1 } } } })).requests, '9:a:u_nom:answer');
  assert.equal(rest(CUP({ m7: { pending: { 9: { value: 'b', by: 'u_gz', byName: 'Ганзориг', at: 1 } } } })).requests, '9:b:u_gz:answer');
  assert.equal(rest(CUP(), NOM).requests, '9:b:u_nom:withdraw');
  assert.equal(rest(CUP(), GZ).requests, '9:b:u_nom:read');
  assert.equal(rest(CUP({ m7: { pending: { 9: { value: 'clear', by: 'u_nom', byName: 'Номин', at: 1 } } } })).requests, '9:clear:u_nom:refuse');
  // Each of several is in the mark: a second one that comes, or goes, is a change too.
  const both = CUP({ m7: { pending: { 6: { value: 'h', by: 'u_bil', byName: 'Билгүүн', at: 1 }, 9: { value: 'b', by: 'u_nom', byName: 'Номин', at: 2 } } } });
  assert.equal(rest(both).requests, '6:h:u_bil:answer,9:b:u_nom:answer');
  // The request itself does not move the keys.
  assert.equal(rest(QUIET()).keys, base.keys);
});

// ---- Names and words ----

test('what the record does not say: a tournament with no name, a match with no number, a side with nobody, a session with no format', () => {
  const bare = CUP({ name: '  ', m7: { number: null, teeTime: '', players: { a: [], b: FOUR.b } }, mp: { sessions: { s2: { id: 's2', day: 1, number: 2 } } } });
  const p = open(bare, 'm7', ADMIN);
  assert.deepEqual([p.name, p.where, p.facts], ['—', 'Матч', 'Пар 5 · SI 2']);
  assert.equal(standing(p), '— | ALTAI | 2 UP | THRU 11 | Номин / Билгүүн');
  // A session that says neither its day nor its format has no line over its matches.
  const unnamed = CUP({ mp: { sessions: { s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' }, s2: { id: 's2', number: 2 } } } });
  assert.deepEqual(open(unnamed, 'm7', TEM).matches.shelves.map(shelf => [shelf.key, shelf.groups.map(g => g.label)]), [
    ['LIVE', [null]], ['UPCOMING', [null]], ['COMPLETED', ['1 дэх өдөр — FOURSOMES']],
  ]);
  // In a draw of singles a side with nobody goes by its letter.
  const alone = open(DRAW({ d1: { players: { a: ['u_tem'], b: [] } } }), 'd1', TEM, { now: MORNING });
  assert.deepEqual(keys(alone), ['Б. Тэмүүлэн', 'ТЭНЦСЭН', 'B']);
  assert.equal(alone.legend, 'A = Б. Тэмүүлэн · B = B · – = ТЭНЦСЭН');
  // Two teams whose names start alike are told apart as «A» and «B».
  const alike = CUP({ mp: { teams: { a: { name: 'Altai', short: 'ALTAI' }, b: { name: 'Arig', short: 'ARIG' } } } });
  assert.equal(open(alike, 'm7', TEM).legend, 'A = ALTAI · B = ARIG · – = ТЭНЦСЭН');
  assert.deepEqual(strip(open(alike, 'm7', TEM))[0], '1A 2– 3A 4– 5– 6B 7A 8– 9–?');
});

test('the page in English', () => inEnglish(() => {
  const p = open(CUP(), 'm7', TEM);
  assert.deepEqual([p.where, p.count, p.title, p.facts], ['Match 7', '12 / 18', 'Hole 12', 'FOUR-BALL · 13:00 · Par 5 · SI 2']);
  assert.deepEqual(p.requests.map(band), ['Correction request · Номин | Hole 9: HALVED → WELLCOM | answer | ']);
  assert.deepEqual([p.keys?.title, keys(p)], ['Hole 12 · who won it?', ['ALTAI', 'HALVED', 'WELLCOM']]);
  assert.equal(p.legend, 'A = ALTAI · W = WELLCOM · – = HALVED');
  assert.equal(p.marker, 'Markers: the match\'s players');
  assert.deepEqual(p.edge, { title: 'Leaderboard', text: 'ALTAI 3.5 – 2.5 WELLCOM · 5 matches live' });
  assert.deepEqual(p.matches.shelves.map(s => [s.mark, s.count]), [['Live', '5 matches'], ['Upcoming', '1 match'], ['Finished', '6 matches']]);
  assert.equal(p.strip[0][8].spoken, 'Hole 9, Halved, a correction is waiting');

  assert.deepEqual(open(CUP(), 'm7', NOM).requests.map(band), ['Correction request · You | Hole 9: HALVED → WELLCOM | withdraw | Waiting for approval']);
  assert.deepEqual(open(CUP(), 'm7', GZ).requests.map(band), ['Correction request · Номин | Hole 9: HALVED → WELLCOM | read | Waiting']);
  const late = CUP({ m7: { pending: { 9: { value: 'clear', by: 'u_nom', byName: 'Номин', at: 1 } } } });
  assert.deepEqual(open(late, 'm7', TEM).requests.map(band), ['Correction request · Номин | Hole 9: HALVED → remove | refuse | The match has changed since: this can no longer be approved.']);

  const stepped = open(QUIET(), 'm7', NOM, { hole: 6 });
  assert.deepEqual([stepped.keys?.title, stepped.keys?.hint], ['Hole 6 · editing', 'Another member entered this hole. Your change waits for their consent.']);
  const done = open(CUP(), 'm1', TEM);
  assert.deepEqual([done.title, done.done], ['Finished', 'This match is complete. To correct it, pick a hole above.']);
  assert.equal((pageOf(CUP(), 'm12', SCORER, { now: D1 + 13 * HOUR }) as LockedPage).words, 'The match has not started. Scoring opens at 13:50.');
  assert.equal((pageOf(CUP(), 'm12', SCORER, { now: D1 - 4 * HOUR }) as LockedPage).words, 'The match has not started. Scoring opens at May 15 · 13:50.');
  const extra = open(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), 'mp1', TEM, { now: D1 + 16 * HOUR });
  assert.deepEqual([extra.title, extra.facts], ['Hole 8', 'FOURSOMES · 15:00 · Extra hole 2 · Par 3 · SI 17']);
  const singles = open(DRAW(), 'd1', TEM, { now: MORNING });
  assert.equal(standing(singles), 'Б. Тэмүүлэн (ТА) [HCP 8] |  | ◀ 1 UP | THRU 4 | Э. Номин [HCP 15 · +7 str.]');
  assert.equal(singles.legend, 'A = Б. Тэмүүлэн · B = Э. Номин · – = HALVED · • = a stroke falls here');
  assert.deepEqual(singles.edge, { title: 'Leaderboard', text: '1 match live' });
}));
