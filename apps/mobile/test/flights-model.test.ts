import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import { spFlightCards } from '@ubgolf/core/strokeplay';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  SOON_SHOWN, flightAsk, flightOver, flightPage, flightRoute, flightsTab,
  type FlightItem, type FlightPage, type FlightsTab,
} from '../src/play/flights-model.ts';
import type { PageViewer } from '../src/play/tournament-model.ts';

// The members who look at the tab.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };
const ADMIN = { ...NOBODY, role: 'admin' };

// Score entry in the app (10), opened by a flight.
const entry = (id: string, round: number, gid: string) => ({ pathname: '/tournament-score/[id]', params: { id, round: String(round), gid } });

// A card on Sky Resort: par on every hole as far as `upto`, the first |toPar|
// holes one stroke under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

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
// The first round is in and the second is on the course: Ганболд is one over
// after twelve, Тэмүүлэн and the guest level after nine, Энхжин not out yet.
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) },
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

// One round, `flights` flights of three; Ганболд stands in the last of them.
function DAY(flights: number, scores: Record<string, unknown> = {}): Drawn {
  const players: Roster = {};
  const groups: Draw = { 1: {} };
  for (let n = 1; n <= flights; n++) {
    const g = { number: n, teeTime: `08:${String(n * 10).padStart(2, '0')}`, players: {} as Record<string, boolean> };
    for (const k of ['a', 'b', 'c']) {
      const id = n === flights && k === 'a' ? 'u_gan' : `u_${n}${k}`;
      players[id] = { name: id === 'u_gan' ? 'Ганболд Бат' : `Player ${n}${k.toUpperCase()}`, userId: id, hcp: 10 };
      g.players[id] = true;
    }
    groups[1][`g${n}`] = g;
  }
  return draw({
    id: 'tn_day', name: 'Captain’s Day', format: 'stroke', course: 'sky', par: 72, rounds: 1, startDate: '2026-08-21',
    sp: { players, scores },
  }, groups);
}

// Teams of two. A scramble's team plays one ball; a fourball's members each play their own.
const TEAMS = (format: string, scores: Record<string, unknown>): Drawn => draw({
  id: 'tn_team', name: 'Team Day', format, course: 'sky', par: 72, rounds: 1, spTeamSize: 2, startDate: '2026-07-11',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_enkh+u_a': { kind: 'team', name: 'Энхжин / А', members: { u_enkh: true, u_a: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_a: { name: 'А А', userId: 'u_a', hcp: 10 },
    },
    scores,
  },
}, { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true, 'u_enkh+u_a': true } } } });
const SCRAMBLE = () => TEAMS('scramble', { 'u_gan+u_tem': { 1: card(-2, 7) }, 'u_enkh+u_a': { 1: card(1, 7) } });
const FOURBALL = () => TEAMS('fourball', { u_gan: { 1: card(-1, 6) }, u_tem: { 1: card(2, 6) }, u_enkh: { 1: card(0, 5) }, u_a: { 1: card(1, 5) } });

const tab = (tn: Tournament, viewer: PageViewer = null, lang: 'mn' | 'en' = 'mn'): FlightsTab => flightsTab(tn, { viewer, t, lang });
// A card's page in the app, as a line of a flight's totals leads to it: on the flight's round.
const cardOf = (id: string, pid: string, round: number) => ({ pathname: '/play/card/[id]', params: { id, pid, round: String(round) } });
const page = (tn: Tournament, round: number, gid: string, viewer: PageViewer = null, lang: 'mn' | 'en' = 'mn'): FlightPage => {
  const p = flightPage(tn, { viewer, round, gid, t, lang });
  assert.ok(p, `a page for ${round}:${gid}`);
  return p;
};
const all = (f: FlightsTab): FlightItem[] => f.shelves.flatMap(s => s.rounds).flatMap(r => r.flights);
/** A card's rows as plain words: the name, the score with its word, how far round. */
const rows = (f: FlightItem) => f.rows.map(r => [r.name, r.score ? [r.score.text, r.score.unit].filter(Boolean).join(' ') : null, r.thru]);
const inEnglish = (check: () => void) => {
  setLang('en');
  try { check(); } finally { setLang('mn'); }
};

// ---- The tab ----

test('the tab while a round is played: the flights on the course, then the round that is in, folded away', () => {
  const f = tab(OPEN(), GAN);
  assert.deepEqual(f.shelves.map(s => [s.state, s.mark, s.count, s.side, s.rest]), [
    ['LIVE', 'Шууд', '2 флайт', 'R2 · 8-р сарын 22', null],
    ['COMPLETED', 'Дууссан', '2 флайт', null, null],
  ]);
  // The shelf's head says the round; the round has no line of its own, and stands open.
  assert.deepEqual(f.shelves[0].rounds.map(r => [r.key, r.round, r.label, r.fold, r.flights.map(x => x.gid)]), [
    ['LIVE:2', 2, null, null, ['g_2_b', 'g_2_a']],
  ]);
  // The round that is in: behind one row that says which round and how many flights.
  assert.deepEqual(f.shelves[1].rounds.map(r => [r.key, r.round, r.label, r.fold, r.flights.map(x => x.gid)]), [
    ['COMPLETED:1', 1, 'R1 · 8-р сарын 21', '2 флайт', ['g_1_a', 'g_1_b']],
  ]);
});

