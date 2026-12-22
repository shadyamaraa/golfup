import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  PICTURE, STORY, STORY_COVERED, bodyHeight, leaderLineRoom, pictureRoom, pictureUnit, previewFit, resultsPicture, shapeTall,
  type PictureBoard, type PictureBody, type ResultsPicture,
} from '../src/play/results-picture-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const V1 = 'https://ubgolf.club';
// A mark a phone can draw, and one it cannot.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';

// A card on Sky Resort, par 72: so many strokes to par, spread over the eighteen holes from the first.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0) => Object.fromEntries(Array.from({ length: 18 }, (_, i) => (
  [i + 1, PARS[i + 1] + Math.trunc(toPar / 18) + (i < Math.abs(toPar) % 18 ? Math.sign(toPar) : 0)]
)));
const no = (i: number) => String(i + 1).padStart(2, '0');

type Roster = Record<string, Record<string, unknown>>;

// The design's page (08): stroke play over three rounds at Sky Resort, 21 to 23 August 2026, in two divisions, every
// card in and one man withdrawn.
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

// A field of `n` over one round on 21 August 2026. The first `level` are three under and level; those after them
// stand a stroke apart, two under, one under, level par and so on; the last `out` withdrew before a stroke was played.
// `divisions`: the men and the women are ranked apart, the field split between them one by one.
const FIELD = (n: number, { level = 1, out = 0, divisions = false, ...extra }: { level?: number; out?: number; divisions?: boolean; [k: string]: unknown } = {}): Tournament => {
  const players: Roster = {};
  const scores: Record<string, unknown> = {};
  for (let i = 0; i < n; i++) {
    const id = `u_${no(i)}`;
    const gone = i >= n - out;
    players[id] = {
      name: `Тоглогч ${no(i)}`, userId: id, hcp: 10,
      ...(divisions ? { division: i % 2 ? 'female' : 'male' } : {}), ...(gone ? { status: 'WD' } : {}),
    };
    if (!gone) scores[id] = { 1: card(i < level ? -3 : i - level - 2) };
  }
  return {
    id: 'tn_field', name: 'Field Day', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club', par: 72, rounds: 1, startDate: '2026-08-21',
    ...(divisions ? { spDivisions: 'gender' } : {}), ...extra,
    sp: { players, scores },
  };
};
const AFTER_FIELD = day('2026-08-22') + 10 * HOUR;
const ON_FIELD = day('2026-08-21') + 10 * HOUR;

// Teams of two with one ball each, on 11 July 2026: the first three under, and each after it a stroke more.
const TEAMS = (n: number): Tournament => {
  const players: Roster = {};
  const scores: Record<string, unknown> = {};
  for (let i = 0; i < n; i++) {
    const k = no(i);
    players[`u_a${k}+u_b${k}`] = { kind: 'team', name: `Баг ${k}`, members: { [`u_a${k}`]: true, [`u_b${k}`]: true } };
    players[`u_a${k}`] = { name: `А ${k}`, userId: `u_a${k}` };
    players[`u_b${k}`] = { name: `Б ${k}`, userId: `u_b${k}` };
    scores[`u_a${k}+u_b${k}`] = { 1: card(i - 3) };
  }
  return {
    id: 'tn_teams', name: 'Scramble Day', format: 'scramble', course: 'sky', venue: 'Sky Resort Golf Club', par: 72, rounds: 1, spTeamSize: 2,
    startDate: '2026-07-11', sp: { players, scores },
  };
};
const AFTER_TEAMS = day('2026-07-12') + 10 * HOUR;

// Stableford on 4 July 2026, everybody off scratch — two points for a par, three for a birdie, one for a bogey:
// Ганболд two under, 38; Тэмүүлэн one over, 35.
const POINTS = (): Tournament => ({
  id: 'tn_stb', name: 'Stableford Day', format: 'stroke', spScoring: 'stableford', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 1, startDate: '2026-07-04',
  sp: {
    players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 0 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 0 } },
    scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(1) } },
  },
});
const AFTER_POINTS = day('2026-07-05') + 10 * HOUR;

// A record from before scores were kept in the app: only the lines its sheet was saved with.
const SHEET = (): Tournament => ({
  id: 'tn_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', par: 72, rounds: 2, startDate: '2025-09-13', endDate: '2025-09-14',
  entries: [
    { name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'Дорж Тэмүүлэн', total: 1, gross: 145, thru: 'F', status: '', rounds: [0, 1] },
    { name: 'Сараа Энхжин', total: 5, gross: '77', thru: 'F', status: 'CUT', rounds: [5] },
    { name: 'Smith John', total: null, gross: 75, thru: 'WD', status: 'WD', rounds: [null, null] },
  ],
});

