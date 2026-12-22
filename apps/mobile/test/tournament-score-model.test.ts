import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import { placeMoves } from '@ubgolf/core/tournament-score';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import type { PageViewer } from '../src/play/tournament-model.ts';
import {
  BOARD_LINES, LEADERS, deviceNote, holeMap, placeLines, scorePage, scoreReading, tapOf,
  type Asked, type Reading, type ScorePage,
} from '../src/score/tournament-score-model.ts';

// The members who read the page.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };
const ADMIN = { ...NOBODY, role: 'admin' };
const MARSHAL = { ...NOBODY, role: 'marshal' };

// A moment on the phone's own clock, which is how the shared rule reads a tee time.
const at = (local: string) => new Date(local).getTime();
// Noon on the open's second day.
const NOON = at('2026-08-22T12:00');

// Sky Resort, as the registry holds it:
//   hole  1  2  3  4  5  6  7  8  9 | 10 11 12 13 14 15 16 17 18
//   par   5  4  4  3  5  4  4  3  4 |  4  4  5  3  4  4  4  3  5   (36 + 36)
//   SI    5  3  9 11  7 15 13 17  1 | 18 10  2 12 16  4  6 14  8
const PARS = coursePars('sky') as Record<number, number>;
// A card there: par on every hole as far as `upto`, the first |toPar| holes one stroke under it, or over.
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));
// Par on the holes `from` to `to`, and nothing else.
const pars = (from: number, to: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, PARS[from + i]]));
// The same strokes on every hole as far as `upto`.
const flat = (strokes: number, upto = 18) => Object.fromEntries(Array.from({ length: upto }, (_, i) => [i + 1, strokes]));

type Roster = Record<string, Record<string, unknown>>;
type Draw = Record<string, Record<string, Record<string, unknown>>>;
type Sp = { players: Roster; scores: Record<string, unknown>; groups?: Draw };
type Drawn = Tournament & { sp: Sp };

// Put a draw on a record the way V1's save does: the flights of each round,
// and on every player who stands in one — a team's members with their team —
// the pointer to it.
function draw(tn: Drawn, groups: Draw): Drawn {
  const players = { ...tn.sp.players };
  for (const [round, flights] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(flights)) {
      for (const pid of Object.keys((g.players || {}) as object)) {
        for (const who of [pid, ...Object.keys((players[pid]?.members || {}) as object)]) {
          if (players[who]) players[who] = { ...players[who], groups: { ...(players[who].groups as object), [round]: gid } };
        }
      }
    }
  }
  return { ...tn, sp: { ...tn.sp, players, groups } };
}

const FIELD = (): Roster => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' },
});
// The first round is in — 70, 69, 76 and 69 — and the second is on the course:
// Ганболд is one over after twelve, Тэмүүлэн and the guest level after nine,
// Энхжин not out yet. So the board reads: the guest and Тэмүүлэн −3 (T1),
// Ганболд −2 + 1 = −1 (3), Энхжин +4 (4).
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
// Two rounds, two flights a round; the second round goes off two tees, and its flights were drawn the other way about.
const TWO = (): Draw => ({
  1: {
    g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
    g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } },
  },
  2: {
    g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
    g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } },
  },
});
// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026, both rounds drawn.
const OPEN = ({ scores = ON_COURSE(), players = {}, groups = TWO(), ...extra }: { scores?: object; players?: Roster; groups?: Draw; [k: string]: unknown } = {}): Drawn => draw({
  id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores: scores as Record<string, unknown> },
}, groups);

// Teams of two over one round, in one flight. A scramble's team and a
// foursome's play one ball; a fourball's members each play their own.
const ONE_FLIGHT = (): Draw => ({ 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true, 'u_enkh+u_a': true } } } });
const TEAMS = (format: string, scores: Record<string, unknown>, { groups = ONE_FLIGHT(), hcps = null, ...extra }: { groups?: Draw; hcps?: [number, number] | null; [k: string]: unknown } = {}): Drawn => draw({
  id: 'tn_team', name: 'Team Day', format, course: 'sky', par: 72, rounds: 1, spTeamSize: 2, startDate: '2026-07-11',
  ...extra,
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true }, ...(hcps ? { hcp: hcps[0] } : null) },
      'u_enkh+u_a': { kind: 'team', name: 'Энхжин / А', members: { u_enkh: true, u_a: true }, ...(hcps ? { hcp: hcps[1] } : null) },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_a: { name: 'А А', userId: 'u_a', hcp: 10 },
    },
    scores,
  },
}, groups);
const TEAM_A = 'u_gan+u_tem';
const TEAM_B = 'u_enkh+u_a';
// Seven holes in: the first team two under, the second one over.
const SEVEN = () => ({ [TEAM_A]: { 1: card(-2, 7) }, [TEAM_B]: { 1: card(1, 7) } });
const SCRAMBLE = (more = {}) => TEAMS('scramble', SEVEN(), more);
// A fourball six holes on for one pair and five for the other.
const FOUR_BALLS = () => ({ u_gan: { 1: card(-1, 6) }, u_tem: { 1: card(2, 6) }, u_enkh: { 1: card(0, 5) }, u_a: { 1: card(1, 5) } });
const FOURBALL = (more = {}) => TEAMS('fourball', FOUR_BALLS(), more);

// Two players in one flight a round, each off 0, so that a par is two Stableford points.
const PAIR = ({ scores, ...extra }: { scores: Record<string, unknown>; [k: string]: unknown }): Drawn => draw({
  id: 'tn_pair', name: 'Autumn Cup', format: 'stroke', course: 'sky', par: 72, rounds: 2, startDate: '2026-08-21',
  ...extra,
  sp: { players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 0 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 0 } }, scores },
}, {
  1: { g1: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } } },
  2: { g2: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } } },
});

const SECOND: Asked = { round: 2, gid: 'g_2_b', pid: null };
const flightOf = (round: number, gid: string): Asked => ({ round, gid, pid: null });
const cardOf = (round: number, pid: string): Asked => ({ round, gid: null, pid });

const read = (tn: Tournament, asked: Asked, viewer: PageViewer = null, hole: number | null = null): Reading => {
  const reading = scoreReading(tn, { viewer, asked, hole });
  assert.ok(reading, `a reading for ${JSON.stringify(asked)}`);
  return reading;
};
const page = (tn: Tournament, asked: Asked, viewer: PageViewer = null, { hole = null, now = NOON, moves }: { hole?: number | null; now?: number; moves?: ReadonlyMap<string, number> } = {}): ScorePage =>
  scorePage(tn, read(tn, asked, viewer, hole), { now, moves, t, viewer });
const inEnglish = (check: () => void) => {
  setLang('en');
  try { check(); } finally { setLang('mn'); }
};