test('a flight on the course: its number, its tee time, where it starts, and how each card stands', () => {
  const [mine, other] = all(tab(OPEN(), GAN));
  assert.deepEqual(
    [mine.key, mine.round, mine.gid, mine.title, mine.teeTime, mine.from, mine.mine],
    ['2:g_2_b', 2, 'g_2_b', '2-р флайт', '09:10', '1-р нүхнээс', true],
  );
  assert.deepEqual(mine.rows, [
    { key: 'player:u_gan', name: 'Ганболд Бат', quiet: false, out: false, score: { text: '+1', tone: 'over', unit: null }, thru: '12 нүх' },
    { key: 'player:u_tem', name: 'Тэмүүлэн Дорж', quiet: false, out: false, score: { text: 'E', tone: 'even', unit: null }, thru: '9 нүх' },
  ]);
  assert.deepEqual(mine.route, { pathname: '/play/flight/[id]', params: { id: 'tn_open', round: '2', gid: 'g_2_b' } });
  assert.deepEqual(mine.enter, entry('tn_open', 2, 'g_2_b'));
  assert.equal(mine.spoken, '2-р флайт, Таных, 09:10, 1-р нүхнээс. Ганболд Бат, +1, 12 нүх. Тэмүүлэн Дорж, E, 9 нүх');

  assert.deepEqual([other.title, other.teeTime, other.from, other.mine, other.enter], ['1-р флайт', '09:00', '10-р нүхнээс', false, null]);
  // One who has not teed off yet has a dash, and nothing after it.
  assert.deepEqual(rows(other), [['John Smith', 'E', '9 нүх'], ['Энхжин Сараа', '–', null]]);
  assert.deepEqual(other.rows[1].score, { text: '–', tone: 'none', unit: null });
  assert.equal(other.spoken, '1-р флайт, 09:00, 10-р нүхнээс. John Smith, E, 9 нүх. Энхжин Сараа, –');
});

test('under par is written golf’s way, and a card that is in on a flight still out says F', () => {
  const tn = OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2), 2: card(-4) } } });
  const [mine] = all(tab(tn, GAN));
  assert.deepEqual(mine.rows[0].score, { text: '−4', tone: 'under', unit: null });
  assert.equal(mine.rows[0].thru, 'F');
  assert.equal(mine.rows[1].thru, '9 нүх');
});

test('a finished flight’s rows have their scores and nothing after them', () => {
  const done = tab(OPEN(), GAN).shelves[1].rounds[0].flights;
  assert.deepEqual(done.map(f => [f.title, f.mine, f.enter, rows(f)]), [
    ['1-р флайт', true, null, [['Ганболд Бат', '−2', null], ['Тэмүүлэн Дорж', '−3', null]]],
    ['2-р флайт', false, null, [['John Smith', '−3', null], ['Энхжин Сараа', '+4', null]]],
  ]);
});

test('before anybody is out: one shelf, each round under its own line, the names alone', () => {
  const f = tab(OPEN({ scores: {} }), ENKH);
  assert.deepEqual(f.shelves.map(s => [s.state, s.mark, s.count, s.side, s.rest]), [['UPCOMING', 'Удахгүй', '4 флайт', null, null]]);
  assert.deepEqual(f.shelves[0].rounds.map(r => [r.label, r.fold, r.flights.map(x => [x.gid, x.mine])]), [
    ['R1 · 8-р сарын 21', null, [['g_1_b', true], ['g_1_a', false]]],
    ['R2 · 8-р сарын 22', null, [['g_2_a', true], ['g_2_b', false]]],
  ]);
  const [first] = all(f);
  assert.deepEqual(first.rows, [
    { key: 'player:p_guest', name: 'John Smith', quiet: false, out: false, score: null, thru: null },
    { key: 'player:u_enkh', name: 'Энхжин Сараа', quiet: false, out: false, score: null, thru: null },
  ]);
  assert.equal(first.spoken, '2-р флайт, Таных, 08:10. John Smith. Энхжин Сараа');
  // Her own flight is hers to enter, though it has not teed off: V1's tab does not wait for the tee time.
  assert.deepEqual(first.enter, entry('tn_open', 1, 'g_1_b'));
});

test('when every card is in: each round folded, under one shelf', () => {
  const f = tab(OPEN({ scores: ALL_IN() }), GAN);
  assert.deepEqual(f.shelves.map(s => [s.state, s.count, s.side, s.rest]), [['COMPLETED', '4 флайт', null, null]]);
  assert.deepEqual(f.shelves[0].rounds.map(r => [r.label, r.fold, r.flights.length]), [
    ['R1 · 8-р сарын 21', '2 флайт', 2],
    ['R2 · 8-р сарын 22', '2 флайт', 2],
  ]);
  assert.ok(all(f).every(x => x.enter === null), 'a finished flight is nobody’s to enter');
  assert.ok(all(tab(OPEN({ scores: ALL_IN() }), ADMIN)).every(x => x.enter === null));
});

test('a round that is in is not folded away when it is all the tab has', () => {
  // Two rounds, only the first drawn, every card of it in.
  const first = tab(OPEN({ scores: { ...ON_COURSE(), u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, p_guest: { 1: card(-3) } }, groups: { 1: TWO()[1] } }), GAN);
  assert.deepEqual(first.shelves.map(s => [s.state, s.count, s.side]), [['COMPLETED', '2 флайт', 'R1 · 8-р сарын 21']]);
  assert.deepEqual(first.shelves[0].rounds.map(r => [r.label, r.fold, r.flights.length]), [[null, null, 2]]);
  // A tournament of one round, over.
  const scores = Object.fromEntries(['u_1a', 'u_1b', 'u_1c', 'u_gan', 'u_2b', 'u_2c'].map(id => [id, { 1: card(0) }]));
  const day = tab(DAY(2, scores), GAN);
  assert.deepEqual(day.shelves.map(s => [s.state, s.count, s.side]), [['COMPLETED', '2 флайт', null]]);
  assert.deepEqual(day.shelves[0].rounds.map(r => [r.label, r.fold, r.flights.map(x => x.gid)]), [[null, null, ['g2', 'g1']]]);
});

test('a tournament of one round has no line for the round', () => {
  const f = tab(DAY(2, { u_1a: { 1: card(0, 4) } }), null);
  assert.deepEqual(f.shelves.map(s => [s.state, s.count, s.side, s.rounds.map(r => [r.label, r.fold])]), [
    ['LIVE', '1 флайт', null, [[null, null]]],
    ['UPCOMING', '1 флайт', null, [[null, null]]],
  ]);
});

