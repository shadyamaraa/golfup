import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  TABLE, resultsPage, resultsShare, unbroken,
  type ResultsAsk, type ResultsCut, type ResultsPage, type ResultsRow,
} from '../src/play/results-model.ts';
import { resultsSheet } from '../src/play/card-print.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const V1 = 'https://ubgolf.club';
// A mark a phone can draw, and one it cannot.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';

// The members who look at the page.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// A card on Sky Resort — par 5 4 4 3 5 4 4 3 4 out and 4 4 5 3 4 4 4 3 5 in:
// par on every hole as far as `upto`, the first |toPar| holes one stroke
// under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

type Roster = Record<string, Record<string, unknown>>;

// The design's page (08): stroke play over three rounds at Sky Resort, 21 to
// 23 August 2026, in two divisions, every card in and one man withdrawn.
//   Men:   Ганболд 70 68 71 = 209, −7; Тэмүүлэн 69 71 72 = 212, −4; the guest 74 73 72 = 219, +3; Бат withdrew.
//   Women: Энхжин 67 71 74 = 212, −4; Наран 72 70 73 = 215, −1.
const THREE = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_three', name: 'Хан-Уул аварга 2026', format: 'stroke', spDivisions: 'gender', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 3, startDate: '2026-08-21', endDate: '2026-08-23',
  ...extra,
  sp: {
    players: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
      u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
      p_guest: { name: 'John Smith', division: 'male' },
      u_bat: { name: 'Бат Болд', userId: 'u_bat', hcp: 10, division: 'male', status: 'WD' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
      u_nar: { name: 'Наран Цэцэг', userId: 'u_nar', hcp: 16, division: 'female' },
    },
    scores: {
      u_gan: { 1: card(-2), 2: card(-4), 3: card(-1) },
      u_tem: { 1: card(-3), 2: card(-1), 3: card(0) },
      p_guest: { 1: card(2), 2: card(1), 3: card(0) },
      u_enkh: { 1: card(-5), 2: card(-1), 3: card(2) },
      u_nar: { 1: card(0), 2: card(-2), 3: card(1) },
    },
  },
});
const AFTER_THREE = day('2026-08-24') + 10 * HOUR;

// Stroke play over two rounds, 21 and 22 August 2026, the second on the
// course: Тэмүүлэн (69) and a guest (69) level after nine, three under;
// Ганболд (70) one over after twelve, one under; Энхжин (76) not out yet.
const FIELD = (): Roster => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 },
  p_guest: { name: 'John Smith' },
});
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
const OPEN = ({ scores = ON_COURSE(), players = {}, ...extra }: { scores?: object; players?: Roster; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores: scores as Record<string, unknown> },
});
const R1 = day('2026-08-21');
const R2 = day('2026-08-22');

// A field of eight over the same two rounds. The first round: A −4, B and C
// −2, D and E level, F +1, G +3, H +5. `r2`: who is out in the second, a
// score or [score, holes played].
const EIGHT = (r2: Record<string, number | [number, number]> = {}, extra: Record<string, unknown> = {}, players: Roster = {}): Tournament => {
  const r1: Record<string, number> = { a: -4, b: -2, c: -2, d: 0, e: 0, f: 1, g: 3, h: 5 };
  const roster: Roster = {};
  const scores: Record<string, unknown> = {};
  for (const k of Object.keys(r1)) {
    roster[`u_${k}`] = { name: `Player ${k.toUpperCase()}`, userId: `u_${k}`, hcp: 10 };
    const second = r2[k];
    scores[`u_${k}`] = { 1: card(r1[k]), ...(second === undefined ? {} : { 2: Array.isArray(second) ? card(second[0], second[1]) : card(second) }) };
  }
  return {
    id: 'tn_eight', name: 'Club Championship', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
    par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22', ...extra,
    sp: { players: { ...roster, ...Object.fromEntries(Object.entries(players).map(([k, p]) => [k, { ...roster[k], ...p }])) }, scores },
  };
};
// The cut falls after the first round on the best three; they are out in the second: B three under after nine, A one
// over after nine, C level after six.
const CUT = { cutAfterRound: 1, cutSize: 3 };
const SECOND = { a: [1, 9], b: [-3, 9], c: [0, 6] } as Record<string, [number, number]>;

// Teams of two with one ball each, on 11 July 2026: Ганболд and Тэмүүлэн home in 70, А and Энхжин in 71, Б and В three
// under with two holes to play.
const SCRAMBLE = (): Tournament => ({
  id: 'tn_scr', name: 'Scramble Day', format: 'scramble', course: 'sky', venue: 'Sky Resort Golf Club', par: 72, rounds: 1, spTeamSize: 2,
  startDate: '2026-07-11',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_a+u_enkh': { kind: 'team', name: 'А / Энхжин', members: { u_a: true, u_enkh: true } },
      'u_b+u_c': { kind: 'team', name: 'Б / В', members: { u_b: true, u_c: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh' }, u_a: { name: 'А А', userId: 'u_a' },
      u_b: { name: 'Б Б', userId: 'u_b' }, u_c: { name: 'В В', userId: 'u_c' },
    },
    scores: { 'u_gan+u_tem': { 1: card(-2) }, 'u_a+u_enkh': { 1: card(-1) }, 'u_b+u_c': { 1: card(-3, 16) } },
  },
});
// A Four-Ball on 18 July 2026: every member on their own card, the pair's score its better ball. Ганболд (71) and
// Тэмүүлэн (74) are home: Ганболд's birdie at the first is the pair's one under. Энхжин and Smith are level after nine.
const FOURBALL = (): Tournament => ({
  id: 'tn_fb', name: 'Fourball Open', format: 'fourball', course: 'sky', par: 72, rounds: 1, spTeamRank: 'board',
  startDate: '2026-07-18',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_enkh+u_smith': { kind: 'team', name: 'Энхжин / Smith', members: { u_enkh: true, u_smith: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_smith: { name: 'John Smith', userId: 'u_smith', hcp: 4 },
    },
    scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(2) }, u_enkh: { 1: card(0, 9) }, u_smith: { 1: card(1, 9) } },
  },
});
// Stableford on 4 July 2026, everybody off scratch — two points for a par, three for a birdie, one for a bogey:
// Ганболд two under, 38; Тэмүүлэн one over, 35; Энхжин level after nine, 18.
const POINTS = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_stb', name: 'Stableford Day', format: 'stroke', spScoring: 'stableford', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 1, startDate: '2026-07-04',
  ...extra,
  sp: {
    players: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 0 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 0 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 0 },
    },
    scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(1) }, u_enkh: { 1: card(0, 9) } },
  },
});
// A record from before scores were kept in the app: only the lines its sheet was saved with, names and no ids.
const SHEET = (entries?: Record<string, unknown>[]): Tournament => ({
  id: 'tn_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', par: 72, rounds: 2, startDate: '2025-09-13', endDate: '2025-09-14',
  entries: entries ?? [
    { name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'Дорж Тэмүүлэн', total: 1, gross: 145, thru: 'F', status: '', rounds: [0, 1] },
    { name: 'Сараа Энхжин', total: 5, gross: '77', thru: 'F', status: 'CUT', rounds: [5] },
    { name: 'Smith John', total: null, gross: 75, thru: 'WD', status: 'WD', rounds: [null, null] },
  ],
});

// Match play. A match as its holes decide it: one side takes the first ten of eighteen, 10 & 8; or every hole is
// shared, and so is the point.
const holes = (...results: string[]) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
const TAKEN = (side: 'a' | 'b') => holes(...Array(10).fill(side));
const SHARED = () => holes(...Array(18).fill('h'));
const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' },
});
const PLAYOFF_SESSION = () => ({ id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', startTime: '', playoff: true, holeList: [1, 8, 9] });
const PLAYOFF = { playoff: true, holeList: [1, 8, 9], totalHoles: 3, format: 'FOURSOMES' };
type Row = [string | null, object, object?];
// A cup in two teams over two days, 5 and 6 September 2026: one [session, holes, more] for each match, numbered as
// they come, Ганболд for ALTAI against Тэмүүлэн for WELLCOM in every one.
const CUP = (rows: Row[], mp: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_cup', name: 'M Cup', format: 'ryder', venue: 'Chinggis Khaan Golf Course', startDate: '2026-09-05', endDate: '2026-09-06',
  ...extra,
  mp: {
    teams: { a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233' }, b: { name: 'Wellcom', short: 'WELLCOM', color: '#aa3300' } },
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' },
      p_a2: { name: 'A Two', teamId: 'a' }, p_b2: { name: 'B Two', teamId: 'b' },
    },
    sessions: SESSIONS(),
    matches: Object.fromEntries(rows.map(([sessionId, hs, more], i) => [`m${i + 1}`, {
      id: `m${i + 1}`, sessionId, number: i + 1, players: { a: ['u_gan'], b: ['u_tem'] }, holes: hs, ...more,
    }])),
    ...mp,
  },
});
const FIRST = day('2026-09-05') + 14 * HOUR;   // the first afternoon
const LAST = day('2026-09-06') + 15 * HOUR;    // the second
// The first afternoon: one won and one halved in the morning, one match out — ALTAI one up after three — and one
// waiting; the singles drawn.
const CUP_LIVE = () => CUP([['s1', TAKEN('a')], ['s1', SHARED()], ['s2', holes('a', 'h', 'h')], ['s2', {}], ['s3', {}], ['s3', {}]]);
// Every match in: WELLCOM 2.5, ALTAI 1.5.
const CUP_OVER = () => CUP([['s1', TAKEN('a')], ['s2', TAKEN('b')], ['s3', TAKEN('b')], ['s3', SHARED()]]);
// Every match in, and the two level.
const LEVEL: Row[] = [['s1', TAKEN('a')], ['s2', TAKEN('b')], ['s3', SHARED()]];
const WITH_PLAYOFF = { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } };
// The playoff is out on its first hole; and WELLCOM has taken it on the first extra hole.
const CUP_PLAYING_OFF = () => CUP([...LEVEL, ['sPo', holes('h'), PLAYOFF]], WITH_PLAYOFF);
const CUP_PLAYED_OFF = () => CUP([...LEVEL, ['sPo', holes('h', 'h', 'h', 'b'), PLAYOFF]], WITH_PLAYOFF);