// The strip of holes: in the order they are played, those every card has, and the one shown.
const FROM_1 = Array.from({ length: 18 }, (_, i) => i + 1);
const FROM_10 = [10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const strip = (order: number[], done: number[], on: number) => order.map(n => ({ n, label: n, done: done.includes(n), on: n === on }));

test('a flight on the course: the head, the band, a row a card, the strip of holes, the board at the edge and the whole board', () => {
  // The second round's second flight at noon, read by Ганболд, who plays in it. It went off the first at 09:10,
  // two hours fifty ago. Ганболд has twelve holes and Тэмүүлэн nine, so the flight is on the tenth — par 4, the
  // course's easiest — where Ганболд already has his four.
  assert.deepEqual(page(OPEN(), SECOND, GAN), {
    name: 'UB Open',
    where: 'R2 · 2-р флайт',
    count: '10 / 18',
    title: '10-р нүх',
    facts: 'Пар 4 · SI 18',
    hole: 10,
    map: { flat: 'https://course.ubgolf.club/?hole=10&view=2d', terrain: 'https://course.ubgolf.club/?hole=10&view=3d' },
    prev: 9,
    next: 11,
    band: { line: 'Tee time 09:10 · 1-р нүхнээс', pace: '2:50', spoken: 'Tee time 09:10 · 1-р нүхнээс · 2:50' },
    rows: [
      {
        pid: 'u_gan', name: 'Ганболд Бат', you: true, sub: null, out: null,
        place: { label: '3', total: { text: '−1', tone: 'under' }, first: false, move: null, spoken: 'Байр 3, Нийт −1' },
        thru: '12/18', editable: true, strokes: 4, mark: 'par', canMinus: true, canPlus: true,
        figure: { label: 'R2', text: '+1', under: false },
        spoken: 'Ганболд Бат, Та, Байр 3, Нийт −1, Нүх 12/18',
      },
      {
        pid: 'u_tem', name: 'Тэмүүлэн Дорж', you: false, sub: null, out: null,
        place: { label: 'T1', total: { text: '−3', tone: 'under' }, first: true, move: null, spoken: 'Байр T1, Нийт −3' },
        thru: '9/18', editable: true, strokes: null, mark: null, canMinus: false, canPlus: true,
        figure: { label: 'R2', text: 'E', under: false },
        spoken: 'Тэмүүлэн Дорж, Байр T1, Нийт −3, Нүх 9/18',
      },
    ],
    canEnter: true,
    pairs: [],
    match: null,
    strip: strip(FROM_1, [1, 2, 3, 4, 5, 6, 7, 8, 9], 10),
    complete: false,
    marker: 'Маркер: флайтын гишүүд',
    leaders: 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1',
    card: { pathname: '/tournament-flight/[id]', params: { id: 'tn_open', round: '2', gid: 'g_2_b' } },
    board: {
      hint: 'UB Open · R2',
      columns: { pos: 'Байр', who: 'Тоглогч', total: 'Нийт', thru: 'Нүх' },
      tables: [{
        key: 'board0',
        heading: null,
        rows: [
          { key: ':p_guest', pos: 'T1', first: true, name: 'John Smith', here: false, out: false, total: { text: '−3', tone: 'under' }, thru: '9', spoken: 'Байр T1, John Smith, −3, Нүх 9' },
          { key: ':u_tem', pos: 'T1', first: true, name: 'Тэмүүлэн Дорж', here: true, out: false, total: { text: '−3', tone: 'under' }, thru: '9', spoken: 'Байр T1, Тэмүүлэн Дорж, Энэ флайт, −3, Нүх 9' },
          { key: ':u_gan', pos: '3', first: false, name: 'Ганболд Бат', here: true, out: false, total: { text: '−1', tone: 'under' }, thru: '12', spoken: 'Байр 3, Ганболд Бат, Энэ флайт, −1, Нүх 12' },
          { key: ':u_enkh', pos: '4', first: false, name: 'Энхжин Сараа', here: false, out: false, total: { text: '+4', tone: 'over' }, thru: 'F', spoken: 'Байр 4, Энхжин Сараа, +4, Нүх F' },
        ],
        rest: 0,
      }],
    },
    summary: null,
  } satisfies ScorePage);
});

test('the whole board is shown a hundred lines of a table at a time', () => {
  assert.equal(BOARD_LINES, 100);
  // A hundred and five more in the field, each with a first round of level par. So the board is 109 long: the guest
  // and Тэмүүлэн −3, Ганболд −1, the hundred and five level, and Энхжин, +4, last.
  const more = Object.fromEntries(Array.from({ length: 105 }, (_, i) => [`x${String(i + 1).padStart(3, '0')}`, { name: `Нэмэлт ${i + 1}` }]));
  const scores = { ...ON_COURSE(), ...Object.fromEntries(Object.keys(more).map(key => [key, { 1: card(0) }])) };
  const tn = OPEN({ players: more, scores });
  const p = page(tn, SECOND, GAN);
  assert.deepEqual(p.board.tables.map(b => [b.heading, b.rows.length, b.rest]), [[null, 100, 9]]);
  // The lines shown are the board's first, in its order; the flight's own are among them here.
  assert.deepEqual(p.board.tables[0].rows.slice(0, 4).map(l => [l.pos, l.name, l.here]), [
    ['T1', 'John Smith', false], ['T1', 'Тэмүүлэн Дорж', true], ['3', 'Ганболд Бат', true], ['T4', 'Нэмэлт 1', false],
  ]);
  assert.equal(p.board.tables[0].rows.some(l => l.name === 'Энхжин Сараа'), false);
  // The line along the edge is the board's own leaders, whatever the sheet shows.
  assert.equal(p.leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  // «Цааш үзэх» brings as many again: here, the rest.
  const all = scorePage(tn, read(tn, SECOND, GAN, null), { now: NOON, boardLines: 2 * BOARD_LINES, t });
  assert.deepEqual(all.board.tables.map(b => [b.rows.length, b.rest]), [[109, 0]]);
  assert.deepEqual([all.board.tables[0].rows[108].pos, all.board.tables[0].rows[108].name], ['109', 'Энхжин Сараа']);
  // Each table is cut by itself, and a division's heading counts the whole division: the hundred and five are on
  // the men's board with the guest, as one with no division of their own is — 108 there, and Энхжин alone on hers.
  const split = page(OPEN({ spDivisions: 'gender', players: more, scores }), SECOND, GAN);
  assert.deepEqual(split.board.tables.map(b => [b.key, b.heading, b.rows.length, b.rest]), [
    ['male', 'Эрэгтэй · 108', 100, 8], ['female', 'Эмэгтэй · 1', 1, 0],
  ]);
});

test('the line along the bottom edge names the first three of the board', () => {
  assert.equal(LEADERS, 3);
  // Four stand on the open's board; the fourth, +4, is not named.
  assert.equal(page(OPEN(), SECOND, GAN).leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  // Two on it: both.
  const two = OPEN({ scores: { u_gan: { 1: card(-2, 5) }, u_tem: { 1: card(1, 5) } } });
  assert.equal(page(two, flightOf(1, 'g_1_a'), GAN).leaders, '1 Ганболд Бат −2 · 2 Тэмүүлэн Дорж +1');
  // Before anybody has a hole there is no line, and every line of the board waits.
  const none = page(OPEN({ scores: {} }), flightOf(1, 'g_1_a'), GAN);
  assert.equal(none.leaders, null);
  assert.deepEqual(none.board.tables[0].rows.map(l => [l.pos, l.name, l.total, l.thru, l.spoken]), [
    ['–', 'John Smith', { text: '–', tone: 'none' }, '–', 'John Smith'],
    ['–', 'Ганболд Бат', { text: '–', tone: 'none' }, '–', 'Ганболд Бат, Энэ флайт'],
    ['–', 'Тэмүүлэн Дорж', { text: '–', tone: 'none' }, '–', 'Тэмүүлэн Дорж, Энэ флайт'],
    ['–', 'Энхжин Сараа', { text: '–', tone: 'none' }, '–', 'Энхжин Сараа'],
  ]);
  assert.deepEqual(none.rows.map(r => [r.place, r.thru, r.figure, r.spoken]), [
    [null, null, { label: 'R1', text: '–', under: false }, 'Ганболд Бат, Та'],
    [null, null, { label: 'R1', text: '–', under: false }, 'Тэмүүлэн Дорж'],
  ]);
});

test('the band: the tee time, the hole the flight starts from, and how long it has been out', () => {
  const band = (tn: Tournament, asked: Asked, now: number) => page(tn, asked, GAN, { now }).band;
  // The second flight of the second day went off at 09:10.
  assert.deepEqual(band(OPEN(), SECOND, at('2026-08-22T09:11')), { line: 'Tee time 09:10 · 1-р нүхнээс', pace: '0:01', spoken: 'Tee time 09:10 · 1-р нүхнээс · 0:01' });
  assert.equal(band(OPEN(), SECOND, at('2026-08-22T17:09'))?.pace, '7:59');
  // Not before it is off, not eight hours on, and not on another day: then the band is the draw's words alone.
  for (const now of ['2026-08-22T09:10', '2026-08-22T08:00', '2026-08-22T17:10', '2026-08-21T12:00', '2026-08-23T10:00']) {
    assert.deepEqual(band(OPEN(), SECOND, at(now)), { line: 'Tee time 09:10 · 1-р нүхнээс', pace: null, spoken: 'Tee time 09:10 · 1-р нүхнээс' }, now);
  }
  // The first round's flights were given no start hole; the first of them went off at 08:00 the day before.
  assert.deepEqual(band(OPEN(), flightOf(1, 'g_1_a'), at('2026-08-21T10:30')), { line: 'Tee time 08:00', pace: '2:30', spoken: 'Tee time 08:00 · 2:30' });
  // A start hole and no time.
  const timeless = OPEN({ groups: { 2: { g_2_b: { number: 2, startHole: 10, players: { u_gan: true, u_tem: true } } } } });
  assert.deepEqual(band(timeless, SECOND, NOON), { line: '10-р нүхнээс', pace: null, spoken: '10-р нүхнээс' });
  // Neither: no band.
  const bare = OPEN({ groups: { 2: { g_2_b: { players: { u_gan: true, u_tem: true } } } } });
  assert.equal(band(bare, SECOND, NOON), null);
  // …and a flight the draw gave no number is «Флайт».
  assert.equal(page(bare, SECOND, GAN).where, 'R2 · Флайт');
});

test('a flight off the tenth is stepped round from its own start', () => {
  // The second round's first flight starts on the tenth. The guest has 10 to 14, Энхжин 10 to 12: it is on the
  // thirteenth — par 3, stroke index 12 — the fourth hole it plays.
  const tn = OPEN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4), 2: pars(10, 12) }, p_guest: { 1: card(-3), 2: pars(10, 14) } } });
  const asked = flightOf(2, 'g_2_a');
  const p = page(tn, asked, ENKH);
  assert.deepEqual([p.hole, p.count, p.title, p.facts, p.prev, p.next], [13, '4 / 18', '13-р нүх', 'Пар 3 · SI 12', 12, 14]);
  assert.deepEqual(p.band, { line: 'Tee time 09:00 · 10-р нүхнээс', pace: '3:00', spoken: 'Tee time 09:00 · 10-р нүхнээс · 3:00' });
  assert.deepEqual(p.strip, strip(FROM_10, [10, 11, 12], 13));
  // The guest has the thirteenth, Энхжин not yet. By name, the guest's row is the first.
  assert.deepEqual(p.rows.map(r => [r.name, r.you, r.thru, r.strokes, r.mark, r.figure]), [
    ['John Smith', false, '5/18', 3, 'par', { label: 'R2', text: 'E', under: false }],
    ['Энхжин Сараа', true, '3/18', null, null, { label: 'R2', text: 'E', under: false }],
  ]);
  // Stepped to, a hole says where it stands in the flight's own order; the order ends on the ninth.
  const stepped = (hole: number) => { const s = page(tn, asked, ENKH, { hole }); return [s.hole, s.count, s.prev, s.next]; };
  assert.deepEqual(stepped(10), [10, '1 / 18', null, 11]);
  assert.deepEqual(stepped(18), [18, '9 / 18', 17, 1]);
  assert.deepEqual(stepped(1), [1, '10 / 18', 18, 2]);
  assert.deepEqual(stepped(9), [9, '18 / 18', 8, null]);
  assert.deepEqual(page(tn, asked, ENKH, { hole: 11 }).strip, strip(FROM_10, [10, 11, 12], 11));
  // A hole that is none is the hole the flight is on.
  for (const hole of [0, 19, 2.5, -1]) assert.deepEqual(stepped(hole), [13, '4 / 18', 12, 14], String(hole));
  // A flight off the first ends on the eighteenth.
  const first = (hole: number) => { const s = page(tn, SECOND, GAN, { hole }); return [s.count, s.prev, s.next]; };
  assert.deepEqual(first(1), ['1 / 18', null, 2]);
  assert.deepEqual(first(18), ['18 / 18', 17, null]);
});