test('a finished round stays folded while another round is on the tab, and stands open while one flight of it is out', () => {
  // The first round's second flight is still out: its finished flight stands open, under the shelf's own head.
  const late = tab(OPEN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } }), null);
  assert.deepEqual(late.shelves.map(s => [s.state, s.side, s.rounds.map(r => [r.round, r.label, r.fold])]), [
    ['LIVE', 'R1 · 8-р сарын 21', [[1, null, null]]],
    ['UPCOMING', 'R2 · 8-р сарын 22', [[2, null, null]]],
    ['COMPLETED', 'R1 · 8-р сарын 21', [[1, null, null]]],
  ]);
  // The first round in, the second not begun: the first is folded.
  const between = tab(OPEN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } } }), null);
  assert.deepEqual(between.shelves.map(s => [s.state, s.side, s.rounds.map(r => [r.round, r.label, r.fold])]), [
    ['UPCOMING', 'R2 · 8-р сарын 22', [[2, null, null]]],
    ['COMPLETED', null, [[1, 'R1 · 8-р сарын 21', '2 флайт']]],
  ]);
});

test('of the flights still to tee off the first three of a round are shown, the member’s own leading, and a row leads to the draw for the rest', () => {
  assert.equal(SOON_SHOWN, 3);
  const five = tab(DAY(5), GAN);
  assert.deepEqual(five.shelves.map(s => [s.state, s.count, s.rest, s.restRound]), [['UPCOMING', '5 флайт', 'Бусад 2 флайт · Хуваарь', 1]]);
  assert.deepEqual(all(five).map(x => [x.gid, x.mine]), [['g5', true], ['g1', false], ['g2', false]]);
  // Somebody who is not playing sees the first three of the draw.
  assert.deepEqual(all(tab(DAY(5), NOBODY)).map(x => x.gid), ['g1', 'g2', 'g3']);
  assert.equal(tab(DAY(4), null).shelves[0].rest, 'Бусад 1 флайт · Хуваарь');
  assert.equal(tab(DAY(3), null).shelves[0].rest, null);
  assert.equal(tab(DAY(3), null).shelves[0].restRound, null);
  // Each round has its three: the rest is counted over the shelf.
  const groups: Draw = { 1: {}, 2: {} };
  for (const round of ['1', '2']) {
    for (let n = 1; n <= 5; n++) groups[round][`g_${round}_${n}`] = { number: n, teeTime: `0${7 + n}:00`, players: { [n === 5 ? 'u_gan' : `u_x${n}`]: true } };
  }
  const players: Roster = Object.fromEntries([1, 2, 3, 4].map(n => [`u_x${n}`, { name: `Player ${n}` }]));
  const two = tab(OPEN({ scores: {}, players, groups }), GAN);
  assert.deepEqual(two.shelves.map(s => [s.count, s.rest, s.restRound, s.rounds.map(r => r.flights.map(x => x.gid))]), [
    ['10 флайт', 'Бусад 4 флайт · Хуваарь', 1, [['g_1_5', 'g_1_1', 'g_1_2'], ['g_2_5', 'g_2_1', 'g_2_2']]],
  ]);
  // The row opens the draw at the first round that has flights it does not show: here the first round's are all out, and the second's wait.
  const scores = Object.fromEntries(['u_x1', 'u_x2', 'u_x3', 'u_x4', 'u_gan'].map(id => [id, { 1: card(0, 3) }]));
  const second = tab(OPEN({ scores, players, groups }), GAN);
  assert.deepEqual(second.shelves.map(s => [s.state, s.count, s.rest, s.restRound]), [
    ['LIVE', '5 флайт', null, null],
    ['UPCOMING', '5 флайт', 'Бусад 2 флайт · Хуваарь', 2],
  ]);
});

test('the flights on the course and the finished ones are all shown, however many', () => {
  const ids = [1, 2, 3, 4, 5].flatMap(n => ['a', 'b', 'c'].map(k => (n === 5 && k === 'a' ? 'u_gan' : `u_${n}${k}`)));
  const out = tab(DAY(5, Object.fromEntries(ids.map(id => [id, { 1: card(0, 3) }]))), null);
  assert.deepEqual(out.shelves.map(s => [s.state, s.count, s.rest, all({ shelves: [s] }).length]), [['LIVE', '5 флайт', null, 5]]);
  const done = tab(DAY(5, Object.fromEntries(ids.map(id => [id, { 1: card(0) }]))), null);
  assert.deepEqual(done.shelves.map(s => [s.state, s.count, s.rest, all({ shelves: [s] }).length]), [['COMPLETED', '5 флайт', null, 5]]);
});

test('Stableford: a row says its points, with their word', () => {
  const tn = OPEN({ spScoring: 'stableford' });
  const [mine, other] = all(tab(tn, GAN));
  const core = (spFlightCards(tn) as { gid: string; round: number; rows: { pid: string; points: number }[] }[]).find(c => c.round === 2 && c.gid === 'g_2_b')!;
  const points = Object.fromEntries(core.rows.map(r => [r.pid, r.points]));
  assert.ok(points.u_gan > 12 && points.u_tem > 9, 'the stand-ins have points to show');
  assert.deepEqual(mine.rows.map(r => [r.name, r.score, r.thru]), [
    ['Ганболд Бат', { text: String(points.u_gan), tone: 'over', unit: 'оноо' }, '12 нүх'],
    ['Тэмүүлэн Дорж', { text: String(points.u_tem), tone: 'over', unit: 'оноо' }, '9 нүх'],
  ]);
  assert.match(mine.spoken, new RegExp(`Ганболд Бат, ${points.u_gan} оноо, 12 нүх`));
  // No hole, no points and no word for them.
  assert.deepEqual(other.rows[1].score, { text: '–', tone: 'none', unit: null });
});

