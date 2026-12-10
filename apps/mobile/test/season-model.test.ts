import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_DATA, coursePars } from '@ubgolf/core/courses';
import { tournamentsOf } from '../src/data/tournament-read.ts';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import type { BoardLine, CupLine } from '../src/play/tournaments-model.ts';
import {
  CHAMPIONS_PAGE, cellCount, holesPage, many, nameKeysOf, seasonChoice, statsPage,
  type HoleNine, type HolesPage, type SeasonViewer, type StatsPage,
} from '../src/ranking/season-model.ts';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
// The first of December 2026: every tournament of the year is over.
const WINTER = day('2026-12-01');
// A mark a phone can draw, and two it cannot.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';

// The members who look at the pages.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
// Another member altogether, whose name is made of the same two words as Ганболд Бат's.
const NAMESAKE = { id: 'u_other', firstName: 'Ганболд', lastName: 'Бат', name: 'Бат Ганболд' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// A card: par on every hole as far as `upto`, the first |toPar| holes one
// stroke under it, or over. Sky Resort is par 5 4 4 3 5 4 4 3 4 out, and
// Chinggis Khaan 4 4 4 4 5 3 4 4 3.
const SKY = coursePars('sky') as Record<number, number>;
const RIVER = coursePars('chinggis') as Record<number, number>;
const card = (toPar = 0, upto = 18, pars = SKY) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, pars[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

type Record_ = Record<string, unknown>;
/** The tournaments as the app is handed them: each read soundly on its way in, and known by the key it is kept under. */
const handed = (...list: Record_[]): Tournament[] => tournamentsOf(Object.fromEntries(list.map(tn => [String(tn.id), tn])));

const FIELD = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' },
});
// The first round is in and the second is on the course.
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
// Every card of both rounds: Ганболд 70 69, Тэмүүлэн 69 72, Энхжин 76 74, the guest 69 73. Ганболд wins it at −5.
const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) },
});
// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026.
const OPEN = ({ scores = ALL_IN(), players = {}, ...extra }: { scores?: object; players?: object; [k: string]: unknown } = {}): Record_ => ({
  id: 't_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores },
});
// One ball a team: the first team is in at 66, the second is three holes from home.
const SCRAMBLE = (): Record_ => ({
  id: 't_scr', name: 'Scramble Day', format: 'scramble', course: 'sky', par: 72, rounds: 1, spTeamSize: 2, startDate: '2026-07-11',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', hcp: 9, members: { u_gan: true, u_tem: true } },
      'u_enkh+u_smith': { kind: 'team', name: 'Энхжин / Smith', hcp: 5, members: { u_enkh: true, u_smith: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_smith: { name: 'John Smith', userId: 'u_smith', hcp: 4 },
    },
    scores: { 'u_gan+u_tem': { 1: card(-6) }, 'u_enkh+u_smith': { 1: card(-4, 15) } },
  },
});
// A Four-Ball: every member on a card of their own, the pair's score its better ball.
const FOURBALL = (): Record_ => ({
  id: 't_fb', name: 'Fourball Open', format: 'fourball', course: 'sky', par: 72, rounds: 1, spTeamRank: 'board', startDate: '2026-07-18',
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
// A record from before scores were kept in the app: the lines its sheet was saved with, names and no ids.
const SHEET = (): Record_ => ({
  id: 't_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', par: 72, rounds: 2, startDate: '2025-09-13', endDate: '2025-09-14',
  entries: [
    { name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', sheetPos: '1', rounds: [-2, -2], grossRounds: [70, 70] },
    { name: 'Дорж Тэмүүлэн', total: 1, gross: 145, thru: 'F', status: '', sheetPos: '2', rounds: [0, 1], grossRounds: [72, 73] },
  ],
});

// Match play.
const holes = (...results: string[]) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
const wonBy = (k: string) => holes(...Array(10).fill(k));       // ten holes in a row: 10 & 8
const allHalved = () => holes(...Array(18).fill('h'));
const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' },
});
// A cup in two teams over two days, 5 and 6 September 2026. `rows` is one [session, holes, more] for each match.
const CUP = (rows: [string, object, object?][], mp: object = {}, extra: Record_ = {}): Record_ => ({
  id: 't_cup', name: 'M Cup', format: 'ryder', venue: 'Chinggis Khaan Golf Course', startDate: '2026-09-05', endDate: '2026-09-06',
  ...extra,
  mp: {
    teams: { a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233' }, b: { name: 'Wellcom' } },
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
// Over: Wellcom 2.5, Altai 1.5.
const CUP_OVER = () => CUP([['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', wonBy('b')], ['s3', allHalved()]]);
// Everything played, and the two level.
const LEVEL_ROWS = (): [string, object, object?][] => [['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', allHalved()]];
// Level, and then Wellcom took it on the last hole of a playoff.
const CUP_PLAYED_OFF = () => CUP(
  [...LEVEL_ROWS(), ['sPo', holes('h', 'h', 'h', 'b'), { playoff: true, holeList: [1, 8, 9], totalHoles: 3, format: 'FOURSOMES' }]],
  { sessions: { ...SESSIONS(), sPo: { id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', startTime: '', playoff: true, holeList: [1, 8, 9] } } },
);
// A plain draw of singles: the second match is decided, the first is two holes old.
const DRAW = (matches: Record_ = {}, roster: Record_ = {}): Record_ => ({
  id: 't_draw', name: 'Match Play Championship', format: 'match', venue: 'Sky Resort Golf Club', startDate: '2026-06-06', endDate: '2026-06-07',
  mp: {
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh' }, p_guest: { name: 'John Smith' },
      ...roster,
    },
    matches: {
      m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: holes('a', 'a') },
      m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: wonBy('b') },
      ...matches,
    },
  },
});

// The club's summer of 2026, and the one tournament of the autumn before.
const SUMMER = () => handed(OPEN(), SCRAMBLE(), FOURBALL(), DRAW(), CUP_OVER(), SHEET());

const stats = (all: Tournament[], more: { year?: number; viewer?: SeasonViewer; now?: number; lang?: 'mn' | 'en'; limit?: number } = {}): StatsPage =>
  statsPage(all, { year: more.year ?? 2026, viewer: 'viewer' in more ? more.viewer : GAN, now: more.now ?? WINTER, t, lang: more.lang, limit: more.limit });
const holesOf = (all: Tournament[], more: { year?: number; now?: number } = {}): HolesPage =>
  holesPage(all, { year: more.year ?? 2026, now: more.now ?? WINTER, t });

const board = (line: BoardLine | CupLine): BoardLine => { assert.equal(line.kind, 'board'); return line as BoardLine; };
const cup = (line: BoardLine | CupLine): CupLine => { assert.equal(line.kind, 'cup'); return line as CupLine; };
/** A champion's line in a few words: «Ялагч | Ганболд Бат* | −5», a star on the member's own name. */
const brief = (line: BoardLine | CupLine): string => (line.kind === 'cup'
  ? [line.caption, `${line.a.name} ${line.a.points}${line.a.behind ? ' (behind)' : ''}`, `${line.b.name} ${line.b.points}${line.b.behind ? ' (behind)' : ''}`, line.note].filter(Boolean).join(' | ')
  : [line.caption, line.division, line.tied ?? line.names.map(n => `${n.text}${n.mine ? '*' : ''}`).join(' + '), line.score].filter(Boolean).join(' | '));
/** A nine of a course's table in a few words: its four rows, each with what it comes to. */
const rows = (nine: HoleNine) => ({
  holes: `${nine.cells.map(c => c.hole).join(' ')} ${nine.sum}`,
  par: `${nine.cells.map(c => c.par).join(' ')} = ${nine.par}`,
  birdies: `${nine.cells.map(c => c.birdies).join(' ')} = ${nine.birdies}`,
  eagles: `${nine.cells.map(c => c.eagles).join(' ')} = ${nine.eagles}`,
});

// ---- Which season ----

test('the seasons to choose from, and the one shown: the member\'s choice while it is a season, else the one the pages open on', () => {
  const all = SUMMER();
  assert.deepEqual(seasonChoice(all, null, WINTER), { years: [2026, 2025], year: 2026 });
  assert.deepEqual(seasonChoice(all, 2025, WINTER), { years: [2026, 2025], year: 2025 });
  // A year that is no season — it never was one, or its last tournament was taken away — gives way.
  assert.deepEqual(seasonChoice(all, 2001, WINTER), { years: [2026, 2025], year: 2026 });
  assert.deepEqual(seasonChoice(handed(SHEET()), 2026, WINTER), { years: [2025], year: 2025 });
  // A new year with no tournament in it yet opens on the latest season there is; with one, on itself.
  assert.deepEqual(seasonChoice(all, null, day('2027-02-01')), { years: [2026, 2025], year: 2026 });
  const next = handed(...[OPEN(), SHEET(), { id: 't_next', name: 'Opening Day', startDate: '2027-05-01' }]);
  assert.deepEqual(seasonChoice(next, null, day('2027-02-01')), { years: [2027, 2026, 2025], year: 2027 });
  // This year for as long as it has a tournament, though next year's first is entered already.
  assert.deepEqual(seasonChoice(next, null, WINTER), { years: [2027, 2026, 2025], year: 2026 });
  // No tournament at all: this year, with nothing to choose from.
  assert.deepEqual(seasonChoice([], null, WINTER), { years: [], year: 2026 });
  assert.deepEqual(seasonChoice([], 2025, WINTER), { years: [], year: 2026 });
});

// ---- Who is looking ----

test('the member\'s own spellings: their names as far as they are words', () => {
  assert.deepEqual(nameKeysOf(GAN), nameKeysOf({ id: 'x', fullName: '  Бат   ГАНБОЛД ' }));
  assert.equal(nameKeysOf(GAN).length, 1);
  // The given name and the father's name make a spelling together; one word alone is none.
  assert.deepEqual(nameKeysOf({ id: 'x', firstName: 'Бат', lastName: 'Ганболд' }), nameKeysOf(GAN));
  assert.deepEqual(nameKeysOf({ id: 'x', name: 'Бат Ганболд' }), nameKeysOf(GAN));
  assert.deepEqual([nameKeysOf({ id: 'x', firstName: 'Бат' }), nameKeysOf({ id: 'x', lastName: 'Ганболд' }), nameKeysOf({ id: 'x', name: 'Ганболд' })], [[], [], []]);
  assert.deepEqual(nameKeysOf(null), []);
  assert.deepEqual(nameKeysOf(undefined), []);
  assert.deepEqual(nameKeysOf({ id: 'u_none' }), []);
  // What is no word where a name should stand names nobody, and stops nothing: the names that are words still count.
  const noWord = Object.create(null) as unknown;
  for (const odd of [7, true, [], {}, noWord, null]) {
    assert.deepEqual(nameKeysOf({ id: 'u_gan', firstName: odd, lastName: odd, fullName: odd, name: odd }), []);
    assert.deepEqual(nameKeysOf({ id: 'u_gan', firstName: odd, lastName: odd, fullName: odd, name: 'Ганболд Бат' }), nameKeysOf(GAN));
  }
});

// ---- «Статистик» ----

test('a season in numbers, worked by hand: the summer of 2026', () => {
  const p = stats(SUMMER());
  assert.equal(p.state, 'ok');
  assert.equal(p.year, 2026);
  // Five tournaments, all over. Seven people: three members in everything, Smith the member, Smith the guest of the
  // Open and the draw, and the cup's two guests. Nine rounds: eight in the Open, one team's in the Scramble — a
  // Four-Ball's pairs have no card of their own. Five matches: four in the cup, one in the draw.
  assert.deepEqual(p.tiles, [
    { key: 'tournaments', label: 'Тэмцээн', value: '5', sub: '5 дууссан' },
    { key: 'players', label: 'Оролцогч', value: '7', sub: null },
    { key: 'rounds', label: 'Тойрог', value: '9', sub: '5 матч' },
  ]);
  assert.deepEqual(p.low, {
    caption: 'Шилдэг тойрог',
    figure: '66',
    line: '(−6) · Ганболд / Тэмүүлэн · R1 · Scramble Day',
    route: { pathname: '/play/results/[id]', params: { id: 't_scr' } },
    label: 'Шилдэг тойрог 66 (−6), Ганболд / Тэмүүлэн, R1, Scramble Day',
  });
  assert.deepEqual(p.formats, [
    { key: 'stroke', label: 'Stroke play · 1' }, { key: 'team', label: 'Багийн тэмцээн · 2' },
    { key: 'ryder', label: 'Ryder Cup · 1' }, { key: 'match', label: 'Match play · 1' },
  ]);
  // The champions, the latest first.
  assert.deepEqual(p.champions.map(c => [c.key, c.id, c.opens, c.name, c.line, c.logo, c.results.map(brief)]), [
    ['0:t_cup', 't_cup', true, 'M Cup', '9-р сарын 5–6 · Chinggis Khaan Golf Course', null, ['Ялагч | ALTAI 1.5 (behind) | Wellcom 2.5']],
    ['1:t_open', 't_open', true, 'UB Open', '8-р сарын 21–22 · Sky Resort Golf Club', null, ['Ялагч | Ганболд Бат* | −5']],
    ['2:t_fb', 't_fb', true, 'Fourball Open', '7-р сарын 18', null, ['Ялагч | Ганболд / Тэмүүлэн* | −1']],
    ['3:t_scr', 't_scr', true, 'Scramble Day', '7-р сарын 11', null, ['Ялагч | Ганболд / Тэмүүлэн* | −6']],
    ['4:t_draw', 't_draw', true, 'Match Play Championship', '6-р сарын 6–7 · Sky Resort Golf Club', null, ['Байрлал | John Smith | 1 оноо']],
  ]);
  assert.deepEqual([p.championCount, p.rest], [5, 0]);
  assert.deepEqual(p.champions.map(c => c.label), [
    'M Cup, 9-р сарын 5–6 · Chinggis Khaan Golf Course, Ялагч, ALTAI 1.5, Wellcom 2.5',
    'UB Open, 8-р сарын 21–22 · Sky Resort Golf Club, Ялагч, Та Ганболд Бат, −5',
    'Fourball Open, 7-р сарын 18, Ялагч, Та Ганболд / Тэмүүлэн, −1',
    'Scramble Day, 7-р сарын 11, Ялагч, Та Ганболд / Тэмүүлэн, −6',
    'Match Play Championship, 6-р сарын 6–7 · Sky Resort Golf Club, Байрлал, John Smith, 1 оноо',
  ]);
  // Somebody else looking is told nobody's name as theirs.
  assert.equal(stats(SUMMER(), { viewer: NOBODY }).champions[1].label, 'UB Open, 8-р сарын 21–22 · Sky Resort Golf Club, Ялагч, Ганболд Бат, −5');
  // Under par is the red one, as on the tournament's own row; a draw's points are plain ink.
  assert.deepEqual(p.champions.map(c => (c.results[0].kind === 'board' ? c.results[0].tone : null)), [null, 'under', 'under', 'under', 'over']);
});

test('the season before: a record from before scores were kept in the app has people and a champion, and no round', () => {
  const p = stats(SUMMER(), { year: 2025 });
  assert.deepEqual(p.tiles.map(x => [x.value, x.sub]), [['1', '1 дууссан'], ['2', null], ['0', null]]);
  assert.equal(p.low, null);
  assert.deepEqual(p.formats, [{ key: 'stroke', label: 'Stroke play · 1' }]);
  assert.deepEqual(p.champions.map(c => [c.name, c.line, c.results.map(brief)]), [
    ['Autumn Cup 2025', '9-р сарын 13–14 · Mt. Bogd Golf Club', ['Ялагч | Бат Ганболд* | −4']],
  ]);
});

test('the same season in English', () => {
  inEnglish(() => {
    const p = stats(SUMMER(), { lang: 'en' });
    assert.deepEqual(p.tiles, [
      { key: 'tournaments', label: 'Tournaments', value: '5', sub: '5 finished' },
      { key: 'players', label: 'Players', value: '7', sub: null },
      { key: 'rounds', label: 'Rounds', value: '9', sub: '5 matches' },
    ]);
    assert.deepEqual([p.low?.caption, p.low?.line, p.low?.label], ['Low round', '(−6) · Ганболд / Тэмүүлэн · R1 · Scramble Day', 'Low round 66 (−6), Ганболд / Тэмүүлэн, R1, Scramble Day']);
    assert.deepEqual(p.formats.map(f => f.label), ['Stroke play · 1', 'Team events · 2', 'Ryder Cup · 1', 'Match play · 1']);
    assert.deepEqual(p.champions.map(c => [c.line, c.results.map(brief)]), [
      ['Sep 5–6 · Chinggis Khaan Golf Course', ['Winner | ALTAI 1.5 (behind) | Wellcom 2.5']],
      ['Aug 21–22 · Sky Resort Golf Club', ['Winner | Ганболд Бат* | −5']],
      ['Jul 18', ['Winner | Ганболд / Тэмүүлэн* | −1']],
      ['Jul 11', ['Winner | Ганболд / Тэмүүлэн* | −6']],
      ['Jun 6–7 · Sky Resort Golf Club', ['Standings | John Smith | 1 pts']],
    ]);
  });
});

test('what stands under a tile: what is being played before what is over, and the matches beside the rounds', () => {
  // The second morning of the Open: it is being played, the cup and the autumn's are still to come.
  const morning = day('2026-08-22') + 10 * HOUR;
  const during = stats(handed(OPEN({ scores: ON_COURSE() }), SCRAMBLE(), CUP_OVER()), { now: morning });
  // Seven people: the three members, Smith the guest of the Open, Smith the member of the Scramble, the cup's two guests.
  // Five rounds: the Open's first by four, the Scramble's one team.
  assert.deepEqual(during.tiles.map(x => [x.value, x.sub]), [['3', '1 явагдаж байна'], ['7', null], ['5', null]]);
  // Nothing of a tournament still to come is counted but itself and its people: the cup's four matches wait.
  assert.equal(during.championCount, 1);
  assert.deepEqual(during.champions.map(c => c.id), ['t_scr']);

  // All of it still to come: a tournament, its people, and nothing under either.
  const before = stats(handed(OPEN()), { now: day('2026-08-01') });
  assert.deepEqual(before.tiles.map(x => [x.value, x.sub]), [['1', null], ['4', null], ['0', null]]);
  assert.equal(before.low, null);
  assert.deepEqual([before.champions, before.championCount, before.rest], [[], 0, 0]);
  assert.deepEqual(before.formats, [{ key: 'stroke', label: 'Stroke play · 1' }]);

  // One over and one still to come, none being played: what is over is said, and it alone is counted there.
  const between = stats(handed(SCRAMBLE(), OPEN()), { now: day('2026-08-01') });
  assert.deepEqual(between.tiles.map(x => [x.value, x.sub]), [['2', '1 дууссан'], ['5', null], ['1', null]]);

  // One match is «1 матч».
  assert.deepEqual(stats(handed(DRAW())).tiles.map(x => [x.value, x.sub]), [['1', '1 дууссан'], ['4', null], ['0', '1 матч']]);
  inEnglish(() => {
    assert.deepEqual(stats(handed(DRAW())).tiles.map(x => x.sub), ['1 finished', null, '1 match']);
    assert.deepEqual(stats(handed(OPEN({ scores: ON_COURSE() })), { now: morning }).tiles.map(x => x.sub), ['1 live', null, null]);
  });
});

test('the lowest round: who shot it, where, and how many other rounds are level on it', () => {
  // The Open alone. Three rounds of 69: Тэмүүлэн's and the guest's first, Ганболд's second. The first round's are the
  // earliest, and of them Тэмүүлэн stands higher on the board.
  const three = stats(handed(OPEN()));
  assert.equal(three.low?.figure, '69');
  assert.equal(three.low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open · өөр 2 тойрог тэнцсэн');
  assert.equal(three.low?.label, 'Шилдэг тойрог 69 (−3), Тэмүүлэн Дорж, R1, UB Open, өөр 2 тойрог тэнцсэн');
  // Two level.
  const two = stats(handed(OPEN({ scores: { ...ALL_IN(), p_guest: { 1: card(-2), 2: card(1) } } })));
  assert.equal(two.low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open · өөр 1 тойрог тэнцсэн');
  // One alone: nothing is added.
  const one = stats(handed(OPEN({ scores: { ...ALL_IN(), u_gan: { 1: card(-2), 2: card(-2) }, p_guest: { 1: card(-2), 2: card(1) } } })));
  assert.equal(one.low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open');
  inEnglish(() => {
    assert.equal(stats(handed(OPEN())).low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open · 2 more rounds tied');
    assert.equal(stats(handed(OPEN({ scores: { ...ALL_IN(), p_guest: { 1: card(-2), 2: card(1) } } }))).low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open · 1 more round tied');
  });
  // Over par, and level with it.
  assert.equal(stats(handed(OPEN({ scores: { u_enkh: { 1: card(4) } } }))).low?.line, '(+4) · Энхжин Сараа · R1 · UB Open');
  assert.equal(stats(handed(OPEN({ scores: { u_enkh: { 1: card(0) } } }))).low?.line, '(E) · Энхжин Сараа · R1 · UB Open');
  // A tournament with no name: the line has one part fewer.
  assert.equal(stats(handed(OPEN({ name: '  ', scores: { u_enkh: { 1: card(0) } } }))).low?.line, '(E) · Энхжин Сараа · R1');
  // While nobody has finished a round there is none.
  assert.equal(stats(handed(OPEN({ scores: { u_enkh: { 1: card(0, 17) } } }))).low, null);
});

test('a row leads to the tournament only by an id that can stand in an address', () => {
  const odd = stats(handed(OPEN({ id: 'нээлттэй тэмцээн' })));
  assert.deepEqual(odd.champions.map(c => [c.id, c.opens]), [['нээлттэй тэмцээн', false]]);
  assert.equal(odd.low?.route, null);
  assert.equal(odd.low?.line, '(−3) · Тэмүүлэн Дорж · R1 · UB Open · өөр 2 тойрог тэнцсэн');
  const plain = stats(handed(OPEN()));
  assert.deepEqual(plain.champions.map(c => [c.id, c.opens]), [['t_open', true]]);
  assert.deepEqual(plain.low?.route, { pathname: '/play/results/[id]', params: { id: 't_open' } });
});

test('the member\'s own name among the champions: by their id where a line carries one, by their name where it does not', () => {
  const mine = (viewer: SeasonViewer, year = 2026) => stats(SUMMER(), { viewer, year }).champions.map(c => c.results.map(brief).join(' / '));
  // Тэмүүлэн is in the two winning teams, and not the Open's winner.
  assert.deepEqual(mine(TEM), [
    'Ялагч | ALTAI 1.5 (behind) | Wellcom 2.5', 'Ялагч | Ганболд Бат | −5', 'Ялагч | Ганболд / Тэмүүлэн* | −1',
    'Ялагч | Ганболд / Тэмүүлэн* | −6', 'Байрлал | John Smith | 1 оноо',
  ]);
  // Nobody's, for a member who played in none, and for nobody signed in.
  for (const viewer of [NOBODY, null, undefined, { id: '' }, { id: 7 }, { ...GAN, id: 7 }, { ...GAN, id: true }, { ...GAN, id: '' }, { ...GAN, id: undefined }]) {
    assert.ok(mine(viewer).every(line => !line.includes('*')), JSON.stringify(viewer));
    assert.ok(mine(viewer, 2025).every(line => !line.includes('*')), JSON.stringify(viewer));
  }
  // A member whose name is made of the same words as the winner's: a line that carries an id is not theirs…
  assert.equal(mine(NAMESAKE)[1], 'Ялагч | Ганболд Бат | −5');
  // …and a line of the sheet days, which has a name alone, is.
  assert.deepEqual(mine(NAMESAKE, 2025), ['Ялагч | Бат Ганболд* | −4']);
  assert.deepEqual(mine(GAN, 2025), ['Ялагч | Бат Ганболд* | −4']);
  assert.deepEqual(mine(TEM, 2025), ['Ялагч | Бат Ганболд | −4']);
  // A record that holds something that is no word where a name should stand: the member is still told by their id.
  const noWord = Object.create(null) as unknown;
  const broken = { id: 'u_gan', firstName: noWord, lastName: noWord, fullName: noWord, name: noWord };
  assert.equal(mine(broken)[1], 'Ялагч | Ганболд Бат* | −5');
  assert.deepEqual(mine(broken, 2025), ['Ялагч | Бат Ганболд | −4']);
});

test('a champion\'s line, shape by shape: divisions, Stableford, level in front, a cup level and one played off, a draw', () => {
  const lines = (tn: Record_, viewer: SeasonViewer = GAN) => stats(handed(tn), { viewer }).champions.flatMap(c => c.results);

  // In divisions: a line for each. (The guest has no division, and stands with the men.)
  assert.deepEqual(lines(OPEN({ spDivisions: 'gender' })).map(brief), ['Ялагч | Эр | Ганболд Бат* | −5', 'Ялагч | Эм | Энхжин Сараа | +6']);
  inEnglish(() => assert.deepEqual(lines(OPEN({ spDivisions: 'gender' })).map(brief), ['Winner | M | Ганболд Бат* | −5', 'Winner | W | Энхжин Сараа | +6']));

  // Stableford: the points carry their word, and are plain ink. A hole is worth two points and what the net score is
  // under its par: Энхжин, with her twenty strokes, makes 52 and 54 of her rounds of 76 and 74.
  const points = board(lines(OPEN({ spScoring: 'stableford' }))[0]);
  assert.equal(brief(points), 'Ялагч | Энхжин Сараа | 106 оноо');
  assert.equal(points.tone, 'over');
  inEnglish(() => assert.equal(brief(lines(OPEN({ spScoring: 'stableford' }))[0]), 'Winner | Энхжин Сараа | 106 pts'));

  // Two level in front are both named; three are counted.
  const level = (...ids: string[]) => OPEN({ rounds: 1, endDate: '2026-08-21', scores: Object.fromEntries(['u_gan', 'u_tem', 'u_enkh', 'p_guest'].map(id => [id, { 1: card(ids.includes(id) ? -1 : 2) }])) });
  assert.deepEqual(lines(level('u_gan', 'u_tem')).map(brief), ['Ялагч | Ганболд Бат* + Тэмүүлэн Дорж | −1']);
  assert.deepEqual(lines(level('u_gan', 'u_tem', 'u_enkh')).map(brief), ['Ялагч | 3 тоглогч тэнцсэн | −1']);

  // A cup that ended level names nobody; one a playoff settled says who took it, for its points stay level.
  assert.deepEqual(lines(CUP(LEVEL_ROWS())).map(brief), ['Тэнцүү | ALTAI 1.5 | Wellcom 1.5']);
  assert.deepEqual(lines(CUP_PLAYED_OFF()).map(brief), ['Ялагч | ALTAI 1.5 (behind) | Wellcom 1.5 | Wellcom playoff-оор ялав']);
  assert.equal(cup(lines(CUP_OVER())[0]).note, null);
  // A cup with no match decided has nobody to name, and is no champion's row.
  assert.equal(stats(handed(CUP([['s1', {}]]))).championCount, 0);

  // A draw of singles: its standings' first place. One, two level, three level.
  const m1 = (k: string) => ({ m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: wonBy(k) } });
  assert.deepEqual(lines(DRAW()).map(brief), ['Байрлал | John Smith | 1 оноо']);
  const twoUp = lines(DRAW(m1('a'))).map(brief);
  assert.equal(twoUp.length, 1);
  assert.match(twoUp[0], /^Байрлал \| (Ганболд Бат\* \+ John Smith|John Smith \+ Ганболд Бат\*) \| 1 оноо$/);
  assert.match(lines(DRAW(m1('a')), TEM).map(brief)[0], /^Байрлал \| [^*]+ \| 1 оноо$/);
  const m3 = { m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['p_x'], b: ['u_tem'] }, holes: wonBy('a') } };
  assert.deepEqual(lines(DRAW({ ...m1('a'), ...m3 }, { p_x: { name: 'Очир Доржийн' } })).map(brief), ['Байрлал | 3 тоглогч тэнцсэн | 1 оноо']);
  // A halved match is half a point each.
  const halved = { m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: allHalved() }, m2: null };
  assert.deepEqual(lines(DRAW(halved)).map(brief), ['Байрлал | Ганболд Бат* + Тэмүүлэн Дорж | 0.5 оноо']);
  // A line kept under another key that carries the member's id is the member's.
  const kept = { m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['p_me'], b: ['u_tem'] }, holes: wonBy('a') }, m2: null };
  assert.deepEqual(lines(DRAW(kept, { p_me: { name: 'Ганболд Б.', userId: 'u_gan' } })).map(brief), ['Байрлал | Ганболд Б.* | 1 оноо']);
  assert.deepEqual(lines(DRAW(kept, { p_me: { name: 'Ганболд Б.', userId: 'u_gan' } }), TEM).map(brief), ['Байрлал | Ганболд Б. | 1 оноо']);
  // A line under the member's own key is theirs with no id on it, and a name is drawn without the spaces round it.
  const alone = { ...m1('a'), m2: null };
  assert.deepEqual(lines(DRAW(alone, { u_gan: { name: '  Ганболд Бат ' } })).map(brief), ['Байрлал | Ганболд Бат* | 1 оноо']);
  assert.deepEqual(lines(DRAW(alone, { u_gan: { name: '  Ганболд Бат ' } }), TEM).map(brief), ['Байрлал | Ганболд Бат | 1 оноо']);
});

test('a champion\'s row as a screen reader says it, shape by shape: every line of it, in the order it is drawn', () => {
  const label = (tn: Record_, viewer: SeasonViewer = GAN) => stats(handed(tn), { viewer }).champions[0].label;
  const level = (...ids: string[]) => OPEN({ rounds: 1, endDate: '2026-08-21', scores: Object.fromEntries(['u_gan', 'u_tem', 'u_enkh', 'p_guest'].map(id => [id, { 1: card(ids.includes(id) ? -1 : 2) }])) });
  // In divisions: both lines, each with its division.
  assert.equal(label(OPEN({ spDivisions: 'gender' })), 'UB Open, 8-р сарын 21–22 · Sky Resort Golf Club, Ялагч, Эр, Та Ганболд Бат, −5, Ялагч, Эм, Энхжин Сараа, +6');
  // Two level in front, a comma between them; three are counted, and no name is said.
  assert.equal(label(level('u_gan', 'u_tem')), 'UB Open, 8-р сарын 21 · Sky Resort Golf Club, Ялагч, Та Ганболд Бат, Тэмүүлэн Дорж, −1');
  assert.equal(label(level('u_gan', 'u_tem'), TEM), 'UB Open, 8-р сарын 21 · Sky Resort Golf Club, Ялагч, Ганболд Бат, Та Тэмүүлэн Дорж, −1');
  assert.equal(label(level('u_gan', 'u_tem', 'u_enkh')), 'UB Open, 8-р сарын 21 · Sky Resort Golf Club, Ялагч, 3 тоглогч тэнцсэн, −1');
  // A cup a playoff settled: who took it is said after the points.
  assert.equal(label(CUP_PLAYED_OFF()), 'M Cup, 9-р сарын 5–6 · Chinggis Khaan Golf Course, Ялагч, ALTAI 1.5, Wellcom 1.5, Wellcom playoff-оор ялав');
  assert.equal(label(CUP(LEVEL_ROWS())), 'M Cup, 9-р сарын 5–6 · Chinggis Khaan Golf Course, Тэнцүү, ALTAI 1.5, Wellcom 1.5');
  inEnglish(() => {
    assert.equal(stats(handed(OPEN({ spDivisions: 'gender' })), { lang: 'en' }).champions[0].label,
      'UB Open, Aug 21–22 · Sky Resort Golf Club, Winner, M, You Ганболд Бат, −5, Winner, W, Энхжин Сараа, +6');
  });
});

test('the formats a season has, each under its own word, in the order the shared rule lists them', () => {
  const all = handed(OPEN({ id: 't_a' }), OPEN({ id: 't_b', spScoring: 'stableford' }), OPEN({ id: 't_c', spScoring: 'stableford' }), SCRAMBLE(), CUP_OVER(), DRAW());
  assert.deepEqual(stats(all).formats, [
    { key: 'stroke', label: 'Stroke play · 1' }, { key: 'stableford', label: 'Stableford · 2' }, { key: 'team', label: 'Багийн тэмцээн · 1' },
    { key: 'ryder', label: 'Ryder Cup · 1' }, { key: 'match', label: 'Match play · 1' },
  ]);
});

test('a champion\'s name, days, venue and mark: what the record does not say is left out', () => {
  const row = (extra: Record_) => stats(handed(OPEN(extra))).champions[0];
  assert.deepEqual([row({ name: '   ' }).name, row({ name: undefined }).name, row({ name: '  UB Open  ' }).name], ['—', '—', 'UB Open']);
  assert.equal(row({ venue: '  ' }).line, '8-р сарын 21–22');
  assert.equal(row({ endDate: undefined }).line, '8-р сарын 21 · Sky Resort Golf Club');
  assert.equal(row({ endDate: '2026-09-02' }).line, '8-р сарын 21 – 9-р сарын 2 · Sky Resort Golf Club');
  assert.equal(row({ name: '  ' }).label, '—, 8-р сарын 21–22 · Sky Resort Golf Club, Ялагч, Та Ганболд Бат, −5');
  // The tournament's own mark where a phone can draw it.
  assert.equal(row({ logo: PNG }).logo, PNG);
  for (const logo of [SVG, 'https://ubgolf.club/logo.png', '', 7, null]) assert.equal(row({ logo }).logo, null, String(logo));
});

test('the champions come a page at a time, the latest first', () => {
  // Twenty-three one-day tournaments in March, each won by its one player.
  const many = handed(...Array.from({ length: 23 }, (_, i): Record_ => ({
    id: `t_${String(i + 1).padStart(2, '0')}`, name: `Сарын цом ${i + 1}`, format: 'stroke', course: 'sky', par: 72, rounds: 1,
    startDate: `2026-03-${String(i + 1).padStart(2, '0')}`,
    sp: { players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' } }, scores: { u_gan: { 1: card(0) } } },
  })));
  assert.equal(CHAMPIONS_PAGE, 20);
  const first = stats(many);
  assert.deepEqual([first.champions.length, first.championCount, first.rest], [20, 23, 3]);
  assert.deepEqual(first.champions.slice(0, 2).map(c => [c.key, c.name, c.line]), [['0:t_23', 'Сарын цом 23', '3-р сарын 23'], ['1:t_22', 'Сарын цом 22', '3-р сарын 22']]);
  assert.equal(first.champions[19].id, 't_04');
  assert.deepEqual(first.tiles.map(x => x.value), ['23', '1', '23']);
  const second = stats(many, { limit: 40 });
  assert.deepEqual([second.champions.length, second.championCount, second.rest], [23, 23, 0]);
  assert.equal(second.champions[22].id, 't_01');
  assert.equal(new Set(second.champions.map(c => c.key)).size, 23);
  // What is no count of rows shows none, and takes none away.
  for (const limit of [0, -5, NaN]) {
    const none = stats(many, { limit });
    assert.deepEqual([none.champions.length, none.championCount, none.rest], [0, 23, 23], String(limit));
  }
  assert.deepEqual([stats(many, { limit: 20.9 }).champions.length, stats(many, { limit: 1e9 }).champions.length], [20, 23]);
  // A part of a row is no row: what is left is counted in whole rows.
  assert.deepEqual([stats(many, { limit: 20.9 }).rest, stats(many, { limit: 0.5 }).rest, stats(many, { limit: 1e9 }).rest], [3, 23, 0]);
});

test('a season with no tournament in it has nothing to show', () => {
  const none: StatsPage = { state: 'empty', year: 2024, tiles: [], low: null, formats: [], champions: [], championCount: 0, rest: 0 };
  assert.deepEqual(stats(SUMMER(), { year: 2024 }), none);
  assert.deepEqual(stats([], { year: 2024 }), none);
  // A deleted tournament, and one with no day, are in no season.
  assert.deepEqual(stats(handed(OPEN({ status: 'deleted' }), { id: 't_tbd', name: 'Winter Indoor' }), { year: 2026 }), { ...none, year: 2026 });
  // A tournament nobody has entered yet is a tournament all the same: its season has something to show.
  const bare = stats(handed({ id: 't_new', name: 'Opening Day', startDate: '2026-05-01' }), { now: day('2026-04-01') });
  assert.equal(bare.state, 'ok');
  assert.deepEqual(bare.tiles.map(x => [x.value, x.sub]), [['1', null], ['0', null], ['0', null]]);
  assert.deepEqual([bare.low, bare.formats, bare.champions], [null, [{ key: 'stroke', label: 'Stroke play · 1' }], []]);
});

// ---- «Eagle · Birdie» ----

test('where a season\'s birdies fell, worked by hand: the summer of 2026', () => {
  const p = holesOf(SUMMER());
  assert.equal(p.state, 'ok');
  assert.equal(p.year, 2026);
  assert.deepEqual(p.tiles, [{ key: 'eagles', label: 'Eagle', value: '0', sub: null }, { key: 'birdies', label: 'Birdie', value: '22', sub: null }]);
  // Fourteen cards: eight in the Open, the Scramble's two teams', the Four-Ball's four members'. On the first hole:
  // four in the Open, both teams in the Scramble, Ганболд in the Four-Ball.
  assert.deepEqual(p.best, {
    caption: 'Шилдэг нүх', figure: '1-р нүх', line: 'PAR 5 · Sky Resort Golf Club · Birdie 7', route: null,
    label: 'Шилдэг нүх: 1-р нүх, PAR 5, Sky Resort Golf Club, Birdie 7',
  });
  assert.equal(p.courses.length, 1);
  const sky = p.courses[0];
  assert.deepEqual([sky.key, sky.name, sky.line], ['sky', 'Sky Resort Golf Club', '14 карт · Eagle 0 · Birdie 22']);
  assert.deepEqual(sky.nines.map(n => [n.key, n.sum]), [['front', 'OUT'], ['back', 'IN']]);
  assert.deepEqual(rows(sky.nines[0]), {
    holes: '1 2 3 4 5 6 7 8 9 OUT',
    par: '5 4 4 3 5 4 4 3 4 = 36',
    birdies: '7 6 5 2 1 1 – – – = 22',
    eagles: '– – – – – – – – – = –',
  });
  assert.deepEqual(rows(sky.nines[1]), {
    holes: '10 11 12 13 14 15 16 17 18 IN',
    par: '4 4 5 3 4 4 4 3 5 = 36',
    birdies: '– – – – – – – – – = –',
    eagles: '– – – – – – – – – = –',
  });
  // The tint: the largest figure of the course's table the strongest, none not at all (V1's steps: 0.12 + 0.55 of the share).
  assert.deepEqual(sky.nines[0].cells.map(c => c.heat.birdies), [0.67, 0.59, 0.51, 0.28, 0.2, 0.2, 0, 0, 0]);
  assert.ok(sky.nines[0].cells.every(c => c.heat.eagles === 0));
  assert.ok(sky.nines[1].cells.every(c => c.heat.birdies === 0 && c.heat.eagles === 0));
  assert.deepEqual([sky.cellLetters, sky.sumLetters], [2, 3]);
});

test('an eagle, two courses, and the best hole of them all', () => {
  // The Open, with Ганболд's second round opening on a three at the par five; and a day at Chinggis Khaan, where two
  // players birdied the first five holes.
  const eagle = { ...card(-3), 1: 3 };
  const river: Record_ = {
    id: 't_river', name: 'River Day', format: 'stroke', course: 'chinggis', venue: 'Chinggis Khaan Golf Course', par: 72, rounds: 1, startDate: '2026-09-19',
    sp: {
      players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' } },
      scores: { u_gan: { 1: card(-5, 18, RIVER) }, u_tem: { 1: card(-5, 18, RIVER) } },
    },
  };
  const p = holesOf(handed(river, OPEN({ scores: { ...ALL_IN(), u_gan: { 1: card(-2), 2: eagle } } })));
  assert.deepEqual(p.tiles.map(x => [x.label, x.value]), [['Eagle', '1'], ['Birdie', '20']]);
  // Sky's first hole: three birdies and the eagle. The birdies are said before the eagles, as they are counted.
  assert.deepEqual([p.best?.figure, p.best?.line], ['1-р нүх', 'PAR 5 · Sky Resort Golf Club · Birdie 3 · Eagle 1']);
  assert.equal(p.best?.label, 'Шилдэг нүх: 1-р нүх, PAR 5, Sky Resort Golf Club, Birdie 3, Eagle 1');
  // The course with the most cards first.
  assert.deepEqual(p.courses.map(c => [c.key, c.name, c.line]), [
    ['sky', 'Sky Resort Golf Club', '8 карт · Eagle 1 · Birdie 10'],
    ['chinggis', 'Chinggis Khaan Golf Course', '2 карт · Eagle 0 · Birdie 10'],
  ]);
  assert.deepEqual(rows(p.courses[0].nines[0]), {
    holes: '1 2 3 4 5 6 7 8 9 OUT',
    par: '5 4 4 3 5 4 4 3 4 = 36',
    birdies: '3 4 3 – – – – – – = 10',
    eagles: '1 – – – – – – – – = 1',
  });
  assert.deepEqual(rows(p.courses[1].nines[0]), {
    holes: '1 2 3 4 5 6 7 8 9 OUT',
    par: '4 4 4 4 5 3 4 4 3 = 35',
    birdies: '2 2 2 2 2 – – – – = 10',
    eagles: '– – – – – – – – – = –',
  });
  assert.equal(rows(p.courses[1].nines[1]).par, '4 5 4 5 3 4 3 5 4 = 37');
  // Each figure is tinted by itself, against the largest of its course's table: Sky's is the four birdies on the
  // second hole, so three are 0.12 + 0.55 × 3/4 and the one eagle 0.12 + 0.55 × 1/4; Chinggis Khaan's is two.
  assert.deepEqual(p.courses[0].nines[0].cells.slice(0, 4).map(c => c.heat.birdies), [0.53, 0.67, 0.53, 0]);
  assert.deepEqual(p.courses[0].nines[0].cells.slice(0, 4).map(c => c.heat.eagles), [0.26, 0, 0, 0]);
  assert.deepEqual(p.courses[1].nines[0].cells.slice(0, 6).map(c => c.heat.birdies), [0.67, 0.67, 0.67, 0.67, 0.67, 0]);
  assert.ok(p.courses[1].nines.every(n => n.cells.every(c => c.heat.eagles === 0)));

  // The largest figure of a table may be its eagles: two on Sky's first, where one birdie fell too, and one on the second.
  const two = holesOf(handed(OPEN({ rounds: 1, endDate: '2026-08-21', scores: {
    u_gan: { 1: { ...card(0), 1: 3 } }, u_tem: { 1: { ...card(0), 1: 3 } }, u_enkh: { 1: { ...card(0), 1: 4, 2: 3 } },
  } })));
  assert.deepEqual(two.courses[0].nines[0].cells.slice(0, 3).map(c => [c.birdies, c.eagles, c.heat.birdies, c.heat.eagles]),
    [['1', '2', 0.4, 0.67], ['1', '–', 0.4, 0], ['–', '–', 0, 0]]);
  assert.equal(two.best?.line, 'PAR 5 · Sky Resort Golf Club · Birdie 1 · Eagle 2');

  // An eagle and nothing else.
  const alone = holesOf(handed(OPEN({ scores: { u_gan: { 1: { ...card(0), 1: 3 } } } })));
  assert.deepEqual(alone.tiles.map(x => x.value), ['1', '0']);
  assert.deepEqual([alone.best?.figure, alone.best?.line], ['1-р нүх', 'PAR 5 · Sky Resort Golf Club · Eagle 1']);
  assert.equal(alone.courses[0].line, '1 карт · Eagle 1 · Birdie 0');
  assert.deepEqual(rows(alone.courses[0].nines[0]).eagles, '1 – – – – – – – – = 1');
  assert.deepEqual(alone.courses[0].nines[0].cells[0], { hole: 1, par: '5', birdies: '–', eagles: '1', heat: { birdies: 0, eagles: 0.67 } });
});

test('the same page in English: golf\'s own words stay as they are', () => {
  inEnglish(() => {
    const p = holesOf(SUMMER());
    assert.deepEqual(p.tiles.map(x => x.label), ['Eagle', 'Birdie']);
    assert.deepEqual([p.best?.caption, p.best?.figure, p.best?.line, p.best?.label], ['Best hole', 'Hole 1', 'PAR 5 · Sky Resort Golf Club · Birdie 7', 'Best hole: Hole 1, PAR 5, Sky Resort Golf Club, Birdie 7']);
    assert.equal(p.courses[0].line, '14 cards · Eagle 0 · Birdie 22');
    assert.equal(holesOf(handed(OPEN({ scores: { u_gan: { 1: card(-1) } } }))).courses[0].line, '1 card · Eagle 0 · Birdie 1');
  });
});

test('a season in which nobody made an eagle or a birdie has nothing to show, cards or none', () => {
  const none = (year: number): HolesPage => ({ state: 'empty', year, tiles: [], best: null, courses: [] });
  assert.deepEqual(holesOf([]), none(2026));
  assert.deepEqual(holesOf(SUMMER(), { year: 2024 }), none(2024));
  // The sheet days hold totals alone, and match play keeps no strokes.
  assert.deepEqual(holesOf(SUMMER(), { year: 2025 }), none(2025));
  assert.deepEqual(holesOf(handed(DRAW(), CUP_OVER())), none(2026));
  // Cards, and every hole of them a par or worse.
  assert.deepEqual(holesOf(handed(OPEN({ scores: { u_gan: { 1: card(0), 2: card(3) } } }))), none(2026));
  // Still to come: whatever was left on its record is no card yet.
  assert.deepEqual(holesOf(handed(OPEN()), { now: day('2026-08-01') }), none(2026));
});

test('a table\'s longest figures are told, for the type to be sized by', () => {
  // A thousand players, each with a birdie on the first two holes.
  const ids = Array.from({ length: 1000 }, (_, i) => `u_${i}`);
  const crowd = OPEN({
    rounds: 1, endDate: '2026-08-21',
    players: Object.fromEntries(ids.map(id => [id, { name: `Тоглогч ${id}`, userId: id }])),
    scores: Object.fromEntries(ids.map(id => [id, { 1: card(-2) }])),
  });
  const p = holesOf(handed(crowd));
  const sky = p.courses[0];
  // Written out, a count's thousands stand apart, as money's do; in a cell there is no room for that.
  assert.equal(sky.line, '1,000 карт · Eagle 0 · Birdie 2,000');
  assert.equal(p.best?.line, 'PAR 5 · Sky Resort Golf Club · Birdie 1,000');
  assert.equal(rows(sky.nines[0]).birdies, '1000 1000 – – – – – – – = 2000');
  assert.deepEqual([sky.cellLetters, sky.sumLetters], [4, 4]);
  assert.deepEqual(p.tiles.map(x => x.value), ['0', '2,000']);
  // Entered: the thousand and the four of the field, who kept no card here. A thousand rounds.
  assert.deepEqual(stats(handed(crowd)).tiles.map(x => [x.value, x.sub]), [['1', '1 дууссан'], ['1,004', null], ['1,000', null]]);
  // A hundred and twenty: three letters in a hole's column, and «OUT» is as long as the nine's total.
  const some = holesOf(handed(OPEN({
    rounds: 1, endDate: '2026-08-21',
    players: Object.fromEntries(ids.slice(0, 120).map(id => [id, { name: `Тоглогч ${id}`, userId: id }])),
    scores: Object.fromEntries(ids.slice(0, 120).map(id => [id, { 1: card(-1) }])),
  })));
  assert.deepEqual([some.courses[0].cellLetters, some.courses[0].sumLetters], [3, 3]);
});

test('a count written out has its thousands apart wherever it stands: tournaments, matches, eagles, the rounds level', () => {
  // A thousand draws of one match each, on one weekend.
  const draws = handed(...Array.from({ length: 1000 }, (_, i): Record_ => ({
    id: `d_${String(i + 1).padStart(4, '0')}`, name: `Тоглолт ${i + 1}`, format: 'match', startDate: '2026-06-06', endDate: '2026-06-07',
    mp: {
      roster: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' } },
      matches: { m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: wonBy('a') } },
    },
  })));
  const over = stats(draws);
  assert.deepEqual(over.tiles.map(x => [x.value, x.sub]), [['1,000', '1,000 дууссан'], ['2', null], ['0', '1,000 матч']]);
  assert.deepEqual(over.formats, [{ key: 'match', label: 'Match play · 1,000' }]);
  assert.deepEqual([over.champions.length, over.championCount, over.rest], [20, 1000, 980]);
  // The count over the champions and the count on «Цааш үзэх» are written by the same hand (season-views.tsx, season-parts.tsx).
  assert.deepEqual([0, 20, 980, 1000, 1234567].map(many), ['0', '20', '980', '1,000', '1,234,567']);
  // On the Saturday morning all of them are being played; a match that is decided counts from then on.
  const during = stats(draws, { now: day('2026-06-06') + 10 * HOUR });
  assert.deepEqual(during.tiles.map(x => [x.value, x.sub]), [['1,000', '1,000 явагдаж байна'], ['2', null], ['0', '1,000 матч']]);
  assert.equal(during.championCount, 0);

  // A thousand players over two rounds, each opening both with a three at Sky's first: two thousand eagles, and two
  // thousand rounds of 70 level.
  const ids = Array.from({ length: 1000 }, (_, i) => `u_${i}`);
  const eagle = { ...card(0), 1: 3 };
  const crowd = handed(OPEN({
    players: Object.fromEntries(ids.map(id => [id, { name: `Тоглогч ${id}`, userId: id }])),
    scores: Object.fromEntries(ids.map(id => [id, { 1: eagle, 2: eagle }])),
  }));
  const p = holesOf(crowd);
  assert.deepEqual(p.tiles.map(x => x.value), ['2,000', '0']);
  assert.equal(p.best?.line, 'PAR 5 · Sky Resort Golf Club · Eagle 2,000');
  assert.equal(p.best?.label, 'Шилдэг нүх: 1-р нүх, PAR 5, Sky Resort Golf Club, Eagle 2,000');
  assert.equal(p.courses[0].line, '2,000 карт · Eagle 2,000 · Birdie 0');
  assert.equal(rows(p.courses[0].nines[0]).eagles, '2000 – – – – – – – – = 2000');
  assert.deepEqual([p.courses[0].cellLetters, p.courses[0].sumLetters], [4, 4]);
  const low = stats(crowd).low;
  assert.equal(low?.figure, '70');
  assert.match(low?.line ?? '', /^\(−2\) · Тоглогч u_\d+ · R1 · UB Open · өөр 1,999 тойрог тэнцсэн$/);
  inEnglish(() => assert.match(stats(crowd).low?.line ?? '', / · 1,999 more rounds tied$/));
});

test('a course the registry holds some of the pars of: a hole without one is drawn blank, and so is the par of its nine', () => {
  // No course of the registry is like this today; one entered with fewer than eighteen holes would be. A stand-in,
  // for as long as this test runs.
  const registry = COURSE_DATA as Record<string, unknown>;
  registry['Twelve Holes Club'] = { key: 'twelve', par: 48, pars: { 1: 4, 2: 4, 3: 3, 4: 5, 5: 4, 6: 4, 7: 3, 8: 5, 9: 4, 10: 4, 11: 3, 12: 5 } };
  try {
    // A birdie on the first and on the tenth; a two on the thirteenth, which has no par to be under.
    const p = holesOf(handed(OPEN({ course: 'twelve', venue: 'Twelve Holes Club', rounds: 1, endDate: '2026-08-21', scores: { u_gan: { 1: { 1: 3, 2: 4, 10: 3, 11: 3, 13: 2 } } } })));
    assert.deepEqual(p.tiles.map(x => x.value), ['0', '2']);
    assert.equal(p.best?.line, 'PAR 4 · Twelve Holes Club · Birdie 1');
    const [twelve] = p.courses;
    assert.deepEqual([twelve.key, twelve.name, twelve.line], ['twelve', 'Twelve Holes Club', '1 карт · Eagle 0 · Birdie 2']);
    assert.deepEqual(rows(twelve.nines[0]), {
      holes: '1 2 3 4 5 6 7 8 9 OUT',
      par: '4 4 3 5 4 4 3 5 4 = 36',
      birdies: '1 – – – – – – – – = 1',
      eagles: '– – – – – – – – – = –',
    });
    assert.deepEqual(twelve.nines[1].cells.map(c => c.par), ['4', '3', '5', '', '', '', '', '', '']);
    assert.equal(twelve.nines[1].par, '');
    assert.equal(rows(twelve.nines[1]).birdies, '1 – – – – – – – – = 1');
    assert.deepEqual([twelve.cellLetters, twelve.sumLetters], [2, 3]);
  } finally {
    delete registry['Twelve Holes Club'];
  }
  assert.equal(coursePars('twelve'), null);
});

test('a cell\'s count is four letters at most, whatever was made', () => {
  assert.deepEqual([0, -1, 1, 22, 999, 1000, 9999].map(cellCount), ['–', '–', '1', '22', '999', '1000', '9999']);
  // Beyond what any club's season comes to: in thousands, then in millions, each rounded down.
  assert.deepEqual([10000, 10999, 12345, 999999].map(cellCount), ['10k', '10k', '12k', '999k']);
  assert.deepEqual([1e6, 1999999, 12345678, 999999999].map(cellCount), ['1M', '1M', '12M', '999M']);
});

// ---- Both ----

test('nothing is changed in what the pages are given', () => {
  const freeze = (v: unknown): unknown => {
    if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
    return v;
  };
  const all = SUMMER();
  const before = JSON.stringify(all);
  freeze(all);
  const viewer = freeze({ ...GAN }) as SeasonViewer;
  for (const year of [2026, 2025, 2024]) {
    stats(all, { year, viewer });
    holesOf(all, { year });
    seasonChoice(all, year, WINTER);
  }
  nameKeysOf(viewer);
  assert.equal(JSON.stringify(all), before);
});