test('how a hole’s strokes read against its par', () => {
  // The tenth is a par 4.
  for (const [strokes, mark] of [[1, 'eagle'], [2, 'eagle'], [3, 'birdie'], [4, 'par'], [5, 'bogey'], [6, 'other'], [9, 'other']] as const) {
    const tn = OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: { ...card(1, 12), 10: strokes } } } });
    const row = page(tn, SECOND, GAN).rows[0];
    assert.deepEqual([row.strokes, row.mark], [strokes, mark]);
  }
});

test('a finished flight: every hole in, the round’s figure, and the summary', () => {
  // The first round's first flight, read the day after: Ганболд's 70 and Тэмүүлэн's 69. A finished flight has
  // every hole, so it stands on the last it played, the eighteenth — par 5, stroke index 8.
  const p = page(OPEN(), flightOf(1, 'g_1_a'), GAN);
  assert.deepEqual([p.where, p.count, p.title, p.facts, p.prev, p.next, p.complete], ['R1 · 1-р флайт', '18 / 18', '18-р нүх', 'Пар 5 · SI 8', 17, null, true]);
  assert.deepEqual(p.band, { line: 'Tee time 08:00', pace: null, spoken: 'Tee time 08:00' });
  assert.deepEqual(p.strip, strip(FROM_1, FROM_1, 18));
  // The row's own figure is the round's; the place's chip carries the board's total over both rounds. It can still be corrected.
  assert.deepEqual(p.rows, [
    {
      pid: 'u_gan', name: 'Ганболд Бат', you: true, sub: null, out: null,
      place: { label: '3', total: { text: '−1', tone: 'under' }, first: false, move: null, spoken: 'Байр 3, Нийт −1' },
      thru: 'F', editable: true, strokes: 5, mark: 'par', canMinus: true, canPlus: true,
      figure: { label: 'R1', text: '−2', under: true },
      spoken: 'Ганболд Бат, Та, Байр 3, Нийт −1, Нүх F',
    },
    {
      pid: 'u_tem', name: 'Тэмүүлэн Дорж', you: false, sub: null, out: null,
      place: { label: 'T1', total: { text: '−3', tone: 'under' }, first: true, move: null, spoken: 'Байр T1, Нийт −3' },
      thru: 'F', editable: true, strokes: 5, mark: 'par', canMinus: true, canPlus: true,
      figure: { label: 'R1', text: '−3', under: true },
      spoken: 'Тэмүүлэн Дорж, Байр T1, Нийт −3, Нүх F',
    },
  ]);
  assert.deepEqual(p.summary, {
    hint: 'UB Open · R1',
    rows: [
      { key: 'u_gan', name: 'Ганболд Бат', out: null, score: '70', unit: null, toPar: { text: '−2', tone: 'under' }, place: p.rows[0].place },
      { key: 'u_tem', name: 'Тэмүүлэн Дорж', out: null, score: '69', unit: null, toPar: { text: '−3', tone: 'under' }, place: p.rows[1].place },
    ],
  });
  // Over par and level: plain ink and quiet.
  const other = page(OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(3) }, u_tem: { 1: card(0) } } }), flightOf(1, 'g_1_a'), GAN);
  assert.deepEqual(other.summary?.rows.map(r => [r.score, r.toPar]), [['75', { text: '+3', tone: 'over' }], ['72', { text: 'E', tone: 'even' }]]);
  assert.deepEqual(other.rows.map(r => r.figure), [{ label: 'R1', text: '+3', under: false }, { label: 'R1', text: 'E', under: false }]);
  // One hole short of it there is no summary.
  const short = page(OPEN({ scores: { ...ON_COURSE(), u_tem: { 1: card(-3, 17) } } }), flightOf(1, 'g_1_a'), GAN);
  assert.deepEqual([short.complete, short.summary, short.title], [false, null, '18-р нүх']);
});

test('a team that plays one ball: its row is the team’s, with who is in it', () => {
  // A scramble, an hour and a half out. Both teams have seven holes: the flight is on the eighth, par 3, stroke
  // index 17. Ганболд reads it: the first row is his team's ball, and the other team's is his to mark as well.
  const p = page(SCRAMBLE(), flightOf(1, 'g1'), GAN, { now: at('2026-07-11T09:30') });
  assert.deepEqual([p.name, p.where, p.count, p.title, p.facts], ['Team Day', '1-р флайт', '8 / 18', '8-р нүх', 'Пар 3 · SI 17']);
  assert.deepEqual(p.band, { line: 'Tee time 08:00', pace: '1:30', spoken: 'Tee time 08:00 · 1:30' });
  // One round: the figure is the total, and says so.
  assert.deepEqual(p.rows, [
    {
      pid: TEAM_A, name: 'Ганболд / Тэмүүлэн', you: true, sub: 'Ганболд Бат · Тэмүүлэн Дорж', out: null,
      place: { label: '1', total: { text: '−2', tone: 'under' }, first: true, move: null, spoken: 'Байр 1, Нийт −2' },
      thru: '7/18', editable: true, strokes: null, mark: null, canMinus: false, canPlus: true,
      figure: { label: 'Нийт', text: '−2', under: true },
      spoken: 'Ганболд / Тэмүүлэн, Та, Ганболд Бат · Тэмүүлэн Дорж, Байр 1, Нийт −2, Нүх 7/18',
    },
    {
      pid: TEAM_B, name: 'Энхжин / А', you: false, sub: 'Энхжин Сараа · А А', out: null,
      place: { label: '2', total: { text: '+1', tone: 'over' }, first: false, move: null, spoken: 'Байр 2, Нийт +1' },
      thru: '7/18', editable: true, strokes: null, mark: null, canMinus: false, canPlus: true,
      figure: { label: 'Нийт', text: '+1', under: false },
      spoken: 'Энхжин / А, Энхжин Сараа · А А, Байр 2, Нийт +1, Нүх 7/18',
    },
  ]);
  assert.deepEqual([p.pairs, p.match, p.marker, p.leaders], [[], null, 'Маркер: флайтын гишүүд', '1 Ганболд / Тэмүүлэн −2 · 2 Энхжин / А +1']);
  // The board is the teams'; one round has no round to name.
  assert.equal(p.board.hint, 'Team Day');
  assert.deepEqual(p.board.tables[0].rows.map(l => [l.key, l.pos, l.name, l.here, l.thru]), [
    [`:${TEAM_A}`, '1', 'Ганболд / Тэмүүлэн', true, '7'],
    [`:${TEAM_B}`, '2', 'Энхжин / А', true, '7'],
  ]);
  assert.deepEqual(p.card, { pathname: '/tournament-flight/[id]', params: { id: 'tn_team', round: '1', gid: 'g1' } });
});