test('on a course with no par for each hole a row shows its strokes, whatever the tournament is scored in', () => {
  for (const spScoring of [undefined, 'stableford']) {
    const [mine] = all(tab(OPEN({ course: '', venue: 'Somewhere Else', spScoring }), GAN));
    assert.deepEqual(rows(mine), [['Ганболд Бат', '50', '12 нүх'], ['Тэмүүлэн Дорж', '36', '9 нүх']], String(spScoring));
    assert.deepEqual(mine.rows[0].score, { text: '50', tone: 'over', unit: null });
  }
});

test('one who left the tournament says so where the holes would be, and is drawn quiet', () => {
  const left = (status: unknown) => OPEN({ players: { u_tem: { ...FIELD().u_tem, status } } });
  const [mine] = all(tab(left('WD'), GAN));
  assert.deepEqual(mine.rows.map(r => [r.name, r.out, r.score?.text, r.thru]), [
    ['Ганболд Бат', false, '+1', '12 нүх'],
    ['Тэмүүлэн Дорж', true, 'E', 'WD'],
  ]);
  assert.equal(all(tab(left(' dq '), GAN))[0].rows[1].thru, 'DQ', 'as V1’s board writes a status');
  // What is no leaving — a cut, a note — changes nothing.
  for (const status of ['CUT', 'late', '', null]) assert.deepEqual(rows(all(tab(left(status), GAN))[0])[1], ['Тэмүүлэн Дорж', 'E', '9 нүх'], String(status));
  // It is said whatever the flight is doing: before it is out, beside a name alone; after it is in, beside a score that is no whole round's.
  const before = all(tab(OPEN({ scores: {}, players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } }), GAN))[0];
  assert.deepEqual(before.rows.map(r => [r.name, r.out, r.score, r.thru]), [['Ганболд Бат', false, null, null], ['Тэмүүлэн Дорж', true, null, 'WD']]);
  const after = all(tab(OPEN({ scores: { ...ALL_IN(), u_tem: { 1: card(-3), 2: card(1, 4) } }, players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } }), GAN))
    .find(f => f.key === '2:g_2_b');
  assert.ok(after);
  assert.deepEqual(after.rows.map(r => [r.name, r.out, r.score?.text, r.thru]), [['Ганболд Бат', false, '−3', null], ['Тэмүүлэн Дорж', true, '+1', 'WD']]);
});

test('a flight does not wait for one who has left: it is finished once the others are in (V1’s tab keeps it on the course)', () => {
  const walkedOff = { u_gan: { ...FIELD().u_gan, status: 'WD' } };
  const tn = OPEN({
    scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) }, p_guest: { 1: card(-3) } },
    players: walkedOff,
    groups: { 1: TWO()[1] },
  });
  const f = tab(tn, ADMIN);
  assert.deepEqual(f.shelves.map(s => [s.state, s.count]), [['COMPLETED', '2 флайт']]);
  assert.deepEqual(rows(all(f)[0]), [['Ганболд Бат', '−2', 'WD'], ['Тэмүүлэн Дорж', '−3', null]]);
  assert.deepEqual(all(f).map(x => x.enter), [null, null], 'nobody goes on to enter a finished flight’s strokes');
  const done = page(tn, 1, 'g_1_a', ADMIN);
  assert.deepEqual([done.state, done.mark, done.enter], ['COMPLETED', 'Дууссан', null]);
  assert.deepEqual(done.totals.map(r => [r.name, r.out, r.total.text, r.thru, r.gross]), [
    ['Ганболд Бат', true, '−2', 'WD', '34'],
    ['Тэмүүлэн Дорж', false, '−3', 'F', '69'],
  ]);
  assert.deepEqual(done.tables.map(x => x.current), [null, null]);
  // While the other is still out, the flight is on the hole that card is at, not where the one who left stopped.
  const out = OPEN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3, 12) } }, players: walkedOff, groups: { 1: TWO()[1] } });
  assert.deepEqual(tab(out, null).shelves.map(s => [s.state, s.count]), [['LIVE', '1 флайт'], ['UPCOMING', '1 флайт']]);
  assert.deepEqual(rows(all(tab(out, null))[0]), [['Ганболд Бат', '−2', 'WD'], ['Тэмүүлэн Дорж', '−3', '12 нүх']]);
  assert.deepEqual(page(out, 1, 'g_1_a').tables.map(x => x.current), [null, 13]);
});

test('a scramble’s rows are its teams; a fourball’s are its members, each pair’s better ball quiet under them', () => {
  const [scramble] = all(tab(SCRAMBLE(), GAN));
  assert.deepEqual(scramble.rows.map(r => [r.key, r.name, r.quiet, r.score?.text, r.thru]), [
    ['team:u_gan+u_tem', 'Ганболд / Тэмүүлэн', false, '−2', '7 нүх'],
    ['team:u_enkh+u_a', 'Энхжин / А', false, '+1', '7 нүх'],
  ]);
  assert.equal(scramble.mine, true, 'a team’s member stands in the team’s flight');
  assert.deepEqual(scramble.enter, entry('tn_team', 1, 'g1'));
  const [fourball] = all(tab(FOURBALL(), ENKH));
  assert.deepEqual(fourball.rows.map(r => [r.key, r.name, r.quiet, r.score?.text, r.thru]), [
    ['player:u_gan', 'Ганболд Бат', false, '−1', '6 нүх'],
    ['player:u_tem', 'Тэмүүлэн Дорж', false, '+2', '6 нүх'],
    ['pair:u_gan+u_tem', 'Ганболд / Тэмүүлэн', true, '−1', '6 нүх'],
    ['player:u_enkh', 'Энхжин Сараа', false, 'E', '5 нүх'],
    ['player:u_a', 'А А', false, '+1', '5 нүх'],
    ['pair:u_enkh+u_a', 'Энхжин / А', true, 'E', '5 нүх'],
  ]);
  assert.equal(fourball.mine, true);
});