// A plain draw of singles on 6 and 7 June 2026, three matches in: Ганболд beat Тэмүүлэн, the guest beat Энхжин, and
// Ганболд and the guest halved.
const DRAW = (matches?: Record<string, unknown>, extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', venue: 'Sky Resort Golf Club', startDate: '2026-06-06', endDate: '2026-06-07',
  ...extra,
  mp: {
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh' }, p_guest: { name: 'John Smith' },
    },
    matches: matches ?? {
      m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: TAKEN('a') },
      m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: TAKEN('b') },
      m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['u_gan'], b: ['p_guest'] }, holes: SHARED() },
    },
  },
});
const DRAW_DAY = day('2026-06-06') + 14 * HOUR;

// A line of a table as one line: the place, the name and what marks it — the
// member's own, in first place, with no place — with what stands under it,
// the rounds where the table has columns for them, the total, the strokes.
const line = (r: ResultsRow | ResultsCut): string => (r.kind === 'cut' ? `—— ${r.left} · ${r.right}` : [
  r.pos,
  `${r.name}${r.mine ? ' [ТА]' : ''}${r.first ? ' [1]' : ''}${r.out ? ' [out]' : ''}${r.sub ? ` (${r.sub})` : ''}`,
  ...(r.rounds.length ? [r.rounds.map(c => c.text).join(' ')] : []),
  r.total.text,
  r.strokes,
].join(' | '));
const lines = (p: ResultsPage, table = 0) => p.tables[table].rows.map(line);
const rowsOf = (p: ResultsPage, table = 0) => p.tables[table].rows.filter((r): r is ResultsRow => r.kind === 'row');
const page = (tn: Tournament, ask: Partial<ResultsAsk> & { now: number }) => resultsPage(tn, { viewer: GAN, t, width: 390, ...ask });
const cardOf = (id: string, pid: string) => ({ pathname: '/play/card/[id]', params: { id, pid } });

// ---- A tournament ranked on a board ----

test('the design’s page: three rounds in two divisions, every card in — the head, who won each board, the tables, the field’s numbers', () => {
  const p = page(THREE(), { now: AFTER_THREE, viewer: TEM });
  assert.equal(p.kind, 'board');
  assert.equal(p.state, 'final');
  assert.equal(p.bar, 'Үр дүн · Албан ёсны дүн');
  assert.equal(p.name, 'Хан-Уул аварга 2026');
  assert.equal(p.where, '8-р сарын 21–23 · Sky Resort Golf Club');
  assert.equal(p.facts, 'Stroke play · 54 нүх · PAR 72');
  assert.equal(p.logo, null);
  assert.equal(p.empty, null);
  assert.equal(p.share, true);
  assert.deepEqual(p.champions, [
    {
      key: 'male', caption: 'Аварга · эрэгтэй', names: [{ text: 'Ганболд Бат', mine: false, members: null }], tied: null,
      rounds: 'R1 −2 · R2 −4 · R3 −1', total: { text: '−7', tone: 'under' }, under: '209 цохилт',
      spoken: 'Аварга · эрэгтэй, Ганболд Бат, R1 −2 · R2 −4 · R3 −1, −7, 209 цохилт',
    },
    {
      key: 'female', caption: 'Аварга · эмэгтэй', names: [{ text: 'Энхжин Сараа', mine: false, members: null }], tied: null,
      rounds: 'R1 −5 · R2 −1 · R3 +2', total: { text: '−4', tone: 'under' }, under: '212 цохилт',
      spoken: 'Аварга · эмэгтэй, Энхжин Сараа, R1 −5 · R2 −1 · R3 +2, −4, 212 цохилт',
    },
  ]);
  // The design's columns, at the design's widths.
  assert.deepEqual(p.columns, {
    pos: 'Б', who: 'Тоглогч', rounds: ['R1', 'R2', 'R3'], total: 'Нийт', strokes: 'Цохилт',
    posWidth: 30, roundWidth: 22, totalWidth: 38, strokesWidth: 54,
  });
  assert.deepEqual(p.tables.map(x => [x.key, x.heading, x.count, x.rest]), [['male', 'Эрэгтэй', '4 тоглогч', 0], ['female', 'Эмэгтэй', '2 тоглогч', 0]]);
  assert.deepEqual(lines(p, 0), [
    '1 | Ганболд Бат [1] | −2 −4 −1 | −7 | 209',
    '2 | Тэмүүлэн Дорж [ТА] | −3 −1 E | −4 | 212',
    '3 | John Smith | +2 +1 E | +3 | 219',
    '– | Бат Болд [out] | – – – | WD | –',
  ]);
  assert.deepEqual(lines(p, 1), [
    '1 | Энхжин Сараа [1] | −5 −1 +2 | −4 | 212',
    '2 | Наран Цэцэг | E −2 +1 | −1 | 215',
  ]);
  // Under par is the red one; level par and a dash are quiet; what stands where a withdrawn line's total would be is no score.
  const [gan, tem, guest, bat] = rowsOf(p, 0);
  assert.deepEqual(gan.total, { text: '−7', tone: 'under' });
  assert.deepEqual(tem.rounds, [{ text: '−3', tone: 'under' }, { text: '−1', tone: 'under' }, { text: 'E', tone: 'even' }]);
  assert.deepEqual(guest.total, { text: '+3', tone: 'over' });
  assert.deepEqual(bat.total, { text: 'WD', tone: 'none' });
  assert.deepEqual(bat.rounds, [{ text: '–', tone: 'none' }, { text: '–', tone: 'none' }, { text: '–', tone: 'none' }]);
  // Every line leads to the card behind it, one who withdrew too.
  assert.deepEqual(rowsOf(p, 0).map(r => r.card), ['u_gan', 'u_tem', 'p_guest', 'u_bat'].map(k => cardOf('tn_three', k)));
  assert.deepEqual(rowsOf(p, 0).map(r => r.key), ['male:u_gan', 'male:u_tem', 'male:p_guest', 'male:u_bat']);
  assert.deepEqual(rowsOf(p, 0).map(r => r.spoken), [
    'Байр 1, Ганболд Бат, R1 −2, R2 −4, R3 −1, Нийт −7, 209 цохилт',
    'Байр 2, Тэмүүлэн Дорж, Та, R1 −3, R2 −1, R3 E, Нийт −4, 212 цохилт',
    'Байр 3, John Smith, R1 +2, R2 +1, R3 E, Нийт +3, 219 цохилт',
    'Бат Болд, R1 –, R2 –, R3 –, WD',
  ]);
  // Six on the boards, five with every round in; 2+4+1 and 3+1 birdies among the men, 5+1 and 2 among the women.
  // The rounds: 70 69 74 67 72, 68 71 73 71 70, 71 72 72 74 73.
  assert.deepEqual(p.stats, {
    tiles: [
      { key: 'lines', label: 'Тоглогч', value: '6' }, { key: 'finished', label: 'Дууссан', value: '5' },
      { key: 'eagles', label: 'Eagle', value: '0' }, { key: 'birdies', label: 'Birdie', value: '19' },
    ],
    rounds: [
      { key: 'r1', round: 'R1', gross: '67', toPar: '(−5)', who: 'Энхжин Сараа', avg: '70.4', spoken: 'R1, Шилдэг тойрог 67 (−5), Энхжин Сараа, Талбайн дундаж 70.4' },
      { key: 'r2', round: 'R2', gross: '68', toPar: '(−4)', who: 'Ганболд Бат', avg: '70.6', spoken: 'R2, Шилдэг тойрог 68 (−4), Ганболд Бат, Талбайн дундаж 70.6' },
      { key: 'r3', round: 'R3', gross: '71', toPar: '(−1)', who: 'Ганболд Бат', avg: '72.4', spoken: 'R3, Шилдэг тойрог 71 (−1), Ганболд Бат, Талбайн дундаж 72.4' },
    ],
    note: null,
  });
  // The tournament's own mark, where the record holds one a phone can draw.
  assert.equal(page(THREE({ logo: PNG }), { now: AFTER_THREE }).logo, PNG);
  assert.equal(page(THREE({ logo: SVG }), { now: AFTER_THREE }).logo, null);
  // A record that names no par says none.
  assert.equal(page(THREE({ par: null }), { now: AFTER_THREE }).facts, 'Stroke play · 54 нүх');
  // Nothing of a cup or of a draw; no sponsors; and the way to V1's page of the same results.
  assert.equal(p.teams, null);
  assert.deepEqual([p.sessions, p.standings, p.sponsors], [[], [], []]);
  assert.deepEqual(p.web, { path: '/tnresult/tn_three', sub: 'Story, carousel зураг' });
});

test('whose line it is: the member’s own is marked on the table and among the champions, and nobody’s for a guest', () => {
  const mine = (p: ResultsPage) => p.tables.flatMap((_, i) => rowsOf(p, i)).filter(r => r.mine).map(r => r.name);
  assert.deepEqual(mine(page(THREE(), { now: AFTER_THREE, viewer: TEM })), ['Тэмүүлэн Дорж']);
  assert.deepEqual(mine(page(THREE(), { now: AFTER_THREE, viewer: NOBODY })), []);
  assert.deepEqual(mine(page(THREE(), { now: AFTER_THREE, viewer: null })), []);
  const gan = page(THREE(), { now: AFTER_THREE, viewer: GAN });
  assert.deepEqual(mine(gan), ['Ганболд Бат']);
  assert.deepEqual(gan.champions[0].names, [{ text: 'Ганболд Бат', mine: true, members: null }]);
  assert.equal(gan.champions[0].spoken, 'Аварга · эрэгтэй, Ганболд Бат, Та, R1 −2 · R2 −4 · R3 −1, −7, 209 цохилт');
  assert.equal(rowsOf(gan, 0)[0].spoken, 'Байр 1, Ганболд Бат, Та, R1 −2, R2 −4, R3 −1, Нийт −7, 209 цохилт');
});