test('a Four-Ball: a row a member, and under them each pair’s better ball', () => {
  // Ганболд (8) and Тэмүүлэн (12) have six holes, Энхжин (20) and А (10) five: the flight is on the sixth, par 4,
  // stroke index 15. A member has no line on the board — the pair has.
  const p = page(FOURBALL(), flightOf(1, 'g1'), GAN);
  assert.deepEqual([p.count, p.title, p.facts], ['6 / 18', '6-р нүх', 'Пар 4 · SI 15']);
  assert.deepEqual(p.rows.map(r => [r.pid, r.name, r.you, r.sub, r.place, r.thru, r.editable, r.strokes, r.mark, r.figure, r.spoken]), [
    ['u_gan', 'Ганболд Бат', true, null, null, '6/18', true, 4, 'par', { label: 'Нийт', text: '−1', under: true }, 'Ганболд Бат, Та, Нүх 6/18'],
    ['u_tem', 'Тэмүүлэн Дорж', false, null, null, '6/18', true, 4, 'par', { label: 'Нийт', text: '+2', under: false }, 'Тэмүүлэн Дорж, Нүх 6/18'],
    ['u_enkh', 'Энхжин Сараа', false, null, null, '5/18', true, null, null, { label: 'Нийт', text: 'E', under: false }, 'Энхжин Сараа, Нүх 5/18'],
    ['u_a', 'А А', false, null, null, '5/18', true, null, null, { label: 'Нийт', text: '+1', under: false }, 'А А, Нүх 5/18'],
  ]);
  // The first pair's better ball, hole by hole (gross; net with each off their full handicap by stroke index):
  //   1 (par 5, SI 5)   4 and 6: 4; net 3 and 5: 3        4 (par 3, SI 11)  3 and 3: 3; net 3 and 2: 2
  //   2 (par 4, SI 3)   4 and 5: 4; net 3 and 4: 3        5 (par 5, SI 7)   5 and 5: 5; net 4 and 4: 4
  //   3 (par 4, SI 9)   4 and 4: 4; net 4 and 3: 3        6 (par 4, SI 15)  4 and 4: 4; net 4 and 4: 4
  // 24 strokes on a par of 25: −1; net 19: −6. The second pair, five holes on a par of 21 — Энхжин has a stroke
  // on every hole, А on those of stroke index 10 or less: gross 5, 4, 4, 3, 5 = 21, level; net 4, 3, 3, 2, 4 = 16, −5.
  assert.deepEqual(p.pairs, [
    { key: TEAM_A, name: 'Ганболд / Тэмүүлэн', text: '−1 · Net −6 · 6/18', place: { label: '1', total: { text: '−1', tone: 'under' }, first: true, move: null, spoken: 'Байр 1, Нийт −1' } },
    { key: TEAM_B, name: 'Энхжин / А', text: 'E · Net −5 · 5/18', place: { label: '2', total: { text: 'E', tone: 'even' }, first: false, move: null, spoken: 'Байр 2, Нийт E' } },
  ]);
  assert.equal(p.leaders, '1 Ганболд / Тэмүүлэн −1 · 2 Энхжин / А E');
  assert.deepEqual(p.board.tables[0].rows.map(l => [l.key, l.pos, l.total, l.thru, l.here]), [
    [`:${TEAM_A}`, '1', { text: '−1', tone: 'under' }, '6', true],
    [`:${TEAM_B}`, '2', { text: 'E', tone: 'even' }, '5', true],
  ]);
  assert.equal(p.match, null);
  // A pair with no ball in yet has a dash, and no place.
  const one = page(TEAMS('fourball', { u_gan: { 1: card(-1, 6) }, u_tem: { 1: card(2, 6) } }), flightOf(1, 'g1'), GAN);
  assert.deepEqual(one.pairs[1], { key: TEAM_B, name: 'Энхжин / А', text: '–', place: null });
  assert.equal(one.leaders, '1 Ганболд / Тэмүүлэн −1');
});

test('two teams in a flight read as a match', () => {
  const match = (tn: Tournament) => page(tn, flightOf(1, 'g1'), GAN).match;
  const foursome = (scores: Record<string, unknown>, hcps: [number, number] | null = null) => TEAMS('foursome', scores, { spTeamRank: 'match', hcps });
  // Seven holes: the first team took the first two, the rest are halved. No team handicaps: played level.
  assert.deepEqual(match(foursome(SEVEN())), { status: 'Ганболд / Тэмүүлэн 2 UP', sub: 'THRU 7 · Gross' });
  // Off 4 and 10 the second team is given six strokes, on the holes of stroke index 1 to 6: of the seven played,
  // the first (5) and the second (3). The first is still lost — 4 against 6 less one — and the second halved.
  assert.deepEqual(match(foursome(SEVEN(), [4, 10])), { status: 'Ганболд / Тэмүүлэн 1 UP', sub: 'THRU 7 · Энхжин / А +6 цох.' });
  // The other way about the first team is given them: it wins the first two by more, and nothing else changes.
  assert.deepEqual(match(foursome(SEVEN(), [10, 4])), { status: 'Ганболд / Тэмүүлэн 2 UP', sub: 'THRU 7 · Ганболд / Тэмүүлэн +6 цох.' });
  // The same handicap: net, and nobody is given a stroke.
  assert.deepEqual(match(foursome(SEVEN(), [5, 5])), { status: 'Ганболд / Тэмүүлэн 2 UP', sub: 'THRU 7 · Net' });
  // The second team ahead.
  assert.deepEqual(match(foursome({ [TEAM_A]: { 1: card(1, 7) }, [TEAM_B]: { 1: card(-2, 7) } })), { status: 'Энхжин / А 2 UP', sub: 'THRU 7 · Gross' });
  // All square.
  assert.deepEqual(match(foursome({ [TEAM_A]: { 1: card(0, 7) }, [TEAM_B]: { 1: card(0, 7) } })), { status: 'AS', sub: 'THRU 7 · Gross' });
  // Nine up with nine to play: dormie.
  assert.deepEqual(match(foursome({ [TEAM_A]: { 1: card(-9, 9) }, [TEAM_B]: { 1: card(0, 9) } })), { status: 'Ганболд / Тэмүүлэн 9 UP', sub: 'THRU 9 · dormie · Gross' });
  // Ten up with eight to play: over.
  assert.deepEqual(match(foursome({ [TEAM_A]: { 1: card(-10, 10) }, [TEAM_B]: { 1: card(0, 10) } })), { status: 'Ганболд / Тэмүүлэн 10 & 8', sub: 'Дууссан · Gross' });
  // Level after eighteen.
  assert.deepEqual(match(foursome({ [TEAM_A]: { 1: card(0) }, [TEAM_B]: { 1: card(0) } })), { status: 'Тэнцсэн', sub: 'Дууссан · Gross' });
  // Before a hole is in there is no «THRU» to say: only what the match is played off.
  assert.deepEqual(match(foursome({})), { status: 'AS', sub: 'Gross' });
  assert.deepEqual(match(foursome({}, [4, 10])), { status: 'AS', sub: 'Энхжин / А +6 цох.' });

  // A Four-Ball's match is its best net balls, everyone off the lowest of the four (8): Тэмүүлэн is given 4,
  // Энхжин 12, А 2. Five holes both pairs have: the first halved in 4 — Энхжин's five less one — and the next
  // four the second pair's, each by Энхжин's stroke (stroke indexes 3, 9, 11, 7).
  assert.deepEqual(match(FOURBALL({ spTeamRank: 'match' })), { status: 'Энхжин / А 4 UP', sub: 'THRU 5 · Net' });

  // No match where the tournament ranks its teams on a board, and none in a flight that is not two teams.
  assert.equal(match(TEAMS('foursome', SEVEN())), null);
  assert.equal(match(FOURBALL()), null);
  const alone = TEAMS('foursome', SEVEN(), { spTeamRank: 'match', groups: { 1: { g1: { number: 1, teeTime: '08:00', players: { [TEAM_A]: true } } } } });
  assert.equal(match(alone), null);
});