test('who may go on to enter a flight’s strokes: an official any flight still open, a member their own, nobody else', () => {
  const tn = OPEN({ scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4, 14) } } });
  const may = (viewer: PageViewer) => all(tab(tn, viewer)).flatMap(x => (x.enter ? [x.enter] : []))
    .map(r => `${r.pathname} ${r.params.id}/${r.params.round}/${r.params.gid}`).sort();
  const to = '/tournament-score/[id] tn_open';
  assert.deepEqual(may(null), []);
  assert.deepEqual(may(NOBODY), []);
  assert.deepEqual(may(GAN), [`${to}/2/g_2_b`]);
  assert.deepEqual(may(ENKH), [`${to}/1/g_1_b`, `${to}/2/g_2_a`]);
  assert.deepEqual(may(ADMIN), [`${to}/1/g_1_b`, `${to}/2/g_2_a`, `${to}/2/g_2_b`]);
  assert.deepEqual(may({ ...NOBODY, role: 'marshal' }), may(ADMIN));
  assert.deepEqual(may({ ...TEM, role: 'member' }), [`${to}/2/g_2_b`]);
});

test('a flight whose key cannot stand in an address of V1’s still has its page and its score entry in the app — and no sheet to print', () => {
  const tn = OPEN({ scores: {}, groups: { 1: { 'g 1/x': { number: 1, teeTime: '08:00', players: { u_gan: true } }, g_ok: { number: 2, players: { u_tem: true } } } } });
  const [odd, ok] = all(tab(tn, ADMIN));
  assert.deepEqual([odd.gid, odd.enter, odd.route?.params], ['g 1/x', entry('tn_open', 1, 'g 1/x'), { id: 'tn_open', round: '1', gid: 'g 1/x' }]);
  assert.deepEqual(ok.enter, entry('tn_open', 1, 'g_ok'));
  // The sheet to print is V1's page: it has an address only for a key that can stand in one.
  assert.equal(page(tn, 1, 'g 1/x', ADMIN).printPath, null);
  assert.equal(page(tn, 1, 'g_ok', ADMIN).printPath, '/spsheet/tn_open/1/g_ok');
  // A tournament whose own id could lead elsewhere has neither.
  const bad = all(tab({ ...tn, id: 'a/b' }, ADMIN));
  assert.deepEqual(bad.map(x => [x.route, x.enter]), [[null, null], [null, null]]);
});

test('a draw mended by hand: a flight with no number, no time, nobody in it', () => {
  const tn = OPEN({ scores: {}, groups: { 1: {
    g_bare: { players: { u_tem: true } },
    g_empty: { number: 3, teeTime: '08:20' },
    g_word: { number: 'A', teeTime: '08:30', startHole: 10, players: { u_enkh: true, u_gone: true } },
  } } });
  assert.deepEqual(all(tab(tn, null)).map(x => [x.gid, x.title, x.teeTime, x.from, x.rows.map(r => r.name), x.spoken]), [
    ['g_bare', 'Флайт', '', null, ['Тэмүүлэн Дорж'], 'Флайт. Тэмүүлэн Дорж'],
    ['g_word', 'A-р флайт', '08:30', '10-р нүхнээс', ['Энхжин Сараа'], 'A-р флайт, 08:30, 10-р нүхнээс. Энхжин Сараа'],
    ['g_empty', '3-р флайт', '08:20', null, [], '3-р флайт, 08:20'],
  ]);
});

test('no flights: nothing drawn, a draw taken away, flights left under a round the tournament no longer has, match play', () => {
  assert.deepEqual(tab({ id: 'tn_x', format: 'stroke', sp: { players: FIELD() } }, GAN), { shelves: [] });
  assert.deepEqual(tab(OPEN({ groups: { 1: {} } }), GAN), { shelves: [] });
  assert.deepEqual(tab(OPEN({ rounds: 1, groups: { 2: TWO()[2] } }), GAN), { shelves: [] });
  assert.deepEqual(tab({ ...OPEN(), format: 'match' }, GAN), { shelves: [] });
  assert.deepEqual(tab({ id: 'tn_bare' }, null), { shelves: [] });
});

test('the tab in English', () => inEnglish(() => {
  const f = tab(OPEN(), GAN, 'en');
  assert.deepEqual(f.shelves.map(s => [s.mark, s.count, s.side]), [['Live', '2 flights', 'R2 · Aug 22'], ['Finished', '2 flights', null]]);
  assert.deepEqual(f.shelves[1].rounds.map(r => [r.label, r.fold]), [['R1 · Aug 21', '2 flights']]);
  const [mine] = all(f);
  assert.deepEqual([mine.title, mine.from, rows(mine)], ['Flight 2', 'from hole 1', [['Ганболд Бат', '+1', 'thru 12'], ['Тэмүүлэн Дорж', 'E', 'thru 9']]]);
  assert.equal(mine.spoken, 'Flight 2, Yours, 09:10, from hole 1. Ганболд Бат, +1, thru 12. Тэмүүлэн Дорж, E, thru 9');
  assert.deepEqual(tab(DAY(4), null, 'en').shelves.map(s => [s.mark, s.count, s.rest]), [['Upcoming', '4 flights', '1 more flight · Schedule']]);
  assert.equal(tab(DAY(5), null, 'en').shelves[0].rest, '2 more flights · Schedule');
  assert.equal(tab(DAY(2, { u_1a: { 1: card(0, 4) } }), null, 'en').shelves[0].count, '1 flight');
  const pts = all(tab(OPEN({ spScoring: 'stableford' }), GAN, 'en'))[0];
  assert.equal(pts.rows[0].score?.unit, 'pts');
}));

// ---- One flight's page ----