test('a board being played: who leads, the rounds the field has got to, how far round a line is — and no strokes under a total that is part of the way round', () => {
  const p = page(OPEN(), { now: R2 + 10 * HOUR });
  assert.equal(p.state, 'live');
  assert.equal(p.bar, 'Үр дүн · 2-р тойргийн байдлаар');
  assert.equal(p.facts, 'Stroke play · 36 нүх · PAR 72');
  // Two level are named, neither with its rounds; both are nine holes into the second round, and the 69 of the first is
  // not what «−3» stands on.
  assert.deepEqual(p.champions, [{
    key: 'board', caption: 'Тэргүүлж байна',
    names: [{ text: 'John Smith', mine: false, members: null }, { text: 'Тэмүүлэн Дорж', mine: false, members: null }],
    tied: null, rounds: null, total: { text: '−3', tone: 'under' }, under: null,
    spoken: 'Тэргүүлж байна, John Smith, Тэмүүлэн Дорж, −3',
  }]);
  assert.deepEqual(p.tables.map(x => [x.key, x.heading, x.count]), [['board', 'Байрлал', '4 тоглогч']]);
  assert.deepEqual(p.columns?.rounds, ['R1', 'R2']);
  assert.deepEqual(lines(p), [
    'T1 | John Smith [1] (9 нүх) | −3 E | −3 | 69',
    'T1 | Тэмүүлэн Дорж [1] (9 нүх) | −3 E | −3 | 69',
    '3 | Ганболд Бат [ТА] (12 нүх) | −2 +1 | −1 | 70',
    '4 | Энхжин Сараа | +4 – | +4 | 76',
  ]);
  assert.equal(rowsOf(p)[2].spoken, 'Байр 3, Ганболд Бат, Та, R1 −2, R2 +1, Нийт −1, 70 цохилт, 12 нүх');
  // A third round still to come has no column yet: the rounds shown are those the field has got to.
  assert.deepEqual(page(OPEN({ rounds: 3, endDate: '2026-08-23' }), { now: R2 + 10 * HOUR }).columns?.rounds, ['R1', 'R2']);
  // Once the tournament's days are over nothing is part of the way round any more, as the board's «F» says (06): a
  // card left unfinished stands on what it holds — no line says how far it got, and the strokes stand under the total.
  const left = page(OPEN(), { now: R2 + 48 * HOUR });
  assert.equal(left.state, 'final');
  assert.deepEqual(rowsOf(left).map(r => r.sub), [null, null, null, null]);
  assert.equal(left.champions[0].under, '69 цохилт');
  // Four on the board, nobody with both rounds in; the first round: 70 69 76 69. The two level on its lowest are both
  // named, in the order the field is kept in.
  assert.deepEqual(p.stats, {
    tiles: [
      { key: 'lines', label: 'Тоглогч', value: '4' }, { key: 'finished', label: 'Дууссан', value: '0' },
      { key: 'eagles', label: 'Eagle', value: '0' }, { key: 'birdies', label: 'Birdie', value: '8' },
    ],
    rounds: [{ key: 'r1', round: 'R1', gross: '69', toPar: '(−3)', who: 'Тэмүүлэн Дорж · John Smith', avg: '71.0', spoken: 'R1, Шилдэг тойрог 69 (−3), Тэмүүлэн Дорж · John Smith, Талбайн дундаж 71.0' }],
    note: null,
  });
});

test('between two rounds the strokes stand under the total again — where everybody named stands on the same', () => {
  // The first round in, nobody out in the second: the two who lead both took 69.
  const first = { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } };
  const p = page(OPEN({ scores: first }), { now: R2 + 6 * HOUR });
  assert.equal(p.state, 'live');
  assert.equal(p.champions[0].under, '69 цохилт');
  assert.equal(p.champions[0].spoken, 'Тэргүүлж байна, John Smith, Тэмүүлэн Дорж, −3, 69 цохилт');
  assert.deepEqual(rowsOf(p).map(r => r.sub), [null, null, null, null]);
  // Two level on a saved sheet that holds other strokes for each: neither's are said.
  const sheet = page(SHEET([
    { name: 'A', total: -4, gross: 140, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'B', total: -4, gross: 141, thru: 'F', status: '', rounds: [-3, -1] },
  ]), { now: AFTER_THREE });
  assert.deepEqual(sheet.champions[0].names.map(n => n.text), ['A', 'B']);
  assert.equal(sheet.champions[0].under, null);
  assert.equal(sheet.champions[0].rounds, null);
  // One alone has both.
  const alone = page(SHEET([{ name: 'A', total: -4, gross: 140, thru: 'F', status: '', rounds: [-2, -2] }]), { now: AFTER_THREE });
  assert.equal(alone.champions[0].under, '140 цохилт');
  assert.equal(alone.champions[0].rounds, 'R1 −2 · R2 −2');
});

test('more than two level in first place are counted, on the board and on a round’s lowest score', () => {
  const level = { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } };
  const p = page(OPEN({ scores: level, rounds: 1, endDate: '2026-08-21' }), { now: R1 + 30 * HOUR });
  assert.equal(p.state, 'final');
  assert.deepEqual(p.champions, [{
    key: 'board', caption: 'Аварга', names: [], tied: '3 тоглогч тэнцсэн', rounds: null, total: { text: '−1', tone: 'under' }, under: '71 цохилт',
    spoken: 'Аварга, 3 тоглогч тэнцсэн, −1, 71 цохилт',
  }]);
  assert.deepEqual(lines(p).slice(0, 3).map(x => x.slice(0, 2)), ['T1', 'T1', 'T1']);
  assert.equal(p.stats?.rounds[0].who, '3 тоглогч тэнцсэн');
  // 71, 71, 71 and 74 average 71.75: said to one decimal, rounded.
  assert.equal(p.stats?.rounds[0].avg, '71.8');
  // A one-round tournament has no round columns, which would say the total twice; and the bar has no round to name.
  assert.deepEqual(p.columns?.rounds, []);
  assert.equal(page(OPEN({ scores: { u_gan: { 1: card(-1, 9) } }, rounds: 1, endDate: '2026-08-21' }), { now: R1 + 10 * HOUR }).bar, 'Үр дүн · Явагдаж байна');
});

test('the cut: those who missed it stand under a line that says so, with the total they were cut on and no place', () => {
  const p = page(EIGHT(SECOND, CUT), { now: R2 + 10 * HOUR, viewer: NOBODY });
  assert.deepEqual(lines(p), [
    '1 | Player B [1] (9 нүх) | −2 −3 | −5 | 70',
    '2 | Player A (9 нүх) | −4 +1 | −3 | 68',
    '3 | Player C (6 нүх) | −2 E | −2 | 70',
    '—— CUT-ээс хасагдсан · эхний 3',
    '– | Player D [out] | E – | E | 72',
    '– | Player E [out] | E – | E | 72',
    '– | Player F [out] | +1 – | +1 | 73',
    '– | Player G [out] | +3 – | +3 | 75',
    '– | Player H [out] | +5 – | +5 | 77',
  ]);
  assert.deepEqual(p.tables[0].rows[3], { kind: 'cut', key: 'board:missed', left: 'CUT-ээс хасагдсан', right: 'эхний 3' });
  assert.equal(p.tables[0].count, '8 тоглогч');
  // A line that missed the cut keeps its total's colour, and is read out without a place.
  assert.deepEqual(rowsOf(p)[3].total, { text: 'E', tone: 'even' });
  assert.equal(rowsOf(p)[3].spoken, 'Player D, R1 E, R2 –, Нийт E, 72 цохилт');
  // A saved sheet marks who missed the cut, and holds no size for it: the line says only that.
  const sheet = page(SHEET(), { now: AFTER_THREE });
  assert.deepEqual(sheet.tables[0].rows[2], { kind: 'cut', key: 'board:missed', left: 'CUT-ээс хасагдсан', right: '' });
});

test('a table’s four parts, in order: those with a place, those who missed the cut, those who are out, those with nothing in', () => {
  // G withdrew and H was disqualified after the first round; one entered late and has no card.
  const tn = EIGHT(SECOND, CUT, { u_g: { status: 'WD' }, u_h: { status: 'DQ' }, u_late: { name: 'Late Entry' } });
  const p = page(tn, { now: R2 + 10 * HOUR, viewer: NOBODY });
  assert.deepEqual(lines(p), [
    '1 | Player B [1] (9 нүх) | −2 −3 | −5 | 70',
    '2 | Player A (9 нүх) | −4 +1 | −3 | 68',
    '3 | Player C (6 нүх) | −2 E | −2 | 70',
    '—— CUT-ээс хасагдсан · эхний 3',
    '– | Player D [out] | E – | E | 72',
    '– | Player E [out] | E – | E | 72',
    '– | Player F [out] | +1 – | +1 | 73',
    // What they are stands where the total would be; the round they played and its strokes are still theirs.
    '– | Player G [out] | +3 – | WD | 75',
    '– | Player H [out] | +5 – | DQ | 77',
    '– | Late Entry [out] | – – | – | –',
  ]);
  const [, , , , , , g, , late] = rowsOf(p);
  assert.deepEqual(g.total, { text: 'WD', tone: 'none' });
  assert.equal(g.spoken, 'Player G, R1 +3, R2 –, WD, 75 цохилт');
  assert.deepEqual(late.total, { text: '–', tone: 'none' });
  assert.equal(late.spoken, 'Late Entry, R1 –, R2 –, Нийт –');
  assert.deepEqual(late.card, cardOf('tn_eight', 'u_late'));
  // One who withdrew part of the way round is out: the line does not say how far it had got.
  const quit = page(EIGHT(SECOND, CUT, { u_c: { status: 'WD' } }), { now: R2 + 10 * HOUR, viewer: NOBODY });
  const c = rowsOf(quit).find(r => r.name === 'Player C');
  assert.deepEqual([c?.out, c?.total.text, c?.sub], [true, 'WD', null]);
});