// Match play. A match as its holes decide it: one side takes the first ten of eighteen; or every hole is shared, and
// so is the point.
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
// Every match in: WELLCOM 2.5, ALTAI 1.5.
const CUP_OVER = () => CUP([['s1', TAKEN('a')], ['s2', TAKEN('b')], ['s3', TAKEN('b')], ['s3', SHARED()]]);
// Every match in and the two level; then WELLCOM takes the playoff on the first extra hole.
const LEVEL: Row[] = [['s1', TAKEN('a')], ['s2', TAKEN('b')], ['s3', SHARED()]];
const CUP_PLAYED_OFF = () => CUP([...LEVEL, ['sPo', holes('h', 'h', 'h', 'b'), PLAYOFF]], { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } });
// A cup of `n` sessions, a day each, one match in each: ALTAI takes every one.
const LONG_CUP = (n: number, extra: Record<string, unknown> = {}) => CUP(
  Array.from({ length: n }, (_, i): Row => [`s${i + 1}`, TAKEN('a')]),
  { sessions: Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i + 1}`, { id: `s${i + 1}`, day: i + 1, number: 1, format: 'SINGLES' }])) },
  extra,
);

// The same with the sessions taken in turn, ALTAI's first: of an even number, the two end level.
const LEVEL_CUP = (n: number) => CUP(
  Array.from({ length: n }, (_, i): Row => [`s${i + 1}`, TAKEN(i % 2 ? 'b' : 'a')]),
  { sessions: Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i + 1}`, { id: `s${i + 1}`, day: i + 1, number: 1, format: 'SINGLES' }])) },
);

// A plain draw of singles on 6 and 7 June 2026, three matches in: Ганболд beat Тэмүүлэн, the guest beat Энхжин, and
// Ганболд and the guest halved.
const DRAW = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', venue: 'Sky Resort Golf Club', startDate: '2026-06-06', endDate: '2026-06-07',
  ...extra,
  mp: {
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh' }, p_guest: { name: 'John Smith' },
    },
    matches: {
      m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: TAKEN('a') },
      m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: TAKEN('b') },
      m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['u_gan'], b: ['p_guest'] }, holes: SHARED() },
    },
  },
});
const DRAW_DAY = day('2026-06-06') + 14 * HOUR;
// A draw of `n` in which everybody has played everybody, and the one drawn earlier won: no two stand level.
const BIG_DRAW = (n: number): Tournament => {
  const pairs = Array.from({ length: n }, (_, i) => Array.from({ length: n - 1 - i }, (_, k) => [i, i + 1 + k])).flat();
  return {
    id: 'tn_big', name: 'Big Draw', format: 'match', venue: 'Sky Resort Golf Club', startDate: '2026-06-06', endDate: '2026-06-07',
    mp: {
      roster: Object.fromEntries(Array.from({ length: n }, (_, i) => [`u_${no(i)}`, { name: `Тоглогч ${no(i)}`, userId: `u_${no(i)}` }])),
      matches: Object.fromEntries(pairs.map(([a, b], i) => [`m${i + 1}`, {
        id: `m${i + 1}`, number: i + 1, format: 'SINGLES', players: { a: [`u_${no(a)}`], b: [`u_${no(b)}`] }, holes: TAKEN('a'),
      }])),
    },
  };
};

const SPONSORS = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Sponsor ${i + 1}`, logo: PNG, link: `https://example.mn/${i + 1}` }));

const picture = (tn: Tournament, now: number): ResultsPicture => {
  const p = resultsPicture(tn, V1, { now, t });
  assert.ok(p, 'there is a picture');
  return p;
};
type Board = Extract<PictureBody, { kind: 'board' }>;
type Cup = Extract<PictureBody, { kind: 'cup' }>;
type Singles = Extract<PictureBody, { kind: 'singles' }>;
const board = (p: ResultsPicture): Board => { assert.equal(p.body.kind, 'board'); return p.body as Board; };
const cup = (p: ResultsPicture): Cup => { assert.equal(p.body.kind, 'cup'); return p.body as Cup; };
const singles = (p: ResultsPicture): Singles => { assert.equal(p.body.kind, 'singles'); return p.body as Singles; };
// A board as a few words: who the panel names, the places on its lines, and the line that counts the rest.
const said = (b: PictureBoard) => [b.champion ? b.champion.names.join(' = ') || b.champion.tied : null, b.lines.map(l => l.pos).join(' '), b.more];

// ---- The measures ----

test('the picture is 1080 by 1350, laid out on 360 units by 450: a unit is three pixels on every phone', () => {
  assert.deepEqual([PICTURE.width, PICTURE.height, PICTURE.wide, PICTURE.tall], [1080, 1350, 360, 450]);
  assert.equal(PICTURE.width / PICTURE.wide, PICTURE.height / PICTURE.tall);
  assert.equal(pictureUnit(3), 1);
  assert.equal(pictureUnit(2), 1.5);
  assert.equal(pictureUnit(1), 3);
  // Android's in-between screens.
  for (const ratio of [1.5, 2.625, 2.75, 3.5, 4]) assert.ok(Math.abs(PICTURE.wide * pictureUnit(ratio) * ratio - 1080) < 1e-9, `ratio ${ratio}`);
  // A ratio that is no ratio is taken as one.
  for (const ratio of [0, -2, NaN, Infinity]) assert.equal(pictureUnit(ratio), 3, `ratio ${ratio}`);
});

test('the room the line under a leader\'s name is sure of: the panel\'s row less the total\'s column and what is kept back', () => {
  // The panel is the picture's width less its sides; the row is that less the frame (two pixels a side, two
  // thirds of a unit), the padding (12 a side) and the gap between the words and the total (10), rounded down.
  const panel = PICTURE.wide - 2 * PICTURE.padX;
  assert.equal(panel, 320);
  assert.equal(PICTURE.subRow, Math.floor(panel - 2 * (2 / 3) - 2 * 12 - 10));
  // A total of one figure or two is narrower than the widest words under it, 50: 284 − 50 − 4.
  for (const total of ['E', '−5', '67']) assert.equal(leaderLineRoom(total), 230, total);
  // Three figures are 54.6 wide, 18.2 each, and a sign counts as one.
  assert.ok(Math.abs(leaderLineRoom('−12') - 225.4) < 1e-9);
  assert.equal(leaderLineRoom('−12'), leaderLineRoom('104'));
  // A total said to a tenth is wider still: a point is taken for a figure.
  assert.ok(Math.abs(leaderLineRoom('−4.5') - 207.2) < 1e-9);
  assert.ok(Math.abs(leaderLineRoom('−12.5') - 189) < 1e-9);
});