test('a flight’s page while it is on the course: the head, a line of totals for each card, the two nines', () => {
  const p = page(OPEN(), 2, 'g_2_b', GAN);
  assert.deepEqual(
    [p.tournamentId, p.title, p.name, p.state, p.mark, p.mine, p.line, p.enter, p.printPath, p.legend],
    ['tn_open', '2-р флайт', 'UB Open', 'LIVE', 'Шууд', true, 'R2 · 8-р сарын 22 · 09:10 · 1-р нүхнээс', entry('tn_open', 2, 'g_2_b'), '/spsheet/tn_open/2/g_2_b', true],
  );
  assert.deepEqual(p.columns, { who: 'Тоглогч', total: 'Нийт', thru: 'Нүх', gross: 'Gross' });
  assert.deepEqual(p.totals, [
    {
      key: 'player:u_gan', name: 'Ганболд Бат', you: true, quiet: false, out: false, card: cardOf('tn_open', 'u_gan', 2),
      total: { text: '+1', tone: 'over' }, thru: '12', gross: '50', spoken: 'Ганболд Бат, Та, Нийт +1, Нүх 12, Gross 50',
    },
    {
      key: 'player:u_tem', name: 'Тэмүүлэн Дорж', you: false, quiet: false, out: false, card: cardOf('tn_open', 'u_tem', 2),
      total: { text: 'E', tone: 'even' }, thru: '9', gross: '36', spoken: 'Тэмүүлэн Дорж, Нийт E, Нүх 9, Gross 36',
    },
  ]);
  const [front, back] = p.tables;
  assert.deepEqual(
    [front.key, front.title, front.sum, front.holes, front.pars, front.parTotal, front.si, front.current],
    ['front', 'Эхний 9 · OUT', 'OUT', [1, 2, 3, 4, 5, 6, 7, 8, 9], [5, 4, 4, 3, 5, 4, 4, 3, 4], 36, null, null],
  );
  assert.deepEqual(
    [back.key, back.title, back.sum, back.holes, back.pars, back.parTotal, back.si, back.current],
    ['back', 'Сүүлийн 9 · IN', 'IN', [10, 11, 12, 13, 14, 15, 16, 17, 18], [4, 4, 5, 3, 4, 4, 4, 3, 5], 36, null, 10],
  );
  assert.deepEqual(front.rows.map(r => [r.id, r.name, r.you, r.quiet, r.cells.map(c => c.strokes), r.total]), [
    ['player:u_gan', 'Ганболд Бат', true, false, [6, 4, 4, 3, 5, 4, 4, 3, 4], 37],
    ['player:u_tem', 'Тэмүүлэн Дорж', false, false, [5, 4, 4, 3, 5, 4, 4, 3, 4], 36],
  ]);
  assert.deepEqual(front.rows[0].cells.slice(0, 2), [{ strokes: 6, mark: 'bogey' }, { strokes: 4, mark: 'par' }]);
  assert.deepEqual(back.rows.map(r => [r.cells.map(c => c.strokes), r.total]), [
    [[4, 4, 5, null, null, null, null, null, null], 13],
    [[null, null, null, null, null, null, null, null, null], null],
  ]);
  assert.deepEqual(back.rows[0].cells[3], { strokes: null, mark: null });
});

test('the marks of a hole against par: a double bogey or worse is the card’s «other»', () => {
  const holes = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 7, 6: 8 };   // on par 5, 4, 4, 3, 5, 4
  const p = page(OPEN({ scores: { u_gan: { 2: holes } } }), 2, 'g_2_b', GAN);
  assert.deepEqual(p.tables[0].rows[0].cells.slice(0, 7).map(c => c.mark), ['eagle', 'birdie', 'par', 'bogey', 'other', 'other', null]);
});

test('a finished flight’s page: nobody’s to enter, no hole marked, every card at F', () => {
  const p = page(OPEN(), 1, 'g_1_a', GAN);
  assert.deepEqual([p.title, p.state, p.mark, p.mine, p.line, p.enter, p.printPath], ['1-р флайт', 'COMPLETED', 'Дууссан', true, 'R1 · 8-р сарын 21 · 08:00', null, '/spsheet/tn_open/1/g_1_a']);
  assert.equal(page(OPEN(), 1, 'g_1_a', ADMIN).enter, null);
  assert.deepEqual(p.totals.map(r => [r.name, r.total, r.thru, r.gross]), [
    ['Ганболд Бат', { text: '−2', tone: 'under' }, 'F', '70'],
    ['Тэмүүлэн Дорж', { text: '−3', tone: 'under' }, 'F', '69'],
  ]);
  assert.deepEqual(p.tables.map(x => x.current), [null, null]);
  assert.deepEqual(p.tables.map(x => x.rows.map(r => r.total)), [[34, 33], [36, 36]]);
});

test('a flight still to tee off: dashes for totals, no legend, and an official may go on to enter', () => {
  const tn = OPEN({ scores: {} });
  const p = page(tn, 1, 'g_1_b', NOBODY);
  assert.deepEqual([p.state, p.mark, p.mine, p.enter, p.legend], ['UPCOMING', 'Удахгүй', false, null, false]);
  assert.deepEqual(p.totals.map(r => [r.name, r.total, r.thru, r.gross, r.spoken]), [
    ['John Smith', { text: '–', tone: 'none' }, '–', '–', 'John Smith, Нийт –, Нүх –, Gross –'],
    ['Энхжин Сараа', { text: '–', tone: 'none' }, '–', '–', 'Энхжин Сараа, Нийт –, Нүх –, Gross –'],
  ]);
  assert.deepEqual(p.tables.map(x => [x.current, x.rows.map(r => r.total)]), [[null, [null, null]], [null, [null, null]]]);
  assert.deepEqual(page(tn, 1, 'g_1_b', ADMIN).enter, entry('tn_open', 1, 'g_1_b'));
  assert.deepEqual(page(tn, 1, 'g_1_b', ENKH).enter, entry('tn_open', 1, 'g_1_b'));
});

test('the hole a flight is on is marked in the nine that has it', () => {
  // Off the tenth, three holes in: the thirteenth.
  const back = { 10: 4, 11: 4, 12: 5 };
  const p = page(OPEN({ scores: { p_guest: { 2: back }, u_enkh: { 2: back } } }), 2, 'g_2_a', null);
  assert.deepEqual(p.tables.map(x => x.current), [null, 13]);
  // Off the first, four holes in: the fifth.
  const q = page(OPEN({ scores: { u_gan: { 2: card(0, 4) }, u_tem: { 2: card(0, 4) } } }), 2, 'g_2_b', null);
  assert.deepEqual(q.tables.map(x => x.current), [5, null]);
});