test('a division nobody holds a place in has its table, and nobody is named over it', () => {
  const tn = THREE();
  const scores = tn.sp!.scores as Record<string, unknown>;
  delete scores.u_enkh;
  delete scores.u_nar;
  const p = page(tn, { now: AFTER_THREE });
  assert.deepEqual(p.champions.map(c => c.key), ['male']);
  assert.deepEqual(p.tables.map(x => [x.key, x.count]), [['male', '4 тоглогч'], ['female', '2 тоглогч']]);
  assert.deepEqual(lines(p, 1), ['– | Наран Цэцэг [out] | – – – | – | –', '– | Энхжин Сараа [out] | – – – | – | –']);
  // What is shared names the board that has a winner.
  assert.equal(resultsShare(tn, V1, { now: AFTER_THREE, t })?.split('\n')[1], 'Аварга: Эрэгтэй: Ганболд Бат −7');
});

test('match play with nothing drawn has the board its record holds — and no card behind a line: cards are stroke play’s', () => {
  const p = page({ ...OPEN(), id: 'tn_both', format: 'ryder' }, { now: R2 + 10 * HOUR });
  assert.equal(p.kind, 'board');
  assert.deepEqual(rowsOf(p).map(r => r.name), ['John Smith', 'Тэмүүлэн Дорж', 'Ганболд Бат', 'Энхжин Сараа']);
  assert.deepEqual(rowsOf(p).map(r => r.card), [null, null, null, null]);
});

test('teams: a one-ball team’s line is its own, with its members under its name where it leads', () => {
  const p = page(SCRAMBLE(), { now: day('2026-07-11') + 15 * HOUR });
  assert.equal(p.bar, 'Үр дүн · Явагдаж байна');
  assert.equal(p.facts, 'Scramble · 2 хүний баг · 18 нүх · PAR 72');
  // Two holes from home: no strokes yet under the total.
  assert.deepEqual(p.champions, [{
    key: 'board', caption: 'Тэргүүлж байна', names: [{ text: 'Б / В', mine: false, members: 'Б Б · В В' }], tied: null, rounds: null,
    total: { text: '−3', tone: 'under' }, under: null, spoken: 'Тэргүүлж байна, Б / В, Б Б · В В, −3',
  }]);
  assert.deepEqual(p.columns, { pos: 'Б', who: 'Баг', rounds: [], total: 'Нийт', strokes: 'Цохилт', posWidth: 30, roundWidth: 22, totalWidth: 38, strokesWidth: 54 });
  assert.deepEqual(lines(p), [
    '1 | Б / В [1] (16 нүх) | −3 | –',
    '2 | Ганболд / Тэмүүлэн [ТА] | −2 | 70',
    '3 | А / Энхжин | −1 | 71',
  ]);
  assert.equal(p.tables[0].count, '3 баг');
  assert.deepEqual(rowsOf(p).map(r => r.card), ['u_b+u_c', 'u_gan+u_tem', 'u_a+u_enkh'].map(k => cardOf('tn_scr', k)));
  // Three teams, two home in 70 and 71; their two birdies and one — a round still out is not counted.
  assert.deepEqual(p.stats, {
    tiles: [
      { key: 'lines', label: 'Баг', value: '3' }, { key: 'finished', label: 'Дууссан', value: '2' },
      { key: 'eagles', label: 'Eagle', value: '0' }, { key: 'birdies', label: 'Birdie', value: '3' },
    ],
    rounds: [{ key: 'r1', round: 'R1', gross: '70', toPar: '(−2)', who: 'Ганболд / Тэмүүлэн', avg: '70.5', spoken: 'R1, Шилдэг тойрог 70 (−2), Ганболд / Тэмүүлэн, Талбайн дундаж 70.5' }],
    note: null,
  });
  // One team alone on the board, home.
  const one = SCRAMBLE();
  one.sp!.scores = { 'u_gan+u_tem': { 1: card(-2) } };
  assert.equal(page(one, { now: day('2026-07-11') + 15 * HOUR }).tables[0].count, '3 баг');
  delete (one.sp!.players as Roster)['u_a+u_enkh'];
  delete (one.sp!.players as Roster)['u_b+u_c'];
  const alone = page(one, { now: day('2026-07-11') + 15 * HOUR });
  assert.equal(alone.tables[0].count, '1 баг');
  assert.deepEqual(alone.champions[0].names, [{ text: 'Ганболд / Тэмүүлэн', mine: true, members: 'Ганболд Бат · Тэмүүлэн Дорж' }]);
  assert.equal(alone.champions[0].spoken, 'Аварга, Ганболд / Тэмүүлэн, Та, Ганболд Бат · Тэмүүлэн Дорж, −2, 70 цохилт');
  // Three teams home and level: counted in a team's own word — over the board, on the round's lowest score, in what is shared.
  const level = SCRAMBLE();
  level.sp!.scores = { 'u_gan+u_tem': { 1: card(-2) }, 'u_a+u_enkh': { 1: card(-2) }, 'u_b+u_c': { 1: card(-2) } };
  const tied = page(level, { now: day('2026-07-11') + 15 * HOUR });
  assert.deepEqual([tied.champions[0].caption, tied.champions[0].names, tied.champions[0].tied], ['Аварга', [], '3 баг тэнцсэн']);
  assert.equal(tied.champions[0].spoken, 'Аварга, 3 баг тэнцсэн, −2, 70 цохилт');
  assert.deepEqual(tied.stats?.rounds.map(x => [x.who, x.spoken]), [['3 баг тэнцсэн', 'R1, Шилдэг тойрог 70 (−2), 3 баг тэнцсэн, Талбайн дундаж 70.0']]);
  assert.equal(resultsShare(level, V1, { now: day('2026-07-11') + 15 * HOUR, t })?.split('\n')[1], 'Аварга: 3 баг тэнцсэн −2');
});

test('a Four-Ball: the pairs stand on the board by their better ball, and the field has no numbers', () => {
  const p = page(FOURBALL(), { now: day('2026-07-18') + 15 * HOUR, viewer: TEM });
  assert.equal(p.facts, 'Four-Ball · 2 хүний баг · 18 нүх · PAR 72');
  assert.deepEqual(p.champions[0].names, [{ text: 'Ганболд / Тэмүүлэн', mine: true, members: 'Ганболд Бат · Тэмүүлэн Дорж' }]);
  assert.deepEqual(lines(p), [
    '1 | Ганболд / Тэмүүлэн [ТА] [1] | −1 | 71',
    '2 | Энхжин / Smith (9 нүх) | E | –',
  ]);
  assert.deepEqual(rowsOf(p).map(r => r.card), ['u_gan+u_tem', 'u_enkh+u_smith'].map(k => cardOf('tn_fb', k)));
  assert.equal(p.stats, null);
});

test('Stableford: the totals are points, the head says so, and the handicap a total was worked out with stands under the name', () => {
  const p = page(POINTS(), { now: day('2026-07-04') + 15 * HOUR });
  assert.equal(p.facts, 'Stableford · 18 нүх · PAR 72');
  assert.deepEqual(p.champions, [{
    key: 'board', caption: 'Тэргүүлж байна', names: [{ text: 'Ганболд Бат', mine: true, members: null }], tied: null, rounds: null,
    total: { text: '38', tone: 'over' }, under: 'оноо', spoken: 'Тэргүүлж байна, Ганболд Бат, Та, 38 оноо',
  }]);
  assert.equal(p.columns?.total, 'оноо');
  assert.deepEqual(lines(p), [
    '1 | Ганболд Бат [ТА] [1] (HCP 0) | 38 | 70',
    '2 | Тэмүүлэн Дорж (HCP 0) | 35 | 73',
    '3 | Энхжин Сараа (HCP 0 · 9 нүх) | 18 | –',
  ]);
  assert.equal(rowsOf(p)[0].spoken, 'Байр 1, Ганболд Бат, Та, оноо 38, 70 цохилт, HCP 0');
  // Stroke play says no handicap: its totals were not worked out with one.
  assert.deepEqual(rowsOf(page(THREE(), { now: AFTER_THREE }), 0).map(r => r.sub), [null, null, null, null]);
});