test('the preview is the picture whole, as large as its room lets it stand', () => {
  // The width decides.
  assert.deepEqual(previewFit({ width: 180, height: 900 }, 1), { width: 180, height: 225, scale: 0.5 });
  // The height decides.
  assert.deepEqual(previewFit({ width: 500, height: 225 }, 1), { width: 180, height: 225, scale: 0.5 });
  // A phone of two pixels to the point lays the picture out 540 by 675: in the same room it is scaled further.
  assert.deepEqual(previewFit({ width: 180, height: 900 }, 1.5), { width: 180, height: 225, scale: 1 / 3 });
  // More room than the picture is laid out in — a screen of four pixels to the point lays it out 270 by 337.5: larger.
  assert.deepEqual(previewFit({ width: 800, height: 900 }, 1), { width: 720, height: 900, scale: 2 });
  assert.deepEqual(previewFit({ width: 324, height: 500 }, 0.75), { width: 324, height: 405, scale: 1.2 });
  // No room, or less than none.
  assert.deepEqual(previewFit({ width: 0, height: 400 }, 1), { width: 0, height: 0, scale: 0 });
  assert.deepEqual(previewFit({ width: 300, height: -20 }, 1), { width: 0, height: 0, scale: 0 });
  // Four to five, whatever the room.
  for (const room of [{ width: 343, height: 393 }, { width: 361, height: 520 }, { width: 240, height: 700 }]) {
    const fit = previewFit(room, 1.5);
    assert.ok(Math.abs(fit.width / fit.height - 0.8) < 1e-9);
    assert.ok(fit.width <= room.width + 1e-9 && fit.height <= room.height + 1e-9);
  }
});

test('a story is nine to sixteen, 1080 by 1920 on the same unit, and its bands keep the picture out from under a story\'s buttons', () => {
  assert.deepEqual([STORY.width, STORY.height, STORY.tall], [1080, 1920, 640]);
  // The same unit: as wide as the picture, three pixels to a unit.
  assert.equal(STORY.width, PICTURE.width);
  assert.equal(STORY.width / PICTURE.wide, 3);
  assert.equal(STORY.height / STORY.tall, 3);
  assert.equal(STORY.width * 16, STORY.height * 9);
  // The picture and two bands of the same height fill it.
  assert.equal(PICTURE.tall + 2 * STORY.band, STORY.tall);
  // Each band is taller than what a story's app lays its buttons over, at the top and at the foot.
  assert.equal(STORY_COVERED, 250);
  assert.ok(STORY.band * 3 >= STORY_COVERED, `band ${STORY.band * 3} px`);
  assert.equal(shapeTall('feed'), PICTURE.tall);
  assert.equal(shapeTall('story'), STORY.tall);
});

test('a story\'s preview is the story whole, nine to sixteen, as large as its room lets it stand', () => {
  // The height decides: 640 units of a third of a point are 213⅓ points.
  const tall = previewFit({ width: 300, height: 320 }, 1, 'story');
  assert.ok(Math.abs(tall.scale - 0.5) < 1e-9);
  assert.ok(Math.abs(tall.width - 180) < 1e-9 && Math.abs(tall.height - 320) < 1e-9);
  // The width decides.
  assert.deepEqual(previewFit({ width: 180, height: 900 }, 1, 'story'), { width: 180, height: 320, scale: 0.5 });
  // The feed is the default, and the story in the same room is scaled further.
  assert.deepEqual(previewFit({ width: 300, height: 320 }, 1), previewFit({ width: 300, height: 320 }, 1, 'feed'));
  assert.ok(previewFit({ width: 300, height: 320 }, 1, 'story').scale < previewFit({ width: 300, height: 320 }, 1).scale);
  assert.deepEqual(previewFit({ width: 0, height: 400 }, 1, 'story'), { width: 0, height: 0, scale: 0 });
  for (const room of [{ width: 343, height: 393 }, { width: 361, height: 520 }, { width: 240, height: 700 }]) {
    const fit = previewFit(room, 1.5, 'story');
    assert.ok(Math.abs(fit.width / fit.height - 9 / 16) < 1e-9);
    assert.ok(fit.width <= room.width + 1e-9 && fit.height <= room.height + 1e-9);
  }
});

// ---- A tournament ranked on a board ----