test('a tournament of one round: the head’s line has the day and no round', () => {
  const p = page(DAY(2, { u_1a: { 1: card(0, 4) } }), 1, 'g1', GAN);
  assert.deepEqual([p.title, p.name, p.line, p.mine], ['1-р флайт', 'Captain’s Day', '8-р сарын 21 · 08:10', false]);
  // A flight with no time, in a tournament with no day.
  const bare = page({ ...OPEN({ scores: {}, groups: { 1: { g_bare: { players: { u_tem: true } } } } }), rounds: 1, startDate: '', name: '  ' }, 1, 'g_bare', null);
  assert.deepEqual([bare.title, bare.name, bare.line], ['Флайт', '—', '']);
});

test('Stableford on the page: the points lead, the strokes stand beside them', () => {
  const tn = OPEN({ spScoring: 'stableford' });
  const p = page(tn, 2, 'g_2_b', GAN);
  const core = (spFlightCards(tn) as { gid: string; round: number; rows: { pid: string; points: number }[] }[]).find(c => c.round === 2 && c.gid === 'g_2_b')!;
  assert.deepEqual(p.columns, { who: 'Тоглогч', total: 'оноо', thru: 'Нүх', gross: 'Gross' });
  assert.deepEqual(p.totals.map(r => [r.name, r.total, r.thru, r.gross]), [
    ['Ганболд Бат', { text: String(core.rows[0].points), tone: 'over' }, '12', '50'],
    ['Тэмүүлэн Дорж', { text: String(core.rows[1].points), tone: 'over' }, '9', '36'],
  ]);
  assert.equal(p.totals[0].spoken, `Ганболд Бат, Та, оноо ${core.rows[0].points}, Нүх 12, Gross 50`);
});

test('a course with no par for each hole: the strokes are the total, the holes carry no marks, there is no par row', () => {
  const p = page(OPEN({ course: '', venue: 'Somewhere Else' }), 2, 'g_2_b', GAN);
  assert.deepEqual(p.columns, { who: 'Тоглогч', total: 'Gross', thru: 'Нүх', gross: null });
  assert.deepEqual(p.totals.map(r => [r.total, r.thru, r.gross, r.spoken]), [
    [{ text: '50', tone: 'over' }, '12', null, 'Ганболд Бат, Та, Gross 50, Нүх 12'],
    [{ text: '36', tone: 'over' }, '9', null, 'Тэмүүлэн Дорж, Gross 36, Нүх 9'],
  ]);
  assert.deepEqual(p.tables.map(x => [x.pars, x.parTotal]), [[null, null], [null, null]]);
  assert.ok(p.tables[0].rows[0].cells.every(c => c.mark === null));
  assert.equal(p.legend, false);
  assert.deepEqual(p.tables[0].rows[0].cells.map(c => c.strokes), [6, 4, 4, 3, 5, 4, 4, 3, 4], 'the strokes themselves are there');
});

test('a scramble’s page has a line a team, the member’s own team marked; a fourball’s has each member and the pair’s better ball', () => {
  const s = page(SCRAMBLE(), 1, 'g1', TEM);
  assert.equal(s.columns.who, 'Баг');
  assert.deepEqual(s.totals.map(r => [r.key, r.name, r.you, r.quiet, r.card, r.total.text, r.thru, r.gross]), [
    ['team:u_gan+u_tem', 'Ганболд / Тэмүүлэн', true, false, cardOf('tn_team', 'u_gan+u_tem', 1), '−2', '7', '27'],
    ['team:u_enkh+u_a', 'Энхжин / А', false, false, cardOf('tn_team', 'u_enkh+u_a', 1), '+1', '7', '30'],
  ]);
  assert.equal(s.mine, true);
  assert.deepEqual(s.enter, entry('tn_team', 1, 'g1'));

  const f = page(FOURBALL(), 1, 'g1', GAN);
  assert.equal(f.columns.who, 'Тоглогч');
  // Each of a pair's two has a card, and the pair's better ball has one too.
  assert.deepEqual(f.totals.map(r => [r.key, r.you, r.quiet, r.card, r.total.text, r.thru, r.gross]), [
    ['player:u_gan', true, false, cardOf('tn_team', 'u_gan', 1), '−1', '6', '24'],
    ['player:u_tem', false, false, cardOf('tn_team', 'u_tem', 1), '+2', '6', '27'],
    ['pair:u_gan+u_tem', false, true, cardOf('tn_team', 'u_gan+u_tem', 1), '−1', '6', '24'],
    ['player:u_enkh', false, false, cardOf('tn_team', 'u_enkh', 1), 'E', '5', '21'],
    ['player:u_a', false, false, cardOf('tn_team', 'u_a', 1), '+1', '5', '22'],
    ['pair:u_enkh+u_a', false, true, cardOf('tn_team', 'u_enkh+u_a', 1), 'E', '5', '21'],
  ]);
  // The pair's better ball, hole by hole: the lower of the two.
  assert.deepEqual(f.tables[0].rows.map(r => [r.id, r.quiet, r.cells.slice(0, 3).map(c => c.strokes), r.total]), [
    ['player:u_gan', false, [4, 4, 4], 24],
    ['player:u_tem', false, [6, 5, 4], 27],
    ['pair:u_gan+u_tem', true, [4, 4, 4], 24],
    ['player:u_enkh', false, [5, 4, 4], 21],
    ['player:u_a', false, [6, 4, 4], 22],
    ['pair:u_enkh+u_a', true, [5, 4, 4], 21],
  ]);
});

test('on the page too, one who left says so where the holes would be', () => {
  const p = page(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'wd' } } }), 2, 'g_2_b', GAN);
  assert.deepEqual(p.totals.map(r => [r.name, r.out, r.total.text, r.thru, r.gross]), [
    ['Ганболд Бат', false, '+1', '12', '50'],
    ['Тэмүүлэн Дорж', true, 'E', 'WD', '36'],
  ]);
  assert.equal(p.totals[1].spoken, 'Тэмүүлэн Дорж, Нийт E, Нүх WD, Gross 36');
});