test('a record from before scores were kept in the app: its saved lines, with no card behind any and no numbers of the field', () => {
  const p = page(SHEET(), { now: AFTER_THREE });
  assert.equal(p.state, 'final');
  assert.equal(p.bar, 'Үр дүн · Албан ёсны дүн');
  assert.equal(p.where, '9-р сарын 13–14 · Mt. Bogd Golf Club');
  assert.equal(p.facts, '36 нүх · PAR 72');
  // The member is known by their name, written either way round.
  assert.deepEqual(p.champions, [{
    key: 'board', caption: 'Аварга', names: [{ text: 'Бат Ганболд', mine: true, members: null }], tied: null, rounds: 'R1 −2 · R2 −2',
    total: { text: '−4', tone: 'under' }, under: '140 цохилт', spoken: 'Аварга, Бат Ганболд, Та, R1 −2 · R2 −2, −4, 140 цохилт',
  }]);
  assert.deepEqual(lines(p), [
    '1 | Бат Ганболд [ТА] [1] | −2 −2 | −4 | 140',
    '2 | Дорж Тэмүүлэн | E +1 | +1 | 145',
    '—— CUT-ээс хасагдсан · ',
    // Strokes kept as figures are strokes too.
    '– | Сараа Энхжин [out] | +5 – | +5 | 77',
    '– | Smith John [out] | – – | WD | 75',
  ]);
  assert.deepEqual(rowsOf(p).map(r => r.card), [null, null, null, null]);
  assert.deepEqual(rowsOf(p).map(r => r.key), ['board:#0', 'board:#1', 'board:#2', 'board:#3']);
  assert.equal(p.stats, null);
  // A sheet with no strokes on any line has no column for them, and nothing under a total.
  const bare = page(SHEET([
    { name: 'A', total: -4, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'B', total: 0, gross: 'many', thru: 'F', status: '', rounds: [0, 0] },
  ]), { now: AFTER_THREE });
  assert.equal(bare.columns?.strokes, null);
  assert.equal(bare.columns?.strokesWidth, 0);
  assert.equal(bare.champions[0].under, null);
  assert.deepEqual(lines(bare), ['1 | A [1] | −2 −2 | −4 | –', '2 | B | E E | E | –']);
  assert.equal(rowsOf(bare)[0].spoken, 'Байр 1, A, R1 −2, R2 −2, Нийт −4');
  // On a narrow phone the rounds go under the name — of a line that has any: one whose rounds are missing, or hold
  // nothing, has none to say.
  const gaps = page(SHEET([
    { name: 'A', total: -4, gross: 140, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'B', total: 1, gross: 145, thru: 'F', status: '', rounds: [] },
    { name: 'C', total: 2, gross: 146, thru: 'F', status: '', rounds: ['', ''] },
    { name: 'D', total: 3, gross: 147, thru: 'F', status: '' },
  ]), { now: AFTER_THREE, width: 320 });
  assert.deepEqual(rowsOf(gaps).map(r => r.sub), ['R1 −2 · R2 −2', null, null, null]);
  // A saved line that does not say how far round it is, on a board still marked as being played: nothing under its name.
  const quiet = page({ ...SHEET([{ name: 'A', total: -1, status: '', rounds: [-1] }]), status: 'live' }, { now: AFTER_THREE });
  assert.equal(quiet.state, 'live');
  assert.deepEqual(rowsOf(quiet).map(r => r.sub), [null]);
});

test('nothing to show yet, and why', () => {
  const none = (p: ResultsPage) => [p.empty, p.share, p.web, p.champions.length, p.teams, p.tables.length, p.stats, p.sessions.length, p.standings.length];
  const nothing = (words: string) => [words, false, null, 0, null, 0, null, 0, 0];
  // Still to come — whatever was left on the record.
  const soon = page(OPEN(), { now: R1 - 10 * HOUR });
  assert.equal(soon.bar, 'Үр дүн · Удахгүй');
  assert.deepEqual(none(soon), nothing('Тэмцээн эхлээгүй байна'));
  assert.deepEqual(none(page(CUP_LIVE(), { now: day('2026-09-04') })), nothing('Тэмцээн эхлээгүй байна'));
  assert.deepEqual(none(page(DRAW(), { now: day('2026-06-05') })), nothing('Тэмцээн эхлээгүй байна'));
  // Being played, and nobody has a score.
  assert.deepEqual(none(page(OPEN({ scores: {} }), { now: R1 + 10 * HOUR })), nothing('Оноо оруулаагүй байна'));
  // Over with nothing on its record.
  assert.deepEqual(none(page({ id: 'tn_blank', name: 'Blank', startDate: '2022-06-11' }, { now: AFTER_THREE })), nothing('Үр дүн гараагүй байна'));
  assert.deepEqual(none(page(OPEN({ scores: {}, status: 'final' }), { now: R1 + 10 * HOUR })), nothing('Үр дүн гараагүй байна'));
  // Stableford on a course the app holds no par for each hole of: no points can be counted. (The venue's name alone finds a
  // course the app knows, so this one is played somewhere else.)
  const noPars = POINTS({ course: undefined, venue: 'Тэрэлж голф клуб' });
  assert.deepEqual(none(page(noPars, { now: day('2026-07-04') + 15 * HOUR })), nothing('Энэ талбайн нүх бүрийн пар бүртгэлгүй тул Stableford оноо бодогдохгүй.'));
  // Stroke play there has its board, each finished round against the par the record names — and no eagle or birdie
  // to count: the statistics say why.
  const away = page(OPEN({ course: undefined, venue: 'Тэрэлж голф клуб', scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(1) } }, rounds: 1, endDate: '2026-08-21' }), { now: R1 + 30 * HOUR });
  assert.equal(away.empty, null);
  assert.deepEqual(away.stats, {
    tiles: [{ key: 'lines', label: 'Тоглогч', value: '4' }, { key: 'finished', label: 'Дууссан', value: '2' }],
    rounds: [{ key: 'r1', round: 'R1', gross: '70', toPar: '(−2)', who: 'Ганболд Бат', avg: '71.5', spoken: 'R1, Шилдэг тойрог 70 (−2), Ганболд Бат, Талбайн дундаж 71.5' }],
    note: 'Энэ талбайн нүх бүрийн пар бүртгэлгүй тул дэлгэрэнгүй статистик гарахгүй.',
  });
  // Match play with nothing drawn has no board either; a draw with no match decided has no standings.
  assert.deepEqual(none(page(CUP([]), { now: FIRST })), nothing('Үр дүн гараагүй байна'));
  const out = DRAW({ m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: holes('a', 'a') } });
  assert.deepEqual(none(page(out, { now: DRAW_DAY })), nothing('Үр дүн гараагүй байна'));
  // The sponsors still stand on such a page.
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const backed = page(OPEN({ sponsors: [{ name: 'Golomt', logo: png, link: 'https://example.mn/golomt' }, { name: 'Named only' }] }), { now: R1 - 10 * HOUR });
  assert.deepEqual(backed.sponsors, [
    { key: '0:Golomt', name: 'Golomt', logo: png, link: 'https://example.mn/golomt' },
    { key: '1:Named only', name: 'Named only', logo: null, link: null },
  ]);
  // A record with no name and no days.
  const bare = page({ id: 'tn_bare', status: 'live' }, { now: AFTER_THREE });
  assert.deepEqual([bare.name, bare.where, bare.facts, bare.bar], ['—', '', '', 'Үр дүн · Явагдаж байна']);
});

test('the rounds have columns of their own while the name keeps its room beside them, and stand under the name otherwise', () => {
  const at = (width: number, tn = THREE()) => page(tn, { now: AFTER_THREE, width });
  // The design's phone, and one a little narrower: three round columns beside the name.
  for (const width of [390, 360]) {
    assert.deepEqual(at(width).columns?.rounds, ['R1', 'R2', 'R3'], String(width));
    assert.deepEqual(rowsOf(at(width), 0)[0].sub, null, String(width));
  }
  // The smallest phone: the rounds under the name, and no column for them.
  const narrow = at(320);
  assert.deepEqual(narrow.columns?.rounds, []);
  assert.deepEqual(lines(narrow, 0), [
    '1 | Ганболд Бат [ТА] [1] (R1 −2 · R2 −4 · R3 −1) | −7 | 209',
    '2 | Тэмүүлэн Дорж (R1 −3 · R2 −1 · R3 E) | −4 | 212',
    '3 | John Smith (R1 +2 · R2 +1 · R3 E) | +3 | 219',
    // One who has played no round has none to say.
    '– | Бат Болд [out] | WD | –',
  ]);
  assert.equal(rowsOf(narrow, 0)[0].spoken, 'Байр 1, Ганболд Бат, Та, Нийт −7, 209 цохилт, R1 −2 · R2 −4 · R3 −1');
  // The champion's rounds stand under the name whatever the table does.
  assert.equal(narrow.champions[0].rounds, 'R1 −2 · R2 −4 · R3 −1');
  // Where such a line has to turn, it turns between two parts: no part is broken between its own words.
  assert.equal(unbroken('R1 −2 · R2 −4 · 12 нүх'), 'R1\u00a0−2\u00a0· R2\u00a0−4\u00a0· 12\u00a0нүх');
  assert.equal(unbroken('HCP 14 · thru 9'), 'HCP\u00a014\u00a0· thru\u00a09');
  assert.equal(unbroken('70 (−2) · 4 тоглогч тэнцсэн'), '70\u00a0(−2)\u00a0· 4\u00a0тоглогч\u00a0тэнцсэн');
  assert.equal(unbroken('WD'), 'WD');
  // Where exactly: the side padding twice, the place, three rounds, the total, the strokes and five gaps take 250 points,
  // and the name is left a hundred or the rounds go under it.
  const taken = 2 * TABLE.padX + TABLE.pos + 3 * TABLE.round + TABLE.total + TABLE.strokes + 5 * TABLE.gap;
  assert.equal(taken, 250);
  assert.equal(at(taken + TABLE.name).columns?.rounds.length, 3);
  assert.equal(at(taken + TABLE.name - 1).columns?.rounds.length, 0);
  // A table with no strokes column leaves the name that column's room, and its gap.
  const plain = SHEET([{ name: 'A', total: -4, thru: 'F', status: '', rounds: [-2, -2] }, { name: 'B', total: 0, thru: 'F', status: '', rounds: [0, 0] }]);
  const free = 2 * TABLE.padX + TABLE.pos + 2 * TABLE.round + TABLE.total + 3 * TABLE.gap;
  assert.equal(free, 162);
  assert.equal(at(free + TABLE.name, plain).columns?.rounds.length, 2);
  assert.equal(at(free + TABLE.name - 1, plain).columns?.rounds.length, 0);
  // A round that reads in three letters makes every round column wider — and the name's room the less.
  const wild = THREE();
  (wild.sp!.scores as Record<string, Record<number, unknown>>).p_guest[2] = card(12);
  assert.equal(at(390, wild).columns?.roundWidth, TABLE.roundWide);
  assert.equal(rowsOf(at(390, wild), 0)[2].rounds[1].text, '+12');
  assert.equal(at(taken + 3 * (TABLE.roundWide - TABLE.round) + TABLE.name, wild).columns?.rounds.length, 3);
  assert.equal(at(taken + 3 * (TABLE.roundWide - TABLE.round) + TABLE.name - 1, wild).columns?.rounds.length, 0);
  // A place in three letters fits the design's column; one in four makes it wider, for every table of the page. A
  // field of a hundred and one: ninety-nine level in first place and two a stroke behind them.
  assert.equal(at(390).columns?.posWidth, TABLE.pos);
  const field = Array.from({ length: 101 }, (_, i) => `p${String(i).padStart(3, '0')}`);
  const many: Tournament = {
    ...OPEN({ rounds: 1, endDate: '2026-08-21' }),
    sp: {
      players: Object.fromEntries(field.map(k => [k, { name: `P ${k.slice(1)}` }])),
      scores: Object.fromEntries(field.map((k, i) => [k, { 1: card(i < 99 ? 0 : 1) }])),
    },
  };
  const crowd = page(many, { now: R1 + 30 * HOUR });
  assert.deepEqual(rowsOf(crowd).slice(0, 2).map(r => [r.pos, r.name]), [['T1', 'P 000'], ['T1', 'P 001']]);
  assert.deepEqual(rowsOf(crowd).slice(-2).map(r => [r.pos, r.name]), [['T100', 'P 099'], ['T100', 'P 100']]);
  assert.equal(crowd.columns?.posWidth, 36);
});