test('the design’s page as a picture: the head, who won each of the two boards, the lines after them, the foot', () => {
  const p = picture(THREE(), AFTER_THREE);
  assert.deepEqual(
    [p.brand, p.bar, p.name, p.where, p.facts, p.logo, p.final],
    ['UB Golf', 'Үр дүн · Албан ёсны дүн', 'Хан-Уул аварга 2026', '8-р сарын 21–23 · Sky Resort Golf Club', 'Stroke play · 54 нүх · PAR 72', null, true],
  );
  assert.deepEqual(p.body, {
    kind: 'board',
    boards: [
      {
        key: 'male',
        champion: {
          caption: 'Аварга · эрэгтэй', names: ['Ганболд Бат'], tied: null, members: null,
          rounds: 'R1 −2 · R2 −4 · R3 −1', total: { text: '−7', tone: 'under' }, under: '209 цохилт',
        },
        // Two boards stand side by side: a name needs the room the strokes would take.
        lines: [
          { key: 'male:u_tem', pos: '2', name: 'Тэмүүлэн Дорж', total: { text: '−4', tone: 'under' }, strokes: null },
          { key: 'male:p_guest', pos: '3', name: 'John Smith', total: { text: '+3', tone: 'over' }, strokes: null },
        ],
        // The one who withdrew has no line on a picture, and is counted.
        more: '+1 тоглогч',
      },
      {
        key: 'female',
        champion: {
          caption: 'Аварга · эмэгтэй', names: ['Энхжин Сараа'], tied: null, members: null,
          rounds: 'R1 −5 · R2 −1 · R3 +2', total: { text: '−4', tone: 'under' }, under: '212 цохилт',
        },
        lines: [{ key: 'female:u_nar', pos: '2', name: 'Наран Цэцэг', total: { text: '−1', tone: 'under' }, strokes: null }],
        more: null,
      },
    ],
  });
  assert.deepEqual([p.sponsorsTitle, p.sponsors], ['Ивээн тэтгэгчид', []]);
  assert.deepEqual(
    [p.link, p.site, p.hashtags, p.scan],
    ['https://ubgolf.club/#/tnresult/tn_three', 'ubgolf.club', '#UBGolf #ХанУулаварга2026', 'QR кодыг уншуулж бүтэн дүнг үзнэ'],
  );
  // In words, for one who cannot see it: the tournament, how far the results have got, and who won.
  assert.equal(p.spoken, [
    'Хан-Уул аварга 2026', 'Үр дүн · Албан ёсны дүн',
    'Аварга · эрэгтэй, Ганболд Бат, R1 −2 · R2 −4 · R3 −1, −7, 209 цохилт',
    'Аварга · эмэгтэй, Энхжин Сараа, R1 −5 · R2 −1 · R3 +2, −4, 212 цохилт',
  ].join(', '));
  // The tournament's own mark, where a phone can draw it; its own hashtags, where the organiser wrote them.
  assert.equal(picture(THREE({ logo: PNG }), AFTER_THREE).logo, PNG);
  assert.equal(picture(THREE({ logo: SVG }), AFTER_THREE).logo, null);
  assert.equal(picture(THREE({ hashtag: '#KhanUul2026 #Golf' }), AFTER_THREE).hashtags, '#KhanUul2026 #Golf');
});