test('a tournament played for Stableford points', () => {
  // Both off 0: a par is two points, a birdie three, a bogey one. The first round: 70 is 38 points, 73 is 35.
  // The second, nine holes on: nine pars are 18, a birdie and eight pars 19. Over both: 56 and 54 — the more the better.
  const tn = PAIR({ spScoring: 'stableford', scores: { u_gan: { 1: card(-2), 2: card(0, 9) }, u_tem: { 1: card(1), 2: card(-1, 9) } } });
  const p = page(tn, flightOf(2, 'g2'), GAN);
  assert.deepEqual(p.rows.map(r => [r.name, r.place, r.thru, r.figure, r.spoken]), [
    ['Ганболд Бат', { label: '1', total: { text: '56', tone: 'over' }, first: true, move: null, spoken: 'Байр 1, оноо 56' }, '9/18', { label: 'оноо', text: '18', under: false }, 'Ганболд Бат, Та, Байр 1, оноо 56, Нүх 9/18'],
    ['Тэмүүлэн Дорж', { label: '2', total: { text: '54', tone: 'over' }, first: false, move: null, spoken: 'Байр 2, оноо 54' }, '9/18', { label: 'оноо', text: '19', under: false }, 'Тэмүүлэн Дорж, Байр 2, оноо 54, Нүх 9/18'],
  ]);
  assert.equal(p.leaders, '1 Ганболд Бат 56 · 2 Тэмүүлэн Дорж 54');
  assert.deepEqual(p.board.columns, { pos: 'Байр', who: 'Тоглогч', total: 'оноо', thru: 'Нүх' });
  assert.deepEqual(p.board.tables[0].rows.map(l => [l.pos, l.name, l.total, l.thru, l.spoken]), [
    ['1', 'Ганболд Бат', { text: '56', tone: 'over' }, '9', 'Байр 1, Ганболд Бат, Энэ флайт, 56, Нүх 9'],
    ['2', 'Тэмүүлэн Дорж', { text: '54', tone: 'over' }, '9', 'Байр 2, Тэмүүлэн Дорж, Энэ флайт, 54, Нүх 9'],
  ]);
  assert.equal(p.summary, null);
  // The first round's summary is in points, and has nothing against par.
  const first = page(tn, flightOf(1, 'g1'), GAN);
  assert.deepEqual(first.rows.map(r => r.figure), [{ label: 'оноо', text: '38', under: false }, { label: 'оноо', text: '35', under: false }]);
  assert.deepEqual(first.summary, {
    hint: 'Autumn Cup · R1',
    rows: [
      { key: 'u_gan', name: 'Ганболд Бат', out: null, score: '38', unit: 'оноо', toPar: null, place: first.rows[0].place },
      { key: 'u_tem', name: 'Тэмүүлэн Дорж', out: null, score: '35', unit: 'оноо', toPar: null, place: first.rows[1].place },
    ],
  });
  // A card that has made no point yet says so, and not a dash.
  const blob = page(PAIR({ spScoring: 'stableford', scores: { u_gan: { 1: flat(9, 2) } } }), flightOf(1, 'g1'), GAN);
  assert.deepEqual(blob.rows.map(r => r.figure), [{ label: 'оноо', text: '0', under: false }, { label: 'оноо', text: '–', under: false }]);
  // …and stands on the board with them: no points are plain ink like any points, not the quiet of level par.
  assert.deepEqual(blob.rows.map(r => r.place), [{ label: '1', total: { text: '0', tone: 'over' }, first: true, move: null, spoken: 'Байр 1, оноо 0' }, null]);
});

test('a course the app holds no card for: strokes, and a place only once a round is in', () => {
  // Five holes of four strokes for Ганболд, none for Тэмүүлэн — so the flight is still on the first. No par for a
  // hole: nothing to say of it, nothing to set the strokes against — a hole that is in has its strokes and no
  // mark — and the board cannot place a round that is not finished.
  const away = (scores: Record<string, unknown>, more = {}) => PAIR({ course: '', venue: 'Somewhere Else', rounds: 1, scores, ...more });
  const p = page(away({ u_gan: { 1: flat(4, 5) } }), flightOf(1, 'g1'), GAN);
  assert.deepEqual([p.title, p.count, p.facts, p.where, p.leaders], ['1-р нүх', '1 / 18', null, '1-р флайт', null]);
  assert.deepEqual(p.rows.map(r => [r.name, r.place, r.thru, r.strokes, r.mark, r.figure, r.spoken]), [
    ['Ганболд Бат', null, '5/18', 4, null, { label: 'Gross', text: '20', under: false }, 'Ганболд Бат, Та, Нүх 5/18'],
    ['Тэмүүлэн Дорж', null, null, null, null, { label: 'Gross', text: '–', under: false }, 'Тэмүүлэн Дорж'],
  ]);
  assert.deepEqual(page(away({ u_gan: { 1: flat(4, 5) } }), flightOf(1, 'g1'), GAN, { hole: 6 }).rows.map(r => [r.strokes, r.mark]), [[null, null], [null, null]]);
  // The one who has started stands above the one who has not; neither has a place.
  assert.deepEqual(p.board.tables[0].rows, [
    { key: ':u_gan', pos: '–', first: false, name: 'Ганболд Бат', here: true, out: false, total: { text: '–', tone: 'none' }, thru: '5', spoken: 'Ганболд Бат, Энэ флайт, Нүх 5' },
    { key: ':u_tem', pos: '–', first: false, name: 'Тэмүүлэн Дорж', here: true, out: false, total: { text: '–', tone: 'none' }, thru: '–', spoken: 'Тэмүүлэн Дорж, Энэ флайт' },
  ]);
  // Both rounds in — 72 and 90 on a course of 72: now there are places, and the summary has the strokes alone.
  const done = page(away({ u_gan: { 1: flat(4) }, u_tem: { 1: flat(5) } }), flightOf(1, 'g1'), GAN);
  assert.deepEqual(done.rows.map(r => [r.place, r.thru, r.figure]), [
    [{ label: '1', total: { text: 'E', tone: 'even' }, first: true, move: null, spoken: 'Байр 1, Нийт E' }, 'F', { label: 'Gross', text: '72', under: false }],
    [{ label: '2', total: { text: '+18', tone: 'over' }, first: false, move: null, spoken: 'Байр 2, Нийт +18' }, 'F', { label: 'Gross', text: '90', under: false }],
  ]);
  assert.equal(done.leaders, '1 Ганболд Бат E · 2 Тэмүүлэн Дорж +18');
  assert.deepEqual(done.summary?.rows.map(r => [r.score, r.unit, r.toPar]), [['72', null, null], ['90', null, null]]);
  // Points cannot be counted there: a Stableford tournament's rows are strokes too.
  const pts = page(away({ u_gan: { 1: flat(4, 5) } }, { spScoring: 'stableford' }), flightOf(1, 'g1'), GAN);
  assert.deepEqual(pts.rows.map(r => r.figure), [{ label: 'Gross', text: '20', under: false }, { label: 'Gross', text: '–', under: false }]);
  assert.equal(pts.board.columns.total, 'оноо');
  // …and a Four-Ball pair's better ball is its strokes, gross and net alike: with no card there is no stroke
  // index to give anybody a stroke by. Three holes, the better ball a four on each.
  const balls = page(TEAMS('fourball', { u_gan: { 1: flat(4, 3) }, u_tem: { 1: flat(5, 3) } }, { course: '', venue: 'Somewhere Else' }), flightOf(1, 'g1'), GAN);
  assert.deepEqual(balls.pairs.map(l => [l.name, l.text, l.place]), [['Ганболд / Тэмүүлэн', '12 · Net 12 · 3/18', null], ['Энхжин / А', '–', null]]);
});