test('a table is shown a page at a time, and the line over those who missed the cut comes with the first of them', () => {
  const tn = EIGHT(SECOND, CUT);
  const some = (limit: number) => page(tn, { now: R2 + 10 * HOUR, limit }).tables[0];
  assert.deepEqual([some(3).rows.length, some(3).rest], [3, 5]);
  assert.deepEqual(some(3).rows.map(r => r.kind), ['row', 'row', 'row']);
  assert.deepEqual([some(4).rows.length, some(4).rest], [5, 4]);
  assert.deepEqual(some(4).rows.map(r => r.kind), ['row', 'row', 'row', 'cut', 'row']);
  assert.deepEqual([some(8).rows.length, some(8).rest], [9, 0]);
  assert.deepEqual([some(20).rows.length, some(20).rest], [9, 0]);
  // With no limit asked for, every line.
  assert.equal(page(tn, { now: R2 + 10 * HOUR }).tables[0].rest, 0);
  // The count is the board's, however many lines are shown.
  assert.equal(some(3).count, '8 тоглогч');
});

// ---- A cup ----

test('a cup being played: the two teams where the champions stand, the side ahead named, and every session with its matches', () => {
  const p = page(CUP_LIVE(), { now: FIRST });
  assert.equal(p.kind, 'cup');
  assert.equal(p.bar, 'Үр дүн · Явагдаж байна');
  assert.equal(p.where, '9-р сарын 5–6 · Chinggis Khaan Golf Course');
  // A cup's line is its format alone, and it has no round to be at — whatever rounds and par its record names.
  assert.equal(p.facts, 'Ryder Cup');
  const numbered = page({ ...CUP_LIVE(), rounds: 2, par: 72 }, { now: FIRST });
  assert.deepEqual([numbered.bar, numbered.facts], ['Үр дүн · Явагдаж байна', 'Ryder Cup']);
  assert.deepEqual(p.champions, []);
  assert.deepEqual(p.teams, {
    a: { key: 'a', short: 'ALTAI', name: 'Altai Holding', color: '#112233', logo: null, points: '1.5', caption: 'Тэргүүлж байна', won: false, behind: false },
    // A whole name that says no more than the short one is left out.
    b: { key: 'b', short: 'WELLCOM', name: null, color: '#aa3300', logo: null, points: '0.5', caption: null, won: false, behind: true },
    note: null,
    spoken: 'ALTAI 1.5, WELLCOM 0.5, Тэргүүлж байна ALTAI',
  });
  assert.deepEqual(p.sessions.map(x => [x.key, x.title, x.score, x.matches.length]), [
    ['0:s1', '1 дэх өдөр — FOURSOMES', 'ALTAI 1.5 – 0.5 WELLCOM', 2],
    ['1:s2', '1 дэх өдөр — FOUR-BALL', 'ALTAI 0 – 0 WELLCOM', 2],
    ['2:s3', '2 дахь өдөр — SINGLES', 'ALTAI 0 – 0 WELLCOM', 2],
  ]);
  // Each match is the Match Center's own row: won, halved, out on the course, waiting.
  const said = p.sessions.flatMap(x => x.matches).map(m => [m.top, m.team, m.main, m.mine, m.route?.pathname ?? null]);
  assert.deepEqual(said, [
    ['№1', 'ALTAI', '10 & 8', true, '/play/match/[id]'],
    ['№2', null, 'ТЭНЦСЭН', true, '/play/match/[id]'],
    ['№3 · THRU 3', 'ALTAI', '1 UP', true, '/play/match/[id]'],
    ['№4', null, '–', true, '/play/match/[id]'],
    ['№5', null, '–', true, '/play/match/[id]'],
    ['№6', null, '–', true, '/play/match/[id]'],
  ]);
  assert.deepEqual(page(CUP_LIVE(), { now: FIRST, viewer: NOBODY }).sessions.flatMap(x => x.matches).map(m => m.mine), Array(6).fill(false));
  assert.equal(p.share, true);
  assert.deepEqual([p.columns, p.tables, p.stats, p.standings], [null, [], null, []]);
  assert.deepEqual(p.web, { path: '/tnresult/tn_cup', sub: 'Story, carousel зураг' });
});

test('a cup that is over: who took it, however it was settled', () => {
  const head = (p: ResultsPage) => [p.bar, p.teams?.a.caption ?? null, p.teams?.b.caption ?? null, p.teams?.a.behind, p.teams?.b.behind, p.teams?.note ?? null];
  // Every point in on the last afternoon, WELLCOM 2.5 to 1.5: it is over though nobody has closed the tournament.
  const done = page(CUP_OVER(), { now: LAST });
  assert.equal(done.state, 'live');
  assert.deepEqual(head(done), ['Үр дүн · Дууссан', null, 'Ялагч', true, false, null]);
  assert.deepEqual([done.teams?.a.won, done.teams?.b.won], [false, true]);
  assert.equal(done.teams?.spoken, 'ALTAI 1.5, WELLCOM 2.5, Ялагч WELLCOM');
  // Closed, it is official.
  assert.deepEqual(head(page({ ...CUP_OVER(), status: 'final' }, { now: LAST })), ['Үр дүн · Албан ёсны дүн', null, 'Ялагч', true, false, null]);
  // The same matches on the first day are not the end of it: WELLCOM is ahead, and nothing is won.
  const early = page(CUP_OVER(), { now: FIRST });
  assert.deepEqual(head(early), ['Үр дүн · Явагдаж байна', null, 'Тэргүүлж байна', true, false, null]);
  assert.deepEqual([early.teams?.a.won, early.teams?.b.won], [false, false]);
  // Every point in and the two level: a playoff settles it, and until then nobody is named.
  const level = page(CUP(LEVEL), { now: LAST });
  assert.deepEqual(head(level), ['Үр дүн · Явагдаж байна', null, null, false, false, 'Оноо тэнцлээ — playoff шийднэ']);
  assert.equal(level.teams?.spoken, 'ALTAI 1.5, WELLCOM 1.5, Оноо тэнцлээ — playoff шийднэ');
  // The playoff out on the course: the same, and its session has no score — a playoff pays no point.
  const playing = page(CUP_PLAYING_OFF(), { now: LAST });
  assert.deepEqual(head(playing), ['Үр дүн · Явагдаж байна', null, null, false, false, 'Оноо тэнцлээ — playoff шийднэ']);
  assert.deepEqual(playing.sessions.map(x => [x.title, x.score]), [
    ['1 дэх өдөр — FOURSOMES', 'ALTAI 1 – 0 WELLCOM'], ['1 дэх өдөр — FOUR-BALL', 'ALTAI 0 – 1 WELLCOM'],
    ['2 дахь өдөр — SINGLES', 'ALTAI 0.5 – 0.5 WELLCOM'], ['Playoff — FOURSOMES', null],
  ]);
  // Settled by the playoff: the points stay level, and the line says who took it.
  const played = page(CUP_PLAYED_OFF(), { now: LAST });
  assert.deepEqual(head(played), ['Үр дүн · Дууссан', null, 'Ялагч', false, false, 'WELLCOM playoff-оор ялав']);
  assert.deepEqual([played.teams?.a.points, played.teams?.b.points, played.teams?.b.won], ['1.5', '1.5', true]);
  assert.equal(played.teams?.spoken, 'ALTAI 1.5, WELLCOM 1.5, WELLCOM playoff-оор ялав');
  // Closed level with no playoff: shared.
  const shared = page(CUP(LEVEL, {}, { status: 'final' }), { now: LAST });
  assert.deepEqual(head(shared), ['Үр дүн · Албан ёсны дүн', null, null, false, false, 'Оноо тэнцсэн']);
  // Closed with matches still out: the side with more points took it.
  const shut = page({ ...CUP_LIVE(), status: 'final' }, { now: FIRST });
  assert.deepEqual(head(shut), ['Үр дүн · Албан ёсны дүн', 'Ялагч', null, false, true, null]);
  assert.equal(shut.teams?.spoken, 'ALTAI 1.5, WELLCOM 0.5, Ялагч ALTAI');
});