test('a line leads to its card in the app, on the flight’s round, whatever its key; a key longer than the database holds leads to none', () => {
  const tn = OPEN({ scores: {}, players: { 'p x/1': { name: 'Odd Key' } }, groups: { 1: { g1: { number: 1, players: { 'p x/1': true, u_gan: true } } } } });
  assert.deepEqual(page(tn, 1, 'g1', null).totals.map(r => [r.name, r.card]), [['Odd Key', cardOf('tn_open', 'p x/1', 1)], ['Ганболд Бат', cardOf('tn_open', 'u_gan', 1)]]);
  const long = 'k'.repeat(769);
  const far = OPEN({ scores: {}, players: { [long]: { name: 'Long Key' } }, groups: { 1: { g1: { number: 1, players: { [long]: true, u_gan: true } } } } });
  assert.deepEqual(page(far, 1, 'g1', null).totals.map(r => [r.name, r.card]), [['Long Key', null], ['Ганболд Бат', cardOf('tn_open', 'u_gan', 1)]]);
});

test('an empty flight has a page with nothing on its card', () => {
  const p = page(OPEN({ scores: {}, groups: { 1: { g_empty: { number: 3, teeTime: '08:20' } } } }), 1, 'g_empty', ADMIN);
  assert.deepEqual([p.title, p.state, p.line, p.totals, p.tables.map(x => x.rows), p.legend, p.columns.who], ['3-р флайт', 'UPCOMING', 'R1 · 8-р сарын 21 · 08:20', [], [[], []], false, 'Тоглогч']);
});

test('no page for a flight that is not there', () => {
  const none = (tn: Tournament, round: number, gid: string) => flightPage(tn, { viewer: GAN, round, gid, t });
  assert.equal(none(OPEN(), 1, 'g_none'), null);
  assert.equal(none(OPEN(), 3, 'g_1_a'), null, 'a round the tournament does not have');
  assert.equal(none(OPEN(), 1, '__proto__'), null);
  assert.equal(none(OPEN(), 1, 'constructor'), null);
  assert.equal(none(OPEN({ rounds: 1 }), 2, 'g_2_a'), null, 'a flight left under a round the tournament no longer has');
  assert.equal(none({ ...OPEN(), format: 'match' }, 1, 'g_1_a'), null);
  assert.equal(none({ ...OPEN(), id: 'a/b' }, 1, 'g_1_a'), null, 'a tournament whose id could lead elsewhere');
  assert.equal(none({ id: 'tn_bare' }, 1, 'g_1_a'), null);
});

test('the page in English', () => inEnglish(() => {
  const p = page(OPEN(), 2, 'g_2_b', GAN, 'en');
  assert.deepEqual([p.title, p.mark, p.line], ['Flight 2', 'Live', 'R2 · Aug 22 · 09:10 · from hole 1']);
  assert.deepEqual(p.columns, { who: 'PLAYER', total: 'TOT', thru: 'THRU', gross: 'Gross' });
  assert.equal(p.totals[0].spoken, 'Ганболд Бат, You, TOT +1, THRU 12, Gross 50');
  assert.deepEqual(p.tables.map(x => x.title), ['Front 9 · OUT', 'Back 9 · IN']);
  assert.equal(page(SCRAMBLE(), 1, 'g1', null, 'en').columns.who, 'TEAM');
  assert.equal(page(OPEN({ spScoring: 'stableford' }), 2, 'g_2_b', null, 'en').columns.total, 'pts');
}));

// ---- The page's address ----

test('a flight’s address: the tournament, the round and the flight — or nothing', () => {
  assert.deepEqual(flightRoute('tn_open', 2, 'g_2_b'), { pathname: '/play/flight/[id]', params: { id: 'tn_open', round: '2', gid: 'g_2_b' } });
  for (const id of ['a/b', '__proto__', 'constructor', '', null, undefined, 7, {}]) assert.equal(flightRoute(id, 1, 'g'), null, String(id));
  for (const round of [0, -1, 1.5, NaN, Infinity]) assert.equal(flightRoute('tn_open', round, 'g'), null, String(round));
  assert.equal(flightRoute('tn_open', 1, ''), null);

  assert.deepEqual(flightAsk({ id: 'tn_open', round: '2', gid: 'g_2_b' }), { id: 'tn_open', round: 2, gid: 'g_2_b' });
  assert.deepEqual(flightAsk({ id: ' tn_open ', round: '12', gid: 'g 1/x' }), { id: 'tn_open', round: 12, gid: 'g 1/x' }, 'the flight’s key may be any word: it is only compared');
  for (const id of ['a/b', '__proto__', 'toString', '', undefined, ['tn_open']]) assert.equal(flightAsk({ id, round: '1', gid: 'g' }), null, String(id));
  for (const round of ['0', '01', '1.5', '-1', 'abc', '', '100', ' 1', undefined, 1, ['1']]) assert.equal(flightAsk({ id: 'tn_open', round, gid: 'g' }), null, String(round));
  for (const gid of ['', undefined, null, ['g'], 7, 'x'.repeat(201)]) assert.equal(flightAsk({ id: 'tn_open', round: '1', gid }), null, String(gid).slice(0, 12));
  assert.ok(flightAsk({ id: 'tn_open', round: '1', gid: 'x'.repeat(200) }));
  // What the tab makes, the page reads back.
  const route = flightRoute('tn_open', 2, 'g_2_b')!;
  assert.deepEqual(flightAsk(route.params), { id: 'tn_open', round: 2, gid: 'g_2_b' });
  // The same flight over the tabs, as score entry (10) opens it: another page, the same ask.
  const over = flightOver(route);
  assert.deepEqual(over, { pathname: '/tournament-flight/[id]', params: { id: 'tn_open', round: '2', gid: 'g_2_b' } });
  assert.deepEqual(flightAsk(over.params), flightAsk(route.params));
});