test('a card on its own, in a round not drawn for it', () => {
  // The open with no draw. Ганболд's second round: twelve holes, so the card is on the thirteenth.
  const tn = OPEN({ groups: {} });
  const p = page(tn, cardOf(2, 'u_gan'), GAN);
  assert.deepEqual([p.where, p.band, p.count, p.title, p.facts, p.prev, p.next], ['R2', null, '13 / 18', '13-р нүх', 'Пар 3 · SI 12', 12, 14]);
  assert.deepEqual(p.rows, [{
    pid: 'u_gan', name: 'Ганболд Бат', you: true, sub: null, out: null,
    place: { label: '3', total: { text: '−1', tone: 'under' }, first: false, move: null, spoken: 'Байр 3, Нийт −1' },
    thru: '12/18', editable: true, strokes: null, mark: null, canMinus: false, canPlus: true,
    figure: { label: 'R2', text: '+1', under: false },
    spoken: 'Ганболд Бат, Та, Байр 3, Нийт −1, Нүх 12/18',
  }]);
  assert.deepEqual(p.strip, strip(FROM_1, FROM_1.slice(0, 12), 13));
  assert.deepEqual([p.canEnter, p.complete, p.summary, p.marker], [true, false, null, 'Маркер: тоглогч өөрөө']);
  // The card to read is the player's own, over the tabs, on the round entered.
  assert.deepEqual(p.card, { pathname: '/tournament-card/[id]', params: { id: 'tn_open', pid: 'u_gan', round: '2' } });
  // The whole board all the same, the one card marked on it.
  assert.equal(p.leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  assert.deepEqual(p.board.tables[0].rows.map(l => [l.name, l.here]), [['John Smith', false], ['Тэмүүлэн Дорж', false], ['Ганболд Бат', true], ['Энхжин Сараа', false]]);
  // With no flight, nobody but the player and an official marks it.
  assert.deepEqual([TEM, ENKH, NOBODY, null].map(v => page(tn, cardOf(2, 'u_gan'), v).canEnter), [false, false, false, false]);
  assert.deepEqual([ADMIN, MARSHAL].map(v => page(tn, cardOf(2, 'u_gan'), v).canEnter), [true, true]);
  // Its first round is in: a summary of the one card.
  const first = page(tn, cardOf(1, 'u_gan'), GAN);
  assert.deepEqual([first.where, first.complete, first.count], ['R1', true, '18 / 18']);
  assert.deepEqual(first.summary, { hint: 'UB Open · R1', rows: [{ key: 'u_gan', name: 'Ганболд Бат', out: null, score: '70', unit: null, toPar: { text: '−2', tone: 'under' }, place: first.rows[0].place }] });

  // A team's one ball with no draw: an official's to mark, not its members'; nobody is «the player».
  const team = SCRAMBLE({ groups: {} });
  const mine = page(team, cardOf(1, TEAM_A), GAN);
  assert.deepEqual([mine.where, mine.marker, mine.canEnter, mine.rows.length], [null, null, false, 1]);
  assert.deepEqual([mine.rows[0].you, mine.rows[0].sub, mine.rows[0].editable, mine.rows[0].canPlus], [true, 'Ганболд Бат · Тэмүүлэн Дорж', false, false]);
  assert.deepEqual(mine.card, { pathname: '/tournament-card/[id]', params: { id: 'tn_team', pid: TEAM_A, round: '1' } });
  assert.equal(page(team, cardOf(1, TEAM_A), ADMIN).canEnter, true);
});

test('a tournament run in divisions: a table a division, and the edge names the flight’s own board', () => {
  const tn = OPEN({ spDivisions: 'gender' });
  // The men's board: the guest (no division of his own) and Тэмүүлэн −3, Ганболд −1. The women's: Энхжин alone, +4.
  const p = page(tn, SECOND, GAN);
  assert.deepEqual(p.board.tables.map(b => [b.key, b.heading, b.rows.map(l => [l.key, l.pos, l.first, l.here])]), [
    ['male', 'Эрэгтэй · 3', [['male:p_guest', 'T1', true, false], ['male:u_tem', 'T1', true, true], ['male:u_gan', '3', false, true]]],
    ['female', 'Эмэгтэй · 1', [['female:u_enkh', '1', true, false]]],
  ]);
  assert.equal(p.leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  // A place is the division's own: Энхжин leads hers.
  const mixed = page(tn, flightOf(1, 'g_1_b'), ENKH);
  assert.deepEqual(mixed.rows.map(r => [r.name, r.place?.label, r.place?.first]), [['John Smith', 'T1', true], ['Энхжин Сараа', '1', true]]);
  // A flight with one of each: the first board that holds one of its own.
  assert.equal(mixed.leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  // A flight of women: theirs.
  const women = OPEN({ spDivisions: 'gender', groups: { 2: { g_w: { number: 3, teeTime: '09:20', players: { u_enkh: true } } } } });
  assert.equal(page(women, flightOf(2, 'g_w'), ENKH).leaders, '1 Энхжин Сараа +4');
  // One board though the tournament is run in divisions — everybody a man: no heading.
  const men = OPEN({ spDivisions: 'gender', players: { u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'male' } } });
  assert.deepEqual(page(men, SECOND, GAN).board.tables.map(b => [b.key, b.heading, b.rows.length]), [['male', null, 4]]);
});

test('one who has left the tournament: said on the row, no place, and the flight does not wait', () => {
  const left = (scores: object = ON_COURSE()) => OPEN({ scores, players: { u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male', status: 'wd' } } });
  // Тэмүүлэн withdrew after nine holes of the second round. The flight is where Ганболд is: on the thirteenth.
  const p = page(left(), SECOND, GAN);
  assert.deepEqual([p.count, p.title, p.complete], ['13 / 18', '13-р нүх', false]);
  assert.deepEqual(p.strip, strip(FROM_1, FROM_1.slice(0, 12), 13));
  assert.deepEqual(p.rows.map(r => [r.name, r.out, r.place?.label ?? null, r.thru, r.spoken]), [
    ['Ганболд Бат', null, '2', '12/18', 'Ганболд Бат, Та, Байр 2, Нийт −1, Нүх 12/18'],
    ['Тэмүүлэн Дорж', 'WD', null, '9/18', 'Тэмүүлэн Дорж, WD, Нүх 9/18'],
  ]);
  // On the board they are last, with what they are where the holes would be; the places are counted without them.
  assert.deepEqual(p.board.tables[0].rows.map(l => [l.pos, l.first, l.name, l.out, l.total.text, l.thru, l.spoken]), [
    ['1', true, 'John Smith', false, '−3', '9', 'Байр 1, John Smith, −3, Нүх 9'],
    ['2', false, 'Ганболд Бат', false, '−1', '12', 'Байр 2, Ганболд Бат, Энэ флайт, −1, Нүх 12'],
    ['3', false, 'Энхжин Сараа', false, '+4', 'F', 'Байр 3, Энхжин Сараа, +4, Нүх F'],
    ['–', false, 'Тэмүүлэн Дорж', true, '−3', 'WD', 'Тэмүүлэн Дорж, Энэ флайт, −3, WD'],
  ]);
  assert.equal(p.leaders, '1 John Smith −3 · 2 Ганболд Бат −1 · 3 Энхжин Сараа +4');
  // Ганболд finishes: the round is in, and the summary says who did not finish it. Nine holes at par are 36 strokes.
  const done = page(left({ ...ON_COURSE(), u_gan: { 1: card(-2), 2: card(1) } }), SECOND, GAN);
  assert.equal(done.complete, true);
  assert.deepEqual(done.summary?.rows.map(r => [r.name, r.out, r.score, r.toPar?.text, r.place?.label ?? null]), [
    ['Ганболд Бат', null, '73', '+1', '2'],
    ['Тэмүүлэн Дорж', 'WD', '36', 'E', null],
  ]);
  // One the cut left out is on the board the same way: quiet, «CUT» where the holes would be. After the first
  // round the best two go on: the guest and Тэмүүлэн, 69 each.
  const cut = page(OPEN({ cutAfterRound: 1, cutSize: 2 }), SECOND, GAN);
  assert.deepEqual(cut.board.tables[0].rows.map(l => [l.pos, l.name, l.out, l.thru, l.spoken]), [
    ['T1', 'John Smith', false, '9', 'Байр T1, John Smith, −3, Нүх 9'],
    ['T1', 'Тэмүүлэн Дорж', false, '9', 'Байр T1, Тэмүүлэн Дорж, Энэ флайт, −3, Нүх 9'],
    ['–', 'Ганболд Бат', true, 'CUT', 'Ганболд Бат, Энэ флайт, −1, CUT'],
    ['–', 'Энхжин Сараа', true, 'CUT', 'Энхжин Сараа, +4, CUT'],
  ]);
  assert.deepEqual(cut.rows.map(r => [r.name, r.out, r.place?.label ?? null]), [['Ганболд Бат', null, null], ['Тэмүүлэн Дорж', null, 'T1']]);
  assert.equal(cut.leaders, 'T1 John Smith −3 · T1 Тэмүүлэн Дорж −3');
});

test('the places of a reading, and a place that moved', () => {
  const before = read(OPEN(), SECOND, GAN);
  assert.deepEqual(placeLines(before), [
    { pid: 'u_gan', place: { rank: 3, label: '3', total: -1 } },
    { pid: 'u_tem', place: { rank: 1, label: 'T1', total: -3 } },
  ]);
  // A Four-Ball's members hold none; its pairs do.
  assert.deepEqual(placeLines(read(FOURBALL(), flightOf(1, 'g1'), GAN)), [
    { pid: 'u_gan', place: null }, { pid: 'u_tem', place: null }, { pid: 'u_enkh', place: null }, { pid: 'u_a', place: null },
    { pid: TEAM_A, place: { rank: 1, label: '1', total: -1 } }, { pid: TEAM_B, place: { rank: 2, label: '2', total: 0 } },
  ]);

  // Handed the moves, the page says them: on the chip, and in what a screen reader is told.
  const moved = page(OPEN(), SECOND, GAN, { moves: new Map([['u_gan', 2], ['u_tem', -1]]) });
  assert.deepEqual(moved.rows.map(r => [r.place, r.spoken]), [
    [{ label: '3', total: { text: '−1', tone: 'under' }, first: false, move: { up: true, n: 2 }, spoken: 'Байр 3, Нийт −1, 2 байр ахисан' }, 'Ганболд Бат, Та, Байр 3, Нийт −1, 2 байр ахисан, Нүх 12/18'],
    [{ label: 'T1', total: { text: '−3', tone: 'under' }, first: true, move: { up: false, n: 1 }, spoken: 'Байр T1, Нийт −3, 1 байр ухарсан' }, 'Тэмүүлэн Дорж, Байр T1, Нийт −3, 1 байр ухарсан, Нүх 9/18'],
  ]);
  // A move of none is none, and somebody else's is not this flight's.
  assert.deepEqual(page(OPEN(), SECOND, GAN, { moves: new Map([['u_gan', 0], ['u_enkh', 3]]) }).rows.map(r => r.place?.move), [null, null]);
  // A pair's place moves as a card's does.
  const pairs = page(FOURBALL(), flightOf(1, 'g1'), GAN, { moves: new Map([[TEAM_B, -1]]) }).pairs;
  assert.deepEqual(pairs.map(l => [l.place?.move, l.place?.spoken]), [[null, 'Байр 1, Нийт −1'], [{ up: false, n: 1 }, 'Байр 2, Нийт E, 1 байр ухарсан']]);

  // As the screen does it: the places of one reading set against those of the next. Ганболд goes from one over
  // to three under for the round — −5 in all, the lead — and Тэмүүлэн, still −3, is second with the guest.
  const later = OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: card(-3, 12) } } });
  const after = read(later, SECOND, GAN);
  const first = placeMoves(null, placeLines(before)) as { ranks: Map<string, number>; moves: Map<string, number> };
  assert.deepEqual([...first.moves], []);
  const second = placeMoves(first.ranks, placeLines(after)) as { ranks: Map<string, number>; moves: Map<string, number> };
  assert.deepEqual([...second.moves], [['u_gan', 2], ['u_tem', -1]]);
  const shown = scorePage(later, after, { now: NOON, moves: second.moves, t });
  assert.deepEqual(shown.rows.map(r => [r.place?.label, r.place?.first, r.place?.move]), [['1', true, { up: true, n: 2 }], ['T2', false, { up: false, n: 1 }]]);
});

test('what a tap on a stepper writes', () => {
  const tn = OPEN();
  const tap = (pid: string, hole: number, dir: 1 | -1, { viewer = GAN as PageViewer, round = 2, on = tn as Tournament } = {}) => tapOf(on, viewer, { pid, round, hole, dir });
  // The first «+» on an empty hole puts its par: 4 on the tenth, 5 on the twelfth, 3 on the thirteenth.
  assert.deepEqual(tap('u_tem', 10, 1), { strokes: 4, prev: null });
  assert.deepEqual(tap('u_tem', 12, 1), { strokes: 5, prev: null });
  assert.deepEqual(tap('u_tem', 13, 1), { strokes: 3, prev: null });
  // «−» on an empty hole changes nothing.
  assert.equal(tap('u_tem', 10, -1), null);
  // A hole that is in goes up and down by one — Ганболд's four on the tenth.
  assert.deepEqual(tap('u_gan', 10, 1), { strokes: 5, prev: 4 });
  assert.deepEqual(tap('u_gan', 10, -1), { strokes: 3, prev: 4 });
  // «−» at one stroke empties the hole; nothing goes past fifteen, and more than that — typed on the web — only comes down.
  const odd = OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: { ...card(1, 12), 13: 1, 14: 15, 15: 19 } } } });
  assert.deepEqual(tap('u_gan', 13, -1, { on: odd }), { strokes: null, prev: 1 });
  assert.deepEqual(tap('u_gan', 13, 1, { on: odd }), { strokes: 2, prev: 1 });
  assert.equal(tap('u_gan', 14, 1, { on: odd }), null);
  assert.deepEqual(tap('u_gan', 14, -1, { on: odd }), { strokes: 14, prev: 15 });
  assert.equal(tap('u_gan', 15, 1, { on: odd }), null);
  assert.deepEqual(tap('u_gan', 15, -1, { on: odd }), { strokes: 18, prev: 19 });
  // Where the app holds no card for the course the first «+» puts four.
  const away = PAIR({ course: '', venue: 'Somewhere Else', rounds: 1, scores: {} });
  assert.deepEqual(tap('u_tem', 1, 1, { on: away, round: 1 }), { strokes: 4, prev: null });

  // Whose card it is to mark: one's own and a flight-mate's that round — and anybody's, for an official.
  assert.equal(tap('u_enkh', 10, 1), null);                                             // in the other flight
  assert.deepEqual(tap('u_tem', 1, 1, { round: 1 }), { strokes: 5, prev: 4 });          // a flight-mate in the first round too
  assert.equal(tap('p_guest', 18, 1, { round: 1 }), null);
  assert.deepEqual(tap('u_enkh', 10, 1, { viewer: ADMIN }), { strokes: 4, prev: null });
  assert.deepEqual(tap('u_enkh', 10, 1, { viewer: MARSHAL }), { strokes: 4, prev: null });
  assert.deepEqual(tap('u_enkh', 10, 1, { viewer: ENKH }), { strokes: 4, prev: null });
  assert.deepEqual(tap('p_guest', 10, 1, { viewer: ENKH }), { strokes: 4, prev: null });
  for (const viewer of [null, NOBODY]) assert.equal(tap('u_tem', 10, 1, { viewer }), null);
  // A hole or a round that is none, and a key that is nobody's.
  for (const hole of [0, 19, 1.5, -1, NaN]) assert.equal(tap('u_gan', hole, 1), null, String(hole));
  for (const round of [0, 3, 1.5]) assert.equal(tap('u_gan', 10, 1, { round }), null, String(round));
  assert.equal(tap('u_nobody', 10, 1, { viewer: ADMIN }), null);

  // A team's one ball is stepped under the team's key, by a member of either team in the flight; a member has no
  // card of their own there. A Four-Ball's members have, and its pair has none.
  const scramble = SCRAMBLE();
  assert.deepEqual(tap(TEAM_A, 8, 1, { on: scramble, round: 1 }), { strokes: 3, prev: null });
  assert.deepEqual(tap(TEAM_B, 1, -1, { on: scramble, round: 1 }), { strokes: 5, prev: 6 });
  assert.equal(tap('u_gan', 8, 1, { on: scramble, round: 1 }), null);
  const fourball = FOURBALL();
  assert.deepEqual(tap('u_enkh', 6, 1, { on: fourball, round: 1 }), { strokes: 4, prev: null });
  assert.equal(tap(TEAM_A, 6, 1, { on: fourball, round: 1 }), null);
});