test('a cup’s matches that name no session stand in a block of their own, and a cup with no sessions has just its matches', () => {
  // One match names no session, one a session that is gone.
  const stray = page(CUP([['s1', TAKEN('a')], [null, SHARED()], ['gone', TAKEN('b')]]), { now: FIRST });
  assert.deepEqual(stray.sessions.map(x => [x.key, x.title, x.score, x.matches.map(m => m.top)]), [
    ['0:s1', '1 дэх өдөр — FOURSOMES', 'ALTAI 1 – 0 WELLCOM', ['№1']],
    ['1:none', 'Session-гүй', 'ALTAI 0.5 – 1.5 WELLCOM', ['№2', '№3']],
  ]);
  const plain = page(CUP([[null, TAKEN('a')], [null, SHARED()]], { sessions: {} }), { now: FIRST });
  assert.deepEqual(plain.sessions.map(x => [x.key, x.title, x.score, x.matches.length]), [['0:none', 'Матчууд', 'ALTAI 1.5 – 0.5 WELLCOM', 2]]);
  // A team's mark the phone can draw is handed on; anything else is not.
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const marked = page(CUP([['s1', TAKEN('a')]], { teams: { a: { name: 'Altai Holding', short: 'ALTAI', logo: png }, b: { name: 'Wellcom', logo: 'https://example.mn/x.png' } } }), { now: FIRST });
  assert.deepEqual([marked.teams?.a.logo, marked.teams?.b.logo], [png, null]);
  const vector = page(CUP([['s1', TAKEN('a')]], { teams: { a: { name: 'Altai Holding', short: 'ALTAI', logo: SVG }, b: { name: 'Wellcom' } } }), { now: FIRST });
  assert.equal(vector.teams?.a.logo, null);
  // A session that names no day and no format is still a session.
  const nameless = page(CUP([['s9', TAKEN('a')]], { sessions: { s9: { id: 's9' } } }), { now: FIRST });
  assert.deepEqual(nameless.sessions.map(x => [x.key, x.title]), [['0:s9', 'Session']]);
});

// ---- A draw of singles ----

test('a draw of singles: who heads it, and its standings with their places', () => {
  const p = page(DRAW(), { now: DRAW_DAY });
  assert.equal(p.kind, 'singles');
  assert.equal(p.bar, 'Үр дүн · Явагдаж байна');
  assert.equal(p.facts, 'Match play');
  // Ганболд and the guest: a win and a half each. While it is played they lead it — level on points and on wins, they
  // stand by name, as the standings do.
  assert.deepEqual(p.champions, [{
    key: 'singles', caption: 'Тэргүүлж байна',
    names: [{ text: 'John Smith', mine: false, members: null }, { text: 'Ганболд Бат', mine: true, members: null }],
    tied: null, rounds: null, total: { text: '1.5', tone: 'over' }, under: 'оноо',
    spoken: 'Тэргүүлж байна, John Smith, Ганболд Бат, Та, 1.5 оноо',
  }]);
  assert.deepEqual(p.standings.map(r => [r.pos, r.name, r.you, r.first, r.played, r.wlh, r.points]), [
    ['T1', 'John Smith', false, true, '2', '1-0-1', '1.5'],
    ['T1', 'Ганболд Бат', true, true, '2', '1-0-1', '1.5'],
    ['T3', 'Тэмүүлэн Дорж', false, false, '1', '0-1-0', '0'],
    ['T3', 'Энхжин Сараа', false, false, '1', '0-1-0', '0'],
  ]);
  assert.match(p.standings[0].spoken, /^Байр T1, John Smith/);
  assert.match(p.standings[1].spoken, /^Байр T1, Ганболд Бат, Та/);
  assert.deepEqual([p.teams, p.columns, p.tables, p.stats, p.sessions], [null, null, [], null, []]);
  assert.deepEqual(p.web, { path: '/tnresult/tn_draw', sub: 'Story, carousel зураг' });
  // A draw played over rounds says how many; it has no par to say.
  assert.equal(page(DRAW(undefined, { rounds: 3, par: 72 }), { now: DRAW_DAY }).facts, 'Match play · 3 тойрог');
  // Closed, those in front have won it.
  const over = page(DRAW(undefined, { status: 'final' }), { now: DRAW_DAY });
  assert.equal(over.bar, 'Үр дүн · Албан ёсны дүн');
  assert.equal(over.champions[0].caption, 'Аварга');
  // More than two level in front are counted.
  const three = page(DRAW({
    m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: SHARED() },
    m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: SHARED() },
  }), { now: DRAW_DAY });
  assert.deepEqual([three.champions[0].names, three.champions[0].tied, three.champions[0].total.text], [[], '4 тоглогч тэнцсэн', '0.5']);
  // Three: Ганболд, Энхжин and Тэмүүлэн with a win each — Тэмүүлэн's from two matches.
  const trio = DRAW({
    m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: TAKEN('a') },
    m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: TAKEN('a') },
    m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['u_tem'], b: ['p_guest'] }, holes: TAKEN('a') },
  });
  const level3 = page(trio, { now: DRAW_DAY });
  assert.deepEqual([level3.champions[0].names, level3.champions[0].tied, level3.champions[0].total.text], [[], '3 тоглогч тэнцсэн', '1']);
  assert.deepEqual(level3.standings.map(r => [r.pos, r.name]), [['T1', 'Ганболд Бат'], ['T1', 'Тэмүүлэн Дорж'], ['T1', 'Энхжин Сараа'], ['4', 'John Smith']]);
  assert.equal(resultsShare(trio, V1, { now: DRAW_DAY, t })?.split('\n')[1], 'Тэргүүлж байна: 3 тоглогч тэнцсэн · 1 оноо');
});

// ---- Sharing ----

test('what sharing the results says: the tournament, who won or leads, its hashtags and the link anyone can open', () => {
  const share = (tn: Tournament, now: number) => resultsShare(tn, V1, { now, t });
  assert.equal(share(THREE(), AFTER_THREE), [
    'Хан-Уул аварга 2026 — Үр дүн',
    'Аварга: Эрэгтэй: Ганболд Бат −7 · Эмэгтэй: Энхжин Сараа −4',
    '#UBGolf #ХанУулаварга2026',
    'https://ubgolf.club/#/tnresult/tn_three',
  ].join('\n'));
  // Being played, two level: both are named.
  assert.equal(share(OPEN(), R2 + 10 * HOUR), [
    'UB Open — Үр дүн',
    'Тэргүүлж байна: John Smith, Тэмүүлэн Дорж −3',
    '#UBGolf #UBOpen',
    'https://ubgolf.club/#/tnresult/tn_open',
  ].join('\n'));
  // More than two are counted, as the page counts them.
  const level = { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } };
  assert.equal(share(OPEN({ scores: level, rounds: 1, endDate: '2026-08-21' }), R1 + 30 * HOUR)?.split('\n')[1], 'Аварга: 3 тоглогч тэнцсэн −1');
  // Points are said to be points; the organiser's own hashtags stand in place of the app's.
  assert.equal(share(POINTS({ hashtag: '#SkyStableford' }), day('2026-07-04') + 15 * HOUR), [
    'Stableford Day — Үр дүн',
    'Тэргүүлж байна: Ганболд Бат 38 оноо',
    '#SkyStableford',
    'https://ubgolf.club/#/tnresult/tn_stb',
  ].join('\n'));
  // A cup: its score, and under it who is ahead, who took it, or what is still to settle it.
  const cup = (tn: Tournament, now: number) => share(tn, now)?.split('\n').slice(1, -2);
  assert.equal(share(CUP_LIVE(), FIRST), [
    'M Cup — Үр дүн', 'ALTAI 1.5 – 0.5 WELLCOM', 'Тэргүүлж байна: ALTAI', '#UBGolf #MCup', 'https://ubgolf.club/#/tnresult/tn_cup',
  ].join('\n'));
  assert.deepEqual(cup(CUP_OVER(), LAST), ['ALTAI 1.5 – 2.5 WELLCOM', 'Ялагч: WELLCOM']);
  assert.deepEqual(cup(CUP(LEVEL), LAST), ['ALTAI 1.5 – 1.5 WELLCOM', 'Оноо тэнцлээ — playoff шийднэ']);
  assert.deepEqual(cup(CUP_PLAYING_OFF(), LAST), ['ALTAI 1.5 – 1.5 WELLCOM', 'Оноо тэнцлээ — playoff шийднэ']);
  assert.deepEqual(cup(CUP_PLAYED_OFF(), LAST), ['ALTAI 1.5 – 1.5 WELLCOM', 'WELLCOM playoff-оор ялав']);
  assert.deepEqual(cup(CUP(LEVEL, {}, { status: 'final' }), LAST), ['ALTAI 1.5 – 1.5 WELLCOM', 'Оноо тэнцсэн']);
  // Level while it is played: the score alone.
  assert.deepEqual(cup(CUP([['s1', TAKEN('a')], ['s2', TAKEN('b')], ['s3', {}]]), FIRST), ['ALTAI 1 – 1 WELLCOM']);
  // A draw of singles: who heads it, and on how many points.
  assert.equal(share(DRAW(), DRAW_DAY), [
    'Match Play Championship — Үр дүн',
    'Тэргүүлж байна: John Smith, Ганболд Бат · 1.5 оноо',
    '#UBGolf #MatchPlayChampionship',
    'https://ubgolf.club/#/tnresult/tn_draw',
  ].join('\n'));
  assert.equal(share(DRAW(undefined, { status: 'final' }), DRAW_DAY)?.split('\n')[1], 'Аварга: John Smith, Ганболд Бат · 1.5 оноо');
  // Nothing to share: no results yet, or an id that could not stand in an address.
  assert.equal(share(OPEN(), R1 - 10 * HOUR), null);
  assert.equal(share(OPEN({ scores: {} }), R1 + 10 * HOUR), null);
  for (const id of ['a/b', '../admin', 'tn 1', '', 'constructor']) assert.equal(share({ ...THREE(), id }, AFTER_THREE), null, id);
  // A tournament with no name: its results all the same.
  assert.deepEqual(share({ ...THREE(), name: undefined }, AFTER_THREE)?.split('\n').slice(0, 2), ['Үр дүн', 'Аварга: Эрэгтэй: Ганболд Бат −7 · Эмэгтэй: Энхжин Сараа −4']);
  // What is shared does not depend on who shares it.
  assert.equal(resultsShare(THREE(), V1, { now: AFTER_THREE, t }), share(THREE(), AFTER_THREE));
});

// ---- In English ----