test('one board: the champion alone in the panel, the lines after them with their strokes, and no more than fit', () => {
  // Ten in the field: the champion, and the nine after them — the top ten, whole.
  const ten = board(picture(FIELD(10), AFTER_FIELD)).boards;
  assert.equal(ten.length, 1);
  assert.deepEqual(ten[0].champion, {
    caption: 'Аварга', names: ['Тоглогч 01'], tied: null, members: null, rounds: null, total: { text: '−3', tone: 'under' }, under: '69 цохилт',
  });
  assert.deepEqual(ten[0].lines.map(l => [l.key, l.pos, l.name, l.total.text, l.total.tone, l.strokes]), [
    ['board:u_02', '2', 'Тоглогч 02', '−2', 'under', '70'], ['board:u_03', '3', 'Тоглогч 03', '−1', 'under', '71'],
    ['board:u_04', '4', 'Тоглогч 04', 'E', 'even', '72'], ['board:u_05', '5', 'Тоглогч 05', '+1', 'over', '73'],
    ['board:u_06', '6', 'Тоглогч 06', '+2', 'over', '74'], ['board:u_07', '7', 'Тоглогч 07', '+3', 'over', '75'],
    ['board:u_08', '8', 'Тоглогч 08', '+4', 'over', '76'], ['board:u_09', '9', 'Тоглогч 09', '+5', 'over', '77'],
    ['board:u_10', '10', 'Тоглогч 10', '+6', 'over', '78'],
  ]);
  assert.equal(ten[0].more, null);
  // One more, and the last line's room goes to the line that counts those left out.
  assert.deepEqual(said(board(picture(FIELD(11), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2 3 4 5 6 7 8 9', '+2 тоглогч']);
  assert.deepEqual(said(board(picture(FIELD(30), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2 3 4 5 6 7 8 9', '+21 тоглогч']);
  // Somebody with no place is counted too, though every line with a place fits: ten on the board, one of them out.
  assert.deepEqual(said(board(picture(FIELD(11, { out: 1 }), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2 3 4 5 6 7 8 9', '+2 тоглогч']);
  assert.deepEqual(said(board(picture(FIELD(5, { out: 1 }), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2 3 4', '+1 тоглогч']);
  // A field of two; and of one, who has the picture to themselves.
  assert.deepEqual(said(board(picture(FIELD(2), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2', null]);
  assert.deepEqual(said(board(picture(FIELD(1), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '', null]);
  // How tall that is drawn: the panel (76), the gap under it (8) and nine lines of 18; eight lines and the line that
  // counts (14); the panel alone, with no gap under it.
  assert.equal(bodyHeight(picture(FIELD(10), AFTER_FIELD).body), 246);
  assert.equal(bodyHeight(picture(FIELD(11), AFTER_FIELD).body), 242);
  assert.equal(bodyHeight(picture(FIELD(1), AFTER_FIELD).body), 76);
});

test('those the panel names are not said again under it; more than two level are counted, and the lines start from the top', () => {
  // Two level in front: both named, and the lines go on from the third.
  const two = board(picture(FIELD(12, { level: 2 }), AFTER_FIELD)).boards[0];
  assert.deepEqual([two.champion?.names, two.champion?.tied, two.champion?.total.text, two.champion?.under], [['Тоглогч 01', 'Тоглогч 02'], null, '−3', '69 цохилт']);
  assert.deepEqual(said(two), ['Тоглогч 01 = Тоглогч 02', '3 4 5 6 7 8 9 10', '+2 тоглогч']);
  // Three level: counted in the panel, and named on the lines.
  const three = board(picture(FIELD(12, { level: 3 }), AFTER_FIELD)).boards[0];
  assert.deepEqual([three.champion?.names, three.champion?.tied], [[], '3 тоглогч тэнцсэн']);
  assert.deepEqual(said(three), ['3 тоглогч тэнцсэн', 'T1 T1 T1 4 5 6 7 8', '+4 тоглогч']);
  assert.deepEqual(three.lines.slice(0, 3).map(l => l.name), ['Тоглогч 01', 'Тоглогч 02', 'Тоглогч 03']);
  // While it is played, they lead. (A field whose every card is in is over at once: this one is kept open.)
  const live = picture(FIELD(4, { status: 'live' }), ON_FIELD);
  assert.deepEqual([live.final, live.bar, board(live).boards[0].champion?.caption], [false, 'Үр дүн · Явагдаж байна', 'Тэргүүлж байна']);
});

test('two boards side by side: each its own champion, its own lines and its own count', () => {
  // Forty, twenty on each board. The men's first is three under; the women's leads theirs two under.
  const both = board(picture(FIELD(40, { divisions: true }), AFTER_FIELD)).boards;
  assert.deepEqual(both.map(b => b.key), ['male', 'female']);
  assert.deepEqual(both.map(b => [b.champion?.caption, b.champion?.names, b.champion?.total.text]), [
    ['Аварга · эрэгтэй', ['Тоглогч 01'], '−3'], ['Аварга · эмэгтэй', ['Тоглогч 02'], '−2'],
  ]);
  assert.deepEqual(both.map(said), [
    ['Тоглогч 01', '2 3 4 5 6 7 8 9', '+11 тоглогч'], ['Тоглогч 02', '2 3 4 5 6 7 8 9', '+11 тоглогч'],
  ]);
  assert.ok(both.every(b => b.lines.every(l => l.strokes === null)));
  // Ten on each: nine lines under each champion, whole.
  assert.deepEqual(board(picture(FIELD(20, { divisions: true }), AFTER_FIELD)).boards.map(said), [
    ['Тоглогч 01', '2 3 4 5 6 7 8 9 10', null], ['Тоглогч 02', '2 3 4 5 6 7 8 9 10', null],
  ]);
  // A division nobody holds a place in has no board on the picture: the other has the picture's width, and its strokes.
  const menOnly = THREE();
  const sp = menOnly.sp as { scores: Record<string, unknown> };
  delete sp.scores.u_enkh;
  delete sp.scores.u_nar;
  const one = board(picture(menOnly, AFTER_THREE)).boards;
  assert.deepEqual(one.map(b => b.key), ['male']);
  assert.deepEqual(one[0].lines.map(l => [l.pos, l.name, l.strokes]), [['2', 'Тэмүүлэн Дорж', '212'], ['3', 'John Smith', '219']]);
  // Two boards are as tall as the taller. The design's: the men's — the narrow panel (88), the gap (8), two lines of
  // 17 and the line that counts (13) — over the women's panel, gap and one line.
  assert.equal(bodyHeight(picture(THREE(), AFTER_THREE).body), 143);
  // With one man's cards alone in, the women's is the taller: 113, beside the men's panel, gap and count (109).
  const fewMen = THREE();
  const few = fewMen.sp as { scores: Record<string, unknown> };
  delete few.scores.u_tem;
  delete few.scores.p_guest;
  const uneven = picture(fewMen, AFTER_THREE);
  assert.deepEqual(board(uneven).boards.map(said), [['Ганболд Бат', '', '+3 тоглогч'], ['Энхжин Сараа', '2', null]]);
  assert.equal(bodyHeight(uneven.body), 113);
});

test('teams are named with their members and counted as teams; a board in points says so', () => {
  const twelve = board(picture(TEAMS(12), AFTER_TEAMS)).boards[0];
  assert.deepEqual(twelve.champion, {
    caption: 'Аварга', names: ['Баг 01'], tied: null, members: 'А 01 · Б 01', rounds: null, total: { text: '−3', tone: 'under' }, under: '69 цохилт',
  });
  assert.deepEqual(said(twelve), ['Баг 01', '2 3 4 5 6 7 8 9', '+3 баг']);
  // Two teams level: each by its name, and neither's members — the panel has two lines for names.
  const level = TEAMS(4);
  (level.sp as { scores: Record<string, unknown> }).scores['u_a02+u_b02'] = { 1: card(-3) };
  const shared = board(picture(level, AFTER_TEAMS)).boards[0];
  assert.deepEqual([shared.champion?.names, shared.champion?.members], [['Баг 01', 'Баг 02'], null]);
  assert.deepEqual(said(shared), ['Баг 01 = Баг 02', '3 4', null]);

  const pts = picture(POINTS(), AFTER_POINTS);
  assert.equal(pts.facts, 'Stableford · 18 нүх · PAR 72');
  assert.deepEqual(board(pts).boards[0].champion, {
    caption: 'Аварга', names: ['Ганболд Бат'], tied: null, members: null, rounds: null, total: { text: '38', tone: 'over' }, under: 'оноо',
  });
  assert.deepEqual(board(pts).boards[0].lines.map(l => [l.pos, l.name, l.total.text, l.strokes]), [['2', 'Тэмүүлэн Дорж', '35', '73']]);
});

test('an old record’s saved lines: who missed the cut and who withdrew are counted, not drawn', () => {
  const p = picture(SHEET(), day('2026-01-10'));
  const b = board(p).boards[0];
  assert.deepEqual(b.champion, {
    caption: 'Аварга', names: ['Бат Ганболд'], tied: null, members: null, rounds: 'R1 −2 · R2 −2', total: { text: '−4', tone: 'under' }, under: '140 цохилт',
  });
  assert.deepEqual(b.lines.map(l => [l.pos, l.name, l.total.text, l.strokes]), [['2', 'Дорж Тэмүүлэн', '+1', '145']]);
  assert.equal(b.more, '+2 тоглогч');
  // No line of the record holds its strokes: the picture has no column for them.
  const bare = SHEET();
  for (const e of bare.entries as Record<string, unknown>[]) delete e.gross;
  assert.deepEqual(board(picture(bare, day('2026-01-10'))).boards[0].lines.map(l => l.strokes), [null]);
});

// ---- The sponsors ----

test('the first four sponsors have a strip, and the lines give it their room', () => {
  const none = picture(FIELD(30), AFTER_FIELD);
  const some = picture(FIELD(30, { sponsors: [{ name: 'Golomt', logo: PNG, link: 'https://example.mn' }, { name: 'Named only', logo: SVG }] }), AFTER_FIELD);
  // One with a mark a phone cannot draw stands by its name.
  assert.deepEqual(some.sponsors.map(s => [s.name, s.logo]), [['Golomt', PNG], ['Named only', null]]);
  assert.equal(pictureRoom(none) - pictureRoom(some), PICTURE.sponsors);
  assert.deepEqual(said(board(some).boards[0]), ['Тоглогч 01', '2 3 4 5 6 7', '+23 тоглогч']);
  // Eight in the field: the seven after the champion still fit.
  assert.deepEqual(said(board(picture(FIELD(8, { sponsors: SPONSORS(1) }), AFTER_FIELD)).boards[0]), ['Тоглогч 01', '2 3 4 5 6 7 8', null]);
  // Seven sponsors: the first four, in the organiser's order.
  assert.deepEqual(picture(FIELD(8, { sponsors: SPONSORS(7) }), AFTER_FIELD).sponsors.map(s => s.name), ['Sponsor 1', 'Sponsor 2', 'Sponsor 3', 'Sponsor 4']);
});

// ---- A cup ----

test('a cup: the two teams, the side that took it, and what each session paid', () => {
  const p = picture(CUP_OVER(), LAST);
  assert.deepEqual([p.bar, p.facts, p.where], ['Үр дүн · Дууссан', 'Ryder Cup', '9-р сарын 5–6 · Chinggis Khaan Golf Course']);
  assert.deepEqual(p.body, {
    kind: 'cup',
    a: { key: 'a', short: 'ALTAI', name: 'Altai Holding', color: '#112233', logo: null, points: '1.5', caption: null, won: false, behind: true },
    b: { key: 'b', short: 'WELLCOM', name: null, color: '#aa3300', logo: null, points: '2.5', caption: 'Ялагч', won: true, behind: false },
    // One of the two has a whole name to say: both panels keep a line for it.
    names: true,
    note: null,
    sessions: [
      { key: '0:s1', title: '1 дэх өдөр — FOURSOMES', a: '1', b: '0' },
      { key: '1:s2', title: '1 дэх өдөр — FOUR-BALL', a: '0', b: '1' },
      { key: '2:s3', title: '2 дахь өдөр — SINGLES', a: '0.5', b: '1.5' },
    ],
    rowHeight: PICTURE.session,
    more: null,
  });
  assert.equal(p.spoken, 'M Cup, Үр дүн · Дууссан, ALTAI 1.5, WELLCOM 2.5, Ялагч WELLCOM');
  assert.equal(p.link, 'https://ubgolf.club/#/tnresult/tn_cup');
  // How tall that is drawn: the teams with a line for a whole name (96 and 10), the gap (8), three rows of 18.
  assert.equal(bodyHeight(p.body), 168);
  // On the first afternoon the same matches are not the end of it: WELLCOM is ahead.
  const early = cup(picture(CUP_OVER(), FIRST));
  assert.deepEqual([early.a.caption, early.b.caption, early.b.won], [null, 'Тэргүүлж байна', false]);
  // Settled by a playoff: the line under the teams says so, and the playoff — which pays no point — has no row.
  const played = cup(picture(CUP_PLAYED_OFF(), LAST));
  assert.deepEqual([played.a.points, played.b.points, played.b.won, played.note], ['1.5', '1.5', true, 'WELLCOM playoff-оор ялав']);
  assert.deepEqual(played.sessions.map(s => s.title), ['1 дэх өдөр — FOURSOMES', '1 дэх өдөр — FOUR-BALL', '2 дахь өдөр — SINGLES']);
  // The line under the teams has its 16 units.
  assert.equal(bodyHeight(played), 184);
  // Two short names that say it all: no line is kept for a whole name.
  const short = cup(picture(CUP([['s1', TAKEN('a')]], { teams: { a: { name: 'Altai', short: 'ALTAI', color: '#112233' }, b: { name: 'WELLCOM', short: 'WELLCOM', color: '#aa3300' } } }), FIRST));
  assert.deepEqual([short.names, short.a.name, short.b.name], [false, null, null]);
  // A team's mark, where a phone can draw it.
  const marked = cup(picture(CUP([['s1', TAKEN('a')]], { teams: { a: { name: 'Altai Holding', short: 'ALTAI', color: '#112233', logo: PNG }, b: { name: 'Wellcom', short: 'WELLCOM', color: '#aa3300', logo: SVG } } }), FIRST));
  assert.deepEqual([marked.a.logo, marked.b.logo], [PNG, null]);
});

test('a cup of many sessions: the rows stand closer, and past the closest they can, the first of them and a count', () => {
  const rows = (n: number, extra: Record<string, unknown> = {}) => {
    const c = cup(picture(LONG_CUP(n, extra), day('2026-09-05') + 14 * HOUR));
    return [c.sessions.length, c.rowHeight, c.more];
  };
  // The room under the teams: 252 units, less the teams with a whole name (106) and the gap (8), is 138.
  assert.deepEqual(rows(1), [1, 18, null]);
  assert.deepEqual(rows(7), [7, 18, null]);
  assert.deepEqual(rows(8), [8, 17, null]);
  assert.deepEqual(rows(10), [10, 13, null]);
  // Eleven would need 143 at the closest: nine, and a line for the two left out.
  assert.deepEqual(rows(11), [9, 13, '+2 session']);
  assert.deepEqual(rows(12), [9, 13, '+3 session']);
  // With the sponsors' strip there are 102: five as designed, seven at the closest.
  assert.deepEqual(rows(5, { sponsors: SPONSORS(2) }), [5, 18, null]);
  assert.deepEqual(rows(6, { sponsors: SPONSORS(2) }), [6, 17, null]);
  assert.deepEqual(rows(7, { sponsors: SPONSORS(2) }), [7, 14, null]);
  assert.deepEqual(rows(8, { sponsors: SPONSORS(2) }), [6, 13, '+2 session']);
  // Level with every point in on the last day, the line that says a playoff is owed takes 16 of the 138: the rows have 122.
  const level = (n: number) => {
    const p = picture(LEVEL_CUP(n), LAST);
    const c = cup(p);
    return [c.note, c.sessions.length, c.rowHeight, c.more, bodyHeight(p.body)];
  };
  assert.deepEqual(level(6), ['Оноо тэнцлээ — playoff шийднэ', 6, 18, null, 238]);
  assert.deepEqual(level(8), ['Оноо тэнцлээ — playoff шийднэ', 8, 15, null, 250]);
  assert.deepEqual(level(10), ['Оноо тэнцлээ — playoff шийднэ', 8, 13, '+2 session', 248]);
  // The line that counts is never of one session: it takes a row's room and more, so a row that does not fit leaves
  // two uncounted for. (Were it ever lower than a row at its closest, «+1 session» would need its own word in English.)
  assert.ok(PICTURE.more >= PICTURE.sessionLeast);
});

// ---- A draw of singles ----

test('a draw of singles: who heads it, and the standings after them', () => {
  const p = picture(DRAW(), DRAW_DAY);
  assert.deepEqual([p.bar, p.facts, p.final], ['Үр дүн · Явагдаж байна', 'Match play', false]);
  assert.deepEqual(p.body, {
    kind: 'singles',
    // Nobody looks at a picture as themselves: no name is marked.
    champion: { caption: 'Тэргүүлж байна', names: ['John Smith', 'Ганболд Бат'], tied: null, members: null, rounds: null, total: { text: '1.5', tone: 'over' }, under: 'оноо' },
    lines: [
      { key: 'u_tem', pos: 'T3', name: 'Тэмүүлэн Дорж', wlh: '0-1-0', points: '0' },
      { key: 'u_enkh', pos: 'T3', name: 'Энхжин Сараа', wlh: '0-1-0', points: '0' },
    ],
    more: null,
  });
  assert.equal(p.spoken, 'Match Play Championship, Үр дүн · Явагдаж байна, Тэргүүлж байна, John Smith, Ганболд Бат, 1.5 оноо');
  // Closed, those in front have won it.
  const over = picture(DRAW({ status: 'final' }), DRAW_DAY);
  assert.deepEqual([over.final, singles(over).champion?.caption], [true, 'Аварга']);
  // How tall that is drawn: the panel (76), the gap (8), two lines of 18.
  assert.equal(bodyHeight(p.body), 120);
  // A draw of twenty: the one in front, the eight after them, and the rest counted.
  const big = picture(BIG_DRAW(20), DRAW_DAY);
  const many = singles(big);
  assert.deepEqual([many.champion?.names, many.lines.map(l => l.pos).join(' '), many.more], [['Тоглогч 01'], '2 3 4 5 6 7 8 9', '+11 тоглогч']);
  assert.equal(bodyHeight(big.body), 242);
  // Ten: the nine after the first fit, whole.
  assert.deepEqual([singles(picture(BIG_DRAW(10), DRAW_DAY)).lines.length, singles(picture(BIG_DRAW(10), DRAW_DAY)).more], [9, null]);
});

// ---- Nothing to share ----

test('there is no picture of a tournament with nothing to show, nor of one whose id cannot stand in an address', () => {
  // Still to come.
  assert.equal(resultsPicture(FIELD(10), V1, { now: day('2026-08-01'), t }), null);
  // Being played, and nobody has a score in.
  const bare = FIELD(4);
  (bare.sp as { scores: object }).scores = {};
  assert.equal(resultsPicture(bare, V1, { now: ON_FIELD, t }), null);
  // A draw with no match decided.
  const drawn = DRAW();
  for (const m of Object.values((drawn.mp as { matches: Record<string, { holes: object }> }).matches)) m.holes = {};
  assert.equal(resultsPicture(drawn, V1, { now: DRAW_DAY, t }), null);
  // An id that is no id.
  assert.equal(resultsPicture({ ...FIELD(10), id: 'a/b' }, V1, { now: AFTER_FIELD, t }), null);
});

// ---- Whatever the field, the picture holds it ----

test('nothing drawn is ever taller than its room, and everybody on a board is named, on a line, or counted', () => {
  const counted = (more: string | null) => (more ? Number(/^\+(\d+) /.exec(more)?.[1]) : 0);
  for (const sponsors of [0, 1, 4]) {
    for (const divisions of [false, true]) {
      for (const level of [1, 2, 3]) {
        for (const out of [0, 1, 3]) {
          for (let n = level + out; n <= 44; n++) {
            if (n === out) continue;
            const where = `n ${n}, level ${level}, out ${out}, divisions ${divisions}, sponsors ${sponsors}`;
            const p = resultsPicture(FIELD(n, { level, out, divisions, sponsors: SPONSORS(sponsors) }), V1, { now: AFTER_FIELD, t });
            assert.ok(p, where);
            assert.ok(bodyHeight(p.body) <= pictureRoom(p), `${where}: ${bodyHeight(p.body)} of ${pictureRoom(p)}`);
            const b = board(p);
            const everybody = b.boards.reduce((sum, x) => sum + (x.champion?.names.length ?? 0) + x.lines.length + counted(x.more), 0);
            // A division with nobody placed has no board: those in it are on no picture.
            if (b.boards.length === (divisions ? 2 : 1)) assert.equal(everybody, n, where);
            // Nobody is said twice.
            for (const x of b.boards) {
              const names = [...(x.champion?.names ?? []), ...x.lines.map(l => l.name)];
              assert.equal(new Set(names).size, names.length, where);
            }
          }
        }
      }
    }
  }
  for (const sponsors of [0, 2]) {
    for (let n = 1; n <= 16; n++) {
      const p = picture(LONG_CUP(n, { sponsors: SPONSORS(sponsors) }), day('2026-09-05') + 14 * HOUR);
      const c = cup(p);
      assert.ok(bodyHeight(p.body) <= pictureRoom(p), `cup of ${n}, sponsors ${sponsors}: ${bodyHeight(p.body)} of ${pictureRoom(p)}`);
      assert.equal(c.sessions.length + counted(c.more), n);
      assert.notEqual(counted(c.more), 1, `cup of ${n}, sponsors ${sponsors}`);
      assert.ok(c.rowHeight >= PICTURE.sessionLeast && c.rowHeight <= PICTURE.session);
    }
  }
  const draw = picture(DRAW({ sponsors: SPONSORS(3) }), DRAW_DAY);
  assert.ok(bodyHeight(draw.body) <= pictureRoom(draw));
});

// ---- In English ----

test('in English', () => {
  setLang('en');
  try {
    const p = resultsPicture(THREE({ sponsors: SPONSORS(1) }), V1, { now: AFTER_THREE, t, lang: 'en' });
    assert.ok(p);
    assert.deepEqual(
      [p.bar, p.where, p.facts, p.sponsorsTitle, p.scan],
      ['Results · Official', 'Aug 21–23 · Sky Resort Golf Club', 'Stroke play · 54 holes · PAR 72', 'Sponsors', 'Scan for the full results'],
    );
    const boards = board(p).boards;
    assert.deepEqual(boards.map(b => [b.champion?.caption, b.champion?.under, b.more]), [
      ['Champion · male', '209 strokes', '+1 player'], ['Champion · female', '212 strokes', null],
    ]);
    const field = resultsPicture(FIELD(30, { level: 3 }), V1, { now: AFTER_FIELD, t, lang: 'en' });
    assert.ok(field);
    assert.deepEqual(said(board(field).boards[0]), ['3 players tied', 'T1 T1 T1 4 5 6 7 8', '+22 players']);
    const teams = resultsPicture(TEAMS(12), V1, { now: AFTER_TEAMS, t, lang: 'en' });
    assert.ok(teams);
    assert.equal(board(teams).boards[0].more, '+3 teams');
    const c = resultsPicture(LONG_CUP(11), V1, { now: day('2026-09-05') + 14 * HOUR, t, lang: 'en' });
    assert.ok(c);
    assert.deepEqual([cup(c).a.caption, cup(c).sessions[0].title, cup(c).more], ['Leading', 'Day 1 — SINGLES', '+2 sessions']);
  } finally {
    setLang('mn');
  }
});