test('where there is nothing to enter', () => {
  const tn = OPEN();
  const nothing = (asked: Asked, on: Tournament = tn) => scoreReading(on, { viewer: ADMIN, asked });
  assert.equal(nothing(flightOf(2, 'g_gone')), null);          // no such flight
  assert.equal(nothing(flightOf(1, 'g_2_b')), null);           // a flight of another round
  assert.equal(nothing(cardOf(2, 'u_none')), null);            // nobody's key
  assert.equal(nothing({ round: 2, gid: null, pid: null }), null);
  for (const round of [0, 3, 1.5]) assert.equal(nothing(flightOf(round, 'g_2_b')), null, String(round));
  // A member of a team that plays one ball has no card; a Four-Ball's pair has none either.
  assert.equal(nothing(cardOf(1, 'u_gan'), SCRAMBLE({ groups: {} })), null);
  assert.equal(nothing(cardOf(1, TEAM_A), FOURBALL({ groups: {} })), null);
  // Asked for by a flight that is gone and a card as well, it is the flight the card stands in.
  const found = scoreReading(tn, { viewer: GAN, asked: { round: 2, gid: 'g_gone', pid: 'u_gan' } });
  assert.deepEqual([found?.kind, found?.gid], ['flight', 'g_2_b']);
  // Asked for by a card alone, the same.
  const byCard = read(tn, cardOf(2, 'u_tem'), GAN);
  assert.deepEqual([byCard.kind, byCard.gid, byCard.rows.map(r => r.pid)], ['flight', 'g_2_b', ['u_gan', 'u_tem']]);
});

test('a reader with nothing to mark on the page', () => {
  const marks = (viewer: PageViewer) => { const p = page(OPEN(), SECOND, viewer); return [p.canEnter, p.rows.map(r => [r.you, r.editable, r.canMinus, r.canPlus])]; };
  // Энхжин plays in the other flight that round; a member who is not in the tournament; a guest of the app.
  for (const viewer of [ENKH, NOBODY, null]) assert.deepEqual(marks(viewer), [false, [[false, false, false, false], [false, false, false, false]]]);
  // Тэмүүлэн, in it: both rows, his own marked as his. Ганболд has a four on the tenth, Тэмүүлэн nothing.
  assert.deepEqual(marks(TEM), [true, [[false, true, true, true], [true, true, false, true]]]);
  // An official: both, and neither is theirs.
  assert.deepEqual(marks(ADMIN), [true, [[false, true, true, true], [false, true, false, true]]]);
  // What is read is the same whoever reads.
  const mine = page(OPEN(), SECOND, GAN);
  const theirs = page(OPEN(), SECOND, null);
  assert.deepEqual(theirs.rows.map(r => [r.place, r.thru, r.strokes, r.figure]), mine.rows.map(r => [r.place, r.thru, r.strokes, r.figure]));
  assert.deepEqual([theirs.leaders, theirs.board], [mine.leaders, mine.board]);
  // At fifteen strokes a marker can only go down.
  const most = OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: { ...card(1, 12), 10: 15 } } } });
  assert.deepEqual(page(most, SECOND, GAN).rows.map(r => [r.strokes, r.mark, r.canMinus, r.canPlus]), [[15, 'other', true, false], [null, null, false, true]]);
});