test('the page in English: its own words, and a strokes column as wide as its heading', () => {
  setLang('en');
  try {
    const p = resultsPage(THREE(), { viewer: TEM, now: AFTER_THREE, t, lang: 'en', width: 390 });
    assert.equal(p.bar, 'Results · Official');
    assert.equal(p.where, 'Aug 21–23 · Sky Resort Golf Club');
    assert.equal(p.facts, 'Stroke play · 54 holes · PAR 72');
    assert.deepEqual(p.champions.map(c => [c.caption, c.under, c.spoken]), [
      // A division is called what the tournament's own page calls it.
      ['Champion · male', '209 strokes', 'Champion · male, Ганболд Бат, R1 −2 · R2 −4 · R3 −1, −7, 209 strokes'],
      ['Champion · female', '212 strokes', 'Champion · female, Энхжин Сараа, R1 −5 · R2 −1 · R3 +2, −4, 212 strokes'],
    ]);
    // «STROKES» is longer than «ЦОХИЛТ»: its column is as wide as its seven letters need.
    assert.deepEqual(p.columns, {
      pos: 'Pos', who: 'PLAYER', rounds: ['R1', 'R2', 'R3'], total: 'TOT', strokes: 'Strokes',
      posWidth: 30, roundWidth: 22, totalWidth: 38, strokesWidth: 60,
    });
    assert.deepEqual(p.tables.map(x => [x.heading, x.count]), [['Male', '4 players'], ['Female', '2 players']]);
    assert.equal(rowsOf(p, 0)[1].spoken, 'POS 2, Тэмүүлэн Дорж, You, R1 −3, R2 −1, R3 E, TOT −4, 212 strokes');
    assert.deepEqual(p.stats?.tiles.map(x => x.label), ['PLAYER', 'Finished', 'Eagle', 'Birdie']);
    assert.equal(p.stats?.rounds[0].spoken, 'R1, Low round 67 (−5), Энхжин Сараа, Field avg 70.4');
    assert.deepEqual(p.web, { path: '/tnresult/tn_three', sub: 'story and carousel pictures' });
    // The wider column takes six points of the name's room: the rounds go under the name six points sooner.
    const taken = 2 * TABLE.padX + TABLE.pos + 3 * TABLE.round + TABLE.total + 60 + 5 * TABLE.gap;
    const at = (width: number) => resultsPage(THREE(), { viewer: TEM, now: AFTER_THREE, t, lang: 'en', width }).columns?.rounds.length;
    assert.deepEqual([at(taken + TABLE.name), at(taken + TABLE.name - 1), at(360), at(320)], [3, 0, 3, 0]);

    const live = resultsPage(EIGHT(SECOND, CUT), { viewer: NOBODY, now: R2 + 10 * HOUR, t, lang: 'en', width: 390 });
    assert.equal(live.bar, 'Results · As of round 2');
    assert.equal(live.champions[0].caption, 'Leading');
    assert.equal(line(live.tables[0].rows[0]), '1 | Player B [1] (thru 9) | −2 −3 | −5 | 70');
    assert.equal(line(live.tables[0].rows[3]), '—— Missed cut · top 3');
    assert.equal(resultsPage(OPEN(), { viewer: null, now: R1 - 10 * HOUR, t, lang: 'en' }).empty, 'The tournament has not started yet');
    assert.equal(resultsPage(OPEN({ scores: {} }), { viewer: null, now: R1 + 10 * HOUR, t, lang: 'en' }).empty, 'No scores yet');
    assert.equal(resultsPage(OPEN({ scores: {}, status: 'final' }), { viewer: null, now: R1 + 10 * HOUR, t, lang: 'en' }).empty, 'No results yet');

    // One is one.
    assert.equal(resultsPage(SHEET([{ name: 'A', total: 0 }]), { viewer: null, now: AFTER_THREE, t, lang: 'en' }).tables[0].count, '1 player');
    const pair = SCRAMBLE();
    pair.sp!.scores = { 'u_gan+u_tem': { 1: card(-2) } };
    delete (pair.sp!.players as Roster)['u_a+u_enkh'];
    delete (pair.sp!.players as Roster)['u_b+u_c'];
    assert.equal(resultsPage(pair, { viewer: null, now: day('2026-07-11') + 15 * HOUR, t, lang: 'en' }).tables[0].count, '1 team');

    const cup = resultsPage(CUP_PLAYED_OFF(), { viewer: null, now: LAST, t, lang: 'en' });
    assert.deepEqual([cup.bar, cup.teams?.b.caption, cup.teams?.note], ['Results · Finished', 'Winner', 'WELLCOM won the playoff']);
    assert.deepEqual(cup.sessions.map(x => x.title), ['Day 1 — FOURSOMES', 'Day 1 — FOUR-BALL', 'Day 2 — SINGLES', 'Playoff — FOURSOMES']);
    assert.equal(resultsPage(CUP(LEVEL), { viewer: null, now: LAST, t, lang: 'en' }).teams?.note, 'Level — a playoff decides it');
    assert.equal(resultsPage(CUP(LEVEL, {}, { status: 'final' }), { viewer: null, now: LAST, t, lang: 'en' }).teams?.note, 'Level on points');
    assert.equal(resultsPage(CUP([[null, TAKEN('a')]], { sessions: {} }), { viewer: null, now: FIRST, t, lang: 'en' }).sessions[0].title, 'Matches');

    assert.equal(resultsShare(THREE(), V1, { now: AFTER_THREE, t }), [
      'Хан-Уул аварга 2026 — Results',
      'Champion: Male: Ганболд Бат −7 · Female: Энхжин Сараа −4',
      '#UBGolf #ХанУулаварга2026',
      'https://ubgolf.club/#/tnresult/tn_three',
    ].join('\n'));
    assert.equal(resultsShare(POINTS(), V1, { now: day('2026-07-04') + 15 * HOUR, t })?.split('\n')[1], 'Leading: Ганболд Бат 38 pts');
  } finally {
    setLang('mn');
  }
});

// ---- On paper (src/play/card-print: resultsSheet) ----

// The results as the screen prints them: every line, and a column for every round.
const paper = (tn: Tournament, now: number, lang: 'mn' | 'en' = 'mn') => {
  const p = resultsPage(tn, { viewer: GAN, t, lang, now, width: 2000 });
  return { p, html: resultsSheet(p, { t, lang, link: `${V1}/#${p.web?.path ?? ''}` }) };
};
const times = (html: string, part: string) => html.split(part).length - 1;

test('on paper: a board’s champions, every line of each table with a column for every round, the field, the QR code', () => {
  const { p, html } = paper(THREE(), AFTER_THREE);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<h1>Хан-Уул аварга 2026<\/h1>/);
  assert.ok(html.includes(p.where) && html.includes(p.facts) && html.includes(p.bar));
  // Both divisions' champions, and both tables whole: the man who withdrew too, quiet.
  assert.equal(times(html, 'class="champ"'), 2);
  assert.equal(times(html, '<table class="report results">'), 2);
  for (const name of ['Ганболд Бат', 'Тэмүүлэн Дорж', 'John Smith', 'Бат Болд', 'Энхжин Сараа', 'Наран Цэцэг']) assert.ok(html.includes(name), name);
  assert.deepEqual(p.columns?.rounds, ['R1', 'R2', 'R3']);
  assert.equal(times(html, '<th>R1</th>'), 2);
  assert.equal(times(html, 'class="quiet"'), 1);
  // Under par is red; the field's numbers; the QR code of V1's page and its link.
  assert.ok(html.includes('class="net under">−7<'));
  assert.ok(html.includes('Статистик') && html.includes('Шилдэг тойрог') && html.includes('70.4'));
  assert.ok(html.includes('<svg') && html.includes('https://ubgolf.club/#/tnresult/tn_three'));
  // The member's own line is not marked: the paper is anybody's.
  assert.ok(!html.includes('ТА<') && !html.includes('[ТА]'));
});

test('on paper: a long table is printed whole, though the screen shows a page of it', () => {
  const tn = SHEET(Array.from({ length: 40 }, (_, i) => ({ name: `Тоглогч ${i + 1}`, total: i })));
  const shown = resultsPage(tn, { viewer: null, t, now: AFTER_THREE, width: 390, limit: 20 });
  const { html } = paper(tn, AFTER_THREE);
  assert.ok(shown.tables[0].rest > 0);
  assert.ok(html.includes('Тоглогч 40<'));
});

test('on paper: a cup’s two teams and every session with its matches; a draw’s standings', () => {
  const cup = paper(CUP_OVER(), LAST);
  assert.ok(cup.html.includes('ALTAI') && cup.html.includes('WELLCOM'));
  assert.equal(times(cup.html, '<table class="report matches">'), cup.p.sessions.length);
  assert.equal(times(cup.html, '<td class="mid">'), cup.p.sessions.reduce((n, x) => n + x.matches.length, 0));
  assert.ok(cup.html.includes('class="who side won"') || cup.html.includes('class="side end won"'));
  const draw = paper(DRAW(), DRAW_DAY);
  assert.ok(draw.html.includes('Байрлал') && draw.html.includes('W-L-H') && draw.html.includes('1-0-1'));
  assert.equal(times(draw.html, '<td class="place">T'), 4);
});

test('on paper: words from the record are escaped; nothing yet is said; English', () => {
  const { html } = paper(THREE({ name: '<img src=x onerror=alert(1)> & "Open"' }), AFTER_THREE);
  assert.ok(!html.includes('<img') && html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;Open&quot;'));
  const before = paper(OPEN(), R1 - 10 * HOUR);
  assert.ok(before.html.includes('class="empty">Тэмцээн хараахан эхлээгүй') || before.html.includes(`class="empty">${before.p.empty}`));
  assert.equal(times(before.html, '<table'), 0);
  try {
    setLang('en');
    const en = paper(THREE(), AFTER_THREE, 'en');
    assert.ok(en.html.includes('<html lang="en">') && en.html.includes('Statistics') && en.html.includes('Results'));
  } finally {
    setLang('mn');
  }
});