test('names: as the record holds them, and the key where it holds none', () => {
  const tn = OPEN({ name: '  UB Open  ', players: { p_guest: { name: '   ' } } });
  const p = page(tn, flightOf(1, 'g_1_b'), ENKH);
  assert.equal(p.name, 'UB Open');
  assert.deepEqual(p.rows.map(r => [r.name, r.spoken]), [['p_guest', 'p_guest, Байр T1, Нийт −3, Нүх F'], ['Энхжин Сараа', 'Энхжин Сараа, Та, Байр 4, Нийт +4, Нүх F']]);
  assert.equal(p.leaders, 'T1 p_guest −3 · T1 Тэмүүлэн Дорж −3 · 3 Ганболд Бат −1');
  assert.deepEqual(p.board.tables[0].rows[0], { key: ':p_guest', pos: 'T1', first: true, name: 'p_guest', here: true, out: false, total: { text: '−3', tone: 'under' }, thru: '9', spoken: 'Байр T1, p_guest, Энэ флайт, −3, Нүх 9' });
  assert.equal(p.summary?.rows[0].name, 'p_guest');
  // A tournament with no name: the sheets' second line is the round alone, and in one round there is none.
  const nameless = page(OPEN({ name: '' }), SECOND, GAN);
  assert.deepEqual([nameless.name, nameless.where, nameless.board.hint], ['', 'R2 · 2-р флайт', 'R2']);
  assert.equal(page(SCRAMBLE({ name: undefined }), flightOf(1, 'g1'), GAN).board.hint, '');
  // A pair, and a side of a match, whose name the record does not hold is known by its key (and stands first by it).
  const unnamed = (tn: Drawn): Drawn => { (tn.sp.players as Roster)[TEAM_B] = { ...(tn.sp.players as Roster)[TEAM_B], name: ' ' }; return tn; };
  assert.deepEqual(page(unnamed(FOURBALL()), flightOf(1, 'g1'), GAN).pairs.map(l => l.name), [TEAM_B, 'Ганболд / Тэмүүлэн']);
  const ahead = unnamed(TEAMS('foursome', { [TEAM_A]: { 1: card(1, 7) }, [TEAM_B]: { 1: card(-2, 7) } }, { spTeamRank: 'match' }));
  assert.deepEqual(page(ahead, flightOf(1, 'g1'), GAN).match, { status: `${TEAM_B} 2 UP`, sub: 'THRU 7 · Gross' });
  // A team whose member the roster has lost names those it holds.
  const short = SCRAMBLE();
  delete (short.sp.players as Roster).u_tem;
  assert.equal(page(short, flightOf(1, 'g1'), GAN).rows[0].sub, 'Ганболд Бат');
});

test('the phone’s place in the club’s list of devices: what is said, and whether the steppers work', () => {
  assert.deepEqual(deviceNote('ok'), { open: true, note: null });
  assert.deepEqual(deviceNote('ok', false), { open: true, note: null });
  assert.deepEqual(deviceNote('refused'), { open: false, note: { text: 'tnAccessDenied', action: 'tnAccessRetry', busy: false } });
  assert.deepEqual(deviceNote('unknown'), { open: false, note: { text: 'tsDeviceUnknown', action: 'tryAgain', busy: false } });
  // Being asked: closed meanwhile, and said only once it has taken a moment.
  assert.deepEqual(deviceNote(null), { open: false, note: { text: 'tsDeviceChecking', action: null, busy: true } });
  assert.deepEqual(deviceNote(null, true), { open: false, note: { text: 'tsDeviceChecking', action: null, busy: true } });
  assert.deepEqual(deviceNote(null, false), { open: false, note: null });
  // A refusal and a failure are said at once, whatever `said`.
  assert.deepEqual(deviceNote('refused', false).note?.text, 'tnAccessDenied');
  assert.deepEqual(deviceNote('unknown', false).note?.text, 'tsDeviceUnknown');
  // The words are there in both languages.
  for (const key of ['tnAccessDenied', 'tnAccessRetry', 'tsDeviceUnknown', 'tryAgain', 'tsDeviceChecking'] as const) {
    const mn = t(key);
    inEnglish(() => assert.notEqual(t(key), mn, key));
  }
});

test('the page in English', () => inEnglish(() => {
  const p = page(OPEN(), SECOND, GAN);
  assert.deepEqual([p.where, p.count, p.title, p.facts], ['R2 · Flight 2', '10 / 18', 'Hole 10', 'Par 4 · SI 18']);
  assert.deepEqual(p.band, { line: 'Tee time 09:10 · from hole 1', pace: '2:50', spoken: 'Tee time 09:10 · from hole 1 · 2:50' });
  assert.deepEqual(p.rows.map(r => [r.figure.label, r.place?.spoken, r.spoken]), [
    ['R2', 'POS 3, TOT −1', 'Ганболд Бат, You, POS 3, TOT −1, THRU 12/18'],
    ['R2', 'POS T1, TOT −3', 'Тэмүүлэн Дорж, POS T1, TOT −3, THRU 9/18'],
  ]);
  assert.equal(p.marker, 'Markers: the flight\'s players');
  assert.deepEqual(p.board.columns, { pos: 'POS', who: 'PLAYER', total: 'TOT', thru: 'THRU' });
  assert.equal(p.board.tables[0].rows[1].spoken, 'POS T1, Тэмүүлэн Дорж, This flight, −3, THRU 9');
  assert.equal(page(OPEN(), SECOND, GAN, { moves: new Map([['u_gan', 2], ['u_tem', -1]]) }).rows.map(r => r.place?.spoken).join(' | '), 'POS 3, TOT −1, up 2 | POS T1, TOT −3, down 1');
  assert.equal(page(OPEN({ groups: {} }), cardOf(2, 'u_gan'), GAN).marker, 'Marker: the player');
  assert.deepEqual(page(OPEN({ spDivisions: 'gender' }), SECOND, GAN).board.tables.map(b => b.heading), ['Male · 3', 'Female · 1']);
  // One round: the figure is the total.
  assert.deepEqual(page(SCRAMBLE(), flightOf(1, 'g1'), GAN).rows.map(r => r.figure.label), ['TOT', 'TOT']);
  // Points.
  const pts = page(PAIR({ spScoring: 'stableford', scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(1) } } }), flightOf(1, 'g1'), GAN);
  assert.deepEqual([pts.rows[0].figure, pts.rows[0].place?.spoken, pts.board.columns.total, pts.summary?.rows[0].unit], [{ label: 'pts', text: '38', under: false }, 'POS 1, pts 38', 'pts', 'pts']);
  // A match.
  const match = (scores: Record<string, unknown>, hcps: [number, number] | null = null) => page(TEAMS('foursome', scores, { spTeamRank: 'match', hcps }), flightOf(1, 'g1'), GAN).match;
  assert.deepEqual(match(SEVEN(), [4, 10]), { status: 'Ганболд / Тэмүүлэн 1 UP', sub: 'THRU 7 · Энхжин / А +6 str.' });
  assert.deepEqual(match({ [TEAM_A]: { 1: card(0) }, [TEAM_B]: { 1: card(0) } }), { status: 'Halved', sub: 'Final · Gross' });
  assert.equal(page(FOURBALL(), flightOf(1, 'g1'), GAN).pairs[0].text, '−1 · Net −6 · 6/18');
}));

test('the hole on the course’s map: the tournament’s course, or its venue; none for a course with no map, nor for nobody', () => {
  const tn = OPEN();
  assert.deepEqual(holeMap(tn, GAN, 14), { flat: 'https://course.ubgolf.club/?hole=14&view=2d', terrain: 'https://course.ubgolf.club/?hole=14&view=3d' });
  // A record that names the course only as its venue is read as its pars are.
  assert.equal(holeMap({ ...tn, course: undefined }, GAN, 3)?.flat, 'https://course.ubgolf.club/?hole=3&view=2d');
  // Another mapped course is named to the same map by its key.
  assert.deepEqual(holeMap({ ...tn, course: 'forestlegacy', venue: 'Forest City Legacy Golf Course' }, GAN, 3), {
    flat: 'https://course.ubgolf.club/?course=forestlegacy&hole=3&view=2d', terrain: 'https://course.ubgolf.club/?course=forestlegacy&hole=3&view=3d',
  });
  // Another course has no map; a hole the map cannot name; nobody signed in; no hole at all.
  assert.equal(holeMap({ ...tn, course: 'chinggis', venue: 'Chinggis Khaan Golf Course' }, GAN, 3), null);
  assert.equal(holeMap(tn, GAN, 19), null);
  assert.equal(holeMap(tn, null, 3), null);
  assert.equal(holeMap(tn, GAN, null), null);
  // The page carries it for the hole it shows.
  assert.equal(page(tn, SECOND, GAN, { hole: 4 }).map?.terrain, 'https://course.ubgolf.club/?hole=4&view=3d');
});
